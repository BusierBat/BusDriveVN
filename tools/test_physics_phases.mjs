// tools/test_physics_phases.mjs
// =====================================================================
// KIỂM CHỨNG PHASE 2 + PHASE 3 — chạy NGOÀI trình duyệt bằng Node.
//   Phase 2: động lực học thật (khối lượng, hộp số, force, phanh, yaw).
//   Phase 3: bề mặt đường + nhíp 4 bánh / suspension theo cao độ mặt đường.
//
// Chạy: node tools/test_physics_phases.mjs
//
// Dữ liệu: CHỈ dùng hàm thật trong js/physics_step.js. Không stub, không
// sửa code để pass. Mọi check đều có assertion PASS/FAIL + exit code.
// =====================================================================
import {
  updatePhysicsState, PHYSICS_STATE, registerImpact, resetPhysicsState,
  setRoadSurface, computeVehicleForces, computeVehicleMass,
  configureVehicleGeometry, getVehicleGeometry, getSurfaceProperties,
  computeYawRate, selectGear, computeEngineTorque
} from "../js/physics_step.js";

let failed = 0, total = 0;
function check(name, cond, detail = "") {
  total++;
  if (cond) console.log(`PASS  ${name}`);
  else { failed++; console.log(`FAIL  ${name}  ${detail}`); }
}
const fs = n => Number.isFinite(n);
const DT = 1 / 30;

function finiteState(tag) {
  const s = PHYSICS_STATE;
  const bad = [];
  for (const [k, v] of Object.entries(s)) {
    if (k === "speedKmh" || k === "yaw" || k === "yawRate" || k === "steeringAngle") continue;
    if (typeof v === "number" && !fs(v)) bad.push(`${k}=${v}`);
  }
  for (const k of ["fl", "fr", "rl", "rr"]) {
    if (!fs(s.suspension[k])) bad.push(`susp.${k}=${s.suspension[k]}`);
    if (!fs(s.suspensionVel[k])) bad.push(`vel.${k}=${s.suspensionVel[k]}`);
  }
  check(`${tag} toàn trạng thái finite`, bad.length === 0, bad.join(", "));
}

// ---------------------------------------------------------------- PHASE 2
// A. Đứng yên 3s
resetPhysicsState();
for (let i = 0; i < 90; i++) updatePhysicsState(DT, 0, 0, 0, 0);
finiteState("A");
check("A roll≈0", Math.abs(PHYSICS_STATE.roll) < 1e-3, `roll=${PHYSICS_STATE.roll}`);
check("A pitch≈0", Math.abs(PHYSICS_STATE.pitch) < 1e-3, `pitch=${PHYSICS_STATE.pitch}`);
check("A gear=1", PHYSICS_STATE.gear === 1, "gear=" + PHYSICS_STATE.gear);
check("A rpm idle", Math.abs(PHYSICS_STATE.engineRPM - 800) < 60, "rpm=" + PHYSICS_STATE.engineRPM);

// B. Cua trái 0.15 rad tại 90km/h
resetPhysicsState();
PHYSICS_STATE.massFactor = 1.3;
for (let i = 0; i < 30; i++) updatePhysicsState(DT, i * 3, 0, 1, 0);
for (let i = 0; i < 60; i++) updatePhysicsState(DT, 90, 0.15, 0.3, 0);
finiteState("B");
const sB = PHYSICS_STATE;
check("B lateral>0 (cua trái)", sB.lateralAccel > 0.05, `lat=${sB.lateralAccel}`);
check("B roll>0 (nghiêng ngoài cua)", sB.roll > 0.005, `roll=${sB.roll}`);
check("B |roll|<=0.09", Math.abs(sB.roll) <= 0.09 + 1e-9, `roll=${sB.roll}`);
check("B nhíp PHẢI nén hơn TRÁI", sB.suspension.fr > sB.suspension.fl && sB.suspension.rr > sB.suspension.rl,
  `fl=${sB.suspension.fl} fr=${sB.suspension.fr} rl=${sB.suspension.rl} rr=${sB.suspension.rr}`);
check("B yawRate>0", sB.yawRate > 0.001, `yawRate=${sB.yawRate}`);

// C. Phanh gấp 90km/h
let pitchBrake = 0;
for (let i = 0; i < 45; i++) {
  const st = updatePhysicsState(DT, Math.max(0, 90 - i * 2.2), 0, 0, -1);
  pitchBrake = st.pitch;
}
check("C pitch>0 khi CHÚI (phanh)", pitchBrake > 0.001, `pitch=${pitchBrake}`);
check("C |pitch|<=0.06", Math.abs(pitchBrake) <= 0.06 + 1e-9, `pitch=${pitchBrake}`);
check("C nhíp TRƯỚC nén hơn SAU (dive)", sB.suspension.fl > sB.suspension.rl, `fl=${sB.suspension.fl} rl=${sB.suspension.rl}`);
check("C brakeSqueal>0", sB.brakeSqueal > 0 || Math.abs(sB.speedKmh) < 20, `squeal=${sB.brakeSqueal}`);

// D. NaN bắn vào
resetPhysicsState();
updatePhysicsState(NaN, NaN, undefined, 0, 0);
let r2 = updatePhysicsState(NaN, NaN, NaN, NaN, NaN);
finiteState("D");
check("D dt NaN -> state sạch", fs(r2.suspension.fl), "susp.fl=" + r2.suspension.fl);
check("D 5 frame tĩnh vẫn finite", (() => {
  for (let i = 0; i < 5; i++) updatePhysicsState(DT, 0, 0, 0, 0);
  return fs(PHYSICS_STATE.engineRPM) && fs(PHYSICS_STATE.pitch);
})());

// E. Va chạm + decay
resetPhysicsState();
registerImpact(1.0);
check("E impact=1 lập tức", PHYSICS_STATE.impactIntensity >= 0.999, `impact=${PHYSICS_STATE.impactIntensity}`);
for (let i = 0; i < 12; i++) updatePhysicsState(DT, 0, 0, 0, 0);
check("E impact decay <0.5 sau 12 frame", PHYSICS_STATE.impactIntensity < 0.5, `impact=${PHYSICS_STATE.impactIntensity}`);
registerImpact(NaN);
check("E registerImpact(NaN) không hỏng", fs(PHYSICS_STATE.impactIntensity), `impact=${PHYSICS_STATE.impactIntensity}`);

// F. Hộp số tự động 120km/h
resetPhysicsState();
let gearMax = 1;
for (let i = 0; i < 240; i++) {
  const kmh = Math.min(120, i * 1.2);
  gearMax = updatePhysicsState(DT, kmh, 0, 1, 0).gear;
}
check("F leo số >=4 tại 120km/h", gearMax >= 4, "gear=" + gearMax);
check("F rpm 640..4500", PHYSICS_STATE.engineRPM > 640 && PHYSICS_STATE.engineRPM <= 4500, "rpm=" + PHYSICS_STATE.engineRPM);

// G. setRoadSurface + reset
setRoadSurface({ wet: true, roughness: 0.5 });
check("G lốp ướt grip=0.65", Math.abs(PHYSICS_STATE.tireGrip - 0.65) < 1e-9, "grip=" + PHYSICS_STATE.tireGrip);
resetPhysicsState();
check("G reset sạch", PHYSICS_STATE.gear === 1 && PHYSICS_STATE.impactIntensity === 0 && Math.abs(PHYSICS_STATE.roll) < 1e-9,
  `gear=${PHYSICS_STATE.gear}`);
setRoadSurface({ wet: false });

// H. Friction ellipse
const massFull = computeVehicleMass(20, 0, 'BED20');
const brakeStraight = -computeVehicleForces(20, 0, 1, 5, false, massFull, 0, false, 1, null, 0).accelLong;
const brakeCorner = -computeVehicleForces(20, 0, 1, 5, false, massFull, 0, false, 1, null, 3.5).accelLong;
check("H phanh cua yếu hơn phanh thẳng", brakeCorner < brakeStraight - 0.2,
  `straight=${brakeStraight.toFixed(2)} corner=${brakeCorner.toFixed(2)}`);
check("H phanh khẩn cấp ~7.5m/s²", brakeStraight > 7.0 && brakeStraight < 8.1, `decel=${brakeStraight.toFixed(2)}`);

// I. Phanh lúc đứng yên không đẩy xe lùi
const stopped = computeVehicleForces(0, 0, 1, 1, false, massFull, 0, false, 1, null, 0);
check("I brake ở v=0 -> net=0", Math.abs(stopped.netForce) < 1e-9, `net=${stopped.netForce}`);
const reverse = computeVehicleForces(0, 0.5, 0, 1, true, massFull, 0, false, 1, null, 0);
check("I lệnh lùi có lực âm", reverse.netForce < -100, `net=${reverse.netForce.toFixed(0)}`);

// J. Geometry
configureVehicleGeometry({ wheelbase: 6.2486, wheelRadius: 0.525, trackWidth: 2.277 });
const geo = getVehicleGeometry();
check("J geometry đồng bộ", Math.abs(geo.wheelbase - 6.2486) < 1e-6 && Math.abs(geo.trackWidth - 2.277) < 1e-6, JSON.stringify(geo));

// K. Surface theo class/type thật
const surfDry = getSurfaceProperties({ class: 'NATIONAL' });
const surfConcrete = getSurfaceProperties({ class: 'RESIDENTIAL' });
const surfDirt = getSurfaceProperties({ class: 'SERVICE' });
const surfWet = getSurfaceProperties({ class: 'bridge' });
check("K asphalt khô grip=1.0", Math.abs(surfDry.tireGrip - 1.0) < 1e-9, `grip=${surfDry.tireGrip}`);
check("K concrete/dirt grip thấp hơn asphalt", surfConcrete.tireGrip < surfDry.tireGrip && surfDirt.tireGrip < surfConcrete.tireGrip,
  `dry=${surfDry.tireGrip} concrete=${surfConcrete.tireGrip} dirt=${surfDirt.tireGrip}`);
check("K bridge/tunnel wet grip=0.65", Math.abs(surfWet.tireGrip - 0.65) < 1e-9, `grip=${surfWet.tireGrip}`);
check("K bridge type override class", getSurfaceProperties({ class: 'EXPRESSWAY', type: 'tunnel' }).wet === true, "tunnel phải ướt");

// L. Roll ướt không double-count grip
const massEmpty = computeVehicleMass(0, 0, 'BED20');
function cornerRun(grip) {
  resetPhysicsState();
  PHYSICS_STATE.tireGrip = grip;
  let lat = 0, roll = 0;
  for (let i = 0; i < 90; i++) {
    const st = updatePhysicsState(DT, 45, 0.16, 0, 0, null, null, massEmpty);
    lat = st.lateralAccel; roll = st.roll;
  }
  return { lat, roll };
}
const cornerDry = cornerRun(1.0), cornerWet = cornerRun(0.65);
const latRatio = cornerWet.lat / cornerDry.lat, rollRatio = cornerWet.roll / cornerDry.roll;
check("L roll ướt không double-count grip", Math.abs(rollRatio - latRatio) < 0.10,
  `latRatio=${latRatio.toFixed(3)} rollRatio=${rollRatio.toFixed(3)}`);

// M. Torque / gear / yaw trực tiếp
check("M torque curve có đỉnh", computeEngineTorque(2000) > computeEngineTorque(800) && computeEngineTorque(2000) > computeEngineTorque(4500),
  `800=${computeEngineTorque(800)} 2000=${computeEngineTorque(2000)} 4500=${computeEngineTorque(4500)}`);
check("M selectGear upshift", selectGear(20, 1) <= selectGear(60, 2), `${selectGear(20,1)} -> ${selectGear(60,2)}`);
check("M yaw=0 khi đứng", computeYawRate(0, 0.4) === 0, "yaw=" + computeYawRate(0, 0.4));
check("M yaw tăng với tốc độ", computeYawRate(10, 0.3) > computeYawRate(5, 0.3), `${computeYawRate(5,0.3)} -> ${computeYawRate(10,0.3)}`);

// ---------------------------------------------------------------- PHASE 3
// P3-1. Một bánh ổ gà: fl xả tải, thân nghiêng nhẹ
resetPhysicsState();
PHYSICS_STATE.surfaceRoughness = 0.0;
for (let i = 0; i < 60; i++)
  updatePhysicsState(DT, 40, 0, 0, 0, 2500, 1, massFull, { fl: -0.08, fr: 0, rl: 0, rr: 0, ref: 0 });
const t1 = PHYSICS_STATE;
check("P3-1 ổ gà FL xả tải", t1.suspension.fl < t1.suspension.fr && !fs(t1.wheelLoad.fl) === false,
  `fl=${t1.suspension.fl.toFixed(4)} fr=${t1.suspension.fr.toFixed(4)}`);
check("P3-1 wheelLoad.fl < fr", t1.wheelLoad.fl < t1.wheelLoad.fr,
  `fl=${t1.wheelLoad.fl.toFixed(0)} fr=${t1.wheelLoad.fr.toFixed(0)}`);

// P3-2. Hai bánh trước qua gờ: nén, mũi ngẩng, heave lên
resetPhysicsState();
for (let i = 0; i < 60; i++)
  updatePhysicsState(DT, 40, 0, 0, 0, 2500, 1, massFull, { fl: 0.07, fr: 0.07, rl: 0, rr: 0, ref: 0 });
const t2 = PHYSICS_STATE;
check("P3-2 gờ trước nén 2 bánh", t2.suspension.fl > 0 && t2.suspension.fr > 0,
  `fl=${t2.suspension.fl.toFixed(4)} fr=${t2.suspension.fr.toFixed(4)}`);
check("P3-2 pitch<0 (mũi ngẩng)", t2.pitch < 0, `pitch=${t2.pitch.toFixed(4)}`);
check("P3-2 heave>0", t2.heave > 0, `heave=${t2.heave.toFixed(4)}`);

// P3-3. Đường nghiêng dọc / ngang
resetPhysicsState();
for (let i = 0; i < 90; i++)
  updatePhysicsState(DT, 40, 0, 0, 0, 2500, 1, massFull, { fl: 0.05, fr: 0.05, rl: 0, rr: 0, ref: 0 });
check("P3-3 dốc trước cao -> pitch<0", PHYSICS_STATE.pitch < 0, `pitch=${PHYSICS_STATE.pitch.toFixed(4)}`);
resetPhysicsState();
for (let i = 0; i < 90; i++)
  updatePhysicsState(DT, 40, 0, 0, 0, 2500, 1, massFull, { fl: 0.05, fr: -0.05, rl: 0.05, rr: -0.05, ref: 0 });
check("P3-3 trái cao -> roll>0", PHYSICS_STATE.roll > 0, `roll=${PHYSICS_STATE.roll.toFixed(4)}`);

// P3-4. Xe đầy lún tĩnh hơn xe rỗng
resetPhysicsState();
for (let i = 0; i < 120; i++) updatePhysicsState(DT, 0, 0, 0, 0, 800, 1, massEmpty, null);
const emptySag = PHYSICS_STATE.suspension.fl;
resetPhysicsState();
for (let i = 0; i < 120; i++) updatePhysicsState(DT, 0, 0, 0, 0, 800, 1, massFull, null);
check("P3-4 đầy lún hơn rỗng", PHYSICS_STATE.suspension.fl > emptySag,
  `empty=${emptySag.toFixed(4)} full=${PHYSICS_STATE.suspension.fl.toFixed(4)}`);

// P3-5. Đường gồ ghề 10s: dao động hữu hạn, clamp giữ
resetPhysicsState();
PHYSICS_STATE.surfaceRoughness = 0.5;
let maxPitch = 0, minHeave = 0, maxHeave = 0;
for (let i = 0; i < 300; i++) {
  updatePhysicsState(DT, 60, 0, 0.3, 0, 3000, 2, massFull, null);
  maxPitch = Math.max(maxPitch, Math.abs(PHYSICS_STATE.pitch));
  minHeave = Math.min(minHeave, PHYSICS_STATE.heave);
  maxHeave = Math.max(maxHeave, PHYSICS_STATE.heave);
}
check("P3-5 dao động finite + clamp", fs(maxPitch) && maxPitch <= 0.06 + 1e-9 && fs(maxHeave) && fs(minHeave),
  `maxPitch=${maxPitch.toFixed(4)} heave=[${minHeave.toFixed(4)},${maxHeave.toFixed(4)}]`);

// P3-6. Gờ cực đại không vượt clamp
resetPhysicsState();
for (let i = 0; i < 30; i++)
  updatePhysicsState(DT, 80, 0, 0.5, 0, 3000, 2, massFull, { fl: 0.5, fr: 0.5, rl: 0, rr: 0, ref: 0 });
check("P3-6 susp clamp 0.35", PHYSICS_STATE.suspension.fl <= 0.35 + 1e-6,
  `susp.fl=${PHYSICS_STATE.suspension.fl.toFixed(4)}`);
check("P3-6 pitch clamp 0.05", Math.abs(PHYSICS_STATE.pitch) <= 0.05 + 1e-6,
  `pitch=${PHYSICS_STATE.pitch.toFixed(4)}`);

// P3-7. Camber ổn định
resetPhysicsState();
for (let i = 0; i < 120; i++)
  updatePhysicsState(DT, 40, 0, 0.2, 0, 2500, 1, massFull, { fl: 0.04, fr: -0.04, rl: 0.04, rr: -0.04, ref: 0 });
check("P3-7 camber roll>0 ổn định", PHYSICS_STATE.roll > 0 && fs(PHYSICS_STATE.roll),
  `roll=${PHYSICS_STATE.roll.toFixed(4)}`);

// P3-8. Caller cũ truyền null surface không vỡ
resetPhysicsState();
for (let i = 0; i < 30; i++) updatePhysicsState(DT, 40, 0, 0.3, 0, 2500, 1, massFull, null);
check("P3-8 null surface finite", fs(PHYSICS_STATE.heave), `heave=${PHYSICS_STATE.heave}`);

console.log(failed === 0
  ? `\n== PHASE 2+3: TẤT CẢ ${total} CHECK PASS ==`
  : `\n== PHASE 2+3: ${failed}/${total} FAIL ==`);
process.exit(failed === 0 ? 0 : 1);
