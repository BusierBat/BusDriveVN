// tools/test_map_phases.mjs
// =====================================================================
// KIỂM CHỨNG PHASE 5 + PHASE 7 (phần dữ liệu) — chạy bằng Node, đọc CHỈ
// generated/maps/*.json thật. Không sửa map để pass, không dữ liệu giả.
//   Phase 5: bến xe / trạm / công trình công cộng có cấu trúc thật.
//   Phase 7: road network liên thông, lane meta hợp lệ, 4 tuyến ổn định.
//
// Chạy: node tools/test_map_phases.mjs
// =====================================================================
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const MAPS = path.join(ROOT, "generated", "maps");
const load = (name) => JSON.parse(readFileSync(path.join(MAPS, name), "utf8"));

let failed = 0, total = 0, warns = 0;
function check(name, cond, detail = "") {
  total++;
  if (cond) console.log(`PASS  ${name}`);
  else { failed++; console.log(`FAIL  ${name}  ${detail}`); }
}
function warn(name, detail = "") {
  warns++;
  console.log(`WARN  ${name}  ${detail}`);
}

const roads = load("roads.json");
const stations = load("stations.json");
const routes = load("routes.json");
const nodes = roads.nodes || [];
const segs = roads.segments || [];
const nodeMap = new Map(nodes.map((n) => [n.id, n]));

// ---------------------------------------------------------------- PHASE 5
const TERMINAL_TYPES = new Set(["BUS_STATION", "MAJOR_BUS_TERMINAL"]);
const terminals = stations.filter((s) => TERMINAL_TYPES.has(s.type));
check("P5 có 19 bến xe", terminals.length === 19, `thực tế ${terminals.length}`);
check("P5 mọi bến có structures", terminals.every((s) => Array.isArray(s.structures) && s.structures.length > 0),
  terminals.filter((s) => !s.structures?.length).map((s) => s.id).join(","));
check("P5 mọi bến có slot đúng số bay", terminals.every((s) => Array.isArray(s.baySlots) && s.baySlots.length === s.bays),
  terminals.filter((s) => s.baySlots?.length !== s.bays).map((s) => `${s.id}:${s.baySlots?.length}/${s.bays}`).join(","));
check("P5 Nam Tuy Hòa có 15 chỗ đỗ", (() => {
  const s = terminals.find((x) => /tuy.?h[oò]a/i.test(x.name || ""));
  return !!s && s.bays >= 15;
})(), terminals.map((x) => `${x.name}:${x.bays}`).join(" | "));
check("P5 Miền Đông Mới có >=50 chỗ đỗ", (() => {
  const s = terminals.find((x) => (x.name || "").includes("Miền Đông Mới"));
  return !!s && s.bays >= 50;
})(), terminals.map((x) => `${x.name}:${x.bays}`).join(" | "));

// "Mỗi bến một mặt" — generator là nguồn thật, JS chỉ đọc field `visual`.
// Check cứng ở đây để lần sau regenerate không trả về 19 bến rập khuôn.
const VALID_ROOFS = new Set(["hip", "pitched", "flat"]);
const VALID_SIGNS = new Set(["arch", "tower", "wave", "board"]);
const VALID_GEO = new Set(["box", "pole", "pyramid", "globe"]);
const VALID_MAT = new Set(["accent", "metal", "concrete", "white", "wall"]);
const visuals = terminals.map((s) => s.visual || {});
check("P5 mọi bến có visual hợp lệ", terminals.every((s, i) => {
  const v = visuals[i];
  const parts = (v.feature?.parts || []);
  return v.styleId === s.id && !!v.style && !!v.label &&
    VALID_ROOFS.has(v.roof) && VALID_ROOFS.has(v.utilityRoof) &&
    VALID_SIGNS.has(v.sign) && /^#[0-9a-fA-F]{6}$/.test(v.accent || "") &&
    Number.isFinite(v.terminalH) && v.terminalH >= 12 && v.terminalH <= 18 &&
    Number.isFinite(v.canopyH) && v.canopyH >= 5 && v.canopyH <= 6.6 &&
    Number.isFinite(v.canopyW) && v.canopyW >= 4.4 && v.canopyW <= 5.45 &&
    !!v.realBasis && /^https?:\/\//.test(v.sourceUrl || "") &&
    !!v.feature?.id && parts.length >= 5 &&
    parts.every((p) => p.id && VALID_GEO.has(p.t) && VALID_MAT.has(p.m) &&
      Array.isArray(p.p) && p.p.length === 3 &&
      Math.abs(p.p[0]) <= 0.5 && Math.abs(p.p[2]) <= 0.5 && p.p[1] >= 0 &&
      Array.isArray(p.s) && p.s.length === 3 &&
      p.s.every((n) => Number.isFinite(n) && n > 0));
}), terminals.filter((s, i) => !visuals[i].styleId || !visuals[i].feature?.id).map((s) => s.id).join(","));
const accents = new Set(visuals.map((v) => v.accent));
const styleIds = new Set(visuals.map((v) => v.styleId));
const styles = new Set(visuals.map((v) => v.style));
const features = new Set(visuals.map((v) => v.feature?.id));
const featureParts = new Set(visuals.flatMap((v) => (v.feature?.parts || []).map((p) => p.id)));
const partPrefixes = new Set(visuals.map((v) => {
  const prefixes = new Set((v.feature?.parts || []).map((p) => String(p.id || "").split("_", 1)[0]));
  return prefixes.size === 1 ? [...prefixes][0] : "";
}));
const signs = new Set(visuals.map((v) => v.sign));
const roofs = new Set(visuals.map((v) => v.roof));
const heights = new Set(visuals.map((v) => v.terminalH));
const bases = new Set(visuals.map((v) => String(v.realBasis || "").trim()));
const sources = new Set(visuals.map((v) => String(v.sourceUrl || "").trim()));
check("P5 19 bến có 19 màu nhận diện riêng", accents.size === terminals.length,
  `unique=${accents.size}/${terminals.length}`);
check("P5 có 19 styleId + 19 style riêng", styleIds.size === terminals.length && styles.size === terminals.length,
  `styleId=${styleIds.size} style=${styles.size}/${terminals.length}`);
check("P5 có 19 feature riêng và >=95 part riêng", features.size === terminals.length && featureParts.size >= terminals.length * 5,
  `feature=${features.size} part=${featureParts.size}`);
check("P5 part có prefix nhất quán, riêng từng bến", partPrefixes.size === terminals.length && !partPrefixes.has(""),
  `prefix=${[...partPrefixes].join(",")}`);
check("P5 có 19 căn cứ riêng và >=10 nguồn", bases.size === terminals.length && sources.size >= 10,
  `basis=${bases.size} source=${sources.size}`);
check("P5 có >=4 kiểu biển tên", signs.size >= 4, [...signs].join(","));
check("P5 19 bến có 19 layout sân riêng", (() => {
  const set = new Set(visuals.map((v) => JSON.stringify(v.layout || {})));
  return set.size === terminals.length;
})(), `unique=${new Set(visuals.map((v) => JSON.stringify(v.layout || {}))).size}/${terminals.length}`);
// Regression: bản cũ chỉ có 2 hàng bãi quanh một spine -> xe dồn giữa sân.
// Bến >=20 bay phải có ít nhất 3 hàng; bến nhỏ vẫn phải tách thành 2 hàng.
const badBaySpread = terminals.filter((s) => {
  const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
  const oxs = (s.baySlots || []).map((b) =>
    (b.x - s.x) * sn + (b.z - s.z) * c);
  if (!oxs.length) return true;
  const rows = new Set(oxs.map((v) => Math.round(v / 5) * 5));
  const span = Math.max(...oxs) - Math.min(...oxs);
  const needRows = (s.bays || 0) >= 20 ? 3 : 2;
  const needSpan = (s.bays || 0) >= 20 ? 28 : 10;
  return rows.size < needRows || span < needSpan;
});
check("P5 bãi đỗ dàn nhiều hàng, không dồn một khu", badBaySpread.length === 0,
  badBaySpread.map((s) => s.id).join(","));
check("P5 có >=2 dáng mái nhà ga", roofs.size >= 2, [...roofs].join(","));
check("P5 chiều cao nhà ga không rập khuôn", heights.size >= 5,
  `unique=${heights.size} values=${[...heights].sort((a, b) => a - b).join(",")}`);
check("P5 visual đúng 3 bến mẫu", (() => {
  const byId = new Map(terminals.map((s, i) => [s.id, visuals[i]]));
  const a = byId.get("nam_tuy_hoa"), b = byId.get("nha_trang"), c = byId.get("mien_dong_moi");
  return a?.style === "phu_lam_yard" && a?.feature?.id === "phu_lam_operator_rows" &&
    a?.accent === "#c2622f" && b?.style === "rail_coastal_sheds" &&
    b?.feature?.id === "rail_coastal_platforms" && b?.accent === "#0f8fa8" &&
    c?.style === "metro_interchange" && c?.feature?.id === "metro_skylink" &&
    c?.accent === "#1b4f9c";
})(), terminals.map((s, i) => `${s.id}:${visuals[i]?.style}:${visuals[i]?.feature?.id}`).join(" | "));

const FACILITY_TYPES = new Set(["SCHOOL", "HOSPITAL", "MARKET", "INDUSTRIAL"]);
const facilities = stations.filter((s) => FACILITY_TYPES.has(s.type));
check("P5 có công trình công cộng", facilities.length >= 50, `thực tế ${facilities.length}`);
let maxNearest = 0;
for (const f of facilities) {
  let best = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - f.x, n.z - f.z);
    if (d < best) best = d;
  }
  if (best > maxNearest) maxNearest = best;
}
check("P5 công trình đều gần đường (<300m)", maxNearest < 300, `xa nhất ${maxNearest.toFixed(1)}m`);

// ---------------------------------------------------------------- PHASE 7
check("P7 nodes/segments có thật", nodes.length > 9000 && segs.length > 12000,
  `nodes=${nodes.length} segs=${segs.length}`);
check("P7 segment trỏ node tồn tại", segs.every((s) => nodeMap.has(s.from) && nodeMap.has(s.to)),
  segs.filter((s) => !nodeMap.has(s.from) || !nodeMap.has(s.to)).slice(0, 5).map((s) => s.id).join(","));
check("P7 segment có width/lanes/speed/class", segs.every((s) =>
  Number(s.width) > 0 && Number(s.lanes) >= 1 && Number(s.speed) >= 5 && !!s.class),
  segs.filter((s) => !(Number(s.width) > 0 && Number(s.lanes) >= 1 && Number(s.speed) >= 5 && !!s.class))
    .slice(0, 5).map((s) => s.id).join(","));

// Liên thông (A* đi được giữa mọi node trong cùng component)
const adj = new Map();
for (const s of segs) {
  if (!adj.has(s.from)) adj.set(s.from, []);
  if (!adj.has(s.to)) adj.set(s.to, []);
  adj.get(s.from).push(s.to);
  adj.get(s.to).push(s.from);
}
const seen = new Set();
let comps = 0, biggest = 0;
for (const start of adj.keys()) {
  if (seen.has(start)) continue;
  comps++;
  let size = 0;
  const stack = [start];
  seen.add(start);
  while (stack.length) {
    const cur = stack.pop();
    size++;
    for (const nx of adj.get(cur) || []) if (!seen.has(nx)) { seen.add(nx); stack.push(nx); }
  }
  biggest = Math.max(biggest, size);
}
check("P7 road graph LIÊN THÔNG 1 component", comps === 1 && biggest === nodes.length,
  `components=${comps} biggest=${biggest}/${nodes.length}`);

// Lane meta: bản sao deriveLaneMeta() trong generator (đã parity với JS)
const NO_LANE_CHANGE = new Set(["INTERNAL", "SERVICE", "ALLEY"]);
const NO_SHOULDER = new Set(["INTERNAL", "SERVICE", "ALLEY", "RAMP"]);
function derive(s) {
  const cls = s.class || "";
  const twoWay = s.twoWay !== false;
  const lanesTotal = Math.max(1, Number(s.lanes) || 1);
  const lanesPerDir = Math.max(1, twoWay ? Math.floor(lanesTotal / 2) : lanesTotal);
  const eff = twoWay ? lanesPerDir * 2 : lanesTotal;
  const width = Math.max(5.6, Number(s.width) || 12);
  const half = width * 0.5;
  const laneW = Math.min(4.5, Math.max(2.8, width / eff));
  return { half, laneW, lanesPerDir, c0: half - laneW * 0.5 };
}
let laneErrors = 0, laneWarns = 0;
for (const s of segs) {
  const m = derive(s);
  if (!(m.c0 > 0 && m.c0 < m.half)) laneErrors++;
  if (m.laneW * m.lanesPerDir > m.half + 0.01) laneWarns++;
}
check("P7 tâm làn 0 nằm trong mặt đường", laneErrors === 0, `${laneErrors} segment sai`);
// Sau khi mở rộng nhẹ mọi làn (+0.2m mặt đường), làn KHÔNG ĐƯỢC vượt nửa
// đường ở bất kỳ segment nào — đây là check cứng, không còn là warning.
check("P7 không có làn nào rộng hơn nửa đường", laneWarns === 0, `${laneWarns}/${segs.length} segment`);
check("P7 mọi làn >= 2.8m (mở rộng nhẹ, không quá to)",
  segs.every((s) => derive(s).laneW >= 2.8 && derive(s).laneW <= 4.5),
  `min=${Math.min(...segs.map((s) => derive(s).laneW)).toFixed(2)} max=${Math.max(...segs.map((s) => derive(s).laneW)).toFixed(2)}`);

// 4 tuyến: thứ tự ổn định, reverse = đảo forward, ETA finite
const expectIds = ["main_route", "main_route_reverse", "mien_tay_route", "mien_tay_route_reverse"];
check("P7 4 tuyến đúng thứ tự", JSON.stringify(routes.map((r) => r.id)) === JSON.stringify(expectIds),
  routes.map((r) => r.id).join(","));
check("P7 routes[0] vẫn main_route", routes[0]?.id === "main_route", String(routes[0]?.id));
for (const r of routes) {
  check(`P7 ${r.id} nodes hợp lệ`, Array.isArray(r.nodes) && r.nodes.length > 1000 && r.nodes.every((id) => nodeMap.has(id)),
    `nodes=${r.nodes?.length}`);
  check(`P7 ${r.id} length/ETA finite`, Number.isFinite(r.length) && r.length > 100 &&
    Number.isFinite(r.eta?.totalSeconds) && r.eta.totalSeconds > 0 &&
    Number.isFinite(r.eta?.totalMinutes) && r.eta.totalMinutes > 0,
    `len=${r.length} eta.totalSeconds=${r.eta?.totalSeconds}`);
}
for (const [fwd, rev] of [[routes[0], routes[1]], [routes[2], routes[3]]]) {
  check(`P7 ${rev.id} = đảo ${fwd.id}`,
    rev.nodes.length === fwd.nodes.length && rev.nodes.every((id, i) => id === fwd.nodes[fwd.nodes.length - 1 - i]),
    "không khớp reverse");
  check(`P7 ${rev.id} chiều south`, rev.direction === "south" && fwd.direction === "north",
    `${fwd.direction}/${rev.direction}`);
}

console.log(failed === 0
  ? `\n== PHASE 5+7 DATA: TẤT CẢ ${total} CHECK PASS (${warns} warning) ==`
  : `\n== PHASE 5+7 DATA: ${failed}/${total} FAIL (${warns} warning) ==`);
process.exit(failed === 0 ? 0 : 1);
