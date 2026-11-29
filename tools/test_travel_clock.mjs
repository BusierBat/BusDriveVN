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
const EXPECTED_IDS = ["main_route", "main_route_reverse",
    "mien_tay_route", "mien_tay_route_reverse"];
ok(routes.length === 4 && routes.every((r, i) => r.id === EXPECTED_IDS[i]),
    `generator xuất ĐÚNG 4 chiều theo thứ tự ${EXPECTED_IDS.join(', ')}`);

const stationById = new Map(stations.map(s => [s.id, s]));
const anchorOf = (id) => stationById.get(id)?.anchor_node;
const nodeById = new Map(graph.nodes.map(n => [n.id, n]));
const distEndToStation = (wps, id) => {
    const a = nodeById.get(anchorOf(id));
    const w = wps?.at(-1);
    return (a && w) ? Math.hypot(w.x - a.x, w.z - a.z) : Infinity;
};
const route = routes[0];
const wpsById = new Map(EXPECTED_IDS.map(id => [id, graph.getRouteWaypoints(id)]));
const lengthOf = (wps) => {
    let total = 0;
    for (let i = 1; i < wps.length; i++) {
        total += Math.hypot(wps[i].x - wps[i - 1].x, wps[i].z - wps[i - 1].z);
    }
    return total;
};

for (const [fwd, rev] of [[0, 1], [2, 3]]) {
    const a = routes[fwd], b = routes[rev];
    if (!a || !b) { ok(false, `thiếu route[${fwd}] hoặc route[${rev}]`); continue; }
    ok(a.nodes.length === b.nodes.length &&
       b.nodes.every((id, i) => id === a.nodes[a.nodes.length - 1 - i]),
        `${b.id} phải là đảo ngược chính xác của ${a.id}`);
    ok(near(a.length, b.length, 1), `${a.id}/${b.id} cùng chiều dài thật`);
    const wa = wpsById.get(a.id), wb = wpsById.get(b.id);
    ok(wa.length > 800 && wb.length > 800,
        `${a.id}: ${wa.length} waypoint, ${b.id}: ${wb.length} waypoint thật`);
    ok(near(lengthOf(wa), a.length, 1) && near(lengthOf(wb), b.length, 1),
        `${a.id}/${b.id}: D từ waypoint khớp route.length`);
    // RuntimeRoadGraph chuẩn hoá mọi id về Phú Yên → bến cho clock/minimap/NPC.
    ok(wa[0]?.id === wb[0]?.id && wa.at(-1)?.id === wb.at(-1)?.id,
        `${a.id}/${b.id}: getRouteWaypoints() phải cùng chiều Phú Yên → bến`);
    const startAnchor = nodeById.get(anchorOf('nam_tuy_hoa'));
    ok(startAnchor && wa[0] &&
       Math.hypot(wa[0].x - startAnchor.x, wa[0].z - startAnchor.z) < 300,
        `${a.id} bắt đầu đúng tại bến Nam Tuy Hòa`);
}
// So khoảng cách tới anchor bến thay vì so id: weld/prune có thể đổi id node,
// miễn waypoint cuối vẫn nằm ngay tại bến là spawn chiều ngược hợp lệ.
ok(distEndToStation(wpsById.get('main_route'), 'mien_dong_moi') < 300,
    "routes[0] kết thúc đúng tại BX Miền Đông Mới");
ok(distEndToStation(wpsById.get('mien_tay_route'), 'mien_tay') < 300,
    "routes[2] kết thúc đúng tại BX Miền Tây");
const DkmByRoute = new Map(EXPECTED_IDS.map(id =>
    [id, lengthOf(wpsById.get(id)) / 1000]));
ok(DkmByRoute.get('main_route') > 470 && DkmByRoute.get('main_route') < 620,
    `main_route D=${DkmByRoute.get('main_route').toFixed(3)} km (QL1 → Miền Đông)`);
ok(DkmByRoute.get('mien_tay_route') > 520 && DkmByRoute.get('mien_tay_route') < 700,
    `mien_tay_route D=${DkmByRoute.get('mien_tay_route').toFixed(3)} km (QL1 → Miền Tây)`);

const waypoints = wpsById.get(route.id);
const D = lengthOf(waypoints);
const Dkm = D / 1000;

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

for (const id of EXPECTED_IDS) {
    const r = routes.find(x => x.id === id);
    const wps = wpsById.get(id);
    const c = makeClock({ routeWaypoints: wps, direction: r.direction });
    const expect = 18 * 60 + DkmByRoute.get(id) / 90 * 60;
    ok(near(c.getETA(), expect, 0.5) && near(c.getRemainingM(), DkmByRoute.get(id) * 1000, 1),
        `${id}: ETA@90 ${c.getETA().toFixed(2)}' = 18:00 + D/V (${expect.toFixed(2)}')`);
    const e = r.eta;
    const parts = (e?.driveSeconds || 0) + (e?.junctionSeconds || 0) +
        (e?.stationSeconds || 0) + (e?.busStopSeconds || 0);
    ok(!!e?.totalSeconds && near(parts, e.totalSeconds, 1) &&
       Math.abs(e.totalSeconds - 9 * 3600) >= 1,
        `${id}: ETA generator tính được, đủ thành phần, không hard-code 9h`);
}

const clock = makeClock();
const eta90 = clock.getETA();
const expected90 = 18 * 60 + Dkm / 90 * 60;
ok(near(eta90, expected90, 0.5),
    `ETA@90 = ${eta90.toFixed(2)}' = 18:00 + ${Dkm.toFixed(1)}/90 (${expected90.toFixed(2)}')`);
ok(near(clock.getRouteLengthM(), D, 1), "clock đọc đúng D từ graph (không gõ tay)");
ok(near(clock.getRemainingM(), D, 1), "north bắt đầu ở Phú Yên: còn lại đúng D");
ok(eta90 > 1400 && eta90 < 1500,
    `ETA ${eta90.toFixed(1)}' nằm quanh 00:00 đúng D/V, không bị ép 03:00`);

clock.setPlannedSpeedKmh(60);
ok(near(clock.getETA(), 18 * 60 + Dkm / 60 * 60, 0.5),
    "đổi V=60 -> ETA tự đổi theo D/V");
clock.setPlannedSpeedKmh(90);

const south = makeClock({ direction: "south" });
ok(south.direction === "south" && near(south.getRemainingM(), D, 1),
    "south bắt đầu ở bến đích: còn lại đúng D");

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

// ---------------------------------- 7. snapshot F5: khôi phục tiến độ thật
const rc = makeClock();
const snap = {
  absoluteMinutes: 21 * 60 + 40, elapsedMinutes: 220,
  realSeconds: 300, distanceM: 12345, routeIndex: 500,
  junctionsPassed: 7, stationsServed: 3
};
ok(rc.restoreProgress(snap) === true, "restoreProgress chấp nhận snapshot hợp lệ");
ok(near(rc.getGameTime(), snap.absoluteMinutes, 1e-6),
  "F5 giữ nguyên giờ tuyệt đối (21:40, không reset 18:00)");
ok(near(rc.getStats().distanceKm, 12.345, 1e-6), "F5 giữ quãng đường đã đi");
ok(rc.getRouteIndex() === 500, "F5 giữ đúng waypoint tuyến đang đi");
let expectRemain = 0;
for (let i = 501; i < waypoints.length; i++) {
  expectRemain += Math.hypot(waypoints[i].x - waypoints[i - 1].x,
    waypoints[i].z - waypoints[i - 1].z);
}
ok(near(rc.getRemainingM(), expectRemain, 1),
  "F5 khôi phục ETA từ tiến độ tuyến, không từ odometer");
ok(rc.getStats().junctionsPassed === 7 && rc.getStats().stationsServed === 3,
  "F5 giữ số giao lộ/bến đã phục vụ");
const bad = makeClock();
ok(bad.restoreProgress({ absoluteMinutes: NaN, elapsedMinutes: 10 }) === false,
  "snapshot hỏng bị từ chối, không làm ô nhiễm đồng hồ");
ok(near(bad.getGameTime(), 18 * 60, 1e-6), "snapshot hỏng không đổi giờ xuất bến");

console.log(`\nKẾT QUẢ: ${fails.length === 0 ? "PASS" : `FAIL (${fails.length})`}`);
if (fails.length) {
    for (const f of fails) console.log(`  - ${f}`);
    process.exit(1);
}
