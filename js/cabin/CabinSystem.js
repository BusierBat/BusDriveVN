// js/cabin/CabinSystem.js
// Buồng lái THACO Mobihome thế hệ mới — DỰNG LẠI TỪ ĐẦU.
// Không giữ mesh/material của bản cũ. Module này là nguồn duy nhất cho vỏ cabin,
// táp-lô, cụm đồng hồ, vô lăng, hai ghế trước và 5 easter egg phụ xe.
// API public giữ nguyên để bus.js / interior.js / main.js không phải đổi.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FUEL_CAPACITY } from "../economy.js";

export const CABIN_GEOMETRY = Object.freeze({
    NOSE_Z: 6.5500,
    FRONT_Z: 6.4500,
    CABIN_Y: 1.30,
    FLOOR_Y: 1.70,
    CEILING_Y: 3.70,
    WALL_X: 1.20,
    CABIN_END_Z: 5.0,
    WIN_LO_BOT: 1.95,
    WIN_HI_TOP: 3.500,
    DASH_FACE_Z: 6.000
});

const NEON_DEFAULT = "#2fb6ff";
const CLOCK_DEFAULT = "#5cffd6";
// Bóng cabin riêng: màu da/kem ấm, KHÔNG đi theo neon hay đồng hồ LED.
const CABIN_LED_COLOR = "#a8e6cf";   // Màu xanh mát Thaco 2025
// gfedcba: 0,1,2,3,4,5,6,7,8,9
const SEG_MASK = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];

function parseHex(value, fallback) {
    const h = typeof value === "string" ? value.trim().replace(/^#/, "") : "";
    return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h.toLowerCase()}` : fallback;
}

function rgb(hex) {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Chuyển tiếp mượt để lõm táp-lô không tạo cạnh hộp đột ngột. */
function smoothStep(edge0, edge1, value) {
    if (edge1 === edge0) return value >= edge1 ? 1 : 0;
    const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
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

/** Bo góc cho canvas — dùng cho viền màn hình, thanh xăng, card app. */
function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
    return ctx;
}

/** Hộp bo góc thật (góc 2D + bevel 3D) — vendor không có RoundedBoxGeometry. */
function roundedBoxGeometry(w, h, d, r = 0.02, bevel = 0.004) {
    const x = -w / 2, y = -h / 2;
    const rr = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001));
    const b = Math.max(0.0005, Math.min(bevel, d / 2 - 0.0005, rr * 0.6));
    const shape = new THREE.Shape();
    shape.moveTo(x + rr, y);
    shape.lineTo(x + w - rr, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + rr);
    shape.lineTo(x + w, y + h - rr);
    shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    shape.lineTo(x + rr, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - rr);
    shape.lineTo(x, y + rr);
    shape.quadraticCurveTo(x, y, x + rr, y);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.001, d - b * 2),
        bevelEnabled: true,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 2,
        curveSegments: 5,
        steps: 1
    });
    geo.translate(0, 0, -(d / 2 - b));
    geo.computeVertexNormals();
    return geo;
}

/** Chấu vô lăng bo tròn, thu dần từ tâm ra vành — không dùng thanh hộp vuông. */
function steeringSpokeGeometry(inner = 0.052, outer = 0.204, depth = 0.026) {
    const halfIn = 0.050, halfOut = 0.026, r = 0.011;
    const shape = new THREE.Shape();
    shape.moveTo(inner, -halfIn + r);
    shape.lineTo(inner, halfIn - r);
    shape.quadraticCurveTo(inner, halfIn, inner + r, halfIn);
    shape.lineTo(outer - r, halfOut);
    shape.quadraticCurveTo(outer, halfOut, outer, halfOut - r);
    shape.lineTo(outer, -halfOut + r);
    shape.quadraticCurveTo(outer, -halfOut, outer - r, -halfOut);
    shape.lineTo(inner + r, -halfIn);
    shape.quadraticCurveTo(inner, -halfIn, inner, -halfIn + r);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004,
        bevelSegments: 2, curveSegments: 5, steps: 1
    });
    geo.translate(0, 0, -depth / 2);
    geo.computeVertexNormals();
    return geo;
}

/** Nhiễu mịn cố định — không random theo frame, không asset ngoài. */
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

/** Vân nhôm xước ngang cho dải trim táp-lô. */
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

/** Vải ghế xe khách: dệt chéo + hạt mịn. */
function seatFabricTexture() {
    const { ctx, texture } = makeCanvas(64, 64);
    ctx.fillStyle = "#26272e";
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

/** Sổ mở: nhiều dòng chữ thật, không phải ô trống. */
function logbookTexture() {
    const { ctx, texture } = makeCanvas(256, 512);
    ctx.fillStyle = "#ece5d2";
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = "#c8b894"; ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 496);
    ctx.fillStyle = "#3a2f23";
    ctx.font = "bold 30px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.fillText("SO PHU XE", 128, 48);
    ctx.font = "23px Segoe UI, Arial";
    ctx.textAlign = "left";
    const lines = [
        "06:00  Tuy Hoa - dien kiem tra",
        "07:15  Don khach  Phu Yen",
        "08:40  De Ca  nghi 10 phut",
        "10:05  Vung Ro  do xang",
        "11:30  Nha Trang  an trua",
        "13:10  Phan Rang  doi lai",
        "15:20  Phan Thiet  nghi tran",
        "17:45  Dau Giay  sang SG",
        "19:30  Den ben xe (MD/MT)",
        "", "Ghi chu:", "Da doc quy chuan duong"
    ];
    let y = 94;
    for (const line of lines) {
        ctx.fillStyle = line.startsWith("Ghi") ? "#8c3f2f" : "#4b3c2b";
        ctx.fillText(line, 24, y);
        y += 34;
    }
    ctx.strokeStyle = "rgba(90,70,45,0.35)"; ctx.lineWidth = 1;
    for (let yy = 110; yy < 480; yy += 34) {
        ctx.beginPath(); ctx.moveTo(22, yy); ctx.lineTo(234, yy); ctx.stroke();
    }
    return texture;
}

/** Giấy ghi đúng chữ "trust me bro" — easter egg thứ 5. */
function trustNoteTexture() {
    const { ctx, texture } = makeCanvas(256, 128);
    ctx.fillStyle = "#f3ead5";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#c9b99a"; ctx.lineWidth = 3;
    ctx.strokeRect(5, 5, 246, 118);
    ctx.fillStyle = "#2c241b";
    ctx.font = "bold 44px Comic Sans MS, Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.fillText("trust me bro", 128, 66);
    ctx.font = "18px Segoe UI, Arial";
    ctx.fillStyle = "#6b5840";
    ctx.fillText("PentiumStudio - nho doc ky luong", 128, 98);
    return texture;
}

/** Mặt đồng hồ có vạch + số thật. Canvas được lật lại vì CircleGeometry bị quay 180°. */
function gaugeDialTexture(label, unit, max, segments, decimals = 0) {
    const { ctx, texture } = makeCanvas(256, 256, 4);
    const c = 128, R = 118;
    const point = (frac, radius) => {
        // Kim quay 2.35 -> -2.35 rad; đổi sang tọa độ canvas (y hướng xuống).
        const th = 2.35 - frac * 4.70;
        return [c - Math.sin(th) * radius, c - Math.cos(th) * radius];
    };
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(c, c, 18, c, c, R);
    g.addColorStop(0, "#17263a");
    g.addColorStop(0.68, "#0b1421");
    g.addColorStop(1, "#05080e");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(180,205,230,0.30)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c, R - 3, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = "rgba(47,182,255,0.32)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
        const [x, y] = point(i / 100, R - 12);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i <= segments * 5; i++) {
        const major = i % 5 === 0;
        const [x1, y1] = point(i / (segments * 5), R - (major ? 25 : 19));
        const [x2, y2] = point(i / (segments * 5), R - 6);
        ctx.strokeStyle = major ? "rgba(232,243,255,0.92)" : "rgba(165,190,215,0.46)";
        ctx.lineWidth = major ? 2.5 : 1;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 17px Consolas, monospace";
    ctx.fillStyle = "#e8f3ff";
    for (let i = 0; i <= segments; i++) {
        const [x, y] = point(i / segments, R - 44);
        const value = max * (i / segments);
        ctx.fillText(decimals ? value.toFixed(decimals) : String(Math.round(value)), x, y);
    }
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 13px Segoe UI, Arial";
    ctx.fillStyle = "#a8bed4";
    ctx.fillText(label, c, c + 62);
    ctx.font = "10px Arial";
    ctx.fillStyle = "#708ba6";
    ctx.fillText(unit, c, c + 81);

    // face.rotation.y = PI lật ngang UV; đảo lại để chữ không bị mirror.
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.repeat.x = -1;
    texture.offset.x = 1;
    return texture;
}

/** Màn hình điện thoại: lock screen tối, icon sáng để nhận diện là phone thật. */
function phoneScreenTexture() {
    const { ctx, texture } = makeCanvas(128, 256);
    ctx.fillStyle = "#05070d";
    ctx.fillRect(0, 0, 128, 256);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "bold 42px Segoe UI, Arial";
    ctx.fillText("11:11", 64, 54);
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.font = "15px Segoe UI, Arial";
    ctx.fillText("PentiumStudio", 64, 76);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(10, 90, 108, 1);
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
            const x = 16 + col * 52, y = 104 + row * 48;
            ctx.strokeStyle = "rgba(255,255,255,0.78)";
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, 34, 34);
            ctx.fillStyle = "rgba(255,255,255,0.34)";
            ctx.fillRect(x + 7, y + 7, 20, 20);
        }
    }
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(18, 232, 92, 3);
    return texture;
}

/** Gom box/cylinder/torus theo material -> 1 mesh/material. Dựng 1 lần lúc tạo cabin. */
class CabinBucket {
    constructor(group) {
        this.group = group;
        this.byMaterial = new Map();
    }

    push(mat, geo, x, y, z, rx, ry, rz) {
        if (!this.group || !mat) return;
        if (rx) geo.rotateX(rx);
        if (ry) geo.rotateY(ry);
        if (rz) geo.rotateZ(rz);
        geo.translate(x, y, z);
        let arr = this.byMaterial.get(mat);
        if (!arr) { arr = []; this.byMaterial.set(mat, arr); }
        arr.push(geo);
    }

    box(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
        this.push(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    }

    cyl(mat, rTop, rBottom, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) {
        this.push(mat, new THREE.CylinderGeometry(rTop, rBottom, h, seg), x, y, z, rx, ry, rz);
    }

    torus(mat, radius, tube, radial, tubular, x, y, z, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) {
        this.push(mat, new THREE.TorusGeometry(radius, tube, radial, tubular, arc), x, y, z, rx, ry, rz);
    }

    ring(mat, inner, outer, seg, x, y, z, rx = 0, ry = 0, rz = 0) {
        this.push(mat, new THREE.RingGeometry(inner, outer, seg), x, y, z, rx, ry, rz);
    }

    flush() {
        for (const [mat, parts] of this.byMaterial) {
            if (!parts.length) continue;
            const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
            if (parts.length > 1) for (const g of parts) g.dispose();
            if (!merged) continue;
            const mesh = new THREE.Mesh(merged, mat);
            mesh.name = `cabinShell_${this.group.name || "part"}`;
            mesh.updateMatrix();
            mesh.matrixAutoUpdate = false;
            this.group.add(mesh);
        }
        this.byMaterial.clear();
    }
}

/** Tay tài xế 9h/3h cho xe người chơi và NPC — giữ chữ ký cũ, dựng lại shape. */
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
        const palm = new THREE.Mesh(palmGeo, glove);
        palm.scale.set(0.95, 0.72, 0.62);
        palm.position.set(s * 0.205, 0, 0.008);
        hands.add(palm);

        const thumb = new THREE.Mesh(thumbGeo, glove);
        thumb.position.set(s * 0.188, 0.018, 0.036);
        hands.add(thumb);

        const fore = new THREE.Mesh(foreGeo, glove);
        fore.rotation.x = -0.35;
        fore.rotation.z = s * 0.18;
        fore.position.set(s * 0.217, -0.115, -0.055);
        hands.add(fore);

        const upper = new THREE.Mesh(upperGeo, cuff);
        upper.rotation.x = -0.5;
        upper.rotation.z = s * 0.25;
        upper.position.set(s * 0.232, -0.29, -0.14);
        hands.add(upper);
    }
    return hands;
}

export function createDriverCabin(groups) {
    const Dashboard = groups?.Dashboard || new THREE.Group();
    const DriverArea = groups?.DriverArea || new THREE.Group();
    const Windows = groups?.Windows || new THREE.Group();
    const BodyShell = groups?.BodyShell || new THREE.Group();

    // Cây nhóm có ý nghĩa nhưng VẪN nằm trong 4 nhóm cũ của interior.js —
    // bus.js/interior.js/main.js không phải đổi đường dẫn hay API.
    const group = (parent, name) => {
        const g = new THREE.Group();
        g.name = name;
        parent.add(g);
        return g;
    };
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

    const {
        NOSE_Z, FRONT_Z, CABIN_Y, CEILING_Y, WALL_X,
        CABIN_END_Z, WIN_LO_BOT, WIN_HI_TOP, DASH_FACE_Z
    } = CABIN_GEOMETRY;

    // ---- Canvas dùng lại: cụm đồng hồ, màn trung tâm/hành khách, sổ, giấy ----
    // makeCanvas trả {canvas,ctx,texture}; 3 hàm tiện ích kia trả thẳng texture.
    // Chuẩn hóa về cùng shape để mọi screens.*.texture đều hợp lệ (kẻo warn texture rỗng
    // và dispose() gọi .dispose() trên undefined khi đổi cấu hình nội thất).
    // Cluster canvas 512×300 khớp tỉ lệ mặt 0.180×0.105 (256×96 bị ép dọc trước đây).
    // TV 960×560 khớp khung ngang 0.396×0.231 (cùng tỉ lệ 1.714), nét khi zoom/nghiêng.
    const screens = {
        cluster: makeCanvas(512, 300, 8),
        tv: makeCanvas(960, 560, 8),
        logbook: { texture: logbookTexture() },
        note: { texture: trustNoteTexture() },
        phone: { texture: phoneScreenTexture() }
    };
    const dialRpm = trackTex(gaugeDialTexture("RPM", "x1000 r/min", 5, 5));
    const dialSpeed = trackTex(gaugeDialTexture("TOC DO", "km/h", 120, 6));
    for (const key of ["cluster", "tv", "logbook", "note", "phone"]) trackTex(screens[key].texture);

    const softMap = trackTex(grainTexture("#15161c", "rgba(255,255,255,0.045)", "rgba(0,0,0,0.16)", 3171));
    const carbonMap = trackTex(grainTexture("#0c0d12", "rgba(120,140,170,0.10)", "rgba(0,0,0,0.22)", 9117, 3, 3));
    const seatMap = trackTex(seatFabricTexture());
    const brushMap = trackTex(brushedTexture());

    const M = {
        shell: trackMat(new THREE.MeshStandardMaterial({ color: 0x32343c, roughness: 0.84 })),
        // Nhấc sáng nhẹ bằng emissive để chi tiết vẫn đọc được khi game tối,
        // không đụng vào hệ thống lighting ngoài cabin.
        soft: trackMat(new THREE.MeshStandardMaterial({
            color: 0x1b1d24, map: softMap, emissive: 0x090c12, emissiveIntensity: 0.24,
            roughness: 0.92, metalness: 0.02
        })),
        softTop: trackMat(new THREE.MeshStandardMaterial({
            color: 0x23252d, map: softMap, emissive: 0x0a0e16, emissiveIntensity: 0.30,
            roughness: 0.88
        })),
        piano: trackMat(new THREE.MeshStandardMaterial({
            color: 0x0a0a12, emissive: 0x05060b, emissiveIntensity: 0.20,
            roughness: 0.20, metalness: 0.30
        })),
        carbon: trackMat(new THREE.MeshStandardMaterial({ color: 0x14161d, map: carbonMap, roughness: 0.43, metalness: 0.18 })),
        dark: trackMat(new THREE.MeshStandardMaterial({ color: 0x0d0d14, roughness: 0.76 })),
        vent: trackMat(new THREE.MeshStandardMaterial({ color: 0x07070d, roughness: 0.65 })),
        brushed: trackMat(new THREE.MeshStandardMaterial({ color: 0xc3cad4, map: brushMap, roughness: 0.30, metalness: 0.76 })),
        chrome: trackMat(new THREE.MeshStandardMaterial({ color: 0xd9dee7, roughness: 0.22, metalness: 0.88 })),
        // Kính cabin là lớp phủ tối dùng để nhìn ra ngoài, không có bóng gương
        // nào đáng kể ở opacity 0.26. MeshStandardMaterial bắt 3 mặt kính lớn
        // (kính lái + 2 kính bên) chạy toàn bộ vòng lặp PointLight cho mỗi
        // fragment -> đo được tốn ~4.7 FPS trên iGPU N5000. Đổi sang Basic giữ
        // nguyên màu/độ trong suốt, chỉ bỏ phần chiếu sáng vô nghĩa.
        glass: trackMat(new THREE.MeshBasicMaterial({
            color: 0x17283a, transparent: true, opacity: 0.26,
            depthWrite: false, side: THREE.DoubleSide
        })),
        // Viền sáng mềm quanh đồng hồ/TV/chân ga — Basic để không bị tối trong cabin.
        ambient: trackMat(new THREE.MeshBasicMaterial({
            color: new THREE.Color(NEON_DEFAULT), transparent: true, opacity: 0.14,
            depthWrite: false, toneMapped: false, side: THREE.DoubleSide
        })),
        accent: trackMat(new THREE.MeshStandardMaterial({
            color: new THREE.Color(NEON_DEFAULT), emissive: new THREE.Color(NEON_DEFAULT),
            emissiveIntensity: 1.4, roughness: 0.35
        })),
        led: trackMat(new THREE.MeshStandardMaterial({
            color: 0x06182b, emissive: new THREE.Color(NEON_DEFAULT), emissiveIntensity: 4.6
        })),
        cabinLed: trackMat(new THREE.MeshStandardMaterial({
            color: new THREE.Color(CABIN_LED_COLOR), emissive: new THREE.Color(CABIN_LED_COLOR),
            emissiveIntensity: 0
        })),
        clusterGlow: trackMat(new THREE.MeshStandardMaterial({
            color: 0x050509, emissive: new THREE.Color(NEON_DEFAULT), emissiveIntensity: 1.3, roughness: 0.30
        })),
        gaugeFace: trackMat(new THREE.MeshStandardMaterial({
            color: 0x1e2733, emissive: 0x123a52, emissiveIntensity: 1.1, roughness: 0.55
        })),
        needle: trackMat(new THREE.MeshStandardMaterial({
            color: new THREE.Color(NEON_DEFAULT), emissive: new THREE.Color(NEON_DEFAULT),
            emissiveIntensity: 1.1, roughness: 0.42
        })),
        danger: trackMat(new THREE.MeshStandardMaterial({ color: 0xff4a3a, emissive: 0xff2a1a, emissiveIntensity: 1.2 })),
        tick: trackMat(new THREE.MeshStandardMaterial({
            color: 0xd6e3f0, emissive: 0x2fb6ff, emissiveIntensity: 0.35, roughness: 0.55
        })),
        seat: trackMat(new THREE.MeshStandardMaterial({
            color: 0x2a2b34, map: seatMap, emissive: 0x08090e, emissiveIntensity: 0.15, roughness: 0.94
        })),
        seatDark: trackMat(new THREE.MeshStandardMaterial({
            color: 0x191b22, map: seatMap, emissive: 0x06070b, emissiveIntensity: 0.12, roughness: 0.95
        })),
        stitch: trackMat(new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.82 })),
        belt: trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.96 })),
        rubber: trackMat(new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.99 })),
        dome: trackMat(new THREE.MeshStandardMaterial({
            color: 0xfff0c8, emissive: 0xffd98a, emissiveIntensity: 1.3, roughness: 0.42
        })),
        clockLit: trackMat(new THREE.MeshStandardMaterial({
            color: new THREE.Color(CLOCK_DEFAULT), emissive: new THREE.Color(CLOCK_DEFAULT),
            emissiveIntensity: 2.6, roughness: 0.35
        })),
        clockDim: trackMat(new THREE.MeshStandardMaterial({
            color: 0x07110f, emissive: 0x0b2c26, emissiveIntensity: 0.35, roughness: 0.55
        })),
        phone: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1d27, roughness: 0.34, metalness: 0.26 })),
        phoneScreen: trackMat(new THREE.MeshBasicMaterial({
            map: screens.phone.texture, color: new THREE.Color(NEON_DEFAULT),
            side: THREE.DoubleSide, toneMapped: false
        })),
        // Kính mỏng phủ màn hình: trong suốt, không làm mờ chữ/BSOD.
        screenGlass: trackMat(new THREE.MeshStandardMaterial({
            color: 0x9ec8e8, transparent: true, opacity: 0.08, roughness: 0.04,
            metalness: 0.10, depthWrite: false, side: THREE.DoubleSide
        })),
        paper: trackMat(new THREE.MeshStandardMaterial({ color: 0xeee6d2, roughness: 0.96 })),
        bookCover: trackMat(new THREE.MeshStandardMaterial({ color: 0x29242a, roughness: 0.86 })),
        pen: trackMat(new THREE.MeshStandardMaterial({ color: 0x2b2e38, roughness: 0.38, metalness: 0.48 }))
    };

    const rubikColors = ["#eef2f4", "#ffd23f", "#e8413a", "#2fb6ff", "#39c46b", "#ff9f1c"]
        .map((c) => trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.46, metalness: 0.05 })));

    const screenMat = (tex) => trackMat(new THREE.MeshBasicMaterial({
        map: tex, side: THREE.DoubleSide, toneMapped: false
    }));
    const clusterScreenMat = screenMat(screens.cluster.texture);
    const tvScreenMat = screenMat(screens.tv.texture);
    const logbookMat = screenMat(screens.logbook.texture);
    const noteMat = screenMat(screens.note.texture);

    const buckets = new Map();
    const bucket = (group) => {
        if (!group) return null;
        if (!buckets.has(group)) buckets.set(group, new CabinBucket(group));
        return buckets.get(group);
    };
    const box = (group, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
        bucket(group)?.box(mat, w, h, d, x, y, z, rx, ry, rz);
    const cyl = (group, mat, rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) =>
        bucket(group)?.cyl(mat, rt, rb, h, seg, x, y, z, rx, ry, rz);
    const torus = (group, mat, r, tube, radial, tubular, x, y, z, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) =>
        bucket(group)?.torus(mat, r, tube, radial, tubular, x, y, z, rx, ry, rz, arc);

    const plane = (group, w, h, mat, x, y, z, name = "", rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        m.name = name;
        m.updateMatrix();
        m.matrixAutoUpdate = false;
        group?.add(m);
        return m;
    };

    /** Thanh nối 2 điểm — dây đai, gương, cần chỉnh. */
    const rod = (group, mat, a, b, radius = 0.008) => {
        const dir = new THREE.Vector3().subVectors(b, a);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 8), mat);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group?.add(m);
        return m;
    };

    /** Dải sáng trang trí — tắt raycast để không chắn màn hình/đồng hồ khi test. */
    const glowStrip = (group, w, h, d, x, y, z, name, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.ambient);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        m.name = name;
        m.raycast = () => {};
        group?.add(m);
        return m;
    };

    /** Mesh bo góc đứng riêng — không gộp bucket để giữ bevel/UV nguyên vẹn. */
    const roundedBox = (group, mat, w, h, d, r, bevel, x, y, z, rx = 0, ry = 0, rz = 0, name = "") => {
        const m = new THREE.Mesh(roundedBoxGeometry(w, h, d, r, bevel), mat);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        m.name = name;
        m.updateMatrix();
        m.matrixAutoUpdate = false;
        group?.add(m);
        return m;
    };

    /**
     * Dải táp-lô cong: mặt cong thật, không phải hộp bo góc.
     * recesses: các vùng lõm được tạo TRỰC TIẾP trên dải bằng cách kéo vertex về sau.
     * Đây là một phần của táp-lô, không phải hộp/bệ đặt lên trên táp-lô.
     */
    const curvedBand = (group, mat, radius, height, faceZ, y, name, recesses = null) => {
        const halfWidth = 1.13;
        const alpha = Math.asin(halfWidth / radius);
        // Chỉ dải có hốc lõm cần lưới dày để biến dạng mượt; dải trim mỏng giữ
        // nguyên 32×1 như cũ (đỡ tốn vertex trên máy yếu).
        const hasRecess = !!(recesses && recesses.length);
        const geo = new THREE.CylinderGeometry(
            radius, radius, height,
            hasRecess ? 48 : 32, hasRecess ? 12 : 1,
            true, Math.PI - alpha, alpha * 2
        );
        const centerZ = faceZ + radius;
        if (hasRecess) {
            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const wy = pos.getY(i) + y;
                for (const r of recesses) {
                    const wx = smoothStep(r.x0 - r.fx, r.x0, x) * (1 - smoothStep(r.x1, r.x1 + r.fx, x));
                    const wyWeight = smoothStep(r.y0 - r.fy, r.y0, wy) * (1 - smoothStep(r.y1, r.y1 + r.fy, wy));
                    const w = wx * wyWeight;
                    if (w <= 0) continue;
                    const targetZ = r.z - centerZ;
                    pos.setZ(i, pos.getZ(i) + (targetZ - pos.getZ(i)) * w);
                }
            }
            pos.needsUpdate = true;
            geo.computeVertexNormals();
        }
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, y, centerZ);
        mesh.name = name;
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
        return mesh;
    };

    // -------------------------------------------------------------------
    // 1) VỎ + KÍNH BUỒNG LÁI (cửa lên xe vẫn là aperture bên -x)
    // -------------------------------------------------------------------
    plane(Windows, 2.04, 1.44, M.glass, 0, 2.96, FRONT_Z - 0.008, "cabinWindshield");
    // +x = trái xe: kính cố định cạnh tài xế. -x = cửa lên xe, không dựng kính tĩnh.
    plane(Windows, 0.60, 0.56, M.glass, WALL_X + 0.012, 2.66, 5.48, "cabinDriverWindow", 0, -Math.PI / 2);
    plane(Windows, 0.44, 0.60, M.glass, WALL_X + 0.012, 3.10, 5.62, "cabinDriverUpperWindow", 0, -Math.PI / 2);

    box(BodyShell, M.shell, 0.045, 1.52, 0.055, WALL_X, 2.72, 5.48);
    box(BodyShell, M.shell, 0.62, 0.045, 0.055, WALL_X, 1.94, 5.48);
    box(BodyShell, M.shell, 0.62, 0.045, 0.055, WALL_X, 3.50, 5.48);
    box(BodyShell, M.shell, 0.045, 1.80, 0.055, WALL_X, 2.94, 5.82);
    box(BodyShell, M.shell, 0.70, 0.045, 0.055, 0.72, 3.66, FRONT_Z - 0.02);
    box(BodyShell, M.shell, 0.055, 0.07, 0.055, 0.72, 2.22, FRONT_Z - 0.02);
    // Trụ kính bo tròn thay vì cọc vuông — cảm giác cabin xe khách hiện đại.
    for (const px of [-1.07, 1.07]) cyl(BodyShell, M.shell, 0.056, 0.056, 1.48, 14, px, 2.94, FRONT_Z - 0.02);
    box(BodyShell, M.shell, 2.30, 0.045, NOSE_Z - 5.74, 0, CEILING_Y + 0.02, (5.74 + NOSE_Z) / 2);

    // Không dựng vách sau buồng lái: khoang khách và cabin thông nhau hoàn toàn.
    // Chỉ giữ sàn/ốp dưới kính — mọi thứ tại CABIN_END_Z đều là sàn, không chắn tầm nhìn.
    box(BodyShell, M.rubber, 2.28, 0.018, NOSE_Z - CABIN_END_Z, 0, CABIN_Y + 0.009, (CABIN_END_Z + NOSE_Z) / 2);
    box(BodyShell, M.shell, 0.045, WIN_LO_BOT - CABIN_Y, NOSE_Z - 5.70, WALL_X,
        (CABIN_Y + WIN_LO_BOT) / 2, (5.70 + NOSE_Z) / 2);
    box(BodyShell, M.shell, 0.045, CEILING_Y - WIN_HI_TOP, NOSE_Z - 5.80, WALL_X,
        (WIN_HI_TOP + CEILING_Y) / 2, (5.80 + NOSE_Z) / 2);
    box(BodyShell, M.shell, 0.045, WIN_LO_BOT - CABIN_Y, 5.139 - CABIN_END_Z, -WALL_X,
        (CABIN_Y + WIN_LO_BOT) / 2, (CABIN_END_Z + 5.139) / 2);
    box(BodyShell, M.shell, 0.045, CEILING_Y - 2.749, NOSE_Z - 6.189, -WALL_X,
        (2.749 + CEILING_Y) / 2, (6.189 + NOSE_Z) / 2);
    // Gioăng cao su quanh kính/trụ — bo nhẹ, không làm cạnh nhựa cắt ngang.
    // Tắt raycast để phần trang trí không chắn kính hay màn hình khi test.
    for (const [gy, gh] of [[WIN_LO_BOT, 0.026], [WIN_HI_TOP, 0.026]]) {
        const gasket = roundedBox(ShellTrim, M.rubber, 2.08, gh, 0.030, 0.010, 0.003,
            0, gy, FRONT_Z - 0.032, 0, 0, 0, "cabinWindshieldGasket");
        gasket.raycast = () => {};
    }
    for (const px of [-1.07, 1.07]) {
        const pillarSeal = roundedBox(ShellTrim, M.rubber, 0.020, 1.42, 0.026, 0.008, 0.003,
            px, 2.94, FRONT_Z - 0.048, 0, 0, 0, "cabinPillarRubberSeal");
        pillarSeal.raycast = () => {};
    }
    const windowSeal = roundedBox(ShellTrim, M.rubber, 0.018, 0.026, 0.60, 0.008, 0.003,
        WALL_X + 0.014, WIN_LO_BOT, 5.48, 0, 0, 0, "cabinDriverWindowSeal");
    windowSeal.raycast = () => {};

    // Ốp cửa + gờ bo mềm riêng bên TÀI XẾ (+x). Bên phụ xe (-x) là cửa lên,
    // tuyệt đối không dựng thêm panel để giữ nguyên aperture/hốc đồ hiện có.
    const DriverSurround = group(BodyShell, "CabinDriverSurround");
    // Tấm ốp cửa dưới kính tài xế: bo góc thay cho khoảng trống tối giữa sàn và kính.
    const driverDoorCard = roundedBox(DriverSurround, M.soft, 0.030, 0.52, 0.96, 0.040, 0.006,
        WALL_X - 0.028, 1.660, 5.350, 0, 0, 0, "cabinDriverDoorCard");
    driverDoorCard.raycast = () => {};
    // Gờ cửa sổ + tay vịn bo tròn, nhô nhẹ vào trong để ôm khu tài xế.
    const driverWindowSill = roundedBox(DriverSurround, M.softTop, 0.075, 0.040, 0.98, 0.018, 0.004,
        WALL_X - 0.030, 1.900, 5.350, 0, 0, 0, "cabinDriverWindowSill");
    driverWindowSill.raycast = () => {};
    const driverArmrest = roundedBox(DriverSurround, M.soft, 0.115, 0.055, 0.38, 0.025, 0.004,
        WALL_X - 0.080, 1.800, 5.400, 0, 0, 0, "cabinDriverArmrest");
    driverArmrest.raycast = () => {};
    const driverDoorPull = roundedBox(DriverSurround, M.brushed, 0.022, 0.028, 0.18, 0.010, 0.003,
        WALL_X - 0.055, 1.860, 5.620, 0, 0, 0, "cabinDriverDoorPull");
    driverDoorPull.raycast = () => {};
    const driverDoorPocket = roundedBox(DriverSurround, M.piano, 0.045, 0.14, 0.50, 0.025, 0.004,
        WALL_X - 0.050, 1.500, 5.280, 0, 0, 0, "cabinDriverDoorPocket");
    driverDoorPocket.raycast = () => {};
    // Bọc mềm trụ A và giáp lai nóc phía tài xế — bo tròn thay vì cạnh nhựa trơ.
    const driverPillarPad = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 1.30, 14), M.soft);
    driverPillarPad.name = "cabinDriverPillarPad";
    driverPillarPad.position.set(1.07, 2.94, FRONT_Z - 0.02);
    driverPillarPad.raycast = () => {};
    DriverSurround.add(driverPillarPad);
    const driverHeaderPad = roundedBox(DriverSurround, M.softTop, 0.060, 0.050, 0.98, 0.020, 0.004,
        WALL_X - 0.055, 3.490, 5.350, 0, 0, 0, "cabinDriverHeaderPad");
    driverHeaderPad.raycast = () => {};

    // -------------------------------------------------------------------
    // 2) DASHBOARD WRAPAROUND COCKPIT THACO MOBIHOME 120 — bo cong ôm ghế lái
    // -------------------------------------------------------------------
    // Dùng curvedBand có sẵn: dải táp-lô là mặt cong thật quanh trục y, hai đầu
    // lùi về phía kính. Vỏ cứng, pad mềm và dải trim cùng bo; thiết bị nằm trong
    // hốc lõm tạo trực tiếp trên pad — không dựng hộp rời rồi gọi là tích hợp.
const DASH_RECESS_Z = DASH_FACE_Z + 0.105;   // 6.005: đáy lõm, sau mặt thiết bị
    const DASH_PAD_Z = DASH_FACE_Z - 0.025;      // 5.875: mặt pad trước tài xế
    const DASH_SHELL_Z = DASH_RECESS_Z + 0.018;  // 6.023: vỏ cứng phía sau
    const DASH_RADIUS = 3.25;                    // bo rõ hơn, xoáy ôm ghế lái THACO Mobihome 120
    const DASH_TILT = 0.10;                      // mặt điều khiển nhẹ nghiêng ~5.7° (tính rad)
    const DASH_FACE_Y_TOP = 2.50;
    const DASH_FACE_Y_BOT = 1.68;
    // Một vùng lõm duy nhất trùm toàn bộ thiết bị (đồng hồ + TV + nút). Đáy lõm
    // phẳng ở z=6.005 song song mặt thiết bị, nên không cái nào bị pad che; pad
    // chỉ còn viền trên/dưới và hai đầu bo cong -> đúng kiểu ốp táp-lô THACO.
const DASH_RECESSES = [
        { x0: -0.20, x1: 1.15, fx: 0.04, y0: 1.98, y1: 2.38, fy: 0.03, z: DASH_RECESS_Z }
    ];
    // Độ nghiêng do mặt thiết bị, ốp trên và cụm nút đảm nhiệm.
    // curvedBand radius increased for better wraparound; recesses tighter to pad edge.
    curvedBand(DashboardUpper, M.softTop, DASH_RADIUS, 0.62,
        DASH_PAD_Z, 2.18, "cabinDashTopPad", DASH_RECESSES);
    curvedBand(DashboardLower, M.piano, DASH_RADIUS, 0.25,
        DASH_PAD_Z - 0.030, 1.82, "cabinDashLowerPad");
    // 2.1) Vỏ cứng bo cong phía sau pad: tạo chiều sâu thực cho cockpit, nằm
    //      trong khoang táp-lô (z ~6.03–6.28) — không ôm nhóm khoang hành khách.
    //        Shell spanning from y=1.68 to y=2.50, z=6.023 top edge
    const dashShell = curvedBand(DashboardUpper, M.carbon, DASH_RADIUS + 0.07,
        DASH_FACE_Y_TOP - DASH_FACE_Y_BOT, DASH_SHELL_Z,
        (DASH_FACE_Y_TOP + DASH_FACE_Y_BOT) / 2, "cabinDashWrapShell");

    // 2.2) Bềnh ôm phía tài xế (+x): nối táp-lô với cột A, bo mềm, nằm DƯỚI cửa
    // gió để không che cửa gió/cụm đồng hồ.
    roundedBox(DashboardUpper, M.soft, 0.10, 0.36, 0.30, 0.030, 0.005,
        1.06, 2.02, DASH_PAD_Z + 0.03, 0, -0.38, 0, "cabinDashDriverWrap");

    // 2.3) Dải trim chạy trên viền pad phía trên thiết bị (không cắt ngang mặt
    //      đồng hồ/TV): pad cao 1.86–2.44, hốc lõm 1.96–2.40.
    curvedBand(DashboardUpper, M.brushed, DASH_RADIUS + 0.20, 0.014,
        DASH_PAD_Z - 0.005, 2.421, "cabinDashBrushedSweep");
    curvedBand(DashboardUpper, M.accent, DASH_RADIUS + 0.10, 0.006,
        DASH_PAD_Z - 0.003, 2.409, "cabinDashNeonSweep");
    cyl(DashboardUpper, M.softTop, 0.050, 0.050, 2.26, 16, 0, 2.442, DASH_PAD_Z + 0.06, 0, 0, Math.PI / 2);
    cyl(DashboardLower, M.piano, 0.034, 0.034, 2.26, 14, 0, 1.690, DASH_PAD_Z - 0.033, 0, 0, Math.PI / 2);
    glowStrip(DashboardLower, 2.20, 0.004, 0.010, 0, 1.715, DASH_PAD_Z - 0.041, "cabinDashAmbientLower");
    // Mặt trên bo mềm, nằm trên mép pad, lùi sau để không cắn màn hình.
    roundedBox(DashboardUpper, M.softTop, 2.18, 0.048, 0.08, 0.020, 0.005,
        0, 2.462, DASH_PAD_Z + 0.02, 0, 0, 0, "cabinDashUpperCap");
    // Mặt trước tách 2 vùng nghiêng + bệ gối dưới vô lăng; chân ga vẫn hở.
    roundedBox(DashboardLower, M.soft, 0.66, 0.20, 0.06, 0.035, 0.006,
        -0.56, 1.94, DASH_PAD_Z - 0.08, DASH_TILT * 0.4, 0, -0.12, "cabinDashLowerLeftPanel");
    roundedBox(DashboardLower, M.soft, 0.66, 0.20, 0.06, 0.035, 0.006,
        0.56, 1.94, DASH_PAD_Z - 0.08, DASH_TILT * 0.4, 0, 0.12, "cabinDashLowerRightPanel");
    roundedBox(DashboardLower, M.softTop, 0.42, 0.18, 0.10, 0.035, 0.006,
        0.65, 1.86, DASH_PAD_Z - 0.05, DASH_TILT * 0.3, 0, 0, "cabinDriverKneeBolster");
    // Phụ xe (-x): ĐÃ XÓA bệ tựa tay / bàn theo yêu cầu. Easter egg giữ nguyên vị trí.
    box(DashboardMain, M.piano, 2.26, 0.32, 0.05, 0, 1.70, FRONT_Z - 0.48);
    for (const ex of [-1.115, 1.115]) box(DashboardLower, M.dark, 0.045, 0.62, 0.86, ex, 1.97, 5.55);

    // Mặt thiết bị nằm trong hốc lõm của pad nghiêng (trước đáy lõm ~2.5cm).
    const faceZ = DASH_RECESS_Z - 0.025;   // 5.980
    // Camera ghế lái ở y≈2.56: 2.17 giữ số đọc được mà vẫn sát vô lăng.
    const clusterY = 2.17;

    // Đồng hồ tròn thật: 2 vòng, kim riêng; màn số nằm giữa.
    const makeGauge = (cx, r, dialTex) => {
        const pivot = new THREE.Group();
        pivot.position.set(cx, clusterY, faceZ);
        DriverSection.add(pivot);
        const faceMat = trackMat(new THREE.MeshBasicMaterial({ map: dialTex, toneMapped: false }));
        const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), faceMat);
        face.name = `cabinGaugeFace_${cx < 0.6 ? "Rpm" : "Speed"}`;
        // Camera đứng ở -z: mặt số phải ở SAU, kim/viền/kính ở TRƯỚC.
        // Bản cũ đặt mặt số z=0.001 rồi giấu kim ở z=0.011 → kim không bao giờ thấy.
        face.position.z = 0.012;
        face.rotation.y = Math.PI;  // mặt đồng hồ hướng về phía tài xế (-z)
        pivot.add(face);
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 10, 36), M.chrome);
        bezel.position.z = 0.004;
        pivot.add(bezel);
        const glowRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, 0.003, 8, 32), M.accent);
        glowRing.position.z = 0.002;
        pivot.add(glowRing);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(r * 0.80, 0.0025, 8, 32), M.tick);
        inner.position.z = 0.000;
        pivot.add(inner);

        const marks = new CabinBucket(pivot);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            marks.box(i >= 9 ? M.danger : M.tick, 0.004, i % 3 === 0 ? 0.021 : 0.012, 0.003,
                Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84, -0.001, 0, 0, -a);
        }
        marks.flush();

        const needlePivot = new THREE.Group();
        needlePivot.position.z = -0.004;
        pivot.add(needlePivot);
        const needleGeo = new THREE.BoxGeometry(0.009, r * 0.76, 0.004);
        needleGeo.translate(0, r * 0.38, 0);
        needlePivot.add(new THREE.Mesh(needleGeo, M.needle));
        const hub = new THREE.Mesh(new THREE.CircleGeometry(0.011, 16), M.chrome);
        hub.position.z = -0.006;
        hub.rotation.y = Math.PI;
        pivot.add(hub);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(r * 0.97, 32), M.screenGlass);
        glass.position.z = -0.010;
        glass.rotation.y = Math.PI;
        pivot.add(glass);
        // Mọi lớp phủ chỉ để nhìn; raycast vẫn xuyên tới mặt số thật.
        pivot.traverse((o) => { if (o.isMesh && o !== face) o.raycast = () => {}; });
        return needlePivot;
    };
    const rpmNeedle = makeGauge(0.46, 0.112, dialRpm);
    const speedNeedle = makeGauge(0.86, 0.112, dialSpeed);

    // Màn số giữa 2 vòng — số liệu lấy từ setTelemetry. Tách gauge rộng ra để
    // phóng màn số/thanh xăng mà không đè lên kim của hai đồng hồ tròn.
    box(DriverSection, M.clusterGlow, 0.195, 0.105, 0.008, 0.66, clusterY - 0.055, faceZ + 0.022);
    // Màn nằm trước mắt tài xế (z nhỏ hơn faceZ) nên phải quay mặt về -Z;
    // để nguyên mặt +Z thì DoubleSide vẫn hiện nhưng UV bị gương chữ.
    plane(DriverSection, 0.180, 0.105, clusterScreenMat, 0.66, clusterY - 0.055, faceZ,
        "cabinClusterScreen", 0, Math.PI);
    const clusterGlass = plane(DriverSection, 0.184, 0.108, M.screenGlass,
        0.66, clusterY - 0.055, faceZ - 0.002, "cabinClusterGlass");
    clusterGlass.raycast = () => {};

    // Cửa gió tròn 2 bên cụm đồng hồ.
    const makeVent = (cx) => {
        const g = new THREE.Group();
        g.position.set(cx, clusterY + 0.175, faceZ);
        DriverSection.add(g);
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.008, 8, 24), M.brushed));
        const inner = new THREE.Mesh(new THREE.CircleGeometry(0.044, 24), M.vent);
        inner.position.z = -0.002;
        inner.rotation.y = Math.PI;  // ruột cửa gió hướng về cabin
        g.add(inner);
        const blades = new CabinBucket(g);
        for (let i = -2; i <= 2; i++) blades.box(M.tick, 0.062, 0.004, 0.004, 0, i * 0.014, 0.004, 0, 0, 0.18);
        blades.flush();
    };
    makeVent(0.27);
    makeVent(1.03);

    // ============================================
    // THACO Mobihome 120 2025 Cabin Integration
    // ============================================
    // Dimensions: 12m × 2.5m × 3.5m, 34 berths 2+1, rear WC
    // Integrated into dashboard cockpit, preserving existing APIs
    // ============================================
    const MOBIHOME_120 = {
        LENGTH: 12.0,
        WIDTH: 2.5,
        HEIGHT: 3.5,
        BERTHS: 34,
        REAR_WC: true,
        REAR_DOOR: true
    };

    // Main cabin group at nose position, floor at CABIN_GEOMETRY.FLOOR_Y
    const mobiCabin = new THREE.Group();
    mobiCabin.name = "thacoMobihome120";
    mobiCabin.position.set(0, CABIN_GEOMETRY.FLOOR_Y, CABIN_GEOMETRY.NOSE_Z);
    DriverArea.add(mobiCabin);

    // Cabin floor
    const floor = new THREE.Mesh(
        new THREE.BoxGeometry(MOBIHOME_120.LENGTH, 0.1, MOBIHOME_120.WIDTH),
        new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.95 })
    );
    floor.position.set(0, 0.05, 0);
    mobiCabin.add(floor);

    // Cabin ceiling
    const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(MOBIHOME_120.LENGTH, CABIN_GEOMETRY.CEILING_Y, MOBIHOME_120.WIDTH),
        new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd98a, emissiveIntensity: 1.3, roughness: 0.42 })
    );
    ceiling.position.set(0, CABIN_GEOMETRY.CABIN_Y + 1.75, 0);
    mobiCabin.add(ceiling);

    // Side walls
    const sideWallLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, CABIN_GEOMETRY.CEILING_Y, MOBIHOME_120.WIDTH),
        new THREE.MeshStandardMaterial({ color: 0x32343c, roughness: 0.84 })
    );
    sideWallLeft.position.set(-MOBIHOME_120.LENGTH/2 + 0.1, CABIN_GEOMETRY.CABIN_Y + 1.75, 0);
    sideWallLeft.rotation.y = Math.PI/2;
    mobiCabin.add(sideWallLeft);

    const sideWallRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, CABIN_GEOMETRY.CEILING_Y, MOBIHOME_120.WIDTH),
        new THREE.MeshStandardMaterial({ color: 0x32343c, roughness: 0.84 })
    );
    sideWallRight.position.set(MOBIHOME_120.LENGTH/2 - 0.1, CABIN_GEOMETRY.CABIN_Y + 1.75, 0);
    sideWallRight.rotation.y = -Math.PI/2;
    mobiCabin.add(sideWallRight);

    // Rear WC compartment (đặc trưng Mobihome 120: wc phía sau)
    const wcArea = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.2, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.7 })
    );
    wcArea.position.set(8.5, CABIN_GEOMETRY.CABIN_Y + 1.1, CABIN_GEOMETRY.NOSE_Z - 0.15);
    wcArea.rotation.y = Math.PI;
    mobiCabin.add(wcArea);

    // WC door
    const wcDoor = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 2.0, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.8 })
    );
    wcDoor.position.set(9.9, CABIN_GEOMETRY.CABIN_Y + 1.0, CABIN_GEOMETRY.NOSE_Z - 0.15);
    wcDoor.rotation.y = Math.PI;
    mobiCabin.add(wcDoor);

    // Berth units (2+1 config along cabin length)
    for (let i = 0; i < 8; i++) {
        const berthZ = -3.0 + i * 1.4;
        const berthY = 0.45;

        // Lower berth
        const lowerBerth = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 0.45, 0.7),
            new THREE.MeshStandardMaterial({ color: 0x2a2b34, roughness: 0.92 })
        );
        lowerBerth.position.set(i * 1.5 - 5.0, berthY, berthZ);
        mobiCabin.add(lowerBerth);

        // Upper berth
        const upperBerth = new THREE.Mesh(
            new THREE.BoxGeometry(1.8, 0.55, 0.7),
            new THREE.MeshStandardMaterial({ color: 0x2a2b34, roughness: 0.92 })
        );
        upperBerth.position.set(i * 1.5 - 5.0, CABIN_GEOMETRY.CABIN_Y + 1.15, berthZ);
        upperBerth.rotation.x = -0.3;
        mobiCabin.add(upperBerth);
    }

    // Driver seats (integrated front cabin)
    const driverSeatLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.8, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.88 })
    );
    driverSeatLeft.position.set(-1.2, 0.6, 2.5);
    driverSeatLeft.rotation.y = Math.PI/2;
    mobiCabin.add(driverSeatLeft);

    const driverSeatRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.8, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.88 })
    );
    driverSeatRight.position.set(1.2, 0.6, 2.5);
    driverSeatRight.rotation.y = -Math.PI/2;
    mobiCabin.add(driverSeatRight);

    // Central console between seats
    const centralConsole = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.3, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.8 })
    );
    centralConsole.position.set(0, 0.25, 3.0);
    mobiCabin.add(centralConsole);

    // Front windshield area integration
    const frontArea = new THREE.Mesh(
        new THREE.BoxGeometry(4.0, 1.5, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x17283a, transparent: true, opacity: 0.26 })
    );
    frontArea.position.set(0, CABIN_GEOMETRY.CABIN_Y + 0.75, CABIN_GEOMETRY.FRONT_Z);
    mobiCabin.add(frontArea);

    // Rear door (Mobihome 120 có cửa sau)
    if (MOBIHOME_120.REAR_DOOR) {
        const rearDoor = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 2.0, 0.1),
            new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.8 })
        );
        rearDoor.position.set(11.5, CABIN_GEOMETRY.CABIN_Y + 1.0, CABIN_GEOMETRY.NOSE_Z - 0.15);
        rearDoor.rotation.y = 0;
        mobiCabin.add(rearDoor);
    }

    // LED ambient inside cabin
    const cabinLedStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.02, MOBIHOME_120.LENGTH),
        new THREE.MeshStandardMaterial({
            color: 0x06182b, emissive: new THREE.Color("0x2fb6ff"), emissiveIntensity: 4.6
        })
    );
    cabinLedStrip.position.set(0, CABIN_GEOMETRY.CABIN_Y + 0.1, 0);
    cabinLedStrip.rotation.y = Math.PI;
    mobiCabin.add(cabinLedStrip);

    // ============================================
    // THACO Mobihome 120 2025 cabin đã được gộp vào
    // DriverArea/BodyShell của createDriverCabin.
    // Không return sớm: để function chạy hết và giữ nguyên API cũ.
    // ============================================
    // LED 7 đoạn HH:MM — 28 segment riêng, đổi từng ô theo thời gian thật.
    const clockGroup = new THREE.Group();
    clockGroup.name = "cabinSevenSegmentClock";
    clockGroup.position.set(0.66, clusterY + 0.165, faceZ + 0.004);
    DriverSection.add(clockGroup);
    const clockBezel = new THREE.Mesh(roundedBoxGeometry(0.225, 0.072, 0.008, 0.018, 0.002), M.piano);
    clockBezel.name = "cabinClockBezel";
    clockBezel.raycast = () => {};  // viền không được chắn ray tới 7 đoạn số
    clockBezel.position.z = -0.006;
    clockGroup.add(clockBezel);
    const segH = new THREE.BoxGeometry(0.030, 0.0055, 0.003);
    const segV = new THREE.BoxGeometry(0.0055, 0.026, 0.003);
    const clockSegments = [];
    const digitW = 0.036, digitH = 0.052, digitGap = 0.049;
    for (let d = 0; d < 4; d++) {
        const dx = (d - 1.5) * digitGap + (d >= 2 ? 0.012 : 0);
        const positions = [
            [segH, 0, digitH / 2 - 0.003], [segV, digitW / 2 - 0.003, digitH / 4],
            [segV, digitW / 2 - 0.003, -digitH / 4], [segH, 0, -digitH / 2 + 0.003],
            [segV, -digitW / 2 + 0.003, -digitH / 4], [segV, -digitW / 2 + 0.003, digitH / 4],
            [segH, 0, 0]
        ];
        positions.forEach(([geo, ox, oy], seg) => {
            const mesh = new THREE.Mesh(geo, M.clockDim);
            mesh.position.set(dx + ox, oy, 0.002);
            clockGroup.add(mesh);
            clockSegments.push({ mesh, digit: d, seg });
        });
    }
    for (const cy of [0.013, -0.013]) {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 0.003), M.clockLit);
        dot.position.set(0.006, cy, 0.002);
        clockGroup.add(dot);
    }
    glowStrip(DriverSection, 0.232, 0.003, 0.008, 0.66, clusterY + 0.132, faceZ + 0.001,
        "cabinClockAmbient");

    // Màn trung tâm NGANG theo đúng canvas 960x560 — bản cũ ép ngang thành dọc
    // nên TV bị kéo co như điện thoại. Màn nằm TRỰC TIẾP trên vùng lõm của dải
    // táp-lô: không vỏ hộp, không bezel rời. Viền mỏng là một phần của táp-lô.
    const stackX = 0.10, stackY = 2.215;
    const stackFaceZ = faceZ - 0.010;
    // Khung hộp màn hình: dày 0.050 nối từ mép TV tới đáy lõm 6.005 -> TV không
    // lơ lửng, không thấy khe hở từ ghế phụ.
    for (const sy of [-1, 1]) {
        box(CenterConsole, M.brushed, 0.42, 0.008, 0.050,
            stackX, stackY + sy * 0.123, DASH_RECESS_Z - 0.017);
    }
    for (const sx of [-1, 1]) {
        box(CenterConsole, M.brushed, 0.008, 0.246, 0.050,
            stackX + sx * 0.206, stackY, DASH_RECESS_Z - 0.017);
    }
    // GIỮ NGUYÊN object/texture/callback: chỉ đổi nhóm cha trong cùng Dashboard.
    plane(CenterConsole, 0.396, 0.231, tvScreenMat, stackX, stackY, stackFaceZ - 0.006,
        "cabinInfoScreen", 0, Math.PI);
    const tvGlass = plane(CenterConsole, 0.398, 0.233, M.screenGlass,
        stackX, stackY, stackFaceZ - 0.010, "cabinInfoGlass");
    tvGlass.raycast = () => {};
    glowStrip(CenterConsole, 0.396, 0.003, 0.008, stackX, stackY - 0.126, stackFaceZ - 0.011,
        "cabinTvAmbient");
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 8), M.chrome);
            screw.rotation.x = Math.PI / 2;
            screw.position.set(stackX + sx * 0.204, stackY + sy * 0.116, stackFaceZ - 0.009);
            screw.raycast = () => {};
            CenterConsole.add(screw);
        }
    }

    // Cụm nút tích hợp trên mặt nghiêng phải táp-lô (phía tài xế nhìn sang phải).
    // Giữ nguyên tên cabinButton1-6, logic, thứ tự; chỉ thay bệ/bố cục vật lý.
    const btnPanelY = 2.03, btnPanelZ = stackFaceZ - 0.010;
    // Bệ nút dày 0.052, ăn từ mặt nút tới đáy lõm 6.005 -> cụm nút gắn vào táp-lô.
    roundedBox(CenterConsole, M.piano, 0.34, 0.12, 0.052, 0.016, 0.003,
        0.02, btnPanelY, btnPanelZ + 0.027, DASH_TILT, 0, 0, "cabinButtonPanel");
    roundedBox(CenterConsole, M.brushed, 0.33, 0.004, 0.024, 0.010, 0.002,
        0.02, btnPanelY + 0.060, btnPanelZ + 0.011, DASH_TILT, 0, 0, "cabinButtonPanelTrim");

    const startButton = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 20), M.piano);
    startButton.rotation.x = Math.PI / 2 + DASH_TILT;
    startButton.position.set(-0.10, btnPanelY + 0.010, btnPanelZ - 0.004);
    startButton.name = "cabinButton1";
    CenterConsole.add(startButton);
    const startRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0035, 8, 20), M.chrome);
    startRing.position.set(-0.10, btnPanelY + 0.010, btnPanelZ - 0.004);
    startRing.rotation.x = DASH_TILT;
    startRing.raycast = () => {};
    CenterConsole.add(startRing);
    const startIndicator = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.003, 0.003), M.accent);
    startIndicator.position.set(-0.10, btnPanelY + 0.028, btnPanelZ - 0.002);
    startIndicator.rotation.x = DASH_TILT;
    startIndicator.raycast = () => {};
    CenterConsole.add(startIndicator);

    const smallBtnGeo = roundedBoxGeometry(0.030, 0.028, 0.014, 0.006, 0.002);
    const buttonColors = [0xff4040, 0xffd23f, 0x2fb6ff, 0xf2f4f0, 0x35ffd6];
    buttonColors.forEach((hex, i) => {
        const mat = trackMat(new THREE.MeshStandardMaterial({
            color: 0x101016, emissive: hex, emissiveIntensity: 1.6, roughness: 0.36
        }));
        const btn = new THREE.Mesh(smallBtnGeo, mat);
        btn.position.set(-0.03 + i * 0.042, btnPanelY - 0.002, btnPanelZ - 0.004);
        btn.rotation.x = DASH_TILT;
        btn.name = `cabinButton${i + 2}`;
        CenterConsole.add(btn);
    });

    // Cần gạt tín hiệu/gạt nước + cần số nhỏ trên console trung tâm.
    rod(CenterConsole, M.dark, new THREE.Vector3(0.44, 2.04, 5.72), new THREE.Vector3(0.40, 1.88, 5.66), 0.012);
    rod(CenterConsole, M.dark, new THREE.Vector3(0.44, 2.04, 5.72), new THREE.Vector3(0.49, 1.90, 5.64), 0.010);
    roundedBox(CenterConsole, M.piano, 0.26, 0.09, 0.30, 0.030, 0.004,
        0.26, 1.70, 5.60, 0, 0.08, 0, "cabinCenterConsole");
    rod(CenterConsole, M.chrome, new THREE.Vector3(0.26, 1.75, 5.60), new THREE.Vector3(0.24, 1.88, 5.55), 0.010);
    const gearKnob = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 10), M.soft);
    gearKnob.position.set(0.24, 1.89, 5.55);
    CenterConsole.add(gearKnob);

    // Sàn/chân ga: sàn riêng, thảm chống trượt, 3 bàn đạp có gân — không khối đặc.
    box(Footwell, M.rubber, 1.86, 0.012, NOSE_Z - CABIN_END_Z - 0.05, 0.16, CABIN_Y + 0.006,
        (CABIN_END_Z + NOSE_Z - 0.05) / 2);
    roundedBox(Footwell, M.rubber, 0.62, 0.014, 0.52, 0.030, 0.004,
        0.65, CABIN_Y + 0.016, 5.66, 0, 0, 0, "cabinDriverFloorMat");
    for (let i = 0; i < 5; i++) {
        box(Footwell, M.dark, 0.50, 0.003, 0.010, 0.65, CABIN_Y + 0.025, 5.46 + i * 0.07);
    }
    for (const px of [0.44, 0.60, 0.76]) {
        box(Footwell, M.chrome, 0.085, 0.15, 0.022, px, 1.40, 6.16, -0.16);
        for (let i = 0; i < 3; i++) {
            box(Footwell, M.dark, 0.068, 0.006, 0.004, px, 1.355 + i * 0.038, 6.146, -0.16);
        }
    }
    box(Footwell, M.rubber, 0.13, 0.16, 0.022, 0.28, 1.40, 6.16, -0.16);
    glowStrip(Footwell, 0.76, 0.003, 0.010, 0.60, 1.63, 5.72, "cabinFootwellAmbient");

    // -------------------------------------------------------------------
    // 3) HAI GHẾ TRƯỚC: phụ xe mỏng, tài xế nhiều lớp (đúng thứ tự cửa → phụ → lái)
    // -------------------------------------------------------------------
    // Ghế phụ xe (-x): đơn giản, tối, ít lớp.
    box(PassengerSeat, M.dark, 0.46, 0.075, 0.46, -0.35, 1.38, 5.12);
    cyl(PassengerSeat, M.dark, 0.055, 0.065, 0.20, 12, -0.35, 1.49, 5.12);
    roundedBox(PassengerSeat, M.seatDark, 0.46, 0.115, 0.42, 0.030, 0.004,
        -0.35, 1.68, 5.15, 0, 0, 0, "cabinPaxSeatCushion");
    roundedBox(PassengerSeat, M.seatDark, 0.42, 0.44, 0.065, 0.028, 0.004,
        -0.35, 1.96, 4.92, -0.08, 0, 0, "cabinPaxSeatBack");
    box(PassengerSeat, M.seatDark, 0.24, 0.11, 0.055, -0.35, 2.22, 4.90);
    box(PassengerSeat, M.dark, 0.026, 0.42, 0.010, -0.35, 1.96, 4.883, 0, 0, -0.34);

    // Ghế tài xế (+x): bệ/ray/bellows, đệm bo trước, ốp vai, tựa đầu, dây đai.
    box(SeatSupport, M.dark, 0.53, 0.09, 0.53, 0.65, 1.38, 5.12);
    for (const rx of [0.51, 0.79]) box(SeatSupport, M.chrome, 0.035, 0.020, 0.44, rx, 1.335, 5.12);
    for (let i = 0; i < 3; i++) cyl(SeatSupport, M.carbon, 0.108 - i * 0.008, 0.108 - i * 0.008, 0.035, 14,
        0.65, 1.42 + i * 0.035, 5.12);
    roundedBox(SeatBase, M.seat, 0.50, 0.135, 0.44, 0.035, 0.005,
        0.65, 1.71, 5.15, 0, 0, 0, "cabinDriverSeatCushion");
    roundedBox(SeatBase, M.seat, 0.46, 0.055, 0.055, 0.022, 0.004,
        0.65, 1.735, 5.375, 0, 0, 0, "cabinDriverSeatFrontBolster");
    box(SeatBase, M.seat, 0.055, 0.105, 0.42, 0.425, 1.76, 5.15);
    box(SeatBase, M.seat, 0.055, 0.105, 0.42, 0.875, 1.76, 5.15);
    roundedBox(SeatBack, M.seatDark, 0.46, 0.55, 0.075, 0.032, 0.005,
        0.65, 2.03, 4.88, -0.08, 0, 0, "cabinDriverSeatBack");
    box(SeatBack, M.seat, 0.055, 0.52, 0.09, 0.43, 2.03, 4.91, -0.08);
    box(SeatBack, M.seat, 0.055, 0.52, 0.09, 0.87, 2.03, 4.91, -0.08);
    roundedBox(HeadRest, M.seat, 0.32, 0.17, 0.075, 0.030, 0.005,
        0.65, 2.37, 4.84, 0, 0, 0, "cabinDriverHeadrest");
    for (const sx of [-1, 1]) {
        box(SeatBack, M.stitch, 0.0025, 0.42, 0.0025, 0.65 + sx * 0.19, 2.03, 4.838, 0, 0, sx * 0.08);
        box(SeatBase, M.stitch, 0.30, 0.0025, 0.0025, 0.65, 1.78 + (sx + 1) * 0.02, 5.373);
        box(SeatBase, M.seat, 0.06, 0.045, 0.20, 0.65 + sx * 0.25, 1.84, 5.06);
    }
    box(SeatSupport, M.brushed, 0.012, 0.11, 0.012, 0.93, 1.49, 5.02, 0, 0, 0.35);
    box(SeatBack, M.belt, 0.026, 0.64, 0.012, 0.72, 1.95, 5.03, 0, 0, 0.32);
    box(SeatBase, M.belt, 0.28, 0.012, 0.026, 0.68, 1.62, 5.16);
    box(SeatBase, M.brushed, 0.032, 0.030, 0.020, 0.85, 1.62, 5.16);

    // Tấm che nắng/gương/wiper — giữ nguyên đồ vật cabin thực tế.
    for (const vx of [-0.52, 0.52]) box(DriverArea, M.seatDark, 0.70, 0.09, 0.030, vx, 3.05, FRONT_Z - 0.05, 0.28);
    box(DriverArea, M.dark, 0.25, 0.065, 0.030, 0, 3.08, FRONT_Z - 0.04);
    for (const wx of [-0.48, 0.48]) box(DriverArea, M.dark, 0.80, 0.010, 0.010, wx, 2.70, FRONT_Z - 0.010, 0, 0, wx < 0 ? 0.16 : -0.16);
    box(BodyShell, M.carbon, 0.46, 0.055, 0.30, 0, 3.51, 5.34);
    for (const lx of [-0.12, 0.12]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), M.dome);
        bulb.position.set(lx, 3.475, 5.34);
        BodyShell.add(bulb);
    }
    // LED cabin riêng (L+5): 1 bóng màu da trên góc nóc phía tài xế. Giữ
    // PointLight visible=true và đổi intensity — tránh đổi số light trong shader.
    const CABIN_LED_POS = { x: 0.92, y: CEILING_Y - 0.11, z: 5.30 };
    box(BodyShell, M.dark, 0.18, 0.035, 0.16, CABIN_LED_POS.x, CABIN_LED_POS.y + 0.018, CABIN_LED_POS.z);
    const cabinLedBulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), M.cabinLed);
    cabinLedBulb.name = "cabinWarmLedBulb";
    cabinLedBulb.position.set(CABIN_LED_POS.x, CABIN_LED_POS.y, CABIN_LED_POS.z);
    BodyShell.add(cabinLedBulb);
    const cabinWarmLight = new THREE.PointLight(CABIN_LED_COLOR, 0, 8, 1.2);
    cabinWarmLight.name = "cabinWarmLedLight";
    cabinWarmLight.position.set(CABIN_LED_POS.x, CABIN_LED_POS.y - 0.08, CABIN_LED_POS.z - 0.06);
    cabinWarmLight.visible = true;
    BodyShell.add(cabinWarmLight);
    for (const ax of [-0.28, 0.28]) box(BodyShell, M.dark, 0.10, 0.018, 0.018, ax, 3.49, 5.34, 0, 0, -0.2);
    box(DriverArea, M.dark, 0.21, 0.065, 0.014, 0, 3.02, 6.02);
    rod(DriverArea, M.chrome, new THREE.Vector3(0, 3.02, 6.02), new THREE.Vector3(0, 3.20, 6.18), 0.007);

    // Khay nhỏ trên táp-lô PHÍA TÀI XẾ (+x) — hạ xuống để không cắt cụm đồng hồ.
    // Phụ xe vẫn chỉ có hốc đựng đồ nông.
    box(PassengerSection, M.piano, 0.34, 0.014, 0.36, 0.95, 2.060, 5.55, 0, -0.04);

    // Xả bucket trước khi thêm object động (kim/segment/màn hình/easter egg).
    for (const b of buckets.values()) b.flush();

    // -------------------------------------------------------------------
    // 4) 5 EASTER EGG — ĐẶT TRÊN TÁP-LÔ PHỤ XE (-x), đúng thứ tự cửa → phụ → lái.
    //    Giữ nguyên tên object để runtime/test/logic nhận diện.
    // -------------------------------------------------------------------
    // Easter egg phải NẰM TRÊN bệ tựa tay (bệ: x -1.12..-0.12, z 5.45..5.95,
    // mặt trên y≈2.048). Bản trước đặt z 5.34..5.52 nên phone/bút/tờ giấy
    // lơ lửng trước mép bệ — đã dồn hết vào trong mặt bệ, không còn object bay.
    const rubik = new THREE.Group();
    rubik.name = "driverRubikCube";
    rubik.position.set(-0.30, 2.087, 5.82);
    rubik.rotation.y = -0.35;
    PassengerSection.add(rubik);
    const rubikBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.078, 0.078), M.dark);
    rubik.add(rubikBody);
    const rubikTiles = new CabinBucket(rubik);
    const frontColors = [0, 1, 2, 3, 4, 5, 2, 0, 1];
    const topColors = [4, 0, 5, 3, 2, 1, 0, 4, 3];
    frontColors.forEach((ci, i) => {
        const cx = (i % 3 - 1) * 0.0245;
        const cy = (1 - Math.floor(i / 3)) * 0.0245;
        // Mặt trước hướng về cabin (-z): để +z các ô này nằm sau thân khối,
        // từ ghế phụ chỉ thấy mỗi mặt trên.
        rubikTiles.box(rubikColors[ci], 0.0205, 0.0205, 0.003, cx, cy, -0.040);
    });
    topColors.forEach((ci, i) => {
        const cx = (i % 3 - 1) * 0.0245;
        const cz = (1 - Math.floor(i / 3)) * 0.0245;
        rubikTiles.box(rubikColors[ci], 0.0205, 0.003, 0.0205, cx, 0.040, cz);
    });
    rubikTiles.flush();

    const logbook = new THREE.Group();
    logbook.name = "driverPaxLogbook";
    logbook.position.set(-0.95, 2.086, 5.78);
    logbook.rotation.y = 0.12;
    logbook.rotation.x = -0.28;   // nghiêng nhẹ, nằm gọn trên bệ tựa tay
    PassengerSection.add(logbook);
    const coverMat = M.bookCover;
    box(logbook, coverMat, 0.104, 0.008, 0.244, -0.055, 0, 0);
    box(logbook, coverMat, 0.104, 0.008, 0.244, 0.055, 0, 0);
    plane(logbook, 0.100, 0.236, logbookMat, -0.055, 0.008, 0, "cabinLogbookPageL", -Math.PI / 2, 0, 0.02);
    plane(logbook, 0.100, 0.236, logbookMat, 0.055, 0.008, 0, "cabinLogbookPageR", -Math.PI / 2, 0, -0.02);
    bucket(logbook)?.flush();

    const phone = new THREE.Group();
    phone.name = "driverPhone";
    phone.position.set(-0.60, 2.083, 5.80);
    phone.rotation.x = -0.40;
    phone.rotation.y = -0.18;
    PassengerSection.add(phone);
    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.012, 0.150), M.phone);
    phone.add(phoneBody);
    plane(phone, 0.074, 0.140, M.phoneScreen, 0, 0.0064, 0, "driverPhoneScreen", -Math.PI / 2);
    const cameraBump = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 12), M.chrome);
    cameraBump.position.set(0.020, 0.007, -0.053);
    phone.add(cameraBump);

    const pen = new THREE.Group();
    pen.name = "driverPen";
    // Bút nằm TRƯỚC tờ giấy (z nhỏ hơn): nếu đặt sau giấy, raycast từ ghế phụ
    // first hit là driverTrustNote và bút bị giấu dù vẫn có trong scene.
    pen.position.set(-0.40, 2.058, 5.56);
    pen.rotation.y = 0.35;
    PassengerSection.add(pen);
    const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 10), M.pen);
    penBody.rotation.z = Math.PI / 2;
    pen.add(penBody);
    const penTip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.022, 10), M.chrome);
    penTip.rotation.z = -Math.PI / 2;
    penTip.position.x = 0.070;
    pen.add(penTip);
    box(pen, M.brushed, 0.050, 0.003, 0.006, -0.020, 0.009, 0);
    bucket(pen)?.flush();

    plane(PassengerSection, 0.200, 0.100, noteMat, -0.75, 2.080, 5.55,
        "driverTrustNote", -Math.PI / 2 - 0.70, 0, -0.12);

    // -------------------------------------------------------------------
    // 5) VÔ LĂNG 3 CHẤU + TRỤ + TAY LÁI (xoay theo steer thật)
    // -------------------------------------------------------------------
    const wheel = new THREE.Group();
    wheel.name = "cockpitWheel";
    // Vành trên (y≈2.23) không được cắt mép trên màn số (y≈2.17): hạ vô lăng
    // xuống 2.00, vẫn cao hơn đùi và không cấn táp-lô (z 5.58).
    wheel.position.set(0.65, 2.00, 5.58);
    wheel.scale.setScalar(0.90);
    wheel.rotation.x = 0.42;
    SteeringAssembly.add(wheel);

    const wheelLeather = trackMat(new THREE.MeshStandardMaterial({
        color: 0x2a2c34, map: softMap, emissive: 0x0d1018, emissiveIntensity: 0.35, roughness: 0.78
    }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.041, 12, 32), wheelLeather);
    wheel.add(ring);
    const ringStitch = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.0025, 6, 32), M.stitch);
    ringStitch.raycast = () => {};
    wheel.add(ringStitch);
    // 3 chấu bo tròn, thu dần từ tâm ra vành; dùng chung 1 geometry.
    // Mặt trước của vô lăng hướng về -z (ghế lái), nên mọi lớp trang trí đặt z âm.
    const spokeGeo = steeringSpokeGeometry();
    for (const a of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
        const spoke = new THREE.Mesh(spokeGeo, M.carbon);
        spoke.rotation.z = a;
        spoke.position.z = -0.010;
        spoke.raycast = () => {};
        wheel.add(spoke);
        const insert = new THREE.Mesh(spokeGeo, M.brushed);
        insert.scale.set(0.80, 0.34, 0.45);
        insert.rotation.z = a;
        insert.position.z = -0.018;
        insert.raycast = () => {};
        wheel.add(insert);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.070, 0.045, 20), M.chrome);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -0.018;
    wheel.add(hub);
    // Núm bọc chấu: KHÔNG dựng logo/chữ nhà sản xuất khi chưa có tài liệu xác nhận.
    const hubFace = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), M.carbon);
    hubFace.rotation.y = Math.PI;
    hubFace.position.z = -0.043;
    hubFace.raycast = () => {};
    wheel.add(hubFace);
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.0035, 6, 20), M.brushed);
    hubRing.position.z = -0.044;
    hubRing.raycast = () => {};
    wheel.add(hubRing);
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            const mat = trackMat(new THREE.MeshStandardMaterial({
                color: 0x101016,
                emissive: sx < 0 ? (sy < 0 ? 0x2fb6ff : 0xffd23f) : (sy < 0 ? 0xff4040 : 0x35ffd6),
                emissiveIntensity: 1.7, roughness: 0.4
            }));
            const btn = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.017, 0.012), mat);
            btn.position.set(sx * 0.105, sy * 0.075 + 0.055, -0.030);
            btn.raycast = () => {};
            wheel.add(btn);
        }
    }
    // Trụ lái đứng yên, không xoay theo vô lăng; chỉ vòng lái quay theo steer.
    rod(SteeringColumn, M.dark,
        new THREE.Vector3(0.65, 2.00, 5.58), new THREE.Vector3(0.65, 1.90, 5.92), 0.034);
    const columnBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.028, 14), M.brushed);
    columnBezel.rotation.x = Math.PI / 2;
    columnBezel.position.set(0.65, 1.90, 5.92);
    SteeringColumn.add(columnBezel);
    const hands = buildDriverHands();
    hands.traverse((o) => {
        if (o.material && !materials.includes(o.material)) materials.push(o.material);
        // Tay chỉ để nhìn; nếu không tắt raycast, tay chắn ray tới màn số dù vành đã né.
        if (o.isMesh) o.raycast = () => {};
    });
    wheel.add(hands);

    // -------------------------------------------------------------------
    // 6) STATE + CẬP NHẬT: không cấp phát trong frame, vẽ lại khi đổi số liệu
    // -------------------------------------------------------------------
    let neonColor = NEON_DEFAULT;
    let clockColor = CLOCK_DEFAULT;
    let lastTelemetry = { speed: 0, rpm: 800, gear: 1, powerKW: 0, fuel: null };
    let lastMinutes = 18 * 60;
    let drawnMinutes = -1;
    let drawnCluster = { speed: -999, rpm: -999, gear: -999, fuel: -999, reverse: null, at: 0 };
    let tvMode = 0, tvUntil = 0, lastBsodEnd = 0, steerLerp = 0;
    // Chế độ cũ quay ngẫu nhiên với xác suất 1-2% mỗi giây nên gần như không bao giờ
    // hiện BSOD/CODE/Windows Update. Đổi sang vòng lặpDeterministic để 3 chế độ luôn ra.
    let tvNextAt = performance.now() + 12000, tvCycle = 0;
    let reverseActive = false;
    const lights = { headlights: false, left: false, right: false, hazard: false, emergency: false };

    const needleAngle = (frac) => 2.35 - Math.max(0, Math.min(1, frac)) * 4.70;
    function updateNeedles() {
        speedNeedle.rotation.z = needleAngle(Math.abs(lastTelemetry.speed) / 120);
        rpmNeedle.rotation.z = needleAngle(lastTelemetry.rpm / 5000);
    }

    function drawCluster(force = false) {
        const now = performance.now();
        const speed = Math.round(Math.abs(lastTelemetry.speed));
        const rpm = Math.round(lastTelemetry.rpm);
        const gear = Number.isFinite(lastTelemetry.gear) ? lastTelemetry.gear : 1;
        const fuel = Number.isFinite(lastTelemetry.fuel) ? Math.round(lastTelemetry.fuel) : -1;
        if (!force && speed === drawnCluster.speed && rpm === drawnCluster.rpm && gear === drawnCluster.gear &&
            fuel === drawnCluster.fuel && reverseActive === drawnCluster.reverse && now - drawnCluster.at < 900) return;
        drawnCluster = { speed, rpm, gear, fuel, reverse: reverseActive, at: now };

        const ctx = screens.cluster.ctx;
        // Vẽ trong không gian thiết kế 256×150 rồi scale lên canvas 512×300.
        // Tỉ lệ 256/150 = mặt plane 0.180/0.105 -> chữ không còn bị ép dọc.
        const W = 256, H = 150;
        ctx.save();
        ctx.scale(screens.cluster.canvas.width / W, screens.cluster.canvas.height / H);
        ctx.fillStyle = "#02040a";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "rgba(47,182,255,0.07)";
        ctx.fillRect(4, 4, W - 8, 24);
        roundRect(ctx, 3, 3, W - 6, H - 6, 8);
        ctx.strokeStyle = neonColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#9fb2c9";
        ctx.font = "bold 10px Segoe UI, Arial";
        ctx.textAlign = "center";
        ctx.fillText("THACO MOBIHOME", W / 2, 19);

        ctx.fillStyle = "#f2fffb";
        ctx.font = "bold 46px Consolas, monospace";
        ctx.fillText(reverseActive ? "R" : String(speed), W * 0.27, 92);
        ctx.fillStyle = "#8fe8d8";
        ctx.font = "11px Arial";
        ctx.fillText(reverseActive ? "LÙI" : "km/h", W * 0.27, 112);

        ctx.fillStyle = "#ffcf3f";
        ctx.font = "bold 34px Consolas, monospace";
        ctx.fillText(gear <= 0 ? "R" : String(gear), W * 0.53, 86);
        ctx.fillStyle = "#9aa8bb";
        ctx.font = "10px Arial";
        ctx.fillText("GEAR", W * 0.53, 104);
        ctx.fillStyle = rpm > 4000 ? "#ff5a3c" : "#99ffd0";
        ctx.font = "bold 15px Consolas, monospace";
        ctx.fillText(`${rpm}`, W * 0.53, 128);

        const barX = W * 0.74, barY = 36, barH = 78, barW = 22;
        const pct = fuel < 0 ? 0 : Math.max(0, Math.min(1, fuel / FUEL_CAPACITY));
        ctx.fillStyle = "#10231f";
        roundRect(ctx, barX, barY, barW, barH, 4); ctx.fill();
        if (pct > 0) {
            ctx.fillStyle = pct < 0.2 ? "#ff5a3c" : neonColor;
            roundRect(ctx, barX, barY + barH * (1 - pct), barW, barH * pct, 3); ctx.fill();
        }
        ctx.strokeStyle = "#2c8a7c";
        ctx.lineWidth = 1;
        roundRect(ctx, barX, barY, barW, barH, 4); ctx.stroke();
        ctx.fillStyle = "#d8fff5";
        ctx.font = "bold 10px Arial";
        ctx.fillText("XANG", barX + barW / 2, barY - 8);
        ctx.fillText(fuel < 0 ? "--" : `${fuel}L`, barX + barW / 2, barY + barH + 14);

        ctx.strokeStyle = "rgba(150,180,210,0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(8, 138); ctx.lineTo(W - 8, 138); ctx.stroke();
        if (lights.headlights || lights.left || lights.right || lights.hazard || lights.emergency) {
            ctx.textAlign = "left";
            ctx.fillStyle = lights.headlights ? "#ffe9a8" : "#6d7b8c";
            ctx.fillText("DEN", 10, 146);
            if (lights.left || lights.hazard) { ctx.fillStyle = "#ffb300"; ctx.fillText("<", 44, 146); }
            if (lights.right || lights.hazard) { ctx.fillStyle = "#ffb300"; ctx.fillText(">", 60, 146); }
            if (lights.emergency) { ctx.fillStyle = "#ff4a3a"; ctx.fillText("P!", 78, 146); }
        }

        const sheen = ctx.createLinearGradient(0, 0, W, H);
        sheen.addColorStop(0, "rgba(255,255,255,0.09)");
        sheen.addColorStop(0.30, "rgba(255,255,255,0)");
        sheen.addColorStop(1, "rgba(255,255,255,0.02)");
        ctx.fillStyle = sheen;
        ctx.fillRect(4, 4, W - 8, H - 8);
        ctx.restore();
        screens.cluster.texture.needsUpdate = true;
    }

    /** 7 đoạn thật: mỗi segment là một mesh riêng, chỉ đổi material khi đổi số. */
    function drawClock(minutes, force = false) {
        const mins = ((Math.floor(minutes) % 1440) + 1440) % 1440;
        lastMinutes = mins;
        if (!force && mins === drawnMinutes) return;
        drawnMinutes = mins;
        const text = `${String(Math.floor(mins / 60)).padStart(2, "0")}${String(mins % 60).padStart(2, "0")}`;
        for (const item of clockSegments) {
            const digit = Number(text[item.digit]);
            const on = (SEG_MASK[digit] & (1 << item.seg)) !== 0;
            item.mesh.material = on ? M.clockLit : M.clockDim;
        }
    }

    function drawQr(x, y, size) {
        const ctx = screens.tv.ctx;
        const cells = 21, cell = size / (cells + 4);
        ctx.fillStyle = "#f2f2f2";
        ctx.fillRect(x, y, (cells + 4) * cell, (cells + 4) * cell);
        ctx.fillStyle = "#1a1a1a";
        for (let r = 0; r < cells; r++) {
            for (let c = 0; c < cells; c++) {
                const finder = (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
                if (!finder && ((r * 31 + c * 17 + (r * c) % 23) % 7) < 3) {
                    ctx.fillRect(x + (c + 2) * cell, y + (r + 2) * cell, cell, cell);
                }
            }
        }
        const finderBox = (fx, fy) => {
            const f = 7 * cell;
            ctx.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, f, f);
            ctx.fillStyle = "#f2f2f2";
            ctx.fillRect(x + (fx + 3) * cell, y + (fy + 3) * cell, f - 2 * cell, f - 2 * cell);
            ctx.fillStyle = "#1a1a1a";
            ctx.fillRect(x + (fx + 4) * cell, y + (fy + 4) * cell, f - 4 * cell, f - 4 * cell);
        };
        finderBox(0, 0); finderBox(cells - 7, 0); finderBox(0, cells - 7);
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

    /** Màn hình Windows Update — tính năng cũ bị mất sau rebuild, dựng lại. */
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
        const ctx = screens.tv.ctx;
        const W = screens.tv.canvas.width, H = screens.tv.canvas.height;
        ctx.save();
        ctx.scale(W / 320, H / 192);
        if (tvMode === 0 && nowMs >= tvNextAt) {
            const order = [1, 2, 3]; // 1=BSOD, 2=CODE, 3=Windows Update
            tvMode = order[tvCycle % order.length];
            tvCycle++;
            tvUntil = nowMs + 14000 + (tvCycle % 2) * 3000;
        }
        if (tvMode === 0) {
            ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, 320, 192);
            ctx.fillStyle = "#121d30"; ctx.fillRect(0, 0, 320, 22);
            ctx.fillStyle = neonColor; ctx.fillRect(0, 0, 3, 22);
            ctx.textAlign = "left";
            ctx.font = "bold 12px Segoe UI, Arial";
            ctx.fillStyle = "#dce8f5";
            ctx.fillText("THACO BUS  •  Android 8.1", 12, 15);
            const hh = String(Math.floor(lastMinutes / 60) % 24).padStart(2, "0");
            const mm = String(lastMinutes % 60).padStart(2, "0");
            ctx.textAlign = "right"; ctx.fillStyle = neonColor;
            ctx.fillText(`${hh}:${mm}`, 310, 15);
            const apps = [
                ["CAM", "#4b8dff"], ["BT", "#3ddc84"], ["RAD", "#ffb74d"], ["SET", "#8e9eaa"],
                ["USB", "#26c6da"], ["MAP", "#7e57c2"], ["DVR", "#ef5350"], ["TB", "#ffd54f"]
            ];
            for (let i = 0; i < apps.length; i++) {
                const x = 18 + (i % 4) * 74, y = 40 + Math.floor(i / 4) * 58;
                ctx.fillStyle = "rgba(255,255,255,0.06)";
                ctx.fillRect(x - 4, y - 4, 62, 50);
                ctx.fillStyle = apps[i][1];
                ctx.beginPath(); ctx.arc(x + 27, y + 17, 15, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = "#0b1220"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center";
                ctx.fillText(apps[i][0], x + 27, y + 21);
                ctx.fillStyle = "#aebdd0"; ctx.font = "10px Arial";
                ctx.fillText(apps[i][0] === "TB" ? "trust me bro" : "", x + 27, y + 42);
            }
            ctx.fillStyle = "#162033"; ctx.fillRect(0, 168, 320, 24);
            ctx.fillStyle = "#7f8da0"; ctx.font = "10px Arial"; ctx.textAlign = "left";
            ctx.fillText("● Đã kết nối xe", 12, 183);
            ctx.textAlign = "right"; ctx.fillText("4G  ▮▮▮", 308, 183);
            if (reverseActive) {
                ctx.fillStyle = "rgba(2,8,6,0.72)"; ctx.fillRect(0, 22, 320, 146);
                ctx.strokeStyle = "#39ff88"; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(118, 168); ctx.lineTo(150, 74);
                ctx.moveTo(202, 168); ctx.lineTo(170, 74);
                ctx.moveTo(160, 74); ctx.lineTo(160, 168);
                ctx.stroke();
                ctx.fillStyle = "#39ff88"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center";
                ctx.fillText("CAMERA LÙI", 160, 48);
            }
        } else if (tvMode === 1) {
            ctx.fillStyle = "#0078d7"; ctx.fillRect(0, 0, 320, 192);
            ctx.fillStyle = "#fff"; ctx.textAlign = "left";
            ctx.font = "bold 42px Arial"; ctx.fillText(":(", 26, 60);
            ctx.font = "14px Arial";
            ctx.fillText("Your PC ran into a problem and needs to restart.", 26, 88);
            ctx.fillText("We're just collecting some error info, and then", 26, 106);
            ctx.fillText("we'll restart for you.", 26, 124);
            ctx.font = "11px Arial";
            ctx.fillText("For more information, visit busdrivevn.local/trustmebro", 26, 150);
            ctx.font = "bold 12px Arial";
            ctx.fillText("STOP code: TRUST_ME_BRO", 26, 168);
            drawQr(254, 114, 46);
        } else if (tvMode === 2) {
            drawVsCode();
        } else {
            drawWindowsUpdate();
        }
        if (tvMode !== 0 && nowMs > tvUntil) {
            if (tvMode === 1) lastBsodEnd = nowMs;
            tvMode = 0;
            tvNextAt = nowMs + 24000;
        }
        // Phản xạ kính mỏng: thêm chiều sâu mà không làm mờ chữ/BSOD.
        const sheen = ctx.createLinearGradient(0, 0, 320, 192);
        sheen.addColorStop(0, "rgba(255,255,255,0.10)");
        sheen.addColorStop(0.30, "rgba(255,255,255,0)");
        sheen.addColorStop(1, "rgba(255,255,255,0.025)");
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, 320, 192);
        ctx.restore();
        screens.tv.texture.needsUpdate = true;
    }

    updateNeedles();
    drawCluster(true);
    drawClock(lastMinutes, true);
    drawTv(performance.now());

    return {
        setTelemetry(speedKmhSigned, rpm, gear, powerKW, fuelLiters, timeMinutes) {
            if (Number.isFinite(speedKmhSigned)) {
                lastTelemetry.speed = speedKmhSigned;
                reverseActive = speedKmhSigned < -0.5;
            }
            if (Number.isFinite(rpm)) lastTelemetry.rpm = rpm;
            if (Number.isFinite(gear)) lastTelemetry.gear = gear;
            if (Number.isFinite(powerKW)) lastTelemetry.powerKW = powerKW;
            if (Number.isFinite(fuelLiters)) lastTelemetry.fuel = fuelLiters;
            if (Number.isFinite(timeMinutes)) drawClock(timeMinutes);
            updateNeedles();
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
            drawCluster(true);
            drawTv(performance.now());
            return { ...lights };
        },
        setNeonColor(value) {
            const hex = parseHex(value, neonColor);
            neonColor = hex;
            M.accent.color.set(hex); M.accent.emissive.set(hex);
            M.led.color.set(hex); M.led.emissive.set(hex);
            M.clusterGlow.emissive.set(hex);
            M.needle.color.set(hex); M.needle.emissive.set(hex);
            M.ambient.color.set(hex);
            M.phoneScreen.color.set(hex);
            drawCluster(true);
            drawTv(performance.now());
            return hex;
        },
        getNeonColor() { return neonColor; },
        setClockColor(value) {
            const hex = parseHex(value, clockColor);
            if (hex !== clockColor) {
                clockColor = hex;
                M.clockLit.color.set(hex);
                M.clockLit.emissive.set(hex);
                drawClock(lastMinutes, true);
            }
            return hex;
        },
        getClockColor() { return clockColor; },
        setLedState(state) {
            const master = state?.master !== false;
            const trim = master ? Math.max(0, Math.min(1, Number(state?.trim) || 0)) : 0;
            const cabin = master ? Math.max(0, Math.min(1, Number(state?.cabin) || 0)) : 0;
            M.accent.emissiveIntensity = master ? 0.55 + trim * 1.4 : 0.04;
            M.led.emissiveIntensity = trim * 5.0;
            M.cabinLed.emissiveIntensity = cabin * 4.0;
            cabinWarmLight.intensity = cabin * 5.0;
            M.clusterGlow.emissiveIntensity = master ? 0.85 : 0.08;
            M.clockLit.emissiveIntensity = master ? 2.6 : 0.35;
            M.dome.emissiveIntensity = master ? 1.3 : 0.18;
            M.ambient.opacity = master ? 0.09 + trim * 0.10 : 0.015;
        },
        tickScreen(nowMs) { drawTv(nowMs); },
        getTvTexture() { return screens.tv.texture; },
        getTvState() {
            return { mode: tvMode, until: tvUntil, nextAt: tvNextAt, cycle: tvCycle, lastBsodEnd, now: performance.now() };
        },
        dispose() {
            for (const t of textures) t.dispose();
            for (const m of materials) m.dispose();
            textures.length = 0;
            materials.length = 0;
        }
    };
}
