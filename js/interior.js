function wallBoxSide(w, h, d, mat, x, y, zCenter, group, side, doorCut) {
    if (!(side < 0 && doorCut)) return box(w, h, d, mat, x, y, zCenter, group);
    const z0 = zCenter - d / 2, z1 = zCenter + d / 2;
    const y0 = y - h / 2, y1 = y + h / 2;
    const dz0 = doorCut.z0, dz1 = doorCut.z1;
    const dy0 = doorCut.y0 ?? -1e9, dy1 = doorCut.y1 ?? 1e9;
    if (dz1 <= z0 || dz0 >= z1 || dy1 <= y0 || dy0 >= y1) return box(w, h, d, mat, x, y, zCenter, group);
    if (dz0 - z0 > 1e-4) box(w, h, dz0 - z0, mat, x, y, (z0 + dz0) / 2, group);
    if (z1 - dz1 > 1e-4) box(w, h, z1 - dz1, mat, x, y, (dz1 + z1) / 2, group);
    const cz0 = Math.max(z0, dz0), cz1 = Math.min(z1, dz1);
    const above = y1 - Math.max(y0, dy1);
    if (above > 1e-4) box(w, above, cz1 - cz0, mat, x, Math.max(y0, dy1) + above / 2, (cz0 + cz1) / 2, group);
    const below = Math.min(y1, dy0) - y0;
    if (below > 1e-4) box(w, below, cz1 - cz0, mat, x, y0 + below / 2, (cz0 + cz1) / 2, group);
    return null;
}

import * as THREE from "three";
import { createDriverCabin } from "./cabin/CabinSystem.js";

// ===== QUY ƯỚC TỌA ĐỘ BUỒNG LÁI (đọc KỸ trước khi dời ghế/vô-lăng) =====
// Đầu xe = local +z (NOSE_Z ≈ 6.40). Với hướng đi +z, vectơ PHẢI xe = (-z, +x)
// tức (-uz, ux) — chính là công thức _frame.rx/rz trong TrafficAI.js.
// => +x = TRÁI xe, -x = PHẢI xe. Cửa lên khách ở -x (phải, sát lề theo RHT
// Việt Nam), ghế lái +0.65 (trái), ghế phụ -0.35 (phải). Đây là cabin LHD
// đúng xe khách Việt. Các comment cũ ghi "RHD" SAI — đừng mirror theo đó.
const L = 12, W = 2.4, H = 3.3;
// ===== TÁI CẤU TRÚC CHIỀU CAO HAI TẦNG (Thaco Mobihome — neo theo texture vỏ xe) =====
// Texture vỏ xe (bus.js, PX.sideR) định nghĩa 2 dải kính CỐ ĐỊNH trong texture:
//   Kính dưới : y 1.920 … 2.441
//   Dải đen phân tầng: y 2.441 … 2.843
//   Kính trên : y 2.843 … 3.405
//   Gầm xe    : y 0.307 (BODY_BOTTOM — thân xe bắt đầu)
// Sàn hành khách NÂNG LÊN ~1m → khoảng trống 0.307..0.92 để trống cho khoang
// hành lý tương lai. Nội thất (giường/vách/kính nội thất/đèn) neo theo các dải
// kính của vỏ xe, KHÔNG neo theo số cũ của cấu hình phòng 20/34.
const FLOOR_Y = 1.64, CEILING_Y = 3.6;   // sàn khoang hành khách / trần (nâng bằng mặt nệm tầng 1)
const UPPER_FLOOR_Y = 2.49;              // sàn tầng trên (vách phân tầng) — mép y 2.45..2.53
const WALL_X = 1.15;
const CABIN_END_Z = 4.8;
// Texture WELCOME dùng CHUNG cho mọi lần dựng platform bậc lên (không tạo lại
// CanvasTexture khi đổi cấu hình nội thất 20 phòng <-> 34 giường).
let _welcomePlateShared = { tex: null };

const BED_WIDTH = 0.7;
const BED_LENGTH = 1.7;
const BED_Z_POSITIONS = [1.85, 2.05, 0.25, -1.85, -3.5, -5.15];
// Vị trí giường (trục Y) — tầng dưới đặt trên sàn mới (FLOOR_Y = mặt nệm tầng 1).
const LOWER_BED_Y = 1.76;
const UPPER_BED_Y = 2.70;

// Kính nội thất PHẢI trùng dải kính vẽ trong texture vỏ xe (bus.js):
const WIN_LO_BOT = 1.92;
const WIN_LO_TOP = 2.44;
const WIN_HI_BOT = 2.845;
const WIN_HI_TOP = 3.405;

const matBrownLeather = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 });
const matBrownLeatherDark = new THREE.MeshStandardMaterial({ color: 0x4a2a12, roughness: 0.8 });
const matBedFrame = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.8 });
const matCream = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.85 });
const matWhite = new THREE.MeshStandardMaterial({ color: 0xf2f4f0, roughness: 0.8 });
const matFabric = new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 1.0 });
const matFabricDark = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1.0 });
const matGlass = new THREE.MeshStandardMaterial({ color: 0x0a1420, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.4, depthWrite: false });
const matShell = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.9 });
const matDark = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7 });
const matBlack = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
const matSeat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 });
const matSeatCushion = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.9 });

const matLEDBlue = new THREE.MeshStandardMaterial({
    color: 0x001118,
    emissive: 0x2fb6ff,
    emissiveIntensity: 2.5
});
// Dải viền/lối đi cần chỉnh sáng riêng — cùng màu, khác material để không làm
// dải trần sáng theo khi bật/yếu từng nhóm.
const matLEDBlueTrim = matLEDBlue.clone();
// Ban dau la 0xe8c9a0 (kem/kho mo) - tach lam 2 ton: giua kem, hai ben xanh.
// That te thi matLEDNude chi chiem 1 day (centerLed) nhung chinh no la day to nhat
// va nam ngay tren aisle, trong khi cac diem chieu cung mau kem la nhung diem manh nhat
// (centerLedLight int 6 / dist 18). Ket qua: day LED nhin xanh ma anh sang len ghe,
// tran, aisle lai mau TRANG. Dong bo het ve xanh 0x2fb6ff - mau da dung cho matLEDBlue.
const matLEDNude = new THREE.MeshStandardMaterial({
    color: 0x001118,
    emissive: 0x2fb6ff,
    emissiveIntensity: 2.8
});
const matLEDRib = new THREE.MeshStandardMaterial({
    color: 0x001118,
    emissive: 0x2fb6ff,
    emissiveIntensity: 1.6
});
const matLEDWhite = new THREE.MeshStandardMaterial({
    color: 0x111111,
    emissive: 0xffffff,
    emissiveIntensity: 1.1
});

// ===== NEON TÙY CHỈNH (Phase 3) =====
// Material LED là module-level dùng chung cho 20/34 giường — đổi màu 1 lần là
// ăn cả hai cấu hình, không cần dựng lại interior khi đổi setting.
const NEON_DEFAULT = 0x2fb6ff;
let _neonColor = NEON_DEFAULT;
const _neonLights = new Set();

function _parseNeonHex(value) {
    const hex = typeof value === 'string'
        ? Number.parseInt(value.trim().replace(/^#/, ''), 16)
        : Number(value);
    return Number.isFinite(hex) && hex >= 0 && hex <= 0xffffff ? hex : null;
}

/** Đổi màu dải LED nội thất + đèn LED. Trả false nếu giá trị không hợp lệ. */
export function setInteriorLedColor(value) {
    const hex = _parseNeonHex(value);
    if (hex === null) return false;
    _neonColor = hex;
    for (const m of [matLEDBlue, matLEDBlueTrim, matLEDNude, matLEDRib]) {
        m.emissive.setHex(hex);
        m.needsUpdate = true;
    }
    for (const light of _neonLights) {
        light.color.setHex(hex);
    }
    return true;
}

export function getInteriorLedColor() {
    return `#${_neonColor.toString(16).padStart(6, '0')}`;
}

const matAisle = new THREE.MeshStandardMaterial({ color: 0xcc6a6a, roughness: 0.6, metalness: 0.1 });
const matDivider = new THREE.MeshStandardMaterial({ color: 0xc8c0b0, roughness: 0.9 });
const matUpperFloor = new THREE.MeshStandardMaterial({ color: 0xd0c8b8, roughness: 0.8 });
const matFloorPax = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 });

// ===== TEXTURE VẢI/DA DÙNG CHUNG =====
// Cabin cũ phẳng vì mọi bề mặt chỉ có `color` + roughness: nệm, rèm, ghế đều
// là một khối màu loang đều. Hai CanvasTexture nhỏ, tạo 1 lần, dùng chung cho
// mọi lần build (20 <-> 34) — không thêm asset, không thêm draw call.
let _fabricTexShared = null;
let _leatherTexShared = null;
function _weaveTexture(base, line, seed) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = line;
    for (let i = -64; i < 128; i += 6) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 64, 64); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + 64, 0); ctx.lineTo(i, 64); ctx.stroke();
    }
    // Hạt nhiễu cố định (same seed) để không nháy khi đổi cấu hình nội thất.
    let s = seed >>> 0;
    ctx.globalAlpha = 1;
    for (let i = 0; i < 180; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        ctx.fillStyle = (s & 1) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(s & 63, (s >>> 6) & 63, 1, 1);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
function ensureInteriorTextures() {
    if (typeof document === 'undefined') return;
    if (!_fabricTexShared) _fabricTexShared = _weaveTexture('#efede7', '#b9b2a4', 20241124);
    if (!_leatherTexShared) _leatherTexShared = _weaveTexture('#f0e8dc', '#cfc0aa', 19950712);
    const fabricMats = [matFabric, matFabricDark, matSeat, matSeatCushion];
    const leatherMats = [matBrownLeather, matBrownLeatherDark];
    for (const m of fabricMats) {
        if (m.map !== _fabricTexShared) { m.map = _fabricTexShared; m.needsUpdate = true; }
    }
    for (const m of leatherMats) {
        if (m.map !== _leatherTexShared) { m.map = _leatherTexShared; m.needsUpdate = true; }
    }
}

function makeInteriorLedApplier(groups, options = {}) {
    const trimLeds = [];
    for (const name of ["Aisle", "Dashboard"]) {
        groups[name]?.traverse(o => {
            if (o.isMesh && o.material === matLEDBlue) {
                o.material = matLEDBlueTrim;
                trimLeds.push(o);
            }
        });
    }
    const named = ["centerLedLight", "leftLedLight", "rightLedLight", "frontLedLight", "rearLedLight"]
        .map(name => groups.Lights?.getObjectByName(name));
    const stripLights = groups.ledStripLights || [];
    const stripFactors = [0.7, 0.9, 1.0, 1.0, 1.0, 0.9, 0.7];
    // Đăng ký để setInteriorLedColor() đổi màu ánh sáng ngay cả khi đã đổi
    // cấu hình 20 <-> 34 (light object vẫn sống dù bị optimize gỡ khỏi scene).
    for (const pl of [...named, ...stripLights]) {
        if (!pl) continue;
        pl.color.setHex(_neonColor);
        _neonLights.add(pl);
    }

    // Mỗi nhóm LED có ĐÈN RIÊNG. Không dùng max() chung như trước — bật L+2
    // mà đèn trần cũng sáng lên chính là lỗi cần sửa ở đây.
    const groupLights = [
        { name: 'trim', x: 0, y: CEILING_Y - 0.55, z: 3.2, distance: 16, base: 4.0 },
        { name: 'exterior', x: 0, y: CEILING_Y - 0.25, z: 0, distance: 18, base: 4.0 },
        { name: 'body', x: 0, y: 2.20, z: -3.2, distance: 16, base: 4.0 }
    ].map(def => {
        let pl = groups.Lights?.getObjectByName(`${def.name}GroupLight`);
        if (!pl) {
            pl = new THREE.PointLight(0x88ccff, 0, def.distance, 1.0);
            pl.name = `${def.name}GroupLight`;
            pl.position.set(def.x, def.y, def.z);
            pl.userData.ledGroup = def.name;
            pl.userData.base = def.base;
            groups.Lights.add(pl);
        }
        pl.color.setHex(_neonColor);
        _neonLights.add(pl);
        return pl;
    });

    const level = (state, name) => state.master === false
        ? 0
        : Math.max(0, Math.min(1, Number(state[name]) || 0));
    return function applyLedGroups(state) {
        const ceiling = level(state, 'ceiling');
        const trim = level(state, 'trim');
        matLEDBlue.emissiveIntensity = ceiling * 5.0;
        matLEDBlueTrim.emissiveIntensity = trim * 5.0;
        matLEDNude.emissiveIntensity = ceiling * 5.5;
        matLEDRib.emissiveIntensity = ceiling * 3.5;
        // Cụm đồng hồ là đèn nền táp-lô, không nằm trong 4 nhóm LED — chỉ nghe master.
        groups.cabin?.setLedState?.(state);

        // 5 đèn trần + dải LED + đèn phụ CHỈ nghe L+1.
        if (named[0]) named[0].intensity = ceiling * 6.0;
        if (named[1]) named[1].intensity = ceiling * 5.0;
        if (named[2]) named[2].intensity = ceiling * 5.0;
        if (named[3]) named[3].intensity = ceiling * 4.5;
        if (named[4]) named[4].intensity = ceiling * 4.5;
        for (let i = 0; i < stripLights.length; i++) {
            const pl = stripLights[i];
            if (!pl) continue;
            pl.intensity = options.stripFromBase
                ? ceiling * pl.userData.base
                : ceiling * 5.0 * (stripFactors[i] || 0.8);
            pl.visible = true;
        }
        if (options.extraLights) {
            for (const pl of options.extraLights) {
                pl.intensity = ceiling * pl.userData.base * 1.5;
                pl.visible = true;
            }
        }
        // L+2/L+3/L+4: mỗi nhóm một PointLight, chỉ sáng theo level của chính nó.
        // Giữ visible=true dù level=0 để không đổi số light trong shader lúc bấm phím.
        for (const pl of groupLights) {
            pl.intensity = level(state, pl.userData.ledGroup) * pl.userData.base;
            pl.visible = true;
        }
        groups.Led?.traverse(o => {
            if (o.isMesh && (o.material === matLEDBlue || o.material === matLEDNude || o.material === matLEDRib)) {
                o.visible = ceiling > 0;
            }
        });
        for (const o of trimLeds) o.visible = trim > 0;
    };
}

function box(w, h, d, mat, x, y, z, group) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    group.add(m);
    return m;
}

function createPaxTvs(groups, entries) {
    const count = Math.max(1, entries.length);
    const material = new THREE.MeshBasicMaterial({ color: 0x05060a, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.20), material, count);
    mesh.name = "paxTvs";
    mesh.frustumCulled = false;
    // Viền TV: 1 InstancedMesh nữa, LUÔN hiển thị dù màn hình tắt. Trước đây
    // TV là một mặt phẳng đen không khung → trông như lỗ khoét trên vách.
    const bezelMat = new THREE.MeshBasicMaterial({ color: 0x15171c, side: THREE.DoubleSide, toneMapped: false });
    const bezel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.39, 0.25, 0.012), bezelMat, count);
    bezel.name = "paxTvBezels";
    bezel.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const positions = [];
    const on = [];
    entries.forEach((e, i) => {
        dummy.position.set(e.x, e.y, e.z);
        dummy.rotation.set(0, Math.PI, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        positions.push(dummy.position.clone());
        on.push(true);

        dummy.position.set(e.x, e.y, e.z + 0.012); // nằm SAU màn hình 12mm
        dummy.updateMatrix();
        bezel.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = entries.length;
    mesh.instanceMatrix.needsUpdate = true;
    bezel.count = entries.length;
    bezel.instanceMatrix.needsUpdate = true;
    groups.Cabins.add(mesh);
    groups.Cabins.add(bezel);
    return {
        material, positions, count: entries.length,
        setOn(i, value) {
            if (i < 0 || i >= entries.length) return;
            on[i] = !!value;
            dummy.position.copy(positions[i]);
            dummy.rotation.set(0, Math.PI, 0);
            dummy.scale.setScalar(on[i] ? 1 : 0);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            mesh.instanceMatrix.needsUpdate = true;
        },
        getOn(i) { return on[i] === true; },
        setAll(value) { for (let i = 0; i < entries.length; i++) this.setOn(i, value); }
    };
}

// Gộp nhiều hộp thành 1 mesh — dùng cho mọi chi tiết mới để không tăng draw call.
function addMergedDetail(group, geos, mat, name) {
    if (!geos || !geos.length) return null;
    const geo = mergeBoxes(geos);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name || '';
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
}

// Đẩy box đã nằm đúng toạ độ THẾ GIỚI vào bucket để gộp 1 mesh/material.
// Trước đây mỗi chi tiết giường/rèm là 1 Mesh riêng -> hàng trăm draw call.
function pushBoxGeom(list, w, h, d, x, y, z) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    list.push(g);
}

// Trần có hốc: dải dọc + gờ ngang tạo bóng quanh dải LED. LED giữ nguyên tên
// và material nên setLedGroups vẫn điều khiển như cũ (không thêm PointLight).
function addCeilingCoffers(group, z0, z1, ribXs) {
    const geos = [];
    for (const x of ribXs) {
        const g = new THREE.BoxGeometry(0.035, 0.045, z1 - z0);
        g.translate(x, CEILING_Y - 0.025, (z0 + z1) / 2);
        geos.push(g);
    }
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) {
        const g = new THREE.BoxGeometry(W - 0.18, 0.035, 0.045);
        g.translate(0, CEILING_Y - 0.025, z);
        geos.push(g);
    }
    return addMergedDetail(group, geos, matDivider, 'ceilingCoffers');
}

// Gờ ôm 2 bên nệm + nếp gấp chăn/đầu giường. Mọi giường dùng chung 2 mesh gộp.
function addBedComfortDetails(group, beds) {
    const bolsterGeos = [];
    const pipingGeos = [];
    for (const b of beds) {
        for (const sx of [-1, 1]) {
            const g = new THREE.BoxGeometry(0.055, 0.09, b.length * 0.92);
            g.translate(b.x + sx * (b.width / 2 - 0.028), b.y + 0.045, b.z);
            bolsterGeos.push(g);
        }
        const foot = new THREE.BoxGeometry(b.width * 0.85, 0.05, 0.06);
        foot.translate(b.x, b.y + 0.105, b.z - b.length * 0.12 - b.length * 0.45 / 2);
        pipingGeos.push(foot);
        const head = new THREE.BoxGeometry(b.width * 0.90, 0.03, 0.04);
        head.translate(b.x, b.y + 0.09, b.z + b.length / 2 - 0.03);
        pipingGeos.push(head);
    }
    addMergedDetail(group, bolsterGeos, matFabricDark, 'bedBolsters');
    addMergedDetail(group, pipingGeos, matCream, 'bedPiping');
}

// Buồng lái được dựng TRỌN BỘ trong CabinSystem.js (vỏ/ghế/dash/cluster/
// màn hình/nút/vô lăng) — interior.js chỉ cung cấp các nhóm và đèn.
function buildCabin(groups) {
    ensureInteriorTextures();
    groups.cabin = createDriverCabin(groups);
    return groups.cabin;
}

function buildEntryStaircase(Aisle) {
    const PASSENGER_FLOOR_Y = FLOOR_Y;
    if (!_welcomePlateShared.tex) {
        const cv = document.createElement('canvas');
        cv.width = 512; cv.height = 128;
        const cctx = cv.getContext('2d');
        cctx.fillStyle = '#001318';
        cctx.fillRect(0, 0, 512, 128);
        cctx.shadowColor = '#2fb6ff';
        cctx.shadowBlur = 18;
        cctx.fillStyle = '#7fe0ff';
        cctx.font = 'bold 64px sans-serif';
        cctx.textAlign = 'center';
        cctx.textBaseline = 'middle';
        cctx.fillText('WELCOME', 256, 68);
        _welcomePlateShared.tex = new THREE.CanvasTexture(cv);
        _welcomePlateShared.tex.colorSpace = THREE.SRGBColorSpace;
    }
    const welcomeMat = new THREE.MeshBasicMaterial({
        map: _welcomePlateShared.tex, transparent: true, opacity: 0.95,
        side: THREE.DoubleSide, depthWrite: false
    });
    const welcomeGeo = new THREE.PlaneGeometry(0.52, 0.12);
    // Cầu thang cửa -x: 3 bậc + chiếu nghỉ, NẰM TRONG XE, đi thẳng vào trong (+X).
    // LỖI CŨ: 2 bậc với nhịp 0.52 / 0.53 / 0.59 m — cao gấp đôi bậc xe khách thật.
    // Nay chia đều 4 nhịp 0.3275 m: ngưỡng cửa 0.33 → 0.6575 → 0.985 → 1.3125 →
    // chiếu nghỉ 1.64 (FLOOR_Y). Lòng thang z 5.24..5.97 nằm gọn trong khoang cửa
    // thân xe (bus.js: z 5.139..6.189); bậc sâu 0.2067 m.
    const stairZ0 = 5.24, stairZ1 = 5.97;
    const stairW = stairZ1 - stairZ0, stairZ = (stairZ0 + stairZ1) / 2;   // 0.73 / 5.605
    const treadDepth = 0.2067;
    const xInner = -0.52;                 // mép trong bậc trên cùng = mép chiếu nghỉ
    const stepTops = [1.3125, 0.985, 0.6575];  // từ trên (trong) xuống (ngoài)
    const riserLow = [0.985, 0.6575, 0.33];    // đỉnh bậc dưới liền kề
    for (let i = 0; i < stepTops.length; i++) {
        const yTop = stepTops[i];
        // i=0: bậc cao nhất (trong cùng), i tăng: thấp dần ra ngoài (-X)
        const xFar  = xInner - treadDepth * i;
        const xNear = xFar - treadDepth; // phía ngoài (-X), mép ngoài ~ -1.14 (trong xe)
        box(treadDepth, yTop, stairW, matShell, (xNear + xFar) / 2, yTop / 2, stairZ, Aisle);
        const plateY = (riserLow[i] + yTop) / 2;
        const plate = new THREE.Mesh(welcomeGeo, welcomeMat);
        // WELCOME trên mặt đứng riser — hướng -X (về phía người bước lên từ ngoài cửa)
        plate.position.set(xNear - 0.002, plateY, stairZ);
        plate.rotation.y = -Math.PI / 2;
        Aisle.add(plate);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, stairW - 0.06), matLEDBlue);
        lamp.position.set(xNear + 0.01, yTop - 0.015, stairZ);
        Aisle.add(lamp);
    }
    // ---------- CHIẾU NGHỈ ĐẦU CẦU THANG (LANDING) ----------
    // Sàn khách (1.64) dừng ở z = CABIN_END_Z (4.8). Chiếu nghỉ phủ kín lòng
    // cầu thang + dải trước sàn khách, chừa khoang chân tài xế bên +x
    // (x > 0.45, nơi đặt pedal/duỗi chân) — không đụng ghế/vô-lăng/camera.
    // KHOÉT LÒNG THANG (x -0.76..-0.52, z 5.24..5.97): 3 bậc mới cao tới
    // 1.3125 nên nếu phủ kín thì đầu người leo bậc đâm xuyên mặt chiếu nghỉ
    // (đáy 1.58). Vì vậy chiếu nghỉ tách 2 tấm, không chồng nhau:
    //   - tấm A: x -0.76..0.45, z 4.80..5.24  (sau lòng thang)
    //   - tấm B: x -0.52..0.45, z 5.24..5.97  (cạnh lòng thang, tới mặt táp-lô)
    const landX0 = -0.76, landX1 = 0.45;
    const landZ0 = CABIN_END_Z, landZ1 = 5.97;
    const notchX0 = -0.76, notchX1 = xInner;      // -0.76..-0.52
    const landRiserH = PASSENGER_FLOOR_Y - 0.06 - 1.20;   // 0.38: từ sàn lái lên đáy chiếu nghỉ
    const landRiserY = 1.20 + landRiserH / 2;
    const plateY = PASSENGER_FLOOR_Y - 0.03;
    // tấm A
    box(landX1 - landX0, 0.06, stairZ0 - landZ0, matAisle,
        (landX0 + landX1) / 2, plateY, (landZ0 + stairZ0) / 2, Aisle);
    // tấm B (bắt đầu từ mép lòng thang tới mặt táp-lô)
    box(landX1 - notchX1, 0.06, landZ1 - stairZ0, matAisle,
        (notchX1 + landX1) / 2, plateY, (stairZ0 + landZ1) / 2, Aisle);
    // hông +x (về phía tài xế) — giữ nguyên suốt chiều sâu chiếu nghỉ
    box(0.04, landRiserH, landZ1 - landZ0, matShell, landX1 + 0.02, landRiserY,
        (landZ0 + landZ1) / 2, Aisle);
    // hông trước (về phía táp-lô) — chỉ còn phần tấm B
    box(landX1 - notchX1, landRiserH, 0.04, matShell, (notchX1 + landX1) / 2, landRiserY,
        landZ1 + 0.02, Aisle);
    // hông -x: tấm A (x -0.78) — dừng ở lòng thang
    box(0.04, landRiserH, stairZ0 - landZ0, matShell, landX0 - 0.02, landRiserY,
        (landZ0 + stairZ0) / 2, Aisle);
    // Mặt đứng nối bậc trên cùng (1.3125) lên đáy chiếu nghỉ, phía +x của lòng
    // thang (x -0.56..-0.52, z 5.24..5.97) — bậc trên cùng chính là bậc cuối.
    box(0.04, PASSENGER_FLOOR_Y - 0.06 - 1.3125, landZ1 - stairZ0, matShell,
        notchX1 - 0.02, (1.3125 + PASSENGER_FLOOR_Y - 0.06) / 2, (stairZ0 + landZ1) / 2, Aisle);
    // Vách bịt khoảng trống dưới tấm A nhìn từ lòng thang (z 5.20..5.24):
    // từ đỉnh bậc kế (0.985) lên đáy chiếu nghỉ, x -0.76..-0.52.
    box(notchX1 - notchX0, PASSENGER_FLOOR_Y - 0.06 - 0.985, 0.04, matShell,
        (notchX0 + notchX1) / 2, (0.985 + PASSENGER_FLOOR_Y - 0.06) / 2, stairZ0 - 0.02, Aisle);
}

function buildPassengerCabin(groups) {
    const { Beds, Floor, Ceiling, Curtains, Windows, Cabins, Aisle, Led, BodyShell, Lights } = groups;

    // ---------- SÀN KHOANG HÀNH KHÁCH (NÂNG LÊN ~1.0m) ----------
    // Sàn cabin cao 1.00m, CHỈ phủ khoang hành khách (z < CABIN_END_Z = 4.8).
    // Buồng lái GIỮ floor thấp (0.06) như cũ — ghế lái/pedals không bị chôn.
    // Khoang hành lý = khoảng trống 0.31 (BODY_BOTTOM) → 0.92 (đáy sàn),
    // giữ trống hoàn toàn, không mesh interior nào nằm trong đó.
    const PASSENGER_FLOOR_Y = FLOOR_Y;
    // zFront = CABIN_END_Z = 4.8, zRear = -L/2 + 0.15 = -5.85
    const zFront = CABIN_END_Z, zRear = -L / 2 + 0.15;
    const floorSpan = zFront - zRear;
    const floorCz = (zFront + zRear) / 2;
    box(W - 0.1, 0.08, floorSpan, matFloorPax, 0, PASSENGER_FLOOR_Y - 0.04, floorCz, Floor);
    // Mặt bịt khoang hành lý phía trước — CHỪA LỐI CẦU THANG căn theo cửa -x.
    // Staircase (buildEntryStaircase): lòng thang x -1.14..-0.52, z 5.24..5.97.
    // Mở lỗ x -1.12..-0.40, y 0.28..FLOOR_Y để bậc thang đi lên không bị bịt.
    const sealH = PASSENGER_FLOOR_Y - 0.28;
    const sealY = (PASSENGER_FLOOR_Y + 0.28) / 2;
    const stOpenL = -1.12, stOpenR = -0.40;
    const bodyHalf = (W - 0.1) / 2; // 1.15
    // đoạn phải: từ stOpenR tới +bodyHalf
    box(bodyHalf - stOpenR, sealH, 0.06, matShell, (stOpenR + bodyHalf) / 2, sealY, CABIN_END_Z - 0.03, Floor);
    // đoạn trái xa: từ -bodyHalf tới stOpenL
    box(stOpenL - (-bodyHalf), sealH, 0.06, matShell, (-bodyHalf + stOpenL) / 2, sealY, CABIN_END_Z - 0.03, Floor);
    // Vách dưới (toàn thân y 0..0.28) — bịt kín đáy, không nhìn xuyên gầm.
    // Vách dưới (y 0..0.28) — bịt kín đáy, CHỪA LỖ CẦU THANG bên -x (stair gap x -1.12..-0.40)
    box(bodyHalf - stOpenR, 0.28, 0.06, matShell, (stOpenR + bodyHalf) / 2, 0.14, CABIN_END_Z - 0.03, Floor);
    box(stOpenL - (-bodyHalf), 0.28, 0.06, matShell, (-bodyHalf + stOpenL) / 2, 0.14, CABIN_END_Z - 0.03, Floor);
    // Vòm bánh xe trong cabin (sàn mới 1.64m): che phần bánh thò trên mặt sàn
    for (const [wz] of [[3.65], [-2.59]]) {
        for (const side of [1, -1]) {
            box(0.52, 0.18, 1.16, matShell, side * 1.02, PASSENGER_FLOOR_Y + 0.09, wz, Floor);
        }
    }

    // ---------- CẦU THANG LÊN CABIN (buồng lái → khoang hành khách) ----------
    // 4 bậc + 1 riser cuối; chữ WELCOME trên từng mặt đứng riser (LED mũi bậc).
    buildEntryStaircase(Aisle);

    // ---------- HÀNH LANG (chỉ trong khoang hành khách, z < CABIN_END_Z) ----------
    const aisleWidth = 0.8;
    const aisleLength = zFront - zRear;                        // khớp sàn cabin
    const aisleCenterZ = (zFront + zRear) / 2;
    box(aisleWidth, 0.06, aisleLength, matAisle, 0, PASSENGER_FLOOR_Y + 0.02, aisleCenterZ, Aisle);
    for (const side of [1, -1]) {
        box(0.035, 0.035, aisleLength, matLEDBlue, side * (aisleWidth / 2 - 0.025), PASSENGER_FLOOR_Y + 0.07, aisleCenterZ, Aisle);
        box(0.045, 0.05, aisleLength, matDivider, side * (aisleWidth / 2), PASSENGER_FLOOR_Y + 0.04, aisleCenterZ, Aisle);
    }

    // ---------- TRẦN & 3 DẢI LED ----------
    box(W - 0.06, 0.04, L - 0.5, matCream, 0, CEILING_Y + 0.02, 0, Ceiling);
    // Hốc trần (1 mesh gộp): dải LED nằm trong rãnh thay vì dán lên mặt phẳng.
    addCeilingCoffers(Ceiling, zRear + 0.2, zFront - 0.2, [-0.55, 0.55]);

    const centerLed = box(0.06, 0.02, L - 0.8, matLEDNude, 0, CEILING_Y - 0.005, 0.5, Led);
    centerLed.name = "centerLed";

    for (const side of [1, -1]) {
        const sideLed = box(0.04, 0.02, L - 0.8, matLEDBlue, side * 0.22, CEILING_Y - 0.005, 0.5, Led);
        sideLed.name = side > 0 ? "rightLed" : "leftLed";
    }

    for (let z = 3.5; z >= -5.0; z -= 0.45) {
        box(0.45, 0.015, 0.06, matLEDRib, 0, CEILING_Y - 0.005, z, Led);
    }
    for (const side of [1, -1]) {
        box(0.02, 0.03, L - 0.8, matLEDBlue, side * 1.05, CEILING_Y - 0.04, 0.5, Led);
    }

    // ---------- ĐÈN POINT LIGHT ----------
    // Hệ thống đèn cabin thực tế: đèn chính giữa + đèn hai bên + đèn dải LED dọc cabin
    // Tất cả đèn có distance đủ lớn để chiếu toàn bộ cabin 12m, decay = 1.0 (giảm dần tự nhiên)
    
    // Đèn chính giữa - chiếu toàn bộ cabin giữa.
    // Gu luc 0xffeeb8 (trang am), nhung chinh no la diem manh nhat (int 6, dist 18, ngay giua tran)
    // nen no quyet dinh mau anh sang tren ghe/aisle -> lam LED xanh phat ra anh TRANG.
    // Doi sang mau xanh 0x88ccff da dung cua leftLedLight/rightLedLight de dong bo.
    const centerLight = new THREE.PointLight(0x88ccff, 0, 18, 1.0);
    centerLight.position.set(0, CEILING_Y - 0.15, 0);
    centerLight.name = "centerLedLight";
    Lights.add(centerLight);

    // Đèn hai bên (xanh dương nhẹ) - chiếu bên hông ghế ngồi
    const leftLight = new THREE.PointLight(0x88ccff, 0, 16, 1.0);
    leftLight.position.set(-0.8, CEILING_Y - 0.15, 0);
    leftLight.name = "leftLedLight";
    Lights.add(leftLight);

    const rightLight = new THREE.PointLight(0x88ccff, 0, 16, 1.0);
    rightLight.position.set(0.8, CEILING_Y - 0.15, 0);
    rightLight.name = "rightLedLight";
    Lights.add(rightLight);

    // Đèn dải LED dọc cabin - phân bố đều mỗi 2m (7 đèn dọc cabin 12m)
    const ledStripPositions = [5.0, 3.3, 1.6, 0, -1.6, -3.3, -5.0];
    const ledStripLights = [];
    
    for (let i = 0; i < ledStripPositions.length; i++) {
        const z = ledStripPositions[i];
        
        // Đèn dải giữa - dong bo mau xanh voi day LED (matLEDNude da doi sang 0x2fb6ff)
        const centerStrip = new THREE.PointLight(0x88ccff, 0, 10, 1.0);
        centerStrip.position.set(0, CEILING_Y - 0.08, z);
        centerStrip.name = `centerLedStrip_${i}`;
        centerStrip.userData.base = 1.0;
        Lights.add(centerStrip);
        ledStripLights.push(centerStrip);
        
        // Đèn dải hai bên (xanh dương nhẹ)
        for (const side of [1, -1]) {
            const sideStrip = new THREE.PointLight(0x88ccff, 0, 8, 1.0);
            sideStrip.position.set(side * 0.7, CEILING_Y - 0.08, z);
            sideStrip.name = `sideLedStrip_${side}_${i}`;
            sideStrip.userData.base = 0.7;
            Lights.add(sideStrip);
            ledStripLights.push(sideStrip);
        }
    }

    // Đèn đầu/đuôi cabin (gần cửa) - cường độ cao hơn
    const frontLight = new THREE.PointLight(0x88ccff, 0, 12, 1.0);
    frontLight.position.set(0, CEILING_Y - 0.1, L * 0.45);
    frontLight.name = "frontLedLight";
    Lights.add(frontLight);

    const rearLight = new THREE.PointLight(0x88ccff, 0, 12, 1.0);
    rearLight.position.set(0, CEILING_Y - 0.1, -L * 0.45);
    rearLight.name = "rearLedLight";
    Lights.add(rearLight);

    // Lưu tham chiếu cho setInteriorLed
    groups.ledStripLights = ledStripLights;

    // ---------- THÂN XE ----------
    const shellLen = L - 0.6;
    const doorCut = { z0: 5.139, z1: 6.189, y0: 0.307, y1: 2.749 };
    // Vách thân (dải giữa 2 tầng cửa sổ) chỉ thuộc khoang hành khách:
    // không kéo dài qua buồng lái/ghế tài-phụ (lùi mép trước khỏi khu ghế).
    const shellZ0 = -shellLen / 2;
    const shellZ1 = 4.4;
    const paxShellLen = shellZ1 - shellZ0;
    const paxShellCz = (shellZ0 + shellZ1) / 2;
    for (const side of [1, -1]) {
        wallBoxSide(0.04, WIN_LO_BOT - PASSENGER_FLOOR_Y, shellLen, matShell, side * WALL_X, (PASSENGER_FLOOR_Y + WIN_LO_BOT) / 2, 0, BodyShell, side, doorCut);
        wallBoxSide(0.04, WIN_HI_BOT - WIN_LO_TOP, paxShellLen, matShell, side * WALL_X, (WIN_LO_TOP + WIN_HI_BOT) / 2, paxShellCz, BodyShell, side, doorCut);
        box(0.04, CEILING_Y - WIN_HI_TOP, shellLen, matShell, side * WALL_X, (WIN_HI_TOP + CEILING_Y) / 2, 0, BodyShell);
    }

    // ---------- SÀN TẦNG TRÊN ----------
    const upperFloorY = UPPER_FLOOR_Y;
    const floorThick = 0.08;
    const xPosAbs = 0.75;
    const deckRearZ = Math.min(...BED_Z_POSITIONS) - BED_LENGTH / 2;
    const deckFrontZ = Math.max(...BED_Z_POSITIONS) + BED_LENGTH / 2;
    const upperDeckGeos = [];
    for (const side of [1, -1]) {
        const deck = new THREE.BoxGeometry(
            BED_WIDTH + 0.06, floorThick, deckFrontZ - deckRearZ
        );
        deck.translate(side * xPosAbs, upperFloorY, (deckFrontZ + deckRearZ) / 2);
        upperDeckGeos.push(deck);
    }
    const upperDeckGeo = mergeBoxes(upperDeckGeos);
    if (upperDeckGeo) {
        const upperDeck = new THREE.Mesh(upperDeckGeo, matUpperFloor);
        upperDeck.name = "upperDeck20";
        upperDeck.updateMatrix();
        upperDeck.matrixAutoUpdate = false;
        Floor.add(upperDeck);
    }

    // ---------- GIƯỜNG 24 CÁI ----------
    const pillowOffset = -(BED_LENGTH / 2 - 0.25);
    const dividerThick = 0.02;
    const dividerWidth = BED_WIDTH + 0.04;
    const deckBottom = upperFloorY - floorThick / 2;
    const deckTop = upperFloorY + floorThick / 2;
    const partitionGeos = [];
    const detailBeds = [];
    // Gộp 4 loại khối giường theo material — 24 giường × 8 mesh cũ giờ là 4 mesh.
    const bedFrameGeos = [], bedMatGeos = [], bedPillowGeos = [], bedBlanketGeos = [];
    const addPartition = (x, z) => {
        const lowerHeight = deckBottom - PASSENGER_FLOOR_Y;
        const upperHeight = CEILING_Y - deckTop;
        const lower = new THREE.BoxGeometry(dividerWidth, lowerHeight, dividerThick);
        lower.translate(x, PASSENGER_FLOOR_Y + lowerHeight / 2, z);
        partitionGeos.push(lower);
        const upper = new THREE.BoxGeometry(dividerWidth, upperHeight, dividerThick);
        upper.translate(x, deckTop + upperHeight / 2, z);
        partitionGeos.push(upper);
    };

    for (const side of [1, -1]) {
        const xPos = side * xPosAbs;
        for (const z of BED_Z_POSITIONS) {
            const yLow = LOWER_BED_Y;
            detailBeds.push({ x: xPos, z, y: yLow, width: BED_WIDTH, length: BED_LENGTH });
            pushBoxGeom(bedFrameGeos, BED_WIDTH + 0.06, 0.08, BED_LENGTH + 0.06, xPos, yLow - 0.12, z);
            pushBoxGeom(bedMatGeos, BED_WIDTH, 0.14, BED_LENGTH, xPos, yLow, z);
            pushBoxGeom(bedPillowGeos, 0.45, 0.10, 0.30, xPos, yLow + 0.10, z + pillowOffset);
            pushBoxGeom(bedBlanketGeos, BED_WIDTH * 0.85, 0.04, BED_LENGTH * 0.45,
                xPos, yLow + 0.08, z + BED_LENGTH * 0.12);

            const yUp = UPPER_BED_Y;
            detailBeds.push({ x: xPos, z, y: yUp, width: BED_WIDTH, length: BED_LENGTH });
            pushBoxGeom(bedFrameGeos, BED_WIDTH + 0.06, 0.08, BED_LENGTH + 0.06, xPos, yUp - 0.12, z);
            pushBoxGeom(bedMatGeos, BED_WIDTH, 0.14, BED_LENGTH, xPos, yUp, z);
            pushBoxGeom(bedPillowGeos, 0.45, 0.10, 0.30, xPos, yUp + 0.10, z + pillowOffset);
            pushBoxGeom(bedBlanketGeos, BED_WIDTH * 0.85, 0.04, BED_LENGTH * 0.45,
                xPos, yUp + 0.08, z + BED_LENGTH * 0.12);

            addPartition(xPos, z + BED_LENGTH / 2);
            addPartition(xPos, z - BED_LENGTH / 2);
        }
    }
    // 24 giường x 4 khối -> 4 mesh, giữ nguyên material/kích thước/vị trí.
    addMergedDetail(Beds, bedFrameGeos, matBedFrame, 'bedFrames20');
    addMergedDetail(Beds, bedMatGeos, matBrownLeather, 'bedMattresses20');
    addMergedDetail(Beds, bedPillowGeos, matWhite, 'bedPillows20');
    addMergedDetail(Beds, bedBlanketGeos, matBrownLeatherDark, 'bedBlankets20');
    addBedComfortDetails(Beds, detailBeds);

    groups.paxTvEntries = [];
    for (const side of [1, -1]) {
        for (const z of BED_Z_POSITIONS) {
            for (const y of [LOWER_BED_Y, UPPER_BED_Y]) {
                groups.paxTvEntries.push({ x: side * xPosAbs, y: y + 0.55, z: z + BED_LENGTH / 2 - 0.045 });
            }
        }
    }

    const rearZ = BED_Z_POSITIONS[BED_Z_POSITIONS.length - 1] - BED_LENGTH / 2;
    addPartition(-xPosAbs, rearZ);
    addPartition(xPosAbs, rearZ);
    const partitionGeo = mergeBoxes(partitionGeos);
    if (partitionGeo) {
        const partitions = new THREE.Mesh(partitionGeo, matDivider);
        partitions.name = "cabinPartitions20";
        partitions.updateMatrix();
        partitions.matrixAutoUpdate = false;
        Cabins.add(partitions);
    }

    // ---------- CỬA SỔ 2 TẦNG ----------
    for (const side of [1, -1]) {
        const xGlass = side * (WALL_X + 0.01);
        for (const z of BED_Z_POSITIONS) {
            const winLow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, WIN_LO_TOP - WIN_LO_BOT), matGlass);
            winLow.position.set(xGlass, (WIN_LO_BOT + WIN_LO_TOP) / 2, z - 0.50);
            winLow.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            winLow.updateMatrix();
            winLow.matrixAutoUpdate = false;
            Windows.add(winLow);
            const winHi = new THREE.Mesh(new THREE.PlaneGeometry(1.5, WIN_HI_TOP - WIN_HI_BOT), matGlass);
            winHi.position.set(xGlass, (WIN_HI_BOT + WIN_HI_TOP) / 2, z - 0.50);
            winHi.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            winHi.updateMatrix();
            winHi.matrixAutoUpdate = false;
            Windows.add(winHi);
        }
    }

    // ---------- RÈM CỬA ----------
    // REM CUA dung vat lieu module chung (matFabric/matFabricDark/matDark).
    // 6 mesh/ô x 12 ô -> 3 mesh gộp; nếp rèm giữ riêng 1 mesh để giữ tên cũ.
    const curtainFabricGeos = [], curtainDarkGeos = [], curtainRodGeos = [];
    const curtainFoldGeos = [];
    for (const side of [1, -1]) {
        const xCurtain = side * (WALL_X - 0.02);
        const xAisle = side * 0.32;
        for (const z of BED_Z_POSITIONS) {
            pushBoxGeom(curtainFabricGeos, 0.02, WIN_LO_TOP - WIN_LO_BOT, 0.35,
                xCurtain, (WIN_LO_BOT + WIN_LO_TOP) / 2, z - 0.50);
            pushBoxGeom(curtainDarkGeos, 0.02, WIN_HI_TOP - WIN_HI_BOT, 0.35,
                xCurtain, (WIN_HI_BOT + WIN_HI_TOP) / 2, z - 0.50);
            // Nếp rèm: 3 dải mỏng gộp lại, rèm không còn là tấm bìa phẳng.
            for (const [fy0, fy1] of [[WIN_LO_BOT, WIN_LO_TOP], [WIN_HI_BOT, WIN_HI_TOP]]) {
                for (const dz of [-0.11, 0, 0.11]) {
                    const g = new THREE.BoxGeometry(0.026, fy1 - fy0, 0.018);
                    g.translate(xCurtain, (fy0 + fy1) / 2, z - 0.50 + dz);
                    curtainFoldGeos.push(g);
                }
            }
            pushBoxGeom(curtainFabricGeos, 0.025, 0.85, 0.35,
                xAisle, LOWER_BED_Y + 0.02, z + BED_LENGTH / 2 - 0.35);
            pushBoxGeom(curtainDarkGeos, 0.025, 0.75, 0.35,
                xAisle, UPPER_BED_Y + 0.02, z + BED_LENGTH / 2 - 0.35);
            // Tay vịn mép giường hướng lối đi (ngang tầm nệm)
            pushBoxGeom(curtainRodGeos, 0.015, 0.015, BED_LENGTH - 0.1,
                xAisle, LOWER_BED_Y - 0.09, z);
            pushBoxGeom(curtainRodGeos, 0.015, 0.015, BED_LENGTH - 0.1,
                xAisle, UPPER_BED_Y - 0.09, z);
        }
    }
    addMergedDetail(Curtains, curtainFabricGeos, matFabric, 'curtainsFabric20');
    addMergedDetail(Curtains, curtainDarkGeos, matFabricDark, 'curtainsUpper20');
    addMergedDetail(Curtains, curtainRodGeos, matDark, 'curtainRods20');
    addMergedDetail(Curtains, curtainFoldGeos, matFabricDark, 'curtainFolds20');

    // ---------- LED DỌC TẦNG (cắt ngắn, không thò qua cửa buồng lái) ----------
    // z từ 4.8 (vách cabin) lùi về -5.0; đoạn 5.0..6.0 = buồng lái/cửa ra vào
    const xLedType = [L - 7.2, -0.1];   // [độ dài, tâm z]
    for (const side of [1, -1]) {
        const xLed = side * (WALL_X - 0.02);
        const ledLow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, xLedType[0]), matLEDBlue);
        ledLow.position.set(xLed, 2.43, xLedType[1]);
        ledLow.updateMatrix();
        ledLow.matrixAutoUpdate = false;
        Led.add(ledLow);
        const ledUp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, xLedType[0]), matLEDBlue);
        ledUp.position.set(xLed, 3.40, xLedType[1]);
        ledUp.updateMatrix();
        ledUp.matrixAutoUpdate = false;
        Led.add(ledUp);
    }
}

export function createBusInterior() {
    const root = new THREE.Group();
    root.name = "busInterior";

    const groups = {};
    const names = ["Beds", "Floor", "Ceiling", "Curtains", "Windows",
                   "DriverArea", "Dashboard", "Lights", "Cabins", "Aisle", "Led", "BodyShell"];
    for (const name of names) {
        groups[name] = new THREE.Group();
        groups[name].name = name;
        root.add(groups[name]);
    }

    root.cabin = buildCabin(groups);
    buildPassengerCabin(groups);
    root.paxTv = createPaxTvs(groups, groups.paxTvEntries || []);

    const lights = [];
    const mkLight = (x, y, z, intensity) => {
        const pl = new THREE.PointLight(0x9fd8ff, intensity, 8, 2);
        pl.position.set(x, y, z);
        pl.userData.base = intensity;
        groups.Lights.add(pl);
        lights.push(pl);
    };
    mkLight(0, CEILING_Y - 0.15, 2.0, 1.0);
    mkLight(0, CEILING_Y - 0.15, -3.0, 1.0);
    mkLight(0, 2.2, 2.0, 0.8);
    mkLight(0, 2.2, -3.0, 0.8);
    mkLight(0, 3.0, 5.0, 1.8);

    const applyLedGroups = makeInteriorLedApplier(groups, { extraLights: lights });
    root.setLedGroups = applyLedGroups;
    root.setInteriorLed = (on) => applyLedGroups({ ceiling: on, trim: on, exterior: on, body: on });
    root.setInteriorLed(true);

    return root;
}

// =====================================================================
// CẤU HÌNH NỘI THẤT 34 GIƯỜNG VIP (3 DÃY, 2 LỐI ĐI)
// ---------------------------------------------------------------------
// BỔ SUNG MỚI (đặt ở CUỐI file, KHÔNG đụng cấu hình 20 phòng ở trên).
//
// CƠ SỞ THIẾT KẾ (đo từ catalogue THACO + quy định giường VN):
//   * THACO MOBIHOME 120 phiên bản 34 giường: "khoang hành khách thiết kế
//     3 dãy giường tối ưu không gian" + "sàn lót 2 dãy LED nằm trần"
//     (catalogue-busgiuong-2024-1.pdf) -> đúng 3 dãy / 2 lối / 2 dải LED.
//   * Quy định giường VN: rộng >= 48cm, dài >= 165cm.
//     Dãy BÊN đạt chuẩn (0.52 x 1.70). Dãy GIỮA chỉ 0.54 x 1.37 vì phải nhét
//     7 khoang vào 9.75m còn lại sau buồng lái (12m thân xe, 34 giường) —
//     đây là thiếu hụt có từ trước (cũ: 1.40), KHÔNG phải do lần sửa này.
//   * Khoang trong xe rộng 2.30m (WALL_X = 1.15) -> chia:
//       khung bên 0.56 | lối đi 0.30 | khung giữa 0.58 | lối đi 0.30 | khung bên 0.56
//     (tổng đúng 2.30m — KHÔNG vật thể nào xuyên nhau).
//   * Giường giữa 1.37m với BƯỚC 1.39m -> giữa 2 khoang liền kề có khe
//     0.02m đúng bằng bề dày vách ngăn: vách TRƯỚC/SAU mỗi khoang nằm gọn
//     trong khe nên mặt vách chỉ TIẾP XÚC mép nệm/khung, không lấn 1mm.
//     7 giường 1.37 + 8 vách 0.02 = 9.75m, từ z 3.815 (vách đầu) lùi về
//     z -5.925 (vách cuối) — nằm trong khoang [-5.95 .. 4.05]. Vách đầu lùi
//     khỏi lưng ghế tài/phụ (z 4.21) 0.395m để hành khách rẽ vào làn 34P.
//     (Trước đây dãy giữa để 1.42m dính liền nhau, không còn khe đặt vách
//     -> 7 giường nối đuôi thành 1 khối, thiếu vách ngăn riêng tư VIP.)
//     Chi tiết: buildCenterRowPartitions34 ở CUỐI file.
//   * Bố cục: bên trái 5 + giữa 7 + bên phải 5 = 17 mỗi tầng, 2 tầng = 34.
//
// AN TOÀN HÌNH HỌC: mọi giường nằm trong khoang z [-5.95 .. 4.05], cao
//   y 0.55..1.75 (dưới trần 3.20), rộng x [-1.15 .. 1.15] — không cắt qua
//   tường sau, trần hay vỏ xe.
//
// HIỆU NĂNG: dải LED dùng 5 PointLight (2 lối + 2 đầu + 1 phụ) thay vì 26
//   như cấu hình 20 phòng — mỗi PointLight thêm vào scene đều làm shader của
//   MỌI vật liệu phải lặp thêm 1 vòng ánh sáng (rất nặng trên iGPU N5000).
// =====================================================================
// Gộp nhiều BoxGeometry thành 1 (tự chứa, KHÔNG thêm import mới — chỉ dùng
// THREE đã có sẵn trong file). Mọi box đều có cùng bộ thuộc tính
// (position/normal/uv) nên nối mảng là an toàn.
function mergeBoxes(geos) {
    if (!geos || !geos.length) return null;
    const parts = [];
    let total = 0;
    for (const g of geos) {
        const n = g.index ? g.toNonIndexed() : g;
        parts.push({ src: g, geo: n });
        total += n.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let off = 0;
    for (const p of parts) {
        const n = p.geo;
        const c = n.attributes.position.count;
        pos.set(n.attributes.position.array, off * 3);
        if (n.attributes.normal) nor.set(n.attributes.normal.array, off * 3);
        if (n.attributes.uv) uv.set(n.attributes.uv.array, off * 2);
        off += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    for (const p of parts) {
        if (p.geo !== p.src) p.geo.dispose();
        p.src.dispose();
    }
    return out;
}

const CFG34 = {
    FLOOR_Y: 1.64,          // sàn khoang hành khách (nâng bằng mặt nệm tầng 1)
    LOWER_Y: 1.76,          // mặt nệm tầng dưới (đặt trên sàn mới)
    UPPER_Y: 2.70,          // mặt nệm tầng trên (trên sàn/vách phân tầng UPPER_FLOOR_Y)
    SIDE_BED_W: 0.52,       // bề rộng giường 2 dãy bên
    CENTER_BED_W: 0.54,     // bề rộng giường dãy giữa
    SIDE_BED_L: 1.70,       // chiều dài giường bên
    // LỖI CŨ: giường giữa dài 1.40, bước 1.42, tâm đầu 3.30 -> vách đầu hàng
    // giữa ở z 4.02, chỉ cách lưng ghế tài/phụ (z 4.21) đúng 0.19 m. Hành khách
    // từ khe hai ghế (x 0.15) muốn rẽ vào làn 34P (x 0.43) phải có >= 0.34 m
    // (đường kính thân) → trước đây lấn xuyên vách 0.08 m. Nay rút còn 1.37
    // (bước 1.39, tâm đầu 3.11): vách đầu lùi về z 3.815, lối vào rộng 0.395 m,
    // vách cuối 3.11-6*1.39-0.695 = -5.925 vẫn nằm trong khoang (REAR_Z -5.95).
    CENTER_BED_L: 1.37,     // chiều dài giường giữa (bước 1.39 -> khe 0.02 đặt vách)
    SIDE_X: 0.87,           // |x| tâm giường bên  (khung 0.56 -> 0.59..1.15)
    CENTER_X: 0.00,         // tâm dãy giữa (đối xứng)
    AISLE_X: 0.43,          // |x| tâm lối đi       (0.27 .. 0.59)
    AISLE_W: 0.32,
    Z_FIRST: 3.00,          // tâm giường bên đầu tiên
    Z_STEP: 2.00,          // bước giữa 2 giường bên
    Z_CENTER_FIRST: 3.11,   // tâm giường giữa đầu tiên (lùi 0.19 để mở lối vào làn)
    Z_CENTER_STEP: 1.39,
    FRONT_Z: 4.05,          // mép trước khoang hành khách
    REAR_Z: -5.95           // mép sau khoang hành khách
};

function buildPassengerCabin34(groups) {
    const { Beds, Floor, Ceiling, Curtains, Windows, Cabins, Aisle, Led, BodyShell, Lights } = groups;
    const C = CFG34;
    const half = C.AISLE_W * 0.5;
    const aisleZ1Clamp = Math.max(C.REAR_Z, -L / 2 + 0.15);   // kẹp trong mặt sàn
    const aisleZ0Clamp = Math.min(C.FRONT_Z, CABIN_END_Z);
    const aisleZ0 = aisleZ0Clamp, aisleZ1 = aisleZ1Clamp;
    const aisleLen = aisleZ0 - aisleZ1;
    const aisleCz = (aisleZ0 + aisleZ1) * 0.5;

    // ---------- SÀN KHOANG HÀNG KHÁCH (NÂNG LÊN 1.0m) ----------
    // Chỉ phủ khoang hành khách (z ≤ CABIN_END_Z), khớp cấu hình 20 phòng.
    // Buồng lái GIỮ sàn thấp (0.06). Khoang hành lý = khoảng trống gầm xe.
    const zFront = CABIN_END_Z, zRear = -L / 2 + 0.15;
    box(W - 0.1, 0.08, zFront - zRear, matFloorPax, 0, C.FLOOR_Y - 0.04, (zFront + zRear) / 2, Floor);
    // Mặt bịt khoang hành lý phía trước — CHỪA LỐI CẦU THANG căn theo cửa -x.
    const sealH = C.FLOOR_Y - 0.28;
    const sealY = (C.FLOOR_Y + 0.28) / 2;
    const stOpenL = -1.12, stOpenR = -0.40;
    const bodyHalf = (W - 0.1) / 2;
    box(bodyHalf - stOpenR, sealH, 0.06, matShell, (stOpenR + bodyHalf) / 2, sealY, CABIN_END_Z - 0.03, Floor);
    box(stOpenL - (-bodyHalf), sealH, 0.06, matShell, (-bodyHalf + stOpenL) / 2, sealY, CABIN_END_Z - 0.03, Floor);
    // Vách dưới (y 0..0.28) — bịt kín đáy, CHỪA LỖ CẦU THANG bên -x (stair gap x -1.12..-0.40)
    box(bodyHalf - stOpenR, 0.28, 0.06, matShell, (stOpenR + bodyHalf) / 2, 0.14, CABIN_END_Z - 0.03, Floor);
    box(stOpenL - (-bodyHalf), 0.28, 0.06, matShell, (-bodyHalf + stOpenL) / 2, 0.14, CABIN_END_Z - 0.03, Floor);
    // Vòm bánh xe (khớp cấu hình 20 phòng, sàn mới 1.64m)
    for (const [wz] of [[3.65], [-2.59]]) {
        for (const side of [1, -1]) {
            box(0.52, 0.18, 1.16, matShell, side * 1.02, C.FLOOR_Y + 0.09, wz, Floor);
        }
    }

    // ---------- 2 LỐI ĐI (2 dãy) ----------
    for (const side of [1, -1]) {
        const ax = side * C.AISLE_X;
        box(C.AISLE_W, 0.06, aisleLen, matAisle, ax, C.FLOOR_Y + 0.02, aisleCz, Aisle);
        // viền LED 2 bên lối đi + vách ngăn
        for (const e of [1, -1]) {
            box(0.035, 0.035, aisleLen, matLEDBlue, ax + e * (half - 0.025), C.FLOOR_Y + 0.07, aisleCz, Aisle);
            box(0.045, 0.05, aisleLen, matDivider, ax + e * half, C.FLOOR_Y + 0.04, aisleCz, Aisle);
        }
    }

    // ---------- CẦU THANG LÊN CABIN (dùng chung với cấu hình 20 phòng) ----------
    buildEntryStaircase(Aisle);

    // ---------- TRẦN + 2 DẢI LED NẰM TRẦN (trên 2 lối đi) ----------
    box(W - 0.06, 0.04, L - 0.5, matCream, 0, CEILING_Y + 0.02, 0, Ceiling);
    // Hốc trần riêng cho 2 lối đi (1 mesh gộp, không đụng 2 dải LED tên cũ).
    addCeilingCoffers(Ceiling, aisleZ1 + 0.2, aisleZ0 - 0.2, [0, -0.78, 0.78]);
    for (const side of [1, -1]) {
        const ax = side * C.AISLE_X;
        // dải LED dọc nằm trần TRÊN ĐÚNG LỐI ĐI
        const strip = box(0.05, 0.02, aisleLen, matLEDNude, ax, CEILING_Y - 0.005, aisleCz, Led);
        strip.name = side > 0 ? "rightLed34" : "leftLed34";
        // sọc LED ngang trên mỗi lối đi
        for (let z = C.FRONT_Z - 0.3; z > C.REAR_Z + 0.2; z -= 0.45) {
            box(C.AISLE_W - 0.04, 0.015, 0.06, matLEDRib, ax, CEILING_Y - 0.005, z, Led);
        }
        // dải LED dọc sát vỏ xe — cắt tại vách cabin (z=4.8), không thò qua cửa
        box(0.02, 0.03, 9.9, matLEDBlue, side * (WALL_X - 0.02), CEILING_Y - 0.04, -0.1, Led);
    }

    // ---------- THÂN XE (2 bên) + sàn tầng trên ----------
    const shellLen = L - 0.6;
    const doorCut = { z0: 5.139, z1: 6.189, y0: 0.307, y1: 2.749 };
    // Vách thân (dải giữa 2 tầng cửa sổ) giới hạn trong khoang hành khách,
    // không lấn buồng lái/ghế tài-phụ (khớp 20P).
    const shellZ0 = -shellLen / 2;
    const shellZ1 = 4.4;
    const paxShellLen = shellZ1 - shellZ0;
    const paxShellCz = (shellZ0 + shellZ1) / 2;
    const upperDeckGeos = [];
    for (const side of [1, -1]) {
        // KHÔNG dựng sàn tầng trên ở đây: sàn dãy bên đã được dựng theo đúng
        // phạm vi giường (sideDeck bên dưới). Bản cũ trải zFront=4.8 → zRear
        // = -6.25 nên thò 0.95m về phía buồng lái, thành 2 miếng lơ lửng
        // ngay trên ghế tài xế và trùng lặp với sideDeck (z-fighting).
        wallBoxSide(0.04, WIN_LO_BOT - C.FLOOR_Y, shellLen, matShell, side * WALL_X, (C.FLOOR_Y + WIN_LO_BOT) / 2, 0, BodyShell, side, doorCut);
        wallBoxSide(0.04, WIN_HI_BOT - WIN_LO_TOP, paxShellLen, matShell, side * WALL_X, (WIN_LO_TOP + WIN_HI_BOT) / 2, paxShellCz, BodyShell, side, doorCut);
        box(0.04, CEILING_Y - WIN_HI_TOP, shellLen, matShell, side * WALL_X, (WIN_HI_TOP + CEILING_Y) / 2, 0, BodyShell);
    }

    // ---------- DỰNG GIƯỜNG ----------
    // Một giường = khung + nệm + gối + chăn (cùng vật liệu & tỷ lệ cấu hình
    // 20 phòng). Geometry gộp theo vật liệu: 34 giường x 4 chi tiết = 136
    // mesh rời -> 4 mesh (giảm draw call, quan trọng cho iGPU N5000).
    const bedFrameGeo = [], bedMatGeo = [], bedPillowGeo = [], bedBlanketGeo = [];
    const bedBolsterGeo = [], bedPipingGeo = [];
    let bedCount = 0;
    const pushBox = (arr, w, h, d, x, y, z) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        arr.push(g);
    };
    // framePadZ: mức nhô thêm của KHUNG so với nệm theo chiều dài (mặc định
    // 0.04 như cấu hình 20 phòng / 2 dãy bên). Dãy giữa dùng 0 để khung
    // không tràn vào khe 0.02m — nơi đặt vách ngăn khoang (nếu khung tràn
    // vào khe thì vách sẽ cắt ngang khung giường).
    const buildBed = (x, z, y, bedLen, bedW, framePadZ = 0.04) => {
        pushBox(bedFrameGeo, bedW + 0.04, 0.08, bedLen + framePadZ, x, y - 0.12, z);
        pushBox(bedMatGeo, bedW, 0.14, bedLen, x, y, z);
        pushBox(bedPillowGeo, bedW * 0.64, 0.10, 0.28, x, y + 0.10, z - bedLen / 2 + 0.22);
        pushBox(bedBlanketGeo, bedW * 0.85, 0.04, bedLen * 0.45, x, y + 0.08, z + bedLen * 0.12);
        // Gờ ôm/nếp chăn — nằm TRONG bề rộng nệm, không lấn khe 0.02m của dãy giữa.
        for (const sx of [-1, 1]) {
            pushBox(bedBolsterGeo, 0.05, 0.085, bedLen * 0.92, x + sx * (bedW / 2 - 0.025), y + 0.042, z);
        }
        pushBox(bedPipingGeo, bedW * 0.85, 0.045, 0.055, x, y + 0.10, z - bedLen * 0.12 - bedLen * 0.45 / 2);
        pushBox(bedPipingGeo, bedW * 0.90, 0.03, 0.04, x, y + 0.09, z + bedLen / 2 - 0.03);
        bedCount++;
    };

    // 2 dãy bên: 5 giường mỗi bên, mỗi tầng (tổng 10 + 10)
    // Chừa khe đúng bề dày sàn tầng trên để các vách không cắt xuyên mặt sàn.
    const ledgeY0 = UPPER_FLOOR_Y - 0.04;          // mép dưới sàn tầng trên 2.45
    const ledgeY1 = UPPER_FLOOR_Y + 0.04;          // mép trên               2.53
    const wallW = C.SIDE_BED_W - 0.02;            // 0.50
    const wallThick = 0.02;
    const wallZ = C.SIDE_BED_L / 2 + 0.03;        // 0.88 — trong khe 0.30
    const sideWallGeos = [];
    const swPush = (w, h, d, x, y, z) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        sideWallGeos.push(g);
    };
    for (const side of [1, -1]) {
        // Sàn tầng trên dãy bên (mặt deck dưới giường tầng trên)
        const sideDeckRearZ = C.Z_FIRST - 4 * C.Z_STEP - C.SIDE_BED_L / 2;
        const sideDeckFrontZ = C.Z_FIRST + C.SIDE_BED_L / 2;
        const sideDeck = new THREE.BoxGeometry(C.SIDE_BED_W + 0.04, 0.08, sideDeckFrontZ - sideDeckRearZ);
        sideDeck.translate(side * C.SIDE_X, UPPER_FLOOR_Y, (sideDeckFrontZ + sideDeckRearZ) / 2);
        upperDeckGeos.push(sideDeck);
        for (let i = 0; i < 5; i++) {
            const z = C.Z_FIRST - i * C.Z_STEP;
            const x = side * C.SIDE_X;
            for (const y of [C.LOWER_Y, C.UPPER_Y]) {
                buildBed(x, z, y, C.SIDE_BED_L, C.SIDE_BED_W);
            }
            for (const dz of [1, -1]) {
                const wz = z + dz * wallZ;
                // Hai đoạn vách gặp sàn tầng trên ở y=2.45 và y=2.53.
                swPush(wallW, ledgeY0 - C.FLOOR_Y, wallThick, x, (C.FLOOR_Y + ledgeY0) / 2, wz);
                swPush(wallW, CEILING_Y - ledgeY1, wallThick, x, (ledgeY1 + CEILING_Y) / 2, wz);
            }
        }
    }
    if (sideWallGeos.length) {
        const swGeo = mergeBoxes(sideWallGeos);
        if (swGeo) {
            const swMesh = new THREE.Mesh(swGeo, matDivider);
            swMesh.name = "sideWalls34";
            swMesh.updateMatrix();
            swMesh.matrixAutoUpdate = false;
            Cabins.add(swMesh);
        }
    }

    // dãy giữa: 7 giường mỗi tầng (tổng 14) — khung KHÔNG nhô thêm theo z
    // (framePadZ=0) để giữ trống khe 0.02m đặt vách ngăn khoang.
    // Sàn tầng trên dãy giữa làm liền mạch để không hở khe 0.02m giữa các khoang.
    {
        const centerDeckRearZ = C.Z_CENTER_FIRST - 6 * C.Z_CENTER_STEP - C.CENTER_BED_L / 2;
        const centerDeckFrontZ = C.Z_CENTER_FIRST + C.CENTER_BED_L / 2;
        const centerDeck = new THREE.BoxGeometry(C.CENTER_BED_W + 0.04, 0.08, centerDeckFrontZ - centerDeckRearZ);
        centerDeck.translate(C.CENTER_X, UPPER_FLOOR_Y, (centerDeckFrontZ + centerDeckRearZ) / 2);
        upperDeckGeos.push(centerDeck);
    }
    for (let i = 0; i < 7; i++) {
        const z = C.Z_CENTER_FIRST - i * C.Z_CENTER_STEP;
        for (const y of [C.LOWER_Y, C.UPPER_Y]) {
            buildBed(C.CENTER_X, z, y, C.CENTER_BED_L, C.CENTER_BED_W, 0);
        }
    }

    groups.paxTvEntries = [];
    for (const side of [1, -1]) {
        for (let i = 0; i < 5; i++) {
            const z = C.Z_FIRST - i * C.Z_STEP;
            for (const y of [C.LOWER_Y, C.UPPER_Y]) {
                groups.paxTvEntries.push({ x: side * C.SIDE_X, y: y + 0.55, z: z + C.SIDE_BED_L / 2 - 0.045 });
            }
        }
    }
    for (let i = 0; i < 7; i++) {
        const z = C.Z_CENTER_FIRST - i * C.Z_CENTER_STEP;
        for (const y of [C.LOWER_Y, C.UPPER_Y]) {
            groups.paxTvEntries.push({ x: C.CENTER_X, y: y + 0.50, z: z + C.CENTER_BED_L / 2 - 0.02 });
        }
    }

    // VÁCH NGĂN KHOANG GIƯỜNG DÃY GIỮA — trước đây dãy giữa KHÔNG có vách
    // (7 giường nối đuôi thành 1 khối, mất cảm giác riêng tư VIP) và chỉ có
    // 2 "vách bên" chạy dọc cao 0.55m tại x=±0.28 — tấm vách đó CẮT NGANG
    // nệm/khung giường tầng dưới (nệm mặt trên y=0.74, khung 0.55..0.63).
    // Nay bỏ 2 tấm sai đó, thay bằng vách TRƯỚC/SÁU cho từng khoang, đúng
    // ngôn ngữ thiết kế của 2 dãy bên (xem buildCenterRowPartitions34 ở cuối
    // file — khai báo hàm ở cuối để không đụng code cũ).
    buildCenterRowPartitions34(groups);
    const upperDeckGeo = mergeBoxes(upperDeckGeos);
    if (upperDeckGeo) {
        const upperDeck = new THREE.Mesh(upperDeckGeo, matUpperFloor);
        upperDeck.name = "upperDeck34";
        upperDeck.updateMatrix();
        upperDeck.matrixAutoUpdate = false;
        Floor.add(upperDeck);
    }

    // ---------- CỬA SỔ + RÈM (2 dãy bên, 2 tầng) ----------
    const curtainFoldGeos34 = [];
    for (const side of [1, -1]) {
        const xGlass = side * (WALL_X + 0.01);
        const xCurtain = side * (WALL_X - 0.02);
        for (let i = 0; i < 5; i++) {
            const z = C.Z_FIRST - i * C.Z_STEP;
            // cửa sổ tầng dưới + tầng trên
            for (const [yBot, yTop] of [[WIN_LO_BOT, WIN_LO_TOP], [WIN_HI_BOT, WIN_HI_TOP]]) {
                const win = new THREE.Mesh(new THREE.PlaneGeometry(C.SIDE_BED_L - 0.20, yTop - yBot), matGlass);
                win.position.set(xGlass, (yBot + yTop) / 2, z);
                win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
                win.updateMatrix(); win.matrixAutoUpdate = false;
                Windows.add(win);
            }
            // rèm (nằm trong khoang, không xuyên ra ngoài vỏ xe)
            for (const [yBot, yTop] of [[WIN_LO_BOT, WIN_LO_TOP], [WIN_HI_BOT, WIN_HI_TOP]]) {
                const curt = new THREE.Mesh(new THREE.BoxGeometry(0.02, yTop - yBot, 0.30), matFabric);
                curt.position.set(xCurtain, (yBot + yTop) / 2, z - C.SIDE_BED_L / 2 + 0.15);
                curt.updateMatrix(); curt.matrixAutoUpdate = false;
                Curtains.add(curt);
            }
            // Nếp rèm 34P — 3 dải mỏng x 2 tầng, gộp thành 1 mesh.
            for (const [fy0, fy1] of [[WIN_LO_BOT, WIN_LO_TOP], [WIN_HI_BOT, WIN_HI_TOP]]) {
                for (const dz of [-0.10, 0, 0.10]) {
                    const g = new THREE.BoxGeometry(0.026, fy1 - fy0, 0.018);
                    g.translate(xCurtain, (fy0 + fy1) / 2, z - C.SIDE_BED_L / 2 + 0.15 + dz);
                    curtainFoldGeos34.push(g);
                }
            }
        }
    }
    addMergedDetail(Curtains, curtainFoldGeos34, matFabricDark, 'curtainFolds34');

    // ---------- ĐÈN (5 PointLight: 2 lối đi + 2 đầu + 1 phụ) ----------
    // Gộp geometry giường vừa dựng thành 4 mesh (1 draw call / vật liệu).
    const addMerged = (arr, mat, name) => {
        if (!arr.length) return;
        const merged = mergeBoxes(arr);
        if (!merged) return;
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = name || '';
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        Beds.add(mesh);
    };
    addMerged(bedFrameGeo, matBedFrame);
    addMerged(bedMatGeo, matBrownLeather);
    addMerged(bedPillowGeo, matWhite);
    addMerged(bedBlanketGeo, matBrownLeatherDark);
    // 34 giường x (2 gờ + 2 nếp) vẫn chỉ thành 2 mesh — iGPU không khóc.
    addMerged(bedBolsterGeo, matFabricDark, 'bedBolsters34');
    addMerged(bedPipingGeo, matCream, 'bedPiping34');
    Beds.userData.bedCount = bedCount;

    const mkPoint = (x, y, z, intensity, dist, name) => {
        const pl = new THREE.PointLight(0x88ccff, intensity, dist, 1.0);
        pl.position.set(x, y, z);
        pl.name = name;
        pl.userData.base = intensity;
        Lights.add(pl);
        return pl;
    };
    const led34 = [];
    led34.push(mkPoint(C.AISLE_X, CEILING_Y - 0.12, 2.20, 5.0, 14, "aisleLightR"));
    led34.push(mkPoint(-C.AISLE_X, CEILING_Y - 0.12, 2.20, 5.0, 14, "aisleLightL"));
    led34.push(mkPoint(C.AISLE_X, CEILING_Y - 0.12, -2.60, 4.0, 14, "aisleLightR2"));
    led34.push(mkPoint(-C.AISLE_X, CEILING_Y - 0.12, -2.60, 4.0, 14, "aisleLightL2"));
    led34.push(mkPoint(0, CEILING_Y - 0.10, C.FRONT_Z - 0.60, 3.0, 10, "frontLed34"));
    groups.ledStripLights = led34;
}

/**
 * Tạo nội thất xe khách 34 giường VIP (3 dãy, 2 lối đi, 2 dải LED trần).
 * Cấu hình ĐỘC LẬP — không đụng tới cấu hình 20 phòng ở trên file.
 * Driver cabin dùng lại đúng hàm buildCabin() của cấu hình gốc (cùng thân xe).
 */
export function createBusInterior34() {
    const root = new THREE.Group();
    root.name = "busInterior34";

    const groups = {};
    const names = ["Beds", "Floor", "Ceiling", "Curtains", "Windows",
        "DriverArea", "Dashboard", "Lights", "Cabins", "Aisle", "Led", "BodyShell"];
    for (const name of names) {
        groups[name] = new THREE.Group();
        groups[name].name = name;
        root.add(groups[name]);
    }

    root.cabin = buildCabin(groups);              // cabin lái dùng chung (thân xe giống nhau)
    buildPassengerCabin34(groups);    // khoang hành khách 34 giường (MỚI)
    root.paxTv = createPaxTvs(groups, groups.paxTvEntries || []);

    const applyLedGroups = makeInteriorLedApplier(groups, { stripFromBase: true });
    root.setLedGroups = applyLedGroups;
    root.setInteriorLed = (on) => applyLedGroups({ ceiling: on, trim: on, exterior: on, body: on });
    root.setInteriorLed(true);
    root.configId = "BED34";
    return root;
}

// =====================================================================
// TỐI ƯU: GỘP ĐÈN CABIN (GIẢM numPointLight TRONG SCENE)
// ---------------------------------------------------------------------
// BẰNG CHỨNG (đo được, không phải phỏng đoán):
//   Nội thất 20 phòng tạo **31 PointLight**; cộng đèn đường pool (6) + đèn
//   đuôi (1) = **38 PointLight trong scene**. Trong Three.js, `numPointLights`
//   nằm trong program cache key và MỌI fragment shader của MeshStandardMaterial
//   phải LẶP 38 VÒNG ánh sáng point cho mỗi pixel. Trên iGPU Intel UHD 605
//   (Pentium N5000) đo được frame ~1.1s -> `[PERF] Spikes ... TB 1130.6ms`,
//   chunk dựng không kịp -> "không load vào game".
//
// CÁCH SỬA (không đụng code cũ, không mất nội dung):
//   - GIỮ NGUYÊN 5 đèn chính (center/left/right/front/rear) — chúng quyết định
//     màu và độ sáng cabin, và `setInteriorLed` vẫn điều khiển được.
//   - 26 đèn phụ (21 dải LED strip + 5 đèn mkLight) -> gộp còn **4 đèn đại
//     diện** đặt dọc lối đi, TĂNG `userData.base` để tổng độ sáng tương đương
//     (intensity nhân theo level trần: L bật/tắt, L+n đổi mạnh/yếu).
//   - MESH dải LED (cái dải sáng nhìn thấy) GIỮ NGUYÊN -> hình ảnh không đổi.
//   - 38 -> 16 PointLight trong scene (giảm ~58% chi phí shader).
// LƯU Ý: đổi số PointLight làm đổi program cache key -> Three.js biên dịch lại
// shader 1 lần. Việc này chạy LÚC KHỞI ĐỘNG GAME (trước frame đầu tiên có
// thế giới) nên không gây giật giữa chơi.
// =====================================================================
export function optimizeInteriorLights(root) {
    const out = { before: 0, after: 0, merged: 0 };
    if (!root) return out;
    const lightsGrp = root.getObjectByName('Lights');
    if (!lightsGrp) return out;

    const all = [];
    lightsGrp.traverse((o) => { if (o.isPointLight) all.push(o); });
    out.before = all.length;
    if (all.length <= 8) { out.after = all.length; return out; }   // 34 giường: đã gọn

    // 5 đèn chính (được đặt tên) giữ nguyên; phần còn lại gộp.
    const KEEP = new Set(['centerLedLight', 'leftLedLight', 'rightLedLight', 'frontLedLight', 'rearLedLight']);
    const main = all.filter((l) => KEEP.has(l.name));
    // 3 đèn riêng của L+2/L+3/L+4 phải sống sót qua bước gộp đèn.
    const groupOnly = all.filter((l) => !!l.userData.ledGroup);
    const extra = all.filter((l) => !KEEP.has(l.name) && !l.userData.ledGroup);

    // Giữ 4 đèn đại diện, dời dọc lối đi (trục z), tăng công suất + tầm với.
    const kept = extra.slice(0, 4);
    const pos = [[0, 3.45, 3.6], [0, 3.45, 0.9], [0, 3.45, -1.9], [0, 3.45, -4.6]];
    for (let i = 0; i < kept.length; i++) {
        const l = kept[i];
        l.position.set(pos[i][0], pos[i][1], pos[i][2]);
        l.userData.base = 3.0;      // intensity = level trần * base * 1.5
        l.distance = 15;
        l.intensity = 15;           // áp ngay (trước lần setInteriorLed sau đó)
    }
    // Gỡ các đèn dư khỏi SCENE (giữ object trong group để setInteriorLed vẫn
    // chạy được, chỉ là chúng không chiếu sáng nữa).
    for (const l of extra.slice(4)) {
        if (l.parent) l.parent.remove(l);
        out.merged++;
    }
    out.after = main.length + groupOnly.length + kept.length;
    return out;
}

/**
 * Chuyển COCKPIT (màn hình/đồng hồ/nút/joystick) từ interior cũ sang mới.
 * bus.js gắn cockpit vào GỐC của interior (con trực tiếp, không thuộc nhóm
 * nào) -> đổi cấu hình mà không chuyển thì màn hình tài xế biến mất.
 * Giữ nguyên local transform khi re-parent (cùng gốc toạ độ).
 */
export function migrateInteriorCockpit(oldRoot, newRoot) {
    // Cabin rebuild: mọi mesh cabin nằm trong nhóm chuẩn (DriverArea/
    // Dashboard/...) và cấu hình mới tự dựng cabin riêng. bus.setInteriorReference()
    // re-apply telemetry/neon/clock/LED nên không còn mesh nào cần re-parent.
    void oldRoot;
    void newRoot;
    return 0;
}

// =====================================================================
// ===== VÁCH NGĂN KHOANG GIƯỜNG — DÃY GIỮA (CẤU HÌNH 34 GIƯỜNG) =====
// BỔ SUNG Ở CUỐI FILE (yêu cầu nhiệm vụ: chỉ thêm code mới ở cuối
// — KHÔNG sửa/xóa/di chuyển bất kỳ dòng nào của cấu hình
// 20 phòng ở trên; hàm này chỉ được buildPassengerCabin34 gọi tới).
//
// NGUYÊN NHÂN DÃY GIỮA THIẾU VÁCH:
//   Cấu hình 34 giường trước đây dựng vách ngăn cho 2 DÃY BÊN (mỗi khoang
//   2 tấm trước/sau, cao sàn->trần, material matDivider) nhưng DÃY GIỮA để
//   7 giường + 7 giường tầng trên nối đuôi nhau (bước = chiều dài) -> không
//   có ranh giới khoang, cả dãy thành 1 khối dài, mất cảm giác riêng tư VIP.
//   Thêm 2 tấm "vách bên" cao 0.55m chạy dọc dãy giữa tại x=±0.28 còn CẮT
//   NGANG nệm/khung giường tầng dưới (nệm mặt y=0.74, khung y=0.55..0.63)
//   -> 2 tấm sai đó đã bị xoá, thay bằng hệ vách của hàm này.
//
// ĐỐI CHIẾU XE THẬT (nguồn ở mục 5 của yêu cầu):
//   * THACO Mobihome Luxury 34 giường — "34 khoang giường riêng biệt, tạo
//     khoảng không gian riêng tư cho hành khách"; khoang "độc lập, rộng rãi
//     có rèm che ngăn cách"; "vách ngăn bọc da công nghiệp phẳng"
//     (https://thuocongthuong.vn/tin-tuc-thi-truong/2019/07/thaco-mobihome-
//      luxury-2019-dau-moi-trong-segment-xe-giuong-nam-cao-cap-1563216034.html)
//     -> MỖI giường là một khoang có vách trước/sau, vật liệu vách phẳng.
//   * Catalogue THACO MOBIHOME 120SL
//     (https://thacoauto.vn/storage/san-xuat-lap-rap/nha-may-mazda/xk-nc/
//      e-catalogue/xe-giuong-nam-thaco/catalogue-new-mobihome-120sl-02102023-en.pdf)
//     -> "34 BEDS", lề đi 400mm, "Bedside decorative frame" (khung trang
//     trí đầu giường) — vách đầu/cuối khoang là chi tiết chuẩn của xe VIP.
//   -> Dãy giữa PHẢI có vách trước/sau từng khoang như 2 dãy bên.
//
// HÌNH HỌC (có test riêng trong harness):
//   * Bước 1.39 − giường 1.37 = khe 0.02 = ĐÚNG bề dày vách -> vách nằm
//     trọn trong khe, 2 mặt chỉ TIẾP XÚC mép nệm/khung 2 khoang liền kề
//     (không lấn 1mm -> không xuyên nệm/gối/khung).
//   * Cao 0.30..3.20 (sàn->trần, đúng 2.90m như vách 2 dãy bên) -> 1 tấm
//     dùng chung cho tầng dưới lẫn tầng trên, giao nhau tại đúng 1 mặt phẳng.
//   * 7 khoang x 2 vách = 14 vị trí nhưng 6 cặp giữa 2 khoang trùng vị trí
//     (dùng chung 1 tấm) -> Set khử trùng lặp còn 8 tấm, không z-fighting.
//   * Đáy vách thu hẹp (0.495m) qua vùng viền lối đi đang cao tới y=0.365
//     và ăn tới x=0.2475: phần đáy dừng ĐÚNG mép trong viền, phần thân từ
//     đỉnh viền trở lên mở hết 0.54m (= bề rộng nệm). Nhờ vậy vách TIẾP XÚC
//     viền/sàn đúng mặt phẳng, không cắt 1mm nào -> 2 lối đi thông thoáng.
//   * Nằm gọn trong khoang z [-5.95 .. 4.05] (dư 0.03 trước / 0.01 sau):
//     KHÔNG kéo dài thân xe, KHÔNG đổi model xe.
//
// HIỆU NĂNG: 16 box gộp bằng mergeBoxes() -> 1 mesh / 1 draw call, dùng
//   chung material matDivider của 2 dãy bên (không material mới, không mesh
//   trùng, không dựng lại nội thất mỗi frame — chỉ dựng 1 lần khi build
//   passenger cabin, chuyển cấu hình 20<->34 không rò rỉ đối tượng vì nội
//   thất cũ được thay thế hẳn trong applyInteriorConfig).
// =====================================================================
function buildCenterRowPartitions34(groups) {
    const { Cabins } = groups;
    if (!Cabins) return null;
    const C = CFG34;

    // Khe giữa 2 khoang = bước − chiều dài; bề dày vách lấy ĐÚNG khe.
    const gap = +(C.Z_CENTER_STEP - C.CENTER_BED_L).toFixed(6);   // 0.02
    const thick = Math.max(gap, 0.001);
    const wallW = C.CENTER_BED_W;                                 // 0.54 = nệm
    const halfBody = C.CENTER_BED_L / 2 + thick / 2;              // 0.695 (tâm vách)
    const rows = 7;

    // Viền lối đi (nhóm Aisle, code cấu hình 34): box(0.045, 0.05, ...) đặt
    // tại y = FLOOR_Y + 0.04 -> đỉnh 0.365; mép trong mỗi viền tại x=±0.2475.
    const trimW = 0.045, trimH = 0.05, trimY = C.FLOOR_Y + 0.04;
    const trimTop = trimY + trimH / 2;
    const trimInnerX = (C.AISLE_X - C.AISLE_W / 2) - trimW / 2;
    const baseW = trimInnerX * 2;                                 // 0.495

    // Vị trí vách duy nhất: trước khoang 0 ... sau khoang 6 (Set khử trùng
    // lặp — tầng dưới/tầng trên dùng chung 1 tấm full-height nên không x2).
    const zSet = new Set();
    for (let i = 0; i < rows; i++) {
        const z = C.Z_CENTER_FIRST - i * C.Z_CENTER_STEP;
        zSet.add(+(z + halfBody).toFixed(4));    // vách TRƯỚC khoang i
        zSet.add(+(z - halfBody).toFixed(4));    // vách SAU  khoang i
    }

    const geos = [];
    const push = (w, h, d, x, y, z) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        geos.push(g);
    };
    for (const wz of zSet) {
        // Đáy vách (0.30 -> đỉnh viền 0.365): hẹp vừa khít mép trong viền.
        push(baseW, trimTop - C.FLOOR_Y, thick, C.CENTER_X, (C.FLOOR_Y + trimTop) / 2, wz);
        // Thân vách (đỉnh viền -> trần 3.20): hết bề rộng khoang.
        push(wallW, CEILING_Y - trimTop, thick, C.CENTER_X, (trimTop + CEILING_Y) / 2, wz);
    }

    const geo = mergeBoxes(geos);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, matDivider);
    mesh.name = "centerRowWalls34";
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    Cabins.add(mesh);
    return mesh;
}
