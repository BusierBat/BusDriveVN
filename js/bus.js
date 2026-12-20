// js/bus.js
import * as THREE from "three";
import { applyNightColorFloor } from "./utils.js";
import { FUEL_CAPACITY } from "./economy.js";
import { buildDriverHands } from "./cabin/CabinSystem.js";

export const BUS_TEXTURE_URL = "assets/textures/bus/bus_final.png";
export const NPC_SKIN_DIR = "assets/textures/bus/bus_npc/";

const TW = 2048, TH = 1024, TIRE_M = 1.05;
const PX = {
  sideR: { bodyFront: 72, bodyRear: 1572, roof: 31, bodyBottom: 440, wheelBottom: 476, frontWheel: 394, rearWheel: 1126, wheelD: 123, doorFront: 97, doorRear: 220, doorTop: 154, winFront: 240, winRear: 1450, winLoTop: 190, winLoBot: 251, winHiTop: 77, winHiBot: 143 },
  sideL: { bodyRear: 56, bodyFront: 1490, roof: 543, bodyBottom: 952 },
  front: { bodyLeft: 1690, bodyRight: 1986, roof: 543, bodyBottom: 988, winTop: 599, winBot: 788, winLeft: 1700, winRight: 1930, hlTop: 830, hlBot: 900, hlL0: 1655, hlL1: 1700, hlR0: 1935, hlR1: 1980, indTop: 800, indBot: 825, indL0: 1652, indL1: 1672, indR0: 1976, indR1: 1996 },
  rear: { bodyLeft: 1690, bodyRight: 1986, roof: 31, bodyBottom: 471, winTop: 82, winBot: 154, winLeft: 1705, winRight: 1930, tlTop: 266, tlBot: 358, tlL0: 1660, tlL1: 1685, tlR0: 1950, tlR1: 1975, riTop: 365, riBot: 395 },
  roofBand: { x0: 600, x1: 1000, y0: 300, y1: 340 }
};

const S = TIRE_M / PX.sideR.wheelD;
const L = (PX.sideR.bodyRear - PX.sideR.bodyFront) * S;
const W = (PX.front.bodyRight - PX.front.bodyLeft) * S;
const H = (PX.sideR.wheelBottom - PX.sideR.roof) * S;
const BODY_BOTTOM = (PX.sideR.wheelBottom - PX.sideR.bodyBottom) * S;
const FRONT_AXLE_Z = L / 2 - (PX.sideR.frontWheel - PX.sideR.bodyFront) * S;
const REAR_AXLE_Z = L / 2 - (PX.sideR.rearWheel - PX.sideR.bodyFront) * S;
const WHEEL_RADIUS = (PX.sideR.wheelD / 2) * S;
const WHEEL_WIDTH = 0.3;
const WALL_X = W / 2 - 0.05;

export const BUS_DIMENSIONS = {
  length: L, width: W, height: H,
  // Dữ liệu bánh xe — lấy mẫu cao độ từng bánh (Phase 3) và khung va chạm
  wheelRadius: WHEEL_RADIUS, frontAxleZ: FRONT_AXLE_Z, rearAxleZ: REAR_AXLE_Z,
  halfTrack: W / 2 - WHEEL_WIDTH / 2 + 0.02,
};

const sharedDark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
const sharedMetal = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.8 });
const sharedTire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
const sharedPlate = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });

// Xe và bóng đèn có material riêng; dùng chung uniform với map.js/lighting.js
// để đêm vẫn thấy màu sơn xe mà không đẩy ambient/exposure.
function applyBusNightFloor(mats) {
    for (const m of [mats.body, mats.glass, mats.door, sharedDark, sharedMetal, sharedTire, sharedPlate]) {
        applyNightColorFloor(m);
    }
}

const U = (x) => x / TW, V = (y) => 1 - y / TH;
const UV_REGIONS = {
  right: { u0: U(PX.sideR.bodyFront), u1: U(PX.sideR.bodyRear), v0: V(PX.sideR.bodyBottom), v1: V(PX.sideR.roof) },
  left: { u0: U(PX.sideL.bodyRear), u1: U(PX.sideL.bodyFront), v0: V(PX.sideL.bodyBottom), v1: V(PX.sideL.roof) },
  rear: { u0: U(PX.rear.bodyLeft), u1: U(PX.rear.bodyRight), v0: V(PX.rear.bodyBottom), v1: V(PX.rear.roof) },
  front: { u0: U(PX.front.bodyLeft), u1: U(PX.front.bodyRight), v0: V(PX.front.bodyBottom), v1: V(PX.front.roof) },
  roofBand: { u0: U(PX.roofBand.x0), u1: U(PX.roofBand.x1), v0: V(PX.roofBand.y1), v1: V(PX.roofBand.y0) }
};

function mapRegion(r, t, s) { return [r.u0 + t * (r.u1 - r.u0), r.v0 + s * (r.v1 - r.v0)]; }

function faceUV(x, y, z, nx, ny, nz) {
  const s = (y - BODY_BOTTOM) / (H - BODY_BOTTOM);
  if (nx > 0.5) return mapRegion(UV_REGIONS.right, (L / 2 - z) / L, s);
  if (nx < -0.5) return mapRegion(UV_REGIONS.left, (L / 2 + z) / L, s);
  if (nz > 0.5) return mapRegion(UV_REGIONS.front, (x + W / 2) / W, s);
  if (nz < -0.5) return mapRegion(UV_REGIONS.rear, (W / 2 - x) / W, s);
  return mapRegion(UV_REGIONS.roofBand, (x + W / 2) / W, (L / 2 - z) / L);
}

const sideZr = (px) => L / 2 - (px - PX.sideR.bodyFront) * S;
const sideY = (py) => (PX.sideR.bodyBottom - py) * S + BODY_BOTTOM;
const sideZl = (px) => -L / 2 + (px - PX.sideL.bodyRear) * S;
const sideYl = (py) => (PX.sideL.bodyBottom - py) * S + BODY_BOTTOM;
const frontX = (px) => ((px - PX.front.bodyLeft) / (PX.front.bodyRight - PX.front.bodyLeft) - 0.5) * W;
const frontY = (py) => (PX.front.bodyBottom - py) * S;
const rearX = (px) => -(((px - PX.rear.bodyLeft) / (PX.rear.bodyRight - PX.rear.bodyLeft)) - 0.5) * W;
const rearY = (py) => (PX.rear.bodyBottom - py) * S;

function makeQuad(corners, uvs) {
  const geo = new THREE.BufferGeometry();
  const pos = [], uv = [];
  for (let i = 0; i < 4; i++) { pos.push(corners[i][0], corners[i][1], corners[i][2]); uv.push(uvs[i][0], uvs[i][1]); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

function pixelQuad(face, px0, px1, py0, py1, offset) {
  const uvs = [[U(px0), V(py1)], [U(px1), V(py1)], [U(px1), V(py0)], [U(px0), V(py0)]];
  let c;
  if (face === "right") { const x = W / 2 + offset; c = [[x, sideY(py1), sideZr(px0)], [x, sideY(py1), sideZr(px1)], [x, sideY(py0), sideZr(px1)], [x, sideY(py0), sideZr(px0)]]; }
  else if (face === "left") { const x = -(W / 2 + offset); c = [[x, sideYl(py1), sideZl(px0)], [x, sideYl(py1), sideZl(px1)], [x, sideYl(py0), sideZl(px1)], [x, sideYl(py0), sideZl(px0)]]; }
  else if (face === "front") { const z = L / 2 + offset; c = [[frontX(px0), frontY(py1), z], [frontX(px1), frontY(py1), z], [frontX(px1), frontY(py0), z], [frontX(px0), frontY(py0), z]]; }
  else { const z = -(L / 2 + offset); c = [[rearX(px0), rearY(py1), z], [rearX(px1), rearY(py1), z], [rearX(px1), rearY(py0), z], [rearX(px0), rearY(py0), z]]; }
  return makeQuad(c, uvs);
}

function mergeGeos(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
    const ix = g.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function createLedStripTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const c = new THREE.Color(color);
  const gradient = ctx.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 0)`);
  gradient.addColorStop(0.15, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 0.5)`);
  gradient.addColorStop(0.3, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 1)`);
  gradient.addColorStop(0.5, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 1)`);
  gradient.addColorStop(0.7, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 1)`);
  gradient.addColorStop(0.85, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 0.5)`);
  gradient.addColorStop(1, `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 256; i += 4) {
    const brightness = Math.sin(i / 3) * 0.4 + 0.6;
    ctx.fillStyle = `rgba(${c.r * 255 | 0}, ${c.g * 255 | 0}, ${c.b * 255 | 0}, ${brightness * 0.6})`;
    ctx.fillRect(i, 20, 3, 24);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// NPC bus spawn/despawn liên tục nhưng LED chỉ có vài màu — tạo CanvasTexture
// mới mỗi lần spawn tốn ~4.5 ms/s (đo bằng CPU trace). Cache theo màu, dùng
// chung texture; không đổi material/color/API của xe.
const LED_STRIP_TEXTURE_CACHE = new Map();
function getLedStripTexture(color) {
  const key = Number(color) | 0;
  let texture = LED_STRIP_TEXTURE_CACHE.get(key);
  if (!texture) {
    texture = createLedStripTexture(key);
    LED_STRIP_TEXTURE_CACHE.set(key, texture);
  }
  return texture;
}

let SHARED = null;
function getShared() {
  if (SHARED) return SHARED;
  const g = {};

  const body = new THREE.BoxGeometry(W, H - BODY_BOTTOM, L);
  body.translate(0, BODY_BOTTOM + (H - BODY_BOTTOM) / 2, 0);

  const pos = body.attributes.position;
  const norm = body.attributes.normal;
  const uv = body.attributes.uv;

  if (uv) {
    for (let i = 0; i < pos.count; i++) {
      const [uVal, vVal] = faceUV(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getX(i), norm.getY(i), norm.getZ(i));
      uv.setXY(i, uVal, vVal);
    }
    uv.needsUpdate = true;
  }

  const doorZ0 = Math.min(sideZr(PX.sideR.doorFront), sideZr(PX.sideR.doorRear));
  const doorZ1 = Math.max(sideZr(PX.sideR.doorFront), sideZr(PX.sideR.doorRear));
  const doorY0 = Math.max(BODY_BOTTOM, sideY(PX.sideR.bodyBottom));
  const doorY1 = Math.min(H, sideY(PX.sideR.doorTop));
  {
    const idx = body.index.array;
    const kept = [];
    for (let i = 0; i < idx.length; i += 6) {
      if (i === 6) continue;            // group 1 = mặt -x (BoxGeometry: px,nx,py,ny,pz,nz)
      for (let k = 0; k < 6; k++) kept.push(idx[i + k]);
    }
    body.setIndex(kept);
    body.clearGroups();                  // 1 material duy nhất → group vô nghĩa

    const dP = [], dN = [], dU = [], dI = [];
    let dvi = 0;
    const wallQuad = (y0, y1, z0, z1) => {
      if (y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
      const x = -W / 2;
      const cs = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
      for (const c of cs) {
        const [uu, vv] = faceUV(c[0], c[1], c[2], -1, 0, 0);
        dP.push(c[0], c[1], c[2]); dN.push(-1, 0, 0); dU.push(uu, vv);
      }
      dI.push(dvi, dvi + 1, dvi + 2, dvi, dvi + 2, dvi + 3);
      dvi += 4;
    };
    wallQuad(BODY_BOTTOM, H, -L / 2, doorZ0);      // phía sau cửa (trước khi trượt)
    wallQuad(BODY_BOTTOM, H, doorZ1, L / 2);       // phía trước cửa
    wallQuad(BODY_BOTTOM, doorY0, doorZ0, doorZ1); // dưới khoang cửa
    wallQuad(doorY1, H, doorZ0, doorZ1);           // trên khoang cửa
    const doorWall = new THREE.BufferGeometry();
    doorWall.setAttribute("position", new THREE.Float32BufferAttribute(dP, 3));
    doorWall.setAttribute("normal", new THREE.Float32BufferAttribute(dN, 3));
    doorWall.setAttribute("uv", new THREE.Float32BufferAttribute(dU, 2));
    doorWall.setIndex(dI);
    g.bodyDoorWall = doorWall;
  }

  g.body = body;

  const roof = new THREE.BoxGeometry(W - 0.06, 0.12, L - 0.1);
  {
    const p = roof.attributes.position, n = roof.attributes.normal, u = roof.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const [a, b] = mapRegion(UV_REGIONS.roofBand, (p.getX(i) + W / 2) / W, (p.getZ(i) + L / 2) / L);
      u.setXY(i, n.getY(i) > 0.5 ? a : UV_REGIONS.roofBand.u0, n.getY(i) > 0.5 ? b : UV_REGIONS.roofBand.v0);
    }
    u.needsUpdate = true;
  }
  // Root cause: BoxGeometry được tạo quanh gốc (y = -0.06..0.06) rồi add vào
  // motion ở y=0 -> tấm mái nằm ngang gầm xe, cọ mặt đường. Body đã nằm từ
  // BODY_BOTTOM..H; đẩy mái lên đúng đỉnh H để min.y = H - 0.06 > wheelBottom.
  roof.translate(0, H, 0);
  g.roof = roof;

  g.glassSide = mergeGeos([pixelQuad("right", PX.sideR.winFront, PX.sideR.winRear, PX.sideR.winLoTop, PX.sideR.winLoBot, 0.006), pixelQuad("right", PX.sideR.winFront, PX.sideR.winRear, PX.sideR.winHiTop, PX.sideR.winHiBot, 0.006)]);
  g.glassEnds = mergeGeos([pixelQuad("front", PX.front.winLeft, PX.front.winRight, PX.front.winTop, PX.front.winBot, 0.006), pixelQuad("rear", PX.rear.winLeft, PX.rear.winRight, PX.rear.winTop, PX.rear.winBot, -0.006)]);
  g.head = mergeGeos([pixelQuad("front", PX.front.hlL0, PX.front.hlL1, PX.front.hlTop, PX.front.hlBot, 0.02), pixelQuad("front", PX.front.hlR0, PX.front.hlR1, PX.front.hlTop, PX.front.hlBot, 0.02)]);
  g.tail = mergeGeos([pixelQuad("rear", PX.rear.tlL0, PX.rear.tlL1, PX.rear.tlTop, PX.rear.tlBot, -0.02), pixelQuad("rear", PX.rear.tlR0, PX.rear.tlR1, PX.rear.tlTop, PX.rear.tlBot, -0.02)]);
  g.indL = mergeGeos([pixelQuad("front", PX.front.indL0, PX.front.indL1, PX.front.indTop, PX.front.indBot, 0.02), pixelQuad("rear", PX.rear.tlL0, PX.rear.tlL1, PX.rear.riTop, PX.rear.riBot, -0.02)]);
  g.indR = mergeGeos([pixelQuad("front", PX.front.indR0, PX.front.indR1, PX.front.indTop, PX.front.indBot, 0.02), pixelQuad("rear", PX.rear.tlR0, PX.rear.tlR1, PX.rear.riTop, PX.rear.riBot, -0.02)]);

  const doorGeo = pixelQuad("right", PX.sideR.doorFront, PX.sideR.doorRear, PX.sideR.bodyBottom, PX.sideR.doorTop, 0.009);
  const doorPos = doorGeo.attributes.position;
  const doorNorm = doorGeo.attributes.normal;
  for (let i = 0; i < doorPos.count; i++) {
    doorPos.setX(i, -doorPos.getX(i));
    doorNorm.setX(i, -doorNorm.getX(i));
  }
  doorPos.needsUpdate = true;
  doorNorm.needsUpdate = true;
  g.door = doorGeo;

  const mir = [];
  for (const side of [1, -1]) {
    // Slender arm (modern coach wing-mirror)
    const arm = new THREE.BoxGeometry(0.5, 0.06, 0.06); arm.translate(side * (W / 2 + 0.22), H - 0.52, L / 2 - 0.03);
    // Upper main mirror — SHAPED pod (ellipsoid, tapered front), not a box
    const hd = new THREE.SphereGeometry(1, 20, 14);
    hd.scale(0.09, 0.24, 0.17);
    hd.translate(side * (W / 2 + 0.47), H - 0.72, L / 2 + 0.08);
    // Lower blind-spot pod (smaller, lower)
    const lo = new THREE.SphereGeometry(1, 16, 12);
    lo.scale(0.065, 0.15, 0.12);
    lo.translate(side * (W / 2 + 0.40), H - 0.98, L / 2 + 0.03);
    mir.push(arm, hd, lo);
  }
  g.mirrors = mergeGeos(mir);

  const pf = new THREE.BoxGeometry(0.8, 0.2, 0.03); pf.translate(0, 0.65, L / 2 + 0.02);
  const pr = new THREE.BoxGeometry(0.8, 0.2, 0.03); pr.translate(0, 0.65, -L / 2 - 0.02);
  g.plates = mergeGeos([pf, pr]);

  g.tire = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 16); g.tire.rotateZ(Math.PI / 2);
  g.rim = new THREE.CylinderGeometry(WHEEL_RADIUS * 0.55, WHEEL_RADIUS * 0.55, WHEEL_WIDTH + 0.02, 12); g.rim.rotateZ(Math.PI / 2);

  const ledIntParts = [];
  const ledLen = L - 1.2;
  const CEILING_Y = 2.6;
  for (const side of [1, -1]) {
    const stripUpper = new THREE.BoxGeometry(0.02, 0.02, ledLen);
    stripUpper.translate(side * (WALL_X - 0.02), CEILING_Y - 0.05, 0);
    ledIntParts.push(stripUpper);
    const stripLower = new THREE.BoxGeometry(0.02, 0.02, ledLen);
    stripLower.translate(side * (WALL_X - 0.02), 0.85, 0);
    ledIntParts.push(stripLower);
  }
  g.ledInt = mergeGeos(ledIntParts);

  const extLen = L - 1.2;
  g.ledExtGeo = new THREE.BoxGeometry(0.06, 0.06, extLen);
  g.emergency = new THREE.BoxGeometry(0.4, 0.15, 0.02);

  SHARED = g;
  return g;
}

const textureCache = new Map();
const textureWaiters = new Map();
const materialCache = new Map();
let sharedLoader = null;

function getLoader() { if (!sharedLoader) sharedLoader = new THREE.TextureLoader(); return sharedLoader; }

export function loadTextureCached(path, onLoaded) {
  let t = textureCache.get(path);
  if (!t) {
    t = getLoader().load(path, () => {
      const cbs = textureWaiters.get(path) || [];
      textureWaiters.delete(path);
      for (const cb of cbs) { try { cb(t); } catch (e) { /* best-effort */ } }
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textureCache.set(path, t);
  }
  if (onLoaded) {
    if (t.image) onLoaded(t);
    else {
      const cbs = textureWaiters.get(path) || [];
      cbs.push(onLoaded);
      textureWaiters.set(path, cbs);
    }
  }
  return t;
}

export function getSkinMaterial(path) {
  let m = materialCache.get("b:" + path);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: loadTextureCached(path), roughness: 0.55, metalness: 0.15 });
    materialCache.set("b:" + path, m);
  }
  return m;
}

function assembleBus(mats, withDoorPivot) {
  const G = getShared();
  const root = new THREE.Group();
  root.name = "bus";
  // MOTION GROUP — thân xe + nội thất + cửa + LED trần nghiêng/chúi/nhún theo
  // physics (physics_step.js). Bánh xe + đèn pha/đuôi GIỮ TRÊN ROOT: bánh nằm
  // đúng mặt đường (vehicle grounding > terrain visuals), chỉ TẦN thân nghiêng.
  const motion = new THREE.Group();
  motion.name = "motion";
  root.add(motion);
  const add = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    motion.add(m);
    return m;
  };
  add(G.body, mats.body);
  // mặt -x dựng lại quanh khoảng cửa (xem getShared) — cùng material/thân xe
  if (G.bodyDoorWall) add(G.bodyDoorWall, mats.body);
  add(G.roof, mats.body);
  const gr = add(G.glassSide, mats.glass);
  gr.renderOrder = 0;
  const gl = add(G.glassSide, mats.glass);
  gl.scale.x = -1;
  gl.renderOrder = 0;
  const ge = add(G.glassEnds, mats.glass);
  ge.renderOrder = 0;

  let doorPivot = null;
  if (withDoorPivot) {
    doorPivot = new THREE.Group();
    doorPivot.name = "doorPivot";
    doorPivot.position.set(0, 0, 0);
    const doorMesh = new THREE.Mesh(G.door, mats.door);
    doorPivot.add(doorMesh);
    motion.add(doorPivot);
  } else {
    const doorMesh = new THREE.Mesh(G.door, mats.door);
    motion.add(doorMesh);
  }

  const headMesh = add(G.head, mats.head);
  const tailMesh = add(G.tail, mats.tail);
  add(G.indL, mats.indL);
  add(G.indR, mats.indR);
  add(G.mirrors, sharedDark);
  add(G.plates, sharedPlate);

  const steerPivots = [], tireMeshes = [], rimMeshes = [], allPivots = [];
  for (const [z, isFront] of [[FRONT_AXLE_Z, true], [REAR_AXLE_Z, false]]) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (W / 2 - WHEEL_WIDTH / 2 + 0.02), WHEEL_RADIUS, z);
      const tire = new THREE.Mesh(G.tire, sharedTire);
      const rim = new THREE.Mesh(G.rim, sharedMetal);
      pivot.add(tire, rim);
      if (isFront) steerPivots.push(pivot);
      allPivots.push(pivot);
      tireMeshes.push(tire);
      rimMeshes.push(rim);
      root.add(pivot); // bánh giữ ROOT — không nghiêng theo thân
    }
  }

  let interiorGroup = null;

  const ledInt = new THREE.Mesh(G.ledInt, mats.led);
  ledInt.name = "interiorLed";
  ledInt.renderOrder = 1;
  motion.add(ledInt);

  const extMat = new THREE.MeshBasicMaterial({
    map: mats.ledExtTexture,
    // SÁNG HƠN: nhân màu trắng 1.8x (THREE.Color nhận giá trị > 1) —
    // additive blending nhân texture * color, tăng scale màu mà KHÔNG đổi tông
    // xanh 0x2fb6ff gốc. Đặt 1 lần lúc dựng material, không chạy mỗi frame,
    // áp dụng cho cả xe người chơi lẫn xe NPC (dùng chung assembleBus).
    color: new THREE.Color(1.8, 1.8, 1.8),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 1.5,
    side: THREE.DoubleSide
  });
  const extMeshes = [];
  const frontWheelZ = FRONT_AXLE_Z;
  const ledLength = (L / 2) + frontWheelZ + 0.8;
  const ledPosZ = (-L / 2 + frontWheelZ) / 7 - 0.1;
  const ledGeo = new THREE.BoxGeometry(0.06, 0.06, ledLength);

  for (const side of [1, -1]) {
    const upper = new THREE.Mesh(ledGeo, extMat.clone());
    upper.position.set(side * (WALL_X + 0.04), 3.40, ledPosZ);
    upper.renderOrder = 3;
    upper.name = "exteriorLed";
    extMeshes.push(upper);
    motion.add(upper);

    // LED ngoại thất tầng dưới: ngay bên dưới vách phân tầng/sàn tầng trên
    // (dải đen phân tầng texture ~2.441..2.843, deck 2.45..2.53) — không nằm
    // lọt vào dải kính tầng dưới. Neo theo kiến trúc hai tầng, không kéo độc lập.
    const lower = new THREE.Mesh(ledGeo, extMat.clone());
    lower.position.set(side * (WALL_X + 0.04), 2.43, ledPosZ);
    lower.renderOrder = 3;
    lower.name = "exteriorLed";
    extMeshes.push(lower);
    motion.add(lower);
  }

  const emergencyY = rearY(PX.rear.tlTop) + 0.25;
  const emergencyZ = -L / 2 - 0.01;
  const emergencyMesh = new THREE.Mesh(G.emergency, mats.emergency);
  emergencyMesh.position.set(0, emergencyY, emergencyZ);
  motion.add(emergencyMesh);

  return {
    root, motion, allPivots, doorPivot, steerPivots, tireMeshes, rimMeshes, mats, headMesh, tailMesh, emergencyMesh, ledInt, extMeshes, extMat
  };
}

function makeControl(a) {
  // Quan ước khớp physics_step.js:
  //   pitch > 0 = chúi đầu (rotation.x dương làm +z cắm xuống),
  //   roll  > 0 = nghiêng sang PHẢI (cua trái → thân ngả ngoài) => rotation.z âm,
  //   heave > 0 = thân nhún XUỐNG (motion.position.y hạ xuống),
  //   sway  > 0 = trượt ngang sang phải.
  const clampBody = (v, lim) => Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0;
  return {
    setSteering: (val) => {
      for (const pivot of a.steerPivots || []) {
        pivot.rotation.y = val * 0.3;
      }
    },
    setWheelRotation: (val) => {
      for (const tire of a.tireMeshes || []) {
        tire.rotation.x = val;
      }
    },
    setDoor: (t) => {
      // Cửa bên -x (aperture z 5.139..6.189, mép trước thân xe z = L/2 ≈ 6.40):
      // trượt -z (về phía sau) như cửa lùa thật. +z sẽ đẩy panel vượt mũi xe
      // (6.189 + 1.15 = 7.34 > 6.40) = panel lơ lửng trước đầu xe → sai hướng.
      // -z 1.15m > bề rộng aperture (1.05m) nên panel rời hẳn khoang cửa;
      // cầu thang hiện nằm tại z 5.35..5.97 (trục X) nên không bị panel che.
      if (a.doorPivot) {
        const tt = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
        a.doorPivot.position.z = -tt * 1.15;
        a.doorPivot.visible = true;
      }
    },
    // Nghiêng thân (PHẦN 9.5): pitch/roll/heave/sway -> motion group.
    // Bánh + đèn ngoài nằm trên root nên GIỮ ĐÚNG mặt đường.
    // Quy ước heave: >0 = thân HẠ xuống (nhíp nén) => position.y = -heave.
    setBodyMotion: (pitch, roll, heave, sway) => {
      const mo = a.motion;
      if (!mo) return;
      mo.rotation.x = clampBody(pitch, 0.06);
      mo.rotation.z = -clampBody(roll, 0.09); // âm vì nghiêng phải = Rz âm
      mo.position.set(clampBody(sway, 0.06), -clampBody(heave, 0.06), 0);
    },
    // Nén/giãn nhíp từng bánh (PHẦN 9.4): lệch >0 = bánh nén LÊN vào vòm.
    // Thứ tự allPivots: [fr, fl, rr, rl] (side [1,-1] = phải trước trái).
    // Giới hạn ±0.09 = thang visual (physics chạy đủ 0.35 nén / 0.15 giãn trong
    // physics_step — vượt mức đó bánh đâm xuyên sàn nội thất, nên scale 0.25x
    // cho hiển thị; cảm giác thân xe do setBodyMotion/pitch/roll/heave dẫn động).
    setWheelSuspension: (susp) => {
      const pivots = a.allPivots || [];
      if (!pivots.length) return;
      const keys = ["fr", "fl", "rr", "rl"];
      for (let i = 0; i < pivots.length && i < keys.length; i++) {
        const dev = Number.isFinite(susp?.[keys[i]]) ? susp[keys[i]] : 0;
        pivots[i].position.y = WHEEL_RADIUS + Math.max(-0.09, Math.min(0.09, dev * 0.25));
      }
    }
  };
}

// Tay tài xế cho NPC dùng chung định nghĩa trong CabinSystem.js (import ở đầu file).
export function createBus({ textureUrl = BUS_TEXTURE_URL } = {}) {
  const texture = loadTextureCached(textureUrl);
  const headOff = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 0.5, metalness: 0.1 });
  const headOn = new THREE.MeshStandardMaterial({ color: 0xe8f2fa, emissive: 0xffffff, emissiveIntensity: .2, roughness: 0.5, metalness: 0.1 });
  const emergencyMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const ledExtTexture = getLedStripTexture(0x2fb6ff);

  const mats = {
    body: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.15 }),
    glass: new THREE.MeshStandardMaterial({ map: texture, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
    door: new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide }),
    head: headOff,
    tail: new THREE.MeshStandardMaterial({ color: 0x4a0d0d, emissive: 0xff2020, emissiveIntensity: 0 }),
    indL: new THREE.MeshStandardMaterial({ color: 0x3a2408, emissive: 0xffa020, emissiveIntensity: 0.05 }),
    indR: new THREE.MeshStandardMaterial({ color: 0x3a2408, emissive: 0xffa020, emissiveIntensity: 0.05 }),
    led: new THREE.MeshStandardMaterial({ color: 0x06182b, emissive: 0x2fb6ff, emissiveIntensity: 5.4 }),
    emergency: emergencyMat,
    ledExtTexture: ledExtTexture
  };
  applyBusNightFloor(mats);

  const a = assembleBus(mats, true);
  const c = makeControl(a);
  const tailMaterial = a.tailMesh.material;
  const emergencyMaterial = a.emergencyMesh.material;

  // F = đèn pha: tầm chiếu 400m -> 900m, target đẩy xa để chùm sáng nằm ngang
  // hơn (không húc xuống đường ở cự ly gần) và tới được đoạn đường phía trước.
  const spotL = new THREE.SpotLight(0xfff3cf, 0, 900, Math.PI / 5, 0.05, 1.0);
  spotL.position.set(-0.78, 1.05, L / 2 + 0.05);
  const spotLT = new THREE.Object3D(); spotLT.position.set(-0.78, 0, L / 2 + 300);
  const spotR = new THREE.SpotLight(0xfff3cf, 0, 900, Math.PI / 5, 0.05, 1.0);
  spotR.position.set(0.78, 1.05, L / 2 + 0.05);
  const spotRT = new THREE.Object3D(); spotRT.position.set(0.78, 0, L / 2 + 300);
  const tailGlow = new THREE.PointLight(0xff2020, 0, 20, 2.5);
  tailGlow.position.set(0, 1.1, -L / 2 - 0.3);
  // intensity 0 mà vẫn visible thì shader vẫn tính 3 light này mỗi fragment.
  // Ẩn cho tới khi setter bật đèn — đổi visible theo đúng trạng thái đèn.
  spotL.visible = false; spotR.visible = false; tailGlow.visible = false;
  a.root.add(spotL, spotLT, spotR, spotRT, tailGlow);
  spotL.target = spotLT;
  spotR.target = spotRT;

  let signalLeft = false, signalRight = false, hazard = false;
  let cockpitScreenTimer = 999;   // attach muộn: vẽ luôn frame đầu
  function update(dt) {
    // ĐÃ XÓA `c.updateDoor(dt)` — makeControl không có hàm đó (chỉ
    // setSteering/setWheelRotation/setDoor) => TypeError mỗi frame
    // ("c.updateDoor is not a function"). Cửa animate chính chủ tại
    // main.js: doorProgress -> bus.setDoor(doorProgress).
    const t = performance.now() / 1000;
    const blink = (t % 1) < 0.5;
    mats.indL.emissiveIntensity = ((signalLeft || hazard) && blink) ? 1.8 : 0.05;
    mats.indR.emissiveIntensity = ((signalRight || hazard) && blink) ? 1.8 : 0.05;
    // cockpit tài xế: màn hình TV redraw theo CHU KỲ 1s (không mỗi frame)
    if (cabinController) {
      cockpitScreenTimer += dt;
      if (cockpitScreenTimer >= 1) {
        cockpitScreenTimer = 0;
        cabinController.tickScreen(performance.now());
      }
    }
  }

  // Trạng thái đèn cabin được đồng bộ từ setter thật của xe (không tự random).
  let cabinController = null;
  const cabinLights = { headlights: false, left: false, right: false, hazard: false, emergency: false };
  const syncCabinLights = () => cabinController?.setVehicleLights?.(cabinLights);

  function setHeadlights(on) {
    if (on) {
      a.headMesh.material = headOn;
      spotL.intensity = 250;
      spotR.intensity = 150;
    } else {
      a.headMesh.material = headOff;
      spotL.intensity = 0;
      spotR.intensity = 0;
    }

    spotL.visible = !!on;
    spotR.visible = !!on;
    cabinLights.headlights = !!on;
    syncCabinLights();
  }

  function setTaillights(on) {
    tailMaterial.emissiveIntensity = on ? 0.9 : 0;
    tailGlow.intensity = on ? 6 : 0;
    tailGlow.visible = !!on;
  }
  function setSignalLeft(on) { signalLeft = on; cabinLights.left = !!on; syncCabinLights(); }
  function setSignalRight(on) { signalRight = on; cabinLights.right = !!on; syncCabinLights(); }
  function setHazard(on) { hazard = on; cabinLights.hazard = !!on; syncCabinLights(); }
  function setIndicators(on) {
    signalLeft = on; signalRight = on;
    cabinLights.left = !!on; cabinLights.right = !!on;
    syncCabinLights();
  }

  let interiorRef = null;
  const LED_GROUPS = ["ceiling", "trim", "exterior", "body", "cabin"];
  const LED_DIM_LEVEL = 0.3;
  const LED_LEVELS = [1, LED_DIM_LEVEL, 0];  // sáng mạnh -> sáng yếu -> tắt
  const ledLevel = { ceiling: 1, trim: 1, exterior: 1, body: 1, cabin: 1 };
  let interiorLedOn = true;
  const ledVisualState = () => ({ ...ledLevel, master: interiorLedOn });
  function applyLedVisuals() {
    const state = ledVisualState();
    if (interiorRef?.setLedGroups) interiorRef.setLedGroups(state);
    else interiorRef?.setInteriorLed?.(interiorLedOn);
    const bodyLevel = interiorLedOn ? ledLevel.body : 0;
    if (a.ledInt) a.ledInt.visible = bodyLevel > 0;
    mats.led.emissiveIntensity = 5.4 * bodyLevel;
    const extLevel = interiorLedOn ? ledLevel.exterior : 0;
    if (a.extMeshes) {
      a.extMeshes.forEach(mesh => {
        mesh.visible = extLevel > 0;
        mesh.material.opacity = 1.5 * extLevel;
      });
    }
  }
  function setInteriorLed(on) {
    interiorLedOn = !!on;
    applyLedVisuals();
  }
  function setLedGroup(name, value) {
    if (!LED_GROUPS.includes(name)) return;
    // Caller cũ truyền boolean: true = mạnh, false = tắt (không còn nhảy sang yếu).
    ledLevel[name] = value === true ? 1
      : value === false ? 0
      : Math.max(0, Math.min(1, Number(value) || 0));
    applyLedVisuals();
  }
  function cycleLedGroup(name) {
    if (!LED_GROUPS.includes(name)) return ledVisualState();
    const current = LED_LEVELS.indexOf(ledLevel[name]);
    ledLevel[name] = LED_LEVELS[(current + 1) % LED_LEVELS.length];
    applyLedVisuals();
    return ledVisualState();
  }
  function getLedGroups() {
    const state = ledVisualState();
    for (const name of LED_GROUPS) state[name] = state[name] > 0;
    return state;
  }
  function getLedLevels() { return ledVisualState(); }

  // Neon cấu hình CHỈ tô điểm taplo + cụm tốc kế HUD (ui.js). Dải LED cabin,
  // LED thân xe, đèn và ánh sáng môi trường là hệ thống riêng: KHÔNG đổi ở đây.
  let neonColorHex = 0xff8c42;
  const accentHex = () => `#${neonColorHex.toString(16).padStart(6, '0')}`;
  function setNeonColor(value) {
    const h = typeof value === 'string' ? value.trim().replace(/^#/, '') : '';
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return false;
    neonColorHex = Number.parseInt(h, 16);
    cabinController?.setNeonColor?.(accentHex());
    return true;
  }
  function getNeonColor() { return accentHex(); }

  // ===== BUỒNG LÁI REBUILD (js/cabin/CabinSystem.js) =====
  // Mọi mesh màn hình/đồng hồ/nút/vô lăng do CabinSystem dựng SẴN trong lúc tạo
  // nội thất. bus.js KHÔNG findMesh theo kích thước nữa — chỉ giữ state cấu hình
  // và delegate; đổi 20 <-> 34 không bao giờ làm mất cabin.
  // cabinController đã khai báo ở đầu createBus() để setter đèn dùng được ngay.
  let cabinTvTexture = null;

  // Màu neon RIÊNG cho đồng hồ LED 7 đoạn (chỉ đồng hồ cabin, không đụng dải LED).
  let cabinClockColor = '#ffd699';
  const lastTelemetry = { speed: 0, rpm: 800, gear: 1, powerKW: 0, fuel: null };
  let lastTimeMinutes = 18 * 60;

  function setClockColor(value) {
    const hex = typeof value === 'string'
      ? value.trim().replace(/^#/, '')
      : Number(value).toString(16);
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return false;
    cabinClockColor = `#${hex.toLowerCase()}`;
    cabinController?.setClockColor(cabinClockColor);
    return true;
  }

  // Chữ ký cũ (4 tham số đầu) GIỮ NGUYÊN — caller NPC/main cũ vẫn chạy.
  function setDriverTelemetry(speedKmhSigned, rpm = null, gear = null, powerKW = null, fuelLiters = null, timeMinutes = null) {
    if (Number.isFinite(speedKmhSigned)) lastTelemetry.speed = speedKmhSigned;
    if (Number.isFinite(rpm)) lastTelemetry.rpm = rpm;
    if (Number.isFinite(gear)) lastTelemetry.gear = gear;
    if (Number.isFinite(powerKW)) lastTelemetry.powerKW = powerKW;
    if (Number.isFinite(fuelLiters)) lastTelemetry.fuel = fuelLiters;
    if (Number.isFinite(timeMinutes)) lastTimeMinutes = timeMinutes;
    cabinController?.setTelemetry(lastTelemetry.speed, lastTelemetry.rpm, lastTelemetry.gear,
      lastTelemetry.powerKW, lastTelemetry.fuel, lastTimeMinutes);
  }

  // Vô-lăng cabin quay theo góc lái thật (đã gồm mượt hóa trong CabinSystem).
  function setCockpitSteering(steer) {
    cabinController?.setSteering(steer);
  }

  const paxTvState = new Map();

  function setEmergencyBrake(on) {
    emergencyMaterial.emissiveIntensity = on ? 1.2 : 0;
    emergencyMaterial.opacity = on ? 1 : 0;
    cabinLights.emergency = !!on;
    syncCabinLights();
  }
  function dispose() {
    // Skin (loadTextureCached) và dải LED (LED_STRIP_TEXTURE_CACHE) là cache
    // dùng chung với xe NPC -> KHÔNG dispose. Chỉ dọn resource per-instance
    // của chiếc xe người chơi; restart không được rải texture/material lại.
    const ownedMaterials = new Set([headOff, headOn, emergencyMat, ...Object.values(mats)]);
    ownedMaterials.delete(mats.ledExtTexture);   // texture, không phải material
    for (const m of ownedMaterials) m?.dispose?.();
    a.extMat?.dispose?.();
    for (const mesh of a.extMeshes || []) mesh.material?.dispose?.();
    // ledGeo tạo riêng cho 4 dải LED ngoại thất (không nằm trong getShared()).
    a.extMeshes?.[0]?.geometry?.dispose?.();
    // Texture/material màn hình cabin do CabinSystem dựng riêng cho xe này.
    cabinController?.dispose?.();
    cabinController = null;
    cabinTvTexture = null;
    interiorRef = null;
  }

  function bindPaxTvs(interior) {
    const paxTv = interior?.paxTv;
    if (!paxTv || !cabinTvTexture) return;
    // createPaxTvs() dựng material màu gần đen để TV tắt trông như kính đen.
    // Khi đã gắn texture TV taplo thì phải về trắng, nếu không texture bị nhân
    // với 0x05060a -> khoang khách thấy màn hình đen dù đang chiếu cùng nội dung.
    paxTv.material.color.set(0xffffff);
    paxTv.material.map = cabinTvTexture;
    paxTv.material.needsUpdate = true;
    for (let i = 0; i < paxTv.count; i++) paxTv.setOn(i, paxTvState.get(i) !== false);
  }

  // UV Skin: đổi texture bọc xe RUNTIME (main.js UV panel gọi bus.setSkin).
  // BUG-011: busObj thiếu setSkin nên panel UV trong game "hợp lệ" xong
  // LƯỚT QUA im im (bus?.setSkin falsy) — xe không bao giờ đổi skin.
  // Cùng cơ chế với createNpcBus (swap map body/glass/door + cache texture).
  let skinPath = textureUrl;
  function setSkin(path) {
    const t = loadTextureCached(path);
    mats.body.map = t; mats.body.needsUpdate = true;
    mats.glass.map = t; mats.glass.needsUpdate = true;
    mats.door.map = t; mats.door.needsUpdate = true;
    skinPath = path;
  }

  const busObj = {
    group: a.root, motionGroup: a.motion, texture, dimensions: BUS_DIMENSIONS, wheelRadius: WHEEL_RADIUS,
    setSteering: c.setSteering, setWheelRotation: c.setWheelRotation, setDoor: c.setDoor,
    // Vật lý thân xe (physics_step.js — PHẦN 9): nghiêng/chúi/nhún + nhíp bánh
    setBodyMotion: c.setBodyMotion, setWheelSuspension: c.setWheelSuspension,
    // Vô-lăng cabin quay theo góc lái (Mục G) — main.js gọi mỗi frame.
    setCockpitSteering,
    setHeadlights, setTaillights, setIndicators, setSignalLeft, setSignalRight, setHazard,
    setInteriorLed, setLedGroup, cycleLedGroup, getLedGroups, getLedLevels, reapplyLedState: applyLedVisuals,
    setNeonColor, getNeonColor, setClockColor,
    setEmergencyBrake, update, dispose, setDriverTelemetry,
    areLightsOn: false, doorOpen: false,
    get interiorLedOn() { return interiorLedOn; },
    getCabinTvTexture: () => cabinTvTexture,
    getCabinTvState: () => cabinController?.getTvState?.() ||
      { mode: 0, until: 0, lastBsodEnd: 0, now: performance.now() },
    getCabinLights: () => ({ ...cabinLights }),
    getPassengerTvCount: () => interiorRef?.paxTv?.count || 0,
    getPassengerTvState: () => {
      const p = interiorRef?.paxTv;
      if (!p) return [];
      const out = [];
      for (let i = 0; i < p.count; i++) out.push(p.getOn(i));
      return out;
    },
    setPassengerTv: (index, on) => {
      const p = interiorRef?.paxTv;
      if (!p) return;
      if (index === 'all' || index === -1) {
        for (let i = 0; i < p.count; i++) { paxTvState.set(i, !!on); p.setOn(i, !!on); }
        return;
      }
      const i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= p.count) return;
      paxTvState.set(i, !!on);
      p.setOn(i, !!on);
    },
    togglePassengerTv: (index) => {
      const p = interiorRef?.paxTv;
      if (!p) return;
      if (index === 'all' || index === -1) {
        busObj.setPassengerTv('all', !p.getOn(0));
        return;
      }
      const i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= p.count) return;
      busObj.setPassengerTv(i, !p.getOn(i));
    },
    setSkin,
    get skinPath() { return skinPath; },
    setInteriorReference: (interior) => {
      interiorRef = interior;
      cabinController = interior?.cabin || null;
      if (!interior?.isObject3D || !cabinController) return;
      cabinTvTexture = cabinController.getTvTexture?.() || null;
      // Re-apply mọi state hiện có — controller mới dựng lại từ đầu khi đổi cấu hình.
      cabinController.setNeonColor?.(accentHex());
      cabinController.setClockColor?.(cabinClockColor);
      cabinController.setLedState?.(ledVisualState());
      cabinController.setTelemetry?.(lastTelemetry.speed, lastTelemetry.rpm, lastTelemetry.gear,
        lastTelemetry.powerKW, lastTelemetry.fuel, lastTimeMinutes);
      syncCabinLights();
      bindPaxTvs(interior);
    }
  };

  return busObj;
}

let npcSkinList = null;
let npcSkinPromise = null;

export function loadNpcSkinList() {
  if (npcSkinPromise) return npcSkinPromise;

  if (location.protocol === "file:") {
    npcSkinList = [BUS_TEXTURE_URL];
    npcSkinPromise = Promise.resolve(npcSkinList);
    return npcSkinPromise;
  }

  // Pre-defined skin list as fallback (since directory listing may not work on all servers)
  const knownSkins = [
    "bus (1).png", "bus (2).png", "bus (3).png", "bus (4).png",
    "bus (5).png", "bus (6).png", "bus (7).png", "bus (8).png",
    "bus (9).png", "bus (10).png", "bus (11).png", "bus (12).png",
    "bus (13).png", "bus (14).png", "bus (15).png", "bus (16).png"
  ];

  npcSkinPromise = fetch(NPC_SKIN_DIR, { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error('Cannot fetch skin directory');
      return r.text();
    })
    .then((html) => {
      const names = new Set();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const links = doc.querySelectorAll("a[href]");

      if (links.length) {
        links.forEach((a) => {
          const href = decodeURIComponent(a.getAttribute("href") || "").split("?")[0].split("#")[0];
          const m = href.match(/([^/]+\.png)$/i);
          if (m && m[1].toLowerCase() !== "bus_final.png") {
            names.add(m[1]);
          }
        });
      }

      if (!names.size) {
        for (const line of html.split(/\r?\n/)) {
          const m = line.trim().match(/([^/]+\.png)$/i);
          if (m && m[1].toLowerCase() !== "bus_final.png") {
            names.add(m[1]);
          }
        }
      }

      npcSkinList = [...names].sort().map((n) => NPC_SKIN_DIR + n);

      if (npcSkinList.length === 0) {
        // Fallback to known skins
        npcSkinList = knownSkins.map(n => NPC_SKIN_DIR + n);
      }

      return npcSkinList;
    })
    .catch((err) => {
      console.warn('⚠ Cannot load skin list from server, using built-in list:', err);
      npcSkinList = knownSkins.map(n => NPC_SKIN_DIR + n);
      return npcSkinList;
    });

  return npcSkinPromise;
}

export function pickNpcSkinPath() {
  if (!npcSkinList || npcSkinList.length === 0) {
    return BUS_TEXTURE_URL;
  }
  const randomIndex = Math.floor(Math.random() * npcSkinList.length);
  return npcSkinList[randomIndex];
}

/**
 * Nạp + upload GPU TOÀN BỘ skin xe NPC ngay lúc loading.
 * Mỗi skin 2048x1024 (~16MB); nếu đợi xe NPC spawn lúc đang chơi thì lần đầu
 * render gọi texSubImage2D và main thread bị chặn 1.3-2s (đo bằng CPU trace:
 * `loop` 1796ms nhưng chỉ 174ms CPU). Không đổi nội dung/texture — chỉ dời
 * chi phí sang màn hình loading và nhường giữa các ảnh bằng setTimeout(0).
 */
export async function preloadNpcSkinTextures(renderer = null) {
  const paths = await loadNpcSkinList();
  const all = [...new Set([...(paths || []), BUS_TEXTURE_URL])];
  await Promise.all(all.map(p => new Promise(resolve => loadTextureCached(p, resolve))));
  if (!renderer) return all.length;
  for (const p of all) {
    const t = textureCache.get(p);
    if (t?.image) { try { renderer.initTexture(t); } catch (e) { /* best-effort */ } }
    await new Promise(r => setTimeout(r, 0));
  }
  return all.length;
}

export function pickLedColor() {
  return [0x39ff6e, 0x2fb6ff, 0xffffff, 0xff9a2f, 0xff4fd8, 0xffd23f, 0x9d4fff, 0x35ffd0][(Math.random() * 8) | 0];
}

/** Gộp các mesh tĩnh của xe NPC thành 1 draw call/material. Xe tĩnh với xe chạy
 *  dùng chung assembly; thân/kính/LED ngoại thất không bao giờ chuyển động riêng
 *  (chỉ motion group nghiêng chung) nên gộp được mà không đổi hình ảnh.
 *  3 body + 3 glass + 4 LED -> 3 mesh: tiết kiệm ~7 call/xe, không đụng bánh,
 *  cửa, đèn pha/đuôi, xi-nhan, LED nội thất — mấy cái đó vẫn đổi trạng thái. */
// Mọi xe NPC dùng CHUNG bộ geometry đã gộp (chỉ khác material skin/LED).
// Cache lại ngay lần đầu → spawn xe sau không còn clone+merge từng xe (nguồn
// của cú traffic 100-500ms lúc vào game trên máy yếu).
let _npcMergedGeos = null;
function mergeNpcBusStatics(a, mats) {
    const motion = a.motion;
    const groups = [
        { meshes: motion.children.filter(o => o.isMesh && o.material === mats.body), order: 0 },
        { meshes: motion.children.filter(o => o.isMesh && o.material === mats.glass), order: 0 },
        { meshes: motion.children.filter(o => o.isMesh && o.name === "exteriorLed"), order: 3 }
    ];
    const cached = _npcMergedGeos !== null;
    const mergedList = cached ? _npcMergedGeos : [];
    for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        if (g.meshes.length < 2) { mergedList[gi] = null; continue; }
        let merged = cached ? mergedList[gi] : null;
        if (!merged) {
            const geos = g.meshes.map((m) => {
                m.updateMatrix();
                const geo = m.geometry.clone();
                geo.applyMatrix4(m.matrix);   // bake scale.x=-1 của kính trái vào geometry
                return geo;
            });
            merged = mergeGeos(geos);
            for (const geo of geos) geo.dispose();
            mergedList[gi] = merged;
        }
        if (!merged) continue;
        const first = g.meshes[0];
        const mesh = new THREE.Mesh(merged, first.material);
        mesh.name = "npcMerged";
        mesh.renderOrder = g.order;
        const insertAt = motion.children.indexOf(first);
        for (const old of g.meshes) motion.remove(old);
        motion.add(mesh);   // add() đặt parent đúng; rồi mới xếp lại thứ tự render
        motion.children.splice(motion.children.indexOf(mesh), 1);
        motion.children.splice(Math.min(insertAt, motion.children.length), 0, mesh);
        // 4 dải LED dùng 4 material clone; giữ 1 cho mesh gộp, dọn 3 cái cũ.
        if (g.order === 3) {
            for (let i = 1; i < g.meshes.length; i++) g.meshes[i].material?.dispose?.();
            a.extMeshes = [mesh];
        }
    }
    if (!cached) _npcMergedGeos = mergedList;
}

/** Dọn resource PER-INSTANCE của một xe NPC. Geometry/material dùng chung
 *  (SHARED + 4 material bánh/gương) phải giữ lại — dispose nhầm là restart sau
 *  dựng xe với geometry đã chết. Texture skin/LED cũng là cache chung, không đụng. */
function disposeNpcBusInstance(a, mats) {
  const keepGeos = new Set(Object.values(getShared()));
  if (_npcMergedGeos) for (const g of _npcMergedGeos) if (g) keepGeos.add(g);
  const keepMats = new Set([sharedDark, sharedMetal, sharedTire, sharedPlate]);
  const geos = new Set(), materials = new Set();
  if (a.extMat) materials.add(a.extMat);
  a.root.traverse((o) => {
    if (o.geometry && !keepGeos.has(o.geometry)) geos.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of list) if (m && !keepMats.has(m)) materials.add(m);
  });
  for (const g of geos) g.dispose?.();
  for (const m of materials) m.dispose?.();
}

export function createNpcBus({ skinPath = null, ledColor = 0x2fb6ff } = {}) {
  const finalSkinPath = skinPath || pickNpcSkinPath();

  const texture = loadTextureCached(finalSkinPath);
  const headOff = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 0.5, metalness: 0.1 });
  const emergencyMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const ledExtTexture = getLedStripTexture(ledColor);

  const mats = {
    body: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.15 }),
    glass: new THREE.MeshStandardMaterial({ map: texture, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
    door: new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide }),
    head: headOff,
    tail: new THREE.MeshStandardMaterial({ color: 0x4a0d0d, emissive: 0xff2020, emissiveIntensity: 0.4 }),
    indL: new THREE.MeshStandardMaterial({ color: 0x3a2408, emissive: 0xffa020, emissiveIntensity: 0.05 }),
    indR: new THREE.MeshStandardMaterial({ color: 0x3a2408, emissive: 0xffa020, emissiveIntensity: 0.05 }),
    led: new THREE.MeshStandardMaterial({ color: 0x06182b, emissive: ledColor, emissiveIntensity: 1.4 }),
    emergency: emergencyMat,
    ledExtTexture: ledExtTexture
  };
  applyBusNightFloor(mats);

  const a = assembleBus(mats, false);
  mergeNpcBusStatics(a, mats);
  const c = makeControl(a);

  // Khoang lái NPC tối giản — tài xế + vô lăng + tay, nhìn từ ngoài qua kính.
  // Ẩn/hiện theo khoảng cách qua setCockpitVisible (≈150m) để tiết kiệm draw.
  let npcSteerLerp = 0;
  const npcSeatMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.85 });
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.5), npcSeatMat);
  seatBase.position.set(0.65, 1.58, 4.5);
  a.root.add(seatBase);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.09), npcSeatMat);
  seatBack.position.set(0.65, 1.89, 4.25);
  a.root.add(seatBack);
  const npcWheelGroup = new THREE.Group();
  npcWheelGroup.position.set(0.65, 2.24, 4.78);
  npcWheelGroup.rotation.x = 0.35;   // đồng bộ nghiêng 20° với vô-lăng xe người chơi
  const npcWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 18), new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.9 }));
  npcWheelGroup.add(npcWheel);      // torus mặt XY; group đã nghiêng (bản cũ để π/2−0.2 → nằm ngang)
  const npcHub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0x888c96, roughness: 0.35, metalness: 0.8 }));
  npcHub.rotation.x = Math.PI / 2;
  npcHub.position.z = 0.01;
  npcWheelGroup.add(npcHub);
  const npcHands = buildDriverHands();
  npcWheelGroup.add(npcHands);
  // Xe đỗ bến/STATIC không có tài xế — ẩn vô lăng+tay mặc định.
  // TrafficManager bật lại (setCockpitVisible) cho xe đang chạy gần ≤150m.
  npcWheelGroup.visible = false;
  a.root.add(npcWheelGroup);

  function setSkin(path) {
    const t = loadTextureCached(path);
    mats.body.map = t; mats.body.needsUpdate = true;
    mats.glass.map = t; mats.glass.needsUpdate = true;
    mats.door.map = t; mats.door.needsUpdate = true;
  }

  let disposed = false;
  return {
    group: a.root,
    dimensions: BUS_DIMENSIONS,
    wheelRadius: WHEEL_RADIUS,
    setSteering: c.setSteering,
    setWheelRotation: c.setWheelRotation,
    setDoor: c.setDoor,
    setHeadlights: (on) => { if(a.headMesh) a.headMesh.material.emissiveIntensity = on ? 0.2 : 0; },
    setTaillights: (on) => { if(a.tailMesh) a.tailMesh.material.emissiveIntensity = on ? 0.9 : 0; },
    setInteriorLed: (on) => {
      const led = a.root.getObjectByName("interiorLed");
      if(led) led.visible = on;
    },
    setSkin,
    skinPath: finalSkinPath,
    // Tay lái NPC đồng bộ góc lái thật từ TrafficAI (this.steerAngle).
    // NPC xoay vô lăng + tay như người chơi — không có tay "chết" treo trên vô lăng.
    setCockpitSteering: (steer) => {
      if (!Number.isFinite(steer)) return;
      npcSteerLerp += (steer - npcSteerLerp) * 0.35;
      npcWheelGroup.rotation.z = -npcSteerLerp * 2.6;
      npcWheelGroup.rotation.y = npcSteerLerp * 0.15;
    },
    setCockpitVisible: (v) => { npcWheelGroup.visible = v; },
    // xe bãi + traffic cùng gọi khi teardown; guard để không dispose đôi.
    dispose() {
      if (disposed) return;
      disposed = true;
      if (a.root.parent) a.root.parent.remove(a.root);
      disposeNpcBusInstance(a, mats);
    },
    // userData PHẢI luôn sẵn: npc.js (BusStationManager/traffic) đăng ký
    // collision colId vào đây — trước đây còn thiếu -> loop error
    // "Cannot read properties of undefined (reading 'colId')" tại trạm bến lớn.
    userData: {}
  };
}
