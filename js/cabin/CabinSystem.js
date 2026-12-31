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

    const { NOSE_Z, FRONT_Z, CABIN_Y, FLOOR_Y, CEILING_Y, WALL_X, CABIN_END_Z, WIN_LO_BOT, WIN_HI_TOP, DASH_FACE_Z } = CABIN_GEOMETRY;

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
        screenGlass: trackMat(new THREE.MeshStandardMaterial({ color: 0x12151b, transparent: true, opacity: 0.10, roughness: 0.05, metalness: 0.12, depthWrite: false, side: THREE.DoubleSide })), // 2026: glass trung tính (xanh -> đen) cho TV center đọc là màn matte, không còn vệt xanh
        paper: trackMat(new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.96 })),
        bookCover: trackMat(new THREE.MeshStandardMaterial({ color: 0x29242a, roughness: 0.86 })),
        pen: trackMat(new THREE.MeshStandardMaterial({ color: 0x2b2e38, roughness: 0.38, metalness: 0.48 })),
        emergencyBtn: trackMat(new THREE.MeshStandardMaterial({ color: 0xcc2222, emissive: 0x330000, emissiveIntensity: 0.4, roughness: 0.42 }))
    };

    // LED chỉ thị trên nút bấm: tự phát sáng trong bóng tối, KHÔNG thêm PointLight
    // nên không loang sáng ra táp-lô / khoang lái.
    const btnLedAmber = trackMat(new THREE.MeshStandardMaterial({ color: 0xff8c42, emissive: 0xff8c42, emissiveIntensity: 2.4, roughness: 0.35 }));
    const btnLedGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x39ff6e, emissive: 0x39ff6e, emissiveIntensity: 2.6, roughness: 0.35 }));
    const btnLedIce   = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8e8ff, emissive: 0x9ec8e8, emissiveIntensity: 1.8, roughness: 0.35 }));
    const btnLeds = [btnLedAmber, btnLedIce, btnLedGreen, btnLedAmber, btnLedIce, btnLedIce];

    // Công tắc rocker + vạch LED tự phát sáng (emissive-only, KHÔNG PointLight).
    // Dùng box() → gom bucket theo material nên hàng chục nút vẫn chỉ vài draw call.
    const TILT_BTN = 0.08;
    const rockerLedOff = new THREE.Vector3(0, 0.005, -0.008).applyEuler(new THREE.Euler(TILT_BTN, 0, 0));
    const addRocker = (parent, x, y, ledMat, w = 0.038, h = 0.022) => {
        const z = dashFaceZ(x, y) - 0.012;
        box(parent, M.dark, w, h, 0.012, x, y, z, TILT_BTN, 0, 0);
        box(parent, ledMat, w * 0.55, 0.004, 0.002,
            x + rockerLedOff.x, y + rockerLedOff.y, z + rockerLedOff.z, TILT_BTN, 0, 0);
    };
    const ledCycle = [btnLedIce, btnLedAmber, btnLedGreen, btnLedIce, btnLedIce, btnLedAmber];

    // Mặt trước táp-lô tại (x,y) — dùng để găm chi tiết sát bề mặt cong, không lơ lửng.
    const dashFaceZ = (x, y) => {
        const wrap = (4.50 - Math.sqrt(Math.max(0.01, 20.25 - x * x))) * 0.95;
        const yTop = 2.26 + 0.06 * (0.5 + 0.5 * Math.tanh((x - 0.05) / 0.35))
                          + 0.10 * Math.exp(-Math.pow((x - 0.65) / 0.42, 2));
        const h = yTop - 1.85;
        const t = Math.max(0, Math.min(1, (y - 1.87) / (h - 0.065)));
        return 6.065 - wrap - 0.070 + 0.070 * t + 0.025 * Math.sin(Math.PI * t);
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

    // MAIN DASH BODY — khối táp-lô LIỀN MẶT, cong ôm người lái (THACO MobiHome 120).
    //
    // THAM CHIẾU ẢNH THẬT (MobiHome 120 cockpit): táp-lô không phải hộp chữ nhật phẳng
    // và không gắn thêm "nắp vòm" rời. Toàn bộ mặt trước + mép trên bo tròn + vòm che
    // cụm đồng hồ được QUÉT TỪ MỘT TIẾT DIỆN duy nhất dọc theo đường cong x:
    //   + Mép trên bo tròn (quarter-roll R=0.045) chạy liền từ cánh phụ (thấp, 2.26m)
    //     lên vòm tài xế (cao ~2.42m, centered tại vô lăng x=0.65) rồi bo xuống cánh trái.
    //   + Mặt trước lồi nhẹ dạng S, cong wraparound (radiusX=4.50) ôm lấy ghế lái.
    //   + Có CHIỀU SÂU THẬT (mặt trên kéo về zBack≈5.68) nên không còn khe hở/khối rời.
    //   + Bên phụ giữ nguyên một mặt phẳng cong giản lược, không thêm pad hay chi tiết thừa.
    // Đỉnh vòm 2.42 thấp hơn mắt lái 2.66 (24cm) và thấp hơn đường ngắm tới kính →
    // không chắn tầm nhìn đường; gauge (y 2.27, z≈6.00) nằm ngay dưới vòm, trước mặt dash.
    function makeMainDashBody() {
        const width = 2.24, segX = 32;
        const radiusX = 4.50, bend = 0.95;
        const yBot = 1.85, zBackBase = 5.68, zFrontBase = 6.065;
        const lipR = 0.045; // bo tròn mép trên

        // Vòm tài xế + độ dốc thấp→cao nằm TRONG hình dạng táp-lô, không phải mesh rời.
        const dashTopAt = (x) => {
            const rise = 0.06 * (0.5 + 0.5 * Math.tanh((x - 0.05) / 0.35));
            const brow = 0.10 * Math.exp(-Math.pow((x - 0.65) / 0.42, 2));
            return 2.26 + rise + brow;
        };
        const wrapAt = (x) => (radiusX - Math.sqrt(Math.max(0.01, radiusX * radiusX - x * x))) * bend;

        const positions = [], uvs = [], indices = [];
        for (let ix = 0; ix <= segX; ix++) {
            const tx = ix / segX;
            const x = -width / 2 + width * tx;
            const wrap = wrapAt(x);
            const yTop = dashTopAt(x);
            const h = yTop - yBot;
            const zF = zFrontBase - wrap;
            const zB = zBackBase - wrap * 0.6;

            // Tiết diện khép kín: đáy trước → mặt trước S-curve → bo tròn mép trên
            // → mặt trên kéo ra sau → mặt sau → đáy (để tạo khối đặc, không rỗng).
            const profile = [];
            profile.push([0.02, zF - 0.070]); // đáy trước (khớp knee wrap z≈5.95)
            for (let j = 1; j <= 6; j++) {
                const t = j / 6;
                profile.push([0.02 + (h - lipR - 0.02) * t,
                              zF - 0.070 + 0.070 * t + 0.025 * Math.sin(Math.PI * t)]);
            }
            for (let j = 1; j <= 5; j++) {
                const a = (j / 5) * (Math.PI / 2);
                profile.push([h - lipR + lipR * Math.sin(a), zF - lipR + lipR * Math.cos(a)]);
            }
            profile.push([h + 0.005, zB]); // mặt trên (có độ sâu tới chân kính)
            profile.push([0.02, zB]);      // mặt sau

            for (let j = 0; j < profile.length; j++) {
                const [dy, dz] = profile[j];
                positions.push(x, yBot + dy, dz);
                uvs.push(tx, j / profile.length);
            }
        }
        const pc = 14; // 1 + 6 + 5 + 2
        for (let ix = 0; ix < segX; ix++) {
            for (let j = 0; j < pc; j++) {
                const jn = (j + 1) % pc;
                const a = ix * pc + j, b = (ix + 1) * pc + j;
                const c = (ix + 1) * pc + jn, d = ix * pc + jn;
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

    // -----------------------------------------------------------------
    // VÙNG KÍNH LÁI / CỬA BÊN TÀI XẾ — THACO MobiHome 120 (catalogue + ref1):
    // trụ A ốp da mảnh + viền bạc, gương cầu lồi trên cần xoay, gương chiếu hậu
    // ngoài nhìn qua kính, ốp cửa có tay nắm + công tắc kính/gương + túi + loa.
    // -----------------------------------------------------------------
    const mirrorMat = trackMat(new THREE.MeshStandardMaterial({
        color: 0xc8d8e8, roughness: 0.06, metalness: 0.92
    }));
    const DriverSurround = group(BodyShell, "CabinDriverSurround");

    // Trụ A: thay cột tròn mập bằng ốp da mảnh nghiêng theo trụ + gờ bạc
    rounded(DriverSurround, M.soft, 0.052, 1.36, 0.072, 0.020, 0.004,
            1.07, 2.92, FRONT_Z - 0.025, -0.12, 0, 0, "cabinDriverPillarTrim").raycast=()=>{};
    box(DriverSurround, M.brushed, 0.006, 1.28, 0.008, 1.036, 2.92, FRONT_Z - 0.058, -0.12, 0, 0);
    // Gioăng + gờ bạc viền kính bên lái
    for (const [gy, gz, gw, gh, gd] of [
        [2.37, 5.48, 0.024, 0.026, 0.62],
        [3.41, 5.62, 0.024, 0.026, 0.46],
        [2.90, 5.17, 0.024, 1.06, 0.026]
    ]) box(DriverSurround, M.rubber, gw, gh, gd, WALL_X - 0.012, gy, gz);
    box(DriverSurround, M.brushed, 0.006, 0.010, 0.60, WALL_X - 0.030, 2.385, 5.48);

    // Gương cầu lồi góc chết trên cần xoay (đặc trưng xe khách VN, thấy ở ref1 góc trên trái)
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.28, 10), M.dark);
    stalk.position.set(1.00, 3.34, 6.18); stalk.rotation.set(0.65, 0, -0.35);
    stalk.name = "cabinConvexMirrorStalk"; stalk.updateMatrix(); stalk.matrixAutoUpdate = false;
    DriverSurround.add(stalk);
    const convexHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.020, 24), M.dark);
    convexHousing.rotation.set(Math.PI / 2, 0, 0); convexHousing.position.set(0.92, 3.20, 6.04);
    convexHousing.name = "cabinConvexMirrorHousing"; convexHousing.updateMatrix(); convexHousing.matrixAutoUpdate = false;
    DriverSurround.add(convexHousing);
    const convexGlass = new THREE.Mesh(new THREE.CircleGeometry(0.054, 24), mirrorMat);
    convexGlass.position.set(0.92, 3.20, 6.028); convexGlass.rotation.set(0, Math.PI, 0);
    convexGlass.name = "cabinConvexMirrorGlass"; convexGlass.updateMatrix(); convexGlass.matrixAutoUpdate = false;
    DriverSurround.add(convexGlass);
    const convexRing = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.004, 8, 24), M.chrome);
    convexRing.position.copy(convexGlass.position); convexRing.rotation.copy(convexGlass.rotation);
    convexRing.name = "cabinConvexMirrorRing"; convexRing.updateMatrix(); convexRing.matrixAutoUpdate = false;
    DriverSurround.add(convexRing);

    // (Gương chiếu hậu ngoài đã có trong bus.js — không dựng trùng ở cabin.)

    // Ốp cửa bên lái: da mềm + gờ bạc + tay nắm + công tắc + túi đồ + loa
    rounded(DriverSurround, M.soft,    0.036, 0.62, 1.02, 0.055, 0.008, WALL_X - 0.030, 1.66, 5.35, 0,0,0, "cabinDriverDoorCard").raycast=()=>{};
    rounded(DriverSurround, M.softTop, 0.085, 0.045, 0.96, 0.020, 0.004, WALL_X - 0.040, 1.92, 5.35, 0,0,0, "cabinDriverWindowSill").raycast=()=>{};
    box(DriverSurround, M.brushed, 0.010, 0.010, 0.92, WALL_X - 0.052, 1.905, 5.35);
    // Tay nắm cửa mạ chrome trong hốc đen
    rounded(DriverSurround, M.piano,  0.018, 0.048, 0.16, 0.008, 0.002, WALL_X - 0.050, 1.835, 5.62, 0,0,0, "cabinDriverHandleRecess");
    rounded(DriverSurround, M.chrome, 0.030, 0.026, 0.125, 0.010, 0.003, WALL_X - 0.068, 1.835, 5.62, 0,0,0, "cabinDriverDoorHandle");
    // Tay vịn da + đường chỉ + cụm 3 công tắc kính/gương chỉnh điện (LED nhỏ, không thêm light)
    rounded(DriverSurround, M.soft, 0.13, 0.065, 0.44, 0.03, 0.006, WALL_X - 0.085, 1.79, 5.40, -0.05,0,0.06, "cabinDriverArmrest");
    box(DriverSurround, M.brushed, 0.004, 0.003, 0.40, WALL_X - 0.150, 1.815, 5.40, -0.05,0,0.06);
    rounded(DriverSurround, M.piano, 0.026, 0.036, 0.18, 0.006, 0.002, WALL_X - 0.108, 1.875, 5.32, -0.05,0,0.06, "cabinDriverSwitchPanel");
    const doorSwLeds = [btnLedIce, btnLedAmber, btnLedIce];
    for (let i = 0; i < 3; i++) {
        box(DriverSurround, doorSwLeds[i], 0.005, 0.006, 0.022,
            WALL_X - 0.123, 1.880, 5.26 + i * 0.048, -0.05, 0, 0.06);
    }
    // Túi đựng đồ + viền bạc + loa cửa tròn
    rounded(DriverSurround, M.piano, 0.055, 0.16, 0.52, 0.03, 0.005, WALL_X - 0.055, 1.50, 5.28, 0,0,0, "cabinDriverDoorPocket");
    box(DriverSurround, M.brushed, 0.008, 0.008, 0.50, WALL_X - 0.084, 1.575, 5.28);
    cyl(DriverSurround, M.dark,   0.055, 0.055, 0.014, 16, WALL_X - 0.050, 1.52, 5.73, 0, 0, Math.PI / 2);
    cyl(DriverSurround, M.chrome, 0.058, 0.058, 0.005, 16, WALL_X - 0.058, 1.52, 5.73, 0, 0, Math.PI / 2);

    // -----------------------------------------------------------------
    // 2) DASHBOARD — một khối cong liền mạch, driver-centric (THACO Mobihome 120).
    // -----------------------------------------------------------------
    // 2 mesh swept (thân táp-lô liền vòm + dải đầu gối) + bucket merge cho chi tiết.
    // Không có khối vòm/cowl rời: đường cong bo tròn + vòm che cụm đồng hồ nằm
    // trong chính tiết diện của makeMainDashBody().
    const dashBody = new THREE.Mesh(makeMainDashBody(), M.softTop);
    dashBody.name = "cabinDashWrapShell";
    dashBody.updateMatrix(); dashBody.matrixAutoUpdate = false;
    DashboardUpper.add(dashBody);

    // KNEE WRAP — dải cong S-profile nối liền mép đáy táp-lô (y 1.70–1.98).
    const kneeWrap = new THREE.Mesh(makeKneeWrap(), M.soft);
    kneeWrap.name = "cabinDashLowerWrap";
    kneeWrap.updateMatrix(); kneeWrap.matrixAutoUpdate = false;
    DashboardLower.add(kneeWrap);

    // Màn hình trung tâm ~10.8" 16:9 (0.240 x 0.135m), hơi lệch sang phụ xe (-x)
    // và xoay nhẹ về phía tài xế như ảnh THACO. Giữ đúng tỷ lệ 16:9, không phóng quá lớn.
    // Thứ tự lớp theo trục z (nhỏ hơn = gần tài xế hơn): kính → màn → bezel → viền → túi.
    // Nghiêng +0.08 CÙNG chiều dốc mặt táp-lô (dz/dy≈+0.09), bỏ yaw lệch →
    // màn nằm song song, sát mặt táp-lô ~5mm, không còn cảm giác "bay ra ngoài".
    const TV_X = -0.06, TV_Y = 2.145, TV_Z = 6.052, TV_TILT = 0.08, TV_YAW = 0;
    rounded(DashboardUpper, M.chrome, 0.274, 0.164, 0.010, 0.012, 0.002, TV_X, TV_Y, TV_Z + 0.015, TV_TILT, TV_YAW, 0, "cabinCenterStackChromeRing");
    rounded(DashboardUpper, M.piano,  0.274, 0.164, 0.050, 0.014, 0.004, TV_X, TV_Y, TV_Z + 0.045, TV_TILT, TV_YAW, 0, "cabinCenterDisplayPocket");

    // Viền nhôm bạc + dải cam chạy dọc mặt táp-lô, bám sát mặt trước mới (zF≈6.065-wrap).
    // Nằm TRƯỚC mặt táp-lô 1.5cm nên không bị nuốt, đi cong theo đúng độ wrap.
    const brushedSweep = new THREE.Mesh(
        makeCurvedDashBand(2.04, 0.012, 6.045, 2.10, { thickness: 0.006, radiusX: 4.50, bend: 0.95, corner: 0.002, segments: 28 }),
        M.brushed
    );
    brushedSweep.name = "cabinDashBrushedSweep"; brushedSweep.updateMatrix(); brushedSweep.matrixAutoUpdate = false;
    DashboardUpper.add(brushedSweep);
    const accentSweep = new THREE.Mesh(
        makeCurvedDashBand(2.00, 0.014, 6.040, 2.08, { thickness: 0.008, radiusX: 4.50, bend: 0.95, corner: 0.002, segments: 28 }),
        M.accent
    );
    accentSweep.name = "cabinDashAccentLine"; accentSweep.updateMatrix(); accentSweep.matrixAutoUpdate = false;
    DashboardUpper.add(accentSweep);
    glowStrip(DashboardLower, 1.70, 0.005, 0.010, 0.00, 1.62, 5.62, "cabinDashAmbientLower", -0.18, 0, 0);

    // Khe gió defrost hẹp, lệch phía phụ xe (không đè lên vòm đồng hồ tài xế).
    rounded(DashboardUpper, M.dark, 0.78, 0.026, 0.08, 0.010, 0.003, -0.46, 2.22, 6.035, 0.10, 0, 0, "cabinDefrostVent");

    // Gió điều hoà tròn kiểu THACO: cặp quạt TUA-BIN ôm hai bên cụm đồng hồ
    // (đặc trưng Mobihome 120, ref1) + 2 gió phụ xe giản lược.
    const turbineVents = [[1.00, 2.24], [0.30, 2.24]];
    const simpleVents  = [[-0.92, 2.16], [-0.36, 2.08]];
    for (const [vx, vy] of [...turbineVents, ...simpleVents]) {
        const vz = dashFaceZ(vx, vy) - 0.006;
        cyl(DashboardUpper, M.vent, 0.038, 0.038, 0.032, 14, vx, vy, vz, Math.PI / 2, 0, 0);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.004, 8, 18), M.chrome);
        ring.position.set(vx, vy, vz - 0.019); ring.rotation.set(Math.PI / 2, 0, 0);
        ring.name = "cabinVentRing"; ring.updateMatrix(); ring.matrixAutoUpdate = false;
        DashboardUpper.add(ring);
        if (turbineVents.some(([tx, ty]) => tx === vx && ty === vy)) {
            // 6 cánh tua-bin mảnh + trục giữa (gom bucket theo material → 1 draw call)
            for (let k = 0; k < 6; k++) {
                const a = k * Math.PI / 6;
                box(DashboardUpper, M.brushed, 0.034, 0.003, 0.004,
                    vx, vy, vz - 0.017, 0, 0, a);
            }
            cyl(DashboardUpper, M.chrome, 0.007, 0.007, 0.006, 10, vx, vy, vz - 0.019, Math.PI / 2, 0, 0);
        }
    }

    // MẢNG CÔNG TẮC DẦM ĐẶC kiểu THACO MobiHome 120 (ref1):
    //   + Cánh trái tài xế: 3 cột x 4 hàng = 12 nút
    //   + Giữa cụm đồng hồ & màn: 2 cột x 4 hàng = 8 nút
    //   + Cạnh phải màn (phía phụ): 2 cột x 3 hàng = 6 nút
    // Tất cả găm sát mặt cong, LED nhỏ tự sáng không loang sáng ra xung quanh.
    const buttonGrids = [
        { xs: [0.945, 1.000, 1.055], ys: [2.09, 2.02, 1.95, 1.88] },
        { xs: [0.210, 0.260],        ys: [2.10, 2.03, 1.96, 1.89] },
        { xs: [-0.235, -0.285],      ys: [2.10, 2.03, 1.96] }
    ];
    let ledIdx = 0;
    for (const grid of buttonGrids) {
        for (const y of grid.ys) {
            for (const x of grid.xs) {
                addRocker(DashboardUpper, x, y, ledCycle[ledIdx++ % ledCycle.length], 0.038, 0.021);
            }
        }
    }
    // Nút dừng khẩn cấp đỏ cạnh cột trái (chi tiết có thật trên MobiHome 120)
    const ez = dashFaceZ(1.00, 2.16) - 0.014;
    cyl(DashboardUpper, M.emergencyBtn, 0.017, 0.017, 0.012, 14, 1.00, 2.16, ez, Math.PI / 2, 0, 0);
    cyl(DashboardUpper, M.chrome, 0.019, 0.019, 0.004, 14, 1.00, 2.16, ez - 0.007, Math.PI / 2, 0, 0);

    // Viền bạc mỏng ôm cụm đồng hồ cơ (đường nét liền, không khối rời)
    rounded(DashboardUpper, M.brushed, 0.62, 0.010, 0.008, 0.004, 0.002,
            0.65, 2.155, dashFaceZ(0.65, 2.155) - 0.012, 0.08, 0, 0, "cabinClusterTrimBottom");
    for (const sx of [0.34, 0.96]) {
        rounded(DashboardUpper, M.brushed, 0.010, 0.145, 0.008, 0.004, 0.002,
                sx, 2.225, dashFaceZ(sx, 2.225) - 0.012, 0.08, 0, 0, "cabinClusterTrimSide");
    }

    // -----------------------------------------------------------------
    // 3) ANALOG GAUGE CLUSTER — speed (trái) + nhiên liệu (phải)
    //    Hai đồng hồ kim tròn có kim 3D riêng, xoay theo dữ liệu game.
    //    Mặt số: CanvasTexture tĩnh; kim: mesh BoxGeometry xoay theo trục z.
    //    Vị trí: sau vô lăng, dưới lòng cowl (z≈6.02, y≈2.20), găm mặt táp-lô.
    // -----------------------------------------------------------------
    const CLUSTER_Y = 2.27;
    const CLUSTER_TILT = -0.06;
    const GAUGE_R = 0.082; // Ø 16.4cm — đồng hồ cơ THACO, cách nhau 9.6cm (không chồng mesh)
    const GAUGE_DEPTH = 0.018;
    const speedGaugeX = 0.52, SPEED_GAUGE_Z = 6.020; // zF(0.52)≈6.036 - 1.6cm
    const fuelGaugeX  = 0.78, FUEL_GAUGE_Z  = 5.985; // zF(0.78)≈6.000 - 1.5cm
    const CLUSTER_Z = (SPEED_GAUGE_Z + FUEL_GAUGE_Z) * 0.5;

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
    buildAnalogGauge(DriverSection, speedGaugeX, CLUSTER_Y, SPEED_GAUGE_Z, M.gaugeFace, M.needleSpeed, "cabinSpeedGauge", NEEDLE_START, NEEDLE_END, speedNeedle);
    buildAnalogGauge(DriverSection, fuelGaugeX,  CLUSTER_Y, FUEL_GAUGE_Z,  M.gaugeFuelFace, M.needleFuel, "cabinFuelGauge", NEEDLE_START, NEEDLE_END, fuelNeedle);

    // Màn trip nhỏ nằm giữa hai đồng hồ cơ (không chồng vào viền gauge).
    const lcdX = (speedGaugeX + fuelGaugeX) / 2, lcdY = CLUSTER_Y - 0.045, lcdZ = CLUSTER_Z - 0.005;
    rounded(DriverSection, M.dark, 0.085, 0.048, 0.014, 0.008, 0.003, lcdX, lcdY, lcdZ, CLUSTER_TILT, 0, 0, "cabinTripLCD");
    const lcdFaceMat = new THREE.MeshStandardMaterial({ color: 0x0a1a0a, emissive: 0x00aa44, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0 });
    trackMat(lcdFaceMat);
    const lcdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.030), lcdFaceMat);
    lcdFace.position.set(lcdX, lcdY, lcdZ - 0.009);
    lcdFace.rotation.x = CLUSTER_TILT;
    lcdFace.name = "cabinTripLCDFace";
    lcdFace.updateMatrix(); lcdFace.matrixAutoUpdate = false;
    DriverSection.add(lcdFace);

    // -----------------------------------------------------------------
    // 4) CENTER 10.1" screen (VERIFIED) — integrated in center housing
    // -----------------------------------------------------------------
    // Màn 16:9 (0.240 x 0.135m) âm sát bảng trung tâm: kính → màn → bezel → viền → túi.
    rounded(CenterConsole, M.brushed, 0.252, 0.147, 0.006, 0.010, 0.002, TV_X, TV_Y, TV_Z + 0.002, TV_TILT, TV_YAW, 0, "cabinTVBezel");
    plane(CenterConsole, 0.240, 0.135, tvScreenMat,   TV_X, TV_Y, TV_Z - 0.004, "cabinInfoScreen",      TV_TILT, Math.PI + TV_YAW, 0);
    plane(CenterConsole, 0.246, 0.141, M.screenGlass, TV_X, TV_Y, TV_Z - 0.008, "cabinInfoScreenGlass", TV_TILT, Math.PI + TV_YAW, 0);

    // Hàng công tắc bên dưới màn hình theo mẫu THACO Mobihome 120 (ref1 + ref2):
    // thân nút nhựa đen, chỉ một vạch LED nhỏ tự phát sáng màu trong bóng tối.
    // KHÔNG dùng PointLight/SpotLight cho nút → ánh sáng KHÔNG loang ra táp-lô/xung quanh.
    // Bảng nút cũng nghiêng CÙNG chiều táp-lô (không tạo kệ nhô ra trước)
    const BANK_Y = 1.975, BANK_Z = 6.032, BANK_TILT = 0.10;
    rounded(CenterConsole, M.piano, 0.340, 0.078, 0.042, 0.012, 0.004, TV_X, BANK_Y, BANK_Z + 0.012, BANK_TILT, TV_YAW, 0, "cabinControlBank");
    for (let i = 0; i < 6; i++) {
        const bx = TV_X - 0.135 + i * 0.043;
        rounded(CenterConsole, M.dark, 0.034, 0.030, 0.014, 0.005, 0.002, bx, BANK_Y + 0.002, BANK_Z - 0.008, BANK_TILT, TV_YAW, 0, "cabinRockerBtn" + i);
        // Vạch LED nhỏ NẰM TRÊN MẶT nút theo đúng khung xoay (emissive-only, không chiếu sáng môi trường)
        const ledOff = new THREE.Vector3(0, 0.007, -0.009).applyEuler(new THREE.Euler(BANK_TILT, TV_YAW, 0));
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.002), btnLeds[i]);
        led.position.set(bx + ledOff.x, BANK_Y + 0.002 + ledOff.y, BANK_Z - 0.008 + ledOff.z);
        led.rotation.set(BANK_TILT, TV_YAW, 0);
        led.name = "cabinRockerLed" + i;
        led.updateMatrix(); led.matrixAutoUpdate = false;
        CenterConsole.add(led);
    }
    // Nút ENGINE START/STOP tròn (ref2): đĩa đen + vòng chrome + vạch LED xanh nhỏ
    const SS_X = TV_X + 0.130, SS_Y = BANK_Y + 0.002, SS_Z = BANK_Z - 0.010;
    const startStopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.010, 18), M.dark);
    startStopBtn.rotation.set(Math.PI / 2 + BANK_TILT, TV_YAW, 0);
    startStopBtn.position.set(SS_X, SS_Y, SS_Z);
    startStopBtn.name = "cabinStartStopButton";
    CenterConsole.add(startStopBtn);
    const ssRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0025, 8, 20), M.chrome);
    ssRing.position.set(SS_X, SS_Y, SS_Z - 0.006);
    ssRing.rotation.set(BANK_TILT, TV_YAW, 0);
    ssRing.name = "cabinStartStopRing";
    ssRing.updateMatrix(); ssRing.matrixAutoUpdate = false;
    CenterConsole.add(ssRing);
    const ssLed = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.003, 0.002), btnLedGreen);
    ssLed.position.set(SS_X, SS_Y + 0.010, SS_Z - 0.008);
    ssLed.rotation.set(BANK_TILT, TV_YAW, 0);
    ssLed.name = "cabinStartStopLed";
    ssLed.updateMatrix(); ssLed.matrixAutoUpdate = false;
    CenterConsole.add(ssLed);
    // Hàng công tắc nhỏ thứ 2 ngay dưới bảng nút chính (USB/12V/sương kính — ref1)
    for (let i = 0; i < 4; i++) {
        addRocker(CenterConsole, TV_X - 0.115 + i * 0.055, 1.905, ledCycle[(i + 2) % ledCycle.length], 0.032, 0.018);
    }

    // Cần số đặt trên táp-lô kiểu THACO Mobihome 120 (ref1): đế đen + hộc bạc
    // + rãnh số + cần ngắn + núm bọc da (găm vào phần đáy táp-lô, không lơ lửng).
    rounded(CenterConsole, M.piano, 0.18, 0.048, 0.15, 0.022, 0.004, 0.36, 1.855, 5.905, -0.10, 0, 0, "cabinGearBase");
    rounded(CenterConsole, M.brushed, 0.135, 0.008, 0.105, 0.006, 0.002, 0.36, 1.882, 5.900, -0.10, 0, 0, "cabinGearGate");
    box(CenterConsole, M.dark, 0.024, 0.005, 0.082, 0.36, 1.889, 5.900, -0.10, 0, 0);
    cyl(CenterConsole, M.chrome, 0.010, 0.014, 0.105, 10, 0.36, 1.930, 5.885, -0.28, 0, 0);
    rounded(CenterConsole, M.soft, 0.036, 0.044, 0.036, 0.012, 0.004, 0.36, 1.978, 5.860, -0.28, 0, 0, "cabinGearKnob");
    cyl(CenterConsole, M.chrome, 0.014, 0.014, 0.004, 12, 0.36, 1.996, 5.855, -0.28, 0, 0);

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
        led.position.set(0.325 + i*0.022, 1.885, 5.845);
        led.name = "cabinGearLed" + i;
        CenterConsole.add(led);
    }

    // -----------------------------------------------------------------
    // 5) STEERING — thẳng hàng với ghế/cụm đồng hồ, trục nối chặt vào táp-lô.
    // -----------------------------------------------------------------
    const WHEEL_X = 0.65;      // trùng ghế tài xế (0.65) & tâm cụm đồng hồ
    const WHEEL_Y = 2.20;      // nằm trọn trong khung nhìn sau khi nâng camera (2.66)
    const WHEEL_Z = 5.62;
    const WHEEL_TILT = 0.30;   // ~17°, đỉnh vô lăng nghiêng về kính như ảnh THACO
    const COL_ROT = Math.PI / 2 + WHEEL_TILT; // +Y local → trục (0,-sin,cos)
    const axisY = -Math.sin(WHEEL_TILT), axisZ = Math.cos(WHEEL_TILT);

    // Trục vô lăng: đi từ tâm vô lăng thẳng vào mặt táp-lô (không lơ lửng, không xuyên gauge)
    // Đầu trục DỪNG SAU hub/badge (không nhô ra che logo THACO):
    // center t=0.32, dài 0.52 → đầu trước t=+0.06 (z≈5.68, sau badge z≈5.58).
    const colT = 0.32;
    cyl(SteeringColumn, M.dark, 0.045,0.062,0.52,16,
        WHEEL_X, WHEEL_Y + axisY*colT, WHEEL_Z + axisZ*colT, COL_ROT,0,0);
    // Cao su chụp tại điểm trục xuyên táp-lô (z≈5.93)
    const bootT = 0.45;
    cyl(SteeringColumn, M.rubber, 0.072,0.095,0.08,16,
        WHEEL_X, WHEEL_Y + axisY*bootT, WHEEL_Z + axisZ*bootT, COL_ROT,0,0);

    // (Bỏ cần xi-nhan/gạt nước lồi trước vô lăng theo yêu cầu — không còn thanh lạ)
    const wheel = group(SteeringAssembly, "SteeringWheel");
    wheel.position.set(WHEEL_X, WHEEL_Y, WHEEL_Z);
    wheel.rotation.x = WHEEL_TILT;
    wheel.scale.setScalar(0.92); // Ø ~0.37m, sát vô lăng THACO 380mm
    DriverSection.userData.steeringWheel = wheel;

    // rim (torus) + soft grip thickness
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 32, 64), M.soft);
    rim.name = "steeringRim"; wheel.add(rim);
    const rimInner = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.020, 32, 64), M.dark);
    rimInner.position.z = -0.01; wheel.add(rimInner);

    // hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 32), M.piano);
    hub.rotation.x = Math.PI/2; hub.name="steeringHub"; wheel.add(hub);
    const hubFace = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 32), M.piano);
    hubFace.rotation.x = Math.PI/2; hubFace.position.z = -0.020; wheel.add(hubFace);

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
        b.rotation.x = Math.PI/2; b.position.set(sx, 0.018, -0.026); wheel.add(b);
    }
    // Huy hiệu THACO CHÍNH GIỮA vô lăng, quay mặt về phía người lái (-Z local).
    // Bản cũ đặt ở +Z (mặt lưng) nên bị hubFace che → chỉ thấy đĩa xám trơn.
    const badgeTex = (() => {
        const c = document.createElement("canvas"); c.width = 256; c.height = 256;
        const g = c.getContext("2d");
        g.fillStyle = "#0c0e12"; g.beginPath(); g.arc(128,128,128,0,Math.PI*2); g.fill();
        const chrome = g.createLinearGradient(30,20,226,236);
        chrome.addColorStop(0, "#ffffff"); chrome.addColorStop(0.5, "#dde4ee"); chrome.addColorStop(1, "#f4f8ff");
        g.strokeStyle = chrome; g.lineWidth = 12; g.beginPath(); g.arc(128,128,116,0,Math.PI*2); g.stroke();
        // Biểu tượng "T" cách điệu trong vòng oval của THACO
        g.strokeStyle = chrome; g.lineWidth = 13;
        g.beginPath(); g.ellipse(128, 96, 62, 40, 0, 0, Math.PI*2); g.stroke();
        g.beginPath(); g.moveTo(72, 88); g.lineTo(184, 88); g.stroke();
        g.beginPath(); g.moveTo(128, 88); g.lineTo(128, 146); g.stroke();
        g.fillStyle = chrome; g.font = "bold 48px Arial"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("THACO", 128, 188);
        const t = new THREE.CanvasTexture(c); t.anisotropy = 4; trackTex(t);
        return t;
    })();
    const badgeCore = new THREE.Mesh(new THREE.CircleGeometry(0.056, 32),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: badgeTex,
            emissive: 0xffffff, emissiveMap: badgeTex, emissiveIntensity: 1.2,
            roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide })));
    badgeCore.position.set(0, -0.005, -0.045);
    badgeCore.rotation.y = Math.PI; // hướng mặt logo về phía tài xế
    badgeCore.name = "steeringBadge"; wheel.add(badgeCore);
    const badgeRing = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.003, 8, 28), M.chrome);
    badgeRing.position.copy(badgeCore.position); badgeRing.rotation.set(0, Math.PI, 0);
    badgeRing.name = "steeringBadgeRing"; wheel.add(badgeRing);

    // Không gắn buildDriverHands() lên vô lăng người chơi (4 thanh tay cứng đứng lối).
    // Export buildDriverHands() VẪN giữ nguyên cho bus.js dùng ở xe NPC.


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

    // Bóng nóc cabin (bật/tắt bằng L+5): ánh sáng màu da ấm, chiếu thẳng xuống
    // phủ toàn bộ buồng lái (x ±1.15, z 4.8..6.37, sàn y=FLOOR_Y).
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10, 0, Math.PI*2, 0, Math.PI/2), M.dome);
    dome.position.set(0.15, CEILING_Y - 0.04, 5.25); dome.rotation.x = Math.PI; dome.name = "cabinDomeLight";
    ShellTrim.add(dome);
    const cabinWarmLight = new THREE.SpotLight(0xffd6b3, 0, 7, 1.15, 0.65, 1.0);
    cabinWarmLight.position.set(0, CEILING_Y - 0.06, 5.55);
    cabinWarmLight.target.position.set(0, FLOOR_Y - 0.10, 5.55);
    cabinWarmLight.name = "cabinWarmLed";
    ShellTrim.add(cabinWarmLight);
    ShellTrim.add(cabinWarmLight.target);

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
            cabinWarmLight.intensity = cabin * 18;
            M.clockLit.emissiveIntensity = master ? 2.2 : 0.35;
            M.dome.emissiveIntensity = cabin > 0 ? 0.6 + cabin * 2.4 : 0.08;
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
