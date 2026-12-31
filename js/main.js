// js/main.js
import * as THREE from "three";
import { MapLoader, preloadBillboardTexture } from "./map.js";
import { createUI } from "./ui.js";
import { createNPC } from "./npc.js";
import { createBus, loadNpcSkinList, preloadNpcSkinTextures, BUS_DIMENSIONS } from "./bus.js";
import { createBusInterior, createBusInterior34, optimizeInteriorLights, migrateInteriorCockpit } from "./interior.js";
import { CameraSystem, PASSENGER_SEATS, PASSENGER_SEATS_34 } from "./camera.js";
import { createAudioSystem } from "./audio.js";
import { createMusicPlayer } from "./music.js";
import { LightingSystem, LIGHTING_QUALITY_PRESETS } from "./lighting.js";
import { TravelClock } from "./TravelClock.js";
import { createPassengerSystem } from "./passenger.js";
import { createTrafficManager } from "./traffic/TrafficManager.js";
import { prewarmVehicleTemplates, createVehicleMaterialWarmupGroup } from "./npc_vehicles.js";
import { TrafficDebug } from "./traffic/TrafficDebug.js";
import { initEndermanEasterEgg, updateEnderman } from "./enderman.js";
import { getTravelDirection, setTravelDirection, getTravelRoute, setTravelRoute, VALID_ROUTES, getMoney, addMoney, FARE_PER_PASSENGER, getFuel, setFuel, addFuel, consumeFuel, flushFuel, FUEL_CAPACITY, FUEL_PER_KM, FUEL_PRICE, RESCUE_FEE, getTripSave, setTripSave, clearTripSave } from "./economy.js";
import { formatMoney } from "./utils.js";
import { createCSGTManager } from "./csgt.js";
import { CollisionSystem } from "./collisionSystem.js";
import { updatePhysicsState, PHYSICS_STATE, registerImpact, computeYawRate, updateRoadRoughness, applySurfaceFromSegment, computeVehicleMass, computeVehicleForces, rectContactMTV, computeEnginePower, configureVehicleGeometry, selectGear, resetPhysicsState } from "./physics_step.js"; // vật lý cảm giác (roll/pitch/heave + nhíp bánh + RPM)

let renderer, scene, camera, canvas, map, lighting, npc, bus, interior, passengerSystem, trafficManager, trafficDebug, ui, cameraSystem;
// Đèn bến/facility nạp 1 lần lúc startup; đèn đường lấy từ MapLoader theo vị trí xe.
let baseStreetLamps = [], lastRoadLamps = null;
let travelClock = null;   // ước lượng giờ game từ lái xe thật (js/TravelClock.js)
const clock = new THREE.Clock();
let gameState = "menu", paused = false;
// Chặn renderer.render() trong lúc boot/loading: render đầu tiên trên scene đang
// dựng dở phải biên dịch toàn bộ shader program (đo được 5955.7ms ở menu).
// Compile xong ở cuối startGame() mới bật flag này — stall nằm hẳn trong loading.
let renderReady = false;
// compileAsync() chỉ chờ LINK xong. Lần đầu bind program, three.js vẫn gọi
// onFirstUse() -> getProgramInfoLog()/getShaderInfoLog() và chặn main thread
// 0.4-1.9s trên N5000 (đo bằng CPU trace). Ép first-use ngay lúc loading/chunk
// prep — giữ nguyên checkShaderErrors, không giấu lỗi shader.
// Incremental: chỉ finalize program mới (tránh quét toàn bộ list mỗi chunk).
// Budgeted để tránh stall vài trăm ms khi nhiều shader mới xuất hiện cùng lúc.
let _lastFinalizedProgramCount = 0;
function finalizeShaderPrograms(rendererInstance, opts = {}) {
    const programs = rendererInstance?.info?.programs;
    if (!programs) return 0;
    const forceAll = opts.forceAll === true;
    const budgetMs = Number.isFinite(opts.budgetMs) ? Math.max(0, opts.budgetMs) : Infinity;
    const maxCount = Number.isFinite(opts.maxCount) ? Math.max(0, opts.maxCount | 0) : Infinity;
    const start = forceAll ? 0 : Math.max(0, Math.min(_lastFinalizedProgramCount, programs.length));
    const t0 = performance.now();
    let finalized = 0;
    let i = start;
    for (; i < programs.length; i++) {
        if (finalized >= maxCount) break;
        // Check TRƯỚC khi gọi: getUniforms() có thể nuốt 1-5s ở program đầu
        // (đo được 4619ms). Để check sau `finalized > 0` như cũ thì budget
        // 2ms vô nghĩa — chunk callback vẫn treo cả frame.
        if (budgetMs !== Infinity && (performance.now() - t0) >= budgetMs) break;
        const program = programs[i];
        try {
            program.getUniforms?.();
            program.getAttributes?.();
            finalized++;
        } catch (e) {
            // Giữ program lại; lỗi shader sẽ vẫn do three.js báo ở first-draw.
        }
    }
    // Chỉ tiến con trỏ khi đã quét hết; nếu dừng vì budget, lần sau quét tiếp.
    if (i >= programs.length && programs.length > _lastFinalizedProgramCount) {
        _lastFinalizedProgramCount = programs.length;
    }
    return finalized;
}
let doorProgress = 0, doorTarget = 0, doorServiceStarted = false;
// Cửa có thể mở lâu QUA NHIỀU ĐIỂM DỪNG. Cờ "mới mở cửa" chốt 1 lần là sai:
// xe lăn tới bến khác vẫn mở cửa thì không đón/trả khách nữa. Theo dõi khách
// đã phục vụ trong LẦN MỞ này + vị trí phục vụ để mở lại khi có việc mới.
let doorServicePos = null;
let doorServedWaiting = new Set();
let doorServedDests = new Set();
function rememberDoorServed(set, value) {
    // Chạy đường dài với cửa mở không được tích lũy vô hạn ID khách/đích.
    // Dọn cũ khi quá nhiều; pickUpPassengers() vẫn chặn khách đã picked.
    if (set.size > 256) set.clear();
    set.add(value);
}
function resetDoorService() {
    doorServiceStarted = false;
    doorServicePos = null;
    doorServedWaiting = new Set();
    doorServedDests = new Set();
}
function pendingDoorService() {
    if (!bus?.group || !passengerSystem) return null;
    const px = bus.group.position.x, pz = bus.group.position.z;
    const R2 = 25 * 25;   // khớp PICKUP_RANGE của passenger.js
    const waiting = (passengerSystem.getActiveZones?.() || []).filter(p =>
        Number.isFinite(p.x) && Number.isFinite(p.z) &&
        (p.x - px) ** 2 + (p.z - pz) ** 2 < R2 && !doorServedWaiting.has(p.id));
    const graph = map?.getRoadGraph?.();
    const dests = [];
    const seen = new Set();
    for (const p of passengerSystem.onboardPassengers || []) {
        const d = p.destination;
        if (!d || seen.has(d) || doorServedDests.has(d)) continue;
        seen.add(d);
        const n = graph?.getNode?.(d);
        if (n && (n.x - px) ** 2 + (n.z - pz) ** 2 < R2) dests.push(d);
    }
    const moved = !!doorServicePos &&
        ((px - doorServicePos.x) ** 2 + (pz - doorServicePos.z) ** 2 > 20 * 20);
    return { waiting, dests, moved, px, pz };
}
let playerColId = -1;
let playerStuckT = 0;   // đếm thời gian bị chặn hoàn toàn liên tục (Bug "dính cứng")
let recoveryRunning = false;
let recoveryLastFailAt = 0;
let recoveryLastResult = null;
let lastTime = performance.now();
let webglLost = false;
let isConsoleOpen = false;
let speedCameraFlashTimer = 0;

const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry/i.test(navigator.userAgent);
const isLowEnd = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 4;
let gameSettings = {
    graphics: 'low', renderDist: 2, npcDensity: 15, camSens: 30, fov: 70,
    lightingQuality: 'MEDIUM', godRays: 'high',
    // --- Cấu hình mới (mọi giá trị đều có tác dụng THẬT) ---
    interior: 'BED20',        // 'BED20' = 20 phòng VIP | 'BED34' = 34 giường VIP
    neonColor: '#ff8c42',     // màu neon tùy chỉnh (dải LED cabin + dải ngoài thân xe) — cam THACO
    clockColor: '#ffd699',    // màu 2 đồng hồ LED 7 đoạn trong cabin (chỉ 2 đồng hồ) — cam nhạt
    theme: 'dark',            // 'dark' | 'light' — lưu chung busdrivevn_settings
    keySens: 1.0,             // độ nhạy lái xe bằng bàn phím (A/D)
    audioVolume: 0.6,         // âm lượng (0..1)
    audioMute: false,         // tắt tiếng
    // V mặc định 90 km/h — ETA = D / V. Người chơi tự chỉnh ở Settings/console.
    plannedSpeedKmh: 90
};
// GIÁ TRỊ MẶC ĐỊNH (nút "Đặt lại") — 1 nguồn duy nhất để không lệch nhau.
let currentDirection = "north"; // north = xuất bến Phú Yên, south = xuất bến đích
let currentRouteId = "main_route"; // routes[0]: Phú Yên ↔ BX Miền Đông Mới
// Save phiên cũ dùng để "Tiếp tục phiên cũ" trên màn hình chọn tuyến.
let resumeSavedTrip = null;      // { routeId, direction, x, y, z, ... } hoặc null
const DEFAULT_SETTINGS = { ...gameSettings };

/** localStorage là dữ liệu do người dùng / bản cũ ghi ra — KHÔNG tin kiểu dáng.
 *  sanitize ở cổng vào để mọi caller sau này thấy đúng enum + số hợp lệ
 *  (trước đây một chuỗi bất kỳ ở `lightingQuality` là `.toLowerCase()` nổ,
 *  `fov` sai kiểu làm camera matrix NaN). */
function sanitizeSettings(raw) {
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const oneOf = (key, allowed, fallback) => allowed.includes(src[key]) ? src[key] : fallback;
    const number = (key, min, max, fallback, integer = true) => {
        const v = Number(src[key]);
        if (!Number.isFinite(v)) return fallback;
        const clamped = Math.min(max, Math.max(min, v));
        return integer ? Math.round(clamped) : clamped;
    };
    const hexColor = (key, fallback) => {
        const m = /^#?([0-9a-fA-F]{6})$/.exec(String(src[key] ?? '').trim());
        return m ? `#${m[1].toLowerCase()}` : fallback;
    };
    return {
        graphics: oneOf('graphics', ['low', 'medium', 'high'], DEFAULT_SETTINGS.graphics),
        renderDist: number('renderDist', 1, 4, DEFAULT_SETTINGS.renderDist),
        npcDensity: number('npcDensity', 0, 20, DEFAULT_SETTINGS.npcDensity),
        camSens: number('camSens', 10, 50, DEFAULT_SETTINGS.camSens),
        fov: number('fov', 50, 100, DEFAULT_SETTINGS.fov),
        lightingQuality: oneOf('lightingQuality', ['LOW', 'MEDIUM', 'HIGH'], DEFAULT_SETTINGS.lightingQuality),
        godRays: oneOf('godRays', ['off', 'low', 'high'], DEFAULT_SETTINGS.godRays),
        interior: oneOf('interior', ['BED20', 'BED34'], DEFAULT_SETTINGS.interior),
        neonColor: hexColor('neonColor', DEFAULT_SETTINGS.neonColor),
        clockColor: hexColor('clockColor', DEFAULT_SETTINGS.clockColor),
        theme: oneOf('theme', ['dark', 'light'], DEFAULT_SETTINGS.theme),
        keySens: number('keySens', 0.5, 2, DEFAULT_SETTINGS.keySens, false),
        plannedSpeedKmh: number('plannedSpeedKmh', 40, 140, DEFAULT_SETTINGS.plannedSpeedKmh),
        audioVolume: number('audioVolume', 0, 1, DEFAULT_SETTINGS.audioVolume, false),
        audioMute: typeof src.audioMute === 'boolean' ? src.audioMute : DEFAULT_SETTINGS.audioMute
    };
}

// Load settings from localStorage
try {
    const saved = localStorage.getItem('busdrivevn_settings');
    if (saved) {
        const parsed = JSON.parse(saved);
        gameSettings = sanitizeSettings(parsed);
        // Migration mot lan: ban cu da luu npcDensity=5 (default cu) vao localStorage,
        // khong nang len thi nguoi choi van bi mac dinh 5 xe moi khi mo game.
        // Chi nang khi GIONG default cu de khong deo cai dat ma nguoi dung da tu chon.
        if (gameSettings.npcDensity === 5 && !localStorage.getItem('busdrivevn_density_v2')) {
            gameSettings.npcDensity = 15;
            try {
                localStorage.setItem('busdrivevn_settings', JSON.stringify(gameSettings));
                localStorage.setItem('busdrivevn_density_v2', '1');
            } catch(e) {}
        }
    }
} catch(e) {}

// Theme phải có hiệu lực NGAY khi còn ở menu (trước khi vào game).
document.documentElement.dataset.theme = gameSettings.theme;

// Runtime clamp cho máy yếu. Chỉ đổi RAM — TUYỆT ĐỐI không ghi localStorage
// ở đây. Mọi path (boot, ĐẶT LẠI, console) đi qua cùng một cổng này để nút
// ĐẶT LẠI không âm thầm đẩy Pentium N5000 lên Render 2 / Lighting MEDIUM.
function applyLowEndClamp(target) {
    if (isMobile || isLowEnd) {
        target.renderDist = 1;
        target.lightingQuality = 'LOW';
    }
    return target;
}
applyLowEndClamp(gameSettings);

let mobileInput = { steer: 0, accel: 0, brake: 0 };

// 1 unit = 1 meter. Speed in m/s; km/h = m/s * 3.6
const SPEED_CONVERSION = 1 / 3.6; // 0.2777... so that phys.speed (m/s) / SPEED_CONVERSION = km/h
const MS_TO_KMH = 3.6;
const KMH_TO_MS = 1 / MS_TO_KMH;


const OBB_HALF_LEN = BUS_DIMENSIONS.length * 0.5; 
const OBB_HALF_W   = BUS_DIMENSIONS.width * 0.5; 
const OBB_MARGIN   = 0.12;   
const PLAYER_HITBOX_QUERY_R = 10.1;


// SAT OBB×OBB — một implementation duy nhất ở physics_step (rectContactMTV),
// dùng chung với TrafficManager. Giữ hàm wrapper để callers không phải đổi tên.
function rectContact(ax, az, aRot, ahl, ahw, bx, bz, bRot, bhl, bhw) {
    return rectContactMTV(ax, az, aRot, ahl, ahw, bx, bz, bRot, bhl, bhw, OBB_MARGIN);
}

// Bọc cũ cho xe↔xe (2 bus OBB), giữ tên cho các nơi gọi cũ
function obbContact(ax, az, aRot, bx, bz, bRot) {
    return rectContact(ax, az, aRot, OBB_HALF_LEN, OBB_HALF_W, bx, bz, bRot, OBB_HALF_LEN, OBB_HALF_W);
}


function mtvForHit(x, z, aRot, c) {
    const data = c.data;
    if (data && data.ai) {
        const ai = data.ai;
        const grp = ai.vehicle && ai.vehicle.group;
        const rot = grp ? grp.rotation.y
                   : (typeof ai.heading === 'number' ? ai.heading : 0);
        // NPC động có kích thước RIÊNG (CAR 4.5m, SEMI 16.9m...). Dùng chung
        // OBB xe khách 12.8m ở đây từng báo chồng khi còn cách ~4m (xe con)
        // và xuyên đuôi container (xe dài). Xe bãi tĩnh (chỉ có heading, không
        // có vehLen) vẫn đi fallback obbContact — đúng vì đó là xe khách.
        if (Number.isFinite(ai.vehLen) && ai.vehLen > 0 &&
            Number.isFinite(ai.vehWid) && ai.vehWid > 0) {
            return rectContact(x, z, aRot, OBB_HALF_LEN, OBB_HALF_W,
                c.x, c.z, rot, ai.vehLen * 0.5, ai.vehWid * 0.5);
        }
        return obbContact(x, z, aRot, c.x, c.z, rot);
    }
    const hl = data && typeof data.hl === 'number' ? data.hl : c.r;
    const hw = data && typeof data.hw === 'number' ? data.hw : c.r;
    const rot = data && typeof data.rot === 'number' ? data.rot : 0;
    return rectContact(x, z, aRot, OBB_HALF_LEN, OBB_HALF_W, c.x, c.z, rot, hl, hw);
}

const vehiclePhysics = {
    speed: 0,

    maxSpeedKmh: 110,
    maxSpeed: (110 / 3.6), // m/s
    maxReverseSpeed: -(15 / 3.6), // m/s — lùi chậm như xe khách thật
    currentSpeedKmh: 0,
    isReversing: false,
    forwardVector: new THREE.Vector3(),
    // Trạng thái động cơ/hộp số (được cập nhật từ computeVehicleForces)
    gear: 1,
    gearTarget: 1,
    gearShiftTimer: 0,   // s — đang trong thời gian chuyển số (ly hợp)
    engineRPM: 800,
    engineLoad: 0,
    engineTorque: 200,
    enginePowerKW: 0,
    massInfo: null,
    throttleInput: 0,
    brakeInput: 0
};

let steerAngle = 0;
let steerTarget = 0;
let steerInput = 0; // -1 right, +1 left (driver perceived)
const STEER_MAX_TABLE = [
    [0, 35], [10, 35], [30, 25], [50, 18], [70, 12], [90, 9], [110, 7]
];
const STEER_ACCEL_DEG_S = 35;
const STEER_RETURN_DEG_S = 45;
const STEER_MAX_RAD = THREE.MathUtils.degToRad(35);
function getMaxSteerDeg(speedKmh) {
    const v = Math.max(0, Math.abs(speedKmh));
    for (let i = 0; i < STEER_MAX_TABLE.length - 1; i++) {
        const a = STEER_MAX_TABLE[i], b = STEER_MAX_TABLE[i + 1];
        if (v <= b[0]) {
            const t = (v - a[0]) / Math.max(1e-6, b[0] - a[0]);
            return a[1] + (b[1] - a[1]) * t;
        }
    }
    return STEER_MAX_TABLE[STEER_MAX_TABLE.length - 1][1];
}
function moveTowards(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) return target;
    return current + Math.sign(target - current) * maxDelta;
}
let wheelSpinAngle = 0;   // rad — góc quay cộng dồn của bánh (theo quãng đường thật)



const KEY_BY_NAME = new Map();
const LEGACY_BY_KEYCODE = new Map();
const keysPressed = new Map();
let shiftHeldPhysical = false; // bám e.shiftKey để Shift+W không phụ thuộc thứ tự phím
let ledChordUsed = false;   // L+1..5 đã xử lý trong lần giữ L này chưa
const steerReleaseAt = new Map();
const physicalSteerKeys = new Set();
const imeSteerKeys = new Set();
const imeSteerRefreshUntil = new Map();


let keyDiagOn = false;
const keyDiagLog = [];
function keyDiagPush(kind, e) {
  if (!keyDiagOn || keyDiagLog.length >= 200) return;
  keyDiagLog.push([
    kind,
    `code="${e.code ?? ""}"`,
    `key="${e.key ?? ""}"`,
    `kc=${e.keyCode ?? 0}`,
    `comp=${e.isComposing ? 1 : 0}`,
    `rep=${e.repeat ? 1 : 0}`,
  ].join(" "));
}
function keyDiagDump() {
  const lines = keyDiagLog.slice(-40);
  console.log(lines.length
    ? "[keys-diag] %d event:\n" + lines.join("\n")
    : "[keys-diag] khong co event nao duoc ghi", lines.length);
  ui?.toast?.(lines.length
    ? `keys-diag: ${lines.length} event — mở console (F12) để copy`
    : "keys-diag: KHÔNG ghi được event nào (bật: gõ lệnh keys rồi bấm WASD)");
}

const KEY_HOLD_TIMEOUT_MS = 5000;
// A/D chỉ tự hết hạn khi IME nuốt keyup VÀ phím không còn auto-repeat.
// 800ms cũ (theo performance.now()) cắt lái giữa cua: Windows chỉ repeat phím
// bấm SAU CÙNG, nên đang giữ A rồi bấm W là A im luôn -> 0.8s sau tự thẳng.
// 3000ms đủ cho thao tác giữ A+W thực tế mà vẫn dọn ghost trong 3s.
const STEER_KEY_HOLD_TIMEOUT_MS = 3000;
const STEER_KEY_MIN_HOLD_MS = 60;
const IME_STEER_REFRESH_MS = 15000;

function buildInputKeyMaps() {
    // a..z / A..Z -> KeyA..KeyZ
    for (let i = 0; i < 26; i++) {
        const up = String.fromCharCode(65 + i);
        KEY_BY_NAME.set(up, "Key" + up);
        KEY_BY_NAME.set(up.toLowerCase(), "Key" + up);
    }
    // 0..9 hàng trên -> Digit0..Digit9
    for (let i = 0; i < 10; i++) KEY_BY_NAME.set(String(i), "Digit" + i);

    // Chữ tiếng Việt: UniKey VI có thể xuất ký tự này thay cho phím gốc.
    // Map ve BACK tieu chuon (a/ă/â -> A, d/đ -> D...).
    const VI_FAMILIES = [
        ["KeyA", "aàáảãạăằắẳẵặâầấẩẫậ"],
        ["KeyD", "dđ"],
        ["KeyE", "eèéẻẽẹêềếểễệ"],
        ["KeyI", "iìíỉĩị"],
        ["KeyO", "oòóỏõọôồốổỗộơờớởỡợ"],
        ["KeyU", "uùúủũụ"],
        ["KeyY", "yỳýỷỹỵ"],
        // Ư (cả họ ừứửữự) = phím W trong cả Telex lẫn VNI.
        // KHÔNG được map về KeyU: bấm W mà UniKey xuất "ư" thì xe phải VẪN ga được.
        ["KeyW", "ưừứửữự"],
    ];
    for (const [code, chars] of VI_FAMILIES) {
        for (const ch of chars) KEY_BY_NAME.set(ch, code);
    }

    // Ten phim chuan (e.key) -> ma vat ly
    const named = {
        " ": "Space", "Spacebar": "Space",
        "Enter": "Enter", "NumpadEnter": "Enter",
        "Escape": "Escape", "Esc": "Escape",
        "Tab": "Tab", "Backspace": "Backspace", "Delete": "Delete", "Insert": "Insert",
        "ArrowUp": "ArrowUp", "ArrowDown": "ArrowDown", "ArrowLeft": "ArrowLeft", "ArrowRight": "ArrowRight",
        "Up": "ArrowUp", "Down": "ArrowDown", "Left": "ArrowLeft", "Right": "ArrowRight",
        "PageUp": "PageUp", "PageDown": "PageDown", "Home": "Home", "End": "End",
        "CapsLock": "CapsLock", "NumLock": "NumLock", "ScrollLock": "ScrollLock",
        "/": "Slash", "?": "Slash",
        ".": "Period", ",": "Comma", ";": "Semicolon", "'": "Quote", "`": "Backquote",
        "[": "BracketLeft", "]": "BracketRight", "\\": "Backslash", "-": "Minus", "=": "Equal",
    };
    for (const [k, v] of Object.entries(named)) KEY_BY_NAME.set(k, v);

    // e.keyCode / e.which legacy (event bơm theo VK). 229 = "IME dang xu ly" -> bo qua.
    LEGACY_BY_KEYCODE.set(8, "Backspace");
    LEGACY_BY_KEYCODE.set(9, "Tab");
    LEGACY_BY_KEYCODE.set(13, "Enter");
    LEGACY_BY_KEYCODE.set(16, "Shift");
    LEGACY_BY_KEYCODE.set(17, "Control");
    LEGACY_BY_KEYCODE.set(18, "Alt");
    LEGACY_BY_KEYCODE.set(20, "CapsLock");
    LEGACY_BY_KEYCODE.set(27, "Escape");
    LEGACY_BY_KEYCODE.set(32, "Space");
    LEGACY_BY_KEYCODE.set(33, "PageUp");
    LEGACY_BY_KEYCODE.set(34, "PageDown");
    LEGACY_BY_KEYCODE.set(35, "End");
    LEGACY_BY_KEYCODE.set(36, "Home");
    LEGACY_BY_KEYCODE.set(37, "ArrowLeft");
    LEGACY_BY_KEYCODE.set(38, "ArrowUp");
    LEGACY_BY_KEYCODE.set(39, "ArrowRight");
    LEGACY_BY_KEYCODE.set(40, "ArrowDown");
    LEGACY_BY_KEYCODE.set(45, "Insert");
    LEGACY_BY_KEYCODE.set(46, "Delete");
    LEGACY_BY_KEYCODE.set(186, "Semicolon");
    LEGACY_BY_KEYCODE.set(187, "Equal");
    LEGACY_BY_KEYCODE.set(188, "Comma");
    LEGACY_BY_KEYCODE.set(189, "Minus");
    LEGACY_BY_KEYCODE.set(190, "Period");
    LEGACY_BY_KEYCODE.set(191, "Slash");
    LEGACY_BY_KEYCODE.set(192, "Backquote");
    LEGACY_BY_KEYCODE.set(219, "BracketLeft");
    LEGACY_BY_KEYCODE.set(220, "Backslash");
    LEGACY_BY_KEYCODE.set(221, "BracketRight");
    LEGACY_BY_KEYCODE.set(222, "Quote");
    for (let i = 0; i < 12; i++) LEGACY_BY_KEYCODE.set(112 + i, "F" + (i + 1));
}
buildInputKeyMaps();

function legacyKeyCodeToCode(e) {
    const kc = e.which || e.keyCode || 0;
    if (!kc || kc === 229) return null;          // 229 = IME đang nuốt phím, không có thông tin
    if (kc >= 65 && kc <= 90) return "Key" + String.fromCharCode(kc);   // A-Z
    if (kc >= 48 && kc <= 57) return "Digit" + (kc - 48);               // 0-9 hàng trên
    if (kc >= 96 && kc <= 105) return "Numpad" + (kc - 96);             // NumPad 0-9
    const hit = LEGACY_BY_KEYCODE.get(kc);
    if (!hit) return null;
    if (hit === "Shift" || hit === "Control" || hit === "Alt") {
        return hit + (e.location === 2 ? "Right" : "Left");
    }
    return hit;
}

function resolveEventCode(e) {
    // 1) Code vat ly: nguon chac nhat, khong quan tam UniKey dang VI hay EN.
    const code = e.code;
    if (typeof code === "string" && code.length > 0 && code !== "Unidentified") return code;

    // 2) e.key: khi IME nuot code.
    const key = typeof e.key === "string" ? e.key : "";
    if (key && key !== "Process" && key !== "Unidentified" && key !== "Dead") {
        if (key === "Shift" || key === "Control" || key === "Alt" || key === "Meta") {
            return key + (e.location === 2 ? "Right" : "Left");
        }
        const direct = KEY_BY_NAME.get(key);
        if (direct) return direct;
        const lower = KEY_BY_NAME.get(key.toLowerCase());
        if (lower) return lower;
    }

    // 3) keyCode/which legacy (event bơm theo VK).
    return legacyKeyCodeToCode(e);
}

function isEditableTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    return typeof target.closest === "function" && !!target.closest("[contenteditable]");
}

function pruneStaleKeys(now) {
    if (!keysPressed.size) return;
    for (const [code, last] of keysPressed) {
        if (imeSteerKeys.has(code) && now >= (imeSteerRefreshUntil.get(code) || 0)) {
            keysPressed.delete(code);
            steerReleaseAt.delete(code);
            physicalSteerKeys.delete(code);
            imeSteerKeys.delete(code);
            imeSteerRefreshUntil.delete(code);
            continue;
        }
        const releaseAt = steerReleaseAt.get(code);
        if (releaseAt !== undefined && now >= releaseAt) {
            keysPressed.delete(code);
            steerReleaseAt.delete(code);
            physicalSteerKeys.delete(code);
            imeSteerKeys.delete(code);
            imeSteerRefreshUntil.delete(code);
            continue;
        }
        const timeout = imeSteerKeys.has(code) ? IME_STEER_REFRESH_MS
            : (code === "KeyA" || code === "KeyD") ? STEER_KEY_HOLD_TIMEOUT_MS : KEY_HOLD_TIMEOUT_MS;
        if (now - last > timeout) {
            keysPressed.delete(code);
            steerReleaseAt.delete(code);
            physicalSteerKeys.delete(code);
            imeSteerKeys.delete(code);
            imeSteerRefreshUntil.delete(code);
        }
    }
}

function clearPressedKeys() {
    keysPressed.clear();
    shiftHeldPhysical = false;
    ledChordUsed = false;
    steerReleaseAt.clear();
    physicalSteerKeys.clear();
    imeSteerKeys.clear();
    imeSteerRefreshUntil.clear();
    mobileInput.steer = 0;
    mobileInput.accel = 0;
    mobileInput.brake = 0;
}

// Thu vi tri TAT CA cot den duong trong scene (dung cho street lights pool
// cua lighting.js — xem STREET_LIGHT_* o do).
//
// Nhan dang bang CHINH material cua den duong trong map.js:
//   lamp: MeshStandardMaterial({ color: 0xfff2c0, ..., emissive: 0x554400 })
// Khong dua vao ten object (map.js khong dat ten), va KHONG sua map.js de giu
// API hien co (getRoadGraph/getMinimapData/getHeight/setPlayerPosition) nguyen ven.
//
// Den duong o 4 cho trong map.js, phan lon la InstancedMesh (khoang 188 mesh /
// 341 cot) nen phai doc instanceMatrix + matrixWorld de lay toa do world tung cot.
function collectStreetLampPositions(sceneRoot) {
    const out = [];
    if (!sceneRoot) return out;
    sceneRoot.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const m4 = new THREE.Matrix4();
    sceneRoot.traverse((o) => {
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!mat || !mat.emissive) return;
        if (mat.emissive.getHexString() !== '554400') return;
        if (o.isInstancedMesh && typeof o.getMatrixAt === 'function') {
            for (let i = 0; i < o.count; i++) {
                o.getMatrixAt(i, m4);
                v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld);
                out.push({ x: v.x, y: v.y, z: v.z });
            }
        } else if (o.isMesh) {
            const e = o.matrixWorld.elements;
            out.push({ x: e[12], y: e[13], z: e[14] });
        }
    });
    return out;
}

let lastFPressTime = 0, lastCameraPressTime = 0, lastHornPressTime = 0;

// === 3D PHYSICS RAYCAST VARS ===
const _raycaster = new THREE.Raycaster();
const _downVector = new THREE.Vector3(0, -1, 0);
const _groundIntersect = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
let _lastValidGroundY = 10.0;

// Mẫu cao độ 4 bánh: tái dùng object thay vì tạo closure/array mỗi substep.
const _wheelSurfaceScratch = { fl: 0, fr: 0, rl: 0, rr: 0, ref: 0 };
function sampleWheelTerrainHeight(map, px, py, pz, cosY, sinY, lx, lz) {
    const wx = px + lx * cosY + lz * sinY;
    const wz = pz - lx * sinY + lz * cosY;
    const h = map.getTerrainHeight(wx, wz, py);
    return Number.isFinite(h) ? h : NaN;
}

// === HỘP SỐ TỰ ĐỘNG (PHASE 1) ===
// selectGear/rpmForGear/gearSpeedForRpm + 3 hằng ngưỡng đã chuyển sang
// physics_step.js để NPC và player DÙNG CHUNG một nguồn (Phase 7).
const GEAR_SHIFT_TIME = 0.45;   // s — hộp số tự động xe khách (có ly hợp)

function updateGearbox(phys, dt) {
    if (phys.gearShiftTimer > 0) {
        // Dùng dt thực của bước physics, không phải hằng FIXED_STEP — hàm đã
        // được gọi từ updateVehiclePhysics(dt); đổi nhịp thì sang số vẫn đúng.
        phys.gearShiftTimer -= dt;
        if (phys.gearShiftTimer <= 0) phys.gear = phys.gearTarget;
        return;
    }
    const kmh = Math.abs(phys.speed) * 3.6;
    const target = selectGear(kmh, phys.gear);
    if (target !== phys.gear) {
        phys.gearTarget = target;
        phys.gearShiftTimer = GEAR_SHIFT_TIME;
    }
}

/**
 * Đoạn đường bus đang chạy: độ dốc (rad, dương = LÊN dốc) + bề mặt.
 * Hình chiếu tâm xe lên segment gần nhất (segmentsNear r=2.0) để nội suy
 * node.y — cùng nguồn cao độ map dùng dựng mặt đường, không đoán.
 * Ưu tiên giữ segment đang chạy nếu vẫn còn trong bán kính (ổn định bề mặt).
 */
let _roadSegId = null;
function roadSegmentInfo(phys) {
    const g = map?.roadGraph;
    const info = { gradeRad: _lastGrade, segment: null };
    if (!g || !bus?.group) return info;
    const p = bus.group.position;
    const segs = g.segmentsNear(p.x, p.z, 2.0);
    if (!segs.length) return info;
    let seg = segs[0];
    if (_roadSegId) {
        const same = segs.find(s => s.id === _roadSegId);
        if (same) seg = same;
    }
    if (_roadSegId !== seg.id) {
        _roadSegId = seg.id;
        applySurfaceFromSegment(seg);
    }
    info.segment = seg;
    const a = g.getNode(seg.from), b = g.getNode(seg.to);
    if (!a || !b) return info;
    const dx = b.x - a.x, dz = b.z - a.z;
    const horiz = Math.sqrt(dx * dx + dz * dz) || 1;
    const ay = Number.isFinite(a.y) ? a.y : 0, by = Number.isFinite(b.y) ? b.y : ay;
    // Hướng xe (forward = local +Z quay theo rotation.y) — lên dốc nếu đi về
    // phía node cao hơn. Xe di chuyển bằng `(0,0,1).applyQuaternion()` nên
    // forward thế giới = (sin yaw, cos yaw); bản cũ dùng (cos, sin) ⇒ dấu dốc
    // bị lật theo hướng xe (chỉ đúng khi yaw = 0/π/2...), làm pitch sai.
    const fx = Math.sin(bus.group.rotation.y), fz = Math.cos(bus.group.rotation.y);
    const dir = (fz * dz + fx * dx) / horiz >= 0 ? 1 : -1;
    _lastGrade = dir * Math.atan2(by - ay, horiz);
    info.gradeRad = _lastGrade;
    return info;
}
let _lastGrade = 0;
let _terrainNullWarned = false;

// js/main.js - Chỉ phần updateVehiclePhysics được thay đổi

function updateVehiclePhysics(dt) {
    if (!bus?.group) return;
    const phys = vehiclePhysics;
    const isAccel = keysPressed.has("KeyW") || mobileInput.accel > 0;
    // ArrowDown là phím lùi dự phòng: trước đây chỉ được map/preventDefault rồi
    // bỏ rơi ở physics — bấm ↓ không có ga lùi, không đếm kẹt, không cứu hộ.
    const isBrake = keysPressed.has("KeyS") || keysPressed.has("ArrowDown") || mobileInput.brake > 0;
    const isShift = shiftHeldPhysical || keysPressed.has("ShiftLeft") || keysPressed.has("ShiftRight");
    const isAlt = keysPressed.has("AltLeft") || keysPressed.has("AltRight");
    const isSpace = keysPressed.has("Space");

    // ===== CONTROL CHANNELS (spec) =====
    // W = hold speed (no accel), Shift+W = gradual accel, A/D steer,
    // Shift+A/D = accel + steer, S = gradual brake then reverse after safe stop.
    // Channels are kept separate: steering/throttle/brake/gear.
    let throttle = 0;
    let brake = 0;
    let wantReverse = false;
    let holdSpeed = false;
    const steerActive = keysPressed.has("KeyA") || keysPressed.has("KeyD") || mobileInput.steer !== 0;

    if (isSpace) {
        brake = 1.0;
    } else if (isBrake) {
        // S: gradual brake, then reverse only after safe near-stop.
        if (phys.speed > 0.15) {
            brake = 0.72;
        } else if (phys.speed < -0.05) {
            // Already reversing: S acts as reverse throttle (hold/reverse).
            throttle = 0.45;
            wantReverse = true;
            brake = 0;
        } else {
            // Near-stop deadband: commit to reverse without brake/throttle oscillation.
            throttle = 0.35;
            wantReverse = true;
            brake = 0;
        }
    } else if (isAlt) {
        brake = 0.72;
    } else if (isAccel && isShift) {
        // Shift+W: gradual accel (ramped by physics/engine, not instant velocity jump).
        throttle = 1.0;
    } else if (isAccel && !isShift) {
        // W: hold speed (no accel). Computed after mass/grade are known.
        holdSpeed = true;
    } else if (isShift && steerActive) {
        // Shift+A/D: accel + steer.
        throttle = 0.75;
    }

    const paxCount = passengerSystem?.getPassengerCount?.()?.onboard || 0;
    const loadDist = passengerSystem?.getLoadDistribution?.() || null;
    const massInfo = computeVehicleMass(paxCount, 0, gameSettings.interior || 'BED20', loadDist);
    phys.massInfo = massInfo;   // share sang updateWorld (massInfo là local của hàm này)

    // Ý lùi = CHỈ do paddle R (muốn lùi), KHÔNG suy từ dấu vận tốc — nếu suy từ
    // speed<0 thì đang trôi lùi mà đạp D vẫn ra lực lùi (đà lùi không chặn nổi).
    const isReverse = wantReverse;

    // ===== HỘP SỐ TỰ ĐỘNG THẬT (PHASE 1) =====
    // Lỗi cũ: `phys.gear = phys.gear` (tự gán chính nó) nên số kẹt ở 1 mãi,
    // trong khi computeVehicleForces lại suy RPM TỪ số đó → vòng lặp khép kín
    // (số 1 ở 100 km/h = 11700 RPM bị cắt về 4500, mô-men sụt → không lên nổi).
    // Nay: số chọn theo TỐC ĐỘ + vùng trễ, RPM suy từ số+bánh (một nguồn duy
    // nhất, có chặn vòng tua tối đa nên số có trần tốc độ theo lý thuyết).
    if (!isReverse) updateGearbox(phys, dt);

    // Độ dốc THẬT + bề mặt của đoạn đường đang chạy (node.y đã grade trong
    // generator). Trước đây truyền hằng 0 → lên/xuống dốc không có lực cản/trợ.
    const road = roadSegmentInfo(phys);
    const gradeRad = road.gradeRad;

    if (holdSpeed) {
        if (Math.abs(phys.speed) < 0.5) {
            throttle = 0;
        } else {
            // W hold speed: feedforward to counter resistive forces, no active acceleration.
            const holdForces = computeVehicleForces(
                phys.speed, 0, 0, phys.gear, false,
                massInfo, gradeRad, PHYSICS_STATE.surfaceWet || false, PHYSICS_STATE.tireGrip || 1.0,
                phys.engineRPM, PHYSICS_STATE.lateralAccel || 0
            );
            const resist = Math.max(0, -holdForces.netForce);
            const fullForces = computeVehicleForces(
                phys.speed, 1, 0, phys.gear, false,
                massInfo, gradeRad, PHYSICS_STATE.surfaceWet || false, PHYSICS_STATE.tireGrip || 1.0,
                phys.engineRPM, PHYSICS_STATE.lateralAccel || 0
            );
            const driveAvail = Math.max(1, fullForces.netForce - holdForces.netForce);
            throttle = Math.max(0, Math.min(0.55, resist / driveAvail));
            // No accel intent: if already able to coast/slightly decel, don't add throttle beyond hold.
            if (holdForces.netForce >= 0) throttle = 0;
        }
    }

    // HẾT XĂNG = KHÔNG đạp ga được nữa. Xe vẫn trôi theo đà/lực cản/phanh.
    if (throttle > 0 && getFuel() <= 0) throttle = 0;

    phys.throttleInput = throttle;
    phys.brakeInput = -brake;

    const forces = computeVehicleForces(
        phys.speed, throttle, brake, phys.gear, isReverse,
        massInfo, gradeRad, PHYSICS_STATE.surfaceWet || false, PHYSICS_STATE.tireGrip || 1.0,
        phys.engineRPM, PHYSICS_STATE.lateralAccel || 0 // friction ellipse — lực ngang hiện tại
    );

    // Traction clamp now lives INSIDE computeVehicleForces (single source of truth).
    // Previously main.js modified forces.netForce as a side-effect after return.

    const accel = forces.netForce / Math.max(1, massInfo.mass);
    phys.speed += accel * dt;
    // Guard NaN/Infinity ngay sau tích phân — một số hỏng từ upstream không
    // được phép lan sang yaw, bánh, HUD, travelClock (toàn bộ game chết theo).
    if (!Number.isFinite(phys.speed)) phys.speed = 0;

    if (phys.speed > phys.maxSpeed) phys.speed = phys.maxSpeed;
    if (phys.speed < phys.maxReverseSpeed) phys.speed = phys.maxReverseSpeed;
    // Chốt đứng yên CHỈ KHI THẢ hết ga/phanh — nếu snapshot điểm 0 vô điều kiện
    // thì mỗi bước xe nhích 0.0067 m/s bị xóa về 0 mãi, xe không bao giờ khởi
    // động được từ v=0 (lỗi "đạp ga đứng yên vĩnh viễn").
    const driveIntent = throttle > 0 || brake > 0;
    if (Math.abs(phys.speed) < 0.02 && !driveIntent) {
        phys.speed = 0;
        phys.isReversing = false;
    } else {
        phys.isReversing = phys.speed < 0;
    }

    // RPM/Số do chính computeVehicleForces tính (một nguồn duy nhất — không
    // còn model RPM song song trong physics_step).
    phys.engineRPM = forces.engineRPM;
    phys.engineLoad = Math.min(1, forces.engineTorque / 800);
    phys.engineTorque = forces.engineTorque;
    phys.enginePowerKW = computeEnginePower(forces.engineTorque, forces.engineRPM);

    // Cập nhật currentSpeedKmh (km/h) từ phys.speed (m/s) — được dùng bởi
    // steering limit, HUD, audio, travelClock. Without this, currentSpeedKmh
    // stays at 0 and the bus never steers correctly.
    phys.currentSpeedKmh = phys.speed * 3.6;

    const speedKmh = Math.abs(phys.currentSpeedKmh);

    // Progressive Steering V1 (spec): fixed accel/return rates + speed max-angle table.
    const isSteeringLeft = keysPressed.has("KeyA");
    const isSteeringRight = keysPressed.has("KeyD");
    if (isSteeringLeft && !isSteeringRight) steerInput = 1;
    else if (isSteeringRight && !isSteeringLeft) steerInput = -1;
    else if (mobileInput.steer !== 0) steerInput = Math.sign(mobileInput.steer);
    else steerInput = 0;

    // Last-press wins already enforced in key handlers; this is a safety guard.
    if (!keysPressed.has("KeyA") && !keysPressed.has("KeyD") && mobileInput.steer === 0) steerInput = 0;

    const maxSteerDeg = getMaxSteerDeg(speedKmh);
    const maxSteerRad = THREE.MathUtils.degToRad(maxSteerDeg);
    steerTarget = steerInput * maxSteerRad;
    // Spec-fixed progressive steering rates; keySens is kept for legacy setting but not applied to V1 rates.
    const rateDeg = steerInput !== 0 ? STEER_ACCEL_DEG_S : STEER_RETURN_DEG_S;
    const maxDelta = THREE.MathUtils.degToRad(rateDeg) * dt;
    steerAngle = moveTowards(steerAngle, steerTarget, maxDelta);
    steerAngle = Math.max(-STEER_MAX_RAD, Math.min(STEER_MAX_RAD, steerAngle));
    if (steerInput === 0 && Math.abs(steerAngle) < 1e-4) steerAngle = 0;

    // VÔ-LĂNG + BÁNH TRƯỚC quay theo góc lái THẬT (Mục G).
    bus.setSteering?.(steerAngle);
    bus.setCockpitSteering?.(steerAngle);

    // D-02: xoay thân theo MỘT mô hình kinematic bicycle (chung với
    // physics_step qua computeYawRate) thay vì công thức rời rạc
    // steerAngle*dt*1.5*sign(speed) — trước đây thân xe xoay khác hoàn toàn
    // gia tốc ngang dùng để tính roll.
    const yawRate = computeYawRate(phys.speed, steerAngle);
    PHYSICS_STATE.roadGradeRad = gradeRad;
    if (yawRate !== 0) bus.group.rotation.y += yawRate * dt;
    
    const tryingToMove = isAccel || isBrake || (isShift && steerActive);
    if (Math.abs(phys.speed) > 0.001) {
        const forward = phys.forwardVector.set(0, 0, 1).applyQuaternion(bus.group.quaternion);
        const moveDistance = phys.speed * dt;
        // ===== NHIÊN LIỆU: tiêu hao theo quãng đường di chuyển (0.30 L/km) =====
        // Trừ RAM ngay (rẻ), ghi localStorage qua flushFuel() định kỳ ở updateHUD.
        const oldX = bus.group.position.x, oldZ = bus.group.position.z;
        const newX = oldX + forward.x * moveDistance;
        const newZ = oldZ + forward.z * moveDistance;

        // ===== VA CHẠM — MTV + TRƯỢT + ĐẨY TỰ THÁO (BUG "2 xe va nhau dính cứng") =====
        // Broad phase hình tròn (r = 10.1 + r_object) -> narrow phase SAT MTV cho
        // từng object (bus = OBB, nhà = hộp xoay, cây = hình tròn).
        // Khi chạm: khối lượng chuyển động đi CÀO VÀO mặt chạm bị bỏ, phần còn
        // lại cho phép chạy — xe TRƯỢT theo thân nhau thoát khỏi va chạm thay vì
        // khóa tọa độ chết (deadlock "2 xe dính cứng" — nguyên nhân đã đo).
        // Chạm trực diện (trượt về 0) trong >2s khi người
        // chơi còn giữ ga/thắng: được ĐẨY NHẸ theo trục xâm nhập nhỏ nhất
        // (≤0.35 m/s, ≤ depth) — thoát khỏi dữ kiện chồng lấn mà không teleport.
        let contactMtv = null;
        let moveDx = newX - oldX, moveDz = newZ - oldZ;
        if (window.collisionSystem) {
            // Broad phase hinh tron (r = 10.1 + 3.0 = 13.1m du bao phu vung
            // 2 OBB 12.8x2.53 co the cham) -> narrow phase SAT MTV loc lai.
            // Truyen y/height de khong bao va cham voi xe dang o tang khac (cau/viaduct).
            const hit = window.collisionSystem.check(
                newX, newZ, PLAYER_HITBOX_QUERY_R, playerColId,
                ['static', 'npc'], bus.group.position.y, 4.0,
                (c) => {
                    const m = mtvForHit(newX, newZ, bus.group.rotation.y, c);
                    if (m && !contactMtv) contactMtv = m;
                    return !!m;
                }
            );
            if (hit && contactMtv) {
                const into = moveDx * contactMtv.nx + moveDz * contactMtv.nz;
                if (into < 0) {
                    // cào vào mặt chạm: bỏ thành phần cào -> trượt dọc mặt
                    moveDx -= contactMtv.nx * into;
                    moveDz -= contactMtv.nz * into;
                    // VA CHẠM THẬT -> physics_step.registerImpact: rung camera +
                    // gằn chấn theo cường độ xâm thực (tốc độ tiếp cận m/s /25)
                    registerImpact(Math.min(1, (Math.abs(into) / Math.max(1e-3, dt)) / 25));
                    // Giữ vận tốc theo QUÃNG ĐƯỜNG CÒN ĐI ĐƯỢC sau khi trượt.
                    // Trước đây speed=0 (va mạnh) hoặc *=0.2 (va nhẹ) bị lặp lại
                    // 15 substep/frame → xe bóp ga hộ người chơi, đạp lùi cũng
                    // chết máy trước khi kịp thoát. Chiếu lại theo forward vừa
                    // giữ cảm giác trượt, vừa đểga/lùi tiếp tục có lực.
                    const escapedSpeed = (moveDx * forward.x + moveDz * forward.z) / dt;
                    phys.speed = Math.max(phys.maxReverseSpeed, Math.min(phys.maxSpeed, escapedSpeed));
                    if (!Number.isFinite(phys.speed)) phys.speed = 0;
                    // currentSpeedKmh đã được set TRƯỚC khối va chạm. Không cập
                    // nhật lại ở đây → đồng hồ/RPM cảm giác/HUD dùng tốc độ cũ dù
                    // thân xe vừa trượt, xe "giả tốc độ" sau mỗi cú đâm nghiêng.
                    phys.currentSpeedKmh = phys.speed * 3.6;
                    // XÓA BUG KHÓA ĐÔI: không còn set hit.data.ai.speed = 0 mỗi frame.
                    // NPC có logic hãm riêng (_checkCollision trong TrafficManager);
                    // việc zeroing liên tục khiến 2 xe ghim vào nhau thành deadlock.
                }
            }
        }

        // BÁNH QUAY theo quãng đường THẬT đã đi SAU collision projection.
        // Dùng phys.speed ở đây là sai: speed đã bị chiếu về 0 sau cú đâm,
        // trong khi thân xe vẫn trượt dọc vật cản -> bánh đứng im giữa đường.
        const movedLen = Math.hypot(moveDx, moveDz);
        // NHIÊN LIỆU tính theo quãng đường THẬT sau collision projection.
        // Trước đây trừ ở trước va chạm theo `moveDistance` (đường dự kiến)
        // -> xe đâm tường đứng im vẫn tốn xăng. Không đốt nhiên liệu khi
        // movedLen ≈ 0 dù người chơi vẫn giữ ga.
        if (movedLen > 1e-5) consumeFuel(movedLen / 1000 * FUEL_PER_KM);
        const spinSign = Math.sign(phys.speed) || 1;
        wheelSpinAngle += (movedLen / (bus.wheelRadius || 0.525)) * spinSign;
        bus.setWheelRotation?.(wheelSpinAngle);


        bus.group.position.x += moveDx;
        bus.group.position.z += moveDz;
        // Reset timer CHỈ khi xe đi được quãng đáng kể. Bản cũ reset ngay khi
        // còn displacement trượt dọc mặt cản -> timer không bao giờ tới 2s/3.5s,
        // biến push-out lẫn auto-rescue thành code chết.
        const stalled = movedLen < Math.max(1e-4, Math.abs(moveDistance) * 0.15);
        if (stalled) {
            // bị chặn gần như hoàn toàn -> đếm thời kẹt.
            // D-09: trước đây ngay sau khối này có `playerStuckT = 0;` vô điều
            // kiện -> bộ đếm bị xóa mỗi frame, không bao giờ đạt 2s nên phần
            // đẩy nhẹ + auto-rescue bên dưới là code chết. Chỉ reset khi xe
            // THOÁT được (nhánh if phía trên).
            playerStuckT += dt;
            if (playerStuckT > 2.0 && tryingToMove && contactMtv) {
                // đẩy nhẹ tách 2 khối; vẫn bounded bởi depth → hết chồng là dừng.
                // Guard contactMtv: nếu check() trả hit mà narrow-phase không có
                // MTV thì nhánh cũ ném TypeError ngay giữa lúc đang kẹt.
                const push = Math.min(0.35 * dt, contactMtv.depth);
                bus.group.position.x += contactMtv.nx * push;
                bus.group.position.z += contactMtv.nz * push;
            }
            // Kẹt cứng > 3.5s mà vẫn giữ ga/thắng/Shift+steer -> cứu hộ V2.
            // Auto recovery uses same V2 pipeline; guard prevents re-entry and false trigger.
            if (playerStuckT > 3.5 && tryingToMove && !recoveryRunning
                && (performance.now() - recoveryLastFailAt > 4000)) {
                playerStuckT = 0;
                void recoverVehicleV2("auto-stuck");
            }
        } else {
            // Đi được quãng thật -> không kẹt, reset bộ đếm.
            playerStuckT = 0;
        }
        } else {
            // speed ≈ 0: vẫn đếm nếu người chơi có ý định di chuyển, để auto-recovery V2 (F9/manual pipeline)
            // có thể kích hoạt thay vì đứng im vĩnh viễn.
            if (tryingToMove) {
                playerStuckT += dt;
                if (playerStuckT > 3.0 && !recoveryRunning
                    && (performance.now() - recoveryLastFailAt > 4000)) {
                    playerStuckT = 0;
                    void recoverVehicleV2("auto-still");
                }
            } else {
                playerStuckT = 0;
            }
        }
    
    // ĐỊA HÌNH PHẲNG TUYỆT ĐỐI - KHÔNG RAYCAST
    // /P42: truyền `yHint` = cao độ xe ĐANG ở. Không có nó thì thuật toán
    // mặt trên cùng phải chọn theo "cao nhất" ⇒ đi ngang dưới cầu vượt là
    // nhảy lên cầu. Có `yHint` thì nó bám đúng mặt xe đang đứng trên đó, và
    // đi lên ramp/cầu vượt vẫn leo được vì cao độ thay đổi liên tục.
    const yHint = bus.group.position.y;
    let targetY = map ? map.getTerrainHeight(bus.group.position.x, bus.group.position.z, yHint) : null;
    if (Number.isFinite(targetY)) {
        targetY += 0.5; // BUS_AXLE — getTerrainHeight trả cao độ MẶT ĐƯỜNG - 0.5
    } else {
        // MAP-000: getTerrainHeight trả null (ngoài lưới chunk đã dựng, vd điểm
        // spawn sân bến chưa stream). Giữ ĐÚNG cao độ xe hiện tại.
        // BUG cũ: gán terrainH = yHint rồi vẫn +0.5 ở dưới -> xe bay +0.5m
        // mỗi substep (15m/s, kể cả đứng yên) vì maxStep luôn >= 0.9.
        if (!_terrainNullWarned) {
            _terrainNullWarned = true;
            console.warn('[tree] getTerrainHeight = null tại', bus.group.position.x.toFixed(1), bus.group.position.z.toFixed(1), '— giữ cao độ hiện tại');
        }
        targetY = yHint;
    }

    // Bám mặt đường MƯỢT mà vẫn không rơi khỏi mặt. 0.9m/substep (=27m/s)
    // đã lớn hơn mọi dốc thật của road graph (đo max ~3.6% ≈ 0.9m/s @90km/h).
    // Hệ số cũ `+0.06*km/h` thành 6.9m/substep ở 100km/h — chỉ cần chọn
    // nhầm mặt cầu là xe "phóng tên" lên không trung.
    const maxStep = 0.9;
    let ny = targetY;
    if (targetY > yHint + maxStep) ny = yHint + maxStep;
    else if (targetY < yHint - maxStep) ny = yHint - maxStep;
    bus.group.position.y = ny;
    
    // Nghiêng/CHÚI thân xe MO PHỎNG GIÁC NHÌN VIA physics_step.js (setBodyMotion
    // chạy trong updateWorld trên MOTION GROUP — phần thân nghiêng, bánh giữ
    // trên root nên KHÔNG chôn lấp xuống asphalt). Block pitch/roll tĩnh gán
    // trực tiếp lên bus.group đã GỠ: kèm BUG DẤU cũ (phanh => đầu ngẩng ngược
    // thực tế) và nghiêng kép khi có motion group.
    
    if (window.collisionSystem) window.collisionSystem.update(playerColId, bus.group.position.x, bus.group.position.z, bus.group.position.y);
    // Chỉ cập nhật matrix của ROOT. Camera system cũng đọc root matrix này;
    // renderer sẽ update world matrix đầy đủ 1 lần trước khi render. Dùng
    // updateMatrixWorld(true) ở đây từng recompose cả 415 mesh nội thất mỗi
    // substep (đã freeze) -> multiplyMatrices thành hotspot.
    bus.group.updateWorldMatrix(false, false);
}

// ===== VEHICLE RECOVERY V2 (F9) =====
// Spec: F9 only, no repeated trigger while running; whole-road-network search
// (no fixed radius cap as global failure), prioritize safe drivable position ahead
// of blocking NPC crowd, same route/direction/lane/right-hand traffic; validate full
// vehicle footprint/collision/lane/direction/continuable path; restore physics/state
// safely; safe failure without teleport/false success.
function _recoveryIsDrivableSegment(s) {
    if (!s) return false;
    if (s.bridge) return false; // conservative: avoid height mismatch/unsupported recovery surface
    const cls = String(s.class || "").toUpperCase();
    if (cls === "TUNNEL" || cls === "ALLEY" || cls === "INTERNAL" || cls === "SERVICE" || cls === "STATION_ACCESS") return false;
    return true;
}

function _recoveryWrapAngle(a) {
    let d = a % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}

function _recoverySegmentPose(g, seg, t, travelDir = 1) {
    const a = g.getNode?.(seg.from); const b = g.getNode?.(seg.to);
    if (!a || !b) return null;
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const rightNx = -uz, rightNz = ux; // right normal of segment direction (from->to)
    const ay = Number.isFinite(a.y) ? a.y : 0;
    const by = Number.isFinite(b.y) ? b.y : ay;
    const baseX = a.x + dx * t;
    const baseZ = a.z + dz * t;
    const baseY = ay + (by - ay) * t;
    const meta = typeof g.getLaneMeta === 'function' ? g.getLaneMeta(seg) : null;
    const laneCenter = meta && typeof meta.laneCenter === 'function'
        ? meta.laneCenter(0)
        : Math.max(1.5, Math.min(3.2, (Number(seg.width || 8) * 0.25)));
    // Right-hand traffic: offset to the right of TRAVEL direction.
    // travelDir=+1 follows segment from->to, right = segment right normal.
    // travelDir=-1 follows to->from, right = -segment right normal.
    const sideSign = travelDir >= 0 ? 1 : -1;
    const offset = laneCenter * sideSign;
    const x = baseX + rightNx * offset;
    const z = baseZ + rightNz * offset;
    const heading = travelDir >= 0 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz);
    return { x, z, y: baseY, heading, seg, t, len, meta, travelDir, laneCenter };
}

function _recoveryFootprintClear(x, z, y, heading) {
    if (!window.collisionSystem) return true;
    const bodyR = Math.hypot(OBB_HALF_LEN, OBB_HALF_W);
    const blocked = window.collisionSystem.check(
        x, z, bodyR * 0.9, playerColId, ['static', 'npc'], y, 4.0,
        (col) => !!mtvForHit(x, z, heading, col)
    );
    return !blocked;
}

function _recoveryNpcCrowdScore(x, z, heading) {
    const vehicles = trafficManager?.getActiveVehicles?.() || trafficManager?.aiVehicles || [];
    let crowd = 0;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const vx = v?.group?.position?.x ?? v?.collider?.x;
        const vz = v?.group?.position?.z ?? v?.collider?.z;
        if (!Number.isFinite(vx) || !Number.isFinite(vz)) continue;
        const rx = vx - x, rz = vz - z;
        const d2 = rx * rx + rz * rz;
        if (d2 > 45 * 45) continue;
        const ahead = rx * fx + rz * fz;
        const side = Math.abs(rx * fz - rz * fx);
        if (ahead > -8 && ahead < 28 && side < 7) crowd += 1 / Math.max(4, d2);
    }
    return crowd;
}

function _recoveryContinuable(g, seg, travelDir, heading, depth = 2) {
    if (!seg || depth <= 0) return false;
    const forwardNode = travelDir >= 0 ? seg.to : seg.from;
    const nbrs = typeof g.neighbors === 'function' ? g.neighbors(forwardNode) : [];
    if (!Array.isArray(nbrs) || nbrs.length === 0) return false;

    for (let i = 0; i < nbrs.length; i++) {
        const e = nbrs[i];
        if (!e || e.seg === seg.id) continue;
        const nextSeg = g.getSegment?.(e.seg);
        if (!_recoveryIsDrivableSegment(nextSeg)) continue;

        const na = g.getNode?.(nextSeg.from), nb = g.getNode?.(nextSeg.to);
        if (!na || !nb) continue;
        const ndx = nb.x - na.x, ndz = nb.z - na.z;
        const h1 = Math.atan2(ndx, ndz);
        const h2 = Math.atan2(-ndx, -ndz);

        // Determine travel direction on next segment when entering from forwardNode.
        let nextTravelDir = 1;
        if (nextSeg.from === forwardNode) nextTravelDir = 1;
        else if (nextSeg.to === forwardNode) nextTravelDir = -1;
        else continue;
        if (nextSeg.twoWay === false && nextTravelDir !== 1) continue;
        const nextHeading = nextTravelDir === 1 ? h1 : h2;
        const delta = Math.abs(_recoveryWrapAngle(nextHeading - heading));
        // Reject near-U-turn continuations; allow forward/sensible turns.
        if (delta > Math.PI * 0.72) continue;
        if (depth === 1) return true;
        if (_recoveryContinuable(g, nextSeg, nextTravelDir, nextHeading, depth - 1)) return true;
    }
    return false;
}

function _recoveryApplyPose(pose, reason) {
    if (!pose || !bus?.group) return false;
    const h = map?.getTerrainHeight?.(pose.x, pose.z, pose.y);
    const y = Number.isFinite(h) ? h + 0.5 : (Number.isFinite(pose.y) ? pose.y : bus.group.position.y);
    if (!Number.isFinite(y)) return false;

    // Restore physics/state safely before teleporting to avoid stale velocity/collision.
    vehiclePhysics.speed = 0;
    vehiclePhysics.currentSpeedKmh = 0;
    vehiclePhysics.throttleInput = 0;
    vehiclePhysics.brakeInput = 0;
    vehiclePhysics.engineRPM = 800;
    vehiclePhysics.gear = 1;
    vehiclePhysics.gearTarget = 1;
    vehiclePhysics.isReversing = false;
    PHYSICS_STATE.speed = 0;
    PHYSICS_STATE.speedKmh = 0;
    PHYSICS_STATE.lateralAccel = 0;
    PHYSICS_STATE.yawRate = 0;
    PHYSICS_STATE.impactIntensity = 0;
    PHYSICS_STATE.throttleInput = 0;
    PHYSICS_STATE.brakeInput = 0;
    PHYSICS_STATE.gear = 1;
    PHYSICS_STATE.isReversing = false;
    steerAngle = 0; steerTarget = 0; steerInput = 0;
    playerStuckT = 0;
    clearPressedKeys();

    bus.group.position.set(pose.x, y, pose.z);
    bus.group.rotation.y = pose.heading;
    bus.setSteering?.(0);
    bus.setCockpitSteering?.(0);
    bus.setWheelRotation?.(wheelSpinAngle || 0);
    bus.group.updateWorldMatrix(false, false);
    if (window.collisionSystem) window.collisionSystem.update(playerColId, pose.x, pose.z, y);
    // Validate post-apply: if still colliding, fail safely (do not claim success).
    if (!_recoveryFootprintClear(pose.x, pose.z, y, pose.heading)) return false;
    ui?.toast(`[icon:wrench] Recovery V2: đã đưa xe về vị trí an toàn (${reason})`);
    return true;
}

async function recoverVehicleV2(reason = "manual") {
    if (recoveryRunning) return false;
    if (!bus?.group || gameState !== "playing") return false;
    const g = map?.getRoadGraph?.();
    if (!g || !Array.isArray(g.segments) || !g.getNode) {
        ui?.toast("[icon:x] Recovery V2: road graph chưa sẵn sàng", true);
        return false;
    }

    recoveryRunning = true;
    try {
        const px = bus.group.position.x, pz = bus.group.position.z;
        const curHeading = bus.group.rotation.y;
        const fx = Math.sin(curHeading), fz = Math.cos(curHeading);
        const allSegs = g.segments;
        const candidates = [];
        const wrap = _recoveryWrapAngle;

        // Detect blocking NPC crowd ahead in current heading corridor (spec: ahead of blocking NPC crowd).
        let blockAhead = 0;
        {
            const vehicles = trafficManager?.getActiveVehicles?.() || trafficManager?.aiVehicles || [];
            for (let i = 0; i < vehicles.length; i++) {
                const v = vehicles[i];
                const vx = v?.group?.position?.x ?? v?.collider?.x;
                const vz = v?.group?.position?.z ?? v?.collider?.z;
                if (!Number.isFinite(vx) || !Number.isFinite(vz)) continue;
                const rx = vx - px, rz = vz - pz;
                const ahead = rx * fx + rz * fz;
                const side = Math.abs(rx * fz - rz * fx);
                if (ahead > -2 && ahead < 35 && side < 4.5) {
                    blockAhead = Math.max(blockAhead, ahead + 8);
                }
            }
        }

        // Whole-road-network search (no fixed radius cap as global failure): scan all segments.
        for (let i = 0; i < allSegs.length; i++) {
            const s = allSegs[i];
            if (!_recoveryIsDrivableSegment(s)) continue;
            const a = g.getNode(s.from), b = g.getNode(s.to);
            if (!a || !b) continue;
            const dx = b.x - a.x, dz = b.z - a.z;
            const l2 = dx * dx + dz * dz;
            if (l2 < 1e-4) continue;
            let t = ((px - a.x) * dx + (pz - a.z) * dz) / l2;
            t = Math.max(0.05, Math.min(0.95, t));
            const projX = a.x + dx * t, projZ = a.z + dz * t;
            const rx = projX - px, rz = projZ - pz;
            const d2 = rx * rx + rz * rz;
            const ahead = rx * fx + rz * fz;
            const th1 = Math.atan2(dx, dz), th2 = th1 + Math.PI;
            let dirPick = Math.abs(wrap(th1 - curHeading)) <= Math.abs(wrap(th2 - curHeading)) ? 1 : -1;
            // Respect one-way segments: twoWay===false means travel from->to only.
            if (s.twoWay === false) dirPick = 1;
            const pose = _recoverySegmentPose(g, s, t, dirPick);
            if (!pose) continue;
            pose.ahead = ahead;
            pose.d2 = d2;
            pose.dirDelta = Math.abs(wrap(pose.heading - curHeading));
            const aheadOfBlock = blockAhead > 0 ? (ahead >= blockAhead ? -1200 : 1200) : 0;
            // Prefer continuable, same direction, ahead, near; crowd/block scored later.
            pose.baseScore = (ahead > 0 ? -1500 : 0) + aheadOfBlock + pose.dirDelta * 350 + Math.sqrt(d2) * 0.25;
            candidates.push(pose);
        }

        candidates.sort((a, b) => a.baseScore - b.baseScore);

        const routePts = map?.getRouteWaypoints?.(currentRouteId) || g.getRouteWaypoints?.(currentRouteId) || [];
        const routeSegIds = new Set();
        if (routePts.length >= 2) {
            const probeSegs = typeof g.segmentsNear === 'function' ? null : allSegs;
            for (let i = 0; i < routePts.length - 1; i++) {
                const p0 = routePts[i], p1 = routePts[i + 1];
                const dxr = p1.x - p0.x, dzr = p1.z - p0.z;
                const l2r = dxr * dxr + dzr * dzr;
                if (l2r < 1e-4) continue;
                const samples = [0.1, 0.5, 0.9];
                for (let si = 0; si < samples.length; si++) {
                    const t = samples[si];
                    const sx = p0.x + dxr * t, sz = p0.z + dzr * t;
                    const near = probeSegs || g.segmentsNear(sx, sz, 80);
                    for (let ni = 0; ni < near.length; ni++) {
                        const ns = near[ni];
                        if (!ns?.id) continue;
                        const a = g.getNode(ns.from), b = g.getNode(ns.to);
                        if (!a || !b) continue;
                        const dx = b.x - a.x, dz = b.z - a.z;
                        const l2 = dx * dx + dz * dz || 1;
                        let tt = ((sx - a.x) * dx + (sz - a.z) * dz) / l2;
                        tt = Math.max(0, Math.min(1, tt));
                        const ex = sx - (a.x + dx * tt), ez = sz - (a.z + dz * tt);
                        if (ex * ex + ez * ez < 45 * 45) routeSegIds.add(ns.id);
                    }
                }
            }
        }

        const maxChecks = Math.min(candidates.length, 300);
        let best = null;
        let bestScore = Infinity;
        for (let i = 0; i < maxChecks; i++) {
            const c = candidates[i];
            const h = map?.getTerrainHeight?.(c.x, c.z, c.y);
            const y = Number.isFinite(h) ? h + 0.5 : c.y;
            if (!Number.isFinite(y)) continue;
            if (c.dirDelta > Math.PI * 0.65) continue;
            if (!_recoveryContinuable(g, c.seg, c.travelDir, c.heading)) continue;
            if (!_recoveryFootprintClear(c.x, c.z, y, c.heading)) continue;
            const crowd = _recoveryNpcCrowdScore(c.x, c.z, c.heading);
            const onRoute = routeSegIds.size > 0 && routeSegIds.has(c.seg.id);
            // Score: ahead preferred, same direction, continuable, low crowd, near; prefer current route corridor.
            const score = c.baseScore + crowd * 2500 + (routeSegIds.size > 0 ? (onRoute ? -700 : 350) : 0);
            if (score < bestScore) {
                best = { ...c, y, score, crowd, onRoute };
                bestScore = score;
                if (c.ahead > 5 && c.dirDelta < 0.35 && crowd < 0.02 && Math.sqrt(c.d2) < 120 && (routeSegIds.size === 0 || onRoute)) break;
            }
        }

        if (!best) {
            recoveryLastFailAt = performance.now();
            recoveryLastResult = { ok: false, reason, at: recoveryLastFailAt, candidates: candidates.length, checked: maxChecks, routeSegs: routeSegIds.size };
            ui?.toast("[icon:x] Recovery V2: không tìm thấy vị trí an toàn/tiếp tục được", true);
            return false;
        }

        const ok = _recoveryApplyPose(best, reason);
        if (!ok) {
            recoveryLastFailAt = performance.now();
            recoveryLastResult = { ok: false, reason, at: recoveryLastFailAt, stage: 'post-apply', segId: best.seg?.id, score: +best.score.toFixed(2) };
            ui?.toast("[icon:x] Recovery V2: vị trí ứng viên không an toàn sau kiểm tra cuối", true);
            return false;
        }
        recoveryLastFailAt = 0;
        recoveryLastResult = { ok: true, reason, at: performance.now(), segId: best.seg?.id, score: +best.score.toFixed(2), ahead: +best.ahead.toFixed(2), crowd: +best.crowd.toFixed(4), onRoute: !!best.onRoute };
        return true;
    } finally {
        recoveryRunning = false;
    }
}

// Backward-compatible alias for older call sites; behavior is now V2.
function rescuePlayerToNearestRoad() {
    if (recoveryRunning) return false;
    void recoverVehicleV2("legacy-rescue");
    return true;
}

let inputHooked = false;
/** Nút cảm ứng cho điện thoại. index.html có sẵn 5 nút + vô lăng nhưng trước
 *  đây KHÔNG có handler nào: mobileInput chỉ được đọc, không bao giờ được ghi
 *  → mở bằng UA Android là xe chết máy dù nút hiện đầy đủ. Dùng Pointer Events
 *  (chuột + cảm ứng chung một đường), có setPointerCapture để thả ngoài nút vẫn
 *  nhả ga/phanh — không để xe đạp ga mãi khi rời ngón tay. */
function setMobileControlsVisible(visible) {
    const root = document.getElementById('mobile-controls');
    if (root) root.style.display = (visible && isMobile) ? 'block' : 'none';
}
function initMobileControls() {
    const root = document.getElementById('mobile-controls');
    if (!root) return;
    setMobileControlsVisible(true);
    if (!isMobile) return;   // desktop: không gắn listener vô ích

    const bindHold = (id, key) => {
        const el = document.getElementById(id);
        if (!el) return;
        const release = () => { mobileInput[key] = 0; };
        el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            try { el.setPointerCapture(e.pointerId); } catch (_) { }
            mobileInput[key] = 1;
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            el.addEventListener(ev, release);
        }
    };
    bindHold('m-gas', 'accel');
    bindHold('m-brake', 'brake');

    // Còi / đèn / cửa: action một lần, khớp y hệt phím H / F / K (không tạo
    // đường dẫn thứ hai làm lệch trạng thái đèn/cửa giữa keyboard và touch).
    document.getElementById('m-horn')?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (performance.now() - lastHornPressTime > 300 && bus) {
            lastHornPressTime = performance.now();
            audioSystem?.horn(0.45);
            ui?.toast("[icon:horn] Bim bim!");
        }
    });
    document.getElementById('m-light')?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!bus) return;
        bus.areLightsOn = !bus.areLightsOn;
        bus.setHeadlights?.(bus.areLightsOn);
        bus.setTaillights?.(bus.areLightsOn);
        ui?.toast(`[icon:light] Đèn ${bus.areLightsOn ? 'BẬT' : 'TẮT'}`);
    });
    document.getElementById('m-door')?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!bus) return;
        doorTarget = doorTarget === 0 ? 1 : 0;
        bus.doorOpen = false;
        resetDoorService();
        ui?.toast(`[icon:door] Cửa ${doorTarget === 1 ? 'MỞ' : 'ĐÓNG'}`);
    });

    const wheel = document.getElementById('steering-wheel');
    const knob = document.getElementById('wheel-knob');
    if (wheel) {
        let steerPointer = null;
        const applySteer = (e) => {
            const r = wheel.getBoundingClientRect();
            const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
            // Phải trên vô lăng = đánh lái PHẢI (phys dùng + cho trái/A).
            mobileInput.steer = -nx;
            if (knob) knob.style.left = `${50 + nx * 30}%`;
        };
        wheel.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            try { wheel.setPointerCapture(e.pointerId); } catch (_) { }
            steerPointer = e.pointerId;
            applySteer(e);
        });
        wheel.addEventListener('pointermove', (e) => {
            if (steerPointer === e.pointerId) applySteer(e);
        });
        const releaseSteer = () => {
            steerPointer = null;
            mobileInput.steer = 0;
            if (knob) knob.style.left = '50%';
        };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            wheel.addEventListener(ev, releaseSteer);
        }
    }
}

function initInput() {
    // Neu retry sau loi load, initInput chay lai -> listener kep -> phim bam 2 lan.
    if (inputHooked) return;
    inputHooked = true;
    initMobileControls();

    window.addEventListener("keydown", (e) => {
        const code = resolveEventCode(e);
        // Dang gop chu (IME) van cho phep nhan phim dieu khien, nhung khong
        // preventDefault de khong lam nghen giao dien gop chu cua IME.
        const composing = e.isComposing === true || e.keyCode === 229;
        keyDiagPush("D", e);

        if (isConsoleOpen) {
            // Dang mo console: chi Enter/Escape, con lai de nguyen cho o gõ text.
            if (code === "Enter" || code === "NumpadEnter") {
                const cmd = ui.els.consoleInput.value.trim();
                handleCommand(cmd);
            } else if (code === "Escape") {
                isConsoleOpen = false;
                ui.hideConsole();
            }
            return;
        }
        // Dang focus vao o input/textarea/contenteditable (settings, UV skin...)
        // -> nhuong het cho UI, khong dua phim vao keysPressed.
        if (isEditableTarget(e.target)) return;

        if (code === "Slash" && !composing && !e.shiftKey) {
            e.preventDefault();
            isConsoleOpen = true;
            clearPressedKeys();
            ui.showConsole();
            return;
        }
        // ESC xử lý ở handler document (setupMenuEvents) — KHÔNG xử lý ở đây
        // để tránh 2 listener cùng bắt ESC (sẽ toggle 2 lần = không đổi).
        // F3: bat/tat panel debug giao thong (khong anh huong gameplay)
        if (code === "F3") { e.preventDefault(); if (trafficDebug) trafficDebug.toggle(); return; }
        if (gameState !== "playing" || paused) return;
        if (!code) return;   // khong resolve duoc -> bo qua, khong bia phim ao

        const _now = performance.now();

        const _physCode = (typeof e.code === "string" && e.code.length > 0 && e.code !== "Unidentified") ? e.code : null;

        const hasPhysicalEvidence = !!(_physCode || legacyKeyCodeToCode(e));
        if (code === "KeyA" || code === "KeyD") {
            if (keysPressed.has(code) && !steerReleaseAt.has(code) && !hasPhysicalEvidence && !e.repeat) return;
            if (hasPhysicalEvidence) {
                physicalSteerKeys.add(code);
                imeSteerKeys.delete(code);
                imeSteerRefreshUntil.delete(code);
            } else {
                imeSteerKeys.add(code);
                imeSteerRefreshUntil.set(code, _now + IME_STEER_REFRESH_MS);
            }
        }

        steerReleaseAt.delete(code);
        keysPressed.set(code, _now);
        if (imeSteerKeys.has(code)) imeSteerRefreshUntil.set(code, _now + IME_STEER_REFRESH_MS);
        for (const k of keysPressed.keys()) {
            if (k === "KeyA" || k === "KeyD") {
                // Giữ A/D sống khi phím KHÁC được bấm — kể cả phím đó bị IME
                // nuốt code ( UniKey xuất "ư" cho W ). Chỉ bỏ qua nếu A/D
                // không còn bằng chứng vật lý/IME → đúng ghost cần dọn.
                if (physicalSteerKeys.has(k) ||
                    (imeSteerKeys.has(k) && _now < (imeSteerRefreshUntil.get(k) || 0))) keysPressed.set(k, _now);
                continue;
            }
            keysPressed.set(k, _now);
        }
        // LÁI: phím vừa bấm giành quyền, xóa phím đối xứng -> A và D không bao giờ
        // cùng sống trong map. Phím lái ma bị xóa NGAY khi người chơi bấm hướng còn
        // lại, nên lỗi "bấm lái phải không có tác dụng" không thể xảy ra — đây là
        // phân quyền input (last-press wins), không phải khóa hay ép steering = 0.
        if (code === "KeyA") {
            keysPressed.delete("KeyD");
            steerReleaseAt.delete("KeyD");
            physicalSteerKeys.delete("KeyD");
            imeSteerKeys.delete("KeyD");
            imeSteerRefreshUntil.delete("KeyD");
        } else if (code === "KeyD") {
            keysPressed.delete("KeyA");
            steerReleaseAt.delete("KeyA");
            physicalSteerKeys.delete("KeyA");
            imeSteerKeys.delete("KeyA");
            imeSteerRefreshUntil.delete("KeyA");
        }
        if (keysPressed.has("KeyA") && keysPressed.has("KeyD")) {
            keysPressed.delete("KeyA");
            keysPressed.delete("KeyD");
            steerReleaseAt.delete("KeyA");
            steerReleaseAt.delete("KeyD");
            physicalSteerKeys.delete("KeyA");
            physicalSteerKeys.delete("KeyD");
            imeSteerKeys.delete("KeyA");
            imeSteerKeys.delete("KeyD");
            imeSteerRefreshUntil.delete("KeyA");
            imeSteerRefreshUntil.delete("KeyD");
        }
        // Shift/Alt không auto-repeat khi phím khác được nhấn -> sync từ state vật lý.
        // e.shiftKey/e.altKey vẫn đúng khi IME đang gộp chữ, nên KHÔNG bỏ qua
        // block này lúc composing — nếu không Shift+W+A mất boost ngay khi bật UniKey.
        shiftHeldPhysical = !!e.shiftKey;
        if (e.shiftKey) {
            if (!keysPressed.has("ShiftLeft") && !keysPressed.has("ShiftRight")) keysPressed.set("ShiftLeft", _now);
        } else if (!code.startsWith("Shift")) {
            keysPressed.delete("ShiftLeft"); keysPressed.delete("ShiftRight");
        }
        if (e.altKey) {
            if (!keysPressed.has("AltLeft") && !keysPressed.has("AltRight")) keysPressed.set("AltLeft", _now);
        } else if (!code.startsWith("Alt")) {
            keysPressed.delete("AltLeft"); keysPressed.delete("AltRight");
        }
        if (!composing && ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "AltLeft", "AltRight"].includes(code)) e.preventDefault();
        if (e.repeat) return;   // phim tac vu chi xu ly khi VUA bam, khong khi nhan giu

        // F9: Vehicle Recovery V2 (spec). No repeated trigger while running.
        if (code === "F9" && bus && gameState === "playing" && !recoveryRunning) {
            e.preventDefault();
            void recoverVehicleV2("manual");
        }

        if (code === "KeyF" && performance.now() - lastFPressTime > 150 && bus) {
            // F = công tắc đèn pha + đèn xe (đuôi). LED nội thất đi riêng qua L.
            lastFPressTime = performance.now();
            bus.areLightsOn = !bus.areLightsOn;
            bus.setHeadlights?.(bus.areLightsOn);
            bus.setTaillights?.(bus.areLightsOn);
            ui?.toast(`[icon:light] Đèn ${bus.areLightsOn ? 'BẬT' : 'TẮT'}`);
        }
        if (code === "KeyK" && bus) {
            doorTarget = doorTarget === 0 ? 1 : 0;
            bus.doorOpen = false;
            resetDoorService();
            ui?.toast(`[icon:door] Cửa ${doorTarget === 1 ? 'MỞ' : 'ĐÓNG'}`);
        }
        if (code === "KeyL" && bus) {
            const heldDigit = LED_GROUP_NAMES.findIndex((_, i) => keysPressed.has(`Digit${i + 1}`));
            ledChordUsed = heldDigit >= 0;
            if (heldDigit >= 0) toggleLedGroup(heldDigit);
            // Master on/off chuyển sang lúc NHẢ L. Nếu bấm L rồi mới bấm số,
            // toggle master ở keydown sẽ làm L+1..5 vừa đổi nhóm vừa tắt cả đèn.
        }
        if (/^Digit[1-5]$/.test(code) && bus && keysPressed.has("KeyL")) {
            ledChordUsed = true;
            toggleLedGroup(Number(code.slice(-1)) - 1);
        }
        if (code === "KeyT" && bus) {
            toggleSeatTv();
        }
        if (code === "KeyH" && performance.now() - lastHornPressTime > 300) {
            lastHornPressTime = performance.now();
            audioSystem?.horn(0.45);     // còi xe THẬT (HTMLAudioElement)
            ui?.toast("[icon:horn] Bim bim!");
        }
        if (code === "KeyC" && performance.now() - lastCameraPressTime > 200 && cameraSystem) {
            lastCameraPressTime = performance.now();
            cameraSystem.cycleNext();
        }
    });

    window.addEventListener("keyup", (e) => {
        const code = resolveEventCode(e);
        keyDiagPush("U", e);
        shiftHeldPhysical = !!e.shiftKey;
        if (!shiftHeldPhysical && !code?.startsWith("Shift")) {
            keysPressed.delete("ShiftLeft"); keysPressed.delete("ShiftRight");
        }
        if (code) {
            const upTime = performance.now();
            if (code === "KeyA" || code === "KeyD") {
                physicalSteerKeys.delete(code);
                imeSteerKeys.delete(code);
                imeSteerRefreshUntil.delete(code);
                if (keysPressed.has(code)) steerReleaseAt.set(code, upTime + STEER_KEY_MIN_HOLD_MS);
            } else {
                keysPressed.delete(code);
                steerReleaseAt.delete(code);
            }
            if (code === "KeyL" && bus && !ledChordUsed) {
                bus.setInteriorLed?.(!bus.interiorLedOn);
                ui?.toast(`[icon:light] LED xe ${bus.interiorLedOn ? 'BẬT' : 'TẮT'}`);
            }
            if (code === "KeyL") ledChordUsed = false;
            return;
        }

        const imeSwallow = (e.isComposing === true || e.keyCode === 229 || (!e.code && !e.key));
        const upPhys = typeof e.code === "string" && e.code.length > 0 && e.code !== "Unidentified";
        if ((imeSwallow || !upPhys) && (keysPressed.has("KeyA") || keysPressed.has("KeyD"))) {
            const releaseAt = performance.now() + STEER_KEY_MIN_HOLD_MS;
            for (const k of ["KeyA", "KeyD"]) {
                if (keysPressed.has(k)) {
                    steerReleaseAt.set(k, releaseAt);
                    physicalSteerKeys.delete(k);
                    imeSteerKeys.delete(k);
                    imeSteerRefreshUntil.delete(k);
                }
            }
        }
    });

    window.addEventListener("blur", clearPressedKeys);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearPressedKeys(); });
}

const LED_GROUP_NAMES = ["ceiling", "trim", "exterior", "body", "cabin"];
const LED_GROUP_LABELS = ["trần", "viền/lối đi", "ngoại thất", "thân xe", "cabin (bóng nóc)"];

function ledLevelText(level) {
    if (level === 0) return 'TẮT';
    return level >= 1 ? 'SÁNG MẠNH' : 'SÁNG YẾU';
}

function toggleLedGroup(index) {
    const name = LED_GROUP_NAMES[index];
    if (!name || !bus?.cycleLedGroup) return;
    const state = bus.cycleLedGroup(name);
    ui?.toast(`[icon:light] LED ${LED_GROUP_LABELS[index]} ${ledLevelText(state[name])}`);
}

function toggleSeatTv() {
    if (!bus?.togglePassengerTv) return;
    const mode = cameraSystem?.modes?.[cameraSystem.currentIndex] || '';
    const m = /^seat_(\d+)$/.exec(mode);
    if (!m || !interior?.paxTv) {
        bus.togglePassengerTv('all');
        ui?.toast('[icon:check] TV giường: bật/tắt tất cả');
        return;
    }
    const seat = cameraSystem.seats?.[Number(m[1])]?.localPos;
    if (!seat) return;
    const positions = interior.paxTv.positions;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < positions.length; i++) {
        const p = positions[i];
        const d = (p.x - seat.x) ** 2 + (p.y - seat.y) ** 2 + (p.z - seat.z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return;
    bus.togglePassengerTv(best);
    ui?.toast(`[icon:check] TV giường ${best + 1} ${bus.getPassengerTvState?.()[best] ? 'BẬT' : 'TẮT'}`);
}

function handleCommand(cmd) {
    const parts = cmd.split(" ");
    if (parts[0] === "keys") {
        // DIAG phím: "keys" lần 1 = BẬT ghi, "keys" lần 2 = TẮT + in dump.
        keyDiagOn = !keyDiagOn;
        if (keyDiagOn) {
            keyDiagLog.length = 0;
            ui.toast("[icon:check] Đang GHI phím — bật UniKey bấm thử W/A/S/D, rồi gõ lại lệnh: keys");
        } else {
            keyDiagDump();
        }
        return;
    }
    if (parts[0] === "tv") {
        const state = bus?.getPassengerTvState?.() || [];
        const sub = (parts[1] || "").toLowerCase();
        const val = (parts[2] || "").toLowerCase();
        if (sub === "list") {
            ui.toast(`[icon:check] TV giường: ${state.filter(Boolean).length}/${state.length} đang bật`);
        } else if (sub === "all" || sub === "") {
            if (val === "on" || val === "off") bus?.setPassengerTv?.('all', val === 'on');
            else bus?.togglePassengerTv?.('all');
            ui.toast(`[icon:check] TV giường: ${bus?.getPassengerTvState?.().filter(Boolean).length || 0}/${state.length} đang bật`);
        } else {
            const idx = Number(sub) - 1;
            if (!Number.isInteger(idx) || idx < 0 || idx >= state.length) {
                ui.toast(`[icon:x] Cú pháp: tv <1-${state.length}> [on|off] | tv all [on|off]`, true);
            } else {
                if (val === "on" || val === "off") bus?.setPassengerTv?.(idx, val === 'on');
                else bus?.togglePassengerTv?.(idx);
                ui.toast(`[icon:check] TV giường ${idx + 1}: ${bus?.getPassengerTvState?.()[idx] ? 'BẬT' : 'TẮT'}`);
            }
        }
    } else if (parts[0] === "led") {
        const sub = (parts[1] || "").toLowerCase();
        const val = (parts[2] || "").toLowerCase();
        if (sub === "all" || sub === "") {
            if (val === "on" || val === "off") bus?.setInteriorLed?.(val === 'on');
            else bus?.setInteriorLed?.(!bus?.interiorLedOn);
            ui.toast(`[icon:light] LED xe ${bus?.interiorLedOn ? 'BẬT' : 'TẮT'}`);
        } else {
            const idx = Number(sub) - 1;
            if (idx < 0 || idx >= LED_GROUP_NAMES.length) {
                ui.toast(`[icon:x] Cú pháp: led <1-${LED_GROUP_NAMES.length}> [on|off] | led all [on|off]`, true);
            } else {
                const name = LED_GROUP_NAMES[idx];
                if (val === "on") bus?.setLedGroup?.(name, true);
                else if (val === "off") bus?.setLedGroup?.(name, false);
                else toggleLedGroup(idx);
                const level = bus?.getLedLevels?.()?.[name];
                ui.toast(`[icon:light] LED ${LED_GROUP_LABELS[idx]} ${ledLevelText(level)}`);
            }
        }
    } else if (parts[0] === "time" && parts[1]) {
        const tp = parts[1].split("/");
        if (tp.length === 2) {
            const h = parseInt(tp[0]), m = parseInt(tp[1]);
            if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
                if (!lighting) {
                    ui.toast("[icon:x] Chưa vào game — không thể đổi giờ!", true);
                    return;
                }
                lighting.setGameTime(h * 60 + m);
                ui.toast(`[icon:check] Đã đặt thời gian thành ${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}`);
            } else { ui.toast("[icon:x] Thời gian không hợp lệ!", true); }
        } else { ui.toast("[icon:x] Cú pháp: time HH/MM", true); }
    } else if (parts[0] === "speed" && parts[1]) {
        // V do người chơi chọn: đổi ngay ETA = D / V trong TravelClock.
        const v = Number(parts[1]);
        if (!Number.isFinite(v) || v < 40 || v > 140) {
            ui.toast("[icon:x] Cú pháp: speed 40..140 (km/h)", true);
        } else if (!travelClock) {
            ui.toast("[icon:x] Chưa vào game — không thể đổi V!", true);
        } else {
            gameSettings.plannedSpeedKmh = travelClock.setPlannedSpeedKmh(v);
            syncSettingsUI();
            saveSettingsToStorage();   // console cũng là cửa vào settings
            const eta = travelClock.getETA();
            const eh = Math.floor(eta / 60) % 24, em = Math.floor(eta % 60);
            ui.toast(`[icon:check] V = ${v} km/h · ETA ${eh.toString().padStart(2,'0')}:${em.toString().padStart(2,'0')}`);
        }
    } else if (parts[0] === "traffic") {
        // Lệnh debug giao thông: traffic | traffic check | traffic spawn <n> | traffic info
        const sub = (parts[1] || "").toLowerCase();
        if (!trafficManager) {
            ui.toast("[icon:x] Chưa vào game / chưa có traffic manager!", true);
        } else if (sub === "check") {
            if (!trafficDebug) { ui.toast("[icon:x] Thiếu TrafficDebug!", true); }
            else {
                const r = trafficDebug.runSelfCheck();
                if (!trafficDebug.enabled) trafficDebug.toggle(true);
                ui.toast(r.pass
                    ? `[icon:check] SELF-CHECK PASS: ${r.checked} xe đều đi bên phải, đúng chiều`
                    : `[icon:x] SELF-CHECK FAIL: sai lề ${r.wrongSide}, sai hướng ${r.wrongHeading}, lều mép ${r.offRoad}`, !r.pass);
            }
        } else if (sub === "spawn") {
            const n = parseInt(parts[2]);
            if (isNaN(n) || n < 0 || n > 60) { ui.toast("[icon:x] Cú pháp: traffic spawn <0-60>", true); }
            else {
                trafficManager.maxVehicles = n;
                gameSettings.npcDensity = n;
                syncSettingsUI();
                saveSettingsToStorage();
                ui.toast(`[icon:check] Mật độ NPC = ${n} (preset cho phép ${trafficManager.graphics.settings.maxActiveTraffic})`);
            }
        } else if (sub === "info") {
            const i = trafficManager.getDebugInfo();
            ui.toast(`NPC ${i.active}/${i.max} · đang chạy ${i.moving} · pool ${i.pooled} · spawn ${i.spawnDistance}m · despawn ${i.despawnDistance}m`);
        } else {
            const on = trafficDebug ? trafficDebug.toggle() : false;
            ui.toast(on ? "[icon:check] Traffic debug: ON (nhấn F3 để tắt)" : "Traffic debug: OFF");
        }
    } else if (parts[0] === "surface") {
        // DEBUG: "Xe rơi ở đâu?" — road segment + collision box
        // + transform tại vị trí xe hiện tại
        if (!map || !bus?.group) {
            ui.toast("[icon:x] Chưa vào game!", true);
        } else {
            const info = map.debugSurfaceAt(
                bus.group.position.x, bus.group.position.z, bus.group.position.y);
            if (!info) ui.toast("[icon:dot] Ngoài mặt đường — đang ở terrain", true);
            else ui.toast(
                `[icon:road] ${info.roadType} · ${info.roadId} · seg ${info.segId}` +
                ` · box #${info.collisionId}` +
                ` · Y=${info.surfaceY.toFixed(2)}m` +
                ` · lệch tâm ${info.offsetFromCenter.toFixed(1)}m`);
        }
    } else { ui.toast("[icon:x] Lệnh không xác định!", true); }
    isConsoleOpen = false;
    ui.hideConsole();
}

function togglePause() {
    // BUG CU: `if (gameState === "playing") paused = true;` luon chay khi dang
    // choi, nen `else if (paused)` KHONG BAO GIO duoc thuc thi -> nhan Escape
    // lan 1 pause, lan 2 van pause, lan 3 van pause... game bi khoa pause, chunk
    // khong load (loadedChunks = 0), xe khong di duoc.
    if (gameState !== "playing") return;
    togglePauseMenu();
}

// ===== QUẢN LÝ GIAO DIỆN: MENU TẠM DỪNG (ESC) + POPUP =====
let pauseMenuOpen = false;
let settingsDirty = false;     // người chơi đã sửa setting nhưng chưa Lưu
let audioSystem = null;
let musicPlayer = null;
let csgtManager = null;        // HUD giới hạn tốc độ + cảnh báo CSGT (js/csgt.js)
const interfaceAnimations = new WeakMap();

function setAnimatedVisibility(element, visible, display = "block") {
    if (!element) return;
    interfaceAnimations.get(element)?.cancel();
    interfaceAnimations.delete(element);

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || typeof element.animate !== "function") {
        element.style.display = visible ? display : "none";
        element.style.pointerEvents = "";
        return;
    }

    if (visible) {
        element.style.display = display;
        element.style.pointerEvents = "";
    } else {
        if (element.style.display === "none") return;
        element.style.pointerEvents = "none";
    }

    const animation = element.animate(
        visible
            ? [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }]
            : [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 16px" }],
        { duration: visible ? 220 : 180, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "forwards" }
    );
    interfaceAnimations.set(element, animation);
    animation.onfinish = () => {
        if (interfaceAnimations.get(element) !== animation) return;
        interfaceAnimations.delete(element);
        element.style.opacity = "";
        element.style.translate = "";
        if (!visible) element.style.display = "none";
        element.style.pointerEvents = "";
    };
}

function closeAllPanels() {
    const backdrop = document.getElementById("panel-backdrop");
    const settingsPanel = document.getElementById("settings-panel");
    const uvPanel = document.getElementById("uv-skin-panel");
    setAnimatedVisibility(backdrop, false);
    setAnimatedVisibility(settingsPanel, false);
    setAnimatedVisibility(uvPanel, false);
    document.body.style.overflow = '';
    canvas?.focus?.();          // trả focus về game (ô nhập không giữ focus)
}

function togglePauseMenu(force) {
    if (gameState !== "playing") return;
    const next = (typeof force === 'boolean') ? force : !pauseMenuOpen;
    pauseMenuOpen = next;
    const el = document.getElementById("pause-menu");
    setAnimatedVisibility(el, next, "flex");
    if (next) {
        paused = true;                     // game DỪNG thật khi menu mở
        clearPressedKeys();
    } else {
        paused = false;
        clock.getDelta();                  // reset delta, không bù physics nhảy lớn
    }
    lastTime = performance.now();
}

/** ESC tuỳ trạng thái giao diện: console -> popup -> menu tạm dừng. */
function handleEscape() {
    if (gameState !== "playing" && routePickerOpen) {
        resetMenuToHome();
        return;
    }
    // Hộp thoại xác nhận đang mở -> ESC đóng nó (không đụng trạng thái game)
    const dlg = document.getElementById('confirm-dialog');
    if (dlg && dlg.style.display === 'flex') { closeConfirmDialog(); return; }
    if (isConsoleOpen) {
        isConsoleOpen = false;
        ui.hideConsole();
        lastTime = performance.now();
        return;
    }
    // Panel SETTINGS đang mở -> hỏi thay đổi chưa lưu (NHẤT QUÁN với nút ✕)
    const sp = document.getElementById('settings-panel');
    if (sp && sp.style.display === 'block') { requestCloseSettings(); return; }
    // Panel UV Skin đang mở -> đóng thẳng (không có setting nào bên trong)
    const up = document.getElementById('uv-skin-panel');
    if (up && up.style.display === 'block') { closeAllPanels(); return; }
    togglePauseMenu();
}

// ===== ĐỒNG BỘ UI SETTINGS =====
/** Đưa giá trị đang LƯU vào các control của panel Settings (1 nguồn duy nhất
 *  cho cả 2 nơi mở: Main Menu và Menu ESC). */
function syncSettingsUI() {
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    const txt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    set('setting-graphics', gameSettings.graphics);
    set('setting-lighting', String(gameSettings.lightingQuality).toLowerCase());
    set('setting-godrays', gameSettings.godRays);
    set('setting-interior', gameSettings.interior);
    set('setting-neon-color', gameSettings.neonColor);
    set('setting-clock-color', gameSettings.clockColor);
    set('setting-theme', gameSettings.theme);
    set('setting-npc-density', gameSettings.npcDensity); txt('val-npc-density', gameSettings.npcDensity);
    set('setting-cam-sens', gameSettings.camSens); txt('val-cam-sens', gameSettings.camSens);
    set('setting-fov', gameSettings.fov); txt('val-fov', gameSettings.fov);
    set('setting-render-dist', gameSettings.renderDist); txt('val-render-dist', gameSettings.renderDist);
    set('setting-key-sens', gameSettings.keySens); txt('val-key-sens', Number(gameSettings.keySens).toFixed(1));
    set('setting-speed', gameSettings.plannedSpeedKmh); txt('val-speed', gameSettings.plannedSpeedKmh);
    set('setting-audio-volume', Math.round(gameSettings.audioVolume * 100));
    txt('val-audio-volume', Math.round(gameSettings.audioVolume * 100) + '%');
    const mute = document.getElementById('setting-audio-mute');
    if (mute) mute.checked = !!gameSettings.audioMute;
}

// ===== ĐỔI CẤU HÌNH NỘI THẤT (20 phòng <-> 34 giường) =====
function applyInteriorConfig(configId) {
    if (!bus?.group) return;
    const want = (configId === 'BED34') ? 'BED34' : 'BED20';
    if (interior && interior.configId === want) return;   // đang dùng cấu hình này

    const oldInterior = interior;
    // 1) Tạo cấu hình MỚI trước (chỉ 1 cấu hình tồn tại ở mỗi thời điểm)
    const newInt = (want === 'BED34') ? createBusInterior34() : createBusInterior();
    newInt.configId = want;
    // 2) Chuyển COCKPIT (màn/đồng hồ/nút) từ interior cũ sang mới TRƯỚC khi
    //    giải phóng geometry cũ — nếu không, màn hình tài xế biến mất sau khi
    //    đổi cấu hình (bus.js gắn cockpit vào GỐC của interior).
    const moved = migrateInteriorCockpit(oldInterior, newInt);
    // 3) Gỡ + giải phóng cấu hình cũ
    if (oldInterior) {
        oldInterior.cabin?.dispose?.();   // giải phóng CanvasTexture/material cabin cũ
        (bus.motionGroup || bus.group).remove(oldInterior);
        oldInterior.traverse((o) => {
            if (o.isMesh && o.geometry) o.geometry.dispose();
        });
    }
    // 4) Gắn cấu hình mới
    interior = newInt;
    (bus.motionGroup || bus.group).add(interior);
    bus.setInteriorReference?.(interior);
    // 5) Camera: bộ ghế hành khách theo cấu hình (tọa độ riêng, không chép
    //    nguyên của cấu hình kia). Nếu đang ở ghế hành khách mà cấu hình mới
    //    không còn ghế đó -> về 'driver' (góc nhìn an toàn, không nằm trong giường).
    if (cameraSystem) {
        cameraSystem.setSeatList(want === 'BED34' ? PASSENGER_SEATS_34 : PASSENGER_SEATS);
    }
    // 5b) Khách đang ở trên xe phải đổi theo cấu hình mới: max, tọa độ giường,
    // lối đi. Nếu quên bước này, đổi sang 34p giữa game làm khách đứng/nằm sai.
    passengerSystem?.setInteriorConfig?.(want);
    passengerSystem?.setHiddenSeat?.(cameraSystem?.getHiddenSeatPos?.() || null,
        cameraSystem?.getHiddenBerthIndex?.() ?? -1);
    // 6) Gộp đèn: 32 -> 6 PointLight trong nội thất (16 -> 9 trong scene).
    // Giữ nguyên mesh dải LED; đo được 17 -> 23.6 FPS trên iGPU N5000.
    optimizeInteriorLights(interior);
    // Giữ nguyên trạng thái từng nhóm LED khi dựng interior mới.
    bus.reapplyLedState?.();
    if (moved > 0) console.log(`[interior] chuyen ${want}: giu ${moved} mesh cockpit`);
}

// God rays 512px/32 samples gây render spike 300-400ms trên iGPU yếu — đo được
// cả khi lighting=LOW lẫn MEDIUM. Hạ cấp thực tế xuống "Thấp" (128px/8 samples)
// trên máy yếu hoặc khi người chơi chọn preset ánh sáng Thấp, nhưng KHÔNG tắt
// hiệu ứng. Máy khá vẫn giữ đúng lựa chọn "Cao".
function effectiveGodRaysQuality() {
    if (gameSettings.godRays === 'high' && (isLowEnd || gameSettings.lightingQuality === 'LOW')) return 'low';
    return gameSettings.godRays;
}

// ===== ÁP DỤNG + LƯU CÀI ĐẶT =====
function applySettingsToGame() {
    // Điểm áp dụng cuối cùng cũng sanitize: dù debug console hay caller cũ có
    // gán sai kiểu, renderer/camera vẫn nhận số hợp lệ.
    gameSettings = sanitizeSettings(gameSettings);
    document.documentElement.dataset.theme = gameSettings.theme;
    if (cameraSystem) {
        cameraSystem.settings.cameraSensitivity = gameSettings.camSens / 5000;
        cameraSystem.settings.fov = gameSettings.fov;
        cameraSystem.baseFov = gameSettings.fov;
        camera.fov = gameSettings.fov;
        camera.updateProjectionMatrix();
    }
    map?.setRenderDistance(gameSettings.renderDist);
    // V đổi ngay ETA; clock tự suy T = D / V từ frame sau.
    if (travelClock) travelClock.setPlannedSpeedKmh(gameSettings.plannedSpeedKmh);
    applyGraphicsQuality();
    if (lighting) {
        lighting.setQuality(gameSettings.lightingQuality);
        // setQuality() bật God Rays theo preset lighting; ý chọn riêng của
        // người chơi (off/low/high) phải áp SAU để không bị đè lại. "Cao" được
        // hạ cấp thực tế khi cần (xem effectiveGodRaysQuality).
        const godRaysQuality = effectiveGodRaysQuality();
        lighting.atmosphereSystem?.setGodRaysQuality(godRaysQuality);
        lighting.atmosphereSystem?.toggleGodRays(godRaysQuality !== 'off');
    }
    if (trafficManager) trafficManager.maxVehicles = gameSettings.npcDensity;
    applyInteriorConfig(gameSettings.interior);
    // Neon CHỈ dùng cho taplo + cụm tốc kế HUD. KHÔNG đổi dải LED nội thất,
    // đèn xe hay ánh sáng môi trường (đó là hệ thống riêng).
    bus?.setNeonColor?.(gameSettings.neonColor);
    ui?.setNeonColor?.(gameSettings.neonColor);
    // Màu LED 7 đoạn: đồng hồ cabin + HUD, không đụng dải LED/đèn khác.
    bus?.setClockColor?.(gameSettings.clockColor);
    ui?.setClockColor?.(gameSettings.clockColor);
    if (audioSystem) {
        audioSystem.setVolume(gameSettings.audioVolume);
        audioSystem.setMuted(gameSettings.audioMute);
    }
    musicPlayer?.setVolume(gameSettings.audioVolume);
    // Checkbox "Tắt tiếng" phải tắt CẢ nhạc, không chỉ tiếng máy/còi. music.js
    // dùng <audio> riêng (không đi qua AudioContext của audio.js) nên trước đây
    // nhạc vẫn phát dù đã tick mute.
    musicPlayer?.setMuted?.(gameSettings.audioMute);
}

function saveSettingsToStorage() {
    try {
        gameSettings = sanitizeSettings(gameSettings);
        localStorage.setItem('busdrivevn_settings', JSON.stringify(gameSettings));
        return true;
    } catch (e) {
        return false;
    }
}

/** Dọn SẠCH một phiên chơi trước khi về menu. Không dispose -> restart dựng
 *  thế giới thứ 2 đè lên cái cũ (2 bus, 2 map, NPC/collider cũ vẫn chạy) —
 *  trên N5000 là freeze chắc. Mọi phần tử ở đây đều có sẵn dispose() hoặc
 *  được remove khỏi scene; không xoá tính năng nào. */
function teardownGame() {
    clock.stop();
    trafficDebug?.dispose?.();
    trafficManager?.dispose?.();
    passengerSystem?.dispose?.();
    npc?.dispose?.();
    csgtManager?.dispose?.();
    cameraSystem?.dispose?.();
    lighting?.dispose?.();
    map?.dispose?.();
    audioSystem?.stopEngine?.();
    // Ẩn nút cảm ứng + nhả mọi input đang giữ, không để ga/dái dính sang phiên mới.
    const mobileRoot = document.getElementById('mobile-controls');
    if (mobileRoot) mobileRoot.style.display = 'none';
    mobileInput.steer = 0; mobileInput.accel = 0; mobileInput.brake = 0;
    if (bus?.group?.parent) bus.group.parent.remove(bus.group);
    // bus.dispose() dọn material/texture per-instance + cabin controller.
    // Bỏ qua là mỗi lần về menu rồi vào lại rơi ~9 texture/45 geometry.
    bus?.dispose?.();
    if (interior) {
        interior.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (window.collisionSystem) window.collisionSystem.clearAll();
    ui?.setupMinimap?.(null);
    resetPhysicsState();
    // vehiclePhysics/steer là state LOCAL của main.js, resetPhysicsState()
    // không đụng tới — nếu quên, lần chơi sau bắt đầu với vận tốc cũ.
    vehiclePhysics.speed = 0;
    vehiclePhysics.currentSpeedKmh = 0;
    vehiclePhysics.isReversing = false;
    vehiclePhysics.gear = 1;
    vehiclePhysics.gearTarget = 1;
    vehiclePhysics.engineRPM = 800;
    vehiclePhysics.engineLoad = 0;
    vehiclePhysics.throttleInput = 0;
    vehiclePhysics.brakeInput = 0;
    steerAngle = 0;
    steerTarget = 0;
    steerInput = 0;
    clearPressedKeys();
    playerColId = -1;
    wheelSpinAngle = 0;
    playerStuckT = 0;
    recoveryRunning = false;
    recoveryLastFailAt = 0;
    pendingLightingDelta = 0;
    pendingVisualDelta = 0;
    renderReady = false;
    trafficDebug = null;
    trafficManager = null;
    passengerSystem = null;
    npc = null;
    csgtManager = null;
    cameraSystem = null;
    lighting = null;
    map = null;
    bus = null;
    interior = null;
    travelClock = null;
    baseStreetLamps = null;
    doorProgress = 0;
    doorTarget = 0;
    resetDoorService();
    strandedT = 0;
    lowFuelWarned = false;
    // Cờ "đã toast hết tiền" phải theo từng phiên: new game spawn ngay trạm
    // xăng mà vẫn dính cờ cũ thì không bao giờ cảnh báo lại.
    noMoneyFuelWarned = false;
    accumulator = 0;
}

// ===== HỘP THOẠI XÁC NHẬN (dùng chung) =====
// Trả về Promise<'save'|'discard'|'cancel'>. Hộp thoại nằm ở z-index 1200
// (trên mọi lớp) nên không bị che; có 3 nút rõ ràng, đóng được bằng Esc.
let _confirmResolver = null;
let _confirmAbort = null;   // dọn 3 listener của MỖI lần hỏi, không để đời cũ trả lời đời mới

// Marker "[icon:name]" -> span SVG/CSS + text node. Dùng cho mọi nhãn nút:
// textContent sẽ XÓA <span class="ui-icon"> có sẵn trong index.html.
function setLabelWithIcon(el, text, iconMargin = 0) {
    if (!el) return;
    const raw = String(text ?? '');
    el.replaceChildren();
    const m = raw.match(/^\[icon:([a-z-]+)\]\s*/i);
    if (m) {
        const span = document.createElement('span');
        span.className = `ui-icon ui-icon--${m[1]}`;
        span.setAttribute('aria-hidden', 'true');
        if (iconMargin) span.style.marginRight = `${iconMargin}px`;
        el.appendChild(span);
    }
    el.appendChild(document.createTextNode(m ? raw.slice(m[0].length) : raw));
}

function askConfirm(message, labels) {
    const dlg = document.getElementById('confirm-dialog');
    const msg = document.getElementById('confirm-message');
    if (!dlg) return Promise.resolve('cancel');
    if (msg) msg.textContent = message || 'Bạn đã thay đổi cài đặt nhưng chưa lưu.';
    // Nhãn nút tuỳ chọn (mặc định: lưu / bỏ / tiếp tục chỉnh sửa)
    const btnSave = document.getElementById('confirm-save');
    const btnDiscard = document.getElementById('confirm-discard');
    const btnCancel = document.getElementById('confirm-cancel');
    setLabelWithIcon(btnSave, (labels && labels.yes) || '[icon:save] Lưu thay đổi');
    setLabelWithIcon(btnDiscard, (labels && labels.no) || '[icon:trash] Bỏ thay đổi');
    setLabelWithIcon(btnCancel, (labels && labels.cancel) || '[icon:back] Tiếp tục chỉnh sửa');
    // `{ once:true }` chỉ gỡ đúng nút được bấm; 2 nút kia còn dính và có thể
    // resolve nhầm Promise của lần hỏi SAU. AbortController gỡ cả 3.
    _confirmAbort?.abort();
    const controller = new AbortController();
    _confirmAbort = controller;
    dlg.style.display = 'flex';
    const finish = (choice) => {
        controller.abort();
        if (_confirmAbort === controller) _confirmAbort = null;
        dlg.style.display = 'none';
        const r = _confirmResolver;
        _confirmResolver = null;
        if (r) r(choice);
    };
    const onYes = () => finish('save');
    const onNo = () => finish('discard');
    const onCancel = () => finish('cancel');
    const opts = { once: true, signal: controller.signal };
    btnSave?.addEventListener('click', onYes, opts);
    btnDiscard?.addEventListener('click', onNo, opts);
    btnCancel?.addEventListener('click', onCancel, opts);
    return new Promise((res) => { _confirmResolver = res; });
}
function closeConfirmDialog() {
    _confirmAbort?.abort();
    _confirmAbort = null;
    const dlg = document.getElementById('confirm-dialog');
    if (dlg) dlg.style.display = 'none';
    const r = _confirmResolver;
    _confirmResolver = null;
    if (r) r('cancel');
}

/** So lại CONTROL với giá trị đang lưu — cờ tích luỹ đơn thuần bị dính khi
 *  người chơi kéo 70 -> 90 -> 70 rồi đóng panel (map 60 Fedora). */
function settingsControlsDirty() {
    const el = (id) => document.getElementById(id);
    const diffVal = (id, cur) => { const e = el(id); return !!e && e.value !== String(cur); };
    const diffNum = (id, cur) => { const e = el(id); return !!e && Number(e.value) !== Number(cur); };
    const mute = el('setting-audio-mute');
    return diffVal('setting-graphics', gameSettings.graphics) ||
        diffVal('setting-lighting', String(gameSettings.lightingQuality).toLowerCase()) ||
        diffVal('setting-godrays', gameSettings.godRays) ||
        diffVal('setting-interior', gameSettings.interior) ||
        diffNum('setting-npc-density', gameSettings.npcDensity) ||
        diffNum('setting-cam-sens', gameSettings.camSens) ||
        diffNum('setting-fov', gameSettings.fov) ||
        diffNum('setting-render-dist', gameSettings.renderDist) ||
        diffNum('setting-key-sens', gameSettings.keySens) ||
        diffNum('setting-speed', gameSettings.plannedSpeedKmh) ||
        diffNum('setting-audio-volume', Math.round(gameSettings.audioVolume * 100)) ||
        (!!mute && mute.checked !== !!gameSettings.audioMute);
}

/** Đóng panel Settings: nếu có thay đổi chưa lưu -> hỏi rõ ràng. */
async function requestCloseSettings() {
    const dlg = document.getElementById('confirm-dialog');
    if (dlg && dlg.style.display === 'flex') return;   // đang hỏi rồi, không hỏi lại
    settingsDirty = settingsControlsDirty();
    if (!settingsDirty) { closeAllPanels(); return; }
    const choice = await askConfirm('Bạn đã thay đổi cài đặt nhưng chưa lưu. Lưu thay đổi hay bỏ qua?');
    if (choice === 'save') {
        document.getElementById('btn-apply-settings')?.click();
    } else if (choice === 'discard') {
        settingsDirty = false;
        closeAllPanels();
        // Nạp lại giá trị ĐÃ LƯU cả vào game lẫn vào UI. Thiếu syncSettingsUI()
        // thì select/range vẫn hiện giá trị người chơi vừa kéo dù game đã quay
        // về cài đặt cũ — đóng-mở panel lại mới hết, vô cùng "trust me bro".
        applySettingsToGame();
        syncSettingsUI();
    } else {
        // 'cancel' -> giữ panel mở, tiếp tục chỉnh sửa
    }
}

let hudTimer = 0;
let hudHeavyTimer = 0;
let csgtTimer = 0;
let fuelFlushTimer = 0;   // đếm thời gian giữa các lần flushFuel() xuống localStorage
let strandedT = 0;         // đếm thời gian xe hết xăng + đứng yên liên tục
let lowFuelWarned = false; // tránh spam cảnh báo sắp hết nhiên liệu
let noMoneyFuelWarned = false; // tránh spam toast "hết tiền" tại trạm xăng
/** Snapshot vị trí + giờ + tiến độ tuyến. Gọi cùng nhịp với flushFuel (5s)
 *  và ở beforeunload/pagehide; KHÔNG gọi mỗi frame (localStorage đồng bộ). */
function captureTripSave() {
    if (gameState !== 'playing' || !bus?.group || !travelClock) return false;
    const p = bus.group.position;
    return setTripSave({
        routeId: currentRouteId,
        direction: currentDirection,
        x: p.x, y: p.y, z: p.z, heading: bus.group.rotation.y,
        absoluteMinutes: travelClock.getGameTime(),
        elapsedMinutes: travelClock.elapsedMinutes,
        realSeconds: travelClock.realSeconds,
        distanceM: travelClock.distanceM,
        routeIndex: travelClock.getRouteIndex(),
        junctionsPassed: travelClock.junctionsPassed,
        stationsServed: travelClock.stationsServed
    });
}

/** Lưu toàn bộ phiên chơi hiện tại rồi về Menu chính. Trả về true nếu lưu
 *  thành công (dù một thành phần phụ lỗi thì vẫn coi lưu được trip cốt lõi).
 *  KHÔNG tự xóa save cũ; nếu localStorage đầy/bị chặn -> báo lỗi và KHÔNG rời
 *  gameplay, người chơi vẫn có thể chọn Về Menu chính (không lưu) như thường.
 */
function doSaveAndExit() {
    if (gameState !== 'playing') return false;
    let ok = true;
    try {
        flushFuel();                                     // xăngRAM -> localStorage
        ok = captureTripSave() && ok;                   // vị trí + giờ + tuyến
        if (passengerSystem?.savePassengers) {          // trạng thái hành khách
            ok = passengerSystem.savePassengers() && ok;
        }
        // getMoney()/setFuel() đã flush ngay khi thay đổi (economy.js), không
        // cần gọi lại ở đây; số dư hiện tại đã nằm trong localStorage.
    } catch (e) {
        ok = false;
        console.warn('doSaveAndExit lỗi:', e);
    }
    if (!ok) {
        ui?.toast?.('[icon:x] Lưu phiên thất bại (localStorage đầy/không khả dụng). Xe vẫn đang ở phiên hiện tại.', true);
        return false;
    }
    ui?.toast?.('[icon:check] Đã lưu phiên — về Menu chính');
    closeAllPanels();
    togglePauseMenu(false);
    teardownGame();
    gameState = 'menu';
    paused = false;
    resetMenuToHome();
    document.getElementById('hud').style.display = 'none';
    ui.showMainMenu();
    return true;
}

// Flush lần cuối khi reload/đóng tab — flush định kỳ 5s có thể mất tới 5s
// quãng đường xe vừa chạy (đo: reload ngay sau khi dừng → mất xăng đã đốt).
const flushSession = () => { flushFuel(); captureTripSave(); passengerSystem?.savePassengers?.(); };
window.addEventListener('beforeunload', flushSession);
window.addEventListener('pagehide', flushSession);

/** Chất lượng đồ họa tổng thể: 3 mức PHẢI khác nhau thật, không chỉ đổi chữ.
 *  low = độ phân giải thấp + không tone map; medium = native; high = tone map
 *  sáng hơn + pixel ratio cao hơn (vẫn chặn theo DPR thiết bị & isLowEnd). */
function applyGraphicsQuality() {
    if (!renderer) return;
    const q = gameSettings.graphics;
    const wanted = q === 'high' ? 1.5 : q === 'medium' ? 1.0 : 0.8;
    const cap = isLowEnd ? 1.0 : 2.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, wanted, cap));
    renderer.toneMapping = q === 'low' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = q === 'high' ? 1.15 : 1.0;
}

function handleResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyGraphicsQuality();
    renderer.setSize(window.innerWidth, window.innerHeight, true);
}

function initRenderer() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: true });
    renderer.setClearColor(0x87ceeb, 1);
    applyGraphicsQuality();
    renderer.setSize(window.innerWidth, window.innerHeight, true);
    // Texture input đã ở linear (xem bus.js); output phải encode sRGB lại cho khớp.
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // LightingSystem controls shadow updates
    renderer.domElement.addEventListener("webglcontextlost", (e) => {
        // GPU context lost: preventDefault() là điều kiện để browser ĐƯỢC PHÉP
        // khôi phục GL context. Cũ: alert chặn MAIN THREAD + set flag rồi im
        // lặng, KHÔNG có handler restore → máy yếu mất context là đứng hình
        // vô hạn (đúng hiện tượng "treo cứng, không tự phục hồi").
        e.preventDefault();
        webglLost = true;
        console.warn("[render] WebGL context lost — chờ browser khôi phục; >15s không hồi thì F5.");
        ui?.toast?.("GPU quá tải — đang chờ khôi phục (15s không hồi hãy F5)");
        setTimeout(() => {
            if (webglLost) ui?.toast?.("Chưa hồi phục — bấm F5 tải lại (không tự reload để giữ nguyên trạng thái của bạn)");
        }, 15000);
    }, false);
    renderer.domElement.addEventListener("webglcontextrestored", () => {
        // Context hồi phục: Three.js tự re-upload pipeline/texture; reset đồng
        // hồ frame để không bù delta khổng lồ, render tiếp frame tới.
        webglLost = false;
        lastTime = performance.now();
        accumulator = 0;
        console.log("[render] WebGL context restored — chạy lại bình thường.");
    }, false);
    window.addEventListener('resize', handleResize);
}

async function boot() {
    ui = createUI({ map: null });
    // Menu chính hiện số dư THẬT ngay từ đầu (trước đây là chữ tĩnh trong HTML).
    ui.setMoney(getMoney());
    musicPlayer = createMusicPlayer({ volume: gameSettings.audioVolume });
    // applySettingsToGame() chưa chạy lúc ở menu: mute đã lưu phải có hiệu lực
    // NGAY từ widget nhạc, không đợi vào game mới tắt tiếng.
    musicPlayer.setMuted(gameSettings.audioMute);
    // Ép renderDist=1 + lighting LOW ở đầu file CHỈ là runtime clamp cho máy
    // yếu. TUYỆT ĐỐI không ghi đè localStorage ở đây: trước đây mỗi lần boot
    // ghi đè lựa chọn đã lưu của người chơi (chọn Render 4/Lighting Cao →
    // reload → về 1/LOW). Muốn đổi cài đặt thì chỉ được dùng panel Settings.
    ui.showMainMenu();
    scene = new THREE.Scene();
    // Scene root đứng yên (không code nào đổi position/rotation/scale). Tắt
    // updateMatrix() để nó không set matrixWorldNeedsUpdate=true mỗi frame —
    // nếu không, force=true truyền xuống làm renderer quét lại cả cây map đã
    // freeze (xem MapLoader.freezeStaticMeshes).
    scene.matrixAutoUpdate = false;
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 150, 800);
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 30000);
    canvas = document.getElementById('game-canvas');
    window.collisionSystem = new CollisionSystem(50);
    initEndermanEasterEgg();
    await new Promise(r => setTimeout(r, 200));
    initRenderer();
    setupMenuEvents();
    window.requestAnimationFrame(loop);
}

// ---- LUỒNG MENU CHÍNH ----
// Menu chính chỉ có 3 nút (LÁI XE / THÊM UV SKIN / CÀI ĐẶT).
// Chọn tuyến (chiều chạy) CHỈ hiện sau khi bấm LÁI XE; bấm CHƠI NGAY mới tải game.
let routePickerOpen = false;

function updatePrimaryMenuButton() {
    setLabelWithIcon(document.getElementById('btn-new-game'), '[icon:bus] LÁI XE');
}

function highlightDirectionButton(routeId) {
    // 4 thẻ cùng class .dir-btn, phân biệt bằng data-route — so theo hướng
    // (north/south) thì 2 thẻ Miền Đông/Miền Tây sáng cùng lúc.
    document.querySelectorAll('.dir-btn[data-route]').forEach(b => {
        const on = b.dataset.route === routeId;
        const south = b.dataset.dir === 'south';
        b.style.borderColor = on ? '#22d3ee' : (south ? '#ef4444' : '#3b82f6');
        b.style.boxShadow = on
            ? '0 0 0 3px rgba(34,211,238,0.4), 0 6px 20px rgba(34,211,238,0.3)'
            : (south ? '0 4px 14px rgba(239,68,68,0.3)'
                     : '0 4px 14px rgba(59,130,246,0.3)');
        b.style.transform = on ? 'scale(1.02)' : 'scale(1)';
    });
}

// Nhãn HUD lấy TỪ routes.json theo id, không suy từ north/south (2 tuyến
// cùng chiều) và không nhân bản tên tuyến ở 3 chỗ.
function getRouteLabel() {
    return map?.getRouteInfo?.(currentRouteId)?.name ||
        'Phú Yên → BX Miền Đông (QL1A)';
}

/** Bấm LÁI XE để mở giao diện chọn tuyến. */
function onPrimaryMenuButton() {
    openRoutePicker();
}

function openRoutePicker() {
    // CHỐT state machine: nút #btn-new-game vẫn nằm trong DOM sau khi vào game;
    // mà không guard thì click ẩn/bot khi đã playing mở picker đè lên gameplay.
    // Người thật không click được nút ẩn, nhưng rà lỗi phải chặn ở gốc.
    if (startingGame || gameState === "playing") return;
    routePickerOpen = true;
    ui.hideMainMenu();
    const picker = document.getElementById('route-picker-panel');
    if (picker) {
        setAnimatedVisibility(picker, true);
        picker.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    // Nút "Tiếp tục phiên cũ": chỉ bật khi có save hợp lệ cùng tuyến/chiều
    // đang chọn (hoặc có save bất kỳ nếu chưa chọn tuyến nào).
    const btnContinue = document.getElementById('btn-continue-saved');
    const saved = getTripSave();
    const hasValidSave = saved && saved.routeId && saved.direction;
    if (btnContinue) {
        resumeSavedTrip = hasValidSave ? saved : null;
        btnContinue.dataset.disabled = hasValidSave ? 'false' : 'true';
        btnContinue.style.opacity = hasValidSave ? '1' : '0.5';
        btnContinue.style.pointerEvents = hasValidSave ? 'auto' : 'none';
        btnContinue.title = hasValidSave
            ? 'Tiếp tục phiên đã lưu'
            : 'Chưa có phiên lưu hợp lệ';
    }
    highlightDirectionButton(currentRouteId);
    updatePrimaryMenuButton();
}

/** Đưa menu về trạng thái ban đầu (3 nút, chưa mở chọn tuyến). */
function resetMenuToHome() {
    routePickerOpen = false;
    const picker = document.getElementById('route-picker-panel');
    setAnimatedVisibility(picker, false);
    ui.showMainMenu();
    updatePrimaryMenuButton();
}

function setupMenuEvents() {
    document.getElementById("btn-new-game")?.addEventListener("click", onPrimaryMenuButton);
    document.getElementById("btn-play-now")?.addEventListener("click", () => {
        if (routePickerOpen) startGameFromMenu();
    });
    // Tiếp tục phiên cũ: đưa currentRouteId/currentDirection về save rồi bắt đầu.
    document.getElementById("btn-continue-saved")?.addEventListener("click", () => {
        if (!resumeSavedTrip || routePickerOpen === false) return;
        currentRouteId = resumeSavedTrip.routeId;
        currentDirection = resumeSavedTrip.direction;
        setTravelRoute(currentRouteId);
        setTravelDirection(currentDirection);
        highlightDirectionButton(currentRouteId);
        startGameFromMenu();
    });
    document.getElementById("btn-close-route-picker")?.addEventListener("click", resetMenuToHome);
    document.getElementById("btn-back-to-menu")?.addEventListener("click", resetMenuToHome);
    
    const backdrop = document.getElementById('panel-backdrop');
    const settingsPanel = document.getElementById('settings-panel');
    const uvPanel = document.getElementById('uv-skin-panel');
    
    const btnSettings = document.getElementById('btn-settings-main');
    const btnUvSkin = document.getElementById('btn-uv-skin');
    
    const btnCloseSettings = document.getElementById('btn-close-settings');
    const btnCloseUvSkin = document.getElementById('btn-close-uv-skin');
    const btnApplySettings = document.getElementById('btn-apply-settings');
    const btnResetSettings = document.getElementById('btn-reset-settings');
    
    const rngNpc = document.getElementById('setting-npc-density');
    const valNpc = document.getElementById('val-npc-density');
    const rngCamSens = document.getElementById('setting-cam-sens');
    const valCamSens = document.getElementById('val-cam-sens');
    const rngFov = document.getElementById('setting-fov');
    const valFov = document.getElementById('val-fov');
    const rngRenderDist = document.getElementById('setting-render-dist');
    const valRenderDist = document.getElementById('val-render-dist');
    
    // Live update value displays
    document.getElementById('setting-speed')?.addEventListener('input', (e) => {
        const v = document.getElementById('val-speed');
        if (v) v.textContent = e.target.value;
        settingsDirty = true;
    });
    rngNpc?.addEventListener('input', () => { if(valNpc) valNpc.textContent = rngNpc.value; settingsDirty = true; });
    rngCamSens?.addEventListener('input', () => { if(valCamSens) valCamSens.textContent = rngCamSens.value; settingsDirty = true; });
    rngFov?.addEventListener('input', () => { if(valFov) valFov.textContent = rngFov.value; settingsDirty = true; });
    rngRenderDist?.addEventListener('input', () => { if(valRenderDist) valRenderDist.textContent = rngRenderDist.value; settingsDirty = true; });
    // Tùy chọn mới
    document.getElementById('setting-key-sens')?.addEventListener('input', (e) => {
        const v = document.getElementById('val-key-sens');
        if (v) v.textContent = Number(e.target.value).toFixed(1);
        settingsDirty = true;
    });
    document.getElementById('setting-audio-volume')?.addEventListener('input', (e) => {
        const v = document.getElementById('val-audio-volume');
        if (v) v.textContent = e.target.value + '%';
        settingsDirty = true;
    });
    document.getElementById('setting-interior')?.addEventListener('change', () => { settingsDirty = true; });
    document.getElementById('setting-neon-color')?.addEventListener('input', () => { settingsDirty = true; });
    document.getElementById('setting-clock-color')?.addEventListener('input', () => { settingsDirty = true; });
    document.getElementById('setting-theme')?.addEventListener('change', () => { settingsDirty = true; });
    document.getElementById('setting-graphics')?.addEventListener('change', () => { settingsDirty = true; });
    document.getElementById('setting-lighting')?.addEventListener('change', () => { settingsDirty = true; });
    document.getElementById('setting-godrays')?.addEventListener('change', () => { settingsDirty = true; });
    document.getElementById('setting-audio-mute')?.addEventListener('change', () => { settingsDirty = true; });

    // Chọn 1 trong 4 tuyến — chỉ hiện sau khi bấm "LÁI XE"
    document.querySelectorAll('.dir-btn[data-route]').forEach(btn => {
        btn.addEventListener('click', () => {
            const routeId = btn.dataset.route;
            if (!VALID_ROUTES.includes(routeId)) return;
            currentRouteId = routeId;
            currentDirection = btn.dataset.dir === 'south' ? 'south' : 'north';
            setTravelRoute(currentRouteId);
            setTravelDirection(currentDirection);
            ui?.setMinimapRoute?.(currentRouteId);
            highlightDirectionButton(currentRouteId);
            updatePrimaryMenuButton();
        });
    });
    // Khôi phục tuyến/chiều đã lưu (KHÔNG .click(): click sẽ đổi nút thành
    // CHƠI NGAY ngay khi vừa vào menu, làm bỏ qua bước chọn tuyến).
    const savedRoute = getTravelRoute();
    if (VALID_ROUTES.includes(savedRoute)) {
        currentRouteId = savedRoute;
        // Tuyến đã mang chiều: tin id, không tin `busdrivevn_direction` cũ
        // (bản 2 tuyến có thể lưu lệch với card đang chọn).
        currentDirection = savedRoute.endsWith('_reverse') ? 'south' : 'north';
        setTravelDirection(currentDirection);
    } else {
        const savedDir = getTravelDirection();
        if (savedDir === 'north' || savedDir === 'south') currentDirection = savedDir;
    }
    highlightDirectionButton(currentRouteId);
    updatePrimaryMenuButton();

    // Helper to open panel with backdrop
    function openPanel(panel) {
        setAnimatedVisibility(backdrop, true);
        setAnimatedVisibility(panel, true);
        document.body.style.overflow = 'hidden';
    }
    // closeAllPanels: dùng bản GLOBAL (đã trả focus về game) — không khai
    // báo lại ở đây để tránh 2 hàm cùng tên (bản local che mất bản global).

    // Settings panel
    btnSettings?.addEventListener("click", () => {
        openPanel(settingsPanel);
        syncSettingsUI();      // dong bo TAT CA gia tri dang luu (ke ca noi that 20/34)
    });
    
    // UV status dùng chung parser marker với nhãn nút (setLabelWithIcon).
    function setUvStatus(el, text, color) {
        if (!el) return;
        setLabelWithIcon(el, text, 8);
        if (color) el.style.color = color;
    }

    // UV Skin panel
    btnUvSkin?.addEventListener('click', () => {
        openPanel(uvPanel);
        const uvStatus = document.getElementById('uv-skin-status');
        const uvDownload = document.getElementById('uv-skin-download');
        const uvPreview = document.getElementById('uv-skin-preview');
        if(uvStatus) uvStatus.innerHTML = '';
        if(uvDownload) uvDownload.style.display = 'none';
        if(uvPreview) uvPreview.style.display = 'none';
    });

    // Close handlers — panel Settings hỏi khi có thay đổi chưa lưu; panel UV
    // Skin đóng thẳng (không có setting nào trong đó).
    btnCloseSettings?.addEventListener('click', () => { requestCloseSettings(); });
    btnCloseUvSkin?.addEventListener('click', closeAllPanels);
    backdrop?.addEventListener('click', () => { requestCloseSettings(); });
    
    // ESC key to close — DÙNG CHUNG handler với game (handleEscape) để không
    // có 2 listener ESC cạnh tranh (listener document cũ đóng panel nhưng
    // không cập nhật trạng thái pause).
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !e.repeat) handleEscape();
    });

    // Apply settings — đọc TẤT CẢ giá trị từ UI, áp dụng thật rồi LƯU.
    btnApplySettings?.addEventListener("click", () => {
        const selGraphics = document.getElementById('setting-graphics');
        if (selGraphics) gameSettings.graphics = selGraphics.value;

        const selLighting = document.getElementById('setting-lighting');
        if (selLighting) gameSettings.lightingQuality = selLighting.value.toUpperCase();

        const selGodRays = document.getElementById('setting-godrays');
        if (selGodRays) gameSettings.godRays = selGodRays.value;

        const selInterior = document.getElementById('setting-interior');
        if (selInterior) gameSettings.interior = selInterior.value;
        const neonInput = document.getElementById('setting-neon-color');
        if (neonInput) gameSettings.neonColor = neonInput.value;
        const clockColorInput = document.getElementById('setting-clock-color');
        if (clockColorInput) gameSettings.clockColor = clockColorInput.value;
        const themeSel = document.getElementById('setting-theme');
        if (themeSel) gameSettings.theme = themeSel.value === 'light' ? 'light' : 'dark';

        if (rngNpc) gameSettings.npcDensity = parseInt(rngNpc.value);
        if (rngCamSens) gameSettings.camSens = parseInt(rngCamSens.value);
        if (rngFov) gameSettings.fov = parseInt(rngFov.value);
        if (rngRenderDist) gameSettings.renderDist = parseInt(rngRenderDist.value);

        const rngKeySens = document.getElementById('setting-key-sens');
        if (rngKeySens) gameSettings.keySens = parseFloat(rngKeySens.value);

        const rngSpeed = document.getElementById('setting-speed');
        if (rngSpeed) gameSettings.plannedSpeedKmh = parseInt(rngSpeed.value, 10);

        const rngAudioVol = document.getElementById('setting-audio-volume');
        if (rngAudioVol) gameSettings.audioVolume = parseInt(rngAudioVol.value) / 100;
        const chkAudioMute = document.getElementById('setting-audio-mute');
        if (chkAudioMute) gameSettings.audioMute = !!chkAudioMute.checked;

        applySettingsToGame();                    // áp dụng thật vào game
        const saved = saveSettingsToStorage();     // lưu bền vững
        settingsDirty = false;
        if (!bus?.group && gameSettings.interior) {
            // Đang ở Main Menu: chưa có xe để đổi ngay — cấu hình sẽ áp dụng
            // lúc vào game. Nói rõ để người chơi không tưởng setting bị bỏ qua.
            ui?.toast(saved
                ? `[icon:save] Đã lưu — nội thất ${gameSettings.interior === 'BED34' ? '34 giường VIP' : '20 phòng VIP'} sẽ áp dụng khi vào game`
                : "[icon:warn] Đã áp dụng nhưng không lưu được (localStorage bị chặn)");
        } else {
            ui?.toast(saved ? "[icon:check] Đã áp dụng & lưu cài đặt!" : "[icon:warn] Đã áp dụng nhưng không lưu được (localStorage bị chặn)");
        }
        closeAllPanels();
    });

    // Reset settings to defaults
    btnResetSettings?.addEventListener("click", () => {
        // BUG-010: bản cũ đặt gameSettings = object tạm THIẾU KHÓA (interior/
        // keySens/audioVolume/audioMute) rồi cập nhật UI TỪ OBJECT ĐÓ trước khi
        // gán DEFAULT_SETTINGS -> select "Cấu hình nội thất" hiện TRỐNG sau khi
        // bấm ĐẶT LẠI (value=undefined), phải đóng-mở panel mới đồng bộ lại.
        // Fix gốc: 1 nguồn duy nhất (DEFAULT_SETTINGS), áp dụng + LƯU + đồng bộ
        // UI bằng syncSettingsUI (bản sync đầy đủ dùng chung cho cả 2 cửa mở).
        gameSettings = applyLowEndClamp({ ...DEFAULT_SETTINGS });
        applySettingsToGame();
        saveSettingsToStorage();
        syncSettingsUI();
        settingsDirty = false;
        ui?.toast("[icon:back] Đã đặt lại mặc định!");
    });

    // ===== MENU TẠM DỪNG (ESC) — 4 NÚT BẮT BUỘC =====
    const btnPauseResume = document.getElementById('btn-pause-resume');
    const btnPauseSaveExit = document.getElementById('btn-pause-save-exit');
    const btnPauseUvSkin = document.getElementById('btn-pause-uvskin');
    const btnPauseSettings = document.getElementById('btn-pause-settings');
    const btnPauseMenu = document.getElementById('btn-pause-menu');

    // Tiếp tục: đóng menu + game chạy lại (input trở lại bình thường)
    btnPauseResume?.addEventListener('click', () => {
        closeAllPanels();
        togglePauseMenu(false);
        canvas?.focus?.();
        ui?.toast("[icon:play] Tiếp tục lái xe");
    });

    // Lưu & Thoát: lưu toàn bộ phiên (vị trí, giờ, tuyến, xăng, tiền, khách)
    // rồi về Menu chính. Không lưu => không rời gameplay, thông báo lỗi.
    btnPauseSaveExit?.addEventListener('click', () => {
        doSaveAndExit();
    });

    // Chọn UV Skin: mở popup (KHÔNG tạo bản sao popup) — giữ nguyên pause
    btnPauseUvSkin?.addEventListener('click', () => {
        openPanel(uvPanel);
        const uvStatus = document.getElementById('uv-skin-status');
        const uvDownload = document.getElementById('uv-skin-download');
        const uvPreview = document.getElementById('uv-skin-preview');
        if (uvStatus) uvStatus.innerHTML = '';
        if (uvDownload) uvDownload.style.display = 'none';
        if (uvPreview) uvPreview.style.display = 'none';
    });

    // Cài đặt: mở popup, vẫn giữ game tạm dừng
    btnPauseSettings?.addEventListener('click', () => {
        openPanel(settingsPanel);
        syncSettingsUI();          // dong bo gia tri dang luu vao UI
    });

    // Về Menu chính: xác nhận vì có thể mất tiến trình trong phiên chơi
    btnPauseMenu?.addEventListener('click', async () => {
        const choice = await askConfirm(
            'Về Menu chính? Tiến trình chuyến đi hiện tại sẽ không được lưu.',
            { yes: '[icon:home] Về Menu chính', no: '[icon:x] Ở lại', cancel: '[icon:back] Quay lại menu' }
        );
        if (choice !== 'save') return;   // chỉ "Về Menu chính" mới thoát
        closeAllPanels();
        togglePauseMenu(false);
        // Dọn trước khi đổi state: nếu không, scene/map/NPC/collider đời cũ
        // vẫn tồn tại và lần "LÁI XE" tiếp theo dựng thêm một thế giới mới.
        teardownGame();
        gameState = 'menu';
        paused = false;
        resetMenuToHome();
        document.getElementById('hud').style.display = 'none';
        ui.showMainMenu();
    });

    // UV Skin handlers
    const btnChooseSkin = document.getElementById('btn-choose-skin');
    const uvInput = document.getElementById('uv-skin-input');
    const uvStatus = document.getElementById('uv-skin-status');
    const uvDownload = document.getElementById('uv-skin-download');
    const uvPreview = document.getElementById('uv-skin-preview');
    const uvPreviewImg = document.getElementById('uv-skin-preview-img');
    const dropzone = document.getElementById('uv-skin-dropzone');

    btnChooseSkin?.addEventListener('click', () => { if(uvInput) uvInput.click(); });
    
    // Drag & drop
    ['dragenter', 'dragover'].forEach(evt => {
        dropzone?.addEventListener(evt, (e) => {
            e.preventDefault(); e.stopPropagation();
            dropzone.classList.add('drag-over');
        });
    });
    ['dragleave', 'drop'].forEach(evt => {
        dropzone?.addEventListener(evt, (e) => {
            e.preventDefault(); e.stopPropagation();
            dropzone.classList.remove('drag-over');
        });
    });
    dropzone?.addEventListener('drop', (e) => {
        const file = e.dataTransfer.files[0];
        if (file) handleSkinFile(file);
    });

    uvInput?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) handleSkinFile(file);
    });

    function handleSkinFile(file) {
        if(uvStatus) { uvStatus.textContent = 'Đang kiểm tra...'; uvStatus.style.color = '#fff'; }
        if(uvDownload) uvDownload.style.display = 'none';
        if(uvPreview) uvPreview.style.display = 'none';
        
        if (!file.type.match('image/png') && !file.name.toLowerCase().endsWith('.png')) {
            setUvStatus(uvStatus, '[icon:x] File phải là PNG', '#f87171');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setUvStatus(uvStatus, '[icon:x] File quá lớn (max 5MB)', '#f87171');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (ev) => {
            const arr = new Uint8Array(ev.target.result);
            const isPng = arr.length >= 8 && arr[0] === 0x89 && arr[1] === 0x50 && arr[2] === 0x4E && arr[3] === 0x47;
            if (!isPng) {
                setUvStatus(uvStatus, '[icon:x] File không phải PNG hợp lệ', '#f87171');
                return;
            }
            const img = new Image();
            img.onload = () => {
                if (img.width !== 2048 || img.height !== 1024) {
                    setUvStatus(uvStatus, `[icon:x] Kích thước sai. Yêu cầu: 2048×1024. File: ${img.width}×${img.height}`, '#f87171');
                    return;
                }
                setUvStatus(uvStatus, '[icon:check] UV Skin hợp lệ', '#34d399');
                const objUrl = URL.createObjectURL(file);
                if(uvPreview && uvPreviewImg) {
                    uvPreviewImg.src = objUrl;
                    uvPreview.style.display = 'block';
                }
                if(uvDownload) {
                    uvDownload.href = objUrl;
                    uvDownload.style.display = 'block';
                }
                // ===== ÁP DỤNG SKIN LÊN XE NGƯỜI CHƠI THẬT =====
                // bus.setSkin() tồn tại từ trước nhưng KHÔNG nơi nào gọi ->
                // popup chỉ tải file về chứ xe không đổi. Gọi ở đây (ảnh đã
                // kiểm tra đúng kích thước) nên texture đúng chuẩn UV.
                if (bus?.setSkin) {
                    try {
                        bus.setSkin(objUrl);
                        setUvStatus(uvStatus, '[icon:check] UV Skin hợp lệ — đã áp dụng lên xe', '#34d399');
                    } catch (e) {
                        console.warn("[uv-skin] setSkin that bai:", e);
                        setUvStatus(uvStatus, '[icon:warn] Không áp dụng được lên xe (xe chưa sẵn sàng)', '#f87171');
                    }
                }
            };
            img.onerror = () => setUvStatus(uvStatus, '[icon:x] Lỗi đọc file', '#f87171');
            img.src = URL.createObjectURL(file);
        };
        reader.readAsArrayBuffer(file);
    }
}

// Đổi tuyến/chiều là chuyến MỚI: khách cũ mang điểm đến của tuyến cũ (node
// không còn trên route mới) phải xóa. Giữ `cfg` nội thất như passenger.js vốn
// lưu, chỉ đảm bảo `on` rỗng — không xóa raw khi parse hỏng.
function clearPassengerSnapshot() {
    try {
        const raw = localStorage.getItem('busdrivevn_passengers');
        if (!raw) return;
        const s = JSON.parse(raw);
        if (!s || typeof s !== 'object' || Array.isArray(s)) return;
        localStorage.setItem('busdrivevn_passengers', JSON.stringify({ ...s, on: [] }));
    } catch (_) { /* giữ nguyên dữ liệu lỗi để sửa tay */ }
}

// CHỐNG BẤM NÚT NHIỀU LẦN: bấm đúp "Lái xe thôi" hoặc bấm lúc đang tải sẽ
// chạy init 2 lần song song -> biến null (roadGraph/bus) -> crash
// "Cannot read properties of null (reading 'pois')".
let startingGame = false;
async function startGameFromMenu() {
    if (startingGame) return;
    if (gameState === "playing") return;
    startingGame = true;
    // Snapshot chỉ có giá trị cho CÙNG tuyến + CÙNG chiều. Đổi một trong hai
    // là chuyến mới: xóa để lần sau không tự nhảy về giữa tuyến cũ.
    const savedTrip = getTripSave();
    const resumeTrip = savedTrip && savedTrip.routeId === currentRouteId &&
        savedTrip.direction === currentDirection ? savedTrip : null;
    let tripRestored = false;
    if (!resumeTrip) {
        if (savedTrip) clearTripSave();
        clearPassengerSnapshot();
    }
    routePickerOpen = false;
    const routePicker = document.getElementById('route-picker-panel');
    setAnimatedVisibility(routePicker, false);
    ui.hideMainMenu();
    ui.setLoading("Đang tải...", 0.1);
    // ÂM THANH: tạo + khởi động NGAY TRONG click (user gesture) — trình duyệt
    // chặn autoplay nếu khởi động sau await.
    if (!audioSystem) audioSystem = createAudioSystem();
    audioSystem.setVolume(gameSettings.audioVolume);
    audioSystem.setMuted(gameSettings.audioMute);
    audioSystem.startEngine();
    await new Promise(r => setTimeout(r, 100));
    try {
        ui.setLoading("Ánh sáng...", 0.2);
        // timeScale KHÔNG đặt cứng ở đây. `TravelClock` (dựng ở dưới, ngay
        // sau khi có roadGraph) sẽ thay nó mỗi tick bằng tốc độ thực, độ dốc,
        // loại đường, số giao lộ, ùn tắc và thời gian đứng bến. Ở đây chỉ khởi
        // tạo với giá tru ngang (xe đứng yên -> đồng hồ gần như đứng).
        lighting = new LightingSystem(renderer, scene, camera, { 
            timeScale: 0.12, 
            initialMinutes: 1080,  // 18:00
            quality: gameSettings.lightingQuality 
        });
        // God Rays: low/high KHÁC nhau thật về resolution + sample count,
        // không phải cùng một hiệu ứng như cũ. applySettingsToGame() áp lại
        // ở cuối boot nên mọi cửa vào đều đồng nhất. "Cao" được hạ cấp thực
        // tế khi cần (xem effectiveGodRaysQuality).
        const godRaysQuality = effectiveGodRaysQuality();
        lighting.atmosphereSystem?.setGodRaysQuality(godRaysQuality);
        lighting.atmosphereSystem?.toggleGodRays(godRaysQuality !== 'off');
        lighting.update(0.1);
        await new Promise(r => setTimeout(r, 300));
        
        // Apply camera FOV
        if (camera) {
            camera.fov = gameSettings.fov;
            camera.updateProjectionMatrix();
        }
        if (cameraSystem) cameraSystem.baseFov = gameSettings.fov;
        
        ui.setLoading("Đang tải dữ liệu bản đồ (JSON)...", 0.4);
        await new Promise(r => setTimeout(r, 50));
        map = new MapLoader(scene);
        // Chunk mới có material/texture chưa từng render. Để first-draw tự làm thì
        // render() phải upload hàng chục texture + link shader trong CÙNG 1 frame
        // (đo được 1815ms khi xe chạy vào khu đô thị dày: texture 44→70, program
        // 26→28, draw call 729→1621). Đẩy sang lúc attach chunk, dùng initTexture
        // + compileAsync — trình duyệt có KHR_parallel_shader_compile nên link
        // shader chạy nền, không chặn main thread. Không bỏ object/chi tiết nào.
        const CHUNK_TEX_SLOTS = [
            'map', 'normalMap', 'bumpMap', 'displacementMap', 'roughnessMap', 'metalnessMap',
            'alphaMap', 'aoMap', 'emissiveMap', 'lightMap', 'envMap', 'specularMap',
            'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap',
            'sheenColorMap', 'sheenRoughnessMap', 'iridescenceMap', 'transmissionMap', 'thicknessMap'
        ];
        map.prepareChunkForRender = (group, entry) => {
            if (!renderer || !camera || !scene) return;
            const materials = new Set(), textures = new Set();
            group.traverse((o) => {
                const m = o.material;
                if (!m) return;
                if (Array.isArray(m)) { for (const x of m) if (x) materials.add(x); }
                else materials.add(m);
            });
            for (const mat of materials) {
                for (const slot of CHUNK_TEX_SLOTS) {
                    const t = mat[slot];
                    if (t && t.isTexture) textures.add(t);
                }
            }
            for (const t of textures) {
                try { renderer.initTexture(t); } catch (e) { /* best-effort */ }
            }
            // Trả Promise để MapLoader ĐỢI shader link + first-use xong mới attach.
            // compileAsync chạy nền; finalizeShaderPrograms() dồn cú getProgramInfoLog
            // sang lúc chuẩn bị chunk, không để first-draw stall giữa chuyến xe.
            try {
                const prep = Promise.resolve(renderer.compileAsync(group, camera, scene))
                    .then(
                        () => finalizeShaderPrograms(renderer, { budgetMs: 2, maxCount: 8 }),
                        () => finalizeShaderPrograms(renderer, { budgetMs: 2, maxCount: 8 })
                    );
                // MapLoader cần biết compile còn chạy: nếu restart/tháo chunk mà
                // dispose material ngay, three.js compileAsync() vẫn đang poll sẽ
                // đọc currentProgram = undefined và ném "reading 'isReady'".
                if (entry) {
                    entry._compilePromise = prep;
                    const clear = () => {
                        entry._compileSettled = true;
                        if (entry._compilePromise === prep) entry._compilePromise = null;
                    };
                    prep.then(clear, clear);
                }
                return prep;
            } catch (e) { return null; }
        };
        // Render distance: slider là GIỚI HẠN trên, FPS thấp vẫn tự co về
        // RENDER_RADIUS_MIN; không để _adaptQuality() đè ngược lên 3..5.
        map.setRenderDistance(gameSettings.renderDist);
        const success = await map.loadInitialData();
        if (!success) throw new Error("Không thể tải dữ liệu bản đồ JSON. Vui lòng chạy Python generator trước.");
        ui.setupMinimap(map, currentRouteId);
        // Nap vi tri cot den cho street lights pool (chi thuc hien MOT LAN, truoc
        // frame render dau tien -> numPointLights co dinh, khong recompile shader).
        baseStreetLamps = collectStreetLampPositions(scene);
        lighting.setStreetLamps(baseStreetLamps);
        // Pre-warm chunk quanh spawn NGAY TRONG LOADING. updateWorld() chỉ chạy
        // sau gameState='playing', nên trước đây chunk đầu tiên mới bắt đầu build
        // ~1.7s sau khi vào game -> cú render 679ms đầu chuyến. Chạy vài chu kỳ
        // stream ở đây (đã có camera + light pool ổn định) để mọi material được
        // compile ở bước cuối boot, không đụng logic chơi hay bỏ object.
        // Resume thì prewarm đúng chỗ xe đang đứng, không prewarm bến rồi
        // nhảy xe đi xa (chunk quanh xe mới build ngay giữa chơi -> stall).
        const bootPos = resumeTrip ? resumeTrip : map.spawn;
        if (bootPos && Number.isFinite(bootPos.x) && Number.isFinite(bootPos.z)) {
            camera.updateMatrixWorld(true);
            camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
            for (let i = 0; i < 24; i++) {
                map.updateChunks(bootPos.x, bootPos.z, 0.3, null, camera);
                if ((i & 1) === 0) await new Promise(r => setTimeout(r, 0));
            }
            // Chunk có thể đang ở hàng đợi compileAsync. Đợi xong trước khi
            // finalize tổng ở cuối loading; nếu không, program mới sinh sau khi
            // đã finalize sẽ fallback sang first-draw ngay đầu chuyến.
            const pending = [];
            for (const entry of map.loadedChunks.values()) {
                if (entry._compilePromise && !entry._compileSettled) pending.push(entry._compilePromise);
            }
            if (pending.length) await Promise.allSettled(pending);
        }
        await new Promise(r => setTimeout(r, 100));
        
        ui.setLoading("Xe khách 3D...", 0.6);
        bus = createBus();
        // Geometry thật của xe (texture) là nguồn duy nhất cho physics:
        // wheelbase ~6.25m, bán kính bánh 0.525m, track từ halfTrack.
        configureVehicleGeometry({
            wheelbase: bus.dimensions.frontAxleZ - bus.dimensions.rearAxleZ,
            wheelRadius: bus.dimensions.wheelRadius,
            trackWidth: bus.dimensions.halfTrack * 2,
        });
        // Cấu hình nội thất theo setting (20 phòng / 34 giường) — dựng 1
        // cấu hình duy nhất, không dựng song song 2 bản.
        interior = (gameSettings.interior === 'BED34') ? createBusInterior34() : createBusInterior();
        interior.configId = (gameSettings.interior === 'BED34') ? 'BED34' : 'BED20';
        if (!interior?.isObject3D) interior = new THREE.Group();
        // Nội thất vào MOTION GROUP (nghiêng cùng thân xe; bám camera PHẦN 10.5)
        (bus.motionGroup || bus.group).add(interior);
        // GỘP ĐÈN cabin: 32 PointLight (20 phòng) -> 6, giữ nguyên mesh dải
        // LED. Mỗi PointLight là 1 vòng lặp trong shader của MỌI vật liệu;
        // 16 đèn trong scene đo được 17 FPS / p90 86ms trên iGPU N5000 ->
        // gộp còn 9 đèn: 23.6 FPS / p90 48ms. Gọi 1 lần lúc khởi động.
        optimizeInteriorLights(interior);
        // Cockpit tài xế (Windows Update/BSOD/speedo, nút phân màu) được gán
        // RUNTIME lên mesh dashboard có sẵn — bus.setInteriorReference là hook hiện có.
        bus.setInteriorReference?.(interior);
        // CameraSystem được tạo ở dưới — lúc này vẫn là null, block
        // setMotionSource cũ ở đây là code chết (đã gọi đúng sau khi tạo).
        // Ensure steering/cockpit sync on init
    bus.setSteering?.(0);
    bus.setCockpitSteering?.(0);
    bus.setDriverTelemetry?.(vehiclePhysics.currentSpeedKmh || 0, vehiclePhysics.engineRPM || 800, 1, 0,
        getFuel(), lighting?.getGameTime?.() || 0);
    if (PHYSICS_STATE) {
        PHYSICS_STATE.surfaceRoughness = 0.15;
        PHYSICS_STATE.tireGrip = 1.0;
        PHYSICS_STATE.impactIntensity = 0;
    }
        scene.add(bus.group);
        const spawn = map.getSpawnPoint(currentDirection, currentRouteId);
        bus.group.position.set(spawn.x, spawn.y, spawn.z);
        bus.group.rotation.y = (spawn.heading || 0) + Math.PI / 2;
        if (resumeTrip) {
            // yHint = cao độ xe đã lưu: chọn đúng mặt cầu/hầm đang đứng,
            // không rơi xuống mặt đường bên dưới khi reload trên cầu vượt.
            const ground = map.getTerrainHeight(resumeTrip.x, resumeTrip.z, resumeTrip.y);
            bus.group.position.set(resumeTrip.x,
                Number.isFinite(ground) ? ground + 0.5 : resumeTrip.y,
                resumeTrip.z);
            bus.group.rotation.y = resumeTrip.heading;
        }
        bus.group.name = 'player_bus';
        // (window.__busvn.renderer.info.render.calls). Không ảnh hưởng logic.
        window.__busvn = {
            THREE,
            get renderer() { return renderer; },
            get scene() { return scene; },
            get camera() { return camera; },
            get cameraSystem() { return cameraSystem; },
            get map() { return map; },
            get bus() { return bus; },
            get npc() { return npc; },
            // Trạng thái chạy thật của xe (speed m/s, RPM, gear) — để test
            // Phase 1 so sánh đồng hồ ↔ quãng đường thật.
            get vehiclePhysics() { return vehiclePhysics; },
            get physicsState() { return PHYSICS_STATE; },
            get passengerSystem() { return passengerSystem; },
            // Hook kiểm chứng UI/âm thanh (cùng cơ chế debug với các system khác).
            get ui() { return ui; },
            get musicPlayer() { return musicPlayer; },
            get audioSystem() { return audioSystem; },
            get traffic() { return trafficManager; },
            get trafficDebug() { return trafficDebug; },
            // He thong chieu sang + thoi gian. Cho phep doi gio trong ngay de test
            // ban ngay/buoi toi (vd: __busvn.lighting.setGameTime(14 * 60)).
            get lighting() { return lighting; },
            // Dong ho duyet nhat: T = D / V. expose de test clock + ETA tren CDP.
            get travelClock() { return travelClock; },
            setPlannedSpeed: (v) => travelClock?.setPlannedSpeedKmh(v),
            getTrip: () => travelClock?.getStats() || null,
            // Snapshot chuyến đi (F5) — để kiểm chứng restore bằng CDP.
            getTripSave: () => getTripSave(),
            saveTrip: () => captureTripSave(),
            clearTripSave: () => clearTripSave(),
            // HUD cảnh báo CSGT + giới hạn tốc độ (js/csgt.js) — để test
            get csgt() { return csgtManager; },
            // Dựng 1 khung hình thủ công (tab bị ẩn thì requestAnimationFrame
            // bị treo -> không test được). Dùng để đo FPS/draw call thật.
            tick: (times = 1) => { for (let i = 0; i < times; i++) loop(); },
            // Chay N buoc mo phong CO DINH (FIXED_STEP) khong phu thuoc FPS cua
            // trinh duyet — dung cho test CDP headless: trang an/khong focus thi
            // requestAnimationFrame bi dung, nhung logic game van phai kiem duoc.
            manualStep: (n = 1) => {
                // Harness CDP chạy cả chục giây sim trong vài ms thật: flush từng
                // bước để traffic/npc nhận đủ tổng delta như trước khi gom visual.
                for (let i = 0; i < n; i++) {
                    updateWorld(FIXED_STEP, true);
                    flushDeferredVisuals();
                    updateHUD(FIXED_STEP);
                }
                renderer?.render(scene, camera);
            },
            // DEBUG: cac phim dieu khien dang duoc nhan (dung de test IME/UniKey)
            pressedKeys: () => [...keysPressed.keys()],
            resolveKey: (ev) => resolveEventCode(ev),
            getSteerDebug: () => ({ steerAngle, steerTarget, steerInput }),
            getDebugState: () => ({ playerStuckT, recoveryRunning, recoveryLastFailAt, recoveryLastResult, doorTarget }),
            state: () => ({
                gameState, paused, webglLost,
                renderRadius: map?.renderRadius,
                routeId: currentRouteId,
                direction: currentDirection
            })
        };
        // Broad-phase phải phủ được HALF-DIAGONAL của OBB bus (6.4×1.265 → ~6.52m).
        // Trước đây dùng r=4 nên NPC tiếp cận góc trước/sau ở khoảng cách 5–6m
        // không bao giờ thấy player trong grid → bỏ lỡ va chạm dù OBB đã chồng.
        // TrafficManager vẫn lọc bằng SAT OBB thật (_narrowOverlap), nên không
        // có chuyện "phanh ảo" dù broad-phase rộng hơn.
        if (window.collisionSystem) {
            playerColId = window.collisionSystem.register(
                bus.group.position.x, bus.group.position.z,
                Math.hypot(OBB_HALF_LEN, OBB_HALF_W), 'player');
        }
        cameraSystem = new CameraSystem(camera, bus.group, {
            seats: (gameSettings.interior === 'BED34') ? PASSENGER_SEATS_34 : PASSENGER_SEATS,
            // Camera ghế nào thì ẩn hành khách đang nằm đúng giường đó.
            onModeChange: (berthIndex, seatPos) => passengerSystem?.setHiddenSeat?.(seatPos, berthIndex),
            onCameraModeChange: (mode) => audioSystem?.setCameraMode(mode)
        });
        cameraSystem.setMode("driver");
        audioSystem?.setCameraMode(cameraSystem.modes[cameraSystem.currentIndex]);
        cameraSystem.settings.cameraSensitivity = gameSettings.camSens / 5000;
        cameraSystem.settings.fov = gameSettings.fov;
        cameraSystem.baseFov = gameSettings.fov;
        // Camera dán cùng chuyển động thân (PHẦN 10.5 — không rung khi vô nguyên do)
        cameraSystem.setMotionSource(PHYSICS_STATE);
        // Passenger system đọc window.PHYSICS_STATE để phản hồi chuyển động xe
        window.PHYSICS_STATE = PHYSICS_STATE;
        await new Promise(r => setTimeout(r, 300));
        
        ui.setLoading("Giao thông & Hành khách...", 0.8);
        await loadNpcSkinList();
        const roadGraph = map.getRoadGraph();
        if (!roadGraph) throw new Error("Road graph chưa sẵn sàng — loadInitialData() lỗi?");
        // HUD tốc độ + CSGT: giới hạn đọc từ seg.speed của dữ liệu đường.
        csgtManager?.dispose();
        csgtManager = createCSGTManager({
            roadGraph,
            stationsData: map.getStationsData?.() || []
        });
        // Chốt CSGT THẬT trong thế giới (dựng tại trạm thu phí — js/map.js).
        // HUD chỉ cảnh báo quanh các chốt này, không cảnh báo "ma".
        csgtManager.addCheckpoints?.(map.getCSGTCheckpoints?.() || []);
        // Phase 6: giờ game suy từ lái xe thật. Độ dốc lấy từ `node.y` của
        // đoạn đường đứng (đã gồm ROAD_LIFT); `getHeight` chỉ dùng khi xe
        // chạy ngoài đường — lúc đó mới quy về địa hình.
        travelClock = new TravelClock({
            roadGraph,
            // getHeight() của map trả hệ quy chiếu XE (mặt - BUS_AXLE) sau khi
            // chuẩn hoá grounding. TravelClock cần cao độ MẶT thô để so với
            // node.y trên đường; cộng lại 0.5 để khỏi bịa dốc khi ra/off-road.
            getHeight: (x, z) => {
                const h = map.getHeight(x, z);
                return Number.isFinite(h) ? h + 0.5 : h;
            },
            initialMinutes: 18 * 60,                 // xuất bến 18:00
            plannedSpeedKmh: gameSettings.plannedSpeedKmh,
            direction: currentDirection,
            // RuntimeRoadGraph đã chuẩn hoá mảng về Phú Yên → bến cho MỌI
            // route id (kể cả chiều ngược) nên TravelClock chỉ cần đọc theo id.
            routeWaypoints: map.getRouteWaypoints?.(currentRouteId) || null
        });
        // Gom về 1 nguồn thời gian: Lighting chỉ đọc giờ từ TravelClock.
        if (resumeTrip) {
            tripRestored = travelClock.restoreProgress(resumeTrip);
        }
        if (resumeTrip && !tripRestored) {
            clearTripSave();
            ui?.toast?.('[icon:warn] Snapshot chuyến đi không hợp lệ — bắt đầu chuyến mới.');
        }
        lighting.setTravelClock(travelClock);
        // Cập nhật đèn nhà ngay lần đầu để đúng giờ hiện tại (kể cả resume).
        if (map?.updateBuildingLights) map.updateBuildingLights(lighting.getGameTime());
        npc = createNPC({
            scene, map, seed: 2027, playerBus: bus, direction: currentDirection,
            routeId: currentRouteId,
            playerSpawnPos: { x: spawn.x, z: spawn.z }
        });
        trafficManager = createTrafficManager({ scene, roadGraph: roadGraph, playerRef: bus, maxVehicles: gameSettings.npcDensity || 5 });
        // NPC "học sinh cá biệt GDCD" (spawn hiếm) mở mồm qua HUD toast.
        trafficManager.onDialogue = (t) => ui?.toast(t);
        // GỘP HAI HỆ THỐNG: npc.js trước đây tự spawn 15 xe không AI (bản song
        // song). Giờ TrafficManager là NGUỒN DUY NHẤT của xe đang chạy; npc.js
        // giữ nguyên API nhưng ủy quyền số liệu về đây.
        npc.setTrafficManager?.(trafficManager);
        // Xe người chơi đậu ngay một baySlots: đăng ký vào registry chung TRƯỚC
        // khi queue bến chạy, nếu không xe tĩnh sẽ đỗ đè đúng tọa độ spawn.
        trafficManager.markPlayerBay(spawn.x, spawn.z);
        trafficDebug = new TrafficDebug({
            scene, camera, traffic: trafficManager, roadGraph,
            getPlayerPos: () => (bus && bus.group ? bus.group.position : null)
        });
        
        // Setup station traffic from POIs
        if (roadGraph && roadGraph.pois) {
            for (const poi of roadGraph.pois) {
                if (poi.type === 'BUS_STATION' || poi.type === 'MAJOR_BUS_TERMINAL' || poi.type === 'REST_AREA' || poi.type === 'FUEL_STATION') {
                    trafficManager.setupStationTraffic(poi);
                }
            }
        }
        
        // Settings là nguồn duy nhất cho cấu hình ghế. Đọc cfg trong save CHỈ
        // để báo cho người chơi biết khách vượt sức chứa chuyển sang bến chờ,
        // không để save cũ ép đổi nội thất rồi main lại ép về (dựng 2 lần).
        let savedInteriorCfg = null;
        try { savedInteriorCfg = JSON.parse(localStorage.getItem('busdrivevn_passengers') || 'null')?.cfg; } catch (_) { }
        passengerSystem = createPassengerSystem({
            scene, map, npc, bus, ui,
            interiorType: gameSettings.interior,
            allowSavedCfg: false
        });
        // Trường hợp camera đã ở ghế hành khách trước khi hệ thống khách được tạo lại.
        passengerSystem?.setHiddenSeat?.(cameraSystem?.getHiddenSeatPos?.() || null,
            cameraSystem?.getHiddenBerthIndex?.() ?? -1);
        await new Promise(r => setTimeout(r, 10));
        // ÁP DỤNG cài đặt TRƯỚC khi compile/finalize shader lần cuối. Settings
        // đổi tone mapping, pixel ratio, chất lượng lighting/nội thất — tức là
        // có thể sinh ra program variant mới. Để sau compile thì first-draw của
        // variant đó fallback sang gameplay và gây cú getProgramInfoLog >1s.
        applySettingsToGame();
        
        // CPU trace chốt nguyên nhân cú 1.3-2s giữa chơi: `loop` chạy 1796ms
        // nhưng chỉ 174ms CPU; sampling nằm trong texSubImage2D <- uploadTexture
        // <- setProgram. Đó là 12 skin xe NPC 2048x1024 (16MB/ảnh) nạp lazily
        // lúc xe spawn + ảnh biển quảng cáo gán muộn. Nạp/upload chúng ở đây,
        // TRƯỚC frame đầu tiên, không giảm số skin hay chất lượng ảnh.
        try {
            const tWarm = performance.now();
            const skinCount = await preloadNpcSkinTextures(renderer);
            await preloadBillboardTexture(renderer);
            const tplCount = prewarmVehicleTemplates();
            // Template chỉ nằm trong cache, không nằm trong scene -> material kính
            // trong suốt chưa từng được compile. Giữ group lại tới khi compile
            // xong CẢ HAI trạng thái đèn (xem block precompile bên dưới).
            const warmTargets = [];
            let warmTerrainGeo = null;
            warmTargets.push(createVehicleMaterialWarmupGroup());

            // Map có nhiều material đi vào InstancedMesh (nhà/cây/biển KM...).
            // Chunk đầu chưa chắc chứa mọi biến thể: chunk sau load mới sinh
            // program `MeshStandardMaterial + USE_INSTANCING` và callback compile
            // gọi getProgramInfoLog 1.3s giữa chơi (đo bằng CDP). Compile sẵn 1
            // instance cho MỌI material dùng chung của map ở đây — không đổi
            // object, không đổi visuals, chỉ dồn chi phí vào màn hình loading.
            if (map?._mats && map?._geos?.unitBox) {
                const mapWarm = new THREE.Group();
                const seen = new Set();
                const addInstancedWarmup = (mat) => {
                    if (!mat || seen.has(mat)) return;
                    seen.add(mat);
                    const mesh = new THREE.InstancedMesh(map._geos.unitBox, mat, 1);
                    mesh.matrixAutoUpdate = false;
                    mesh.updateMatrix();
                    mapWarm.add(mesh);
                };
                for (const mat of Object.values(map._mats)) addInstancedWarmup(mat);
                addInstancedWarmup(map._terrainMat);
                addInstancedWarmup(map._facadeMat?.(0xffffff));
                addInstancedWarmup(map._roofMat?.(0xffffff));
                // Terrain là Mesh thường CÓ color attribute. Chỉ warmup dạng
                // InstancedMesh như đoạn trên thì variant MeshLambert+USE_COLOR
                // vẫn chưa tồn tại -> first-draw của chunk sau nuốt 4.6s.
                const terrainGeo = new THREE.BufferGeometry();
                terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute([
                    0, 0, 0, 1, 0, 0, 0, 0, 1
                ], 3));
                terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute([
                    1, 1, 1, 1, 1, 1, 1, 1, 1
                ], 3));
                const terrainWarm = new THREE.Mesh(terrainGeo, map._terrainMat);
                terrainWarm.matrixAutoUpdate = false;
                terrainWarm.updateMatrix();
                mapWarm.add(terrainWarm);
                warmTerrainGeo = terrainGeo;
                // Sign mats: mỗi nội dung là 1 material nhưng CÙNG 1 program
                // variant — chỉ cần 1 đại diện cho mỗi cache.
                for (const cache of [map._kmSignMats, map._hwSignMats, map._signMatCache]) {
                    const first = cache?.values?.().next?.();
                    if (first && !first.done) addInstancedWarmup(first.value);
                }
                if (map._csgtMats) {
                    for (const mat of Object.values(map._csgtMats)) addInstancedWarmup(mat);
                }
                warmTargets.push(mapWarm);
            }
            // Compile 2 trạng thái đèn: tắt (trạng thái mặc định) và bật.
            // Bấm F trước đây bật 3 light của xe -> Three đổi biến thể shader cho
            // MỌI material (Point/Spot count khác) và onFirstUse() kêu
            // getProgramInfoLog() chặn main thread 13s. Compile sẵn ở loading để
            // đổi đèn là đổi intensity/visible thôi, không build program nữa.
            const busLightsOn = !!bus?.areLightsOn;
            const precompileStates = busLightsOn ? [true, false] : [false, true];
            let finalized = 0;
            const tCompile = performance.now();
            for (const lightsOn of precompileStates) {
                try {
                    bus?.setHeadlights?.(lightsOn);
                    bus?.setTaillights?.(lightsOn);
                    if (renderer.compileAsync) {
                        await renderer.compileAsync(scene, camera);
                        for (const g of warmTargets) await renderer.compileAsync(g, camera, scene);
                    } else {
                        renderer.compile(scene, camera);
                        for (const g of warmTargets) renderer.compile(g, camera, scene);
                    }
                    finalized += finalizeShaderPrograms(renderer, { forceAll: true });
                } catch (e) {
                    console.warn('[PERF] precompile lights state skipped:', lightsOn, e?.message || e);
                }
            }
            // Trả về trạng thái đèn như trước khi prewarm.
            bus?.setHeadlights?.(busLightsOn);
            bus?.setTaillights?.(busLightsOn);

            // Dọn object warmup tạm — geometry/material dùng chung KHÔNG dispose.
            for (const g of warmTargets) {
                for (const mesh of g.children) {
                    if (mesh.isInstancedMesh) mesh.dispose?.();
                }
                g.clear();
            }
            if (warmTerrainGeo) warmTerrainGeo.dispose();
            console.log(`[PERF] prewarm npc skins ${skinCount}, templates ${tplCount} in ${(performance.now() - tWarm).toFixed(0)}ms, precompile ${(performance.now() - tCompile).toFixed(0)}ms, programs ${renderer.info.programs?.length || 0}, first-use ${finalized}`);
        } catch (e) {
            console.warn('[PERF] prewarm assets skipped:', e?.message || e);
        }
        // Mở render SAU khi compile xong: frame đầu tiên của game vì thế chỉ
        // bind program có sẵn, không còn cú stall 2–6s giữa lúc đang lái.
        renderReady = true;
        ui.setLoading("Hoàn tất...", 1.0);
        await new Promise(r => setTimeout(r, 100));
        ui.hideLoading();
        // Settings đã áp dụng TRƯỚC compile ở trên; không gọi lại ở đây nếu
        // không muốn sinh program variant mới sau khi đã finalize.
        // Restore khách có thể đã gọi setInteriorConfig(theo `cfg` trong save)
        // và đè lên lựa chọn Settings. applyInteriorConfig() early-return khi
        // scene đã đúng cấu hình → không tự sửa lại hệ khách; ép ở đây để HUD,
        // giường và mass factor cùng 20/34 với setting thật.
        passengerSystem?.setInteriorConfig?.(gameSettings.interior);
        if (savedInteriorCfg && savedInteriorCfg !== gameSettings.interior) {
            ui?.toast?.(`[icon:warn] Settings dùng ${gameSettings.interior}; khách cũ ${savedInteriorCfg} vượt sức chứa chuyển sang điểm chờ (không mất khách)`);
        }
        gameState = "playing";
        paused = false;
        if (tripRestored) {
            ui?.toast?.('[icon:check] Đã khôi phục vị trí, giờ và tiến độ chuyến đi.');
        }
        document.getElementById("hud").style.display = "block";
        // Ép HUD vẽ NGAY khung đầu: static HTML trong index.html vẫn mang nhãn
        // "Phú Yên → BX Miền Đông" và ETA "—". Nếu chờ hudTimer tự chạm 0.1s,
        // người chơi chọn Miền Tây/chiều ngược sẽ thấy nhãn cũ trước khi sửa.
        hudTimer = 0.1;
        updateHUD(0);
        initInput();
        // initInput() chỉ gắn listener 1 lần; teardown ẩn nút cảm ứng khi về
        // menu nên phiên chơi thứ 2 phải hiện lại ở đây (không gắn lại handler).
        setMobileControlsVisible(true);
        canvas?.focus?.();
        clock.start();
        lastTime = performance.now();
        // perfWindowStart khởi tạo lúc import module (trước khi boot ~40s). Nếu
        // không đặt lại ở đây, cửa sổ [PERF] đầu tiên chụp nhầm mấy frame lúc
        // menu/loading (log cũ: "Spikes 2/4 frame", "đỉnh 21754.6ms").
        perfWindowStart = lastTime;
    } catch (error) {
        console.error("❌ Lỗi chi tiết:", error);
        // Dọn world dựng dở + tắt engine, rồi ẨN LOADING. Thiếu 2 bước này,
        // loading-screen (z=1000) chắn menu vĩnh viễn và retry dựng world thứ 2.
        try { teardownGame(); } catch (e) { console.error("Dọn sau lỗi tải:", e); }
        ui.hideLoading();
        resetMenuToHome();
        ui.showMainMenu();
        alert("Lỗi tải game:\n" + error.message + "\n\nStack: " + error.stack);
    } finally {
        startingGame = false;   // cho phép thử lại nếu lần trước lỗi
    }
}

function updateWorld(delta, streamChunks = false) {
    pruneStaleKeys(performance.now());
    if (!lighting) return;
    // --- ĐỒNG HỒ DUY NHẤT: T = quãng đường / tốc độ thật ---
    // TravelClock đã tự cộng cả delay dừng đỗ. LightingSystem sẽ ĐỌC
    // getGameTime() ở cuối frame; không ghi timeScale, không addGameMinutes
    // thêm nữa (hai nguồn thời gian từng làm đồng hồ chạy 54–180× thực).
    if (travelClock && bus?.group) {
        travelClock.update(delta, {
            x: bus.group.position.x,
            z: bus.group.position.z,
            speedKmh: vehiclePhysics.currentSpeedKmh
        });
    }
    // Đèn đường runtime theo chunk: chỉ đổi danh sách khi xe đi đủ xa (MapLoader
    // đã cache reference), giữ nguyên 6 PointLight + visible=true.
    if (bus?.group && map?.getStreetLampPositions) {
        const roadLamps = map.getStreetLampPositions(bus.group.position.x, bus.group.position.z);
        if (roadLamps && roadLamps !== lastRoadLamps) {
            lastRoadLamps = roadLamps;
            lighting.setStreetLamps(baseStreetLamps.concat(roadLamps));
        }
    }
    // Ánh sáng/giờ game là visual work: gom delta các substep, gọi 1 lần/frame
    // trong loop(). Tổng delta vẫn bằng nhau nên đồng hồ không trôi.
    if (lighting) pendingLightingDelta += delta;
    // Camera/NPC/traffic/passenger/đèn chớp là VISUAL work, gom delta các
    // substep rồi chạy 1 lần/frame trong loop(). Frame 90ms từng gọi 3 lần
    // (mỗi substep 33ms) → nhân 3 lần chi phí AI/animation trong cùng 1 frame.
    // Tổng delta vẫn bằng nhau nên chuyển động không bị chậm hay nhảy.
    pendingVisualDelta += delta;
    if (bus && bus.setDoor) {
        doorProgress += (doorTarget - doorProgress) * Math.min(1, 3.0 * delta);
        bus.setDoor?.(doorProgress);
        bus.doorOpen = doorTarget === 1 && doorProgress >= 0.98;
        if (bus.doorOpen) {
            const pend = pendingDoorService();
            if (pend && (!doorServiceStarted || pend.moved ||
                         pend.waiting.length > 0 || pend.dests.length > 0)) {
                doorServiceStarted = true;
                doorServicePos = { x: pend.px, z: pend.pz };
                // KHÔNG đánh dấu "đã phục vụ" trước khi việc thực sự xong.
                // Trả khách/xe đầy mà mark luôn thì khách đứng ngay cửa sẽ
                // không bao giờ được đón cho tới khi xe đi >20m.
                const released = passengerSystem?.dropOffAtRouteDestination?.() || 0;
                if (released > 0) {
                    for (const d of pend.dests) rememberDoorServed(doorServedDests, d);
                    // Tick này ưu tiên trả khách; tick sau vẫn thấy waiting chưa
                    // được mark → đón tiếp, không nuốt khách cùng bến.
                } else {
                    const before = new Set(pend.waiting.map(w => w.id));
                    const picked = passengerSystem.pickUpPassengers();
                    if (picked > 0) {
                        for (const w of pend.waiting) {
                            if (before.has(w.id) && w.picked) rememberDoorServed(doorServedWaiting, w.id);
                        }
                    }
                    // Chỉ thu vé KHÁCH MỚI. Khách bị đổi BED34→BED20 đẩy ra rồi
                    // lên lại đã trả vé từ đầu, cộng thêm là phát tiền ảo.
                    const unpaid = passengerSystem.getLastUnpaidPicked?.() ?? picked;
                    if (unpaid > 0) {
                        const revenue = unpaid * FARE_PER_PASSENGER;
                        addMoney(revenue);
                        ui?.setMoney?.(getMoney());
                        ui?.toast?.(`[icon:money] +${formatMoney(revenue)} (${unpaid} vé)`);
                    }
                }
            }
        } else if (doorTarget === 0) {
            resetDoorService();
        }
    }
    // === VẬT LÝ CẢM GIÁC (physics_step.js) — nhận TRẠNG THÁI THẬT ===
    updateVehiclePhysics(delta);
    // main.js giữ nguồn lái/tốc/phanh (có settings keySens); physics_step chỉ
    // tính đại lượng cho camera/nội thất/âm thanh: roll/pitch/heave/sway,
    // nhíp 4 bánh, RPM/hộp số — KHÔNG chạy hệ lái thứ hai song song.
    // Dùng CHUNG input lực đã tính trong updateVehiclePhysics (ga 0.62/1.0,
    // phanh 0.85/0.72/1.0, cắt ga hết xăng, lùi...). Trước đây physics_step nhận
    // bản giản lược (W=0.3, S/Alt=-0.75) → tiếng máy/độ chúi thân xe không khớp
    // lực thật, hết xăng vẫn "đạp ga" trong physics cảm giác.
    const throttleVal = vehiclePhysics.throttleInput || 0;
    const brakeVal = vehiclePhysics.brakeInput || 0;
    // Tải xe theo số hành khách THẬT (nguồn duy nhất: hệ hành khách)
    const paxInfo = passengerSystem?.getPassengerCount?.();
    if (paxInfo && PHYSICS_STATE) {
        PHYSICS_STATE.passengerCount = paxInfo.onboard || 0;
        PHYSICS_STATE.massFactor = 1.0 + (paxInfo.onboard || 0) / (paxInfo.max || 20) * 0.33;
    }
    // PHASE 3 — Lấy mẫu cao độ mặt đường dưới 4 bánh (dữ liệu THẬT từ map qua
    // getTerrainHeight — road surface boxes / địa hình; KHÔNG suy diễn).
    let wheelSurface = null;
    if (map?.getTerrainHeight && bus?.group) {
      const p = bus.group.position, yaw = bus.group.rotation.y;
      const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
      const d = BUS_DIMENSIONS;
      const halfTrack = d.halfTrack ?? (d.width / 2 - 0.13);
      const faZ = d.frontAxleZ ?? 3.65, raZ = d.rearAxleZ ?? -2.60;
      const ref = map.getTerrainHeight(p.x, p.z, p.y);
      // fl/fr là trước-TRÁI/trước-PHẢI (+x bus local = bên PHẢI theo hệ bus)
      const fl = sampleWheelTerrainHeight(map, p.x, p.y, p.z, cosY, sinY, -halfTrack, faZ);
      const fr = sampleWheelTerrainHeight(map, p.x, p.y, p.z, cosY, sinY, halfTrack, faZ);
      const rl = sampleWheelTerrainHeight(map, p.x, p.y, p.z, cosY, sinY, -halfTrack, raZ);
      const rr = sampleWheelTerrainHeight(map, p.x, p.y, p.z, cosY, sinY, halfTrack, raZ);
      if (Number.isFinite(ref) && Number.isFinite(fl) && Number.isFinite(fr) &&
          Number.isFinite(rl) && Number.isFinite(rr)) {
        _wheelSurfaceScratch.ref = ref;
        _wheelSurfaceScratch.fl = fl;
        _wheelSurfaceScratch.fr = fr;
        _wheelSurfaceScratch.rl = rl;
        _wheelSurfaceScratch.rr = rr;
        wheelSurface = _wheelSurfaceScratch;
      }
    }
    // Roughness/phase phải cập TRƯỚC khi physics_state tiêu thụ; để sau như cũ
    // thì bump/heave dùng dữ liệu frame trước (trễ 1 bước lúc đổi mặt đường).
    if (PHYSICS_STATE) updateRoadRoughness(delta, vehiclePhysics.speed);
    // Grip do applySurfaceFromSegment đặt trên segment change (một nguồn duy
    // nhất) — KHÔNG drift theo frame.
    const physState = updatePhysicsState(delta, vehiclePhysics.currentSpeedKmh || 0, steerAngle, throttleVal, brakeVal, vehiclePhysics.engineRPM, vehiclePhysics.gear, vehiclePhysics.massInfo || null, wheelSurface);
    // Thân xe nghiêng/chúi/nhún qua motion group (bánh + đèn ngoài giữ root)
    bus.setBodyMotion?.(physState.pitch, physState.roll, physState.heave, physState.sway);
    // Nhíp 4 bánh nén/giãn theo tải (PHẦN 9.4/9.6)
    bus.setWheelSuspension?.(physState.suspension);
    // tốc độ xe thật (kmh có dấu) → đồng hồ tài xế
    bus.setDriverTelemetry?.(vehiclePhysics.currentSpeedKmh, vehiclePhysics.engineRPM,
        vehiclePhysics.isReversing ? -1 : vehiclePhysics.gear, vehiclePhysics.enginePowerKW,
        getFuel(), lighting?.getGameTime?.() || 0);
    // Tiếng máy bám TUA + TẢI thật (physics_step) — js/audio.js
    if (audioSystem?.isStarted()) audioSystem.setSpeed(vehiclePhysics.currentSpeedKmh, PHYSICS_STATE.engineRPM, PHYSICS_STATE.engineLoad);
    // Chunk streaming là work THEO FRAME, không phải theo physics substep.
    // Để block này ở đây thì frame stall 250ms chạy 7-15 substep => 7-15 lần
    // _drainChunkBuilds(8ms) = 56-120ms riêng build chunk trong cùng 1 frame.
    // loop() gọi 1 lần/frame với TỔNG delta đã mô phỏng; manualStep() truyền
    // cờ này để giữ nguyên hành vi cũ khi test bằng CDP.
    if (streamChunks && bus?.group && map) {
        const t0 = performance.now();
        map.updateChunks(bus.group.position.x, bus.group.position.z, delta, null, camera);
        perfSection.chunk += performance.now() - t0;
    }
}

function updateHUD(delta, realGapMs = 0) {
    hudTimer += delta;
    if (hudTimer < 0.1) return;
    const dtHud = hudTimer;
    hudTimer = 0;
    if (gameState !== "playing" || !bus || !ui) return;
    hudHeavyTimer += dtHud;
    csgtTimer += dtHud;
    const zones = passengerSystem?.getActiveZones?.() || [];
    if (!window._npcZonesCache) window._npcZonesCache = [];
    const npcZones = window._npcZonesCache;
    if (hudHeavyTimer >= 0.5 || npcZones.length === 0) {
        hudHeavyTimer = 0;
        npcZones.length = 0;
        if (trafficManager?.aiVehicles) {
            for (let i = 0; i < trafficManager.aiVehicles.length; i++) {
                const c = trafficManager.aiVehicles[i].collider;
                if (c) npcZones.push(c);
            }
        }
    }
    // Giới hạn tốc độ + CSGT (lấy seg.speed thật của đoạn đường đang chạy)
    if (csgtTimer >= 0.25) {
        const dtCsgt = csgtTimer;
        csgtTimer = 0;
        csgtManager?.update(dtCsgt, {
            x: bus.group.position.x,
            z: bus.group.position.z,
            speedKmh: vehiclePhysics.currentSpeedKmh
        });
    }
    // ===== HỆ THỐNG NHIÊN LIỆU (B) =====
    // 1) Flush mức xăng xuống localStorage định kỳ (tránh ghi mỗi tick 30Hz).
    fuelFlushTimer += delta;
    if (fuelFlushTimer >= 5) { fuelFlushTimer = 0; flushFuel(); captureTripSave(); }
    const fuelNow = getFuel();
    // 2) Cảnh báo sắp hết (chỉ 1 lần / ngưỡng; reset khi >20% bình).
    if (fuelNow > 0 && fuelNow <= FUEL_CAPACITY * 0.2 && !lowFuelWarned) {
        lowFuelWarned = true;
        ui.toast(`[icon:warn] Nhiên liệu sắp hết (${Math.floor(fuelNow)}L) — còn vài chục km nữa là hết`, true);
    } else if (fuelNow > FUEL_CAPACITY * 0.2) {
        lowFuelWarned = false;
    }
    // 3) Hết xăng + xe đứng yên > 30s liên tục -> cứu hộ về trạm gần nhất.
    if (fuelNow <= 0) {
        if (Math.abs(vehiclePhysics.speed) < 0.5) {
            strandedT += dtHud;
            if (strandedT >= 30) {
                strandedT = 0;
                const g = map?.getRoadGraph?.();
                const pois = g?.pois;
                let target = null;
                let bestD2 = Infinity;
                if (pois) {
                    for (let i = 0; i < pois.length; i++) {
                        const p = pois[i];
                        if (p.type !== 'FUEL_STATION') continue;
                        const dx = p.position.x - bus.group.position.x;
                        const dz = p.position.z - bus.group.position.z;
                        const d2 = dx * dx + dz * dz;
                        if (d2 < bestD2) { bestD2 = d2; target = p; }
                    }
                }
                if (target) {
                    const fee = Math.min(RESCUE_FEE, getMoney());  // không trả dư: nợ trần 1 bình
                    if (fee > 0) addMoney(-fee);
                    // Tính hướng TRƯỚC khi dịch xe, đồng thời đúng quy ước
                    // forward (sin yaw, cos yaw) dùng ở phần còn lại: atan2(dx, dz).
                    // Cũ: dịch xong rồi atan2(0, 0) -> mũi xe luôn quay Bắc.
                    const rescueDx = target.position.x - bus.group.position.x;
                    const rescueDz = target.position.z - bus.group.position.z;
                    bus.group.position.set(target.position.x, target.position.y ?? bus.group.position.y, target.position.z);
                    bus.group.rotation.y = Math.atan2(rescueDx, rescueDz);
                    vehiclePhysics.speed = 0;
                    vehiclePhysics.currentSpeedKmh = 0;
                    vehiclePhysics.throttleInput = 0;
                    vehiclePhysics.brakeInput = 0;
                    PHYSICS_STATE.speed = 0;
                    PHYSICS_STATE.speedKmh = 0;
                    PHYSICS_STATE.lateralAccel = 0;
                    PHYSICS_STATE.yawRate = 0;
                    PHYSICS_STATE.impactIntensity = 0;
                    steerAngle = 0; steerTarget = 0; steerInput = 0;
                    clearPressedKeys();
                    playerStuckT = 0;
                    if (window.collisionSystem) window.collisionSystem.update(playerColId, bus.group.position.x, bus.group.position.z, bus.group.position.y);
                    flushFuel();
                    ui.toast(`[icon:tow] Hết xăng! Cứu hộ về trạm gần nhất (${target.name}) — phí ${formatMoney(fee)}`);
                }
            }
        } else {
            strandedT = 0;
        }
    } else {
        strandedT = 0;
    }
    // 4) Đổ xăng tự động khi trong bán kính 35 m của trạm xăng (FUEL_STATION).
    if (fuelNow < FUEL_CAPACITY - 0.5) {
        const bx = bus.group.position.x, bz = bus.group.position.z;
        let nearStation = fuelNow <= 0; // hết xăng thì vẫn scan để cứu hộ/refuel logic giữ nguyên
        const g = map?.getRoadGraph?.();
        const pois = g?.pois;
        if (!nearStation && pois) {
            for (let i = 0; i < pois.length; i++) {
                const p = pois[i];
                if (p.type !== 'FUEL_STATION') continue;
                const dx = p.position.x - bx, dz = p.position.z - bz;
                if (dx * dx + dz * dz <= 80 * 80) { nearStation = true; break; }
            }
        }
        if (!nearStation) noMoneyFuelWarned = false;
        if (nearStation && pois) {
            for (let i = 0; i < pois.length; i++) {
                const p = pois[i];
                if (p.type !== 'FUEL_STATION') continue;
                const dx = p.position.x - bx, dz = p.position.z - bz;
                if (dx * dx + dz * dz > 35 * 35) continue;
                const need = FUEL_CAPACITY - fuelNow;
                const cost = Math.round(need * FUEL_PRICE);
                const paid = Math.min(cost, getMoney());   // hết tiền -> đổ tới khi hết tiền (không softlock)
                const litres = Math.max(0, paid / FUEL_PRICE);
                if (litres > 0) {
                    addMoney(-paid); addFuel(litres);
                    flushFuel();
                    lowFuelWarned = false;
                    ui.toast(`[icon:fuel] Đã đổ ${Math.floor(litres)}L tại ${p.name} — ${formatMoney(paid)}`);
                } else if (!noMoneyFuelWarned) {
                    // Hết tiền: toast MỘT LẦN cho mỗi lần ghé trạm, không spam
                    // 30 lần/giây như trước (fuelNow vẫn < capacity).
                    noMoneyFuelWarned = true;
                    ui.toast('[icon:x] Hết tiền — không đổ được xăng', true);
                }
                break;
            }
        }
    }

    const passengerCount = passengerSystem?.getPassengerCount?.();
    // Static HTML chỉ là mặc định; text phải theo đúng tuyến + chiều đang chạy.
    // Span này không có icon, textContent an toàn.
    const routeEl = document.getElementById('hud-next-dest');
    if (routeEl) {
        const routeText = getRouteLabel();
        if (routeEl.textContent !== routeText) routeEl.textContent = routeText;
    }
    ui.update({
        // FPS phải đọc gap RAF THẬT (trước clamp 250ms). Trước đây luôn dùng
        // rawDelta đã clamp → HUD không bao giờ hiện dưới 4 FPS dù thực tế 2.
        // manualStep/tick không truyền gap thì fallback về delta như cũ.
        fps: Number.isFinite(realGapMs) && realGapMs > 0 ? 1000 / realGapMs : (delta > 0 ? 1 / delta : 0),
        speedKmh: vehiclePhysics.currentSpeedKmh,
        speedLimit: csgtManager?.getLimitKmh() ?? null,
        passengers: passengerCount?.onboard || 0,
        passengerCapacity: passengerCount?.max ?? 20,
        money: getMoney(),
        fuel: getFuel(),
        timeMinutes: lighting?.getGameTime() || 0,
        x: bus.group.position.x,
        z: bus.group.position.z,
        heading: bus.group.rotation.y,
        passengerZones: zones,
        npcZones: npcZones,
        // minimap phải quét route theo chiều đi (south quét ngược mảng)
        direction: currentDirection,
        routeId: currentRouteId,
        // số liệu hành trình do TravelClock đo, không phải đồng hồ đếm sẵn
        trip: travelClock ? travelClock.getStats() : null,
        etaMinutes: travelClock ? travelClock.getETA() : null
    });
}

const FIXED_STEP = 1/30;
// D-07 — chống "thời gian mô phỏng trôi" (time dilation).
// Trước đây: rawDelta bị kẹp 0.1s, chạy tối đa 2 bước, rồi `accumulator = 0`
// → phần thời gian dư bị XOÁ, mô phỏng chạy chậm hơn thực tế (đo được 8 bước
// trong 7 s khi tab bị throttle). Nay: giữ accumulator có biên, chạy tối đa
// MAX_SUBSTEPS bước/frame, không xoá sạch phần dư.
const MAX_FRAME_DELTA = 0.25;   // tab ẩn/breakpoint: không nhảy quá 250ms
// Máy chậm (Pentium N5000 + iGPU): frame có thể tới 500-2000ms.
// MAX_SUBSTEPS=4 cũ chỉ chạy 0.133s sim mỗi frame → sim chạy 1/4 đến 1/15 real-time
// → xe gần như đứng yên. Tăng lên 15: ở 2 FPS xe vẫn chạy real-time; máy nhanh vẫn
// chỉ dùng 1 substep/frame (accumulator không bao giờ đầy).
const MAX_SUBSTEPS = 15;        // 15 × 33.3ms = 0.5s mô phỏng/frame (đủ cho 2 FPS)
const MAX_FRAME_TIME = 50; // ms - if frame takes longer, log warning
let accumulator = 0;
// Thống kê spike theo cửa sổ 10s (xem loop() — KHÔNG warn từng frame nữa)
let perfWindowStart = performance.now();
let perfWindowSum = 0, perfWindowCount = 0;
let perfSpikeCount = 0, perfPeakMs = 0, perfPeakGapMs = 0;
// Snapshot của CHÍNH frame đỉnh. Trước đây log lấy TB cả cửa sổ 10s cho đỉnh
// của 1 frame nên cú 2033.9ms bị hòa ra "updateWorld 0.0ms · render 8.3ms" —
// nhìn như game không làm gì mà vẫn giật 2 giây.
// Giữ peak LOOP và peak GAP RIÊNG: từng có cú render 1346ms bị dấu đi vì ngay
// sau đó xuất hiện gap 1368ms (lớn hơn vài chục ms) ghi đè snapshot.
let perfPeakFrame = null, perfPeakGapFrame = null;
// Instrumentation chi tiết từng section (ms accumulated trong cửa sổ 10s)
const perfSection = { physics: 0, traffic: 0, visual: 0, chunk: 0, lighting: 0, shadow: 0, render: 0, other: 0 };
let pendingLightingDelta = 0;
let pendingVisualDelta = 0;

// Visual trước đây nằm trong updateWorld() nên bị nhân theo số physics substep.
// Gom lại ở đây, gọi 1 lần/frame với TỔNG delta đã mô phỏng — tổng thời gian
// không đổi, chỉ bỏ số lần update thừa trong cùng một frame bị stall.
function updateDeferredVisuals(delta) {
    if (delta <= 0) return;
    // bus.update: đèn xi nhan/blink + chu kỳ redraw cockpit 1s/lần (thuần visual).
    const t0 = performance.now();
    bus?.update?.(delta);
    cameraSystem?.update(delta);
    if (npc) npc.update(delta, 0);
    perfSection.visual += performance.now() - t0;

    if (trafficManager && bus?.group) {
        const tTraffic = performance.now();
        trafficManager.update(delta, { x: bus.group.position.x, z: bus.group.position.z });
        perfSection.traffic += performance.now() - tTraffic;
    }

    const t1 = performance.now();
    if (passengerSystem) passengerSystem.update(delta);
    if (bus?.group && camera && lighting) {
        updateEnderman(scene, camera, lighting,
            { x: bus.group.position.x, z: bus.group.position.z }, bus.group.rotation.y, delta);
    }
    perfSection.visual += performance.now() - t1;
}

function flushDeferredVisuals() {
    const delta = pendingVisualDelta;
    pendingVisualDelta = 0;
    if (delta > 0) updateDeferredVisuals(delta);
}

function perfFrameSnapshot(frameTime, gapMs, before) {
    const fPhysics = perfSection.physics - before.physics;
    const fLighting = perfSection.lighting - before.lighting;
    const fShadow = perfSection.shadow - before.shadow;
    const fRender = perfSection.render - before.render;
    // Chunk giờ nằm NGOÀI updateWorld() (1 lần/frame) nên phải trừ riêng,
    // nếu không bị gộp nhầm vào "other" và log đỉnh nhìn như game không làm gì.
    const fChunk = perfSection.chunk - before.chunk;
    const fVisual = perfSection.visual - before.visual;
    const fTraffic = perfSection.traffic - before.traffic;
    return {
        frame: frameTime, gap: gapMs, state: gameState,
        physics: fPhysics,
        chunk: fChunk,
        traffic: fTraffic,
        visual: fVisual,
        lighting: fLighting, shadow: fShadow, render: fRender,
        other: Math.max(0, frameTime - fPhysics - fChunk - fTraffic - fVisual - fLighting - fShadow - fRender),
        // idle = phần gap nằm NGOÀI loop (rAF bị trễ: GC/compositor/CDP)
        idle: Math.max(0, gapMs - frameTime)
    };
}

function loop() {
    try {
        if (webglLost) return;
        const frameStart = performance.now();
        if (webglLost) return;
        // Chụp bộ đếm section TRƯỚC frame để tính riêng chi phí của frame này.
        const secBefore = {
            physics: perfSection.physics, chunk: perfSection.chunk,
            traffic: perfSection.traffic, visual: perfSection.visual,
            lighting: perfSection.lighting, shadow: perfSection.shadow, render: perfSection.render
        };
        const now = performance.now();
        // gap = khoảng cách rAF thực, CHƯA clamp. rawDelta bị clamp 250ms nên
        // stall giữa 2 frame (tab nền, GC, DevTools) trước đây hoàn toàn vô hình.
        const rawGapMs = now - lastTime;
        let rawDelta = rawGapMs / 1000;
        lastTime = now;
        if (rawDelta > MAX_FRAME_DELTA) rawDelta = MAX_FRAME_DELTA;
        let streamDt = 0;
        if (gameState === "playing" && !paused && !isConsoleOpen) {
            accumulator += rawDelta;
            // Giữ backlog có biên (không xoá sạch → không mất thời gian mô phỏng)
            const maxAccum = FIXED_STEP * MAX_SUBSTEPS;
            if (accumulator > maxAccum) accumulator = maxAccum;
            let steps = 0;
            while (accumulator >= FIXED_STEP && steps < MAX_SUBSTEPS) {
                const t0 = performance.now();
                updateWorld(FIXED_STEP);
                perfSection.physics += performance.now() - t0;
                accumulator -= FIXED_STEP;
                steps++;
            }
            // Tổng thời gian MÔ PHỎNG của frame — dùng cho chunk stream để
            // _timer/_adaptQuality thấy đúng như khi updateWorld gọi/substep.
            streamDt = steps * FIXED_STEP;
            if (accumulator < 0) accumulator = 0;
        }
        // STREAMING 1 LẦN/FRAME. Ở 60 FPS substep chỉ chạy ~30 Hz, nên gate
        // streamDt > 0 giữ nguyên nhịp cũ; khi stall vẫn chỉ 1 lần build/frame.
        if (streamDt > 0 && bus?.group && map) {
            const t0 = performance.now();
            map.updateChunks(bus.group.position.x, bus.group.position.z, streamDt, null, camera);
            perfSection.chunk += performance.now() - t0;
        }
        // Visual 1 lần/frame. Đặt SAU physics/chunk để camera/NPC/traffic đọc
        // vị trí xe cuối frame, nhưng TRƯỚC lighting/render để output cùng khung.
        flushDeferredVisuals();

        if (trafficDebug && trafficDebug.enabled) trafficDebug.update(rawDelta);

        // Lighting/atmosphere/shadow cascade/đèn xe — chạy 1 lần/frame thay vì
        // mỗi physics substep. Bus đã đứng yên ở vị trí cuối cùng của frame.
        if (lighting && pendingLightingDelta > 0) {
            const t0 = performance.now();
            lighting.update(pendingLightingDelta, bus?.group || null);
            // Đèn cửa sổ nhà: emissive theo lịch nhóm + giờ game (không PointLight mỗi cửa).
            if (map?.updateBuildingLights) map.updateBuildingLights(lighting.getGameTime());
            perfSection.lighting += performance.now() - t0;
            pendingLightingDelta = 0;
        }

        // Render shadows BEFORE main scene render
        if (lighting && gameState === "playing") {
            const t0 = performance.now();
            lighting.renderShadows(bus?.group || null);
            perfSection.shadow += performance.now() - t0;
        }
        
        if (renderReady && renderer && scene && camera) {
            const t0 = performance.now();
            renderer.render(scene, camera);
            if (gameState === "playing" && lighting?.atmosphereSystem) {
                const frameCost = performance.now() - frameStart;
                const tris = renderer.info?.render?.triangles ?? 0;
                const godRaysOk = frameCost < 28 && tris < 900000;
                if (godRaysOk) lighting.atmosphereSystem.renderGodRays(renderer, scene, camera);
            }
            perfSection.render += performance.now() - t0;
        }
        if (gameState === "playing") updateHUD(rawDelta, rawGapMs);
        
        // Frame time monitoring — CHỈ khi đang chơi. Lúc loading, pre-warm
        // chunk + compile shader là chi phí có chủ đích và đã được log riêng
        // ([PERF] precompile shaders); gộp vào warning gameplay chỉ tạo nhiễu
        // kiểu "đỉnh 7493ms lúc menu" như trước. Không tắt đo trong gameplay.
        if (gameState === "playing") {
        const frameTime = performance.now() - frameStart;

        // [PERF] GOM THỐNG KÊ 10s + lưu riêng chi tiết của CHÍNH frame đỉnh.
        // Vẫn không warn từng frame (N5000 spam đặc), nhưng sửa chỗ cũ gán TB
        // cả cửa sổ vào đỉnh: log "đỉnh 2033.9ms · updateWorld 0.0ms" tự mâu
        // thuẫn, không truy vết được. rawGapMs giúp tách stall TRONG loop và
        // stall GIỮA 2 frame (tab nền / GC / DevTools — rawDelta cũ bị clamp
        // 250ms nên hoàn toàn vô hình).
        perfWindowSum += frameTime;
        perfWindowCount++;
        if (frameTime > MAX_FRAME_TIME || rawGapMs > MAX_FRAME_TIME) {
            perfSpikeCount++;
            // Hai peak ĐỘC LẬP. Dùng Math.max(frameTime, gap) như cũ làm cú
            // render 1346ms bị cú gap 1368ms ở frame SAU ghi đè snapshot →
            // log báo render 20.7ms trong khi render thật là 1346ms.
            if (frameTime > perfPeakMs) {
                perfPeakMs = frameTime;
                perfPeakFrame = perfFrameSnapshot(frameTime, rawGapMs, secBefore);
            }
            if (rawGapMs > perfPeakGapMs) {
                perfPeakGapMs = rawGapMs;
                perfPeakGapFrame = perfFrameSnapshot(frameTime, rawGapMs, secBefore);
            }
        }
        const nowLoop = performance.now();
        if (nowLoop - perfWindowStart >= 10000) {
            if (perfSpikeCount > 0) {
                const avg = perfWindowSum / Math.max(1, perfWindowCount);
                const n = Math.max(1, perfWindowCount);
                const s = perfSection;
                const zero = { physics: 0, chunk: 0, traffic: 0, visual: 0, lighting: 0, shadow: 0, render: 0, other: 0, idle: 0 };
                const p = perfPeakFrame || zero;
                const g = perfPeakGapFrame || p;
                console.warn(`[PERF] Spikes ${perfSpikeCount}/${perfWindowCount} frame trong 10s — đỉnh loop ${perfPeakMs.toFixed(1)}ms / gap ${perfPeakGapMs.toFixed(1)}ms (${p.state}), TB ${avg.toFixed(1)}ms`
                    + ` | FRAME ĐỈNH: updateWorld ${p.physics.toFixed(1)}ms · chunk ${p.chunk.toFixed(1)}ms · traffic ${p.traffic.toFixed(1)}ms · visual ${p.visual.toFixed(1)}ms`
                    + ` · lighting ${p.lighting.toFixed(1)}ms · shadow ${p.shadow.toFixed(1)}ms · render ${p.render.toFixed(1)}ms · other ${p.other.toFixed(1)}ms`
                    + ` | GAP ĐỈNH: render ${g.render.toFixed(1)}ms · idle ${g.idle.toFixed(1)}ms`
                    + ` | TB10s: render ${(s.render / n).toFixed(1)}ms`);
            }
            perfWindowStart = nowLoop;
            perfWindowSum = 0; perfWindowCount = 0; perfSpikeCount = 0; perfPeakMs = 0; perfPeakGapMs = 0;
            perfPeakFrame = null; perfPeakGapFrame = null;
            perfSection.physics = 0; perfSection.traffic = 0; perfSection.visual = 0; perfSection.chunk = 0;
            perfSection.lighting = 0; perfSection.shadow = 0; perfSection.render = 0; perfSection.other = 0;
        }
        }
    } catch (e) {
        console.error("Loop Error:", e);
    } finally {
        // `return` khi webglLost từng thoát hẳn function -> rAF ở cuối không
        // bao giờ chạy; browser restore context xong thì game chết vĩnh viễn.
        // Đặt rAF ở finally để MỌI đường ra đều xếp frame tiếp theo, đúng 1 lần.
        window.requestAnimationFrame(loop);
    }
}

boot();
