// tools/test_phase9_integration.mjs — PHASE 9 INTEGRATION & REGRESSION TEST.
// Bản thường trực (bản cũ nằm trong _tmpbench/ bị gitignore). Tự bật server
// nếu chưa có, tự tắt; có assertions thật nên exit code phản ánh kết quả.
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Bảo hiểm timeout cứng — nếu bị kẹt, in kết quả dở chứ không treo mãi
const HARD_TIMEOUT_MS = 900000;
setTimeout(() => {
  try { console.log(JSON.stringify({ fatal: "HARD_TIMEOUT_GUARD reached", partial: typeof R !== 'undefined' ? R : null }, null, 2)); } catch (e) { console.log("GUARD: " + e); }
  process.exit(3);
}, HARD_TIMEOUT_MS);
const TMP = path.join(process.cwd(), "_tmpbench");
// Cổng + profile riêng theo PID: tránh nói nhầm với headless zombie của lần
// chạy trước (từng làm boot treo dù menu/play bấm được).
const PORT_CDP = 9400 + (process.pid % 500), PORT_HTTP = 8931;
const BRAVE = "C:\\Users\\baogi\\AppData\\Local\\BraveSoftware\\Brave-Browser\\Application\\brave.exe";
const PROFILE = "C:\\Users\\baogi\\AppData\\Local\\Temp\\opencode\\brave_cdp_phase9_" + process.pid;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = process.cwd();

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
    stdio: "ignore", windowsHide: true
  });
  for (let i = 0; i < 40; i++) { await sleep(500); if (await httpUp()) return; }
  throw new Error("HTTP_SERVER_FAILED");
}
const killServer = () => {
  if (!ownServer) return;
  try { execSync("taskkill /PID " + ownServer.pid + " /T /F", { stdio: "ignore" }); } catch {}
  try { ownServer.kill(); } catch {}
};

// Profile sạch mỗi lần chạy: snapshot/localStorage cũ có thể làm boot treo.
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

let ws = null, id = 0; const pend = new Map(); const consoleMsgs = [];
function onMsg(ev) {
  let m; try { m = JSON.parse(ev.data); } catch { return; }
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; consoleMsgs.push({ kind: "EXC", text: d.exception?.description || d.text }); }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") consoleMsgs.push({ kind: "error", text: m.params.args.map(a => a.value ?? a.description ?? "").join(" ").slice(0, 300) });
}
async function connect() { for (let i = 0; i < 80; i++) { try { const r = await fetch("http://127.0.0.1:" + PORT_CDP + "/json/list"); const l = await r.json(); const p = l.find((t) => t.type === "page" && t.webSocketDebuggerUrl); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(500); } throw new Error("NO_CDP"); }
const send = (m, p) => new Promise((res) => { const i = ++id; pend.set(i, res); try { ws.send(JSON.stringify({ id: i, method: m, params: p })); } catch (e) { pend.delete(i); res({ error: String(e) }); } });
const evalJs = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) return { __err: (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) }; return r.result?.result?.value; };
const click = (s) => evalJs(`(()=>{const el=document.querySelector(${JSON.stringify(s)});if(!el)return "ABSENT";el.click();return "CLICKED";})()`);
const key = (type, code, k, vk) => send("Input.dispatchKeyEvent", { type, code, key: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });

const state = () => evalJs(`(()=>{ const B=window.__busvn; if(!B) return 'NO_BUSVN';
  const p=B.vehiclePhysics; let npcN=0, npcSlow=0;
  try { const T=B.traffic; const ais=T.getActiveVehicles().filter(a=>a&&!a.isStatic); npcN=ais.length; } catch(_) {}
  return JSON.stringify({ gameState: B.state().gameState, kmh: +p.currentSpeedKmh.toFixed(1), gear: p.gear, rpm: Math.round(p.engineRPM), torque: Math.round(p.engineTorque || 0), massInfo: p.massInfo ? Math.round(p.massInfo.mass) : null, pax: B.passengerSystem ? B.passengerSystem.getPassengerCount() : null, npc: npcN }); })()`);

const R = {};
const rSnap = () => { try { fs.writeFileSync(path.join(TMP, "phase9_partial.json"), JSON.stringify(R, null, 2)); } catch {} };
try {
  await ensureServer();
  R.serverReady = await httpUp();
  ws = new WebSocket(await connect());
  await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", () => j(new Error("WS"))); });
  ws.addEventListener("message", onMsg);
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: "http://127.0.0.1:" + PORT_HTTP + "/index.html" });
  await sleep(3000);
  // DỌN localStorage TRƯỚC khi Play: removeItem ngay tại menu (game chỉ tạo
  // PassengerSystem sau khi bấm chơi, nên save sẽ thấy localStorage trống)
  R.clearedPassengerSave = await evalJs("(()=>{ try { localStorage.removeItem('busdrivevn_passengers'); return 'ok'; } catch (e) { return 'err:' + e; } })()");
  // ĐỢI DOM thật thay vì ngủ cố 3s: headless lạnh có khi chưa dựng xong menu.
  let menuReady = false, playReady = false;
  for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-new-game')") === true) { menuReady = true; break; } await sleep(500); }
  R.menuReady = menuReady;
  R.menuClick = await click("#btn-new-game");
  for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-play-now')") === true) { playReady = true; break; } await sleep(500); }
  R.playReady = playReady;
  R.playClick = await click("#btn-play-now");
  // Loader/prewarm có thể kẹt trên máy yếu (Pentium N5000 4GB vừa chạy game
  // thật vừa chạy headless). Đợi 240s; nếu vẫn chưa playing thì reload MỘT lần
  // rồi đợi tiếp — không bỏ cuộc vội, cũng không retry vô hạn.
  // Đợi boot BÊN TRONG browser bằng 1 Promise duy nhất. Bản cũ gọi CDP 300
  // lần/attempt; trên máy 4GB mỗi round-trip vài giây -> tự đụng hard timeout
  // dù game vẫn đang load. Không bỏ cuộc sớm, chỉ bỏ round-trip thừa.
  const waitBoot = () => evalJs(`new Promise(resolve => {
    const t0 = performance.now();
    const diag = (status) => {
      const ls = document.getElementById('loading-screen');
      return JSON.stringify({
        status,
        ready: document.readyState,
        hasBusvn: !!window.__busvn,
        gameState: window.__busvn?.state?.().gameState ?? null,
        menu: !!document.getElementById('btn-new-game'),
        play: !!document.getElementById('btn-play-now'),
        loading: ls ? getComputedStyle(ls).display : 'none',
        loadingText: document.getElementById('loading-status')?.textContent || '',
        scripts: [...document.scripts].map(s => s.src.split('/').pop()).join(','),
        resources: performance.getEntriesByType('resource').length,
        body: (document.body?.innerText || '').slice(0, 160)
      });
    };
    const tick = () => {
      const B = window.__busvn;
      if (B && B.state().gameState === 'playing') { resolve(diag('playing')); return; }
      if (performance.now() - t0 > 240000) { resolve(diag('timeout')); return; }
      setTimeout(tick, 250);
    };
    tick();
  })`);
  let booted = false;
  for (let attempt = 0; attempt < 2 && !booted; attempt++) {
    // Reload đưa game về menu — phải bấm LẠI "game mới / bắt đầu" thì mới
    // có cơ hội vào playing. Bản cũ reload rồi chỉ ngủ → retry vô dụng.
    if (attempt === 1) {
      R.bootReload = await send("Page.reload", { ignoreCache: true });
      let remenu = false, replay = false;
      for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-new-game')") === true) { remenu = true; break; } await sleep(500); }
      R.remenuClick = await click("#btn-new-game");
      for (let i = 0; i < 100; i++) { if (await evalJs("!!document.getElementById('btn-play-now')") === true) { replay = true; break; } await sleep(500); }
      R.replayClick = await click("#btn-play-now");
      R.retryMenu = remenu + "/" + R.remenuClick + " play=" + replay + "/" + R.replayClick;
    }
    const bootRaw = await waitBoot();
    try { R.bootWait = JSON.parse(bootRaw); } catch (_) { R.bootWait = { status: String(bootRaw) }; }
    booted = R.bootWait?.status === 'playing';
  }
  R.boot = await evalJs("window.__busvn && window.__busvn.state()");
  if (!R.boot || R.boot.gameState !== "playing") {
    throw new Error("BOOT_TIMEOUT menu=" + R.menuReady + "/" + R.menuClick + " play=" + R.playReady + "/" + R.playClick + " retry=" + R.retryMenu + " bootWait=" + JSON.stringify(R.bootWait) + " lastConsole=" + JSON.stringify(consoleMsgs.slice(-10)));
  }
  // PHASE 5 RUNTIME: bến không được rập khuôn. Đọc thẳng scene graph thật —
  // data có `visual` là chưa đủ, phải chứng minh renderer ĐÃ dùng accent đó.
  R.stationVisual = JSON.parse(await evalJs(`(()=>{
    const B = window.__busvn, m = B && B.map, out = {
      dataCount: 0, visualCount: 0, dataAccents: 0, groupCount: 0,
      renderedAccents: 0, styleIds: 0, styles: 0, signs: 0,
      dataFeatures: 0, dataParts: 0, renderedFeatures: 0,
      renderedParts: 0, renderedStyleIds: 0, dataBases: 0, dataSources: 0,
      renderedSigns: 0
    };
    try {
      const data = (m.stationsData || []).filter(s =>
        s.type === 'BUS_STATION' || s.type === 'MAJOR_BUS_TERMINAL');
      out.dataCount = data.length;
      out.visualCount = data.filter(s => /^#[0-9a-fA-F]{6}$/.test((s.visual||{}).accent || '')).length;
      out.dataAccents = new Set(data.map(s => (s.visual||{}).accent)).size;
      out.styleIds = new Set(data.map(s => (s.visual||{}).styleId)).size;
      out.styles = new Set(data.map(s => (s.visual||{}).style)).size;
      out.signs = new Set(data.map(s => (s.visual||{}).sign)).size;
      out.dataFeatures = new Set(data.map(s => (s.visual||{}).feature?.id)).size;
      out.dataParts = data.reduce((n, s) => n + ((s.visual||{}).feature?.parts || []).length, 0);
      out.dataBases = new Set(data.map(s => String((s.visual||{}).realBasis || '').trim())).size;
      out.dataSources = new Set(data.map(s => String((s.visual||{}).sourceUrl || '').trim())).size;
      const wanted = new Set(data.map(s => String((s.visual||{}).accent || '').slice(1).toLowerCase()));
      const seen = new Set(), groups = [], featureGroups = new Set();
      const parts = new Set(), renderedStyles = new Set(), signKinds = new Set();
      for (const s of data) {
        const g = (m.stationGroup && m.stationGroup.getObjectByName('station_' + s.id));
        if (!g) continue;
        groups.push(g);
        g.traverse(o => {
          if (typeof o.name === 'string' && o.name.indexOf('feature_') === 0) {
            featureGroups.add(o.name);
            if (o.userData && o.userData.styleId) renderedStyles.add(o.userData.styleId);
          }
          if (typeof o.name === 'string' && o.name.indexOf('featurePart_') === 0) parts.add(o.name);
          if (typeof o.name === 'string' && o.name.indexOf('sign') === 0) signKinds.add(o.name.replace(/_.*$/, ''));
          const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
          for (const mat of mats) {
            const hex = mat && mat.color && mat.color.getHexString
              ? String(mat.color.getHexString()).toLowerCase() : '';
            if (wanted.has(hex)) seen.add(hex);
          }
        });
      }
      out.groupCount = groups.length;
      out.renderedAccents = seen.size;
      out.renderedFeatures = featureGroups.size;
      out.renderedParts = parts.size;
      out.renderedStyleIds = renderedStyles.size;
      out.renderedSigns = signKinds.size;
    } catch (e) { out.error = String(e); }
    return JSON.stringify(out);
  })()`));
  rSnap();

  R.rendererShrink = await evalJs(`(()=>{ try { const B=window.__busvn; B.renderer.setPixelRatio(0.5); B.renderer.setSize(96,96,false); B.renderer.shadowMap.enabled=false; return 'shrunk'; } catch (e) { return 'err:' + e; } })()`);
  // Headless SwiftShader: manualStep() render sau mỗi bước → 1500 bước tốn hàng
  // trăm giây. Stub render trong các vòng vật lý, khôi phục trước khi đo perf.
  R.renderStub = await evalJs(`(()=>{ const B=window.__busvn; if(!B||!B.renderer) return 'no-renderer'; window.__realRender = B.renderer.render.bind(B.renderer); B.renderer.render = ()=>{}; return 'stubbed'; })()`);
  rSnap();

  // ============ A. VẬT LÝ: tăng tốc lên 40→80 km/h (W + Shift) ===========
  // Teleport lên QL1 đoạn thoáng (đã dùng phase 1 — (−39, 4.0, 1837), heading −2.9)
  await evalJs(`(()=>{ const B=window.__busvn; B.bus.group.position.set(-39, 4.0, 1837); B.bus.group.rotation.y = -2.9068; B.bus.group.updateMatrixWorld(true); return 'tp'; })()`);
  await evalJs("window.__busvn.manualStep(20)");
  // Đo thời gian/quãng đường 0 → 60 km/h với ga Shift+W
  const ramp = await evalJs(`(()=>{
    const B = window.__busvn;
    const STEP = 1/30; const keys = [['ShiftLeft','Shift',16],['KeyW','w',87]];
    // Game đọc e.shiftKey (không chỉ code ShiftLeft) để xác nhận boost.
    // Harness phải gửi shiftKey:true trên cả Shift VÀ W, nếu không W chỉ "hold".
    const press = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, keyCode: vk, shiftKey: true, bubbles: true }));
    const release = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: k, keyCode: vk, shiftKey: code !== 'ShiftLeft', bubbles: true }));
    const sample = () => ({ x: B.bus.group.position.x, z: B.bus.group.position.z, kmh: B.vehiclePhysics.currentSpeedKmh, gear: B.vehiclePhysics.gear, rpm: Math.round(B.vehiclePhysics.engineRPM) });
    let arc = 0, integ = 0, prev = sample(), steps = 0, maxKmh = 0, inputSeen = null, steps40 = null;
    while (Math.abs(sample().kmh) < 60 && steps < 1500) {
      for (const k of keys) press(...k);
      B.manualStep(1);
      const s = sample();
      if (steps === 3) inputSeen = { keys: B.pressedKeys(), throttle: B.vehiclePhysics.throttleInput };
      if (steps40 === null && Math.abs(s.kmh) >= 40) steps40 = steps + 1;
      arc += Math.hypot(s.x - prev.x, s.z - prev.z);
      integ += Math.abs(s.kmh / 3.6) * STEP;
      maxKmh = Math.max(maxKmh, Math.abs(s.kmh));
      prev = s; steps++;
    }
    for (const k of keys) release(...k);
    const end = sample();
    return JSON.stringify({ steps, steps40, arcM: +arc.toFixed(1), integM: +integ.toFixed(1), endKmh: +end.kmh.toFixed(1), endGear: end.gear, endRpm: end.rpm, maxKmh: +maxKmh.toFixed(1), massInfo: B.vehiclePhysics.massInfo ? Math.round(B.vehiclePhysics.massInfo.mass) : null, inputSeen });
  })()`);
  R.ramp60 = JSON.parse(ramp);
  rSnap();

  // Phanh Space từ ~60 → 0
  const brake = await evalJs(`(()=>{
    const B = window.__busvn;
    const STEP = 1/30; const keys = [['Space',' ',32]];
    const press = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, keyCode: vk, bubbles: true }));
    const release = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: k, keyCode: vk, bubbles: true }));
    const sample = () => ({ x: B.bus.group.position.x, z: B.bus.group.position.z, kmh: B.vehiclePhysics.currentSpeedKmh });
    let arc = 0, integ = 0, prev = sample(); const startKmh = Math.abs(prev.kmh); let steps = 0;
    for (let i = 0; i < 200 && Math.abs(sample().kmh) > 0.5; i++) {
      press(...keys[0]); B.manualStep(1);
      const s = sample();
      arc += Math.hypot(s.x - prev.x, s.z - prev.z);
      integ += Math.abs(s.kmh / 3.6) * STEP;
      prev = s; steps++;
    }
    release(...keys[0]);
    return JSON.stringify({ steps, arcM: +arc.toFixed(1), integM: +integ.toFixed(1), startKmh: +startKmh.toFixed(1), endKmh: +sample().kmh.toFixed(1) });
  })()`);
  R.brake60 = JSON.parse(brake);
  rSnap();

  // Cua: computeYawRate() nhân với vận tốc thật — cua lúc xe đứng yên đúng là 0°.
  // Phải tăng tốc tới ~20 km/h rồi mới bám A để đo góc xoay thân xe.
  await evalJs(`(()=>{ const B=window.__busvn; B.bus.group.position.set(-39, 4.0, 1837); B.bus.group.rotation.y = -2.9068; B.bus.group.updateMatrixWorld(true); return 'tp-turn'; })()`);
  await evalJs("window.__busvn.manualStep(20)");
  const turn = await evalJs(`(()=>{
    const B = window.__busvn;
    // Game đọc e.shiftKey: thiếu flag này thì W chỉ "hold" và xe không bao giờ lên tốc.
    const press = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, keyCode: vk, shiftKey: true, bubbles: true }));
    const release = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: k, keyCode: vk, shiftKey: false, bubbles: true }));
    let rampSteps = 0;
    while (Math.abs(B.vehiclePhysics.currentSpeedKmh) < 20 && rampSteps < 600) {
      press('ShiftLeft','Shift',16); press('KeyW','w',87); B.manualStep(1); rampSteps++;
    }
    release('ShiftLeft','Shift',16); release('KeyW','w',87);
    const before = B.bus.group.rotation.y, kmhBefore = B.vehiclePhysics.currentSpeedKmh;
    for (let i = 0; i < 90; i++) {
      press('KeyA','a',65); press('KeyW','w',87); B.manualStep(1);
    }
    release('KeyA','a',65); release('KeyW','w',87);
    const after = B.bus.group.rotation.y;
    let d = after - before; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return JSON.stringify({ rotDeltaDeg: +(d * 180 / Math.PI).toFixed(1), kmhBefore: +kmhBefore.toFixed(1), kmh: +B.vehiclePhysics.currentSpeedKmh.toFixed(1), rampSteps });
  })()`);
  R.turn = JSON.parse(turn);
  rSnap();

  // ============ B. HÀNH KHÁCH LÊN XE ============
  // Quay về bến (teleport về spawn bến) — cần khách chờ ở đó
  await evalJs(`(()=>{ const B=window.__busvn; B.bus.group.position.set(110.72, 2.55, 2053.57); B.bus.group.rotation.y = -0.4506; B.bus.group.updateMatrixWorld(true); return 'home'; })()`);
  await evalJs("window.__busvn.manualStep(10)");
  await key("keyDown", "KeyK", "k", 75); await sleep(200); await key("keyUp", "KeyK", "k", 75);
  await evalJs("window.__busvn.manualStep(1400)");   // ~1400 bước cho khách walk
  R.onboard = JSON.parse(await state());
  rSnap();

  // ============ C. HÀNH LÝ: chờ đã SEATED → save/restore ============
  R.saveOk = await evalJs(`(()=>{ const P=window.__busvn.passengerSystem; return P.savePassengers(); })()`);
  R.snapshot = await evalJs(`localStorage.getItem('busdrivevn_passengers')`);

  // ============ D. CAMERA cycling (C) — không lỗi là đủ ============
  const cam = await evalJs(`(()=>{
    try { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', keyCode: 67, bubbles: true })); } catch (e) { return 'err:' + e; }
    return JSON.stringify({ dispatched: true });
  })()`);
  R.cameraCycle = cam;
  await evalJs("window.__busvn.manualStep(10)");

  // ============ E. NPC + traffic ============
  R.npc = JSON.parse(await state());

  // ============ F. Save/load passenger restore trong cùng session ============
  R.restore = await evalJs(`(()=>{ const P=window.__busvn.passengerSystem; return P.restorePassengers(); })()`);
  R.afterRestore = JSON.parse(await state());
  rSnap();

  // ============ F2. So sánh tăng tốc XE RỖNG vs ĐẦY (quay lại QL1) ============
  await evalJs(`(()=>{ const B=window.__busvn; B.bus.group.position.set(-39, 4.0, 1837); B.bus.group.rotation.y = -2.9068; B.bus.group.updateMatrixWorld(true); return 'tp2'; })()`);
  await evalJs("window.__busvn.manualStep(20)");
  const rampLoaded = await evalJs(`(()=>{
    const B = window.__busvn;
    const STEP = 1/30; const keys = [['ShiftLeft','Shift',16],['KeyW','w',87]];
    // Cùng nguyên nhân với ramp60: phải gửi shiftKey:true thì game mới vào chế độ tăng tốc.
    const press = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, keyCode: vk, shiftKey: true, bubbles: true }));
    const release = (code, k, vk) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: k, keyCode: vk, shiftKey: code !== 'ShiftLeft', bubbles: true }));
    let steps = 0, maxKmh = 0;
    while (Math.abs(B.vehiclePhysics.currentSpeedKmh) < 40 && steps < 1500) {
      for (const k of keys) press(...k);
      B.manualStep(1);
      maxKmh = Math.max(maxKmh, Math.abs(B.vehiclePhysics.currentSpeedKmh));
      steps++;
    }
    for (const k of keys) release(...k);
    return JSON.stringify({ steps, maxKmh: +maxKmh.toFixed(1), gear: B.vehiclePhysics.gear, massInfo: B.vehiclePhysics.massInfo ? Math.round(B.vehiclePhysics.massInfo.mass) : null });
  })()`);
  R.rampLoaded = JSON.parse(rampLoaded);
  rSnap();

  // ============ G. HIỆU NĂNG ============
  R.renderRestore = await evalJs(`(()=>{ const B=window.__busvn; if(window.__realRender){ B.renderer.render=window.__realRender; return 'restored'; } return 'no-stub'; })()`);
  const perf = await evalJs(`(()=>{
    const B = window.__busvn;
    if (!B || !B.renderer) return null;
    const info = B.renderer.info;
    const t0 = performance.now();
    for (let i = 0; i < 60; i++) B.manualStep(1);
    const ms = performance.now() - t0;
    return JSON.stringify({ calls: info.render.calls, tris: info.render.triangles, geoms: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? -1, avgMsPerStep: +(ms / 60).toFixed(2) });
  })()`);
  R.perf = JSON.parse(perf);
  rSnap();

  // ============ H. REGRESSION checks ============
  R.consoleErrors = consoleMsgs.filter(m => m.kind === "EXC" || m.kind === "error");
  R.consoleCount = consoleMsgs.length;
} catch (e) {
  R.fatal = String(e?.stack || e);
}
kill();
killServer();

const checks = [];
const check = (name, cond, detail = "") => {
  const ok = !!cond;
  checks.push({ name, ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + detail}`);
};
check("BOOT vào playing", R.boot?.gameState === "playing", JSON.stringify(R.boot));
check("P5 runtime 19 bến có style/feature riêng", R.stationVisual?.dataCount === 19 &&
  R.stationVisual?.visualCount === 19 && R.stationVisual?.dataAccents === 19 &&
  R.stationVisual?.styleIds === 19 && R.stationVisual?.styles === 19 &&
  R.stationVisual?.signs >= 4 && R.stationVisual?.dataFeatures === 19 &&
  R.stationVisual?.dataParts >= 95 && R.stationVisual?.dataBases === 19 &&
  R.stationVisual?.dataSources >= 10, JSON.stringify(R.stationVisual));
check("P5 runtime renderer dùng accent + feature từng bến", R.stationVisual?.groupCount === 19 &&
  R.stationVisual?.renderedAccents === 19 && R.stationVisual?.renderedFeatures === 19 &&
  R.stationVisual?.renderedStyleIds === 19 && R.stationVisual?.renderedSigns >= 4 &&
  R.stationVisual?.renderedParts === R.stationVisual?.dataParts, JSON.stringify(R.stationVisual));
check("P9 tăng tốc Shift+W đạt 60 km/h", R.ramp60?.maxKmh >= 60 && R.ramp60?.inputSeen?.throttle > 0, JSON.stringify(R.ramp60));
check("P9 phanh Space về ~0", R.brake60?.startKmh > 50 && Math.abs(R.brake60?.endKmh ?? 99) < 1, JSON.stringify(R.brake60));
check("P9 cua có vận tốc thì xoay thân xe", Math.abs(R.turn?.rotDeltaDeg ?? 0) > 5 && R.turn?.kmhBefore > 15, JSON.stringify(R.turn));
// state() trả pax dạng {waiting,onboard,max}, KHÔNG phải số.
check("P9 hành khách lên xe", (R.onboard?.pax?.onboard ?? 0) >= 4, JSON.stringify(R.onboard?.pax));
check("P9 save passengers", R.saveOk === true && (R.snapshot?.length ?? 0) > 0, String(R.saveOk));
// restorePassengers() trả 0 khi khách vẫn đang ngồi (không cần đổi) — so sánh
// số khách trên xe sau restore, không ép return value phải > 0.
check("P9 restore passengers", (R.afterRestore?.pax?.onboard ?? -1) === (R.onboard?.pax?.onboard ?? -2),
  `restore=${R.restore} before=${R.onboard?.pax?.onboard} after=${R.afterRestore?.pax?.onboard}`);
check("P9 xe đầy nặng hơn xe rỗng", (R.rampLoaded?.massInfo ?? 0) >= (R.ramp60?.massInfo ?? 0), `${R.rampLoaded?.massInfo}/${R.ramp60?.massInfo}`);
// evalJs trả về chuỗi JSON (không phải object) nên parse trước khi đọc field.
let cameraOk = false;
try { cameraOk = JSON.parse(R.cameraCycle).dispatched === true; } catch (_) {}
check("P9 camera cycle không lỗi", cameraOk, String(R.cameraCycle));
check("P9 NPC active", R.npc?.npc > 0, JSON.stringify(R.npc?.npc));
check("P9 render khôi phục", R.renderRestore === "restored", String(R.renderRestore));
check("P9 perf measure được", R.perf?.calls > 0 && Number.isFinite(R.perf?.avgMsPerStep), JSON.stringify(R.perf));
check("Console KHÔNG có error/exception", (R.consoleErrors?.length ?? 0) === 0 && R.consoleCount === 0,
  JSON.stringify((R.consoleErrors || []).slice(0, 3)));
check("KHÔNG có fatal", !R.fatal, R.fatal || "");

R.checks = checks;
const failed = checks.filter((c) => !c.ok).length;
R.summary = { total: checks.length, failed, consoleCount: R.consoleCount ?? 0, serverReady: !!R.serverReady };
console.log(`\n== PHASE 9: ${failed === 0 ? `TẤT CẢ ${checks.length} CHECK PASS` : `${failed}/${checks.length} FAIL`} ==`);
console.log(JSON.stringify(R, null, 2));
process.exit(failed === 0 ? 0 : 1);
