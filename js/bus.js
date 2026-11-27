// js/bus.js
import * as THREE from "three";
import { applyNightColorFloor } from "./utils.js";
import { FUEL_CAPACITY } from "./economy.js";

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
    const arm = new THREE.BoxGeometry(0.5, 0.08, 0.08); arm.translate(side * (W / 2 + 0.2), H - 0.55, L / 2 - 0.05);
    const hd = new THREE.BoxGeometry(0.1, 0.55, 0.3); hd.translate(side * (W / 2 + 0.45), H - 0.75, L / 2 + 0.1);
    mir.push(arm, hd);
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

// Tay tài xế — dùng chung cho xe người chơi (cockpit đầy đủ) và NPC (khoang tối giản).
// 9h/3h grip BÁM VÀNH (R=0.22), ngón cái đè lên trong vành, cẳng tay + bắp tay
// dài về phía ghế (local −z) thay vì mấy khối cụt 0.1m ở sát hub như bản cũ.
// KHÔNG dùng skeleton/IK — mesh tĩnh xoay theo vành lái (8 mesh, không tăng draw).
function buildDriverHands() {
  const hands = new THREE.Group();
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8, metalness: 0.1 });
  for (let side = 0; side < 2; side++) {
    const s = side === 0 ? -1 : 1;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), gloveMat);
    hand.scale.set(0.95, 0.75, 0.65);
    hand.position.set(s * 0.205, 0, 0.008);
    hands.add(hand);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), gloveMat);
    thumb.position.set(s * 0.19, 0.018, 0.036);
    hands.add(thumb);

    // Cẳng tay: từ cổ tay (y≈0) chìa xuống/sâu về phía người lái.
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.22, 8), gloveMat);
    forearm.rotation.x = -0.35;
    forearm.rotation.z = s * 0.18;
    forearm.position.set(s * 0.215, -0.115, -0.055);
    hands.add(forearm);

    // Bắp tay nối tiếp cẳng tay — tổng ~0.42m, khớp khoảng cách ghế→vô-lăng 0.52m.
    const upperarm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.20, 8), gloveMat);
    upperarm.rotation.x = -0.5;
    upperarm.rotation.z = s * 0.25;
    upperarm.position.set(s * 0.23, -0.29, -0.14);
    hands.add(upperarm);
  }
  return hands;
}

export function createBus({ textureUrl = BUS_TEXTURE_URL } = {}) {
  const texture = loadTextureCached(textureUrl);
  const headOff = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 0.5, metalness: 0.1 });
  const headOn = new THREE.MeshStandardMaterial({ color: 0xe8f2fa, emissive: 0xffffff, emissiveIntensity: .2, roughness: 0.5, metalness: 0.1 });
  const emergencyMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const ledExtTexture = createLedStripTexture(0x2fb6ff);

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
    if (cockpitTickScreen) {
      cockpitScreenTimer += dt;
      if (cockpitScreenTimer >= 1) {
        cockpitScreenTimer = 0;
        cockpitTickScreen(performance.now());
      }
    }
  }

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

    spotL.visible = true;
    spotR.visible = true;
  }

  function setTaillights(on) {
    tailMaterial.emissiveIntensity = on ? 0.9 : 0;
    tailGlow.intensity = on ? 6 : 0;
    tailGlow.visible = true;
  }
  function setSignalLeft(on) { signalLeft = on; }
  function setSignalRight(on) { signalRight = on; }
  function setHazard(on) { hazard = on; }
  function setIndicators(on) { signalLeft = on; signalRight = on; }

  let interiorRef = null;
  const LED_GROUPS = ["ceiling", "trim", "exterior", "body"];
  const LED_DIM_LEVEL = 0.3;
  const LED_LEVELS = [1, LED_DIM_LEVEL, 0];  // sáng mạnh -> sáng yếu -> tắt
  const ledLevel = { ceiling: 1, trim: 1, exterior: 1, body: 1 };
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

  // Neon ngoài thân xe + dải LED nội thất đổi theo setting (giữ default xanh).
  // Texture dải được tạo lại 1 lần khi đổi màu, dispose bản cũ để không rò rỉ.
  let neonColorHex = 0x2fb6ff;
  function setNeonColor(value) {
    const hex = typeof value === 'string'
      ? Number.parseInt(value.trim().replace(/^#/, ''), 16) : Number(value);
    if (!Number.isFinite(hex) || hex < 0 || hex > 0xffffff) return false;
    neonColorHex = hex;
    mats.led.emissive.setHex(hex);
    const nextTex = createLedStripTexture(hex);
    const oldTex = mats.ledExtTexture;
    mats.ledExtTexture = nextTex;
    if (Array.isArray(a.extMeshes)) {
      for (const mesh of a.extMeshes) {
        if (!mesh.material || !mesh.material.map) continue;
        mesh.material.map = nextTex;
        mesh.material.needsUpdate = true;
      }
    }
    oldTex?.dispose?.();
    applyLedVisuals();
    return true;
  }
  function getNeonColor() { return `#${neonColorHex.toString(16).padStart(6, '0')}`; }

  let cockpitDrawSpeed = null;
  let cockpitDrawCluster = null;
  let cockpitDrawClock = null;
  // Màu neon RIÊNG cho đồng hồ LED 7 đoạn (chỉ 2 đồng hồ cabin, không đụng
  // dải LED nội thất / thân xe do setNeonColor quản lý).
  let cabinClockColor = '#5cffd6';
  let cabinClockLastMinutes = 18 * 60;
  let cabinClockDrawnMinutes = -1;
  function setClockColor(value) {
    const hex = typeof value === 'string'
      ? value.trim().replace(/^#/, '')
      : Number(value).toString(16);
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return false;
    cabinClockColor = `#${hex.toLowerCase()}`;
    // Đổi màu phải vẽ lại NGAY, kể cả khi phút game chưa đổi.
    cabinClockDrawnMinutes = -1;
    if (cockpitDrawClock) cockpitDrawClock(cabinClockLastMinutes);
    return true;
  }
  // Chữ ký cũ (4 tham số đầu) GIỮ NGUYÊN — caller NPC/main cũ vẫn chạy.
  // Tham số 5 = nhiên liệu thật (lít), 6 = giờ game (phút) cho đồng hồ 7-segment.
  function setDriverTelemetry(speedKmhSigned, rpm = null, gear = null, powerKW = null, fuelLiters = null, timeMinutes = null) {
    if (cockpitDrawSpeed) cockpitDrawSpeed(speedKmhSigned, fuelLiters);
    if (cockpitDrawCluster) cockpitDrawCluster(rpm, gear, powerKW);
    if (cockpitDrawClock && Number.isFinite(timeMinutes)) cockpitDrawClock(timeMinutes);
  }
  let cockpitTickScreen = null;
  let cabinTvTexture = null, cabinScreenMaterial = null, cabinSpeedMaterial = null, cabinGaugeMaterial = null;
  let cabinButtonMaterials = [];
  let tvMode = 0, tvUntil = 0, lastBsodEnd = 0;
  const paxTvState = new Map();
  // Vô-lăng 3D trong cabin (bus.js dựng runtime) — quay theo góc lái thật.
  let cockpitWheelGroup = null;
  let driverHandsGroup = null;
  let prevSteerAngle = 0;  // Cho mượt chuyển động trả lái

  function setCockpitSteering(steer) {
    if (!cockpitWheelGroup || !Number.isFinite(steer)) return;
    // Mượt hóa: nội suy góc lái để tránh giật khi trả lái
    const steerLerp = prevSteerAngle + (steer - prevSteerAngle) * 0.3;
    prevSteerAngle = steerLerp;
    // Đồng bộ theo góc vô lăng thực tế (tăng cảm giác tự nhiên)
    cockpitWheelGroup.rotation.z = -steerLerp * 2.6;
    cockpitWheelGroup.rotation.y = steerLerp * 0.15;
    if (driverHandsGroup) {
      driverHandsGroup.rotation.z = -steerLerp * 2.6;
      driverHandsGroup.rotation.y = steerLerp * 0.15;
    }
  }

  function createDriverCockpit(interiorRoot) {
    if (!interiorRoot?.isObject3D) return;
    const findMesh = (pred) => {
      let hit = null;
      interiorRoot.traverse(o => {
        if (hit || !o.isMesh) return;
        const gp = o.geometry?.parameters;
        if (gp && pred(gp, o)) hit = o;
      });
      return hit;
    };
    const findAllMeshes = (pred) => {
      const hits = [];
      interiorRoot.traverse(o => {
        if (!o.isMesh) return;
        const gp = o.geometry?.parameters;
        if (gp && pred(gp, o)) hits.push(o);
      });
      return hits;
    };
    const screenMesh = findMesh((gp, o) =>
      Math.abs(gp.width - 0.5) < 0.03 && Math.abs(gp.height - 0.25) < 0.03 &&
      Math.abs(gp.depth - 0.05) < 0.03 && Math.abs(o.position.x) < 0.12 &&
      o.position.z > 5.3 && o.position.y > 1.9);
    // LHD: cụm đồng hồ tài xế bên TRÁI (+x) — speedo ở x≈+0.45, gauge phụ x≈-0.45
    const speedoMesh = findMesh((gp, o) =>
      Math.abs(gp.width - 0.35) < 0.03 && Math.abs(gp.height - 0.2) < 0.03 &&
      o.position.x > 0.25 && o.position.x < 0.6 && o.position.z > 5.3);
    const gaugeMesh = findMesh((gp, o) =>
      Math.abs(gp.width - 0.25) < 0.03 && Math.abs(gp.height - 0.15) < 0.03 &&
      o.position.x < -0.25 && o.position.x > -0.6 && o.position.z > 5.3);
    const btnMeshes = findAllMeshes((gp, o) =>
      Math.abs(gp.width - 0.04) < 0.02 && Math.abs(gp.height - 0.04) < 0.02 &&
      Math.abs(gp.depth - 0.04) < 0.02 && o.position.z > 5.3 &&
      o.position.y > 1.7 && o.position.y < 2.2);

    if (cockpitTickScreen && cabinTvTexture) {
      if (screenMesh && cabinScreenMaterial) {
        screenMesh.material = cabinScreenMaterial;
        screenMesh.scale.set(1.2, 1.2, 1); screenMesh.updateMatrix();
      }
      if (speedoMesh && cabinSpeedMaterial) {
        speedoMesh.material = cabinSpeedMaterial;
        speedoMesh.scale.set(1.05, 1.05, 1); speedoMesh.updateMatrix();
      }
      if (gaugeMesh && cabinGaugeMaterial) gaugeMesh.material = cabinGaugeMaterial;
      btnMeshes.forEach((m, i) => { if (cabinButtonMaterials[i]) m.material = cabinButtonMaterials[i]; });
      return;
    }

    if (screenMesh) {
      const SW = 320, SH = 192, DOT_N = 5, DOT_R = 13;
      const screenCv = document.createElement('canvas');
      screenCv.width = SW; screenCv.height = SH;
      const sctx = screenCv.getContext('2d');
      const UPDATE_PCT = 37;   // CỐ ĐỊNH theo yêu cầu — không tự tăng, không mô phỏng update thật

      const drawQRPseudo = (x, y, size) => {
        // QR chỉ là HÌNH — lưới module giả + 3 finder square, không mã hóa gì.
        const cells = 21, cell = size / (cells + 4);
        sctx.fillStyle = '#f2f2f2';
        sctx.fillRect(x, y, (cells + 4) * cell, (cells + 4) * cell);
        sctx.fillStyle = '#1a1a1a';
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            const inFinder = (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
            if (inFinder) continue;
            if (((r * 31 + c * 17 + (r * c) % 23) % 7) < 3) {
              sctx.fillRect(x + (c + 2) * cell, y + (r + 2) * cell, cell, cell);
            }
          }
        }
        const finder = (fx, fy) => {
          const f = 7 * cell;
          sctx.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, f, f);
          sctx.fillStyle = '#f2f2f2';
          sctx.fillRect(x + (fx + 3) * cell, y + (fy + 3) * cell, f - 2 * cell, f - 2 * cell);
          sctx.fillStyle = '#1a1a1a';
          sctx.fillRect(x + (fx + 4) * cell, y + (fy + 4) * cell, f - 4 * cell, f - 4 * cell);
        };
        finder(0, 0); finder(cells - 7, 0); finder(0, cells - 7);
      };

      const drawUpdateScreen = (nowMs) => {
        sctx.fillStyle = '#0468c8';
        sctx.fillRect(0, 0, SW, SH);
        // vòng xoay chậm — chỉ trang trí, độc lập với phần trăm cố định
        const spin = ((nowMs % 3000) / 3000) * Math.PI * 2;
        sctx.fillStyle = '#ffffff';
        for (let i = 0; i < DOT_N; i++) {
          const ang = spin - i * ((Math.PI * 2) / DOT_N);
          sctx.globalAlpha = 1.0 - i * 0.17;
          sctx.beginPath();
          sctx.arc(38 + Math.cos(ang) * DOT_R, 44 + Math.sin(ang) * DOT_R, 4.2, 0, Math.PI * 2);
          sctx.fill();
        }
        sctx.globalAlpha = 1;
        sctx.textAlign = 'left';
        sctx.font = 'bold 23px Arial';
        sctx.fillText(`Working on updates ${UPDATE_PCT}%`, 24, 110);
        sctx.font = '15px Arial';
        sctx.fillText(`${UPDATE_PCT}% complete`, 24, 137);
        sctx.font = '13px Arial';
        sctx.fillText("Don't turn off your computer", 24, 168);
      };

      const drawBsodScreen = () => {
        sctx.fillStyle = '#0078d7';
        sctx.fillRect(0, 0, SW, SH);
        sctx.fillStyle = '#ffffff';
        sctx.textAlign = 'left';
        sctx.font = 'bold 42px Arial';
        sctx.fillText(':(', 26, 60);
        sctx.font = '14px Arial';
        sctx.fillText('Your PC ran into a problem and needs to restart.', 26, 88);
        sctx.fillText("We're just collecting some error info, and then", 26, 106);
        sctx.fillText("we'll restart for you.", 26, 124);
        sctx.font = '11px Arial';
        sctx.fillText('For more information, visit busdrivevn.local/trustmebro', 26, 150);
        sctx.font = 'bold 12px Arial';
        sctx.fillText('STOP code: TRUST_ME_BRO', 26, 168);
        drawQRPseudo(SW - 66, SH - 78, 46);
      };

      // ---- VS Code: chrome tối giản + tô màu cú pháp tay (không thêm thư viện) ----
      const CODE_COLORS = {
        kw: '#c586c0', fn: '#dcdcaa', str: '#ce9178', num: '#b5cea8', id: '#9cdcfe', plain: '#d4d4d4'
      };
      // mỗi dòng = mảng [đoạn text, loại màu] — vẽ tuần tự theo bề rộng đo được
      const VS_CODE_LINES = [
        [['import ', 'kw'], ['time', 'id']],
        [],
        [['def ', 'kw'], ['khach_len_xe', 'fn'], ['(so_khach):', 'plain']],
        [['    ', 'plain'], ['do_tre = ', 'plain'], ['int', 'fn'], ['(so_khach) * 0.5', 'num']],
        [['    time', 'id'], ['.', 'plain'], ['sleep', 'fn'], ['(do_tre)', 'plain']],
        [['    ', 'plain'], ['return ', 'kw'], ['"Đủ chỗ, chạy thôi!"', 'str']]
      ];
      const drawVsCodeScreen = () => {
        sctx.fillStyle = '#1e1e1e';
        sctx.fillRect(0, 0, SW, SH);
        // thanh tiêu đề window + tab file đang mở
        sctx.fillStyle = '#323233';
        sctx.fillRect(0, 0, SW, 18);
        sctx.fillStyle = '#007acc';
        sctx.fillRect(0, 0, 118, 18);
        sctx.fillStyle = '#ffffff';
        sctx.font = '11px Consolas, monospace';
        sctx.textAlign = 'left';
        sctx.fillText('khach_len_xe.py', 8, 13);
        // thanh hoạt động (trái) + vệt sáng tab
        sctx.fillStyle = '#333333';
        sctx.fillRect(0, 18, 30, SH - 18);
        sctx.fillStyle = '#858585';
        for (let i = 0; i < 5; i++) sctx.fillRect(11, 32 + i * 20, 8, 8);
        sctx.fillStyle = '#007acc';
        sctx.fillRect(0, 18, 2, SH - 18);
        // dòng code + số dòng
        sctx.font = '10px Consolas, monospace';
        for (let i = 0; i < VS_CODE_LINES.length; i++) {
          const y = 42 + i * 15;
          sctx.fillStyle = '#5a5a5a';
          sctx.textAlign = 'right';
          sctx.fillText(String(i + 1), 40, y);
          sctx.textAlign = 'left';
          let x = 52;
          for (const [text, kind] of VS_CODE_LINES[i]) {
            sctx.fillStyle = CODE_COLORS[kind] || CODE_COLORS.plain;
            sctx.fillText(text, x, y);
            x += sctx.measureText(text).width;
          }
        }
      };

      const screenTex = new THREE.CanvasTexture(screenCv);
      screenTex.colorSpace = THREE.SRGBColorSpace;
      cabinTvTexture = screenTex;
      const refreshScreen = (nowMs) => {
        if (tvMode === 0) {
          // thoát "update" sang trạng thái khác: BSOD cooldown 90s, VS Code
          // hiếm hơn; chọn 1 trong 2 — không đổi liên tục gây khó chịu.
          if (nowMs > tvUntil) {
            if (nowMs - lastBsodEnd > 90000 && Math.random() < 0.02) {
              tvMode = 1;
              tvUntil = nowMs + 12000 + Math.random() * 12000;
            } else if (Math.random() < 0.015) {
              tvMode = 2;
              tvUntil = nowMs + 15000 + Math.random() * 15000;
            }
          }
          drawUpdateScreen(nowMs);
        } else if (tvMode === 1) {
          drawBsodScreen();
          if (nowMs > tvUntil) { tvMode = 0; lastBsodEnd = nowMs; tvUntil = nowMs + 30000; }
        } else {
          drawVsCodeScreen();
          if (nowMs > tvUntil) { tvMode = 0; tvUntil = nowMs + 30000; }
        }
        screenTex.needsUpdate = true;
      };
      refreshScreen(performance.now());
      cockpitTickScreen = refreshScreen;
      cabinScreenMaterial = new THREE.MeshBasicMaterial({ map: screenTex });
      screenMesh.material = cabinScreenMaterial;
    }

    // ---- dong ho toc do (cluster trai): SO KMH LAY TU XE THAT ----
    let spdCtex = null, lastSpdInt = -1, lastSpdRev = null, lastSpdDrawMs = 0, lastFuelInt = -1;
    if (speedoMesh) {
      const GW2 = 192, GH2 = 112;   // cao hơn 16px để chứa thang nhiên liệu E→F
      const spdCv = document.createElement('canvas');
      spdCv.width = GW2; spdCv.height = GH2;
      const gctx = spdCv.getContext('2d');
      spdCtex = new THREE.CanvasTexture(spdCv);
      spdCtex.colorSpace = THREE.SRGBColorSpace;
      cabinSpeedMaterial = new THREE.MeshBasicMaterial({ map: spdCtex });
      speedoMesh.material = cabinSpeedMaterial;
      // ve lai CHI khi so km/h doi (hoac che do lui doi) — khong tung frame
      cockpitDrawSpeed = (kmhSigned, fuelLiters) => {
        const rev = kmhSigned < -0.5;
        const aint = Math.round(Math.abs(kmhSigned));
        // E→F: lấy số liệu THẬT từ economy.js (getFuel()), không fake thanh đầy.
        const fuelInt = Number.isFinite(fuelLiters) ? Math.round(fuelLiters) : -1;
        const nowMs = performance.now();
        if (aint === lastSpdInt && rev === lastSpdRev && fuelInt === lastFuelInt &&
            (nowMs - lastSpdDrawMs) < 3000) return;
        lastSpdInt = aint; lastSpdRev = rev; lastFuelInt = fuelInt; lastSpdDrawMs = nowMs;
        gctx.fillStyle = '#020208';
        gctx.fillRect(0, 0, GW2, GH2);
        gctx.strokeStyle = '#35ffd0';
        gctx.lineWidth = 2;
        gctx.strokeRect(3, 3, GW2 - 6, GH2 - 6);
        // Thang vạch 0..120 km/h (đồng hồ cũ chỉ có số -> nhìn như cái điều khiển).
        // Vẽ cùng lúc với số nên KHÔNG tốn thêm lần upload texture mỗi frame.
        gctx.lineWidth = 1;
        gctx.strokeStyle = '#2c8a7c';
        for (let i = 0; i <= 12; i++) {
          const tx = 12 + i * 14;
          gctx.beginPath();
          gctx.moveTo(tx, 84);
          gctx.lineTo(tx, i % 2 === 0 ? 91 : 88);
          gctx.stroke();
        }
        const needleX = 12 + Math.min(120, aint) / 120 * 168;
        gctx.fillStyle = '#35ffd0';
        gctx.fillRect(needleX - 1.5, 82, 3, 11);
        gctx.fillStyle = '#f2fffb';
        gctx.textAlign = 'center';
        gctx.font = 'bold 40px Consolas, monospace';
        gctx.fillText(String(aint), GW2 / 2, 54);
        gctx.font = '13px Arial';
        gctx.fillStyle = '#8fe8d8';
        gctx.fillText(rev ? 'R' : 'km/h', GW2 / 2, 76);
        // --- Thang NHIÊN LIỆU E→F: số thật từ getFuel() / FUEL_CAPACITY ---
        const fuelPct = fuelInt < 0 ? 0 : Math.max(0, Math.min(1, fuelInt / FUEL_CAPACITY));
        gctx.fillStyle = '#0c2c28';
        gctx.fillRect(30, 99, 132, 8);
        gctx.fillStyle = fuelPct < 0.2 ? '#ff5a3c' : '#35ffd0';
        gctx.fillRect(30, 99, 132 * fuelPct, 8);
        gctx.strokeStyle = '#2c8a7c'; gctx.lineWidth = 1;
        gctx.strokeRect(30, 99, 132, 8);
        gctx.font = 'bold 11px Arial';
        gctx.fillStyle = '#8fe8d8';
        gctx.textAlign = 'left'; gctx.fillText('E', 12, 108);
        gctx.textAlign = 'right'; gctx.fillText('F', 180, 108);
        gctx.fillStyle = '#d8fff5';
        gctx.textAlign = 'center'; gctx.fillText(`${fuelInt < 0 ? '--' : fuelInt}L`, 96, 108);
        spdCtex.needsUpdate = true;
      };
      cockpitDrawSpeed(0);
    } else {
      console.warn("[cockpit] Khong tim thay cluster toc do trong interior");
    }

    // ---- dong ho phu (cluster phai): RPM + GEAR + kW — SỐ THẬT từ physics ----
    if (gaugeMesh) {
      const aCv = document.createElement('canvas');
      aCv.width = 160; aCv.height = 96;
      const actx = aCv.getContext('2d');
      const aTex = new THREE.CanvasTexture(aCv);
      aTex.colorSpace = THREE.SRGBColorSpace;
      cabinGaugeMaterial = new THREE.MeshBasicMaterial({ map: aTex });
      gaugeMesh.material = cabinGaugeMaterial;
      let lastClusterDraw = 0, lastRpm = -1, lastGear = -1;
      cockpitDrawCluster = (rpm, gear, powerKW) => {
        if (!Number.isFinite(rpm)) return;
        const nowMs = performance.now();
        const aint = Math.round(rpm);
        const gInt = Number.isFinite(gear) ? gear : 1;
        if (aint === lastRpm && gInt === lastGear && (nowMs - lastClusterDraw) < 90) return;
        lastRpm = aint; lastGear = gInt; lastClusterDraw = nowMs;
        // --- RPM bar (0..4500)
        actx.fillStyle = '#020208'; actx.fillRect(0, 0, 160, 96);
        actx.strokeStyle = '#2fb6ff'; actx.lineWidth = 2;
        actx.strokeRect(6, 6, 148, 26);
        const frac = Math.max(0, Math.min(1, aint / 4500));
        actx.fillStyle = aint > 3800 ? '#ff5a3c' : '#2fb6ff';
        actx.fillRect(8, 8, 144 * frac, 22);
        actx.fillStyle = '#eaf6ff'; actx.font = 'bold 11px Consolas, monospace'; actx.textAlign = 'center';
        actx.fillText(String(aint) + ' RPM', 80, 23);
        // --- GEAR (lớn, trái dưới) — R khi lùi
        actx.textAlign = 'center';
        actx.fillStyle = '#ffcf3f'; actx.font = 'bold 30px Consolas, monospace';
        actx.fillText(gInt <= 0 ? 'R' : String(gInt), 40, 74);
        actx.fillStyle = '#99a'; actx.font = 'bold 10px Arial';
        actx.fillText('GEAR', 40, 88);
        // --- P = T·ω (phải dưới)
        actx.fillStyle = '#99ffd0'; actx.font = 'bold 15px Consolas, monospace';
        actx.fillText(String(Math.round(powerKW || 0)), 112, 66);
        actx.fillStyle = '#99a'; actx.font = '10px Arial';
        actx.fillText('kW', 112, 80);
        actx.fillText('P=T·ω', 112, 91);
        aTex.needsUpdate = true;
      };
      cockpitDrawCluster(800, 1, 0);
    }

    // ---- LED 7-segment HH:MM từ game clock (Phase 3) ----
    // Mesh riêng, dán thẳng vào GỐC interior để migrateInteriorCockpit tự kéo
    // sang khi đổi 20 <-> 34. Redraw CHỈ khi phút game đổi (không mỗi frame).
    {
      const CW = 192, CH = 64;
      const clockCv = document.createElement('canvas');
      clockCv.width = CW; clockCv.height = CH;
      const cctx = clockCv.getContext('2d');
      const clockTex = new THREE.CanvasTexture(clockCv);
      clockTex.colorSpace = THREE.SRGBColorSpace;
      const clockMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.06),
        new THREE.MeshBasicMaterial({ map: clockTex, side: THREE.DoubleSide, toneMapped: false }));
      clockMesh.name = 'cabinSevenSegmentClock';
      clockMesh.position.set(-0.78, 2.055, 5.862);
      interiorRoot.add(clockMesh);

      // bit 0..6 = a,b,c,d,e,f,g
      const SEG_MASK = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
      const pad2 = (n) => n < 10 ? `0${n}` : String(n);
      const drawDigit = (digit, x, on, lit = '#5cffd6', dim = '#123029', glow = '#35ffd0') => {
        const w = 38, y0 = 3;
        const rects = [
          [x + 6, y0, w - 12, 6], [x + w - 8, y0 + 5, 6, 22],
          [x + w - 8, y0 + 30, 6, 22], [x + 6, y0 + 52, w - 12, 6],
          [x + 2, y0 + 30, 6, 22], [x + 2, y0 + 5, 6, 22], [x + 6, y0 + 26, w - 12, 6]
        ];
        cctx.fillStyle = dim;
        for (const r of rects) cctx.fillRect(r[0], r[1], r[2], r[3]);
        if (!on) return;
        cctx.fillStyle = lit;
        cctx.shadowColor = glow; cctx.shadowBlur = 7;
        const mask = SEG_MASK[digit] || 0;
        for (let i = 0; i < 7; i++) {
          if (!(mask & (1 << i))) continue;
          const r = rects[i];
          cctx.fillRect(r[0], r[1], r[2], r[3]);
        }
        cctx.shadowBlur = 0;
      };
      let lastClockMin = -1;
      const parseClockColor = () => {
        // tách hex thành rgb để tạo glow sáng hơn màu gốc
        const h = cabinClockColor.replace('#', '');
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      };
      cockpitDrawClock = (minutes) => {
        const mins = ((Math.floor(minutes) % 1440) + 1440) % 1440;
        cabinClockLastMinutes = mins;
        if (mins === lastClockMin && mins === cabinClockDrawnMinutes) return;
        lastClockMin = mins;
        cabinClockDrawnMinutes = mins;
        const [cr, cg, cb] = parseClockColor();
        const lit = cabinClockColor;
        const dim = `rgb(${Math.round(cr * 0.12)}, ${Math.round(cg * 0.18)}, ${Math.round(cb * 0.14)})`;
        const glow = `rgb(${Math.min(255, cr + 40)}, ${Math.min(255, cg + 40)}, ${Math.min(255, cb + 40)})`;
        const hh = Math.floor(mins / 60), mm = mins % 60;
        const text = `${pad2(hh)}${pad2(mm)}`;
        cctx.fillStyle = '#020806'; cctx.fillRect(0, 0, CW, CH);
        cctx.strokeStyle = dim; cctx.lineWidth = 2; cctx.strokeRect(2, 2, CW - 4, CH - 4);
        const xs = [6, 50, 106, 150];
        for (let i = 0; i < 4; i++) drawDigit(Number(text[i]), xs[i], true, lit, dim, glow);
        cctx.fillStyle = lit;
        cctx.shadowColor = glow; cctx.shadowBlur = 7;
        cctx.fillRect(93, 24, 6, 6); cctx.fillRect(93, 42, 6, 6);
        cctx.shadowBlur = 0;
        clockTex.needsUpdate = true;
      };
      cockpitDrawClock(18 * 60);   // mặc định 18:00 khớp giờ xuất bến
    }

    // ---- 4 nut bam: PHAN NHOM mau phat sang (gan 1 LAN luc attach ----
    // nhom: do = dung khan, vang = cua, xanh = LED noi that, trang = den)
    if (btnMeshes.length) {
      const groups = [0xff4040, 0xffd23f, 0x2fb6ff, 0xf2f4f0];
      btnMeshes.forEach((m, i) => {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x111118, emissive: groups[i % 4], emissiveIntensity: 1.4
        });
        m.material = mat;
        cabinButtonMaterials[i] = mat;
      });
    } else {
      console.warn("[cockpit] Khong tim thay nut bam tren dashboard interior");
    }

    buildCockpitShell(interiorRoot, findMesh, findAllMeshes);
  }

  // ===== REBUILD TABLO theo anh khoang lai THACO that (anh kem prompt) =====
  // interior.js la FILE CAM — moi mesh duoi day do bus.js dung PHU quanh dash
  // san cua interior (dash goc y0.8-1.0 z5.3-5.6, volang x0.35 z5.1) cung he
  // toa do; khong dong geometry interior. Mesh count nho (~16) — Pentium-safe.
  // (buildDriverHands là hàm top-level của module — xem trước createBus)

  function buildCockpitShell(interiorRoot, findMesh, findAllMeshes) {
    const dashDark = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.4, metalness: 0.25 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dce6, roughness: 0.3, metalness: 0.85 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.7 });
    // NOTE (táp-lô rebuild): hai mesh dash "phụ" cũ (dashTop/lowerDash) ĐÃ BỊ
    // XÓA — táp-lô thật giờ được dựng TRONG interior.js (mặt trên nghiêng +
    // mặt trước + vách hai bên + kick + knee console, khối kín hết bóng "bàn").
    // Dùng thêm khối dup ở đây chỉ gây z-fighting + tái tạo hình "chân bàn".
    // Các giáo deco giữ lại MẮT LÊN MẶT DASH MỚI:
    //   mặt trước dash z≈5.785±0.025 (bề ngoài 5.81) — mọi mesh mặt ở z>5.81.
    // Cac deco chrome phai nam TREN mat táp-lô (mặt trước z 5.850..5.900):
    // bản cũ đặt ở z 5.808/5.87/5.86 → trim lơ lửng 42mm trước mặt táp-lô, còn
    // 2 vòng chrome nằm hẳn TRONG thân panel (không thấy). Dời ra mặt ngoài.
    // Nep chrome ngang seam mặt trước/kick panel (y seam 1.876)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.025, 0.03), chrome);
    trim.position.set(0, 1.876, 5.845);
    interiorRoot.add(trim);
    // Vong chrome quanh cluster (LHD: trai +0.50 theo interior.js) + gauge phu
    const clusterTrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 8, 24), chrome);
    clusterTrim.position.set(0.50, 2.13, 5.795);
    interiorRoot.add(clusterTrim);
    const gaugeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 20), chrome);
    gaugeTrim.position.set(-0.45, 2.12, 5.79);
    interiorRoot.add(gaugeTrim);
    // Viền màn trung tâm (sau scale 1.2 -> 0.60x0.30 tại 0,2.08,5.83).
    // Chỉ 2 thanh ngang: thanh dọc phải sẽ cắn cluster trim (x 0.29..0.71).
    for (const by of [1.916, 2.244]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.014), chrome);
      bezel.position.set(0, by, 5.862);
      interiorRoot.add(bezel);
    }

    const legacySteer = interiorRoot.getObjectByName("legacySteeringWheel");
    if (legacySteer) legacySteer.traverse((o) => { o.visible = false; });
    const steerRing = findMesh((gp, o) =>
      o.geometry?.type === "TorusGeometry" &&
      Math.abs(o.position.x) < 0.001 && Math.abs(o.position.y) < 0.001 &&
      Math.abs(o.position.z) < 0.001);
    if (steerRing?.parent) steerRing.parent.traverse((o) => { o.visible = false; });
    const wheelGroup = new THREE.Group();
    wheelGroup.name = "cockpitWheel";

    // LHD: vô lăng trước ghế tài xế bên TRÁI (+0.65). Gắn sát táp-lô (mặt
    // trước dash z≈5.85) thay vì lơ lửng trước mặt; ghế/camera cũng dời theo.
    wheelGroup.position.set(0.65, 2.18, 5.62);
    wheelGroup.scale.setScalar(0.88);
    // Euler XYZ: Rz quay trong mặt vành, Rx nghiêng; setCockpitSteering chỉ đụng rotation.z.
    wheelGroup.rotation.x = 0.42;
    cockpitWheelGroup = wheelGroup;
    // Tay tài xế — 9h/3h grip bám VÀNH (hàm dùng chung với NPC)
    driverHandsGroup = buildDriverHands();
    wheelGroup.add(driverHandsGroup);
    // Vành bọc da dày + 3 chấu + hub chrome + logo LED + nút bấm
    const wheelLeather = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.92, metalness: 0.04 });
    const wRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 12, 24), wheelLeather);
    wheelGroup.add(wRing);   // torus mặc định nằm mặt XY; group đã nghiêng
    // Viền chrome mảnh mép ngoài vành
    const wRingTrim = new THREE.Mesh(new THREE.TorusGeometry(0.243, 0.006, 6, 24), chrome);
    wheelGroup.add(wRingTrim);
    for (let i = 0; i < 3; i++) {
      const wAngle = (i / 3) * Math.PI * 2;
      const wSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.028), dashDark);
      wSpoke.position.set(Math.sin(wAngle) * 0.12, Math.cos(wAngle) * 0.12, 0);
      wSpoke.rotation.z = -wAngle;
      wheelGroup.add(wSpoke);
    }
    // Hub trung tâm + viền chrome + logo
    const wHub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.045, 16), chrome);
    wHub.rotation.x = Math.PI / 2;
    wHub.position.z = 0.018;
    wheelGroup.add(wHub);
    const wHubTrim = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20), chrome);
    wHubTrim.rotation.x = 0;   // vòng quanh hub trục +z phải nằm mặt XY (group đã nghiêng)
    wHubTrim.position.z = 0.024;
    wheelGroup.add(wHubTrim);
    const wLogo = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12),
      new THREE.MeshStandardMaterial({ color: 0x4fd8ff, emissive: 0x1f7fbf, emissiveIntensity: 1.8, roughness: 0.35, side: THREE.DoubleSide }));
    wLogo.position.z = 0.045;
    wheelGroup.add(wLogo);
    // Nút bấm 2 bên chấu giữa
    for (const bx of [-0.1, 0.1]) {
      const wBtn = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.014),
        new THREE.MeshStandardMaterial({ color: 0x111118, emissive: bx < 0 ? 0x2fb6ff : 0xff4040, emissiveIntensity: 1.8 }));
      wBtn.position.set(bx, -0.035, 0.04);
      wheelGroup.add(wBtn);
    }
    // Cột vô lăng ngắn, ăn thẳng vào mặt táp-lô (không tạo "bàn" phía dưới).
    const wColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.34, 8), panelMat);
    wColumn.position.set(0, -0.02, 0.18);
    wColumn.rotation.x = -Math.PI / 2 + 0.06;
    wheelGroup.add(wColumn);
    const wColumnBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chrome);
    wColumnBezel.rotation.x = Math.PI / 2;
    wColumnBezel.position.set(0, -0.02, 0.34);
    wheelGroup.add(wColumnBezel);
    const driverArea = interiorRoot.getObjectByName("DriverArea") || interiorRoot;
    driverArea.add(wheelGroup);
    for (const vx of [-0.95, -0.62]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 14), chrome);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(vx, 2.14, 5.826);
      interiorRoot.add(ring);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), panelMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(vx, 2.14, 5.831);
      interiorRoot.add(core);
    }
    // Can so: DA CO san trong interior.js (0.28, y 1.66..1.90, z 4.90 — dat
    // dung mat chieu nghi 1.64). Ban dung them o day (-0.5, 1.89/2.01, 4.7)
    // tao ra CAN SO THU HAI lo lung 0.13m tren dem ghe phu -> bo.
    // Panel cong tac ben trai — montag len mat truoc dash moi (z>5.81)
    const switchPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.03), panelMat);
    switchPanel.position.set(-0.75, 1.94, 5.823);
    interiorRoot.add(switchPanel);
    // ===== CAI THIEN KHOANG LAI (THACO, bus.js-only, khong dup mesh interior) =====
    // LƯU Ý: 3 chi tiết dưới đây (clusterBrow/gaugeBrow/grabHandle) được canh
    // theo mặt táp-lô CŨ (mặt trên y 2.315, z 4.87..5.97). Mặt trên nay hạ
    // xuống 2.05 và chỉ phủ khoang chân (x ≥ 0.30) nên bản cũ LƠ LỬNG giữa
    // trời. Canh lại theo mặt táp-lô ĐỨNG mới: mặt 5.850..5.900, cạnh trên 2.256.
    // 1) Brow/but tap-lo trên cluster tốc độ (LHD bên trái +0.50)
    const clusterBrow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.09), dashDark);
    clusterBrow.position.set(0.50, 2.236, 5.80);
    clusterBrow.rotation.x = 0.22;   // nghiêng theo mặt táp-lô
    interiorRoot.add(clusterBrow);
    // 2) Brow nhỏ bên trái (gauge phụ)
    const gaugeBrow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.09), dashDark);
    gaugeBrow.position.set(-0.45, 2.20, 5.80);
    gaugeBrow.rotation.x = 0.22;
    interiorRoot.add(gaugeBrow);
    // 3) Tay nắm phụ trên mặt táp-lô bên ghế phụ (x=-0.62) — grab handle THACO
    const grabHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10), chrome);
    grabHandle.rotation.z = Math.PI / 2;
    grabHandle.position.set(-0.62, 2.185, 5.84);
    interiorRoot.add(grabHandle);
    for (const gx of [-0.78, -0.46]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.055, 8), chrome);
      post.position.set(gx, 2.15, 5.835);
      post.rotation.x = 0.3;
      interiorRoot.add(post);
    }
    // 4) Thảm chân vùng lái — phân biệt sàn lái thấp hơn sàn khách — LHD TRÁI
    // Sàn lái (interior.js) mặt trên = 1.21 → thảm đặt sát mặt (1.21..1.222);
    // bản cũ y 1.268 lơ lửng 5cm trên sàn.
    const footMat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.012, 0.5), panelMat);
    footMat.position.set(0.65, 1.216, 5.72);
    interiorRoot.add(footMat);
    // 5) Giá treo bàn đạp: 3 pedal (interior.js, y 1.45..1.55) trước đây treo
    // lơ lửng dưới knee console (đáy 1.695) — thêm 1 tấm nối pedal lên console.
    const pedalBracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.04), panelMat);
    pedalBracket.position.set(0.47, 1.62, 5.72);
    interiorRoot.add(pedalBracket);
    // ===== GHE TAI XE + PHU XE: boc CAM/DEN khau thoi theo anh THACO =====
    // Man trung tam + cluster: scale RUNTIME (man goc 0.5x0.25 & cluster
    // 0.35x0.2 la quá nho tu mat nguoi ngi z4.95 y1.22 nhìn; theo ảnh màn
    // trung tâm = lớn màn dấu giữa dash. Gi nguyên vi tri, không doi file cấm.
    const bigScreen = findMesh((gp, o) =>
      Math.abs(gp.width - 0.5) < 0.03 && Math.abs(gp.height - 0.25) < 0.03 &&
      Math.abs(gp.depth - 0.05) < 0.03 && Math.abs(o.position.x) < 0.12 &&
      o.position.z > 5.3 && o.position.y > 1.9);
    // QUAN TRỌNG: mesh của interior qua helper box() bị đóng băng matrix
    // (matrixAutoUpdate=false + matrix cache sẵn) — scale.set() thật mà KHÔNG
    // gọi updateMatrix() thì matrix không bao giờ được tính lại = scale chết.
    // Man trung tam + cluster: scale RUNTIME. Tran scale bi gioi han boi dai
    // chrome y 2.245 (man 1.2 -> dinh 2.23) va canh cluster moi (x 0.316):
    // ban 1.4/1.25 khien man (nua rong 0.35) long vao cluster 47mm.
    if (bigScreen) { bigScreen.scale.set(1.2, 1.2, 1); bigScreen.updateMatrix(); }
    const bigCluster = findMesh((gp, o) =>
      Math.abs(gp.width - 0.35) < 0.03 && Math.abs(gp.height - 0.2) < 0.03 &&
      o.position.x > 0.25 && o.position.x < 0.6 && o.position.z > 5.3);
    if (bigCluster) { bigCluster.scale.set(1.05, 1.05, 1); bigCluster.updateMatrix(); }
    const seatMeshes = findAllMeshes((gp, o) =>
      (Math.abs(gp.width - 0.5) < 0.03 || Math.abs(gp.width - 0.45) < 0.03 ||
       Math.abs(gp.width - 0.3) < 0.03 || Math.abs(gp.width - 0.25) < 0.03) &&
      o.position.z < 4.96 && o.position.z > 4.20 &&
      o.position.y > 1.3 && o.position.y < 2.3 &&
      (Math.abs(o.position.x + 0.35) < 0.05 || Math.abs(o.position.x - 0.65) < 0.05));
    const seatCam = new THREE.MeshStandardMaterial({ color: 0xd97b1f, roughness: 0.9, metalness: 0.05 });
    const seatBlack = new THREE.MeshStandardMaterial({ color: 0x17171e, roughness: 0.85, metalness: 0.05 });
    seatMeshes.forEach((m) => {
      const headrestLike = m.geometry.parameters.width <= 0.32;
      m.material = headrestLike ? seatBlack : seatCam;
    });
  }

  function setEmergencyBrake(on) { emergencyMaterial.emissiveIntensity = on ? 1.2 : 0; emergencyMaterial.opacity = on ? 1 : 0; }
  function dispose() {}

  function bindPaxTvs(interior) {
    const paxTv = interior?.paxTv;
    if (!paxTv || !cabinTvTexture) return;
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
    getCabinTvState: () => ({ mode: tvMode, until: tvUntil, lastBsodEnd, now: performance.now() }),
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
      if (!interior?.isObject3D) return;
      const legacySteer = interior.getObjectByName("legacySteeringWheel");
      if (legacySteer) legacySteer.traverse((o) => { o.visible = false; });
      createDriverCockpit(interior);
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

export function createNpcBus({ skinPath = null, ledColor = 0x2fb6ff } = {}) {
  const finalSkinPath = skinPath || pickNpcSkinPath();

  const texture = loadTextureCached(finalSkinPath);
  const headOff = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 0.5, metalness: 0.1 });
  const emergencyMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const ledExtTexture = createLedStripTexture(ledColor);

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
    // userData PHẢI luôn sẵn: npc.js (BusStationManager/traffic) đăng ký
    // collision colId vào đây — trước đây còn thiếu -> loop error
    // "Cannot read properties of undefined (reading 'colId')" tại trạm bến lớn.
    userData: {}
  };
}
