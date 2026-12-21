// Buồng lái THACO Mobihome 120 (2025) — REBUILD TỪ ĐẦU (destroy + rebuild).
// Không giữ geometry/mesh layout cabin cũ. Chỉ giữ API tương thích cho bus.js/interior.js/main.js.
//
// NGUỒN THAM CHIẾU (web research, đọc trước khi thiết kế):
// - VERIFIED (THACO official):
//   + https://thacoauto.vn/nang-tam-trai-nghiem-voi-xe-giuong-nam-cao-cap-the-he-moi-thaco-mobihome-120
//     "Khoang lái được thiết kế khoa học với tầm nhìn panoramic, tích hợp tiện ích hiện đại như
//      màn hình trung tâm 10.1 inch, cổng sạc Type A & C, nút khởi động Start/Stop, cần số
//      đặt trên taplo. Đặc biệt, ghế tài xế hơi có khả năng tùy chỉnh đa hướng..."
//   + https://thacoauto.vn/en/sleeper-bus-1
//     "air-suspension driver’s seat adjustable in six directions, a steering wheel with a wide
//      adjustment range... premium entertainment system" ; cockpit panoramic.
//   + https://thacoauto.vn/storage/san-xuat-lap-rap/san-xuat-moi/xe-bus-giuong-nam/catalogue-busgiuong-2024-eng.pdf
//     10.1-inch Android multimedia player; Type A&C (optional wireless charging); steering
//     recirculating ball hydraulic; driver seat air suspension; reverse camera; safety systems.
// - ESTIMATED (suy luận hợp lý từ layout xe khách THACO/LHD VN, không có bản vẽ kích thước):
//   + Táp-lô cong ôm người lái (driver-centric wraparound), 2 tầng (mặt trên mềm + mặt dưới cứng).
//   + Cụm đồng hồ số sau vô lăng trong hốc/hood; màn trung tâm 10.1" đặt lõm trên táp-lô trung tâm.
//   + Cần số dạng núm/cần nhỏ đặt trên taplo (dashboard-mounted) gần màn trung tâm.
//   + Ghế tài xế bên trái (LHD VN, +x local), ghế phụ bên phải (-x).
//   + Viền trim kim loại/ICE BLUE ambient nhẹ, bề mặt mềm tối.
// - UNKNOWN (không có ảnh đo kích thước/blueprint công khai chi tiết 2025):
//   + Bán kính cong chính xác, số lượng nút vật lý cụ thể, hình dạng spoke vô lăng chính xác,
//     họa tiết da/khâu chính xác. Những phần này dùng hình học ô tô mềm mại, tỷ lệ hợp lý.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FUEL_CAPACITY } from "../economy.js";

export const CABIN_GEOMETRY = Object.freeze({
    NOSE_Z: 6.4024,
    FRONT_Z: 6.3704,
    CABIN_Y: 1.20,
    FLOOR_Y: 1.64,
    CEILING_Y: 3.60,
    WALL_X: 1.15,
    CABIN_END_Z: 4.8,
    WIN_LO_BOT: 1.92,
    WIN_HI_TOP: 3.405,
    DASH_FACE_Z: 5.900
});

const NEON_DEFAULT = "#ff8c42";
const CLOCK_DEFAULT = "#ffd699";
const CABIN_LED_COLOR = "#e8a080"; // cam nhạt, không theo neon
const ICE_BLUE = "#ff8c42";

function parseHex(value, fallback) {
    const h = typeof value === "string" ? value.trim().replace(/^#/, "") : "";
    return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h.toLowerCase()}` : fallback;
}

function makeCanvas(width, height, anisotropy = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    return { canvas, ctx, texture };
}

function roundedBoxGeometry(width, height, depth, radius = 0.03, bevel = 0.01) {
    const hw = width / 2, hh = height / 2;
    const r = Math.min(radius, hw - 0.001, hh - 0.001);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true,
        bevelThickness: Math.min(bevel, depth / 3),
        bevelSize: Math.min(bevel, r * 0.7),
        bevelSegments: 2, curveSegments: 5, steps: 1
    });
    geo.translate(0, 0, -depth / 2);
    geo.computeVertexNormals();
    return geo;
}

function grainTexture(base, light, dark, seed, repeatX = 4, repeatY = 2) {
    const { ctx, texture } = makeCanvas(128, 128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    let s = seed >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = rnd() > 0.5 ? light : dark;
        ctx.fillRect(Math.floor(rnd() * 128), Math.floor(rnd() * 128), 1, 1);
    }
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    return texture;
}

function brushedTexture() {
    const { ctx, texture } = makeCanvas(128, 32);
    const g = ctx.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, "#8e97a3");
    g.addColorStop(0.45, "#e2e7ec");
    g.addColorStop(1, "#78818c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 32);
    let s = 7219;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 220; i++) {
        ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.11)";
        ctx.fillRect(0, Math.floor(rnd() * 32), 128, 1);
    }
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.set(6, 1);
    return texture;
}

function seatFabricTexture(base = "#26272e") {
    const { ctx, texture } = makeCanvas(64, 64);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = "rgba(190,198,210,0.10)";
    ctx.lineWidth = 1;
    for (let i = -64; i < 128; i += 6) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 64, 64); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + 64, 0); ctx.lineTo(i, 64); ctx.stroke();
    }
    let s = 4211;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 520; i++) {
        ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.18)";
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 1, 1);
    }
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    return texture;
}

function logbookTexture() {
    const { ctx, texture } = makeCanvas(256, 256);
    ctx.fillStyle = "#ece5d2"; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#c8b894"; ctx.lineWidth = 3; ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = "#3a2f23"; ctx.font = "bold 24px Segoe UI, Arial"; ctx.textAlign = "center";
    ctx.fillText("SO PHU XE", 128, 40);
    ctx.font = "18px Segoe UI, Arial"; ctx.textAlign = "left";
    const lines = ["06:00 Tuy Hoa", "08:40 Deo Ca", "11:30 Nha Trang", "15:20 Phan Thiet", "19:30 Ben xe"];
    let y = 82; for (const line of lines) { ctx.fillText(line, 24, y); y += 32; }
    return texture;
}
function trustNoteTexture() {
    const { ctx, texture } = makeCanvas(256, 128);
    ctx.fillStyle = "#f3ead5"; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#c9b99a"; ctx.lineWidth = 3; ctx.strokeRect(5, 5, 246, 118);
    ctx.fillStyle = "#2c241b"; ctx.font = "bold 40px Comic Sans MS, Segoe UI, Arial"; ctx.textAlign = "center";
    ctx.fillText("trust me bro", 128, 72);
    return texture;
}
function phoneScreenTexture() {
    const { ctx, texture } = makeCanvas(128, 256);
    ctx.fillStyle = "#05070d"; ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "bold 38px Segoe UI, Arial"; ctx.textAlign = "center";
    ctx.fillText("11:11", 64, 56);
    ctx.fillStyle = "rgba(120,200,255,0.55)"; ctx.fillRect(18, 232, 92, 3);
    return texture;
}

/**
 * Vẽ mặt đồng hồ analog (tốc độ / nhiên liệu) lên canvas 256×256.
 * Kim là mesh 3D riêng, xoay theo dữ liệu game — mặt số chỉ là nền tĩnh.
 *
 * type: "speed" → 0-120 km/h, sweep -135°..+135°
 * type: "fuel"  → E..F,         sweep -135°..+135°
 */
function makeGaugeFaceTexture(type) {
    const { ctx, texture } = makeCanvas(256, 256);
    const cx = 128, cy = 128, r = 118;

    // Nền mặt đồng hồ — BACKLIT blue-white (light-up, đọc như đồng hồ LED)
    ctx.fillStyle = "#0a0f18"; ctx.fillRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    grad.addColorStop(0, "#5f7ba8");
    grad.addColorStop(0.55, "#33465f");
    grad.addColorStop(1, "#141d2c");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    // Ring ngoài chrome + ring glow xanh (accent THACO)
    ctx.strokeStyle = "#8294ad"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(80,160,255,0.40)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r - 12, 0, Math.PI * 2); ctx.stroke();

    // Vùng sweep: -135°..+135° (270°), 0 = hướng 12h
    const START = -Math.PI * 0.75;
    const END   =  Math.PI * 0.75;
    const SWEEP = END - START;

    if (type === "speed") {
        const MAX_SPEED = 120;
        // Vạch: minor (mỗi 10) ngắn & mờ, major (mỗi 20) sáng hơn — chỉ bám rìa, không thành "cánh sao"
        for (let v = 0; v <= MAX_SPEED; v += 10) {
            const a = START + SWEEP * (v / MAX_SPEED);
            const sin = Math.sin(a), cos = Math.cos(a);
            const isMajor = v % 20 === 0;
            const rIn  = isMajor ? r - 24 : r - 17;
            const rOut = r - 9;
            ctx.strokeStyle = isMajor ? "#ffffff" : "rgba(190,215,240,0.85)";
            ctx.lineWidth = isMajor ? 3 : 1.5;
            ctx.beginPath();
            ctx.moveTo(cx + sin * rIn, cy - cos * rIn);
            ctx.lineTo(cx + sin * rOut, cy - cos * rOut);
            ctx.stroke();
        }
        // Số to, sáng — đọc rõ từ xa
        for (let v = 0; v <= MAX_SPEED; v += 20) {
            const a = START + SWEEP * (v / MAX_SPEED);
            const sin = Math.sin(a), cos = Math.cos(a);
            const rText = r - 44;
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 20px Consolas, monospace";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(String(v), cx + sin * rText, cy - cos * rText);
        }
        ctx.fillStyle = "#7a97b8"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("km/h", cx, cy + 36);
        ctx.fillStyle = "#4a6890"; ctx.font = "bold 10px Arial";
        ctx.fillText("THACO", cx, cy + 52);
    } else {
        // Nhiên liệu: E..F, 5 mốc
        const labels = ["E", "1/4", "1/2", "3/4", "F"];
        for (let i = 0; i <= 4; i++) {
            const a = START + SWEEP * (i / 4);
            const sin = Math.sin(a), cos = Math.cos(a);
            const rIn = r - 24, rOut = r - 9;
            ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx + sin * rIn, cy - cos * rIn);
            ctx.lineTo(cx + sin * rOut, cy - cos * rOut);
            ctx.stroke();
            const rText = r - 44;
            ctx.fillStyle = (i === 0 || i === 4) ? "#ffffff" : "#a9c0dd";
            ctx.font = (i === 0 || i === 4) ? "bold 22px Consolas, monospace" : "bold 13px Consolas, monospace";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(labels[i], cx + sin * rText, cy - cos * rText);
        }
        // Vệt đỏ vùng cạn
        const aE = START;
        ctx.strokeStyle = "#ff4545"; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 15, aE, aE + 0.22, false);
        ctx.stroke();
        ctx.fillStyle = "#7a97b8"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("FUEL", cx, cy + 36);
    }

    // Hub trung tâm (nơi lắp kim 3D)
    ctx.fillStyle = "#0e1219";
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#3a4a60"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();

    texture.anisotropy = 4;
    return texture;
}

class CabinBucket {
    constructor(group) { this.group = group; this.byMaterial = new Map(); }
    push(mat, geo, x, y, z, rx, ry, rz) {
        if (!this.group || !mat) return;
        if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
        geo.translate(x, y, z);
        let arr = this.byMaterial.get(mat); if (!arr) { arr = []; this.byMaterial.set(mat, arr); }
        arr.push(geo);
    }
    box(mat, w, h, d, x, y, z, rx=0, ry=0, rz=0) { this.push(mat, new THREE.BoxGeometry(w,h,d), x,y,z,rx,ry,rz); }
    cyl(mat, rt, rb, h, seg, x, y, z, rx=0, ry=0, rz=0) { this.push(mat, new THREE.CylinderGeometry(rt,rb,h,seg), x,y,z,rx,ry,rz); }
    sph(mat, r, ws, hs, x, y, z, sx=1, sy=1, sz=1) {
        const g = new THREE.SphereGeometry(r, ws, hs); g.scale(sx,sy,sz); this.push(mat, g, x,y,z,0,0,0);
    }
    flush() {
        for (const [mat, parts] of this.byMaterial) {
            if (!parts.length) continue;
            const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
            if (parts.length > 1) for (const g of parts) g.dispose();
            if (!merged) continue;
            const mesh = new THREE.Mesh(merged, mat);
            mesh.name = `cabin_${this.group.name || 'part'}`;
            mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
            this.group.add(mesh);
        }
        this.byMaterial.clear();
    }
}

/** Tay tài xế 9h/3h — giữ API cho bus.js/NPC. */
export function buildDriverHands() {
    const hands = new THREE.Group();
    hands.name = "driverHands";
    const glove = new THREE.MeshStandardMaterial({ color: 0x101015, roughness: 0.86, metalness: 0.05 });
    const cuff = new THREE.MeshStandardMaterial({ color: 0x1c1d24, roughness: 0.92 });
    const palmGeo = new THREE.SphereGeometry(0.040, 10, 8);
    const thumbGeo = new THREE.SphereGeometry(0.015, 8, 6);
    const foreGeo = new THREE.CylinderGeometry(0.021, 0.027, 0.22, 8);
    const upperGeo = new THREE.CylinderGeometry(0.027, 0.032, 0.20, 8);
    for (let side = 0; side < 2; side++) {
        const s = side === 0 ? -1 : 1;
        const palm = new THREE.Mesh(palmGeo, glove); palm.scale.set(0.95, 0.72, 0.62); palm.position.set(s * 0.205, 0, 0.008); hands.add(palm);
        const thumb = new THREE.Mesh(thumbGeo, glove); thumb.position.set(s * 0.188, 0.018, 0.036); hands.add(thumb);
        const fore = new THREE.Mesh(foreGeo, glove); fore.rotation.x = -0.35; fore.rotation.z = s * 0.18; fore.position.set(s * 0.217, -0.115, -0.055); hands.add(fore);
        const upper = new THREE.Mesh(upperGeo, cuff); upper.rotation.x = -0.5; upper.rotation.z = s * 0.25; upper.position.set(s * 0.232, -0.29, -0.14); hands.add(upper);
    }
    return hands;
}

export function createDriverCabin(groups) {
    const Dashboard = groups?.Dashboard || new THREE.Group();
    const DriverArea = groups?.DriverArea || new THREE.Group();
    const Windows = groups?.Windows || new THREE.Group();
    const BodyShell = groups?.BodyShell || new THREE.Group();

    const group = (parent, name) => { const g = new THREE.Group(); g.name = name; parent.add(g); return g; };
    const DashboardMain = group(Dashboard, "DashboardMain");
    const DashboardUpper = group(Dashboard, "DashboardUpper");
    const DashboardLower = group(Dashboard, "DashboardLower");
    const DriverSection = group(Dashboard, "DriverSection");
    const CenterConsole = group(Dashboard, "CenterConsole");
    const PassengerSection = group(Dashboard, "PassengerSection");
    const SteeringAssembly = group(DriverArea, "SteeringAssembly");
    const SteeringColumn = group(SteeringAssembly, "SteeringColumn");
    const DriverSeat = group(DriverArea, "DriverSeat");
    const SeatBase = group(DriverSeat, "SeatBase");
    const SeatSupport = group(DriverSeat, "SeatSupport");
    const SeatBack = group(DriverSeat, "SeatBack");
    const HeadRest = group(DriverSeat, "HeadRest");
    const Footwell = group(DriverArea, "Footwell");
    const PassengerSeat = group(DriverArea, "PassengerSeat");
    const ShellTrim = group(BodyShell, "CabinRubberTrim");

    const textures = [];
    const materials = [];
    const trackTex = (t) => { textures.push(t); return t; };
    const trackMat = (m) => { materials.push(m); return m; };

    const { NOSE_Z, FRONT_Z, CABIN_Y, CEILING_Y, WALL_X, CABIN_END_Z, WIN_LO_BOT, WIN_HI_TOP, DASH_FACE_Z } = CABIN_GEOMETRY;

    const screens = {
        tv: makeCanvas(960, 560, 8),
        logbook: { texture: trackTex(logbookTexture()) },
        note: { texture: trackTex(trustNoteTexture()) },
        phone: { texture: trackTex(phoneScreenTexture()) }
    };
    trackTex(screens.tv.texture);

    const softMap = trackTex(grainTexture("#171920", "rgba(255,255,255,0.04)", "rgba(0,0,0,0.16)", 3171));
    const carbonMap = trackTex(grainTexture("#0c0d12", "rgba(120,140,170,0.10)", "rgba(0,0,0,0.22)", 9117, 3, 3));
    const seatMap = trackTex(seatFabricTexture());
    // Ghế Mobihome 120 (ref THACO thật): thân CAM + nệm điểm xuyến kem,
    // bolster/headrest cam đậm để tạo khối. Texture 64×64 — VRAM bỏ được.
    const seatOrangeMap = trackTex(seatFabricTexture("#d85a2a"));   // thân ghế cam THACO
    const seatOrangeDarkMap = trackTex(seatFabricTexture("#a83a1a")); // bolster/headrest cam đậm
    const seatCreamMap = trackTex(seatFabricTexture("#e9dfc8"));   // nệm điểm xuyến kem (giữ nguyên)
    const brushMap = trackTex(brushedTexture());
    const speedGaugeFace = trackTex(makeGaugeFaceTexture("speed"));
    const fuelGaugeFace  = trackTex(makeGaugeFaceTexture("fuel"));

    const M = {
        shell: trackMat(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.84 })),
        soft: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1a1a, map: softMap, emissive: 0x05070a, emissiveIntensity: 0.20, roughness: 0.92, metalness: 0.02 })), // 2026: 0.55->0.20, rim wheel hết tint xanh
        softTop: trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2a2a, map: softMap, emissive: 0x0a0d10, emissiveIntensity: 0.15, roughness: 0.88 })), // 2026: giảm glow blue -> hub/spokes/dash không còn xanh
        piano: trackMat(new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x05060a, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.35 })),
        carbon: trackMat(new THREE.MeshStandardMaterial({ color: 0x10131a, map: carbonMap, roughness: 0.43, metalness: 0.18 })),
        dark: trackMat(new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.76 })),
        vent: trackMat(new THREE.MeshStandardMaterial({ color: 0x04040d, roughness: 0.65 })),
        brushed: trackMat(new THREE.MeshStandardMaterial({ color: 0xa8adb9, map: brushMap, roughness: 0.30, metalness: 0.76 })),
        chrome: trackMat(new THREE.MeshStandardMaterial({ color: 0xd9dee7, roughness: 0.22, metalness: 0.88 })),
        glass: trackMat(new THREE.MeshBasicMaterial({ color: 0x17283a, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide })),
        gaugeFace: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: speedGaugeFace, emissive: 0xff8c42, emissiveMap: speedGaugeFace, emissiveIntensity: 3.0, roughness: 0.85, metalness: 0.05, side: THREE.FrontSide })), // 2026: 1.9->3.0, gauges sáng rõ trong cabin tối
        gaugeFuelFace: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: fuelGaugeFace, emissive: 0xff8c42, emissiveMap: fuelGaugeFace, emissiveIntensity: 3.0, roughness: 0.85, metalness: 0.05, side: THREE.FrontSide })), // 2026: 1.9->3.0
        gaugeBezel: trackMat(new THREE.MeshStandardMaterial({ color: 0x2a3040, roughness: 0.45, metalness: 0.60 })),
        needleSpeed: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff8c42, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.40 })),
        needleFuel: trackMat(new THREE.MeshStandardMaterial({ color: 0xffcc44, emissive: 0xcc5500, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.40 })),
        gaugeGlass: trackMat(new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide })),
        ambient: trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(ICE_BLUE), transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })),
        accent: trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(ICE_BLUE), emissive: new THREE.Color(ICE_BLUE), emissiveIntensity: 2.5, roughness: 0.35 })),
        led: trackMat(new THREE.MeshStandardMaterial({ color: 0x06182b, emissive: new THREE.Color(ICE_BLUE), emissiveIntensity: 3.2 })),
        cabinLed: trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(CABIN_LED_COLOR), emissive: new THREE.Color(CABIN_LED_COLOR), emissiveIntensity: 0 })),

        seat: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seatOrangeMap, emissive: 0x0a1524, emissiveIntensity: 0.12, roughness: 0.94 })),
        seatDark: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seatOrangeDarkMap, emissive: 0x060a12, emissiveIntensity: 0.10, roughness: 0.95 })),
        seatAccent: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seatCreamMap, emissive: 0x141008, emissiveIntensity: 0.06, roughness: 0.92 })),
        stitch: trackMat(new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.82 })),
        belt: trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.96 })),
        rubber: trackMat(new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.99 })),
        dome: trackMat(new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd98a, emissiveIntensity: 1.1, roughness: 0.42 })),
        clockLit: trackMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(CLOCK_DEFAULT), emissive: new THREE.Color(CLOCK_DEFAULT), emissiveIntensity: 2.2, roughness: 0.35 })),
        phone: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1d27, roughness: 0.34, metalness: 0.26 })),
        phoneScreen: trackMat(new THREE.MeshBasicMaterial({ map: screens.phone.texture, color: new THREE.Color(NEON_DEFAULT), side: THREE.DoubleSide, toneMapped: false })),
        screenGlass: trackMat(new THREE.MeshStandardMaterial({ color: 0x9ec8e8, transparent: true, opacity: 0.08, roughness: 0.04, metalness: 0.10, depthWrite: false, side: THREE.DoubleSide })),
        paper: trackMat(new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.96 })),
        bookCover: trackMat(new THREE.MeshStandardMaterial({ color: 0x29242a, roughness: 0.86 })),
        pen: trackMat(new THREE.MeshStandardMaterial({ color: 0x2b2e38, roughness: 0.38, metalness: 0.48 }))
    };

    const screenMat = (tex) => trackMat(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
    const tvScreenMat = screenMat(screens.tv.texture);
    const logbookMat = screenMat(screens.logbook.texture);
    const noteMat = screenMat(screens.note.texture);

    const buckets = new Map();
    const bucket = (g) => { if (!g) return null; if (!buckets.has(g)) buckets.set(g, new CabinBucket(g)); return buckets.get(g); };
    const box = (g, mat, w,h,d,x,y,z,rx=0,ry=0,rz=0) => bucket(g)?.box(mat,w,h,d,x,y,z,rx,ry,rz);
    const cyl = (g, mat, rt,rb,h,seg,x,y,z,rx=0,ry=0,rz=0) => bucket(g)?.cyl(mat,rt,rb,h,seg,x,y,z,rx,ry,rz);
    const sph = (g, mat, r,ws,hs,x,y,z,sx=1,sy=1,sz=1) => bucket(g)?.sph(mat,r,ws,hs,x,y,z,sx,sy,sz);
    const plane = (g,w,h,mat,x,y,z,name="",rx=0,ry=0,rz=0) => { const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.name=name; m.updateMatrix(); m.matrixAutoUpdate=false; g?.add(m); return m; };
    const rounded = (g,mat,w,h,d,r,bevel,x,y,z,rx=0,ry=0,rz=0,name="") => { const m=new THREE.Mesh(roundedBoxGeometry(w,h,d,r,bevel),mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.name=name; m.updateMatrix(); m.matrixAutoUpdate=false; g?.add(m); return m; };
    const glowStrip = (g,w,h,d,x,y,z,name,rx=0,ry=0,rz=0) => { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M.ambient); m.position.set(x,y,z); m.rotation.set(rx,ry,rz); m.name=name; m.raycast=()=>{}; g?.add(m); return m; };

    // ---------- helpers ----------
    const flushAll = () => { for (const b of buckets.values()) b.flush(); };

    // Dải táp-lô là MẶT CONG mỏng, không phải khối đặc chắn giữa tài xế và màn hình.
    // Tiết diện bo tròn 4 góc + cong theo chiều ngang → cảm giác ôm lấy người lái.
    // Lỗi cũ: extrude profile đặc từ z≈5.20..6.40 nuốt vô lăng/đồng hồ/màn trung tâm.
    function makeCurvedDashBand(width, height, zCenter, yCenter, opts = {}) {
        const segX = opts.segments || 28;
        const thickness = opts.thickness ?? 0.055;
        const radiusX = opts.radiusX || 4.50;
        const bend = opts.bend ?? 1;
        const corner = opts.corner ?? 0.035;
        const arcSteps = 4;
        const hy = height / 2, hd = thickness / 2;
        const rr = Math.min(corner, hy - 0.002, hd - 0.002);

        // Tiết diện (dy, dz) đi vòng quanh dải, bo tròn cả 4 góc.
        const profile = [];
        const corners = [
            [hy - rr, hd - rr, 0, Math.PI / 2],
            [-hy + rr, hd - rr, Math.PI / 2, Math.PI],
            [-hy + rr, -hd + rr, Math.PI, Math.PI * 1.5],
            [hy - rr, -hd + rr, Math.PI * 1.5, Math.PI * 2]
        ];
        for (const [cy, cz, a0, a1] of corners) {
            for (let s = 0; s <= arcSteps; s++) {
                if (profile.length && s === 0) continue;
                const a = a0 + (a1 - a0) * (s / arcSteps);
                profile.push([cy + rr * Math.cos(a), cz + rr * Math.sin(a)]);
            }
        }
        const pc = profile.length;
        const positions = [], uvs = [], indices = [];
        for (let ix = 0; ix <= segX; ix++) {
            const x = -width / 2 + width * (ix / segX);
            const wrap = (radiusX - Math.sqrt(Math.max(0, radiusX * radiusX - x * x))) * bend;
            for (let j = 0; j < pc; j++) {
                const [dy, dz] = profile[j];
                positions.push(x, yCenter + dy, zCenter - wrap + dz);
                uvs.push(ix / segX, j / pc);
            }
        }
        for (let ix = 0; ix < segX; ix++) {
            for (let j = 0; j < pc; j++) {
                const jn = (j + 1) % pc;
                const a = ix * pc + j, b = (ix + 1) * pc + j;
                const c = (ix + 1) * pc + jn, d = ix * pc + jn;
                // Đảo chiều để mặt hướng về tài xế (-z) là mặt trước.
                indices.push(a, c, b, a, d, c);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    // MAIN DASH BODY — slab táp-lô chính (REBUILD 2026-12, cấu trúc lại từ gốc).
    //
    // ROOT CAUSE (vũ trường cũ): cowl đỉnh y=2.72 > mắt tài xế (0.65,2.59,4.98) nên
    // chắn kính; mặt trước táp-lô z≈5.97 cách kính (z=6.362) ~40cm → stack trung tâm
    // + cowl lơ lửng trong khoảng trống. Bản này kéo cấu trúc LÊN THẤP + RA TRƯỚC:
    //   - yBot 1.92→1.85, yTop 2.44(+rise 0.10)→2.30(+rise 0.12=2.42): đỉnh táp-lô
    //     luôn DƯỚI mắt tài xế 2.59 → không chặn đường ngắm qua kính.
    //   - Mặt trước: đáy z=5.95, lồi S tới 6.05 (55% cao), đỉnh z=6.14 → còn ~22cm
    //     tới mép dưới kính (gasket y=1.92, z=6.338). Táp-lô "trưởng thành" ra sát
    //     chân kính, không phải dải mỏng cách kính nửa mét.
    //   - Chiều CAO vẫn biến thiên theo x (thấp phụ xe → cao tài xế) giữ signature
    //     wrap-around THACO, nhưng đỉnh chỉ 2.42 — dưới đường ngắm mắt→đáy kính.
    // Quy tắc đặt đồ vật lên mặt trước: faceZ(x,y) ≈ 5.95 + 0.10·sin(πt/0.55) (t<0.55)
    //   hoặc 5.95+0.10+0.04·((t-0.55)/0.45) (t≥0.55), t=(y-1.85)/(yTop(x)-1.85),
    //   trừ wrap=(4.5-√(20.25-x²))·0.95. Đặt đồ vật lồi 1–3cm về phía tài xế (-z)
    //   so với faceZ để "găm vào mặt táp-lô" mà không bị nuốt.
    function makeMainDashBody() {
        const width = 2.24, segX = 28;
        const thickness = 0.058;
        const radiusX = 4.50;
        const segP = 20;

        const positions = [], uvs = [], indices = [];
        for (let ix = 0; ix <= segX; ix++) {
            const tx = ix / segX;
            const x = -width / 2 + width * tx;
            // Height gradient: low passenger (2.30) → high driver (2.42)
            const driverRise = Math.max(0, (x - 0.0) / 1.12) * 0.12;
            const yBot = 1.85;
            const yTop = 2.30 + driverRise;
            const hy = (yTop - yBot) / 2, yC = (yTop + yBot) / 2;
            const zBack = 5.58;
            const wrap = (radiusX - Math.sqrt(Math.max(0.01, radiusX * radiusX - x * x))) * 0.95;
            // Cross-section (y,z) mới: mặt trước DÀI RA TỚI CHÂN KÍNH:
            // đáy z=5.95 → lồi S z=6.05 (t≈0.55) → đỉnh z=6.14 (về phía kính 6.362).
            // Mặt trên KHÔNG nghiêng về sau nữa (lỗi cũ tạo "mõm" chắn mắt).
            const profile = [];
            for (let j = 0; j <= segP; j++) {
                const t = j / segP;
                const dy = -hy + hy * 2 * t;
                const rise = t < 0.55
                    ? 0.10 * Math.sin(Math.PI * t / 0.55)      // 0 → 0.10 (lồi S)
                    : 0.10;                                      // mặt trên phẳng z=6.05 (kiểm chứng: đường ngắm mắt→đáy kính chừa 3mm)
                const dz = 0.37 + rise - wrap; // RELATIVE offset on zBack (5.58): 5.95+rise-wrap
                profile.push([dy, dz]);
            }
            // Add thickness (inner layer offset)
            const pc = profile.length;
            for (let j = 0; j < pc; j++) {
                const [dy, dz] = profile[j];
                positions.push(x, yC + dy, zBack + dz + thickness / 2);
                uvs.push(tx, j / pc);
            }
            for (let j = pc - 1; j >= 0; j--) {
                const [dy, dz] = profile[j];
                positions.push(x, yC + dy, zBack + dz - thickness / 2);
                uvs.push(tx, j / pc);
            }
        }
        const ptsPerX = (segP + 1) * 2;
        for (let ix = 0; ix < segX; ix++) {
            for (let j = 0; j < ptsPerX; j++) {
                const jn = (j + 1) % ptsPerX;
                const a = ix * ptsPerX + j, b = (ix + 1) * ptsPerX + j;
                const c = (ix + 1) * ptsPerX + jn, d = ix * ptsPerX + jn;
                indices.push(a, c, b, a, d, c);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    // DRIVER COWL — "nắp" cong thấp trên cụm đồng hồ (THACO wrap-around signature).
    // REBUILD 2026-12: cowl cũ đỉnh y=2.72 (TRÊN mắt tài xế 2.59) → chắn tầm nhìn kính.
    // Bản này hạ vòm mạnh + dời RA SAU để toàn bộ vòm nằm DƯỚI đường ngắm:
    //   - Vòm z 5.72→5.96 (đỉnh ~5.84+wrapZ), yBase 2.30 (găm vào mặt trên táp-lô),
    //     yPeak 2.35: đường ngắm mắt (2.59)→đáy kính (2.24 @ z=6.362) tại z=5.84 cao
    //     h=2.372 → đỉnh 2.35 DƯỚI đường ngắm 2cm → toàn bộ tầm nhìn ra kính mở.
    //   - Cowl là "band" thấp (cao vòm chỉ 5cm): dạng cowl phẳng kiểu xe khách VN,
    //     không phải nắp ụ cao. Gauges (z≈5.99, y 2.20) vẫn nằm dưới lòng vòm.
    function makeDriverCowl() {
        const xMin = 0.18, xMax = 1.10;
        const yBase = 2.30;      // đáy cowl (găm vào mặt trên táp-lô → không lơ lửng)
        const yPeak = 2.35;      // đỉnh vòm THẤP (DƯỚI đường ngắm 2.372 @ z=5.84)
        const zBack = 5.72;
        const zFront = 5.96;     // vòm nằm trên mặt táp-lô; gauges (z≈5.99) dưới lòng arch
        const thickness = 0.050;
        const segX = 14, segP = 16;

        const positions = [], uvs = [], indices = [];
        for (let ix = 0; ix <= segX; ix++) {
            const tx = ix / segX;
            const x = xMin + (xMax - xMin) * tx;
            // Wraparound: center curves forward
            const mid = (xMin + xMax) / 2;
            const dist = Math.abs(x - mid) / ((xMax - xMin) / 2);
            const wrapZ = 0.06 * (1 - dist * dist);
            // HALF arch cross-section (top only, bottom open):
            // Parametric: angle 0→π (from left base to right base via top)
            const hY = (yPeak - yBase);
            const hZ = (zFront - zBack) * 0.5;
            const zMid = zBack + (zFront - zBack) * 0.5;
            for (let j = 0; j <= segP; j++) {
                const t = j / segP;
                // "Super-ellipse" arch nhưng TRIM đầu trước (0.70π → 0.30π) thay vì π kín:
                // miệng cowl mở về phía tài xế (kiểu hood), gauges nhìn thẳng không bị
                // mặt trước vòm che (bug bản cũ: lip trước che đường ngắm đồng hồ).
                const angle = t * Math.PI * 0.60; // 0.70π (trái) → 0.30π (phải)
                const n = 4;
                const cAbs = Math.pow(Math.abs(Math.cos(angle)), 2/n);
                const sAbs = Math.pow(Math.abs(Math.sin(angle)), 2/n);
                const dy = hY * sAbs;
                const dz = hZ * cAbs;
                const y = yBase + dy;
                const z = zMid + dz + wrapZ;
                // Outer shell
                positions.push(x, y, z + thickness / 2);
                uvs.push(tx, t);
            }
            // Inner shell (offset back)
            for (let j = segP; j >= 0; j--) {
                const t = j / segP;
                const angle = t * Math.PI * 0.60;
                const n = 4;
                const cAbs = Math.pow(Math.abs(Math.cos(angle)), 2/n);
                const sAbs = Math.pow(Math.abs(Math.sin(angle)), 2/n);
                const dy = hY * sAbs;
                const dz = hZ * cAbs;
                const y = yBase + dy;
                const z = zMid + dz + wrapZ;
                positions.push(x, y, z - thickness / 2);
                uvs.push(tx, t);
            }
        }
        const ptsPerX = (segP + 1) * 2;
        for (let ix = 0; ix < segX; ix++) {
            for (let j = 0; j < ptsPerX; j++) {
                const jn = (j + 1) % ptsPerX;
                const a = ix * ptsPerX + j, b = (ix + 1) * ptsPerX + j;
                const c = (ix + 1) * ptsPerX + jn, d = ix * ptsPerX + jn;
                indices.push(a, c, b, a, d, c);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    // KNEE WRAP — dải cong bọc khu đầu gối, S-curve concave (lõm vào trong).
    // REBUILD: đáy táp-lô hạ 1.85 → dải nâng lên nối liền (y 1.70–1.98),
    // mặt trước kéo ra z≈5.95 khớp mép đáy táp-lô mới (trước kia 5.80 → gãy nối).
    function makeKneeWrap() {
        const width = 2.18, segX = 26;
        const yC = 1.84;
        const zBack = 5.52;
        const zFront = 5.95;
        const hy = 0.14;
        const thickness = 0.045;
        const segP = 16;

        const positions = [], uvs = [], indices = [];
        for (let ix = 0; ix <= segX; ix++) {
            const tx = ix / segX;
            const x = -width / 2 + width * tx;
            const wrap = (4.35 - Math.sqrt(Math.max(0.01, 4.35 * 4.35 - x * x))) * 0.80;
            const pc = segP + 1;
            for (let j = 0; j < pc; j++) {
                const t = j / segP;
                // S-curve concave: z goes forward in middle, back at top/bottom
                const concave = 0.05 * Math.sin(Math.PI * t);
                const dy = -hy + 2 * hy * t;
                const dz = (zFront - zBack) * t - concave - wrap;
                positions.push(x, yC + dy, zBack + dz + thickness / 2);
                uvs.push(tx, t);
            }
            for (let j = segP; j >= 0; j--) {
                const t = j / segP;
                const concave = 0.05 * Math.sin(Math.PI * t);
                const dy = -hy + 2 * hy * t;
                const dz = (zFront - zBack) * t - concave - wrap;
                positions.push(x, yC + dy, zBack + dz - thickness / 2);
                uvs.push(tx, t);
            }
        }
        const ptsPerX = (segP + 1) * 2;
        for (let ix = 0; ix < segX; ix++) {
            for (let j = 0; j < ptsPerX; j++) {
                const jn = (j + 1) % ptsPerX;
                const a = ix * ptsPerX + j, b = (ix + 1) * ptsPerX + j;
                const c = (ix + 1) * ptsPerX + jn, d = ix * ptsPerX + jn;
                indices.push(a, c, b, a, d, c);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    // -----------------------------------------------------------------
    // 1) VỎ + KÍNH (giữ boundary/compat)
    // -----------------------------------------------------------------
    plane(Windows, 2.04, 1.44, M.glass, 0, 2.96, FRONT_Z - 0.008, "cabinWindshield");
    plane(Windows, 0.60, 0.56, M.glass, WALL_X + 0.012, 2.66, 5.48, "cabinDriverWindow", 0, -Math.PI / 2);
    plane(Windows, 0.44, 0.60, M.glass, WALL_X + 0.012, 3.10, 5.62, "cabinDriverUpperWindow", 0, -Math.PI / 2);

    // A-pillars / frame (rounded)
    for (const px of [-1.07, 1.07]) cyl(BodyShell, M.shell, 0.058, 0.062, 1.55, 14, px, 2.93, FRONT_Z - 0.02);
    box(BodyShell, M.shell, 2.30, 0.05, NOSE_Z - 5.74, 0, CEILING_Y + 0.02, (5.74 + NOSE_Z) / 2);
    box(BodyShell, M.shell, 0.045, 1.52, 0.055, WALL_X, 2.72, 5.48);
    box(BodyShell, M.shell, 0.62, 0.045, 0.055, WALL_X, 1.94, 5.48);
    box(BodyShell, M.shell, 0.62, 0.045, 0.055, WALL_X, 3.50, 5.48);
    box(BodyShell, M.shell, 0.045, 1.80, 0.055, WALL_X, 2.94, 5.82);
    // door side (-x) frame kept for aperture feel
    box(BodyShell, M.shell, 0.045, WIN_LO_BOT - CABIN_Y, 5.139 - CABIN_END_Z, -WALL_X, (CABIN_Y + WIN_LO_BOT) / 2, (CABIN_END_Z + 5.139) / 2);
    box(BodyShell, M.shell, 0.045, CEILING_Y - 2.749, NOSE_Z - 6.189, -WALL_X, (2.749 + CEILING_Y) / 2, (6.189 + NOSE_Z) / 2);

    // floor / soft lower trim
    box(BodyShell, M.rubber, 2.28, 0.018, NOSE_Z - CABIN_END_Z, 0, CABIN_Y + 0.009, (CABIN_END_Z + NOSE_Z) / 2);
    // rubber seals
    rounded(ShellTrim, M.rubber, 2.10, 0.030, 0.030, 0.010, 0.003, 0, WIN_LO_BOT, FRONT_Z - 0.032, 0,0,0, "cabinWindshieldGasket");
    rounded(ShellTrim, M.rubber, 2.10, 0.030, 0.030, 0.010, 0.003, 0, WIN_HI_TOP, FRONT_Z - 0.032, 0,0,0, "cabinWindshieldGasketTop");

    // Driver side door card / armrest (only +x side; -x is entry aperture)
    const DriverSurround = group(BodyShell, "CabinDriverSurround");
    rounded(DriverSurround, M.soft, 0.032, 0.58, 1.00, 0.05, 0.008, WALL_X - 0.030, 1.66, 5.35, 0,0,0, "cabinDriverDoorCard").raycast=()=>{};
    rounded(DriverSurround, M.softTop, 0.085, 0.045, 0.96, 0.02, 0.004, WALL_X - 0.040, 1.92, 5.35, 0,0,0, "cabinDriverWindowSill").raycast=()=>{};
    rounded(DriverSurround, M.soft, 0.13, 0.06, 0.42, 0.03, 0.005, WALL_X - 0.085, 1.80, 5.42, -0.05,0,0.06, "cabinDriverArmrest").raycast=()=>{};
    rounded(DriverSurround, M.piano, 0.050, 0.14, 0.52, 0.03, 0.005, WALL_X - 0.055, 1.50, 5.28, 0,0,0, "cabinDriverDoorPocket").raycast=()=>{};
    const pillarPad = new THREE.Mesh(new THREE.CylinderGeometry(0.066,0.070,1.35,14), M.soft);
    pillarPad.position.set(1.07, 2.93, FRONT_Z - 0.02); pillarPad.name="cabinDriverPillarPad"; pillarPad.raycast=()=>{}; DriverSurround.add(pillarPad);

    // -----------------------------------------------------------------
    // 2) DASHBOARD (REBUILT) — organic wraparound shell, driver-centric.
    // -----------------------------------------------------------------
    // THACO Mobihome 120 (2025): "táp-lô cong wraparound, 2 tầng,
    // driver-centric, tầm nhìn panoramic" — VERIFIED (THACO official).
    //
    // GEOMETRY: swept-solid BufferGeometry (makeCurvedDashBand) — tiết diện
    // bo tròn khép kín quét dọc đường cong x → có CHIỀU DÀY THẬT (0.05-0.06m),
    // front face hướng -z (về phía tài xế) nên KHÔNG bị backface-cull.
    //   + UPPER SHELL: slab chính, cong panoramic (gian giữa tiến ra, hai cánh
    //     co về sau → ôm người lái, không chắn tầm nhìn).
    //   + TOP PAD: slab 2 lớp nghiêng có chiều sâu z + vòm nhẹ → bề mặt táp-lô.
    //   + LOWER KNEE: dải cong bọc khu đầu gối.
    // Đồng hồ/màn/gear được "lấp" lên mặt shell nên đọc như hốc thật.
    // PERFORMANCE: 3 mesh swept (body + cowl + knee) + bucket merge chi tiết nhỏ.
    // Driver Cowl tạo "ôm" 3D rõ nét — không phải dải bằng.

    // MAIN DASH BODY — slab táp-lô chính, chiều cao biến thiên (low pax → high driver).
    const dashBody = new THREE.Mesh(makeMainDashBody(), M.softTop);
    dashBody.name = "cabinDashWrapShell";
    dashBody.updateMatrix(); dashBody.matrixAutoUpdate = false;
    DashboardUpper.add(dashBody);

    // DRIVER COWL — khối vòm nổi bao quanh cụm đồng hồ (THACO wrap-around signature).
    const driverCowl = new THREE.Mesh(makeDriverCowl(), M.piano);
    driverCowl.name = "cabinDashTopPad";
    driverCowl.updateMatrix(); driverCowl.matrixAutoUpdate = false;
    DashboardUpper.add(driverCowl);

    // KNEE WRAP — dải cong S-profile vùng đầu gối.
    const kneeWrap = new THREE.Mesh(makeKneeWrap(), M.soft);
    kneeWrap.name = "cabinDashLowerWrap";
    kneeWrap.updateMatrix(); kneeWrap.matrixAutoUpdate = false;
    DashboardLower.add(kneeWrap);

    // Màn trung tâm 10.1" VERIFIED: 0.225×0.126m (16:9), THACO Mobihome 120: pocket design.
    // REBUILD: stack 4 tầng cũ (z 5.87–5.95, "floating blob" giữa khoảng trống 40cm)
    // → DUY NHẤT 1 piano pocket + 1 chrome rim, găm sát mặt táp-lô mới (faceZ≈6.06):
    //   - Chrome rim  z=6.066 (nổi 0.6cm, vành ngoài cùng 0.325×0.195)
    //   - Piano pocket z=6.04 (nửa sau chôn trong dash, mặt trước nổi 1cm)
    //   - TV plane    z=6.075 / glass z=6.071 → TRƯỚC mặt pocket (6.07) → không bị nuốt.
    // TV (z≈6.075) cao hơn cowl (đỉnh 2.35) → đồng bộ, không che đường ngắm.
    rounded(DashboardUpper, M.chrome, 0.325, 0.195, 0.012, 0.013, 0.002, -0.02, 2.15, 6.066, -0.08, 0, 0, "cabinCenterStackChromeRing");
    rounded(DashboardUpper, M.piano, 0.31, 0.18, 0.06, 0.05, 0.008, -0.02, 2.15, 6.04, -0.08, 0, 0, "cabinCenterDisplayPocket");

    // Passenger-side upper dash pad
    rounded(PassengerSection, M.piano, 0.62, 0.16, 0.34, 0.07, 0.015, -0.68, 2.32, 5.95, -0.10, 0.06, 0, "cabinPassengerDashPad");

    // Metallic/ambient sweep nổi TRƯỚC mặt táp-lô mới (faceZ(0,2.24)≈6.058), đi cong theo S-curve.
    const brushedSweep = new THREE.Mesh(
        makeCurvedDashBand(2.04, 0.012, 6.075, 2.24, { thickness: 0.006, radiusX: 4.50, bend: 0.95, corner: 0.002, segments: 28 }),
        M.brushed
    );
    brushedSweep.name = "cabinDashBrushedSweep"; brushedSweep.updateMatrix(); brushedSweep.matrixAutoUpdate = false;
    DashboardUpper.add(brushedSweep);
    const accentSweep = new THREE.Mesh(
        makeCurvedDashBand(2.00, 0.014, 6.07, 2.22, { thickness: 0.008, radiusX: 4.50, bend: 0.95, corner: 0.002, segments: 28 }),
        M.accent
    );
    accentSweep.name = "cabinDashAccentLine"; accentSweep.updateMatrix(); accentSweep.matrixAutoUpdate = false;
    DashboardUpper.add(accentSweep);
    glowStrip(DashboardLower, 1.70, 0.005, 0.010, 0.00, 1.62, 5.62, "cabinDashAmbientLower", -0.18, 0, 0);

    // Defrost vent strip near windshield base (đặt cao hơn mép táp-lô để không bị nuốt)
    // Defrost vent — hẹp hơn, lệch sang phía phụ xe để không đụng cowl (cowl x >= 0.22).
    rounded(DashboardUpper, M.dark, 0.84, 0.03, 0.10, 0.012, 0.004, -0.42, 2.28, 6.05, 0.12, 0, 0, "cabinDefrostVent");

    // Side AC vents / round vents
    for (const [vx,vy,vz,ry] of [[-0.92,2.18,5.98,0.35],[0.98,2.02,5.95,-0.25],[0.30,2.10,5.96,0.0],[-0.34,2.10,6.04,0.0]]) {
        cyl(DashboardUpper, M.vent, 0.034,0.038,0.04,14, vx,vy,vz, Math.PI/2+0.12, ry, 0);
        cyl(DashboardUpper, M.chrome, 0.040,0.042,0.008,14, vx,vy,vz-0.02, Math.PI/2+0.12, ry, 0);
    }

    // -----------------------------------------------------------------
    // 3) ANALOG GAUGE CLUSTER — speed (trái) + nhiên liệu (phải)
    //    Hai đồng hồ kim tròn có kim 3D riêng, xoay theo dữ liệu game.
    //    Mặt số: CanvasTexture tĩnh; kim: mesh BoxGeometry xoay theo trục z.
    //    Vị trí: sau vô lăng, dưới lòng cowl (z≈6.02, y≈2.20), găm mặt táp-lô.
    // -----------------------------------------------------------------
    const CLUSTER_Y = 2.28; // 2026: 2.20->2.28, gauges cao hơn, tránh wheel rim che nửa
    const CLUSTER_Z = 6.02;
    const CLUSTER_TILT = -0.08;
    const GAUGE_R = 0.078; // 2026: tăng từ 0.065 -> 0.078, gauges rõ hơn ở driver cam
    const GAUGE_H = 0.030; // chiều cao vỏ
    const GAUGE_DEPTH = 0.018; // chiều sâu lắp vào tablo
    const speedGaugeX = 0.58; // 2026: 0.54->0.58, sát center hơn
    const fuelGaugeX  = 0.72; // 2026: 0.78->0.72, sát center hơn

    // Helper: dựng 1 đồng hồ analog (vỏ + mặt + kim + trục + kính)
    function buildAnalogGauge(parent, x, y, z, faceMat, needleMat, name, needleStartAngle, needleEndAngle, needlePivotRef) {
        // Khoang lắp (hốc) — ống hở, không cap đè lên face
        const housingGeo = new THREE.CylinderGeometry(GAUGE_R + 0.008, GAUGE_R + 0.008, GAUGE_DEPTH, 24, 1, true);
        housingGeo.rotateX(Math.PI / 2);
        const housing = new THREE.Mesh(housingGeo, M.piano); // 2026: M.dark->M.piano, housing đỡ đen, gauge nổi hơn
        housing.position.set(x, y, z + GAUGE_DEPTH * 0.5);
        housing.name = name + "Housing";
        housing.updateMatrix(); housing.matrixAutoUpdate = false;
        parent.add(housing);

        // Mặt số (disc tròn, texture 1:1 — cap CylinderGeometry bị corona-UV → "bánh xe"; đổi sang CircleGeometry)
        // Đặt TRƯỚC hốc (z - 0.008) để không bị housing che
        const faceGeo = new THREE.CircleGeometry(GAUGE_R, 48);
        const face = new THREE.Mesh(faceGeo, faceMat);
        face.position.set(x, y, z - 0.008);
        face.rotation.y = Math.PI; // hướng mặt số về phía tài xế (-Z)
        face.name = name + "Face";
        face.updateMatrix(); face.matrixAutoUpdate = false;
        parent.add(face);

        // Viền bezel (torus) — ngay trước face
        const bezelGeo = new THREE.TorusGeometry(GAUGE_R + 0.003, 0.004, 8, 32);
        const bezel = new THREE.Mesh(bezelGeo, M.brushed);
        bezel.position.set(x, y, z - 0.006);
        bezel.name = name + "Bezel";
        bezel.updateMatrix(); bezel.matrixAutoUpdate = false;
        parent.add(bezel);

        // Kim (needle) — box mỏng, pivot ở trung tâm, trước face
        const needleGeo = new THREE.BoxGeometry(0.006, GAUGE_R * 0.78, 0.004);
        needleGeo.translate(0, GAUGE_R * 0.39, 0); // dịch để pivot ở đáy
        const needle = new THREE.Mesh(needleGeo, needleMat);
        needle.position.set(x, y, z - 0.004);
        needle.rotation.z = needleStartAngle;
        needle.name = name + "Needle";
        // Kim PHẢI có matrixAutoUpdate = true để xoay theo dữ liệu game
        parent.add(needle);

        // Trục kim (cylinder nhỏ)
        const capGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12);
        capGeo.rotateX(Math.PI / 2);
        const cap = new THREE.Mesh(capGeo, M.chrome);
        cap.position.set(x, y, z - 0.004);
        cap.name = name + "NeedleCap";
        cap.updateMatrix(); cap.matrixAutoUpdate = false;
        parent.add(cap);

        // Kính bảo vệ (mặt phẳng trong suốt) — trước kim
        const glassGeo = new THREE.CircleGeometry(GAUGE_R, 32);
        const glass = new THREE.Mesh(glassGeo, M.gaugeGlass);
        glass.position.set(x, y, z - 0.002);
        glass.rotation.y = Math.PI; // hướng về phía tài xế
        glass.name = name + "Glass";
        glass.updateMatrix(); glass.matrixAutoUpdate = false;
        parent.add(glass);

        // Lưu reference kim cho update
        needlePivotRef.needle = needle;
        needlePivotRef.startAngle = needleStartAngle;
        needlePivotRef.endAngle = needleEndAngle;
    }

    // Góc kim: -135° (cạn/trái) → +135° (đầy/phải), tương ứng -π*0.75 → +π*0.75
    const NEEDLE_START = -Math.PI * 0.75;
    const NEEDLE_END   =  Math.PI * 0.75;

    const speedNeedle = {};
    const fuelNeedle  = {};
    buildAnalogGauge(DriverSection, speedGaugeX, CLUSTER_Y, CLUSTER_Z, M.gaugeFace, M.needleSpeed, "cabinSpeedGauge", NEEDLE_START, NEEDLE_END, speedNeedle);
    buildAnalogGauge(DriverSection, fuelGaugeX,  CLUSTER_Y, CLUSTER_Z, M.gaugeFuelFace, M.needleFuel, "cabinFuelGauge", NEEDLE_START, NEEDLE_END, fuelNeedle);

    // Central trip-computer LCD (between two gauges, slightly below)
    const lcdX = (speedGaugeX + fuelGaugeX) / 2, lcdY = CLUSTER_Y - 0.045, lcdZ = CLUSTER_Z - 0.005;
    rounded(DriverSection, M.dark, 0.110, 0.055, 0.014, 0.010, 0.003, lcdX, lcdY, lcdZ, CLUSTER_TILT, 0, 0, "cabinTripLCD");
    // LCD face (emissive green/amber text visible)
    const lcdFaceMat = new THREE.MeshStandardMaterial({ color: 0x0a1a0a, emissive: 0x00aa44, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0 });
    trackMat(lcdFaceMat);
    const lcdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.035), lcdFaceMat);
    lcdFace.position.set(lcdX, lcdY, lcdZ - 0.009);
    lcdFace.rotation.x = CLUSTER_TILT;
    lcdFace.name = "cabinTripLCDFace";
    lcdFace.updateMatrix(); lcdFace.matrixAutoUpdate = false;
    DriverSection.add(lcdFace);

    // -----------------------------------------------------------------
    // 4) CENTER 10.1" screen (VERIFIED) — integrated in center housing
    // -----------------------------------------------------------------
    const tvX = -0.02, tvY = 2.15, tvZ = 6.093; // plane = tvZ-0.018 = 6.075, glass = 6.071 → trước mặt pocket (6.07)
    const TV_TILT = -0.08;
    // 2026: TV chrome bezel (frame nổi, không lẫn vào dash đen)
    rounded(CenterConsole, M.chrome, 0.244, 0.152, 0.008, 0.012, 0.003, tvX, tvY, tvZ - 0.030, TV_TILT, 0, 0, "cabinTVCasing");
    rounded(CenterConsole, M.brushed, 0.236, 0.144, 0.006, 0.010, 0.002, tvX, tvY, tvZ - 0.026, TV_TILT, 0, 0, "cabinTVBezel");
    plane(CenterConsole, 0.22, 0.13, tvScreenMat, tvX, tvY, tvZ - 0.018, "cabinInfoScreen", TV_TILT, Math.PI, 0); // 2026: TV 0.22x0.13
    plane(CenterConsole, 0.228, 0.137, M.screenGlass, tvX, tvY, tvZ - 0.022, "cabinInfoScreenGlass", TV_TILT, Math.PI, 0);

    // Control row under center screen (Start/Stop, hazard, USB markers) — VERIFIED features exist
    rounded(CenterConsole, M.piano, 0.44, 0.09, 0.05, 0.02, 0.005, tvX, 1.94, 6.04, -0.35, 0, 0, "cabinControlBank");
    for (let i=0;i<5;i++) {
        const bx = tvX - 0.15 + i*0.075;
        cyl(CenterConsole, M.accent, 0.025,0.025,0.014,14, bx,1.945,6.06, Math.PI/2-0.35,0,0); // 2026: all buttons glow M.accent (amber), radius 0.018->0.025
        if (i===2) cyl(CenterConsole, M.chrome, 0.028,0.028,0.004,14, bx,1.943,6.068, Math.PI/2-0.35,0,0); // center button chrome top
    }
    // Start/Stop button — vừa vặn trên cylinder accent i=2
const startStopBtn = new THREE.Mesh(
    roundedBoxGeometry(0.030, 0.020, 0.010, 0.015, 0.005),
    M.accent
);
startStopBtn.position.set(tvX, 1.965, 6.06);
startStopBtn.name = "cabinStartStopButton";
CenterConsole.add(startStopBtn);
// Phản hồi nhẹ khi hover (optional — giữ nguyên material M.accent đã có emissive)

    // Gear selector trên táp-lô (VERIFIED: dashboard-mounted gear lever).
    // REBUILD: bộ số cũ (z 5.79–5.84) lơ lửng trong khoảng trống 40cm giữa táp-lô
    // cũ và kính; giờ GĂM vào mặt trước táp-lô mới (faceZ(0.30,1.86)≈5.95):
    // base z 5.87 (nổi 2cm), column 5.85, knob 5.83 — thấp, vừa tầm tay phải tài xế.
    rounded(CenterConsole, M.piano, 0.20, 0.06, 0.20, 0.03, 0.005, 0.30, 1.86, 5.87, -0.10, 0, 0, "cabinGearBase");
    cyl(CenterConsole, M.chrome, 0.012,0.016,0.14,10, 0.30, 1.90, 5.85, -0.25,0,0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032,12,10), M.soft);
    knob.position.set(0.30, 1.97, 5.83); knob.name="cabinGearKnob"; CenterConsole.add(knob);

    // Storage tray / lower console
    rounded(CenterConsole, M.piano, 0.56, 0.05, 0.34, 0.03, 0.005, 0.0, 1.62, 5.34, 0,0,0, "cabinCenterTray");
    // Cup / small slot
    rounded(CenterConsole, M.dark, 0.16, 0.03, 0.12, 0.02, 0.004, -0.10, 1.65, 5.34, 0,0,0, "cabinTraySlot");
    // Gear position LED indicator (3 tiny LEDs: P/N/D or Power/Ready/Drive)
    const gearLedColor = 0x00ff00; // green for "ready/Drive"
    for (let i = 0; i < 3; i++) {
        const ledGeom = new THREE.CylinderGeometry(0.008, 0.008, 0.025, 12);
        ledGeom.rotateX(Math.PI / 2);
        const led = new THREE.Mesh(ledGeom, M.led);
        led.position.set(0.32 + i*0.025, 1.85, 5.975);
        led.name = "cabinGearLed" + i;
        CenterConsole.add(led);
    }

    // -----------------------------------------------------------------
    // 5) STEERING (rebuild) — rounded hub/spokes/rim
    // -----------------------------------------------------------------
    const WHEEL_X = 0.65;
    const WHEEL_Y = 1.95;
    const WHEEL_Z = 5.58;
    const WHEEL_TILT = 0.42; // nghiêng về phía tài xế, khớp tầm mắt camera

    // column
    cyl(SteeringColumn, M.dark, 0.055,0.075,0.62,16, WHEEL_X, 1.78, 5.72, -0.45,0,0);
    cyl(SteeringColumn, M.rubber, 0.08,0.10,0.08,16, WHEEL_X, 1.58, 5.80, -0.45,0,0);
    // Turn signal stalks (left + right) behind the column
    const stalkLen = 0.10;
    const stalkTh = 0.015;
    // Left turn signal stalk
    const leftStalkGeom = new THREE.CylinderGeometry(stalkTh, stalkTh, stalkLen, 12);
    leftStalkGeom.rotateX(Math.PI / 2);
    const leftStalk = new THREE.Mesh(leftStalkGeom, M.dark);
    leftStalk.position.set(WHEEL_X - 0.03, 1.85, 5.65); // slightly left of column
    leftStalk.name = "cabinTurnSignalLeft";
    SteeringColumn.add(leftStalk);
    // Right wiper stalk
    const rightStalkGeom = new THREE.CylinderGeometry(stalkTh, stalkTh, stalkLen, 12);
    rightStalkGeom.rotateX(Math.PI / 2);
    const rightStalk = new THREE.Mesh(rightStalkGeom, M.dark);
    rightStalk.position.set(WHEEL_X + 0.03, 1.85, 5.65); // slightly right of column
    rightStalk.name = "cabinWiperRight";
    SteeringColumn.add(rightStalk);

    const wheel = group(SteeringAssembly, "SteeringWheel");
    wheel.position.set(WHEEL_X, WHEEL_Y, WHEEL_Z);
    wheel.rotation.x = WHEEL_TILT;
    wheel.scale.setScalar(0.80);
    DriverSection.userData.steeringWheel = wheel;

    // rim (torus) + soft grip thickness
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 32, 64), M.soft);
    rim.name = "steeringRim"; wheel.add(rim);
    const rimInner = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.020, 32, 64), M.dark);
    rimInner.position.z = -0.01; wheel.add(rimInner);

    // hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 32), M.piano);
    hub.rotation.x = Math.PI/2; hub.name="steeringHub"; wheel.add(hub);
    const hubFace = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 32), M.softTop);
    hubFace.rotation.x = Math.PI/2; hubFace.position.z = 0.025; wheel.add(hubFace);

    // spokes — bo góc thật, không phải thanh hộp vuông
    for (const a of [ -0.45, 0.45, Math.PI ]) {
        const spoke = new THREE.Mesh(
            roundedBoxGeometry(a === Math.PI ? 0.09 : 0.14, 0.046, 0.025, 0.020, 0.005),
            M.softTop
        );
        const r = a === Math.PI ? 0.11 : 0.105;
        spoke.position.set(Math.sin(a)*r, Math.cos(a)*r, -0.005);
        spoke.rotation.z = -a;
        wheel.add(spoke);
    }
    // small buttons on spokes
    for (const sx of [-0.076,0.076]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.009,12), M.dark);
        b.rotation.x = Math.PI/2; b.position.set(sx, 0.018, 0.028); wheel.add(b);
    }
    // THACO badge — vành chrome + đĩa xanh phát quang (branding Mobihome),
    // "THACO" khắc trên canvas nhỏ.
    const badgeTex = (() => {
        const c = document.createElement("canvas"); c.width = 128; c.height = 128;
        const g = c.getContext("2d");
        // 2026: badge bạc thật (không phải đĩa xanh phát quang) — THACO Mobihome wheel có huy hiệu bạc, không glow
        const grad = g.createRadialGradient(48,48,8, 64,64,64);
        grad.addColorStop(0, "#e8ebf0"); grad.addColorStop(0.6, "#b9bfc9"); grad.addColorStop(1, "#7d8590");
        g.fillStyle = grad; g.beginPath(); g.arc(64,64,64,0,Math.PI*2); g.fill();
        g.strokeStyle = "#4a4f58"; g.lineWidth = 5; g.beginPath(); g.arc(64,64,60,0,Math.PI*2); g.stroke();
        g.fillStyle = "#1c1f24"; g.font = "bold 28px Arial"; g.textAlign="center"; g.textBaseline="middle";
        g.fillText("THACO", 64, 64);
        const t = new THREE.CanvasTexture(c); t.anisotropy = 4; trackTex(t);
        return t;
    })();
    const badgeCore = new THREE.Mesh(new THREE.CircleGeometry(0.030, 24),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: badgeTex, emissive: 0x000000, roughness: 0.35, metalness: 0.75 }))); // 2026: badge bạc chrome (không glow), THACO thật
    badgeCore.position.set(0, -0.01, 0.031); badgeCore.name = "steeringBadge"; wheel.add(badgeCore);

    // Hands attach to steering wheel (separate from NPC hands model in bus.js)
    const hands = buildDriverHands();
    hands.name = "driverHands";
    hands.position.set(0, -0.01, 0.03);
    wheel.add(hands);

    // -----------------------------------------------------------------
    // 6) DRIVER SEAT (LHD +x) — air seat feel, organic
    // -----------------------------------------------------------------
    function buildSeat(parent, sx, namePrefix, accent=false) {
        // base rails
        rounded(parent, M.dark, 0.42, 0.05, 0.44, 0.02, 0.005, sx, 1.28, 4.98, 0,0,0, namePrefix+"Base");
        cyl(parent, M.chrome, 0.03,0.04,0.18,12, sx-0.12, 1.16, 5.08, 0,0,0);
        cyl(parent, M.chrome, 0.03,0.04,0.18,12, sx+0.12, 1.16, 5.08, 0,0,0);
        cyl(parent, M.chrome, 0.03,0.04,0.18,12, sx-0.12, 1.16, 4.88, 0,0,0);
        cyl(parent, M.chrome, 0.03,0.04,0.18,12, sx+0.12, 1.16, 4.88, 0,0,0);
        // cushion
        rounded(parent, M.seat, 0.50, 0.14, 0.50, 0.08, 0.02, sx, 1.56, 5.00, -0.03,0,0, namePrefix+"Cushion");
        if (accent) rounded(parent, M.seatAccent, 0.42, 0.05, 0.42, 0.05, 0.01, sx, 1.62, 5.00, -0.03,0,0, namePrefix+"CushionAccent");
        // side bolsters
        rounded(parent, M.seatDark, 0.07, 0.16, 0.48, 0.03, 0.008, sx-0.23, 1.60, 5.00, -0.03,0,0, namePrefix+"BolL");
        rounded(parent, M.seatDark, 0.07, 0.16, 0.48, 0.03, 0.008, sx+0.23, 1.60, 5.00, -0.03,0,0, namePrefix+"BolR");
        // backrest
        rounded(parent, M.seat, 0.50, 0.62, 0.14, 0.10, 0.025, sx, 1.98, 4.78, 0.16,0,0, namePrefix+"Back");
        rounded(parent, M.seatDark, 0.42, 0.46, 0.06, 0.08, 0.015, sx, 2.00, 4.83, 0.16,0,0, namePrefix+"BackInset");
        // headrest
        rounded(parent, M.seatDark, 0.26, 0.20, 0.12, 0.08, 0.02, sx, 2.42, 4.70, 0.12,0,0, namePrefix+"Headrest");
        cyl(parent, M.chrome, 0.012,0.012,0.10,10, sx-0.06, 2.30, 4.74, 0.16,0,0);
        cyl(parent, M.chrome, 0.012,0.012,0.10,10, sx+0.06, 2.30, 4.74, 0.16,0,0);
        // armrests
        rounded(parent, M.seatDark, 0.08, 0.05, 0.34, 0.02, 0.005, sx-0.30, 1.84, 5.00, 0,0,0.08, namePrefix+"ArmL");
        rounded(parent, M.seatDark, 0.08, 0.05, 0.34, 0.02, 0.005, sx+0.30, 1.84, 5.00, 0,0,-0.08, namePrefix+"ArmR");
        // belt
        rounded(parent, M.belt, 0.05, 0.01, 0.55, 0.005, 0.002, sx+0.10, 1.98, 4.98, 0.16,0.35,0, namePrefix+"Belt");
    }

    buildSeat(DriverSeat, 0.65, "driverSeat", true);
    // Passenger/co-driver seat (-x side) - simpler, no accent
    buildSeat(PassengerSeat, -0.55, "passengerSeat", false);

    // -----------------------------------------------------------------
    // 7) FOOTWELL / PEDALS / FLOOR details
    // -----------------------------------------------------------------
    rounded(Footwell, M.rubber, 0.92, 0.04, 0.72, 0.04, 0.008, 0.62, 1.34, 5.56, 0,0,0, "driverFloorMat");
    // pedals (driver side)
    for (const [px, pw, ph, name] of [[0.46,0.12,0.22,'pedalBrake'],[0.62,0.11,0.26,'pedalAccel'],[0.30,0.10,0.18,'pedalClutch']]) {
        rounded(Footwell, M.brushed, pw, ph, 0.04, 0.02, 0.005, px, 1.44, 5.78, -0.35,0,0, name);
        rounded(Footwell, M.dark, pw-0.02, ph-0.03, 0.015, 0.015, 0.003, px, 1.45, 5.80, -0.35,0,0, name+'Pad');
    }
    // dead pedal left of driver
    rounded(Footwell, M.rubber, 0.18, 0.04, 0.22, 0.02, 0.005, 0.90, 1.40, 5.72, -0.15,0,0, "deadPedal");

    // Small overhead dome/cabin light (warm) - kept subtle
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10, 0, Math.PI*2, 0, Math.PI/2), M.dome);
    dome.position.set(0.15, CEILING_Y - 0.04, 5.25); dome.rotation.x = Math.PI; dome.name = "cabinDomeLight";
    ShellTrim.add(dome);
    const cabinWarmLight = new THREE.PointLight(0xffe6b0, 0, 4.5, 2);
    cabinWarmLight.position.set(0.2, CEILING_Y - 0.25, 5.2);
    cabinWarmLight.name = "cabinWarmLed";
    ShellTrim.add(cabinWarmLight);

    // -----------------------------------------------------------------
    // 8) EASTER EGGS / SMALL PROPS (preserve, co-driver side)
    // -----------------------------------------------------------------
    // Phone on tray
    rounded(PassengerSection, M.phone, 0.075, 0.14, 0.01, 0.012, 0.003, -0.62, 1.66, 5.30, -0.55, 0.2, 0, "driverPhone");
    plane(PassengerSection, 0.06, 0.11, M.phoneScreen, -0.62, 1.665, 5.306, "driverPhoneScreen", -0.55, Math.PI + 0.2, 0);

    // Logbook
    const book = rounded(PassengerSection, M.bookCover, 0.20, 0.03, 0.14, 0.01, 0.003, -0.35, 1.65, 5.28, 0, 0.15, 0, "driverPaxLogbook");
    plane(PassengerSection, 0.17, 0.11, logbookMat, -0.35, 1.668, 5.28, "driverPaxLogbookPage", -Math.PI/2, 0.15, 0);

    // Pen
    cyl(PassengerSection, M.pen, 0.008,0.008,0.16,8, -0.48, 1.66, 5.24, Math.PI/2, 0, 0.25);

    // Sticky note "trust me bro"
    plane(PassengerSection, 0.10, 0.06, noteMat, -0.82, 2.02, 5.96, "driverTrustNote", -0.10, Math.PI + 0.35, 0);

    // Small rubik cube
    const rubik = new THREE.Group(); rubik.name = "driverRubikCube"; rubik.position.set(-0.82, 1.67, 5.16); rubik.rotation.y = 0.4;
    const rubikColors = [0xff3b30,0x34c759,0x0a84ff,0xffcc00,0xffffff,0xff9500];
    for (let ix=0;ix<2;ix++) for(let iy=0;iy<2;iy++) for(let iz=0;iz<2;iz++){
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.032,0.032,0.032), new THREE.MeshStandardMaterial({color: rubikColors[(ix+iy*2+iz*4)%6], roughness:0.45}));
        m.position.set((ix-0.5)*0.034,(iy)*0.034,(iz-0.5)*0.034); rubik.add(m);
    }
    PassengerSection.add(rubik);

    // Clock small digital (on dash right side) - preserves setClockColor
    rounded(DashboardUpper, M.dark, 0.16, 0.05, 0.02, 0.01, 0.003, 0.98, 2.34, 5.985, -0.10, -0.10, 0, "cabinClockHousing");
    const clockFace = plane(DashboardUpper, 0.14, 0.035, M.clockLit, 0.98, 2.34, 5.996, "cabinClockFace", -0.10, -0.10, 0);

    // finalize merged static buckets
    flushAll();

    // -----------------------------------------------------------------
    // 9) SCREEN DRAWING / STATE / API
    // -----------------------------------------------------------------
    let neonColor = NEON_DEFAULT;
    let clockColor = CLOCK_DEFAULT;
    let lastTelemetry = { speed: 0, rpm: 800, gear: 1, powerKW: 0, fuel: null };
    let lastMinutes = 18 * 60;
    let drawnMinutes = -1;
    let drawnCluster = { speed: -999, rpm: -999, gear: -999, fuel: -999, reverse: null, at: 0 };
    let tvMode = 0, tvUntil = 0, lastBsodEnd = 0, steerLerp = 0;
    let tvNextAt = performance.now() + 12000, tvCycle = 0;
    let reverseActive = false;
    const lights = { headlights: false, left: false, right: false, hazard: false, emergency: false, fog: false, door: false };

    function drawCluster(force = false) {
        const now = performance.now();
        const speed = Math.abs(lastTelemetry.speed || 0);
        const fuel = Number.isFinite(lastTelemetry.fuel) ? lastTelemetry.fuel : -1;
        if (!force && speed === drawnCluster.speed && fuel === drawnCluster.fuel && now - drawnCluster.at < 900) return;
        drawnCluster = { speed: Math.round(speed), rpm: Math.round(lastTelemetry.rpm), gear: Number.isFinite(lastTelemetry.gear) ? lastTelemetry.gear : 1, fuel: Math.round(fuel), reverse: reverseActive, at: now };

        // Xoay kim đồng hồ — analog, không vẽ canvas
        const MAX_SPEED = 120;
        const speedPct = Math.max(0, Math.min(1, speed / MAX_SPEED));
        speedNeedle.needle.rotation.z = speedNeedle.startAngle + speedPct * (speedNeedle.endAngle - speedNeedle.startAngle);

        const fuelPct = fuel < 0 ? 0 : Math.max(0, Math.min(1, fuel / FUEL_CAPACITY));
        fuelNeedle.needle.rotation.z = fuelNeedle.startAngle + fuelPct * (fuelNeedle.endAngle - fuelNeedle.startAngle);
    }

    function roundRect(ctx,x,y,w,h,r){ const rr=Math.min(r,w/2,h/2); ctx.beginPath(); ctx.moveTo(x+rr,y); ctx.arcTo(x+w,y,x+w,y+h,rr); ctx.arcTo(x+w,y+h,x,y+h,rr); ctx.arcTo(x,y+h,x,y,rr); ctx.arcTo(x,y,x+w,y,rr); ctx.closePath(); }

    function drawClock(timeMinutes, force=false) {
        if (!force && timeMinutes === drawnMinutes) return;
        drawnMinutes = timeMinutes;
        // digital clock rendered as color/emissive only; keep textureless
    }
    function drawQr(x, y, size) {
        const ctx = screens.tv.ctx;
        const cell = Math.max(2, Math.floor(size / 21));
        const pattern = [
            "111111100010001111111","100000101110101000001","101110101001101011101","101110101000101011101","101110101110001011101","100000101011101000001","111111101010101111111","000000001110100000000",
            "110111110010011010110","001001001101110100001","011100111011001111010","100011000111010001100","010111110001111010111","000000001001001001010","111111100101011010000","100000100010100011001",
            "101110101110111111111","101110100001001000110","101110101010110101011","100000100011000110001","111111101001101100110"
        ];
        ctx.fillStyle = "#fff"; ctx.fillRect(x - 4, y - 4, 21 * cell + 8, 21 * cell + 8);
        ctx.fillStyle = "#0b0b0b";
        for (let row = 0; row < 21; row++) for (let col = 0; col < 21; col++) if (pattern[row][col] === "1") ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
    }
    function drawVsCode() {
        const ctx = screens.tv.ctx;
        const lines = [
            [["import ", "kw"], ["time", "id"]], [],
            [["def ", "kw"], ["khach_len_xe", "fn"], ["(so_khach):", "plain"]],
            [["    ", "plain"], ["do_tre = ", "plain"], ["int", "fn"], ["(so_khach) * 0.5", "num"]],
            [["    time", "id"], [".", "plain"], ["sleep", "fn"], ["(do_tre)", "plain"]],
            [["    ", "plain"], ["return ", "kw"], ["\"Đủ chỗ, chạy thôi!\"", "str"]]
        ];
        const colors = { kw: "#c586c0", fn: "#dcdcaa", str: "#ce9178", num: "#b5cea8", id: "#9cdcfe", plain: "#d4d4d4" };
        ctx.fillStyle = "#1e1e1e"; ctx.fillRect(0, 0, 320, 192);
        ctx.fillStyle = "#323233"; ctx.fillRect(0, 0, 320, 18);
        ctx.fillStyle = "#007acc"; ctx.fillRect(0, 0, 118, 18);
        ctx.fillStyle = "#fff"; ctx.font = "11px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText("khach_len_xe.py", 8, 13);
        ctx.fillStyle = "#333"; ctx.fillRect(0, 18, 30, 174);
        ctx.fillStyle = "#858585";
        for (let i = 0; i < 5; i++) ctx.fillRect(11, 32 + i * 20, 8, 8);
        ctx.fillStyle = "#007acc"; ctx.fillRect(0, 18, 2, 174);
        ctx.font = "10px Consolas, monospace";
        for (let i = 0; i < lines.length; i++) {
            const y = 42 + i * 15;
            ctx.fillStyle = "#5a5a5a"; ctx.textAlign = "right";
            ctx.fillText(String(i + 1), 40, y);
            ctx.textAlign = "left";
            let x = 52;
            for (const [text, kind] of lines[i]) {
                ctx.fillStyle = colors[kind] || colors.plain;
                ctx.fillText(text, x, y);
                x += ctx.measureText(text).width;
            }
        }
    }
    function drawWindowsUpdate() {
        const ctx = screens.tv.ctx;
        ctx.fillStyle = "#0b1f3a"; ctx.fillRect(0, 0, 320, 192);
        ctx.fillStyle = "#08233f"; ctx.fillRect(0, 0, 320, 32);
        ctx.fillStyle = neonColor; ctx.fillRect(0, 0, 320, 3);
        ctx.textAlign = "center";
        ctx.fillStyle = "#f4f8ff"; ctx.font = "bold 20px Segoe UI, Arial";
        ctx.fillText("Windows Update", 160, 22);
        ctx.font = "bold 13px Segoe UI, Arial";
        ctx.fillText("Working on updates  37%", 160, 70);
        ctx.fillStyle = "#9db4cf"; ctx.font = "11px Segoe UI, Arial";
        ctx.fillText("Don't turn off your computer. This will take a while.", 160, 92);
        ctx.fillStyle = "#1a3557"; ctx.fillRect(46, 108, 228, 14);
        ctx.fillStyle = neonColor; ctx.fillRect(46, 108, Math.round(228 * 0.37), 14);
        ctx.strokeStyle = "#6f8fb5"; ctx.lineWidth = 1; ctx.strokeRect(46, 108, 228, 14);
        ctx.fillStyle = "#c8d8ec"; ctx.font = "10px Consolas, monospace"; ctx.textAlign = "left";
        ctx.fillText("KB20251128  •  Cumulative Update", 46, 142);
        ctx.fillText("Restarting automatically in 04:12", 46, 160);
        ctx.textAlign = "right"; ctx.fillStyle = "#7f9bbd"; ctx.fillText("busdrivevn.local", 274, 180);
    }
    function drawTv(nowMs) {
        const ctx = screens.tv.ctx; const W = screens.tv.canvas.width, H = screens.tv.canvas.height;
        ctx.save(); ctx.scale(W/320, H/192);
        const hh=String(Math.floor(lastMinutes/60)%24).padStart(2,"0"); const mm=String(lastMinutes%60).padStart(2,"0"); // 2026: hoist lên top, cả standby+moving dùng
        if (tvMode === 0 && nowMs >= tvNextAt) { const order=[1,2,3]; tvMode = order[tvCycle % order.length]; tvCycle++; tvUntil = nowMs + 14000 + (tvCycle%2)*3000; }
        if (tvMode === 0) {
            // REBUILD 2026-12: DARK/OFF khi xe đứng (ref THACO: màn tắt, không cam sáng).
            // Android interface chỉ hiện khi xe CHẠY (speed > 3 km/h).
            const isMoving = Math.abs(lastTelemetry.speed) > 3;
            if (!isMoving) {
                // Màn TẮT — nền đen + logo THACO mờ, không block view tài xế
                ctx.fillStyle="#0a0a0a"; ctx.fillRect(0,0,320,192);
                ctx.fillStyle="rgba(255,140,66,0.70)"; ctx.font="bold 26px Segoe UI"; ctx.textAlign="center"; // 2026: 0.45->0.70, standby rõ hơn
                ctx.fillText("THACO BUS", 160, 88);
                ctx.fillStyle="rgba(255,255,255,0.60)"; ctx.font="bold 14px Consolas"; // 2026: clock rõ
                ctx.fillText(hh+":"+mm, 160, 112);
                ctx.fillStyle="rgba(255,140,66,0.35)"; ctx.font="10px Consolas";
                ctx.fillText("STANDBY", 160, 132);
                // Power LED (đèn standby nhỏ)
                ctx.fillStyle="rgba(255,80,40,0.9)"; ctx.beginPath(); ctx.arc(300, 175, 4, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle="rgba(255,255,255,0.4)"; ctx.font="8px Consolas"; ctx.textAlign="right";
                ctx.fillText("PWR", 312, 178);
            } else {
                // Home head-unit (ref THACO: màn 10.1" Android) — chạy xe mới bật
                const wg=ctx.createLinearGradient(0,0,320,192);
                wg.addColorStop(0,"#ff8c42"); wg.addColorStop(0.5,"#cc5a2a"); wg.addColorStop(1,"#7a3a1a");
                ctx.fillStyle=wg; ctx.fillRect(0,0,320,192);
                ctx.fillStyle="rgba(10,18,34,0.55)"; ctx.fillRect(0,0,320,26);
                ctx.textAlign="left"; ctx.font="bold 12px Segoe UI, Arial"; ctx.fillStyle="#ffffff";
                ctx.fillText("THACO BUS  •  Android 8.1",10,17);
                ctx.textAlign="right"; ctx.font="bold 14px Consolas, monospace"; ctx.fillStyle="#ffffff"; // 2026: hh/mm đã hoist lên top drawTv
                ctx.fillText(`${hh}:${mm}`,312,17);
                ctx.fillStyle=neonColor; ctx.fillRect(0,26,320,2);
                // Media card (trái) — nhạc hành trình
                ctx.fillStyle="rgba(255,255,255,0.18)"; roundRect(ctx,12,38,150,66,8); ctx.fill();
                ctx.fillStyle="#ffffff"; ctx.beginPath(); ctx.arc(44,71,17,0,Math.PI*2); ctx.fill();
                ctx.fillStyle="#1f3d6b"; ctx.beginPath(); ctx.moveTo(40,64); ctx.lineTo(40,78); ctx.lineTo(51,71); ctx.closePath(); ctx.fill();
                ctx.textAlign="left"; ctx.fillStyle="#ffffff"; ctx.font="bold 11px Segoe UI, Arial";
                ctx.fillText("SAO LIMOUSINE • Nhạc hành trình",68,64);
                ctx.fillStyle="#cfe0f4"; ctx.font="10px Segoe UI, Arial";
                ctx.fillText("Pleiku FM 98.1 MHz",68,80);
                ctx.fillStyle="rgba(255,255,255,0.30)"; ctx.fillRect(68,90,86,3);
                ctx.fillStyle=neonColor; ctx.fillRect(68,90,34,3);
                // App grid (phải)
                const apps=[["CAM","#4b8dff"],["BT","#3ddc84"],["RAD","#ffb74d"],["SET","#8e9eaa"],["USB","#26c6da"],["MAP","#7e57c2"],["DVR","#ef5350"],["TB","#ffd54f"]];
                for (let i=0;i<apps.length;i++){ const x=178+(i%2)*72, y=36+Math.floor(i/2)*54; ctx.fillStyle="rgba(255,255,255,0.08)"; roundRect(ctx,x,y,64,46,8); ctx.fill(); ctx.fillStyle=apps[i][1]; ctx.beginPath(); ctx.arc(x+32,y+17,12,0,Math.PI*2); ctx.fill(); ctx.fillStyle="#0b1220"; ctx.font="bold 9px Arial"; ctx.textAlign="center"; ctx.fillText(apps[i][0],x+32,y+20); if(apps[i][0]==="TB"){ ctx.fillStyle="#c8b060"; ctx.font="9px Arial"; ctx.fillText("trust me bro",x+32,y+38); } }
                // Dock
                ctx.fillStyle="rgba(8,14,26,0.65)"; ctx.fillRect(0,168,320,24);
                ctx.fillStyle="#8fa2ba"; ctx.font="10px Segoe UI, Arial"; ctx.textAlign="left";
                ctx.fillText("● Đã kết nối xe",10,183);
                ctx.textAlign="right"; ctx.fillText("4G  ▮▮▮  24°C",310,183);
                if (reverseActive){ ctx.fillStyle="rgba(2,8,6,0.72)"; ctx.fillRect(0,22,320,146); ctx.strokeStyle="#39ff88"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(118,168); ctx.lineTo(150,74); ctx.moveTo(202,168); ctx.lineTo(170,74); ctx.moveTo(160,74); ctx.lineTo(160,168); ctx.stroke(); ctx.fillStyle="#39ff88"; ctx.font="bold 13px Arial"; ctx.textAlign="center"; ctx.fillText("CAMERA LÙI",160,48); }
            }
        } else if (tvMode===1) {
            ctx.fillStyle="#0078d7"; ctx.fillRect(0,0,320,192); ctx.fillStyle="#fff"; ctx.textAlign="left"; ctx.font="bold 42px Arial"; ctx.fillText(":(",26,60);
            ctx.font="14px Arial"; ctx.fillText("Your PC ran into a problem and needs to restart.",26,88); ctx.fillText("We're just collecting some error info, and then",26,106); ctx.fillText("we'll restart for you.",26,124);
            ctx.font="11px Arial"; ctx.fillText("For more information, visit busdrivevn.local/trustmebro",26,150); ctx.font="bold 12px Arial"; ctx.fillText("STOP code: TRUST_ME_BRO",26,168); drawQr(254,114,46);
        } else if (tvMode===2) { drawVsCode(); }
        else { drawWindowsUpdate(); }
        if (tvMode !== 0 && nowMs > tvUntil) { if (tvMode===1) lastBsodEnd = nowMs; tvMode = 0; tvNextAt = nowMs + 24000; }
        const sheen = ctx.createLinearGradient(0,0,320,192); sheen.addColorStop(0,"rgba(255,255,255,0.10)"); sheen.addColorStop(0.30,"rgba(255,255,255,0)"); sheen.addColorStop(1,"rgba(255,255,255,0.025)");
        ctx.fillStyle=sheen; ctx.fillRect(0,0,320,192); ctx.restore(); screens.tv.texture.needsUpdate = true;
    }

    drawCluster(true);
    drawTv(performance.now());

    return {
        setTelemetry(speedKmhSigned, rpm, gear, powerKW, fuelLiters, timeMinutes) {
            if (Number.isFinite(speedKmhSigned)) { lastTelemetry.speed = speedKmhSigned; reverseActive = speedKmhSigned < -0.5; }
            if (Number.isFinite(rpm)) lastTelemetry.rpm = rpm;
            if (Number.isFinite(gear)) lastTelemetry.gear = gear;
            if (Number.isFinite(powerKW)) lastTelemetry.powerKW = powerKW;
            if (Number.isFinite(fuelLiters)) lastTelemetry.fuel = fuelLiters;
            if (Number.isFinite(timeMinutes)) drawClock(timeMinutes);
            drawCluster();
        },
        setSteering(steer) {
            if (!Number.isFinite(steer)) return;
            steerLerp += (steer - steerLerp) * 0.30;
            wheel.rotation.z = -steerLerp * 2.6;
            wheel.rotation.y = steerLerp * 0.15;
        },
        setVehicleLights(patch) {
            if (patch && typeof patch === "object") Object.assign(lights, patch);
            drawCluster(true); drawTv(performance.now());
            return { ...lights };
        },
        setNeonColor(value) {
            const hex = parseHex(value, neonColor);
            neonColor = hex;
            M.accent.color.set(hex); M.accent.emissive.set(hex);
            M.led.color.set(hex); M.led.emissive.set(hex);
            M.ambient.color.set(hex); M.phoneScreen.color.set(hex);
            drawCluster(true); drawTv(performance.now());
            return hex;
        },
        getNeonColor() { return neonColor; },
        setClockColor(value) {
            const hex = parseHex(value, clockColor);
            if (hex !== clockColor) { clockColor = hex; M.clockLit.color.set(hex); M.clockLit.emissive.set(hex); drawClock(lastMinutes, true); }
            return hex;
        },
        getClockColor() { return clockColor; },
        setLedState(state) {
            const master = state?.master !== false;
            const trim = master ? Math.max(0, Math.min(1, Number(state?.trim) || 0)) : 0;
            const cabin = master ? Math.max(0, Math.min(1, Number(state?.cabin) || 0)) : 0;
            M.accent.emissiveIntensity = master ? 0.55 + trim * 1.2 : 0.04;
            M.led.emissiveIntensity = trim * 3.2;
            M.cabinLed.emissiveIntensity = cabin * 3.5;
            cabinWarmLight.intensity = cabin * 4.2;
            M.clockLit.emissiveIntensity = master ? 2.2 : 0.35;
            M.dome.emissiveIntensity = master ? 1.1 : 0.18;
            M.ambient.opacity = master ? 0.08 + trim * 0.10 : 0.015;
        },
        tickScreen(nowMs) { drawTv(nowMs); },
        getTvTexture() { return screens.tv.texture; },
        getTvState() { return { mode: tvMode, until: tvUntil, nextAt: tvNextAt, cycle: tvCycle, lastBsodEnd, now: performance.now() }; },
        dispose() {
            for (const t of textures) t.dispose?.();
            for (const m of materials) m.dispose?.();
            textures.length = 0; materials.length = 0;
        }
    };
}
