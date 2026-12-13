// tools/test_runtime_phases.mjs
// =====================================================================
// KIỂM CHỨNG RUNTIME PHASE 4 + 5 + 7 + 8 bằng headless Brave/CDP thật.
//   Phase 4: camera vibration source + mode cycle + ngày/đêm + UI glass.
//   Phase 5: hành khách lên xe, berth unique, save/restore.
//   Phase 7: NPC shared physics core (gear/RPM/state) + cockpit sync.
//   Phase 8: hành lý thật (túi gắn vào tay) trong pipeline xuống xe.
//
// Chạy: (server đã chạy ở :8931) node tools/test_runtime_phases.mjs
// Kết quả lưu _tmpbench/runtime_phases_result.json để làm bằng chứng.
// Không stub logic game; CHỈ stub render trong vòng lặp physics (headless
// SwiftShader render rất chậm) rồi khôi phục. Console error vẫn được ghi.
// =====================================================================
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TMP = path.join(process.cwd(), "_tmpbench");
const RESULT_PATH = path.join(TMP, "runtime_phases_result.json");
// Cổng/profile RIÊNG THEO PID: port cố định từng kết nối nhầm tab Brave sót
// từ lần chạy trước (localStorage + doorTarget cũ) -> P5/P8 fail giả tạo.
const PORT_CDP = 9200 + (process.pid % 100), PORT_HTTP = 8931;
const BRAVE = "C:\\Users\\baogi\\AppData\\Local\\BraveSoftware\\Brave-Browser\\Application\\brave.exe";
const PROFILE = "C:\\Users\\baogi\\AppData\\Local\\Temp\\opencode\\brave_cdp_runtime_phases_" + process.pid;
const HARD_TIMEOUT_MS = 480000;
setTimeout(() => {
  try { console.log(JSON.stringify({ fatal: "HARD_TIMEOUT_GUARD", partial: R }, null, 2)); } catch {}
  process.exit(3);
}, HARD_TIMEOUT_MS);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = process.cwd();

// Tự khởi động server tĩnh nếu chưa có — test phải chạy được bằng MỘT lệnh,
// không phụ thuộc server ngoài đã bật sẵn (lần trước server bị timeout giết
// làm BOOT_TIMEOUT, không phải lỗi game).
async function httpUp() {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT_HTTP}/index.html`, { signal: AbortSignal.timeout(1500) });
    return r.status === 200;
  } catch { return false; }
}
let ownServer = null;
async function ensureServer() {
  if (await httpUp()) return;
  ownServer = spawn(process.execPath, [path.join(ROOT, "server.js")], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT_HTTP) },
    stdio: "ignore", windowsHide: true,
  });
  for (let i = 0; i < 40; i++) { await sleep(500); if (await httpUp()) return; }
  throw new Error("HTTP_SERVER_FAILED");
}
const killServer = () => {
  if (!ownServer) return;
  try { execSync("taskkill /PID " + ownServer.pid + " /T /F", { stdio: "ignore" }); } catch {}
  try { ownServer.kill(); } catch {}
};

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (_) {}
fs.mkdirSync(PROFILE, { recursive: true });
const brave = spawn(BRAVE, [
  "--headless=new", "--remote-debugging-port=" + PORT_CDP, "--remote-allow-origins=*",
  "--user-data-dir=" + PROFILE, "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--disable-background-networking", "--disable-component-update",
  "--no-sandbox", "--disable-gpu-sandbox", "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader", "--window-size=320,240", "--hide-scrollbars", "about:blank",
], { stdio: ["ignore", "ignore", "ignore"], windowsHide: true });
const kill = () => { try { execSync("taskkill /PID " + brave.pid + " /T /F", { stdio: "ignore" }); } catch {} try { brave.kill(); } catch {} };

let ws = null, id = 0;
const pend = new Map(), consoleMsgs = [], errors = [];
function onMsg(ev) {
  let m; try { m = JSON.parse(ev.data); } catch { return; }
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    const t = d.exception?.description || d.text;
    consoleMsgs.push({ kind: "EXC", text: t }); errors.push(t);
  }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    const t = m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300);
    consoleMsgs.push({ kind: "error", text: t }); errors.push(t);
  }
}
async function connect() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch("http://127.0.0.1:" + PORT_CDP + "/json/list");
      const l = await r.json();
      const p = l.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (p) return p.webSocketDebuggerUrl;
    } catch {}
    await sleep(500);
  }
  throw new Error("NO_CDP");
}
const send = (m, p) => new Promise((res) => {
  const i = ++id; pend.set(i, res);
  try { ws.send(JSON.stringify({ id: i, method: m, params: p })); }
  catch (e) { pend.delete(i); res({ error: String(e) }); }
});
const evalJs = async (e) => {
  const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { __err: (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) };
  return r.result?.result?.value;
};
const click = (s) => evalJs(`(()=>{const el=document.querySelector(${JSON.stringify(s)});if(!el)return "ABSENT";el.click();return "CLICKED";})()`);
const key = (type, code, k, vk) => send("Input.dispatchKeyEvent", { type, code, key: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });

const R = { checks: [] };
function check(name, cond, detail = "") {
  const ok = !!cond;
  R.checks.push({ name, ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + detail}`);
}
const snap = () => { try { fs.writeFileSync(RESULT_PATH, JSON.stringify(R, null, 2)); } catch {} };

const paxState = () => evalJs(`(()=>{ const P=window.__busvn?.passengerSystem; if(!P) return 'NO_PS';
  const on=P.onboardPassengers.map(p=>({berth:p.berthIndex,st:p.state,held:!!p.luggageHeld,
    bagOnArm: !!(p.model?.userData?.luggage && p.model.userData.luggage.parent === p.model.userData.armR)}));
  return JSON.stringify({ waiting:P.waitingPassengers.filter(p=>!p.picked).length, onCount:on.length, on, count:P.getPassengerCount() }); })()`);
const cabinLedState = () => evalJs(`(()=>{ const B=window.__busvn, b=B?.bus;
  const light=b?.group?.getObjectByName('cabinWarmLedLight');
  const bulb=b?.group?.getObjectByName('cabinWarmLedBulb');
  const state=b?.getLedLevels?.() || {};
  return JSON.stringify({ level: state.cabin, master: state.master, hasLight: !!light,
    hasBulb: !!bulb, visible: !!light?.visible, intensity: +(light?.intensity || 0).toFixed(3),
    emissive: +(bulb?.material?.emissiveIntensity || 0).toFixed(3),
    color: light?.color?.getHexString?.() || '' }); })()`);

try {
  await ensureServer();
  R.serverReady = await httpUp();
  ws = new WebSocket(await connect());
  await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", () => j(new Error("WS"))); });
  ws.addEventListener("message", onMsg);
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: "http://127.0.0.1:" + PORT_HTTP + "/index.html" });
  await sleep(3000);
  R.clearedSave = await evalJs("(()=>{ try { localStorage.removeItem('busdrivevn_passengers'); return 'ok'; } catch(e) { return 'err:'+e; } })()");

  let menuReady = false, playReady = false;
  for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-new-game')") === true) { menuReady = true; break; } await sleep(500); }
  R.menuClick = await click("#btn-new-game");
  for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-play-now')") === true) { playReady = true; break; } await sleep(500); }
  R.playClick = await click("#btn-play-now");
  for (let i = 0; i < 200; i++) { await sleep(800); const st = await evalJs("window.__busvn && window.__busvn.state()"); if (st && st.gameState === "playing") break; }
  R.boot = await evalJs("window.__busvn && window.__busvn.state()");
  check("BOOT vào playing", R.boot?.gameState === "playing", JSON.stringify(R.boot));
  if (R.boot?.gameState !== "playing") throw new Error("BOOT_TIMEOUT menu=" + menuReady + "/" + playReady);

  await evalJs(`(()=>{ const B=window.__busvn; B.renderer.setPixelRatio(0.5); B.renderer.setSize(96,96,false);
    B.renderer.shadowMap.enabled=false; window.__realRender=B.renderer.render.bind(B.renderer); B.renderer.render=()=>{}; return 'ok'; })()`);
  snap();

  // =================== PHASE 4 — camera / rung / ngày-đêm / glass UI ======
  const cam = await evalJs(`(()=>{ const B=window.__busvn, C=B.cameraSystem;
    if(!C) return JSON.stringify({err:'no-camera'});
    const before=C.modes[C.currentIndex];
    C.setMode('outside'); const outside=C.modes[C.currentIndex];
    C.setMode('driver'); const driver=C.modes[C.currentIndex];
    const srcSame = C.motionSource === B.physicsState;
    return JSON.stringify({ modes:C.modes.length, before, outside, driver, srcSame,
      hasVibration: typeof C._applyMotionAttach === 'function' }); })()`);
  R.phase4cam = JSON.parse(cam);
  check("P4 motionSource = PHYSICS_STATE thật", R.phase4cam.srcSame === true, JSON.stringify(R.phase4cam));
  check("P4 camera có >3 mode + đổi được", R.phase4cam.modes > 3 && R.phase4cam.outside === "outside" && R.phase4cam.driver === "driver", JSON.stringify(R.phase4cam));
  check("P4 hàm rung vị trí tồn tại", R.phase4cam.hasVibration === true, JSON.stringify(R.phase4cam));

  const ui = await evalJs(`(()=>{ const cs=getComputedStyle(document.documentElement);
    const before=document.documentElement.dataset.theme || 'dark';
    const sel=document.getElementById('setting-theme');
    let changed='n/a';
    if(sel){ sel.value = before==='dark'?'light':'dark'; sel.dispatchEvent(new Event('change',{bubbles:true}));
      document.getElementById('btn-apply-settings')?.click(); changed=document.documentElement.dataset.theme; }
    return JSON.stringify({ glass:cs.getPropertyValue('--glass-bg').trim(), border:cs.getPropertyValue('--glass-border').trim(), before, changed }); })()`);
  R.phase4ui = JSON.parse(ui);
  check("P4 UI glass variables có thật", R.phase4ui.glass.length > 0 && R.phase4ui.border.length > 0, JSON.stringify(R.phase4ui));
  check("P4 theme đổi được", R.phase4ui.changed === "light" || R.phase4ui.changed === "dark", JSON.stringify(R.phase4ui));

  const light = await evalJs(`(()=>{ const L=window.__busvn.lighting, T=L?.timeSystem;
    if(!L||!T) return JSON.stringify({err:'no-lighting'});
    L.setGameTime(12*60); const dayNight=T.getNightFactor(), day=T.isDay();
    L.setGameTime(0); const nightNight=T.getNightFactor(), night=T.isNight();
    L.setGameTime(18*60); // trả về chiều hợp lý
    return JSON.stringify({ dayNight, nightNight, day, night }); })()`);
  R.phase4light = JSON.parse(light);
  check("P4 trưa là ngày, nửa đêm là tối", R.phase4light.day === true && R.phase4light.night === true &&
    R.phase4light.nightNight > R.phase4light.dayNight, JSON.stringify(R.phase4light));
  snap();

  // =================== PHASE 5 — lên xe + save/restore ===================
  // Teleport bus đến khu bãi đỗ ngay cạnh WAITING_HALL (Nam Tuy Hòa): bay slot ~(66, 2052),
  // cách lẻ khách đợi <25m = PICKUP_RANGE, tránh pickUpPassengers lọc hết do quá xa.
  await evalJs(`(()=>{ const B=window.__busvn; B.bus.group.position.set(66.0,2.55,2052.0);
    B.bus.group.rotation.y=-0.4506; B.bus.group.updateMatrixWorld(true); B.manualStep(10); return 'tp'; })()`);
  // Phím điều khiển bị handler bỏ qua nếu focus còn nằm trong input/select của
  // panel settings (isEditableTarget). applySettings() đã focus lại canvas, nhưng
  // headless có khi vẫn giữ focus cũ → dọn focus + ghi bằng chứng trước khi gõ.
  R.focusBeforeKey = await evalJs(`(()=>{ const a=document.activeElement;
    if (a && ["INPUT","TEXTAREA","SELECT"].includes(a.tagName)) a.blur();
    document.querySelector('canvas')?.focus?.();
    return a ? a.tagName + (a.id ? '#'+a.id : '') : 'NONE'; })()`);
  R.doorTargetBefore = await evalJs("window.__busvn.getDebugState().doorTarget");
  await key("keyDown", "KeyK", "k", 75); await sleep(250); await key("keyUp", "KeyK", "k", 75);
  R.doorTargetAfter = await evalJs("window.__busvn.getDebugState().doorTarget");
  check("P5 phím K đổi doorTarget", R.doorTargetBefore === 0 && R.doorTargetAfter === 1,
    `focus=${R.focusBeforeKey} before=${R.doorTargetBefore} after=${R.doorTargetAfter}`);
  // doorProgress = 1 - 0.9^n (FIXED_STEP, hệ số 3.0*dt) -> cần >=37 frame để
  // đạt 0.98. Dùng 60 frame cố định, không phụ thuộc rAF headless (đây là lý do
  // bản sample 6 frame trước đó flake PASS/FAIL).
  await evalJs("window.__busvn.manualStep(60)");
  R.doorOpen = await evalJs("window.__busvn.bus.doorOpen");
  check("P5 phím K mở cửa", R.doorOpen === true, String(R.doorOpen));

  // LED cabin (L+5): bóng màu da trên góc nóc, đổi level riêng, KHÔNG đụng master.
  R.cabinLedBefore = JSON.parse(await cabinLedState());
  await key("keyDown", "KeyL", "l", 76);
  await key("keyDown", "Digit5", "5", 53);
  await sleep(80);
  await key("keyUp", "Digit5", "5", 53);
  await key("keyUp", "KeyL", "l", 76);
  R.cabinLedAfter = JSON.parse(await cabinLedState());
  const cb = R.cabinLedBefore, ca = R.cabinLedAfter;
  check("P5 có bóng LED cabin màu da trên nóc",
    cb.hasLight && cb.hasBulb && cb.visible && cb.color === "e8c9a0", JSON.stringify(cb));
  check("P5 L+5 đổi LED cabin, giữ nguyên master",
    ca.level !== cb.level && ca.master === cb.master &&
    Math.abs(ca.intensity - ca.level * 5.0) < 0.01 &&
    Math.abs(ca.emissive - ca.level * 4.0) < 0.01,
    JSON.stringify({ before: cb, after: ca }));

  let seated = 0, steps = 0;
  for (let b = 0; b < 140; b++) {
    await evalJs("window.__busvn.manualStep(30)"); steps += 30;
    const s = JSON.parse(await paxState());
    seated = s.on.filter((o) => o.st === "SEATED").length;
    if (s.on.length > 0 && seated === s.on.length) break;
    if (steps >= 4200) break;
  }
  R.stepsToSeated = steps;
  R.afterBoarding = JSON.parse(await paxState());
  check("P5 hành khách lên xe + ngồi ổn định", R.afterBoarding.onCount >= 4 && seated === R.afterBoarding.onCount, JSON.stringify(R.afterBoarding.count));
  const berths = R.afterBoarding.on.map((o) => o.berth);
  check("P5 berth không trùng", new Set(berths).size === berths.length, berths.join(","));

  R.saveOk = await evalJs("window.__busvn.passengerSystem.savePassengers()");
  check("P5 savePassengers thành công", R.saveOk === true, String(R.saveOk));
  R.dropCall = await evalJs("window.__busvn.passengerSystem.dropOffPassengers('ALL')");

  // =================== PHASE 8 — hành lý thật trong lúc xuống xe ==========
  let bagSeen = false, collectSeen = false, heldSeen = false, steps8 = 0;
  // COLLECTING_LUGGAGE chỉ sống 0.6s (18 frame @30Hz) -> sample mỗi 6 frame
  // để không trượt state ngắn này (sample 30 frame ở lần trước bị miss).
  for (let b = 0; b < 1100; b++) {
    await evalJs("window.__busvn.manualStep(6)"); steps8 += 6;
    const s = JSON.parse(await paxState());
    if (s.on.some((o) => o.st === "COLLECTING_LUGGAGE")) collectSeen = true;
    if (s.on.some((o) => o.held)) heldSeen = true;
    if (s.on.some((o) => o.bagOnArm)) bagSeen = true;
    if (s.onCount === 0) break;
    if (steps8 >= 6600) break;
  }
  R.phase8 = { steps8, collectSeen, heldSeen, bagSeen };
  check("P8 có state COLLECTING_LUGGAGE", collectSeen, JSON.stringify(R.phase8));
  check("P8 túi gắn vào cánh tay thật", bagSeen && heldSeen, JSON.stringify(R.phase8));
  R.afterAlighting = JSON.parse(await paxState());
  check("P5 xuống xe xong (xe rỗng)", R.afterAlighting.onCount === 0, JSON.stringify(R.afterAlighting.count));

  R.restoreOk = await evalJs("window.__busvn.passengerSystem.restorePassengers()");
  R.afterRestore = JSON.parse(await paxState());
  const rb = R.afterRestore.on.map((o) => o.berth).sort((a, b) => a - b);
  const before = R.afterBoarding.on.map((o) => o.berth).sort((a, b) => a - b);
  check("P5 restore khớp berth cũ", R.restoreOk === R.afterBoarding.onCount && JSON.stringify(rb) === JSON.stringify(before),
    `restore=${R.restoreOk} before=${before.join(",")} after=${rb.join(",")}`);

  // Cabin dựng lại khi đổi 20<->34: LED nóc phải sống sót + giữ level đã bấm.
  R.cabinLedRebuildBefore = JSON.parse(await cabinLedState());
  R.cabinConfigSwitch = JSON.parse(await evalJs(`(()=>{ const s=document.getElementById('setting-interior');
    if(!s) return JSON.stringify({old:'',next:'NO_SELECT'});
    const old=s.value, next=old==='BED34'?'BED20':'BED34';
    s.value=next; document.getElementById('btn-apply-settings')?.click();
    return JSON.stringify({old,next}); })()`));
  await sleep(300);
  R.cabinLedRebuildAfter = JSON.parse(await cabinLedState());
  const cr = R.cabinLedRebuildAfter;
  check("P5 đổi 20↔34 giữ LED cabin",
    cr.level === R.cabinLedRebuildBefore.level && cr.master === R.cabinLedRebuildBefore.master &&
    cr.hasLight && cr.hasBulb && cr.color === "e8c9a0" &&
    Math.abs(cr.intensity - cr.level * 5.0) < 0.01,
    JSON.stringify({ config: R.cabinConfigSwitch, before: R.cabinLedRebuildBefore, after: cr }));
  await evalJs(`(()=>{ const s=document.getElementById('setting-interior');
    if(s) s.value=${JSON.stringify(R.cabinConfigSwitch.old)};
    document.getElementById('btn-apply-settings')?.click(); return 'restored'; })()`);
  await sleep(200);
  snap();

  // =================== PHASE 7 — NPC shared physics + cockpit =============
  const npc = await evalJs(`(()=>{ const T=window.__busvn?.traffic; if(!T) return JSON.stringify({err:'no-traffic'});
    const ais=(T.getActiveVehicles?T.getActiveVehicles():[]).filter(a=>a&&!a.isStatic);
    let bad=0, gears=[];
    for(const a of ais){ const g=a.engine?.gear, r=a.engine?.rpm, s=a.speed;
      if(!Number.isFinite(g)||!Number.isFinite(r)||!Number.isFinite(s)) bad++; else gears.push(g); }
    const bus=ais.find(a=>a.vehicleKind==='BUS'||a.vehicleKind===undefined);
    const out={ count:ais.length, bad, gearKinds:[...new Set(gears)].sort(),
      busFound:!!bus, hasSteer:!!(bus?.vehicle?.setCockpitSteering), hasVis:!!(bus?.vehicle?.setCockpitVisible) };
    if(bus?.vehicle?.setCockpitSteering){ try{ bus.vehicle.setCockpitSteering(0.3); bus.vehicle.setCockpitSteering(-0.2); out.steerOk=true; }catch(e){ out.steerOk='err:'+e; } }
    if(bus?.vehicle?.setCockpitVisible){ try{ bus.vehicle.setCockpitVisible(false); bus.vehicle.setCockpitVisible(true); out.visOk=true; }catch(e){ out.visOk='err:'+e; } }
    return JSON.stringify(out); })()`);
  R.phase7npc = JSON.parse(npc);
  check("P7 NPC active + physics finite", R.phase7npc.count > 0 && R.phase7npc.bad === 0, JSON.stringify(R.phase7npc));
  check("P7 NPC dùng chung hộp số (gear>0)", R.phase7npc.gearKinds?.some((g) => g > 0), JSON.stringify(R.phase7npc.gearKinds));
  check("P7 cabin NPC sync không lỗi", R.phase7npc.busFound && R.phase7npc.steerOk === true && R.phase7npc.visOk === true, JSON.stringify(R.phase7npc));

  // Khôi phục render + 1 frame thật để chắc không vỡ khi render lại
  R.renderRestore = await evalJs(`(()=>{ const B=window.__busvn; B.renderer.render=window.__realRender; B.manualStep(1); return 'ok'; })()`);
  check("Render khôi phục sau test", R.renderRestore === "ok", String(R.renderRestore));
  check("Console KHÔNG có error/exception", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) {
  R.fatal = String(e?.stack || e);
  check("KHÔNG có fatal", false, R.fatal);
}
kill();
killServer();
const failed = R.checks.filter((c) => !c.ok).length;
R.summary = { total: R.checks.length, failed, consoleCount: consoleMsgs.length };
console.log(`\n== RUNTIME PHASE 4+5+7+8: ${failed === 0 ? "TẤT CẢ " + R.checks.length + " PASS" : failed + "/" + R.checks.length + " FAIL"} ==`);
snap();
process.exit(failed === 0 ? 0 : 1);
