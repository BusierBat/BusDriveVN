// tools/test_travel_clock.mjs
// =====================================================================
// KIỂM CHỨNG THỜI GIAN MÔ PHỎNG — chạy NGOÀI trình duyệt, đọc đúng dữ liệu
// generated/maps/*.json thật. Không dùng dữ liệu giả, không sửa map để pass.
//
// Chạy: node tools/test_travel_clock.mjs
//
// Semantics mới (khác bản cũ vốn chạy 54–180× thực):
//   T = D / V  ·  D suy từ waypoint tuyến  ·  V mặc định 90 km/h
//   xe đứng => đồng hồ đứng  ·  dừng bến/giao lộ cộng MỘT LẦN
//   ETA = 18:00 + D / V  ·  không ép mốc 03:00
// =====================================================================
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const MAPS = path.join(ROOT, "generated", "maps");

const { RuntimeRoadGraph } = await import(
    pathToFileURL(path.join(ROOT, "js", "RuntimeRoadGraph.js")).href);
const { TravelClock } = await import(
    pathToFileURL(path.join(ROOT, "js", "TravelClock.js")).href);
const { TimeSystem } = await import(
    pathToFileURL(path.join(ROOT, "js", "time_system.js")).href);

const j = (f) => JSON.parse(readFileSync(path.join(MAPS, f), "utf8"));
const routes = j("routes.json");
const roads = j("roads.json");
const stations = j("stations.json");
const graph = new RuntimeRoadGraph({ roads, stations, routes });

console.log("=== TEST TRAVEL CLOCK / TIME SYSTEM ===");
console.log(`  nodes=${graph.nodes.length} segs=${graph.segments.length} pois=${graph.pois.length}`);

const fails = [];
const ok = (cond, msg) => {
    console.log(`  [${cond ? " OK " : "FAIL"}] ${msg}`);
    if (!cond) fails.push(msg);
};
const near = (a, b, eps) => Number.isFinite(a) && Math.abs(a - b) <= eps;

// ------------------------------------------------------- 1. D từ dữ liệu thật
const route = routes[0];
const waypoints = graph.getRouteWaypoints();
let D = 0;
for (let i = 1; i < waypoints.length; i++) {
    D += Math.hypot(waypoints[i].x - waypoints[i - 1].x,
        waypoints[i].z - waypoints[i - 1].z);
}
const Dkm = D / 1000;
ok(waypoints.length > 1000, `tuyến có ${waypoints.length} waypoint thật`);
ok(near(D, route.length, 1),
    `D tính từ waypoint ${D.toFixed(1)}m khớp route.length ${route.length.toFixed(1)}m`);
ok(Dkm > 500 && Dkm < 550, `D=${Dkm.toFixed(3)} km (không phải hardcode 810 km)`);

// ------------------------------------------------------------ 2. ETA = 18+D/V
function makeClock(opts = {}) {
    return new TravelClock({
        roadGraph: graph,
        getHeight: () => 0,
        initialMinutes: 18 * 60,
        plannedSpeedKmh: 90,
        direction: "north",
        routeWaypoints: waypoints,
        ...opts
    });
}

const clock = makeClock();
const eta90 = clock.getETA();
const expected90 = 18 * 60 + Dkm / 90 * 60;
ok(near(eta90, expected90, 0.5),
    `ETA@90 = ${eta90.toFixed(2)}' = 18:00 + ${Dkm.toFixed(1)}/90 (${expected90.toFixed(2)}')`);
ok(near(clock.getRouteLengthM(), D, 1), "clock đọc đúng D từ graph (không gõ tay)");
ok(near(clock.getRemainingM(), D, 1), "north bắt đầu ở Phú Yên: còn lại đúng D");
ok(near(Math.floor(eta90 / 60) % 24, 23, 0) && near(eta90 % 60, 59, 1),
    `ETA rơi vào ~23:59, không bị ép 03:00`);

clock.setPlannedSpeedKmh(60);
ok(near(clock.getETA(), 18 * 60 + Dkm / 60 * 60, 0.5),
    "đổi V=60 -> ETA tự đổi theo D/V");
clock.setPlannedSpeedKmh(90);

const south = makeClock({ direction: "south" });
ok(south.direction === "south" && near(south.getRemainingM(), D, 1),
    "south bắt đầu ở Miền Đông Mới: còn lại đúng D");

// ------------------------------------- 3. chọn đoạn "sạch" (không giao lộ/bến)
const deg = new Map();
for (const s of graph.segments) {
    deg.set(s.from, (deg.get(s.from) || 0) + 1);
    deg.set(s.to, (deg.get(s.to) || 0) + 1);
}
let clean = null;
for (const s of graph.segments) {
    const a = graph.getNode(s.from), b = graph.getNode(s.to);
    if (!a || !b) continue;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 40 || deg.get(s.from) !== 2 || deg.get(s.to) !== 2) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (graph.pois.some(p => Math.hypot(p.position.x - mx, p.position.z - mz) < 100)) continue;
    clean = { a, b, len };
    break;
}
ok(!!clean, "tìm được đoạn thật không giao lộ/bến để đo T = D/V");

// Ping-pong trên 1 đoạn — không teleport (teleport bị TravelClock chặn).
function driveOn(c, seg, seconds, speedKmh, standStill = false) {
    const dt = 1 / 30;
    const n = Math.round(seconds / dt);
    let travelled = 0, dir = 1;
    const startDist = c.distanceM;
    for (let i = 0; i < n; i++) {
        let x = seg.a.x, z = seg.a.z;
        if (!standStill) {
            travelled += (speedKmh / 3.6) * dt * dir;
            if (travelled >= seg.len) { travelled = seg.len - 1e-3; dir = -1; }
            else if (travelled <= 0) { travelled = 1e-3; dir = 1; }
            const t = travelled / seg.len;
            x += (seg.b.x - seg.a.x) * t;
            z += (seg.b.z - seg.a.z) * t;
        } else {
            x = (seg.a.x + seg.b.x) / 2;
            z = (seg.a.z + seg.b.z) / 2;
        }
        c.update(dt, { x, z, speedKmh: standStill ? 0 : speedKmh });
    }
    return c.distanceM - startDist;
}

if (clean) {
    const c = makeClock();
    const moved = driveOn(c, clean, 60, 90);
    const expectedMin = (moved / 1000) / 90 * 60;
    ok(near(c.elapsedMinutes, expectedMin, 0.01),
        `60s @90km/h: đi ${(moved / 1000).toFixed(3)}km -> ${c.elapsedMinutes.toFixed(3)}' (T=D/V)`);
    ok(!(c.elapsedMinutes > expectedMin * 2),
        "không còn hệ số 0.9 phút/giây thực nhân thêm");

    const beforeStop = c.elapsedMinutes;
    driveOn(c, clean, 45, 0, true);
    ok(near(c.elapsedMinutes, beforeStop, 1e-6),
        `đứng yên 45s: đồng hồ KHÔNG chạy (${c.elapsedMinutes.toFixed(3)}')`);
}

// --------------------------------------- 4. dừng bến: cộng MỘT LẦN, không lặp
const station = graph.pois.find(p => p.type.includes("BUS_STATION") && p.busBays?.length);
if (station) {
    function visit(holdS) {
        const c = makeClock();
        const pos = { x: station.position.x, z: station.position.z, speedKmh: 0 };
        for (let i = 0; i < holdS * 30; i++) c.update(1 / 30, pos);
        const beforeLeave = c.elapsedMinutes;
        // Ra khỏi sân bến -> mới tính là kết thúc phục vụ.
        c.update(1 / 30, { x: pos.x + 250, z: pos.z + 250, speedKmh: 60 });
        return { c, beforeLeave, charge: c.elapsedMinutes - beforeLeave };
    }
    const short = visit(5);
    const long = visit(90);
    ok(near(short.beforeLeave, long.beforeLeave, 1e-6),
        "đứng bến 90s không cộng thêm phút so với đứng 5s");
    ok(short.c.stationsServed === 1 && long.c.stationsServed === 1,
        "mỗi lần ghé bến chỉ tính 1 lần (không lặp mỗi 12s)");
    const bayCharge = 2.0 + 0.35 * Math.max(1, station.busBays.length);
    ok(short.charge >= bayCharge - 0.5 && short.charge <= bayCharge + 3,
        `phút rời bến suy từ số bay (${bayCharge.toFixed(2)}' + giao lộ nếu có)`);
} else {
    ok(false, "không tìm thấy bến xe có baySlots trong dữ liệu thật");
}

// -------------------------------------------------- 5. qua 00:00 (rollover)
const late = new TimeSystem({ initialMinutes: 23 * 60 + 50 });
late.setAbsoluteMinutes(24 * 60 + 15);
ok(near(late.getGameTime(), 15, 1e-6), "00:15 sau nửa đêm -> HUD vẫn hiện 00:15");
ok(near(late.getAbsoluteMinutes(), 1455, 1e-6), "giờ tuyệt đối giữ 1455' để ETA/đếm ngày không mất");
const cLate = makeClock();
cLate.setGameTime(23 * 60 + 55);
cLate.addGameMinutes(20);
ok(cLate.getGameTime() > 1440, "TravelClock giữ giờ >1440 khi qua 00:00");

// ---------------------------------- 6. sweep màu 24h: liên tục, không nhảy
const t = new TimeSystem({ initialMinutes: 0 });
const COLOR_GETTERS = [
    "getSkyColor", "getFogColor", "getHorizonColor",
    "getZenithColor", "getSunColor", "getMoonColor"
];
const SCALAR_GETTERS = [
    "getSunIntensity", "getMoonIntensity", "getAmbientIntensity",
    "getNightFactor", "getExposure", "getFogNear", "getFogFar"
];
const prev = new Map();
const maxDelta = new Map();
let nan = 0;
for (let m = 0; m <= 1440; m++) {
    t.setAbsoluteMinutes(m);
    for (const name of COLOR_GETTERS) {
        const c = t[name]();
        if (!Number.isFinite(c.r + c.g + c.b)) nan++;
        const old = prev.get(name);
        if (old) {
            const d = Math.max(Math.abs(c.r - old.r),
                Math.abs(c.g - old.g), Math.abs(c.b - old.b));
            if (!(maxDelta.get(name) > d)) maxDelta.set(name, d);
        }
        prev.set(name, { r: c.r, g: c.g, b: c.b });
    }
    for (const name of SCALAR_GETTERS) {
        const v = t[name]();
        if (!Number.isFinite(v)) nan++;
        const old = prev.get(name);
        if (old) {
            const d = Math.abs(v - old);
            if (!(maxDelta.get(name) > d)) maxDelta.set(name, d);
        }
        prev.set(name, v);
    }
}
ok(nan === 0, "sweep 24h không phát sinh NaN/Infinity");
for (const name of COLOR_GETTERS) {
    ok((maxDelta.get(name) || 0) < 0.05,
        `${name}: delta màu lớn nhất/phút = ${(maxDelta.get(name) || 0).toFixed(4)} (<0.05)`);
}
ok((maxDelta.get("getSunIntensity") || 0) < 0.06,
    `sunIntensity mượt: ${(maxDelta.get("getSunIntensity") || 0).toFixed(4)}/phút`);
ok((maxDelta.get("getNightFactor") || 0) < 0.06,
    `nightFactor mượt: ${(maxDelta.get("getNightFactor") || 0).toFixed(4)}/phút`);

console.log(`\nKẾT QUẢ: ${fails.length === 0 ? "PASS" : `FAIL (${fails.length})`}`);
if (fails.length) {
    for (const f of fails) console.log(`  - ${f}`);
    process.exit(1);
}
