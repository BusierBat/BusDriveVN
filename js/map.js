// js/map.js

import * as THREE from "three";
import { hypot2, applyNightColorFloor } from "./utils.js";
import { RuntimeRoadGraph } from "./RuntimeRoadGraph.js";
import { RoadMarkingSystem } from "./road/RoadMarkingSystem.js";

const DATA_PATH = "generated/maps/";

const CHUNK_SIZE = 256;
const LOAD_RADIUS = 4;         // 1024m — đủ buffer ngoài fog.far (800m), không preload chunk ngoài tầm nhìn
const RENDER_RADIUS_MAX = 5;   // 1280m — tầm render tối đa, fog che phần còn lại
const RENDER_RADIUS_MIN = 3;
const UNLOAD_RADIUS = 6;       // 1536m — buffer unload hợp lý, tránh keep chunk xa remnant
const MAX_LOAD_PER_TICK = 2;   // Giảm từ 4 -> 2 để spread load, tránh frame spike
// NGAN SACH DỰNG HÌNH CHUNK MOI FRAME (ms) — fix "dong bang vai giay khi dang
// lai". Do duoc: 1 chunk day du = 901-1258ms (may thu), va truoc day
// _loadChunk goi _tryBuildChunk NGAY trong microtask sau fetch -> 1-       2 chunk
// moi tick = block main thread 1-2.5s moi lan vao vung moi. Gio dang chia
// thanh 4 giai doan va moi frame chi tieu toan nhat BUILD_BUDGET_MS.
const BUILD_BUDGET_MS = 8;
const STREAM_INTERVAL = 0.25;  // Tăng từ 0.2 -> 0.25s (4Hz) giảm CPU overhead
const TERRAIN_SEG = 32;        // 32x32 quad / chunk terrain (vong gan)
const TERRAIN_SEG_LOD = 16;    // vong xa (bi fog che)
const ACC_CELL = 4096;         // cell của spatial index (mirror Python)
// So sánh đã có sẵn bình phương khoảng cách theo player — không tính lại
// Math.hypot cho mỗi lần so sánh trong sort().
const _chunkTaskCompare = (a, b) => a.sortD2 - b.sortD2;

// Palette màu terrain — tạo MỘT LẦN lúc load module, dùng chung mọi chunk.
// Trước đây mỗi lần _terrainBuild chạy lại new 7 Color (mỗi frame trong lúc
// stream) và `new THREE.Color(0x9a9278)` nằm TRONG vòng lặp đỉnh urban>0.7
// (hàng ngàn object rác mỗi chunk). Các hằng này chỉ đọc (copy/lerp ghi vào
// tmp), nên chia sẻ an toàn; JS đơn luồng nên tmp scratch cũng dùng chung.
const _TERRAIN_PALETTE = {
    sand:  new THREE.Color(0xd8c78f),
    grass: new THREE.Color(0x6db84f),  // xanh lá albedo chuẩn (RGB: 109, 184, 79)
    grass2: new THREE.Color(0x5aa842), // xanh đậm hơn chút (RGB: 90, 168, 66)
    dry:   new THREE.Color(0x93904f),
    dry2:  new THREE.Color(0xa89a5c),  // cỏ khô vàng
    rock:  new THREE.Color(0x7d766a),
    dirt:  new THREE.Color(0x8a6b46),
    urban: new THREE.Color(0x9a9278),  // xám đất/bê tông nhẹ
};
const _TERRAIN_TMP_COLOR = new THREE.Color();

// ---- lớp Y (mirror Python) ----
const ROAD_LIFT = 0.12;

const U_KERNEL_R = 3500;
const U_KERNEL_R2 = U_KERNEL_R * U_KERNEL_R;
const YARD_LIFT = 0.02;   // 2 cm — vừa đủ tránh z-fighting, khớp slot/terrain (trước 0.10 = 10 cm => sân lơ lửng, cỏ lọt)
const BUS_AXLE = 0.5;

const ROAD_THICK = 0.55;
// Bán kính dò mặt đường quanh xe. Rộng hơn "width*0.5+2" của
// `_nearestRoad` vì phải dò NHIỀU mặt đường (kể cả mặt thấp hơn) rồi chọn
// theo tính liên tục — không thể chỉ nhìn "cái gần nhất".
const SURFACE_REACH = 34.0;
// NGƯỠNG TIE KHI CHỌN SEGMENT GẦN NHẤT (m²) cho distToCoast / corridorUDist /
// _uNearest. world.json export làm tròn 3 số thập phân => sai số hình học
// ~1e-6 m²; 2 segment KỀ nhau (chung điểm) lệch nhau ít hơn thế coi là BẰNG.
// Ngưỡng 1e-6 cũ nhỏ hơn sai số export => chọn sai segment => cross đổi dấu
// => đất↔biển lật => cao độ lệch 42m (cạnh Phan Rang, đo được 25/6802 điểm).
const SPACE_TIE_EPS = 1e-5;


// =============================================================================
// PHASE 1 — CHẤT LƯỢNG HÌNH HỌC ĐƯỜNG (tương thích roadGraph thật)
// roadGraph (RuntimeRoadGraph / roads.json) có dạng { nodes, segments }:
//   node = { id, x, y, z, ... }   segment = { id, from, to, class, type, ... }
// Lưu ý thiết kế:
//  - KHÔNG dịch chuyển toạ độ node: node dùng chung cho nhiều đoạn; mesh đường
//    và collision box đã dựng theo toạ độ gốc — sửa sau sẽ làm hở/lệch va chạm.
//  - Vì vậy các hàm dưới đây CHẨN ĐOÁN (O(n) hoặc bucket cục bộ) thay vì sửa
//    hình học, và applyPhase1Fixes trả về nguyên roadGraph để main.js dùng tiếp.
// =============================================================================

const JUNCTION_Z_BIAS = 0.01; // 1cm — biên z chống z-fighting tại giao lộ

// Trả mảng { seg, a, b } cho các đoạn có đủ 2 đầu mút hợp lệ.
function _p1SegEnds(roadGraph) {
    const segs = roadGraph?.segments;
    if (!Array.isArray(segs)) return [];
    let nodeMap = roadGraph._nodeMap;
    if (!(nodeMap instanceof Map)) {
        nodeMap = new Map();
        for (const n of (roadGraph.nodes || [])) if (n && n.id !== undefined) nodeMap.set(n.id, n);
    }
    const out = [];
    for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (!s) continue;
        const a = nodeMap.get(s.from);
        const b = nodeMap.get(s.to);
        if (a && b) out.push({ seg: s, a, b });
    }
    return out;
}

// Đếm khúc cua gấp tại node bậc 2 (degree = 2). Không sửa toạ độ.
function _p1CountKinks(ends, kinkThresholdDeg = 15) {
    const adj = new Map(); // nodeId -> [{ x, z } hướng rời node]
    for (const { a, b } of ends) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;
        const ux = dx / len, uz = dz / len;
        let la = adj.get(a.id); if (!la) { la = []; adj.set(a.id, la); }
        la.push({ x: ux, z: uz });
        let lb = adj.get(b.id); if (!lb) { lb = []; adj.set(b.id, lb); }
        lb.push({ x: -ux, z: -uz });
    }
    let count = 0;
    // 2 hướng rời node gần ĐỐI nhau (dot ≈ -1) = đường thẳng. Lệch > ngưỡng = cua gấp.
    const cosLimit = Math.cos(Math.PI - kinkThresholdDeg * Math.PI / 180);
    for (const dirs of adj.values()) {
        if (dirs.length !== 2) continue;
        const d0 = dirs[0], d1 = dirs[1];
        const dot = Math.max(-1, Math.min(1, d0.x * d1.x + d0.z * d1.z));
        if (dot > cosLimit) count++;
    }
    return count;
}

// 1) Biên z chống z-fighting tại giao lộ (dùng khi dựng vertex junction).
function adjustJunctionZCoordinates(vertices, roadHeights) {
    const adjusted = [];
    for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        const roadIdx = Math.floor(i / 3) % roadHeights.length;
        const height = roadHeights[roadIdx] || 0;
        const zBias = (height / SURFACE_REACH) * JUNCTION_Z_BIAS;
        adjusted.push({
            x: v.x,
            y: v.y,
            z: Math.max(0, height + zBias)
        });
    }
    return adjusted;
}

// 2) Phát hiện khúc cua gấp — chẩn đoán, KHÔNG dịch toạ độ (xem chú thích đầu khối).
function correctRoadKinks(roadGraph, kinkThresholdDeg = 15) {
    const ends = Array.isArray(roadGraph) ? [] : _p1SegEnds(roadGraph);
    const kinks = ends.length ? _p1CountKinks(ends, kinkThresholdDeg) : 0;
    const segs = Array.isArray(roadGraph) ? roadGraph : (roadGraph?.segments || []);
    return segs;
}

// 3) Kiểm tra khoảng hở cầu — bucket không gian theo ô 8m (O(n) gần đúng),
//    chỉ so các đoạn có chênh cao > 1m và midpoint cách nhau < minClearance.
function validateBridgeClearance(roadGraph, minClearance = 5.0) {
    const ends = _p1SegEnds(roadGraph);
    const violations = [];
    if (!ends.length) return violations;
    const cell = Math.max(minClearance, 8);
    const buckets = new Map();
    const key = (cx, cz) => cx + ':' + cz;
    const items = [];
    for (let i = 0; i < ends.length; i++) {
        const { seg, a, b } = ends[i];
        const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
        const my = ((a.y || 0) + (b.y || 0)) * 0.5;
        const cx = Math.floor(mx / cell), cz = Math.floor(mz / cell);
        const k = key(cx, cz);
        let arr = buckets.get(k); if (!arr) { arr = []; buckets.set(k, arr); }
        const it = { i, seg, mx, mz, my, cx, cz };
        arr.push(it); items.push(it);
    }
    for (const it of items) {
        for (let ox = -1; ox <= 1 && violations.length < 200; ox++) {
            for (let oz = -1; oz <= 1 && violations.length < 200; oz++) {
                const arr = buckets.get(key(it.cx + ox, it.cz + oz));
                if (!arr) continue;
                for (const o of arr) {
                    if (o.i <= it.i) continue;
                    const heightDiff = Math.abs(it.my - o.my);
                    if (heightDiff <= 1.0) continue;
                    const dx = it.mx - o.mx, dz = it.mz - o.mz;
                    const dist = Math.hypot(dx, dz);
                    if (dist < minClearance) {
                        violations.push({ segmentI: it.i, segmentJ: o.i, heightDiff, closestDist: Math.max(dist, 0.001), recommendedMin: minClearance });
                    }
                }
            }
        }
    }
    return violations;
}

// =============================================================================
// PHASE 1: Áp dụng kiểm tra sau khi roadGraph dựng xong
// =============================================================================

/**
 * Kiểm tra & tối ưu Phase 1 cho roadGraph thật ({nodes, segments} từ/đến).
 * Không dịch toạ độ node/segment — trả về nguyên roadGraph cho main.js dùng tiếp.
 * @param {RuntimeRoadGraph|Object} roadGraph
 * @param {number} [kinkThresholdDeg=15]
 * @returns {RuntimeRoadGraph|Object}
 */
export function applyPhase1Fixes(roadGraph, kinkThresholdDeg = 15) {
    if (!roadGraph || !Array.isArray(roadGraph.segments)) return roadGraph;
    const ends = _p1SegEnds(roadGraph);
    const kinkCount = _p1CountKinks(ends, kinkThresholdDeg);
    let clearanceViolations = 0;
    // Kiểm tra cầu chỉ chạy khi bật cờ debug (tránh tốn CPU lúc khởi động trên máy yếu).
    if (typeof window !== 'undefined' && window.__P1_VALIDATE_BRIDGES__) {
        clearanceViolations = validateBridgeClearance(roadGraph).length;
    }
    if (kinkCount > 0) {
        console.log(`[Phase 1] Road geometry checked: ${ends.length} segments, ${kinkCount} sharp turns (>${kinkThresholdDeg}°)`);
    }
    if (clearanceViolations > 0) {
        console.log(`[Phase 1] Bridge clearance warnings: ${clearanceViolations}`);
    }
    return roadGraph;
}

/**
 * Gắn z-bias cho vertex giao lộ để chống z-fighting.
 * @param {Array} vertices
 * @param {Array} roadHeights
 * @returns {Array}
 */
export function adjustJunctionVertexZ(vertices, roadHeights) {
    return adjustJunctionZCoordinates(vertices, roadHeights);
}

function checkRoadHeightConsistency(roadGraph) {
    const issues = [];
    const ends = _p1SegEnds(roadGraph);
    for (let i = 0; i < ends.length && issues.length < 100; i++) {
        const { seg, a, b } = ends[i];
        const startHeight = a.y || 0;
        const endHeight = b.y || 0;
        const heightDiff = Math.abs(startHeight - endHeight);
        const type = String(seg.type || seg.class || '').toLowerCase();
        if (heightDiff > 0.5 && type !== 'ramp' && type !== 'bridge') {
            issues.push({
                segment: i,
                startHeight,
                endHeight,
                heightDiff,
                type: seg.type || seg.class || 'unknown'
            });
        }
    }
    return issues;
}

// ===== PHASE 1: Kiểm tra chất lượng giao lộ =====
function checkIntersectionGeometry(roadGraph) {
    const issues = [];
    const ends = _p1SegEnds(roadGraph);
    const adj = new Map(); // nodeId -> { node, dirs:[{x,z}], segs:[] }
    for (const { seg, a, b } of ends) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;
        const ux = dx / len, uz = dz / len;
        let la = adj.get(a.id); if (!la) { la = { node: a, dirs: [], segs: [] }; adj.set(a.id, la); }
        la.dirs.push({ x: ux, z: uz }); la.segs.push(seg);
        let lb = adj.get(b.id); if (!lb) { lb = { node: b, dirs: [], segs: [] }; adj.set(b.id, lb); }
        lb.dirs.push({ x: -ux, z: -uz }); lb.segs.push(seg);
    }
    let acute = 0;
    for (const [nodeId, info] of adj) {
        if (info.segs.length < 2) continue;
        // Góc nhọn giữa 2 nhánh rời node: dot > cos(30°) → nguy cơ giao cắt gắt.
        for (let i = 0; i < info.dirs.length && acute < 100; i++) {
            for (let j = i + 1; j < info.dirs.length && acute < 100; j++) {
                const d0 = info.dirs[i], d1 = info.dirs[j];
                const dot = Math.max(-1, Math.min(1, d0.x * d1.x + d0.z * d1.z));
                const angleDeg = Math.acos(dot) * 180 / Math.PI;
                if (angleDeg > 5 && angleDeg < 30) {
                    acute++;
                    issues.push({
                        type: 'acute_angle',
                        node: nodeId,
                        angle: angleDeg.toFixed(1),
                        segmentA: info.segs[i]?.id || 0,
                        segmentB: info.segs[j]?.id || 0
                    });
                }
            }
        }
    }
    return issues;
}

// =============================================================================
// CHẤT LƯỢNG MẶT ĐƯỜNG: vạch kẻ & vật liệu (tham chiếu cho RoadMarkingSystem)
// =============================================================================

function generateRoadMarkings(seg) {
    return {
        segId: seg.id,
        leftMarkings: [],
        rightMarkings: [],
        crosswalkMarkings: seg.type === "crosswalk" ? [] : []
    };
}

function getRoadMaterial(seg) {
    if (seg.class === "expressway" || seg.class === "highway") {
        return { color: 0x5a5a5a, roughness: 0.7, metalness: 0.3 };
    } else if (seg.class === "urban_main" || seg.class === "city_street") {
        return { color: 0x6b6b6b, roughness: 0.8, metalness: 0.1 };
    } else if (seg.class === "residential" || seg.class === "alley") {
        return { color: 0x4a4a4a, roughness: 0.9, metalness: 0.0 };
    }
    return { color: 0x5a5a5a, roughness: 0.8, metalness: 0.2 };
}

// ===== PHASE 1: Hàm khởi tạo chẩn đoán tổng hợp =====
export function initPhase1RoadGeometry(roadGraph) {
    if (!roadGraph || !Array.isArray(roadGraph.segments)) {
        return { kinkCorrectionApplied: false, heightIssuesFound: 0, intersectionIssuesFound: 0, clearanceViolations: 0, totalIssues: 0 };
    }
    applyPhase1Fixes(roadGraph);
    const heightIssues = checkRoadHeightConsistency(roadGraph);
    const intersectionIssues = checkIntersectionGeometry(roadGraph);
    const clearanceViolations = validateBridgeClearance(roadGraph);
    return {
        kinkCorrectionApplied: false,
        heightIssuesFound: heightIssues.length,
        intersectionIssuesFound: intersectionIssues.length,
        clearanceViolations: clearanceViolations.length,
        totalIssues: heightIssues.length + intersectionIssues.length + clearanceViolations.length
    };
}
// MATH — mirror tools/map_generator.py
// =============================================================================
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fract = (v) => v - Math.floor(v);   // phan thuc cua 1
const lerp = (a, b, t) => a + (b - a) * t;

function smoothstep(e0, e1, x) {
    if (e0 === e1) return x < e0 ? 0 : 1;
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

// ===== ĐÈN ĐƯỜNG THEO LOẠI ĐƯỜNG (runtime, không regenerate sector JSON) =====
// Chấm đô thị theo region của 2 đầu đoạn — thay vì_only urban boolean thô.
const _LAMP_REGION_SCORE = {
    URBAN: 1.0, INDUSTRIAL: 0.85, COMMERCIAL: 1.0, SUBURBAN: 0.7,
    COASTAL: 0.35, RURAL: 0.2, RURAL_DESERT: 0.05, MOUNTAIN: 0.05, TUNNEL: 0
};
const _LAMP_OBSTACLE_RADIUS = {
    POLE: 1.8, TREE: 3.2, PINE_TREE: 3.0, PALM_TREE: 3.0, CASUARINA: 3.2,
    BAMBOO: 2.6, CACTUS: 1.6, DRY_BUSH: 1.4, GUARDRAIL: 2.0,
    KM_MARKER: 3.0, HIGHWAY_SIGN: 3.4, TRAFFIC_SIGN: 3.0, BUS_STOP: 3.0
};
function streetLightUrbanScore(a, b, t) {
    const ua = _LAMP_REGION_SCORE[a?.region] ?? 0.2;
    const ub = _LAMP_REGION_SCORE[b?.region] ?? 0.2;
    return lerp(ua, ub, t);
}

// map.js vẽ dải phân cách cho EXPRESSWAY/RAMP; QL/đại lộ >=18m/4 làn cũng có
// dải giữa ở đô thị. Dải 1.6m quá hẹp để dựng cột => chỉ đặt đèn 2 lề ngoài.
function streetLightMedian(seg) {
    if (seg.type === "tunnel" || seg.class === "TUNNEL") return false;
    if (seg.class === "EXPRESSWAY" || seg.class === "RAMP") return true;
    return (seg.width || 12) >= 18 && (seg.lanes || 2) >= 4;
}

// Trả rule ÂM khi đoạn này không nên có đèn. `weight` là hệ số cường độ cho
// pool 6 đèn thật của LightingSystem — KHÔNG thêm PointLight.
function streetLightRule(seg, a, b, t, len) {
    const cls = seg.class || "";
    const u = streetLightUrbanScore(a, b, t);
    const urban = u >= 0.6, semi = u >= 0.3;
    const median = streetLightMedian(seg);
    const both = (bothUrban, bothSemi) => urban ? bothUrban : (semi ? bothSemi : false);

    if (cls === "EXPRESSWAY") {
        return len >= 80 ? { spacing: 55, bothSides: true, shoulder: 6.0, weight: 0.78, cls: "EXPRESSWAY", median } : null;
    }
    if (cls === "RAMP") {
        return len >= 60 ? { spacing: 70, bothSides: true, shoulder: 4.5, weight: 0.62, cls: "EXPRESSWAY", median } : null;
    }
    if (cls === "NATIONAL") {
        if (urban) return { spacing: 40, bothSides: true, shoulder: 3.4, weight: 1.0, cls: "NATIONAL", median };
        if (semi) return { spacing: 58, bothSides: false, shoulder: 4.0, weight: 0.8, cls: "NATIONAL", median };
        // QL1A xuyên đồng: chỉ thắp ở đoạn chạm khu dân cư/bến, không rải đèn giữa ruộng.
        return (a?.region === "RURAL_DESERT" || b?.region === "RURAL_DESERT") ? null
            : { spacing: 88, bothSides: false, shoulder: 4.5, weight: 0.55, cls: "NATIONAL", median };
    }
    if (cls === "ARTERIAL" || cls === "COLLECTOR" || cls === "PROVINCIAL_ROAD" ||
        cls === "COMMERCIAL" || cls === "INDUSTRIAL_ACCESS") {
        if (urban) return { spacing: 40, bothSides: true, shoulder: 3.2, weight: 1.0, cls: "URBAN", median };
        if (semi) return { spacing: 54, bothSides: false, shoulder: 3.6, weight: 0.78, cls: "URBAN", median };
        return cls === "PROVINCIAL_ROAD"
            ? { spacing: 85, bothSides: false, shoulder: 4.2, weight: 0.5, cls: "RURAL", median }
            : null;
    }
    if (cls === "RESIDENTIAL" || cls === "LOCAL" || cls === "STATION_ACCESS" || cls === "SERVICE") {
        if (!semi) return null;
        const dense = cls === "RESIDENTIAL" || cls === "LOCAL";
        return {
            spacing: dense ? 36 : 50,
            bothSides: both(dense, false),
            shoulder: 3.0,
            weight: dense ? 0.85 : 0.6,
            cls: dense ? "RESIDENTIAL" : "URBAN",
            median
        };
    }
    if (cls === "INTER_VILLAGE") {
        return semi ? { spacing: 82, bothSides: false, shoulder: 3.8, weight: 0.45, cls: "RURAL", median } : null;
    }
    // ALLEY / RURAL_LOCAL / AGRICULTURAL / INTERNAL / TUNNEL / unknown:
    // ngõ và đường đồng VN ban đêm phần lớn tối — đừng rải đèn "cho có".
    return null;
}

// Frame-level cache cho fbm/fbmSmall — tránh tính lại cùng (x,z) trong 1 frame
// Cache được clear mỗi frame bởi MapLoader.updateChunks()
let _fbmCache = { x: 0, z: 0, result: 0 };
let _fbmSmallCache = { x: 0, z: 0, result: 0 };

function fbm(x, z) {
    const c = _fbmCache;
    if (c.x === x && c.z === z) return c.result;
    const result = Math.sin(x * 0.000037 + z * 0.000021) * 1.00 +
           Math.sin(x * 0.000091 - z * 0.000073) * 0.55 +
           Math.sin(x * 0.000210 + z * 0.000170) * 0.30 +
           Math.sin(x * 0.000470 - z * 0.000530) * 0.16 +
           Math.sin(x * 0.001130 + z * 0.000970) * 0.08;
    c.x = x; c.z = z; c.result = result;
    return result;
}

function fbmSmall(x, z) {
    const c = _fbmSmallCache;
    if (c.x === x && c.z === z) return c.result;
    const result = Math.sin(x * 0.0113 + z * 0.0091) * 0.6 +
           Math.sin(x * 0.0271 - z * 0.0313) * 0.4;
    c.x = x; c.z = z; c.result = result;
    return result;
}

// =============================================================================
// WORLD — terrain source of truth (đọc từ world.json.terrain)
// =============================================================================
class World {
    constructor(data) {
        this.seaLevel = 0.05;
        this.seaFloor = -11;
        this.coast = [];
        this.corridor = [];
        this.anchors = [];
        this.roadLift = ROAD_LIFT;
        this.yardLift = YARD_LIFT;
        this._accCorridor = new Map();
        this._accCoast = new Map();
        // SONG / HO - mirror Python: khac terrain + render mat nuoc
        const w = data.water || {};
        this.rivers = (w.rivers || []).map(r => ({
            name: r.name, width: r.width || 100,
            poly: (r.poly || []).map(p => [p[0], p[1]])
        }));
        this.lakes = (w.lakes || []).map(l => ({
            name: l.name, x: l.x, z: l.z, rx: l.rx, rz: l.rz, rot: l.rot || 0
        }));
        this._waterAcc = new Map();
        this.load(data);
    }

    load(data) {
        if (!data) return;
        this.seaLevel = typeof data.seaLevel === "number" ? data.seaLevel : 0.05;
        this.seaFloor = typeof data.seaFloor === "number" ? data.seaFloor : -11;
        const t = data.terrain || {};
        this.coast = (t.coast || []).map(p => [p[0], p[1]]);
        // corridor dạng [x, z, u] — u là blend chỉ số anchor (như Python)
        this.corridor = t.corridor || [];
        this.anchors = t.anchors || [];
        // BẢNG u(z) + CÁC BIN MÂU THUẪN do generator export.
        // Không có 2 dòng này thì JS phải TỰ DỰNG LẠI bảng u từ corridor đã
        // làm tròn 1e-8 — tức là 2 bản độc lập của cùng 1 bảng, lệch nhau
        // 2.26m ở u => arid/mountain/urban/uplift lệch theo => cao độ lệch
        // 39.8m => XE BAY/CHÌM. Generator là nguồn duy nhất (luật 3).
        this._uzExported = Array.isArray(t.uz) ? t.uz.map(p => [p[0], p[1]]) : null;
        this._uzAmbigExported = Array.isArray(t.uzAmbig) ? new Set(t.uzAmbig) : null;
        if (typeof t.roadLift === "number") this.roadLift = t.roadLift;
        if (typeof t.yardLift === "number") this.yardLift = t.yardLift;
        // SÂN BẾN — dằn cao độ địa hình về `st.y` (xem setYards/_yardBlend).
        this._yards = [];
        this._buildAccel();
    }

    // ----------------------------------------------------------------------
    // DẰN SÂN BẾN: sân là mặt phẳng tại `st.y + yardLift`, địa hình quanh
    // không tự san nên có thể lấp vào sân hoặc để sân bị nổi. validate() của
    // generator chỉ kiểm node bến, không kiểm toàn bộ diện tích sân.
    // Không cho sân bám địa hình (bến, bay, vạch, nhà ga sẽ lệch nhau); dằn
    // địa hình quanh bến. Bề rộng = sân + 45m vát dốc ra đường nội bộ.
    setYards(stations) {
        const out = [];
        for (const s of (stations || [])) {
            if (s.type !== "BUS_STATION" && s.type !== "MAJOR_BUS_TERMINAL") continue;
            const W = s.w || 180, D = s.d || 130;
            const hx = D / 2, hz = W / 2;
            const blend = 45;
            const rot = s.rot || 0;
            out.push({
                cx: s.x, cz: s.z, y: s.y,
                // P89: cao độ terrain TỰ NHIÊN tại tâm sân — tính 1 LẦN lúc nạp
                // (không phải mỗi truy vấn). Dùng để chốt "sân sai cao độ" đúng
                // bản chất thay vì so với hằng số theo mực nước (xem `_yardBlend`).
                naturalY: this._rawElevationInfo(s.x, s.z).h,
                ca: Math.cos(rot), sa: Math.sin(rot),
                hx: hx, hz: hz, blend: blend,
                r: hypot2(hx, hz) + blend
            });
        }
        this._yards = out;
        return out.length;
    }

    // trả { t, y } nếu (x,z) nằm trong vùng dằn của một bến, ngược lại null.
    // `t` = 1 trong sân, giảm dần về 0 ở mép vát.
    _yardBlend(x, z) {
        const ys = this._yards;
        if (!ys || !ys.length) return null;
        for (let i = 0; i < ys.length; i++) {
            const g = ys[i];
            const dx = x - g.cx, dz = z - g.cz;
            // chặn sớm bằng hình tròn bao quanh (r = hx,hz + blend)
            if (dx > g.r || dx < -g.r || dz > g.r || dz < -g.r) continue;
            // nghịch đảo đúng ma trận `g.rotation.y` của group bến:
            //   x' = lx·cos + lz·sin ;  z' = −lx·sin + lz·cos
            const lx = dx * g.ca - dz * g.sa;
            const lz = dx * g.sa + dz * g.ca;
            const out = Math.max(Math.abs(lx) - g.hx, Math.abs(lz) - g.hz);
            if (out >= g.blend) continue;
            const t = out <= 0 ? 1 : 1 - smoothstep(0, g.blend, out);
            // Safety: limit yard blend if station y differs too much from natural terrain
            // P89: baseline phải là terrain THẬT tại tâm sân (`g.naturalY`, tính 1
            // lần lúc nạp) — KHÔNG phải hằng số `seaLevel + 2.2`. Hằng số đó ⇒
            // MỌI bến ở vùng cao hơn ~17m (Vĩnh Hảo 31.5, Xuân Lộc 31.1, Phan Rí
            // 30.6, Phan Rang 22.7, Cam Ranh 21.7, Dầu Giây 20.2, Nha Trang 19.5)
            // bị coi là "sân sai cao độ" ⇒ sân chỉ dằng 30% ⇒ CỎ MỌC XUYÊN BÊ
            // TÔNG. Đo p89: |st.y − terrain thật| chỉ 0.00–0.77m ⇒ sân KHÔNG sai.
            const naturalY = (typeof g.naturalY === "number") ? g.naturalY : this.seaLevel + 2.2;
            if (Math.abs(g.y - naturalY) > 8) {
                // Station y is likely wrong - limit blend strength
                return { t: t * 0.3, y: g.y };
            }
            return { t: t, y: g.y };
        }
        return null;
    }

    _buildAccel() {
        this._accCorridor.clear();
        this._accCoast.clear();
        for (let i = 0; i < this.corridor.length; i++) {
            const p = this.corridor[i];
            const k = this._cellKey(p[0], p[1]);
            let a = this._accCorridor.get(k);
            if (!a) { a = []; this._accCorridor.set(k, a); }
            a.push(i);
        }
        for (let i = 0; i < this.coast.length; i++) {
            const p = this.coast[i];
            const k = this._cellKey(p[0], p[1]);
            let a = this._accCoast.get(k);
            if (!a) { a = []; this._accCoast.set(k, a); }
            a.push(i);
        }
        // bảng u theo z (bin + median, đơn điệu tăng) — mirror Python._build_u_table()
        // ⚠ _buildUTable() TỰ gán this._uz bên trong và KHÔNG return giá trị.
        // Không được gán lại: `this._uz = this._buildUTable()` sẽ ghi đè bằng
        // undefined và giết bảng u => mọi điểm ngoài "bin mâu thuận" coi u = 0
        // => terrain JS lệch tới 91m so với Python => XE KHÔNG BÁM ĐƯỜNG.
        if (this._uzExported && this._uzExported.length) {
            // generator đã export sẵn bảng u + bin mâu thuận -> DÙNG THẲNG.
            this._uz = this._uzExported;
            this._uzAmbig = this._uzAmbigExported || new Set();
        } else {
            // world.json cũ chưa có `uz` -> dựng lại từ corridor (chỉ để data
            // cũ còn chạy; sau khi generator chạy lại là nhánh này chết).
            this._buildUTable();
        }
        this._buildWaterIndex();
    }

    // index nhanh cho song/ho (cell 4096) — mirror Python._build_water_index
    _buildWaterIndex() {
        this._waterAcc = new Map();
        for (let ri = 0; ri < this.rivers.length; ri++) {
            const poly = this.rivers[ri].poly;
            for (let i = 0; i < poly.length; i++) {
                const k = this._cellKey(poly[i][0], poly[i][1]);
                let a = this._waterAcc.get(k);
                if (!a) { a = []; this._waterAcc.set(k, a); }
                a.push([ri, i]);
            }
        }
        for (let li = 0; li < this.lakes.length; li++) {
            const lk = this.lakes[li];
            const k = this._cellKey(lk.x, lk.z);
            let a = this._waterAcc.get(k);
            if (!a) { a = []; this._waterAcc.set(k, a); }
            a.push([-1, li]);
        }
    }

    // 0 = ngoài nước, 1 = giữa lòng sông/hồ — mirror Python.water_factor
    waterFactor(x, z) {
        if (!this.rivers.length && !this.lakes.length) return 0;
        let best = 0;
        const cx = Math.floor(x / ACC_CELL) + 1048576;
        const cz = Math.floor(z / ACC_CELL) + 1048576;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const arr = this._waterAcc.get((cx + dx) * 2097152 + (cz + dz));
                if (!arr) continue;
                for (const [ri, i] of arr) {
                    if (ri < 0) {
                        const lk = this.lakes[i];
                        const ca = Math.cos(lk.rot), sa = Math.sin(lk.rot);
                        const ox = x - lk.x, oz = z - lk.z;
                        const uu = (ox * ca + oz * sa) / lk.rx;
                        const vv = (-ox * sa + oz * ca) / lk.rz;
                        const r = Math.sqrt(uu * uu + vv * vv);
                        if (r < 1.15) best = Math.max(best, clamp(1.15 - r, 0, 1));
                        continue;
                    }
                    const r = this.rivers[ri];
                    const poly = r.poly;
                    if (i >= poly.length - 1) continue;
                    const a = poly[i], b = poly[i + 1];
                    const dax = b[0] - a[0], daz = b[1] - a[1];
                    const l2 = dax * dax + daz * daz;
                    if (l2 <= 0) continue;
                    const t = clamp(((x - a[0]) * dax + (z - a[1]) * daz) / l2, 0, 1);
                    const ex = x - (a[0] + dax * t), ez = z - (a[1] + daz * t);
                    const d = Math.sqrt(ex * ex + ez * ez);
                    const half = r.width * 0.5;
                    if (d < half * 1.25) best = Math.max(best, clamp(1 - d / (half * 1.15), 0, 1));
                }
            }
        }
        return best;
    }

    _buildUTable(binM = 250) {
        // Median theo bin + đánh dấu bin MÂU THUẬN. KHÔNG ép đơn điệu toàn cục.
        // Cần phần "mâu thuận" vì QL.1 thật đi từ Phan Thiết sang Dầu Giây theo
        // hướng TÂY BẮC (z tăng lại) => z KHÔNG đơn điệu. Ở bin có 2 nhánh
        // corridor, bảng u(z) không quyết định được -> fallback nearest-point.
        // PARITY: bin key PHẢI là Math.floor(z / binM) để KHỚP Python
        // int(math.floor(z / binM)). Dùng trunc (ceil cho số âm) sẽ lệch 1 bin
        // ở vùng z âm (Phan Thiết/Dầu Giây) => terrain lệch tới ~46m.
        const bins = new Map();
        for (const p of this.corridor) {
            const k = Math.floor(p[1] / binM);
            let a = bins.get(k);
            if (!a) { a = []; bins.set(k, a); }
            a.push(p[2]);
        }
        if (bins.size === 0) { this._uz = []; this._uzAmbig = new Set(); return; }
        let loK = Infinity, hiK = -Infinity;
        for (const k of bins.keys()) { if (k < loK) loK = k; if (k > hiK) hiK = k; }
        const table = [];
        const ambig = new Set();
        let last = null;
        for (let k = loK; k <= hiK; k++) {
            const us = bins.get(k);
            let u = null;
            if (us) {
                let loU = Infinity, hiU = -Infinity;
                for (const v of us) { if (v < loU) loU = v; if (v > hiU) hiU = v; }
                if (hiU - loU > 0.6) ambig.add(k);
                us.sort((a, b) => a - b);
                u = us[Math.floor(us.length / 2)];
            } else if (last !== null) {
                // EP TANG DAN DOMAT (xem ghi chu ham): corridor di tu Phu Yen
                // (z=+7042, u=0) xuong HCM (z=-246838, u=30) => u GIAM khi z
                // TANG. Ep `u >= last` se ghim TOAN BO bang o 29.974 => 19/31
                // moc dia ly tra ve "HCM_Core_South" => terrain mat vung: khong
                // nui Deo Ca, khong kho Phan Rang, khong bien Nha Trang
                // (rule 19/20/43). Median tung bin van dung vi corridor la
                // duong 1 chi; bin nhieu nhanh da danh dau `ambig`.
                u = last;
            } else {
                continue;
            }
            table.push([k * binM + binM * 0.5, u]);
            last = u;
        }
        this._uz = table;
        this._uzAmbig = ambig;
    }

    // u theo diem corridor gan nhat, lam tron 3 diem (chong nhay o medial axis)
    _uNearest(x, z) {
        const poly = this.corridor;
        if (poly.length < 2) return 0;
        let best = Infinity, bi = 0;
        const idx = this._accNear(this._accCorridor, x, z, poly.length);
        for (let k = 0; k < idx.length; k++) {
            const i = idx[k];
            if (i >= poly.length - 1) continue;
            const a = poly[i], b = poly[i + 1];
            const dx = b[0] - a[0], dz = b[1] - a[1];
            const l2 = dx * dx + dz * dz;
            if (l2 <= 0) continue;
            const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
            const d2 = (x - (a[0] + dx * t)) ** 2 + (z - (a[1] + dz * t)) ** 2;
            // KHỚP Python _u_nearest: d2-min + tie 1e-6 theo chỉ số (i<bi).
            // Python dùng full-precision, JS dùng corridor export tròn 3dp —
            // d2 đôi khi "min ngược" ở bin mâu thuận (đo được Tan_Thanh:
            // py bi=1120, u=25.5283; JS d2-min thuần bi khác => u=25.5472 =>
            // terrain lệch 0.75m). Tie 1e-6 + chỉ số hồi phát Python chọn ĐÚNG
            // chia bin lưỡng nan (JS probe17.0 đgtest = GAP ok khi thêm tie).
            if (d2 < best - 1e-6 || (Math.abs(d2 - best) <= 1e-6 && i < bi)) {
                best = d2; bi = i;
            }
        }
        let sum = 0, n = 0;
        for (let j = bi - 1; j <= bi + 1; j++) {
            if (j >= 0 && j < poly.length) { sum += poly[j][2]; n++; }
        }
        return n ? sum / n : 0;
    }

    // u = nội suy theo bảng bin-median; bin mâu thuận -> nearest-point
    _uAtZ(z, x) {
        const uz = this._uz;
        if (!uz || uz.length === 0) return 0;
        const kb = Math.floor(z / 250);   // KHỚP Python int(math.floor(z/250))
        if (x !== undefined && this._uzAmbig && this._uzAmbig.has(kb)) {
            return this._uNearest(x, z);
        }
        if (uz.length < 2) return uz[0][1];
        let lo, hi;
        // NGOÀI BIÊN BẢNG: Python trả chỉ số biên (uz[0] nếu z <= uz[0][0],
        // uz[-1] nếu z >= uz[-1][0]) — TUYỆT ĐỐI KHÔNG nội suy ra ngoài bảng.
        // Nội suy ngoài biên dùng SLOPE của 2 điểm biên và KÉO TIẾP tới vô cực:
        // corridor thoát dần khỏi corridor về phía HCM (Long_Thanh → Mien_Dong
        // → Suoi_Tien → HCM_Core_South, u 29.985 → 30) mà vĩ độ corridor này
        // KHÔNG đơn điệu — bin -1000..-1041 không có điểm corridor (z dừng
        // tại -250841) nên cho z z=-260215 (28 km về HCM) nội suy vuô ngoo
        // slope [−250125,29.985]→[−249875,30] (dương nhưng đảo chiều) trả
        // u=29.39 thay vì 29.985 => upscale sai vùng: urban 0.567 thay vì 0.6,
        // uplift 20.64 thay vì 18, mountain 0.216 thay vì 0.15 => terrain lệch
        // 5.6m quanh Long_Thanh (3/6802 điểm map_generator.py --verify-parity). Giữ giống Python:
        // ngoài biên RETURN GIÁ TRỊ biên (không lerp).
        if (z <= uz[0][0]) return uz[0][1];
        if (z >= uz[uz.length - 1][0]) return uz[uz.length - 1][1];
        lo = 0; hi = uz.length - 1;
        while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1;
            if (uz[mid][0] <= z) lo = mid; else hi = mid;
        }
        const z0 = uz[lo][0], u0 = uz[lo][1];
        const z1 = uz[hi][0], u1 = uz[hi][1];
        if (z1 === z0) return u0;
        return lerp(u0, u1, (z - z0) / (z1 - z0));
    }

    // KEY SO (khong phai string): "x,z" ton ~20ns moi lan, day la ham GIOI HAN
    // cua moi truy van terrain (1089 lan/chunk). Key so ~3ns.
    _cellKey(x, z) {
        return (Math.floor(x / ACC_CELL) + 1048576) * 2097152 +
               (Math.floor(z / ACC_CELL) + 1048576);
    }

    // mirror MapGenerator._acc_near(...)
    _accNear(table, x, z, fullLen, want = 48) {
        // BANG NHO (coast 59 diem): quet thang 59 lan BIEN NHIEU hon vie tim
        // trong 169 cell roi fallback. Chi dung index khi bang lon.
        if (fullLen <= 400) {
            const all = new Array(fullLen);
            for (let i = 0; i < fullLen; i++) all[i] = i;
            return all;
        }
        const out = [];
        const cx = Math.floor(x / ACC_CELL) + 1048576;
        const cz = Math.floor(z / ACC_CELL) + 1048576;
        for (let r = 0; r <= 6 && out.length < want; r++) {
            for (let dx = -r; dx <= r; dx++) {
                for (let dz = -r; dz <= r; dz++) {
                    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
                    const a = table.get((cx + dx) * 2097152 + (cz + dz));
                    if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
                }
            }
        }
        if (out.length < want) {
            out.length = 0;
            for (let i = 0; i < fullLen; i++) out.push(i);
        }
        return out;
    }

    // > 0 = đất, < 0 = biển (đất nằm PHẢI hướng nam) — giống Python
    distToCoast(x, z) {
        const poly = this.coast;
        if (poly.length < 2) return 1e6;
        let best = Infinity, bi = 0, bt = 0;
        const idx = this._accNear(this._accCoast, x, z, poly.length);
        for (let k = 0; k < idx.length; k++) {
            const i = idx[k];
            if (i >= poly.length - 1) continue;
            const ax = poly[i][0], az = poly[i][1];
            const bx = poly[i + 1][0], bz = poly[i + 1][1];
            const dx = bx - ax, dz = bz - az;
            const l2 = dx * dx + dz * dz;
            if (l2 <= 0) continue;
            const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
            const cx = ax + dx * t, cz = az + dz * t;
            const d2 = (x - cx) ** 2 + (z - cz) ** 2;
            // tie-break cho 2 segment KỀ nhau CHUNG ĐIỂM bờ (d2 bằng nhau do
            // t=0/t=1 phát sinh từ cùng điểm bờ). Nếu không, cross product 2
            // bên khác dấu => đất↔biển lật nhau => cao độ lệch chục mét.
            // NGƯỠNG 1e-5 m² (7mm): đo được 2 Case thực tế cần ngưỡng chung:
            //   Phan Rang (x=-29932.73): d2_158 − d2_157 = −1.04e-6 m² — phải
            //     coi là TIE và giữ chỉ số nhỏ (158>157) để khớp Python (đất).
            //   Ca_Na (x=-33678.74): d2_228 − d2_227 = −2.33e-5 m² — KHÔNG phải
            //     tie; phải chọn min (228, biển) để khớp Python.
            //   => ngưỡng nằm giữa 1.1e-6 và 2.3e-5; 1e-5 khớp cả 2.
            // Ngưỡng 0.01 (10cm) cũ nuốt Ca_Na; ngưỡng 1e-6 cũ lại nuốt Phan Rang.
            if (d2 < best - SPACE_TIE_EPS ||
                (Math.abs(d2 - best) <= SPACE_TIE_EPS && i < bi)) {
                best = d2; bi = i; bt = t;
            }
        }
        const ax = poly[bi][0], az = poly[bi][1];
        const bx = poly[bi + 1][0], bz = poly[bi + 1][1];
        const dx = bx - ax, dz = bz - az;
        const L = Math.sqrt(dx * dx + dz * dz) || 1;
        const cx = ax + dx * bt, cz = az + dz * bt;
        const cross = (dz * (x - cx) - dx * (z - cz)) / L;
        const d = Math.sqrt(best);
        let sign = cross >= 0 ? 1 : -1;
        // ĐIỂM SÁT BỜ: segment kề nhau CHUNG 1 điểm bờ cho cross NGƯỢC DẤU.
        // Python full precision quyết định d2 micro theo chính segment nó
        // chọn (đo được: x=-33678.73 py=đất / x=-33678.74 py=biển, cách nhau
        // 1cm). JS đọc dữ liệu tròn 3 số thập phân trong world.json nên có
        // lúc thắng segment KHÁC Python => đất↔biển lật => h lệch 34-41m.
        return sign > 0 ? d : -d;
    }

    // -> [u (blend chỉ số anchor), d (khoảng cách tới trục QL1)]
    // P87: u = KERNEL KHÔNG GIAN trên các điểm corridor (Wendland compact-support
    // theo KHOẢNG CÁCH, không theo chỉ số) — mirror Python corridor_u_dist.
    // Bảng u(z) bin-median không biểu diễn được corridor đi 2 lần qua cùng z ⇒
    // terrain cliff 13–19m (đo p85: 30 biên, sâu nhất 19.4m). Kernel theo khoảng
    // cách thì khi điểm tra đổi "đoạn gần nhất" ở trục trung điểm, trọng số
    // chuyển mượt ⇒ u liên tục (bản "u theo đoạn gần nhất" đã thử và bị revert
    // vì nhảy bậc 0.03 ở mỗi ~370m dọc trục).
    corridorUDist(x, z) {
        const poly = this.corridor;
        if (poly.length < 2) return [0, 1e6];
        let best = Infinity, bestIdx = poly.length;   // tie-break mirror Python
        let num = 0, den = 0;
        const idx = this._accNear(this._accCorridor, x, z, poly.length);
        for (let k = 0; k < idx.length; k++) {
            const i = idx[k];
            if (i >= poly.length - 1) continue;
            const ax = poly[i][0], az = poly[i][1];
            const bx = poly[i + 1][0], bz = poly[i + 1][1];
            const dx = bx - ax, dz = bz - az;
            const l2 = dx * dx + dz * dz;
            if (l2 <= 0) continue;
            const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
            const d2 = (x - (ax + dx * t)) ** 2 + (z - (az + dz * t)) ** 2;
            // d2-MIN THUẦN, KHÔNG tie threshold: d corridor NỔI DA trời nên tie
            // KHÔNG lật đất/ biển như bờ; d2 chỉ xác định segment nào gần nhất
            // mà thôi, điểm min — ngưỡng tie 0.01 m² ở đây gây lệch ±3% chi
            // d_corridor ⇒ terrain lệch 0.75m quanh Long_Thanh/Tan_Minh (6
            // điểm map_generator.py --verify-parity đo được 0.06–0.75m). d2-min khớp Python.
            if (d2 < best) {
                best = d2; bestIdx = i;
            }
            if (d2 < U_KERNEL_R2) {
                const w = (1 - d2 / U_KERNEL_R2) ** 2;
                num += w * poly[i][2];
                den += w;
            }
        }
        if (bestIdx >= poly.length) return [this._uAtZ(z, x), Math.sqrt(best)];
        const uTab = this._uAtZ(z, x);
        if (den <= 1e-9) return [uTab, Math.sqrt(best)];
        const uK = num / den;
        const wMix = smoothstep(U_KERNEL_R, U_KERNEL_R / 3, Math.sqrt(best));
        return [uTab + (uK - uTab) * wMix, Math.sqrt(best)];
    }

    // blend liên tục dọc corridor -> REGION KHÔNG PHẢI Ô VUÔNG (rule 19/20)
    regionParams(x, z) {
        return this.regionParamsWithCoast(x, z, this.distToCoast(x, z));
    }

    // regionParams nhưng tái dùng khoảng cách bờ đã tính (tiết kiệm 1 lượt quét)
    regionParamsWithCoast(x, z, dCoast) {
        const [u, d] = this.corridorUDist(x, z);
        const n = Math.max(1, this.anchors.length - 1);
        const i = clamp(Math.floor(u), 0, n);
        const j = Math.min(i + 1, this.anchors.length - 1);
        // smoothstep => tham số vùng chuyển tiếp MƯỢT, không kẹp tại anchor
        // (linear blend tạo vách đất dốc 40% ngay tại anchor) — mirror Python
        const t = smoothstep(0, 1, clamp(u - i, 0, 1));
        const A = this.anchors[i] || {}, B = this.anchors[j] || {};
        const p = {
            uplift: lerp(A.uplift || 0, B.uplift || 0, t),
            density: lerp(A.density || 0, B.density || 0, t),
            urban: lerp(A.urban || 0, B.urban || 0, t),
            arid: lerp(A.arid || 0, B.arid || 0, t),
            mountain: lerp(A.mountain || 0, B.mountain || 0, t),
            coastal: lerp(A.coastal || 0, B.coastal || 0, t),
            forest: lerp(A.forest || 0, B.forest || 0, t)
        };
        p.inland = Math.max(0, dCoast);
        p.d_corridor = d;
        p.u = u;
        p.nearest = (t < 0.5 ? A : B).name || "";
        p.size = (t < 0.5 ? A : B).size || "none";
        return p;
    }

    // NGUỒN HEIGHT DUY NHẤT — copy y hệt MapGenerator.get_elevation()
    getElevation(x, z) {
        return this.getElevationInfo(x, z).h;
    }

    // Cùng công thức, trả kèm thông tin dùng cho màu terrain (1 lần quét
    // corridor/coast thay vì 2 — quan trọng trên máy yếu).
    getElevationInfo(x, z) {
        // dằn sân bến phải tính TRƯỚC mọi nhánh return sớm bên dưới
        const yf = this._yardBlend(x, z);
        const r = this._rawElevationInfo(x, z);
        const h = yf ? lerp(r.h, yf.y, yf.t) : r.h;
        // Clamp CHỈ ở nhánh không phải biển — nhánh biển (`d <= 0`) giữ nguyên
        // như bản cũ (Python `get_elevation` trả thẳng SEA_FLOOR + fbm, KHÔNG
        // clamp): clamp cả nhánh biển ⇒ JS -11 vs Python -18.4 ⇒ parity lệch
        // 7.38m (đo p90: 365/6432 điểm lệch).
        return { h: (r.d > 0) ? clamp(h, this.seaFloor, 600) : h, d: r.d, p: r.p };
    }

    // Terrain THÔ — CHƯA dằn sân bến. Tách riêng (P89) để `_yardBlend` lấy được
    // cao độ tự nhiên tại tâm sân mà KHÔNG đệ quy (gọi lại getElevationInfo sẽ
    // quay lại _yardBlend).
    _rawElevationInfo(x, z) {
        const dCoast = this.distToCoast(x, z);
        if (dCoast <= 0) {
            const hb = this.seaFloor + 4.0 * fbm(x, z) * 0.5 + Math.max(-4.0, dCoast * 0.05);
            return { h: hb, d: dCoast, p: null };
        }
        const p = this.regionParamsWithCoast(x, z, dCoast);

        const coastalRamp = smoothstep(0, 700, dCoast) * 2.2;
        const inlandGain = smoothstep(0, 26000, p.inland);
        let regional = p.uplift * (0.35 + 0.65 * inlandGain);

        // massif núi: sóng RỘNG + biên độ CHẶN (fbm biên ±2.09 nên phải clamp)
        // — mirror Python, nếu không đường qua Đèo Cả dốc 40% và xe bay
        if (p.mountain > 0.02) {
            const fb = clamp(fbm(x * 0.30, z * 0.30), -1, 1);
            regional += p.mountain * 150.0 * (0.55 + 0.45 * fb);
        }

        const dCorr = p.d_corridor;
        const flatten = smoothstep(2600, 450, dCorr);
        const roadLift = p.mountain * 62.0 * (1 - smoothstep(600, 1800, dCorr));
        regional = regional * (1 - flatten * 0.94) + roadLift;

        // noise địa hình TẮT gần đường (mirror Python): đường phẳng, xe không rung
        const detail = fbm(x, z) * (5.0 + regional * 0.05);
        let micro = fbmSmall(x, z) * (0.35 + regional * 0.012);
        micro *= (1 - flatten * 0.99);

        const h = (this.seaLevel + coastalRamp + regional +
                   detail * (1 - flatten * 0.985) + micro);
        // KHAAC LANG SONG/HO (mirror Python): ham xuong muc nuoc
        const wf = this.waterFactor(x, z);
        if (wf > 0) {
            const bed = this.seaLevel - 0.2 - 1.6 * wf;
            return { h: lerp(h, bed, clamp(wf * 1.35, 0, 1)), d: dCoast, p };
        }
        return { h, d: dCoast, p };
    }
}

// =============================================================================
// MATERIALS / GEOMETRY SHARED (pooling — không tạo material mỗi chunk)
// =============================================================================
function makeMaterials() {
    // side: DoubleSide cho mặt đường: quad dựng từ hình học thủ công, winding có
    // thể ngược ở vài đoạn — DoubleSide đảm bảo mặt đường LUÔN nhìn thấy từ trên.
    const roadSide = THREE.DoubleSide;
    const mats = {
        asphalt: new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.92, side: roadSide }),
        asphaltOld: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.95, side: roadSide }),
        highway: new THREE.MeshStandardMaterial({ color: 0x333338, roughness: 0.9, side: roadSide }),
        median: new THREE.MeshLambertMaterial({ color: 0x9a9a8a, side: roadSide }),
        shoulder: new THREE.MeshLambertMaterial({ color: 0x6b6558, side: roadSide }),
        laneLine: new THREE.MeshLambertMaterial({ color: 0xf0ead0, side: roadSide }),
        // sân bến nằm trên sườn nên có cả mặt dưới; `FrontSide` làm mất
    // mặt khi nhìn từ dưới (và làm lộ tam giac nguoc chieu, P58).
    concrete: new THREE.MeshLambertMaterial({ color: 0x8a8a86, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8.0, polygonOffsetUnits: -16.0 }),
        dirt: new THREE.MeshLambertMaterial({ color: 0x6b5540 }),
        tunnel: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.95, side: roadSide }),
        tunnelShell: new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.98, side: THREE.BackSide }),
        tunnelPortal: new THREE.MeshStandardMaterial({ color: 0x555a60, roughness: 0.9 }),
        water: new THREE.MeshStandardMaterial({ color: 0x1b4a63, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.86 }),
        sand: new THREE.MeshLambertMaterial({ color: 0xcbb98a }),
        // dùng chung cho InstancedMesh (màu từng instance đi qua instanceColor)
        bldBody: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        bldRoof: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        roadMajor: new THREE.MeshLambertMaterial({ color: 0x33363a, side: roadSide }),
        roadMinor: new THREE.MeshLambertMaterial({ color: 0x5c5a55, side: roadSide }),
        roadHighway: new THREE.MeshLambertMaterial({ color: 0x2f2f34, side: roadSide }),
        roadLocal: new THREE.MeshLambertMaterial({ color: 0x6b5540, side: roadSide }),
        sidewalk: new THREE.MeshLambertMaterial({ color: 0x9a9a92, side: roadSide }),
        lamp: new THREE.MeshStandardMaterial({ color: 0xfff2c0, roughness: 0.4, emissive: 0x554400, emissiveIntensity: 0.4 }),
        // bang hieu cua hang (instanceColor) + mai hien
        sign: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        awning: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        windowBand: new THREE.MeshLambertMaterial({ color: 0x2b3a4a }),
        fence: new THREE.MeshLambertMaterial({ color: 0xbfb9ab }),
        balcony: new THREE.MeshLambertMaterial({ color: 0xd8d2c4 }),
        // gộp mọi chi tiết nhà vào MỘT InstancedMesh (cửa sổ / cửa cuốn /
        // kính trượt / cửa sổ cầu thang / rào / ban công / hiên gỗ / nhà phụ)
        // => 1 draw call thay vì 7, màu phân biệt qua instanceColor.
        bldTrim: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        waterDepth: new THREE.MeshStandardMaterial({
            vertexColors: true, roughness: 0.18, metalness: 0.12,
            transparent: true, opacity: 0.88, side: THREE.DoubleSide
        }),
        grass: new THREE.MeshLambertMaterial({ color: 0x4a7a3a }),
        rock: new THREE.MeshLambertMaterial({ color: 0x7a7468 }),
        trunk: new THREE.MeshLambertMaterial({ color: 0x4a3524 }),
        leaves: new THREE.MeshLambertMaterial({ color: 0x2f6b32 }),
        palmLeaf: new THREE.MeshLambertMaterial({ color: 0x3f8a3a }),
        bamboo: new THREE.MeshLambertMaterial({ color: 0x7f9b3a }),
        dryBush: new THREE.MeshLambertMaterial({ color: 0x8a8348 }),
        cactus: new THREE.MeshLambertMaterial({ color: 0x4d7a4a }),
        pole: new THREE.MeshLambertMaterial({ color: 0x6b5b4a }),
        wire: new THREE.MeshLambertMaterial({ color: 0x2a2a2a }),
        rice: new THREE.MeshLambertMaterial({ color: 0x86a83c }),
        dryField: new THREE.MeshLambertMaterial({ color: 0xa8924c }),
        glass: new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.15, metalness: 0.5, transparent: true, opacity: 0.55 }),
        wall: new THREE.MeshLambertMaterial({ color: 0xe6e2d8 }),
        roof: new THREE.MeshLambertMaterial({ color: 0x3f5f7a }),
        metal: new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.45, metalness: 0.5 }),
        paintWhite: new THREE.MeshLambertMaterial({ color: 0xf5f2e6 }),
        fuel: new THREE.MeshLambertMaterial({ color: 0xd8d8d4 }),
        fuelBrandA: new THREE.MeshLambertMaterial({ color: 0x1f6fb2 }),
        fuelBrandB: new THREE.MeshLambertMaterial({ color: 0xb22222 })
    };
    // Đêm vẫn nhận diện được màu asphalt/cỏ/nhà mà KHÔNG nâng ambient/exposure.
    // Material phát sáng sẵn (bóng đèn) được applyNightColorFloor() tự bỏ qua.
    for (const m of Object.values(mats)) applyNightColorFloor(m);
    return mats;
}

// ---------------------------------------------------------------------------
// BIT CHI TIẾT NHÀ — PHẢI GIỐNG HỆT `HOUSE_DETAIL` trong tools/map_generator.py.
// Đổi thứ tự ở một bên là đổi toàn bộ hình nhà ở bên kia.
const H_WING = 1, H_ROLLER = 2, H_SLIDING = 4, H_GATE = 8, H_BALCONY = 16,
    H_AWNING = 32, H_PORCH = 64, H_OVERHANG = 128, H_STILT = 256,
    H_SETBACK2 = 512, H_STAIRWIN = 1024, H_PARAPET = 2048, H_SHEDJOIN = 4096,
    H_VONG = 8192;   // võng phơi lưới ven QL1 — phải khớp HOUSE_DETAIL generator
const H_STILT_LIFT = 0.95;   // khoảng không dưới nhà sàn (m)
const H_FLOOR_H = 3.15;      // chiều cao 1 tầng (m) — phải khớp FLOOR_H
const H_SHED_SLOPE = 0.30;   // rad, mái đơn (mái tôn)

function makeGeometries() {
    return {
        unitBox: new THREE.BoxGeometry(1, 1, 1),
        roofPyramid: new THREE.ConeGeometry(0.72, 1, 4),
        trunk: new THREE.CylinderGeometry(0.22, 0.34, 1, 5),
        canopy: new THREE.SphereGeometry(1, 7, 6),
        pine: new THREE.ConeGeometry(1, 1, 6),
        palmTrunk: new THREE.CylinderGeometry(0.16, 0.24, 1, 5),
        palmLeaf: new THREE.ConeGeometry(1, 1, 5),
        bamboo: new THREE.CylinderGeometry(0.09, 0.11, 1, 5),
        bush: new THREE.IcosahedronGeometry(1, 0),
        cactus: new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.3, 1.1, 3, 6) : new THREE.CylinderGeometry(0.3, 0.3, 1.4, 6),
        pole: new THREE.CylinderGeometry(0.12, 0.16, 1, 5),
        poleArm: new THREE.BoxGeometry(1, 0.12, 0.12),
        field: new THREE.BoxGeometry(1, 1, 1),
        tunnelBox: new THREE.BoxGeometry(1, 1, 1)
    };
}

// =============================================================================
// GEOMETRY BUILDER — gom quad theo class (thay vì 1 mesh / segment)
// =============================================================================
class MeshAccum {
    constructor() { this.pos = []; this.idx = []; this.n = 0; }
    // tam giac thu hai PHAI LA (a, c, d), khong phai (b, d, c).
    // (b,d,c) nguoc chieu voi (a,b,c) ⇒ mot tam giac huong len mot tam giac
    // huong xuong ⇒ normal trung binh ~0 (do duoc: 4 dinh san be, 1 len,
    // 1 xuong, trung binh 0) va mat tam giac bi CULL tren vat lieu
    // `FrontSide`. Duong mat BAN DUOC che vi dung `DoubleSide`, nen loi nay
    // ton tai ma khong ai thay; san be thi `FrontSide` nen no lo ra ngay.
    quad(a, b, c, d) {
        const base = this.n;
        this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
        this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        this.n += 4;
    }
    // cung loi chieu kim nhu `quad` — tam giac (a,b,d) va (b,c,d).
    strip(a, b, c, d) {
        const base = this.n;
        this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
        this.idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
        this.n += 4;
    }
    // Triangle fan cho polygon đã clip (3..8 đỉnh).
    // CHUẨN HOÁ CHIỀU KIM. Fan `(p0, pi, pi+1)` lấy chiều kim từ input,
    // nên polygon đi vào sai chiều là mặt nằm SẮP. Đo được trong game:
    //     MINOR 1 | MAJOR 1 | __LINE__ 1        (đúng)
    //     __JUNCTION__MINOR -0.99 | __JUNCTION__MAJOR -0.98
    //     __SIDEWALK__ -1 | __STOPLINE__ -0.2   (sai)
    // Mặt giao lỡ (convex hull) vừa là mảng to nhất vừa nằm giữa đường ⇒ đó
    // là thứ nhìn thấy "mảng tối" trong ảnh.
    // Dấu hiệu: ap dụng trên mặt đường ĐÃ đúng — 4 đỉnh (0,hw) (L,hw)
    // (L,-hw) (0,-hw) cho normal Y = +1 và shoelace = -4·L·hw (ÂM).
    // ⇒ âm là hướng lên; ≥ 0 thì đảo danh sách.
    poly(points) {
        const n = points.length;
        if (n < 3) return;
        let sh = 0;
        for (let i = 0; i < n; i++) {
            const a = points[i], b = points[(i + 1) % n];
            sh += a[0] * b[2] - b[0] * a[2];
        }
        const base = this.n;
        if (sh < 0) {
            for (const p of points) this.pos.push(p[0], p[1], p[2]);
        } else {
            for (let i = n - 1; i >= 0; i--) {
                const p = points[i];
                this.pos.push(p[0], p[1], p[2]);
            }
        }
        for (let i = 1; i < n - 1; i++) this.idx.push(base, base + i, base + i + 1);
        this.n += n;
    }

    // /P51 — VÁY BÊN (+ MẶT ĐÁY): biến mặt phẳng thành KHỐI có thân.
    // `bottoms[i]` = cao độ đáy của đỉnh i: bình thường là mặt đất (váy
    // chạm tận đất, không lơ lửng); cầu vượt thì `y - ROAD_THICK` và có
    // mặt đáy để nhìn được từ dưới lên.
    // `bottoms` có thể kèm THỨ TƯ thứ nhất = độ lệch nghiêng ra ngoài
    // (m). Đường thật có **đối đất** (nền đắp nghiêng), không có tường đứng
    // 3m; váy thẳng đứng giữa hai đường song song tạo "hẻm tối" — đo được
    // 3.3× số tam giác mặt đường là mảng tối chồng lên nhau trong ảnh.
    // `outOff` = GIỚI HẠN độ lệch ra ngoài (m). Độ lệch THẬT tính theo TỪNG
    // đỉnh = chiều sâu váy tại đỉnh đó (taluy 45°), chặn trên bởi `outOff`.
    // Vì sao: bản trước dùng MỘT `outOff` cho cả 4 đỉnh, nên đoạn nửa đắp 8m
    // nửa đào 0.3m bị đẩy cả hai bên ra 8m — bên đào (váy 0.3m) thành doi đất
    // rộng 8m vô nghĩa. Taluy thật rộng đúng bằng chiều cao nền đắp.
    skirt(points, bottoms, withBottom, outOff) {
        const n = points.length;
        if (n < 3) return;
        const base = this.n;
        // tâm hình học để tính hướng ra ngoài
        let mx = 0, mz = 0;
        for (let i = 0; i < n; i++) { mx += points[i][0]; mz += points[i][2]; }
        mx /= n; mz /= n;
        for (let i = 0; i < n; i++) {
            const p = points[i];
            const b = bottoms[i];
            const off = outOff
                ? Math.min(Math.max(0, p[1] - b), outOff)
                : 0;
            if (off > 0.02) {
                const dx = p[0] - mx, dz = p[2] - mz;
                const L = hypot2(dx, dz) || 1;
                this.pos.push(p[0], p[1], p[2]);                 // 2i    trên
                this.pos.push(p[0] + dx / L * off, b, p[2] + dz / L * off);
            } else {
                this.pos.push(p[0], p[1], p[2]);        // 2i    trên
                this.pos.push(p[0], bottoms[i], p[2]);  // 2i+1  dưới
            }
        }
        for (let i = 0; i < n; i++) {
            const a = base + i * 2;
            const b = base + i * 2 + 1;
            const c = base + ((i + 1) % n) * 2;
            const d = base + ((i + 1) % n) * 2 + 1;
            this.idx.push(a, c, d, a, d, b);
        }
        this.n += n * 2;
        if (!withBottom) return;
        const bb = this.n;
        for (let i = 0; i < n; i++) this.pos.push(points[i][0], bottoms[i], points[i][2]);
        for (let i = 1; i < n - 1; i++) this.idx.push(bb, bb + i + 1, bb + i);
        this.n += n;
    }
    get empty() { return this.n === 0; }
    build(material, name) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
        g.setIndex(this.idx);
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, material);
        m.name = name || "";
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        return m;
    }
}

// ---------------------------------------------------------------------------
// GIAO LỠ — HÌNH HỌC THẬT (rule 12/13/6)
// VẤN ĐỀ: nếu chỉ vẽ quad từng đoạn, tại ngã giao 2 mặt đường CHỒNG LÊN NHAU
// cùng một cao độ => z-fighting lung tung, mép đường cắt ngang, vạch sơn của
// đường này nằm trên mặt đường kia. Đó chính là rule 13 cấm.
// CÁCH SỬA (giống hệt cách dựng giao lộ trong engine đường thật):
//   1. Mỗi node >= 3 nhánh = 1 GIAO LỠ có polygon riêng.
//   2. Polygon = CONVEX HULL của 4 miệng đường (2 đỉnh mỗi nhánh).
//   3. Mỗi nhánh được CẮT LÙI tới chỗ trục đường thoát khỏi hull  => 3 mảnh
//      (polygon giao lỡ + đoạn trước + đoạn sau) lát kín, KHÔNG chồng.
//   4. Vạch giữa đường/vỉa hè/median/lan can cũng cắt đúng theo trim đó.
//   5. Vạch dừng (stop line) cho nhánh nhỏ hơn đường ưu tiên.
// DÙNG HÀM này cho mọi ngã giao, kể cả bán kính 100m — không có ngoại lệ.
// ---------------------------------------------------------------------------

// CHỐT BO convex hull (monotone chain). Mỗi điểm là [x, z, y] — GIỮ y để
// cao độ mặt đường liền mạch, không bị võ ở sườn dốc.
function convexHull3(pts) {
    if (pts.length < 3) return pts.slice();
    const p = pts.slice().sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const pt of p) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
        lower.push(pt);
    }
    const upper = [];
    for (let i = p.length - 1; i >= 0; i--) {
        const pt = p[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
        upper.push(pt);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
}

// Khoảng cách từ (ox,oz) theo hướng (dx,dz) tới ra khỏi đa giác CONVEX.
// Trả về Infinity nếu hướng không bao giờ thoát (đa giác bị vô hạn — không
// xảy ra với hull hữu hạn) — nhưng chặn cho an toàn.
function rayExitDist(poly, ox, oz, dx, dz) {
    let best = Infinity;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        // phương trình cạnh: nong · (P - A) = 0, nong = (ez, -ex) hướng vào trong
        const nx = ez, nz = -ex;
        const denom = nx * dx + nz * dz;
        if (Math.abs(denom) < 1e-9) continue;          // ray song song canh
        const t = (nx * (ox - a[0]) + nz * (oz - a[1])) / denom;
        if (t <= 1e-6) continue;
        // giao diem phai nam tren canh (nằm giữa A va B)
        const hx = ox + dx * t, hz = oz + dz * t;
        const seg = (hx - a[0]) * ex + (hz - a[1]) * ez;
        const len2 = ex * ex + ez * ez;
        if (len2 < 1e-9) continue;
        if (seg < -0.001 || seg > len2 + 0.001) continue;
        if (t < best) best = t;
    }
    return best;
}

// Cắt bỏ CÁNH HULL thừa rồi dùng chính 4 đỉnh miệng đường làm đa giác
// giao lỡ. Nhờ vậy 3 mảnh (polygon giao lỡ + đoạn trước + đoạn sau) lát kín
// chính xác tới từng đỉnh — không có khe hở, không có vết chồng.
// ⚠ ĐỈNH NODE PHẢI ĐƯỢC GIỮ. Khi cả 3+ nhánh nằm trong một nón < 180°,
// convex hull của các miệng đường KHÔNG chứa node => đa giác lệch hẳn sang
// một bên, node rơi ra ngoài, sàn giao lỡ hụt lỗ (đo được 17.9% lỗ ở các
// giao lỡ dạng nón). Vì vậy node được coi như một "miệng" thứ 0 và luôn giữ.
// Ký hiệu: hull là vòng đa giác; giữ cạnh nếu HAI đầu đều là miệng (kể cả
// node) -> các cạnh thừa bị gộp lại thành đường thẳng nối 2 miệng kề nhau,
// đúng hình dạng sàn giao lỡ thật.
function trimByMouths(hull, branches, n) {
    const N = hull.length;
    if (N < 3 || branches.length < 3) return null;

    const EPS = 0.06;
    const isMouth = new Array(N).fill(false);
    // 0) chính node
    for (let i = 0; i < N; i++) {
        if (Math.abs(hull[i][0] - n.x) < EPS && Math.abs(hull[i][1] - n.z) < EPS) {
            isMouth[i] = true;
            break;
        }
    }
    // 1) 4 miệng đường
    for (let i = 0; i < N; i++) {
        for (const b of branches) {
            const nx = -b.dz, nz = b.dx;
            for (const s of [-1, 1]) {
                const mx = n.x + b.dx * b.trim + nx * b.hw * s;
                const mz = n.z + b.dz * b.trim + nz * b.hw * s;
                if (Math.abs(mx - hull[i][0]) < EPS && Math.abs(mz - hull[i][1]) < EPS) {
                    isMouth[i] = true; break;
                }
            }
            if (isMouth[i]) break;
        }
    }
    if (!isMouth.some(Boolean)) return null;

    // giữ đỉnh nằm giữa 2 miệng kề nhau; nếu cả 2 đầu cạnh đều là miệng thì
    // giữ cả 2 (giữ liên tục, không sinh cạnh nối qua đỉnh thừa)
    const keep = new Array(N).fill(false);
    for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        if (isMouth[i] && isMouth[j]) { keep[i] = true; keep[j] = true; continue; }
        if (isMouth[i] || isMouth[j]) { keep[isMouth[i] ? i : j] = true; }
    }
    if (!keep.some(Boolean)) return null;

    let out = [];
    for (let i = 0; i < N; i++) if (keep[i]) out.push(hull[i]);
    if (out.length < 3) return null;

    // đảo chiều về CCW (chuẩn cho rayExitDist)
    let area = 0;
    for (let i = 0; i < out.length; i++) {
        const a = out[i], b = out[(i + 1) % out.length];
        area += a[0] * b[1] - b[0] * a[1];
    }
    if (area < 0) out.reverse();

    // ⚠ BẢO ĐẢM CHỨA NODE. Gộp cạnh hull thành đường thẳng (bước trên) có
    // thể cắt mất chính node khi các nhánh nằm trong nón hẹp: đo được 16
    // giao lỡ node nằm NGOÀI sàn của nó => lỗ 17% trong sàn giao lỡ.
    // Cách sửa: thấy node lọt ra là thêm node vào đa giác (hình lồi vẫn lồi,
    // chỉ nới ra, không phá kính lát 3 mảnh).
    if (!pointInConvex(out, n.x, n.z)) {
        out = convexHull3(out.concat([[n.x, n.z, n.y]]));
        if (out.length < 3) return null;
    }
    return out;
}

// Điểm có nằm trong đa giác LỒI (CCW) không.
function pointInConvex(poly, px, pz) {
    const n = poly.length;
    if (n < 3) return false;
    let pos = 0, neg = 0;
    for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const cr = (b[0] - a[0]) * (pz - a[1]) - (b[1] - a[1]) * (px - a[0]);
        if (cr > 1e-6) pos++;
        else if (cr < -1e-6) neg++;
    }
    return pos === 0 || neg === 0;
}

// clip polygon (Sutherland–Hodgman) vào hình chữ nhật chunk
function clipRect(poly, minX, maxX, minZ, maxZ) {
    const planes = [
        (p) => p[0] - minX, (p) => maxX - p[0],
        (p) => p[1] - minZ, (p) => maxZ - p[1]
    ];
    let out = poly;
    for (let k = 0; k < 4 && out.length >= 3; k++) {
        const f = planes[k];
        const next = [];
        for (let i = 0; i < out.length; i++) {
            const cur = out[i], prv = out[(i + out.length - 1) % out.length];
            const dc = f(cur), dp = f(prv);
            if (dc >= 0) {
                if (dp < 0) {
                    const t = dp / (dp - dc);
                    next.push([prv[0] + (cur[0] - prv[0]) * t, prv[1] + (cur[1] - prv[1]) * t]);
                }
                next.push(cur);
            } else if (dp >= 0) {
                const t = dp / (dp - dc);
                next.push([prv[0] + (cur[0] - prv[0]) * t, prv[1] + (cur[1] - prv[1]) * t]);
            }
        }
        out = next;
    }
    return out;
}

// =============================================================================
// BIỂN QUẢNG CÁO — texture + material DÙNG CHUNG (load ĐÚNG 1 LẦN)
// Ảnh: assets/other/bien-busdrivevn.png (PNG 1196x896, RGBA, tỷ lệ 4:3)
// Tên file KHÔNG chứa từ khoá quảng cáo (adblock chặn "quangcao"/"ad-*" -> texture 404).
// Vì sao dùng chung: 1 texture 2MB × N biển = ngốn VRAM; 1 material =
// 1 shader program, ít draw call. Fallback Canvas nếu ảnh lỗi.
// =============================================================================
const AD_TEXTURE_PATH = "assets/other/signboard.png";
const AD_ASPECT = 1196 / 896;         // tỷ lệ ảnh thật (đo từ file)
let _adMat = null;                   // material dùng chung
let _adTex = null;                   // texture dùng chung
let _adFallbackTex = null;

function makeAdFallbackTexture() {
    // Chỉ dùng khi ảnh thật hỏng. Cùng tỷ lệ 4:3 với ảnh thật.
    const cv = document.createElement("canvas");
    cv.width = 800; cv.height = 600;
    const c = cv.getContext("2d");
    const grad = c.createLinearGradient(0, 0, 0, 600);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(1, "#1e3a5f");
    c.fillStyle = grad; c.fillRect(0, 0, 800, 600);
    c.strokeStyle = "#f7c948"; c.lineWidth = 8;
    c.strokeRect(14, 14, 772, 572);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#3b82f6";
    c.font = "bold 74px Arial, sans-serif";
    c.fillText("BUSDRIVEVN", 400, 230);
    c.font = "28px Arial, sans-serif";
    c.fillStyle = "#94a3b8";
    c.fillText("Mô phỏng lái xe khách Việt Nam", 400, 320);
    c.fillText("Phú Yên ↔ BX Miền Đông / Miền Tây  ·  QL1A", 400, 362);
    c.fillStyle = "#f7c948";
    c.font = "bold 22px Arial, sans-serif";
    c.fillText("PentiumStudio - Code. Create. Play.", 400, 430);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Lấy (và tạo 1 lần duy nhất) material cho mặt biển quảng cáo.
 * @param {(ok:boolean)=>void} [onReady] callback báo ảnh thật load xong
 */
function getBillboardAdMaterial(onReady) {
    if (_adMat) { if (onReady) onReady(true); return _adMat; }

    // Material tạo TRƯỚC, gán texture sau (TextureLoader là async).
    _adMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.42, metalness: 0.0,
    });
    applyNightColorFloor(_adMat);
    _adMat.name = "billboard_ad";

    const loader = new THREE.TextureLoader();
    loader.load(AD_TEXTURE_PATH,
        (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.anisotropy = 2;      // góc nhìn thấp: ảnh không bị vỡ pixel
            tex.needsUpdate = true;
            _adTex = tex;
            _adMat.map = tex;
            _adMat.needsUpdate = true;
            console.log(`[Billboard] Đã nạp texture quảng cáo: ${AD_TEXTURE_PATH}`);
            if (onReady) onReady(true);
        },
        undefined,
        () => {
            console.warn(`[Billboard] KHÔNG nạp được ${AD_TEXTURE_PATH} — dùng texture dự phòng.`);
            if (!_adFallbackTex) _adFallbackTex = makeAdFallbackTexture();
            _adMat.map = _adFallbackTex;
            _adMat.needsUpdate = true;
            if (onReady) onReady(false);
        }
    );
    return _adMat;
}

/** Giải phóng texture/material biển QC (gọi khi map dispose) */
function disposeBillboardAdMaterial() {
    if (_adTex) { _adTex.dispose(); _adTex = null; }
    if (_adFallbackTex) { _adFallbackTex.dispose(); _adFallbackTex = null; }
    if (_adMat) { _adMat.dispose(); _adMat = null; }
}

// =============================================================================
// MAPLOADER — contract class cho main.js
// =============================================================================
export class MapLoader {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.group.name = "map";
        if (scene) scene.add(this.group);

        this.roadGroup = new THREE.Group(); this.roadGroup.name = "roads";
        this.chunkRoot = new THREE.Group(); this.chunkRoot.name = "chunks";
        this.stationGroup = new THREE.Group(); this.stationGroup.name = "stations";
        this.group.add(this.roadGroup, this.stationGroup, this.chunkRoot);
        // 4 root này đứng yên suốt phiên chơi. Đóng băng từ đầu để renderer không
        // recompose chúng mỗi frame (con mới được freeze riêng lúc build xong).
        this.freezeStaticMeshes(this.group);

        this.world = null;
        this.roadGraph = null;
        this.stationsData = [];
        this.csgtCheckpoints = [];   // chốt CSGT thật trong thế giới (xem _addCsgtCheckpoint)
        this.worldData = null;
        this.spawn = null;

        this.loadedChunks = new Map();
        this.inProgress = new Set();
        this.loadQueue = [];
        this._buildQueue = [];   // hang cho dang chunk (fix dong bang build dong bo)
        // Sắp xếp lại hàng build: chỉ khi có task mới / player đi đủ xa / quá
        // 500ms. Trước đây sort MỖI FRAME (60 lần/s) dù hàng thường rỗng hoặc
        // có 1-2 task — phí CPU vô ích trên Pentium N5000. Ưu tiên build trễ
        // tối đa 0.5s là không đáng kể so với 1-3s dựng 1 chunk.
        this._buildSortDirty = true;
        this._buildSortAt = 0;
        this._buildSortX = 0;
        this._buildSortZ = 0;
        // Hook tuỳ chọn (main.js gán): chuẩn bị GPU cho chunk TRƯỚC khi attach
        // vào scene. Trước đây texture upload + shader link dồn ở first-draw
        // của render(): chunk đô thị ~900 draw call gây spike 1.8s giữa đường.
        // MapLoader không biết gì về renderer — chỉ gọi callback, giữ API cũ.
        this.prepareChunkForRender = null;
        // Restart: mọi promise compileAsync đang chạy phải bị coi là stale, không
        // được attach chunk cũ vào scene mới sau khi map đã dispose.
        this._disposed = false;
        this._timer = 0;
        this._lastDir = { x: 0, z: -1 };
        this._segByChunk = new Map();
        // Đèn đường runtime: cache theo chunk + cache truy vấn gần xe.
        // Không đụng 1609 file sector (đã có 51k STREET_LIGHT nhưng collector
        // chạy trước khi chunk load nên toàn bộ từng "chết sáng").
        this._runtimeStreetLights = true;
        this._lampByChunk = new Map();
        this._lampLast = null;
        this._chunkIndex = null;
        this.sectorSize = 0;
        this._sectorCache = new Map();
        this._sectorPending = new Map();
        this._sectorIndex = null;
        this._minimapCache = null;
        this._poiGroups = [];
        // LỚP HÀNH CHÍNH (sáp nhập 12/6/2025). Index dựng 1 lần lúc load.
        this._adminBands = null;
        this._adminSeats = null;
        this._adminAxis = null;
        this._adminKm = null;

        this._mats = makeMaterials();
        this._geos = makeGeometries();
        this._facadeMats = new Map();
        this._roofMats = new Map();
        this._terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
        applyNightColorFloor(this._terrainMat);
        this._waterGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);
        this._sharedMats = new Set([...Object.values(this._mats), this._terrainMat]);
        this._sharedGeos = new Set([...Object.values(this._geos), this._waterGeo]);

        // Frustum culling
        this._frustum = new THREE.Frustum();
        this._projScreenMatrix = new THREE.Matrix4();

        // Tái dùng bộ lọc trùng segment khi hỏi mặt đường. Trước đây mỗi lần
        // getTerrainHeight() dựng một Set + một object mới; 5 bánh × 30 substep
        // = rác liên tục trên máy 4GB. Dùng generation stamp thay new Set.
        this._surfaceSeen = new Map();
        this._surfaceSeenGen = 0;
        this._surfaceScratch = { y: 0, rawY: 0, dist: 0, width: 0, sid: null, seg: null };

        // TU DIEU CHINH CHAT LUONG THEO FPS: máy yếu (N5000) tự co tầm nhìn,
        // máy mạnh tự mở rộng. KHÔNG bỏ nội dung: chỉ giảm tầm nhìn khi cần.
        // MÁY YẾU: khởi đầu luôn ở bán kính thấp (đo thật trên UHD 605:
        // radius 5 = 730 draw call ~14fps; radius 3 = ~280 draw call).
        const lowEnd = (typeof navigator !== "undefined") &&
            ((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 4);
        this.isLowEnd = lowEnd;
        this.renderRadius = lowEnd ? RENDER_RADIUS_MIN : RENDER_RADIUS_MAX;
        // Trần do NGƯỜI CHƠI chọn (slider 1..4). _adaptQuality() chỉ được co
        // xuống dưới trần này khi FPS kém, KHÔNG được tự mở rộng vượt ý chọn.
        this.renderRadiusCap = RENDER_RADIUS_MAX;
        this._frameAvg = 1 / 60;
        this._adaptTimer = 0;
        this._adaptCooldown = 0;
    }

    /** Slider "Render Distance" (1..4) -> bán kính chunk tối đa.
     *  Fog che sau ~5 chunk nên 3 & 4 cùng trần RENDER_RADIUS_MAX; cấp 1/2
     *  siết thật để máy yếu có chỗ thở mà không xoá nội dung. */
    setRenderDistance(level) {
        const n = Number(level);
        if (!Number.isFinite(n)) return;
        const cap = Math.min(RENDER_RADIUS_MAX, Math.max(RENDER_RADIUS_MIN, RENDER_RADIUS_MIN + Math.round(n) - 1));
        this.renderRadiusCap = cap;
        if (this.renderRadius > cap) this.renderRadius = cap;
    }

    // dt (giây) của frame vừa render -> tự điều chỉnh tầm nhìn
    _adaptQuality(dt) {
        if (!(dt > 0) || dt > 1) return;
        this._frameAvg = this._frameAvg * 0.9 + dt * 0.1;
        this._adaptCooldown -= dt;
        this._adaptTimer += dt;
        const cap = Math.min(RENDER_RADIUS_MAX, Math.max(RENDER_RADIUS_MIN, this.renderRadiusCap ?? RENDER_RADIUS_MAX));
        if (this.renderRadius > cap) this.renderRadius = cap;
        if (this._adaptTimer < 2.0) return;
        this._adaptTimer = 0;
        if (this._adaptCooldown > 0) return;
        const fps = 1 / this._frameAvg;
        if (fps < 38 && this.renderRadius > RENDER_RADIUS_MIN) {
            this.renderRadius--;
            this._adaptCooldown = 3;
        } else if (fps > 56 && this.renderRadius < cap) {
            this.renderRadius++;
            this._adaptCooldown = 3;
        }
    }

    // ---------------------------------------------------------------- load
    async loadInitialData() {
        try {
            const [worldRes, roadsRes, stationsRes, routesRes] = await Promise.all([
                fetch(`${DATA_PATH}world.json`).then(r => r.json()),
                fetch(`${DATA_PATH}roads.json`).then(r => r.json()),
                fetch(`${DATA_PATH}stations.json`).then(r => r.json()),
                fetch(`${DATA_PATH}routes.json`).then(r => r.json())
            ]);

            this.worldData = worldRes;
            this.world = new World(worldRes);
            this.roadGraph = new RuntimeRoadGraph({ roads: roadsRes, routes: routesRes, stations: stationsRes });
            this.stationsData = Array.isArray(stationsRes) ? stationsRes : [];
            // Tự động sinh biển quảng cáo dọc tuyến đường chính (nếu chưa có trong data)
            this._generateBillboards();
            // DẰN SÂN BẾN phải có TRƯỚC khi dựng bến (dòng dưới) và trước mọi
            // lần hỏi cao độ của terrain — nếu thiếu, sân phẳng nằm trên đất
            // dốc nên cỏ mọc xuyên bê tông.
            this.world.setYards(this.stationsData);
            // yardLift có MỘT nguồn: world.json (generator YARD_LIFT=0.02).
            // Trước đây runtime ghi đè 0.02 trong khi generator export 0.10
            // -> sân bến thấp hơn 8cm so với contract generator. Không còn
            // override ở đây; World đã đọc giá trị từ world.json ở trên.
            this.spawn = worldRes.spawn || null;
            // SECTOR: 1 file chua SECTOR_CHUNKS^2 chunk (1024m) -> giam so HTTP
            // request tu ~14k file chunk xuong ~900 file sector.
            this.sectorSize = worldRes.sectorSize || 0;
            this._sectorCache = new Map();
            this._sectorPending = new Map();
            if (Array.isArray(worldRes.sectorIndex)) this._sectorIndex = new Set(worldRes.sectorIndex);
            else this._sectorIndex = null;
            if (!this.sectorSize && Array.isArray(worldRes.chunkIndex)) {
                this._chunkIndex = new Set(worldRes.chunkIndex);
            }

            this._indexSegmentsByChunk();
            this._buildSurfaceBoxes();
            this._buildRoadIndex();
            this._buildJunctionIndex();
            // Marking là producer topology-aware, đọc graph + lane metadata.
            // Không đụng surface/collision/minimap — chỉ xuất quad vào MeshAccum.
            this._markings = new RoadMarkingSystem(this.roadGraph);
            this._initRuntimeStreetLights();
            this._buildRoadCollisionBoxes();
            this._buildRoadGroup();
            this._buildStations();
            this._buildAdminIndex();
            // Đóng băng world matrix cho stationGroup (bến, biển, trạm...) — tất cả
            // mesh/InstancedMesh tĩnh trong đó, giảm CPU matrix recompose mỗi frame.
            this.freezeStaticMeshes(this.stationGroup);
            // WARMUP (xem _warmupBuilders): dựng thử chunk spawn trong màn hình
            // loading — chuyển chi phí "lạnh" (fetch sector + V8 compile 4 hàm
            // build lớn; đo call đầu LẠNH 142ms vs 37ms khi ấm) ra khỏi những
            // giây đầu vào game.
            await this._warmupBuilders();
            return true;
        } catch (error) {
            console.error("[map] loadInitialData failed:", error);
            return false;
        }
    }

    // ------------------------------------------------------------------
    // WARMUP — dựng thử 1 chunk thật (chunk spawn) vào group VỨT ĐI, chạy
    // trong màn hình loading. Mục đích kép:
    //  (1) V8 compile trước các hàm build khổng lồ (_addChunkRoadsBuild,
    //      _terrainBuild, _addChunkBuildings, _addChunkObjects) — đo được
    //      call đầu LẠNH 142ms vs 37ms khi đã ấm; phần chênh chính là
    //      bytecode compile, thứ chỉ trả 1 lần mỗi session.
    //  (2) Preload sector chứa spawn vào LRU cache — frame đầu vào game
    //      không phải fetch + parse JSON ngay giữa lúc đang render.
    // KHÔNG dispose geometry ở đây: nhà/cây/bến dùng CHUNG `_geos` (dispose
    // sẽ phá cả map) và geometry chưa render thì chưa lên GPU — GC dọn đủ.
    // Best-effort: mọi lỗi nuốt hết, tuyệt đối không phá load.
    async _warmupBuilders() {
        const t0 = performance.now();
        const g = new THREE.Group();
        try {
            const sp = this.spawn || {};
            const sx = typeof sp.x === "number" ? sp.x : 0;
            const sz = typeof sp.z === "number" ? sp.z : 0;
            const scx = Math.floor(sx / CHUNK_SIZE), scz = Math.floor(sz / CHUNK_SIZE);
            // 1) terrain đúng như lúc vào game (_terrainCreate/_terrainBuild)
            const terr = this._terrainCreate(scx, scz, g, sx, sz);
            if (terr) this._terrainBuild(terr, Infinity);
            // 2) roads: chọn chunk NHỎ quanh spawn — compile đủ hàm, exec rẻ
            let warmKey = null, warmN = Infinity;
            for (let dx = -1; dx <= 1; dx++) {
                for (let dz = -1; dz <= 1; dz++) {
                    const k = (scx + dx) + "," + (scz + dz);
                    const arr = this._segByChunk.get(k);
                    if (arr && arr.length && arr.length < warmN) { warmN = arr.length; warmKey = k; }
                }
            }
            if (warmKey) {
                const [rcx, rcz] = warmKey.split(",").map(Number);
                const rst = this._addChunkRoadsCreate(rcx, rcz, g);
                if (rst) this._addChunkRoadsBuild(rst, Infinity);
            }
            // 3) sector chunk spawn: preload cache + warm buildings/objects
            //    bằng DATA THẬT (ownerEntry=null nên KHÔNG đăng ký collider)
            if (this.sectorSize) {
                const sec = await this._fetchSector(
                    Math.floor(scx / this.sectorSize), Math.floor(scz / this.sectorSize));
                const data = sec && sec[scx + "_" + scz];
                if (data) {
                    this._addChunkBuildings(data.buildings || [], g, false, null);
                    this._addChunkObjects(data.objects || [], g, false, null);
                }
            }
            // Group warmup dùng DATA THẬT (terrain + road + nhà/cây) nhưng chưa
            // từng lên GPU. Nếu chỉ V8-warm rồi vứt đi, program của terrain
            // (MeshLambert + USE_COLOR) vẫn sinh lần đầu khi chunk đầu tiên
            // attach — đo được cú getProgramInfoLog 4.6s giữa chơi. Gọi hook
            // có sẵn để initTexture + compileAsync ngay trong loading.
            if (typeof this.prepareChunkForRender === "function") {
                try { await this.prepareChunkForRender(g, null); } catch (e) { /* best-effort */ }
            }
        } catch (e) { /* best-effort */ }
        console.log(`[map] warmup builders ${(performance.now() - t0).toFixed(0)}ms`);
    }

    // index segment theo chunk (để render/unload theo chunk -> culling tự nhiên)
    _indexSegmentsByChunk() {
        this._segByChunk.clear();
        if (!this.roadGraph) return;
        for (const seg of this.roadGraph.segments) {
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            const hw = (seg.width || 12) * 0.5 + 2;
            const x0 = Math.floor((Math.min(p1.x, p2.x) - hw) / CHUNK_SIZE);
            const x1 = Math.floor((Math.max(p1.x, p2.x) + hw) / CHUNK_SIZE);
            const z0 = Math.floor((Math.min(p1.z, p2.z) - hw) / CHUNK_SIZE);
            const z1 = Math.floor((Math.max(p1.z, p2.z) + hw) / CHUNK_SIZE);
            for (let cx = x0; cx <= x1; cx++) {
                for (let cz = z0; cz <= z1; cz++) {
                    const k = cx + "," + cz;
                    let a = this._segByChunk.get(k);
                    if (!a) { a = []; this._segByChunk.set(k, a); }
                    a.push(seg.id);
                }
            }
        }
    }

    // ------------------------------------------------------------ driveable
    // DRIVEABLE SURFACE LAYER (P0.1 — MESH ≠ DRIVEABLE SURFACE).
    // Mỗi road segment được DERIVE thành 1 BOX collision từ data
    // road graph hiện có (start/end XYZ, width, heading, elevation,
    // length). KHÔNG tạo road graph thứ hai, KHÔNG duplicate data:
    // box chỉ là VIEW vật lý của segment đang có.
    // `_surfaceBoxes` là view DÙNG CHUNG (height query + debug), dựng 1 lần cho
    // toàn graph. Collision thật đăng ký 1 lần qua `_buildRoadCollisionBoxes()`
    // (registry toàn cục `collisionSystem.roadBoxes`) — KHÔNG đăng ký/gỡ theo
    // chunk, vì đường phải có collision cả khi chunk visual chưa dựng.
    _buildSurfaceBoxes() {
        this._surfaceBoxes = new Map();
        if (!this.roadGraph) return;
        for (const seg of this.roadGraph.segments) {
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            const y1 = typeof p1.y === "number" ? p1.y : this.world.getElevation(p1.x, p1.z);
            const y2 = typeof p2.y === "number" ? p2.y : this.world.getElevation(p2.x, p2.z);
            const dx = p2.x - p1.x, dz = p2.z - p1.z;
            const len = Math.hypot(dx, dz);
            if (len < 0.05) continue;
            const w = seg.width || 12;
            const heading = Math.atan2(dx, dz);
            const cx = (p1.x + p2.x) * 0.5, cz = (p1.z + p2.z) * 0.5;
            const cy = (y1 + y2) * 0.5;
            // AABB bảo thủ (bao phủ rotation) — dùng để index chunk
            // và debug bounds, KHÔNG dùng để check collision (check
            // dùng oriented box trong CollisionSystem.registerRoadBox).
            const cos = Math.cos(heading), sin = Math.sin(heading);
            const ex = w * 0.5 * Math.abs(cos) + len * 0.5 * Math.abs(sin);
            const ez = w * 0.5 * Math.abs(sin) + len * 0.5 * Math.abs(cos);
            const box = {
                segId: seg.id,
                roadId: seg.name || seg.id,
                roadType: seg.class || "NORMAL",
                start: { x: p1.x, y: y1, z: p1.z },
                end: { x: p2.x, y: y2, z: p2.z },
                cx, cy, cz,
                heading,
                length: len,
                width: w,
                thickness: ROAD_THICK,
                minX: cx - ex, maxX: cx + ex,
                minZ: cz - ez, maxZ: cz + ez,
                minY: Math.min(y1, y2) - ROAD_THICK,
                maxY: Math.max(y1, y2)
            };
            this._surfaceBoxes.set(seg.id, box);
        }
    }

    // ------------------------------------------------------------ materials
    _facadeMat(color) {
        const key = color | 0;
        let m = this._facadeMats.get(key);
        if (!m) {
            m = new THREE.MeshStandardMaterial({ color: key, roughness: 0.88 });
            applyNightColorFloor(m);
            this._facadeMats.set(key, m);
        }
        return m;
    }
    _roofMat(color) {
        const key = color | 0;
        let m = this._roofMats.get(key);
        if (!m) {
            m = new THREE.MeshStandardMaterial({ color: key, roughness: 0.92 });
            applyNightColorFloor(m);
            this._roofMats.set(key, m);
        }
        return m;
    }

    // ---------------------------------------------------------------- roads
    // bucket dùng để GOM HÌNH HỌC (giảm draw call), khác _matByClass (material)
    _roadBucket(c) {
        switch (c) {
            case "EXPRESSWAY": return "EXPRESSWAY";
            case "RAMP": return "HW";
            case "TUNNEL": return "TUNNEL";
            case "NATIONAL":
            case "ARTERIAL":
            case "STATION_ACCESS":
            case "INTERNAL":
            case "INDUSTRIAL_ACCESS": return "MAJOR";
            case "COLLECTOR":
            case "PROVINCIAL_ROAD":
            case "COMMERCIAL":
            case "INTER_VILLAGE": return "MINOR";
            case "RURAL_LOCAL":
            case "SERVICE":
            case "AGRICULTURAL":
            // `LOCAL` (đường nội bộ đô thị/khu dân cư) và `ALLEY` (hẻm) có
            // thật trong ROAD_CLASS generator nhưng THIẾU case ở đây => rơi
            // vào `default` bên dưới tức "MINOR"/roadMinor. Đo trên data export:
            // LOCAL 414 đoạn + ALLEY 130 đoạn = 544/10942 (5.0%) bị vẽ sai vật
            // liệu, và hẻm ALLEY lại ra màu đường lớn.
            case "LOCAL":
            case "ALLEY": return "DIRT";
            case "RESIDENTIAL": return "MINOR";
            default: return "MINOR";
        }
    }

    _matByClass(c) {
        const p = this._roadProfile(c);
        const m = this._mats;
        // Expressway dùng asphalt đậm riêng; QL1A/National dùng roadMajor (sáng hơn) để phân cấp rõ.
        if (p.mat === "roadHighway") return m.roadHighway;
        if (p.mat === "tunnel") return m.tunnel;
        if (p.mat === "roadMajor") return m.roadMajor;
        if (p.mat === "roadLocal") return m.roadLocal;
        return m.roadMinor;
    }
    // ---------------------------------------------------------------------
    // ROAD PROJECTION — nguồn height cho XE (rule 36: grounding > visuals)
    // ---------------------------------------------------------------------
    // node.y do _grade_roads trong Python quyết định (cut/fill, làm phẳng đường)
    // nên KHÔNG luôn bằng terrain. Xe phải bám MẶT ĐƯỜNG, không phải mặt đất:
    //   - trên đường  -> chiều cao node.y (đã grade)
    //   - ngoài đường -> terrain thật
    // main.js tính bus.y = getTerrainHeight(...) + 0.5 (0.5 = BUS_AXLE), và bánh
    // xe của model chạm đúng y=0 => getTerrainHeight phải trả node.y - 0.5 khi
    // đang trên đường, để bus.y == node.y == mặt đường.
    _buildRoadIndex() {
        this._roadIdx = new Map();
        this._roadCell = 64;
        if (!this.roadGraph) return;
        // node -> cac doan di qua: dung de ngat vach lan tai ngã tư/ngã 3
        this._nodeSegs = new Map();
        for (const seg of this.roadGraph.segments) {
            for (const nid of [seg.from, seg.to]) {
                let a = this._nodeSegs.get(nid);
                if (!a) { a = []; this._nodeSegs.set(nid, a); }
                a.push({ id: seg.id, w: seg.width || 12 });
            }
        }
        // KEY SO: string "x,z" ton ~20ns x 9 cell x moi frame x (bus + NPC +
        // hanh khach) -> key so ~3ns. Cung dung cong thuc voi terrain index.
        for (const seg of this.roadGraph.segments) {
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            const hw = (seg.width || 12) * 0.5 + 3.0;
            const c = this._roadCell;
            const x0 = Math.floor((Math.min(p1.x, p2.x) - hw) / c);
            const x1 = Math.floor((Math.max(p1.x, p2.x) + hw) / c);
            const z0 = Math.floor((Math.min(p1.z, p2.z) - hw) / c);
            const z1 = Math.floor((Math.max(p1.z, p2.z) + hw) / c);
            for (let cx = x0; cx <= x1; cx++) {
                for (let cz = z0; cz <= z1; cz++) {
                    const k = (cx + 524288) * 1048576 + (cz + 524288);
                    let a = this._roadIdx.get(k);
                    if (!a) { a = []; this._roadIdx.set(k, a); }
                    a.push(seg.id);
                }
            }
        }
    }

    // =========================================================================
    // ROAD COLLISION BOXES — tạo box collision cho mỗi road segment
    // =========================================================================
    _buildRoadCollisionBoxes() {
        if (!this.roadGraph || !window.collisionSystem) return;
        
        window.collisionSystem.clearRoadBoxes();
        
        for (const seg of this.roadGraph.segments) {
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            
            const dx = p2.x - p1.x;
            const dz = p2.z - p1.z;
            const len = Math.hypot(dx, dz);
            if (len < 0.5) continue;
            
            const ux = dx / len;
            const uz = dz / len;
            const rotationY = Math.atan2(dz, dx); // atan2(dz, dx) so local X aligns with segment direction
            
            const hw = (seg.width || 12) * 0.5;
            const hl = len * 0.5;
            
            // Road thickness - elevated roads (bridges, highways) need full thickness
            // Regular roads can be thinner since terrain matches
            const isElevated = seg.bridge || seg.class === "EXPRESSWAY" || seg.class === "RAMP" || seg.class === "TUNNEL";
            const hh = isElevated ? 0.55 : 0.3; // half height
            
            const cy = (p1.y + p2.y) * 0.5;
            const cx = (p1.x + p2.x) * 0.5;
            const cz = (p1.z + p2.z) * 0.5;
            
            // Register the road box with segment data for accurate Y interpolation
            window.collisionSystem.registerRoadBox(
                seg.id,
                cx, cz, cy,
                hw, hl, hh,
                rotationY,
                seg.class,
                { p1: { x: p1.x, y: p1.y, z: p1.z }, p2: { x: p2.x, y: p2.y, z: p2.z } }
            );
        }
        
        console.log(`[map] Created ${window.collisionSystem.roadBoxes.size} road collision boxes`);
    }

    // -> null | { y, dist, width }  (y = chiều cao mặt đường tại điểm đó)
    _nearestRoad(x, z) {
        if (!this._roadIdx || !this.roadGraph) return null;
        const c = this._roadCell;
        const cx = Math.floor(x / c) + 524288, cz = Math.floor(z / c) + 524288;
        let best = null, bestD = Infinity;
        const seen = new Set();
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const arr = this._roadIdx.get((cx + dx) * 1048576 + (cz + dz));
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const sid = arr[i];
                    if (seen.has(sid)) continue;
                    seen.add(sid);
                    const seg = this.roadGraph.getSegment(sid);
                    if (!seg) continue;
                    const p1 = this.roadGraph.getNode(seg.from);
                    const p2 = this.roadGraph.getNode(seg.to);
                    if (!p1 || !p2) continue;
                    const ddx = p2.x - p1.x, ddz = p2.z - p1.z;
                    const l2 = ddx * ddx + ddz * ddz;
                    if (l2 <= 0) continue;
                    let t = ((x - p1.x) * ddx + (z - p1.z) * ddz) / l2;
                    t = clamp(t, 0, 1);
                    const qx = p1.x + ddx * t, qz = p1.z + ddz * t;
                    const ex = x - qx, ez = z - qz;
                    const d = Math.sqrt(ex * ex + ez * ez);
                    if (d < bestD) {
                        bestD = d;
                        const y1 = typeof p1.y === "number" ? p1.y : this.world.getElevation(p1.x, p1.z);
                        const y2 = typeof p2.y === "number" ? p2.y : this.world.getElevation(p2.x, p2.z);
                        best = { y: lerp(y1, y2, t), dist: d, width: seg.width || 12 };
                    }
                }
            }
        }
        if (!best) return null;
        if (best.dist > best.width * 0.5 + 2.0) return null;
        return best;
    }

    // MẶT TRÊN CÙNG, LIÊN TỤC THEO CAO ĐỘ XE.
    // `_nearestRoad` trả đường GẦN NHẤT về mặt bằng. Ở cầu vượt / ramp
    // chạy song song đường khác, "gần nhất" là SAI: xe đang trên cầu bị kéo
    // xuống đường dưới (chui xuống) hoặc từ dưới bị kéo lên cầu (bay lên).
    // Ở đây dò MỌI mặt đường trong `SURFACE_REACH`, chọn cái nào cao độ
    // gần `yHint` nhất — tức mặt xe đang đứng trên đó.
    // Không có `yHint` (spawn / NPC) thì lấy mặt CAO NHẤT: không bao giờ
    // chui xuống dưới vật cản.
    // `maxDist`: bán kính chấp nhận (mặc định = nửa bề mặt đường + 2m, đúng
    // cho việc xe có thật trên đường). Không dùng bán kính rộng ở đây: bán
    // kính rộng nuốt cả đường ở mức khác (cầu vượt, sân) ⇒ nhảy mặt.
    _surfaceAt(x, z, yHint = null, maxDist = 0) {
        if (!this._roadIdx || !this.roadGraph) return null;
        const c = this._roadCell;
        const span = Math.ceil(Math.max(SURFACE_REACH, maxDist) / c) + 1;
        const cx = Math.floor(x / c) + 524288, cz = Math.floor(z / c) + 524288;
        let found = false, bestScore = Infinity;
        const seen = this._surfaceSeen;
        let gen = ++this._surfaceSeenGen;
        if (gen > 0x7fffffff) { seen.clear(); gen = this._surfaceSeenGen = 1; }
        const best = this._surfaceScratch;
        for (let dx = -span; dx <= span; dx++) {
            for (let dz = -span; dz <= span; dz++) {
                const arr = this._roadIdx.get((cx + dx) * 1048576 + (cz + dz));
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const sid = arr[i];
                    if (seen.get(sid) === gen) continue;
                    seen.set(sid, gen);
                    const seg = this.roadGraph.getSegment(sid);
                    if (!seg) continue;
                    const p1 = this.roadGraph.getNode(seg.from);
                    const p2 = this.roadGraph.getNode(seg.to);
                    if (!p1 || !p2) continue;
                    const ddx = p2.x - p1.x, ddz = p2.z - p1.z;
                    const l2 = ddx * ddx + ddz * ddz;
                    if (l2 <= 0) continue;
                    const t = clamp(((x - p1.x) * ddx + (z - p1.z) * ddz) / l2, 0, 1);
                    const qx = p1.x + ddx * t, qz = p1.z + ddz * t;
                    const ex = x - qx, ez = z - qz;
                    const width = seg.width || 12;
                    const lim = maxDist > 0 ? maxDist : width * 0.5 + 2.0;
                    const d2 = ex * ex + ez * ez;
                    if (d2 > lim * lim) continue;  // so sánh bình phương, chỉ sqrt khi nằm trong mặt đường
                    const d = Math.sqrt(d2);
                    const y1 = typeof p1.y === "number" ? p1.y : this.world.getElevation(p1.x, p1.z);
                    const y2 = typeof p2.y === "number" ? p2.y : this.world.getElevation(p2.x, p2.z);
                    const rawY = lerp(y1, y2, t);
                    const score = (yHint === null || yHint === undefined)
                        ? -rawY
                        : Math.abs(rawY - yHint) + d * 0.02;
                    if (score < bestScore) {
                        bestScore = score;
                        // `_surfaceAt` trả node.y THÔ (đúng dữ liệu graph).
                        // `roadLift` được cộng ở `getTerrainHeight()` — đầu ra
                        // duy nhất dùng để đặt xe — khớp mặt mesh (node.y+lift).
                        // Cộng lift ngay đây sẽ đếm đôi ở caller.
                        best.y = rawY;
                        best.rawY = rawY;
                        best.dist = d;
                        best.width = width;
                        best.sid = sid;
                        best.seg = seg;
                        found = true;
                    }
                }
            }
        }
        return found ? best : null;
    }

    // điểm có nằm trong sân bến nào không (quyết định có vẽ mặt
    // đường `INTERNAL` trong sân hay không).
    // Lấy từ `stationsData` — JS KHÔNG có `stationZones` (đó là biến của
    // generator; P56 v1 tự bịa nó ⇒ hàm luôn False ⇒ vẽ đường ngoài sân, bỏ
    // hết đường trong sân — đúng ngược).
    // Kiểm trong HỆ CỤC BỘ của sân (có `rot`): sân xoay khác 0, AABB không
    // xoay sẽ hoặc bỏ sót (vẽ đường trong sân) hoặc bắt nhầm (bỏ đường
    // ngoài sân).
    _insideStationYard(x, z) {
        const list = this.stationsData;
        if (!list) return false;
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s.type !== "BUS_STATION" && s.type !== "MAJOR_BUS_TERMINAL") continue;
            const r = s.rot || 0;
            const dx = x - s.x, dz = z - s.z;
            // `(lx,lz)` ở đây = `Rᵀ(rot)·(dx,dz)` = Hệ cục bộ của group bến:
            //   lx = oz (dọc theo đường chính),  lz = ox (vuông góc, vào bến).
            // Do đó ô ĐÚNG là  lx ∈ ±d/2 (chiều dọc đường),  lz ∈ ±w/2.
            // Bản cũ gán  lx ∈ ±w/2, lz ∈ ±d/2  = ĐẢO W/D ⇒ rect bị xoay 90°
            // so với sân thực tế. Đo được: 20/20 góc đường nội bộ rớt ra ngoài
            // (|lz| = hw−12 = 83 > d/2 = 70) ⇒ 3 đoạn INTERNAL chém ngang sân.
            const lx = dx * Math.cos(r) - dz * Math.sin(r);
            const lz = dx * Math.sin(r) + dz * Math.cos(r);
            if (Math.abs(lx) <= (s.d || 130) * 0.5 &&
                Math.abs(lz) <= (s.w || 180) * 0.5) return true;
        }
        return false;
    }

    _buildRoadGroup() { /* roads render theo chunk trong _loadChunk */ }

    /**
     * Đóng băng world matrix của toàn bộ object đã dựng xong trong một group —
     * không có vật thể tĩnh nào trong chunk/bến di chuyển, nên renderer không cần
     * recompose matrix mỗi frame (CPU tiết kiệm đáng kể khi ~20k mesh).
     * Phải freeze CẢ GROUP CHA: Object3D.updateMatrix() đặt
     * matrixWorldNeedsUpdate=true, làm force-nhân ma trận cho toàn bộ cây con đã
     * freeze (đo được 277 group tĩnh trong map gây ~58 ms/s multiplyMatrices).
     * Không ảnh hưởng render/shadow/culling — chỉ tắt update matrix runtime.
     */
    freezeStaticMeshes(root) {
        if (!root) return;
        root.updateMatrixWorld(true);
        // Tắt luôn matrixWorldAutoUpdate: renderer chỉ gọi updateMatrixWorld()
        // cho con khi cờ này true (hoặc force). Map đứng yên nên bỏ qua hẳn
        // cây con trong traversal mỗi frame (đo A/B: updateMatrixWorld 34.3 →
        // 16.4 ms/s, multiplyMatrices 36.2 → 13.8). scene root cũng phải tắt
        // matrixAutoUpdate trong main.js, nếu không force=true vẫn quét toàn cây.
        root.traverse((o) => {
            o.matrixAutoUpdate = false;
            o.matrixWorldAutoUpdate = false;
        });
    }


    // ---------------------------------------------------------------------
    // GIAO LỠ — index tinh, dựng 1 LẦN khi load (rule 12/13)
    // Cho mỗi node >= 3 nhánh:
    //   poly      : đa giác mặt giao lỡ (convex hull, đã mang theo cao độ)
    //   trimBySeg : segId -> khoảng cắt lùi TÍNH TỪ NODE NÀY (met)
    //   stopLines : vạch dừng cho nhánh nhỏ (dưới đường ưu tiên)
    //   bucket    : nhóm material (HW / MAJOR / MINOR / DIRT)
    // Sau đó mỗi đoạn đường bị cắt lùi 2 đầu theo trim -> 3 mảnh lát kín.
    // KHÔNG còn 2 quad cùng cao độ chồng lên nhau => hết z-fighting ở ngã ba/tư.
    // ---------------------------------------------------------------------
    _buildJunctionIndex() {
        this._junctions = new Map();
        this._junctionByChunk = new Map();
        this._bendDecorr = new Map();   // trim bend chỉ cho VẠCH/vỉa hè (không cắt mặt)
        if (!this.roadGraph || !this._nodeSegs || !this.world) return;

        const HIER = {
            EXPRESSWAY: 1, RAMP: 2, TUNNEL: 2, NATIONAL: 2, ARTERIAL: 3,
            COLLECTOR: 4, PROVINCIAL_ROAD: 4, LOCAL: 4, RURAL_LOCAL: 4, ALLEY: 5, SERVICE: 5,
            STATION_ACCESS: 5, INTERNAL: 5,
            // --- Road types mới (Phase 3) ---
            INTER_VILLAGE: 4, INDUSTRIAL_ACCESS: 3, RESIDENTIAL: 5,
            COMMERCIAL: 4, AGRICULTURAL: 5
        };
        const nodeY = (n) => (typeof n.y === "number" ? n.y : this.world.getElevation(n.x, n.z));

        for (const [nid, arr] of this._nodeSegs) {
            // bậc 2 = khúc cua — vào để vá miếng HỞ góc ngoài (xem `_addBendFill`),
            // vẫn không dựng sàn giao lỡ (gate `branches.length < 3` dưới).
            if (!arr || arr.length < 2) continue;
            const n = this.roadGraph.getNode(nid);
            if (!n) continue;

            // PHASE 2: Grade-separated guard.
            // N?u c?c nh?nh t?i node c? ch?nh cao ?? l?n (c?u v??t/???ng d??i),
            // KH?NG t?o junction m?t b?ng chung. Ch? x? l? c?c nh?nh c?ng l?p cao ??
            // (n?u c? >=2 nh?nh c?ng l?p) ?? tr?nh m?t ???ng/v?ch c?t xuy?n c?u v??t
            // nh?ng v?n gi? n?i t?i ramp/c?ng t?ng.
            const elevInfos = [];
            for (const e0 of arr) {
                const sg0 = this.roadGraph.getSegment(e0.id);
                if (!sg0) continue;
                const a0 = this.roadGraph.getNode(sg0.from);
                const b0 = this.roadGraph.getNode(sg0.to);
                if (!a0 || !b0) continue;
                const other = (sg0.from === nid) ? b0 : a0;
                elevInfos.push({ e: e0, y: nodeY(other), isElev: !!(sg0.bridge || sg0.class === 'TUNNEL' || sg0.type === 'bridge' || sg0.class === 'RAMP') });
            }
            let filteredArr = arr;
            if (elevInfos.length >= 2) {
                let minY = Infinity, maxY = -Infinity;
                for (const it of elevInfos) { if (it.y < minY) minY = it.y; if (it.y > maxY) maxY = it.y; }
                const spread = maxY - minY;
                const hasBridge = elevInfos.some(v => v.isElev);
                const hasGround = elevInfos.some(v => !v.isElev);
                if (spread > 6.0 || (hasBridge && hasGround && spread > 4.0)) {
                    // Chia theo l?p cao ?? g?n node.y; gi? l?p c? nhi?u nh?nh nh?t
                    const refY = nodeY(n);
                    const low = elevInfos.filter(v => Math.abs(v.y - refY) <= 3.5);
                    const hi  = elevInfos.filter(v => Math.abs(v.y - refY) > 3.5);
                    const pick = low.length >= 2 ? low : (hi.length >= 2 ? hi : []);
                    if (pick.length >= 2) {
                        filteredArr = pick.map(v => v.e);
                    } else {
                        continue;
                    }
                }
            }

            const branches = [];
            for (const e of filteredArr) {
                const seg = this.roadGraph.getSegment(e.id);
                if (!seg) continue;
                // Bug "z-fighting đầu cầu": trước đây cầu/hầm bị LOẠI khỏi
                // branches ("cầu giữ nguyên") — node 3 nhánh có 1 nhánh cầu còn
                // đúng 2 nhánh -> rớt khỏi floor (branches<3) mà bend-fill cũng
                // không chạy (arr.length≠2) -> KHÔNG trim -> quad mặt đường nối
                // vào node chồng quad deck (cùng node.y) z-fighting. Giờ CẦU/
                // HẦM vào branches bình thường: hull + trim hậu quad cả deck
                // (deck vẫn dùng node.y cùng hệ trong `_addChunkRoads`, nên
                // transition tự nhiên không đổi vật lý/collision).
                const isDeck = !!(seg.bridge || seg.class === "TUNNEL");
                const a = this.roadGraph.getNode(seg.from);
                const b = this.roadGraph.getNode(seg.to);
                if (!a || !b) continue;
                const from = (seg.from === nid) ? a : b;
                const to = (seg.from === nid) ? b : a;
                let dx = to.x - from.x, dz = to.z - from.z;
                const len = hypot2(dx, dz);
                if (len < 0.5) continue;
                dx /= len; dz /= len;
                const hw = (seg.width || 12) * 0.5;
                branches.push({
                    id: seg.id, len, dx, dz, hw,
                    y0: nodeY(from), y1: nodeY(to),
                    cls: seg.class, hier: HIER[seg.class] || 4,
                    isDeck,
                    atNodeFirst: seg.from === nid,   // node ở đầu p1 của segment?
                    trim: hw
                });
            }
            if (branches.length < 3) {
                // KHÚC CUA NHỌN (bậc 2, đúng 2 đoạn): 2 quad đường hở nhau
                // 1 miếng ở GÓC NGOÀI (rộng ~hw1×hw2/sin(góc) — tới ~12×12m
                // trên đường lớn, 3.5×3.5m trên phố) + chồng nhau ở góc
                // trong. Vá ĐÚNG miếng thiếu (không cắt lùi quad gốc => giữ
                // nguyên quy tắc hiển thị bề rộng/hình dạng đường).
                if (branches.length === 2 && filteredArr.length === 2) {
                    this._addBendFill(nid, n, branches, HIER);
                }
                continue;
            }

            const ny = nodeY(n);

            // TRẦN KÍCH THƯỚC GIAO LỠ.
            // Node nhiều nhánh (tâm đô thị, 16-32 nhánh) nếu để convex hull
            // tự do sẽ sinh tam giác giao lỡ dài hàng trăm mét — cắt lùi
            // 400m là SAI. Sân giao lỡ thật chỉ rộng cỡ 2-3 lần bề rộng
            // đường, nên trần cứng theo bề rộng nhánh lớn nhất.
            let maxHw = 0;
            for (const b of branches) if (b.hw > maxHw) maxHw = b.hw;
            const cap = maxHw * 2.0 + 5.0;

            // VÒNG LẶP hull <-> trim: hội tụ sau ~3 vòng
            let poly = null;
            for (let it = 0; it < 6; it++) {
                const pts = [[n.x, n.z, ny]];   // ⚠ node phải nằm trong hull
                for (const b of branches) {
                    const nx = -b.dz, nz = b.dx;
                    const yb = b.y0 + (b.y1 - b.y0) * (b.trim / b.len);
                    for (const s of [-1, 1]) {
                        pts.push([n.x + b.dx * b.trim + nx * b.hw * s,
                                  n.z + b.dz * b.trim + nz * b.hw * s, yb]);
                    }
                }
                poly = convexHull3(pts);
                if (poly.length < 3) { poly = null; break; }
                let moved = false;
                for (const b of branches) {
                    const t = rayExitDist(poly, n.x, n.z, b.dx, b.dz);
                    // khoang cat: >= 35% be rong, <= cap, <= 45% do dai
                    const nt = clamp(t, b.hw * 0.35, Math.min(cap, b.len * 0.45));
                    if (Math.abs(nt - b.trim) > 0.05) moved = true;
                    b.trim = nt;
                }
                if (!moved) break;
            }
            if (!poly || poly.length < 3) continue;
            // ⚠ HULL PHẢI KHỚP TRIM CUỐI. Vòng lặp trên tính hull từ trim cũ,
            // RỒI mới cập nhật trim; nếu lần lặp cuối (it=5) vẫn `moved` thì
            // hull đang là của trim CŨ. `trimByMouths` so khớp đỉnh hull với
            // điểm miệng tính từ trim MỚI (EPS 0.06) ⇒ không khớp đỉnh nào
            // (node nằm trong hull nên cũng không phải đỉnh) ⇒ trả null ⇒
            // node >=3 nhánh MẤT sàn giao lộ + segment không bị trim ⇒ quad
            // chồng nhau ở nút. Đo được: 1040/3192 nút rớt đúng cổng này.
            // Dựng lại hull 1 lần từ trim cuối để miệng trùng khít đỉnh hull.
            {
                const pts = [[n.x, n.z, ny]];
                for (const b of branches) {
                    const nx = -b.dz, nz = b.dx;
                    const yb = b.y0 + (b.y1 - b.y0) * (b.trim / b.len);
                    for (const s of [-1, 1]) {
                        pts.push([n.x + b.dx * b.trim + nx * b.hw * s,
                                  n.z + b.dz * b.trim + nz * b.hw * s, yb]);
                    }
                }
                const poly2 = convexHull3(pts);
                if (poly2.length >= 3) poly = poly2;
            }

            // san giao lo phai phong (khong lam nut giao toan bo mat duong bien)
            // -> lui hull vao trong mot chut cho cac canh khong co mieng duong
            const trimmed = trimByMouths(poly, branches, n);
            if (!trimmed) continue;

            // material theo nhanh UU TIEN nhat tai giao lo
            let bestHier = 9, bucket = "MINOR";
            for (const b of branches) {
                if (b.hier < bestHier) { bestHier = b.hier; bucket = this._roadBucket(b.cls); }
            }
            const urban = branches.some(b => b.cls === "NATIONAL" || b.cls === "ARTERIAL" ||
                                            b.cls === "COLLECTOR" || b.cls === "PROVINCIAL_ROAD" ||
                                            b.cls === "INTERNAL");

            const J = {
                id: nid, x: n.x, z: n.z, y: ny,
                poly: trimmed, bucket, urban,
                trimBySeg: new Map(),
                stopLines: [],
                crossWalks: [],
                curbEdges: urban ? this._cornerEdges(trimmed, branches, n) : []
            };
            for (const b of branches) J.trimBySeg.set(b.id, b.trim);

            // VẠCH DỪNG + VẠCH SANG ĐƯỜNG NGƯỜI ĐI BỘ (QCVN 41):
            // nhánh yếu hơn ưu tiên dừng trước giao lộ; band zebra nằm
            // [trim+1.2 .. trim+3.2] (sọc dọc trục đường, dài 2.0m, rộng
            // 0.55m, cách 1.1m — đếm sọc theo bề rộng nhánh); vạch dừng
            // chuyển ra trim+4.4 — xe dừng NGOÀI vạch, người qua đường
            // luôn nằm giữa vạch dừng và miệng giao lộ (old: dừng tại
            // trim+1.4, chà đạp lên người / bị sàn giao che).
            for (const b of branches) {
                if (b.hier <= bestHier) continue;             // duong uu tien: khong dung
                // phai co nhanh uu tien lech >= 55 do moi lai dung xe o giao lo that
                let hasMajor = false;
                for (const c of branches) {
                    if (c === b || c.hier > bestHier) continue;
                    const d = b.dx * c.dx + b.dz * c.dz;
                    if (Math.acos(clamp(d, -1, 1)) * 57.29578 >= 55) { hasMajor = true; break; }
                }
                if (!hasMajor) continue;
                const st = Math.min(b.trim + 4.4, b.len * 0.9);
                J.stopLines.push({
                    x: n.x + b.dx * st, z: n.z + b.dz * st,
                    y: b.y0 + (b.y1 - b.y0) * (st / b.len),
                    rot: Math.atan2(b.dx, b.dz),
                    hw: b.hw * 0.92,
                    dx: b.dx, dz: b.dz
                });
                // zebra chỉ ở nơi có người đi bộ thực sự (node URBAN — QL1
                // đô thị kiểu Tuy Hòa/Nha Trang có zebra thật; QL1 ngoài đô
                // thị thì dừng). Không đặt trên cao tốc/ramp/hầm/nội bộ/hẻm:
                // cấm bộ hành hoặc không có người qua đường bất kể region.
                const noZebra = n.region !== "URBAN" ||
                    b.cls === "RAMP" || b.cls === "TUNNEL" || b.cls === "EXPRESSWAY" ||
                    b.cls === "INTERNAL" || b.cls === "ALLEY";
                if (noZebra || b.trim + 3.4 > b.len * 0.9) continue;
                const usableW = b.hw * 2 * 0.92;
                const count = Math.max(3, Math.min(11,
                    Math.floor((usableW - 0.9) / 1.1) + 1));
                const mid = b.trim + 2.2;
                J.crossWalks.push({
                    x: n.x + b.dx * mid, z: n.z + b.dz * mid,
                    y: b.y0 + (b.y1 - b.y0) * (mid / b.len),
                    rot: Math.atan2(b.dx, b.dz),
                    hw: b.hw * 0.92, count
                });
            }

            this._junctions.set(nid, J);
            this._registerJunctionChunk(nid, trimmed);
        }
        // truy cap nhanh: 2 dau tieu/cuoi cua 1 doan co cat hay khong
        this._segTrim = new Map();
        for (const seg of this.roadGraph.segments) {
            const a = this._junctions.get(seg.from), b = this._junctions.get(seg.to);
            const ta = a ? (a.trimBySeg.get(seg.id) || 0) : 0;
            const tb = b ? (b.trimBySeg.get(seg.id) || 0) : 0;
            if (ta > 0 || tb > 0) this._segTrim.set(seg.id, [ta, tb]);
        }
    }

    // Đăng ký 1 đa giác (sàn giao lỡ / miếng vá góc cua) vào MỌI chunk mà
    // bounds của nó chạm — để `_addChunkRoads` vẽ đúng chunk.
    _registerJunctionChunk(nid, poly) {
        let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
        for (const v of poly) {
            if (v[0] < mnx) mnx = v[0];
            if (v[0] > mxx) mxx = v[0];
            if (v[1] < mnz) mnz = v[1];
            if (v[1] > mxz) mxz = v[1];
        }
        const c0x = Math.floor(mnx / CHUNK_SIZE), c1x = Math.floor(mxx / CHUNK_SIZE);
        const c0z = Math.floor(mnz / CHUNK_SIZE), c1z = Math.floor(mxz / CHUNK_SIZE);
        for (let cx = c0x; cx <= c1x; cx++) {
            for (let cz = c0z; cz <= c1z; cz++) {
                const k = cx + "," + cz;
                let a = this._junctionByChunk.get(k);
                if (!a) { a = []; this._junctionByChunk.set(k, a); }
                a.push(nid);
            }
        }
    }

    // ---------------------------------------------------------------------
    // VÁ GÓC CUA NHỌN (node bậc 2). Hai quad đường gặp nhau tại 1 node:
    //   - góc TRONG: 2 quad chồng nhau (z-fighting) — để nguyên như cũ;
    //   - góc NGOÀI: HỞ đúng 1 tứ giác [B, P2, X, P1] — B = node,
    //     P1/P2 = góc miệng NGOÀI của 2 nhánh, X = giao 2 đường mép ngoài.
    // Tứ giác này KHÔNG chồng lên quad nào (biên trùng khít mép quad sẵn có)
    // nên chỉ cần vẽ thêm, không cắt lùi gì => không đổi bề rộng/hình dạng
    // đường, không đụng vạch dừng/vỉa hè (chỉ dựng cho giao lỡ >= 3 nhánh).
    // ---------------------------------------------------------------------
    _addBendFill(nid, n, branches, hier) {
        const BEND_MIN = 20 * Math.PI / 180;   // dưới 20°: miếng hở < 0.4m
        const BEND_MAX = 165 * Math.PI / 180;  // gần quay đầu: để nguyên
        const A = branches[0], B = branches[1];
        if (A.id === B.id) return false;
        const dot = A.dx * B.dx + A.dz * B.dz;
        const turn = Math.acos(clamp(-dot, -1, 1));
        if (turn < BEND_MIN || turn > BEND_MAX) return false;

        // Pháp tuyến PHÍA NGOÀI cua của mỗi nhánh = pháp tuyến ngược hướng
        // với nhánh kia (nhánh kia nằm phía trong).
        let n1x = -A.dz, n1z = A.dx;
        if (n1x * B.dx + n1z * B.dz > 0) { n1x = -n1x; n1z = -n1z; }
        let n2x = -B.dz, n2z = B.dx;
        if (n2x * A.dx + n2z * A.dz > 0) { n2x = -n2x; n2z = -n2z; }
        // MIẾNG VÁ = NOTCH THẬT: giao 6 nửa mặt phẳng quanh nút —
        //   alongA ≤ 0, alongB ≤ 0 (sau 2 đường cắt ngang đầu nhánh) và
        //   |latA| ≤ A.hw, |latB| ≤ B.hw (trong 2 dải đường).
        // Quad cũ [B, P1, X, P2] (X = giao 2 mép ngoài) BỊ BOWTIE — tự cắt,
        // đè lên lòng đường — khi 2 nhánh lệch width + turn ~40-50° (đo
        // 11/759 nút, có nút 12/16 điểm mẫu nằm trong rect đường). Giao
        // nửa mặt phẳng luôn ra đa giác LỒI nằm ngoài lòng cả 2 rect (chỉ
        // chạm đúng mép chỗ hở), đúng cho mọi cặp width/góc; 90° ra đúng
        // hình vuông góc như quad cũ.
        const HALVES = [           // f(p) = f0 + fx*x + fz*z >= 0
            [-A.dx, -A.dz, A.dx * n.x + A.dz * n.z],        // alongA <= 0
            [-B.dx, -B.dz, B.dx * n.x + B.dz * n.z],        // alongB <= 0
            [-n1x, -n1z, A.hw + n1x * n.x + n1z * n.z],     // latA(n1) <= hw
            [n1x, n1z, A.hw - n1x * n.x - n1z * n.z],       // latA(n1) >= -hw
            [-n2x, -n2z, B.hw + n2x * n.x + n2z * n.z],     // latB(n2) <= hw
            [n2x, n2z, B.hw - n2x * n.x - n2z * n.z]        // latB(n2) >= -hw
        ];
        const half = A.hw + B.hw + 40;
        let q = [
            [n.x - half, n.z - half], [n.x + half, n.z - half],
            [n.x + half, n.z + half], [n.x - half, n.z + half]
        ];
        for (const [fx, fz, f0] of HALVES) {
            const out = [];
            for (let i = 0; i < q.length; i++) {
                const p = q[i], r = q[(i + 1) % q.length];
                const fp = f0 + fx * p[0] + fz * p[1];
                const fr = f0 + fx * r[0] + fz * r[1];
                if (fp >= 0) out.push(p);
                if ((fp >= 0) !== (fr >= 0)) {
                    const tt = fp / (fp - fr);
                    out.push([p[0] + (r[0] - p[0]) * tt,
                              p[1] + (r[1] - p[1]) * tt]);
                }
            }
            q = out;
        }
        if (q.length < 3) return false;
        // diện tích miếng vá < 1m² => vô hình, bỏ (đỡ tam giác rác)
        let area2 = 0;
        for (let i = 0; i < q.length; i++) {
            const a = q[i], b = q[(i + 1) % q.length];
            area2 += a[0] * b[1] - b[0] * a[1];
        }
        if (Math.abs(area2) * 0.5 < 1.0) return false;

        // TRIM BEND cho vật phụ (vạch, vỉa hè): hai segment LÙI đầu gắn node
        // một đoạn ngắn để vạch/vỉa hè không lao xuyên qua node bend mà ends
        // trước miệng patch. Map riêng `_bendDecorr` — KHÔNG lẫn vào _segTrim:
        // bend có KHÔNG floor, patch chỉ vá GÓC NGOÀI; nếu cắt luôn quad mặt
        // đường thì góc còn lại (không được patch phủ) sẽ hở — tình trạng đo
        // được khi thử cắt theo _segTrim trước đây.
        const bendTrim = Math.min(A.hw, B.hw) * 0.55;
        const lyr = Math.min(bendTrim, Math.min(A.len, B.len) * 0.3);
        // merge-max: cùng 1 segment có thể đi qua 2 node bend liên tiếp (cả
        // 2 đầu đều là bend) — không ghi đè trim của đầu còn lại.
        const put = (id, br) => {
            const na = br.atNodeFirst ? [lyr, 0] : [0, lyr];
            const prev = this._bendDecorr.get(id);
            this._bendDecorr.set(id, prev
                ? [Math.max(prev[0], na[0]), Math.max(prev[1], na[1])] : na);
        };
        put(A.id, A);
        put(B.id, B);

        const ny = (typeof n.y === "number" ? n.y : this.world.getElevation(n.x, n.z));
        let bestHier = 9, bucket = "MINOR";
        for (const b of branches) {
            const h = hier[b.cls] || 4;
            if (h < bestHier) { bestHier = h; bucket = this._roadBucket(b.cls); }
        }
        const poly = q.map((p) => [p[0], p[1], ny]);
        this._junctions.set(nid, {
            id: nid, x: n.x, z: n.z, y: ny,
            poly, bucket, urban: false,
            bendFill: true,        // dấu nhận diện (test/debug) — không cắt lùi
            trimBySeg: new Map(),   // KHÔNG cắt lùi quad gốc
            stopLines: [],
            crossWalks: [],
            curbEdges: []
        });
        this._registerJunctionChunk(nid, poly);
        return true;
    }

    // khoang cat lui 2 dau cua doan (0 neu khong cham giao lo)
    _trimOf(segId) {
        const t = this._segTrim ? this._segTrim.get(segId) : null;
        return t || [0, 0];
    }

    // Trim bend cho VẠCH/vỉa hè (xem _addBendFill): tách khỏi _segTrim vì
    // quad MẶT đường ở bend KHÔNG được cắt — patch chỉ vá góc ngoài.
    _bendDecorrTrimOf(segId) {
        const t = this._bendDecorr ? this._bendDecorr.get(segId) : null;
        return t || [0, 0];
    }

    // cao do mat duong tai diem bat ky nam tren canh cua polygon giao lo
    _junctionEdgeY(J, p) {
        let bestY = J.y, bestD = Infinity;
        for (let k = 0; k < J.poly.length; k++) {
            const a = J.poly[k], b = J.poly[(k + 1) % J.poly.length];
            const ex = b[0] - a[0], ez = b[1] - a[1];
            const l2 = ex * ex + ez * ez;
            if (l2 < 1e-9) continue;
            let t = ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / l2;
            t = clamp(t, 0, 1);
            const d = hypot2(p[0] - (a[0] + ex * t), p[1] - (a[1] + ez * t));
            if (d < bestD) { bestD = d; bestY = a[2] + (b[2] - a[2]) * t; }
        }
        return bestY;
    }

    _pointInPolyXZ(poly, x, z) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i][0], zi = poly[i][1];
            const xj = poly[j][0], zj = poly[j][1];
            const intersect = ((zi > z) !== (zj > z)) &&
                (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    // Phase 3: d?ng polygon junction c?ng m?c ?? c?t marking d?.
    _pointInsideJunctionPatch(x, z, y = null) {
        if (!this._junctionByChunk || !this._junctions) return false;
        const cx = Math.floor(x / CHUNK_SIZE);
        const cz = Math.floor(z / CHUNK_SIZE);
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const arr = this._junctionByChunk.get((cx + dx) + "," + (cz + dz));
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const J = this._junctions.get(arr[i]);
                    if (!J || !J.poly || J.poly.length < 3) continue;
                    if (y != null && Math.abs((J.y || 0) - y) > 4.0) continue;
                    if (this._pointInPolyXZ(J.poly, x, z)) return true;
                }
            }
        }
        return false;
    }


    // Trích các CẠNH GÓC của đa giác giao lỡ (cạnh không phải miệng đường).
    // Miệng đường = cặp 2 đỉnh là 2 miệng của CÙNG một nhánh.
    _cornerEdges(poly, branches, n) {
        const out = [];
        const N = poly.length;
        const EPS = 0.08;
        for (let i = 0; i < N; i++) {
            const a = poly[i], b = poly[(i + 1) % N];
            let isMouthEdge = false;
            for (const br of branches) {
                const nx = -br.dz, nz = br.dx;
                const m1x = n.x + br.dx * br.trim + nx * br.hw;
                const m1z = n.z + br.dz * br.trim + nz * br.hw;
                const m2x = n.x + br.dx * br.trim - nx * br.hw;
                const m2z = n.z + br.dz * br.trim - nz * br.hw;
                const hitA = (Math.abs(a[0] - m1x) < EPS && Math.abs(a[1] - m1z) < EPS) ||
                             (Math.abs(a[0] - m2x) < EPS && Math.abs(a[1] - m2z) < EPS);
                const hitB = (Math.abs(b[0] - m1x) < EPS && Math.abs(b[1] - m1z) < EPS) ||
                             (Math.abs(b[0] - m2x) < EPS && Math.abs(b[1] - m2z) < EPS);
                if (hitA && hitB) { isMouthEdge = true; break; }
            }
            if (!isMouthEdge) out.push([a, b]);
        }
        return out;
    }

    // build road geometry của 1 chunk (gộp theo class + median + shoulder + line)
    // Bọc SYNC (giữ API cũ cho _tryBuildChunk): create + build hết, không deadline.
    _addChunkRoads(cx, cz, parent) {
        const st = this._addChunkRoadsCreate(cx, cz, parent);
        if (st) this._addChunkRoadsBuild(st, Infinity);
    }

    // TÁCH LÁT (đúng mẫu _terrainCreate/_terrainBuild): đo thật
    // (Node bench, chunk 119 segment) = 142ms trong MỘT lần gọi — long task,
    // đứng cả game lẫn tab trình duyệt vì main thread bị chặn. _addChunkRoadsBuild
    // dừng đúng deadline giữa 2 segment/junction/bucket, frame sau chạy tiếp từ
    // st.i/st.j/st.k — tổng hình xuất ra y hệt, chỉ khác là chia đều frame.
    _addChunkRoadsCreate(cx, cz, parent) {
        const key = cx + "," + cz;
        const sids = this._segByChunk.get(key);
        if (!sids || sids.length === 0) return null;
        return { cx, cz, parent, key, sids, acc: new Map(), i: 0, j: 0, k: 0, buckets: null };
    }

    _addChunkRoadsBuild(st, deadline) {
        const cx = st.cx, cz = st.cz, parent = st.parent, key = st.key;
        const sids = st.sids;
        const minX = cx * CHUNK_SIZE, maxX = minX + CHUNK_SIZE;
        const minZ = cz * CHUNK_SIZE, maxZ = minZ + CHUNK_SIZE;
        const acc = st.acc;
        const getAcc = (k) => {
            let a = acc.get(k);
            if (!a) { a = new MeshAccum(); acc.set(k, a); }
            return a;
        };

        for (; st.i < sids.length; st.i++) {
            const sid = sids[st.i];
            const seg = this.roadGraph.getSegment(sid);
            if (!seg) continue;
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            // SÂN BẾN = 1 BẢNG BÊ TÔNG LIỀN. Đoạn `INTERNAL` nằm TRONG
            // sân không vẽ mặt đường — nếu vẽ, sân bị cắt thành dải xám chồng
            // nhau (đã thấy trong ảnh). Đường nội bộ chỉ là đườNG ĐỂ LÁI XE
            // TRÊN NGỮ CẢNH, nên bỏ VẼ chứ KHÔNG bỏ graph: `_surfaceAt` vẫn
            // trả đúng cao độ ở đó và xe vẫn chạy đúng. Sân thật ở Việt Nam là
            // bảng bê tông liền, chỉ có vạch sơn đỗ xe + nan cánh.
            // Đoạn `INTERNAL`/`STATION_ACCESS` nằm NGOÀI sân (đường vào bến)
            // thì VẪN vẽ bình thường.
            if (seg.class === "INTERNAL" || seg.class === "STATION_ACCESS") {
                if (this._insideStationYard(p1.x, p1.z) &&
                    this._insideStationYard(p2.x, p2.z)) continue;
            }
            const w = seg.width || 12;
            const dx = p2.x - p1.x, dz = p2.z - p1.z;
            const len = hypot2(dx, dz);
            if (len < 0.05) continue;
            const ux = dx / len, uz = dz / len;
            const nx = -uz, nz = ux;
            const hw = w * 0.5;
            const oy1 = (typeof p1.y === "number" ? p1.y : this.world.getElevation(p1.x, p1.z)) + this.world.roadLift;
            const oy2 = (typeof p2.y === "number" ? p2.y : this.world.getElevation(p2.x, p2.z)) + this.world.roadLift;

            // ---- CẮT LÙI TẠI GIAO LỠ (rule 12/13) ----------------------
            // Mặt đường bắt đầu TỪ miệng giao lỡ, không phủ lên polygon giao
            // lỡ. Không còn 2 quad cùng cao độ chồng nhau ở ngã ba/tư.
            const [t0, t1] = this._trimOf(sid);
            const ax = t0 > 0 ? p1.x + ux * t0 : p1.x;
            const az = t0 > 0 ? p1.z + uz * t0 : p1.z;
            const bx = t1 > 0 ? p2.x - ux * t1 : p2.x;
            const bz = t1 > 0 ? p2.z - uz * t1 : p2.z;
            if (t0 + t1 >= len - 0.4) continue;          // quá ngắn sau khi cắt
            const p1x = ax, p1z = az, p2x = bx, p2z = bz;
            const y1 = t0 > 0 ? lerp(oy1, oy2, t0 / len) : oy1;
            const y2 = t1 > 0 ? lerp(oy1, oy2, 1 - t1 / len) : oy2;

            // polygon 4 đỉnh (x,z) của mặt đường rồi clip vào chunk
            const corners = [
                [p1x + nx * hw, p1z + nz * hw], [p2x + nx * hw, p2z + nz * hw],
                [p2x - nx * hw, p2z - nz * hw], [p1x - nx * hw, p1z - nz * hw]
            ];
            const poly = clipRect(corners, minX, maxX, minZ, maxZ);
            if (poly.length < 3) continue;
            const pts = poly.map(([px, pz]) => {
                const t = clamp(((px - p1x) * dx + (pz - p1z) * dz) / (len * len), 0, 1);
                return [px, lerp(y1, y2, t), pz];
            });
            getAcc(this._roadBucket(seg.class)).poly(pts);

            // ---- P41: THÂN ĐƯỜNG -------------------------------------------------
            // Váy bên đi xuống tận MẶT ĐẤT, không phải một bề dày cố định
            // lơ lửng: đường đi trên sườn phải có nền đắp — đó là cách
            // người ta thấy đường trong thực tế, và cũng là thứ khiến xe
            // trông như đang lơ lửng trên một dải texture.
            // Cầu vượt thì CỐ Ý nổi: đáy = y - ROAD_THICK + mặt đáy.
            const floating = !!seg.bridge ||
                Math.abs(y1 - this.world.getElevation(p1.x, p1.z)) > 12.0 ||
                Math.abs(y2 - this.world.getElevation(p2.x, p2.z)) > 12.0;
            const needsPier = !!seg.pier || floating && !seg.bridge;
            const bottoms = new Array(pts.length);
            let deep = 0, shallow = 0;
            for (let i = 0; i < pts.length; i++) {
                const q = pts[i];
                if (floating) {
                    bottoms[i] = q[1] - ROAD_THICK;
                } else {
                    const g = this.world.getElevation(q[0], q[2]);
                    bottoms[i] = Math.min(q[1] - ROAD_THICK, g - 0.05);
                    const d2 = q[1] - bottoms[i];
                    if (d2 > deep) deep = d2;
                    if (d2 < 0.25) shallow++;
                }
            }
            // đoạn nào mặt đường sát đất (không đủ một đỉnh sâu >0.25m)
            // thì KHÔNG vẽ váy — mặt đường đó phải nằm phẳng với đất, vẽ váy
            // chỉ là thêm mảng tối vô nghĩa.
            if (!floating && shallow >= pts.length) {
                // duong sat dat: khong ve gi
            } else {
                // TALUY 45 DO THEO TUNG DINH: `skirt` giờ lấy độ lệch = chiều
                // sâu váy tại đỉnh đó (chặn trên bởi tham số thứ 4), nên bên
                // đắp 8m nghiêng 8m còn bên đào 0.3m chỉ nghiêng 0.3m — đúng
                // hình học nền đắp thật. Chặn trên 12m: cao hơn nữa thì đó là
                // cầu cạn (đã đánh `bridge` ⇒ `floating`, không vẽ taluy).
                const gSide = getAcc(this._roadBucket(seg.class) + "__BODY__");
                gSide.skirt(pts, bottoms, floating || deep > 1.2,
                            floating ? 0 : 12.0);
            }

            // median + shoulder theo Road Type Profile (Phase 2)
            const prof = this._roadProfile(seg.class);
            const hasMedian = !!prof.hasMedian && !seg.bridge;
            const hasShoulder = !!prof.hasShoulder && w >= 9;
            if (hasMedian || hasShoulder) {
                const mw = prof.medianW || (seg.class === "EXPRESSWAY" ? 1.6 : 0.8);
                const sw = prof.shoulderW || (seg.class === "EXPRESSWAY" ? 2.6 : 1.2);
                const strip = (off, halfW, yOff) => {
                    const c = [
                        [p1x + nx * (off + halfW), p1z + nz * (off + halfW)],
                        [p2x + nx * (off + halfW), p2z + nz * (off + halfW)],
                        [p2x + nx * (off - halfW), p2z + nz * (off - halfW)],
                        [p1x + nx * (off - halfW), p1z + nz * (off - halfW)]
                    ];
                    const cp = clipRect(c, minX, maxX, minZ, maxZ);
                    if (cp.length < 3) return;
                    const v = cp.map(([px, pz]) => {
                        const t = clamp(((px - p1x) * dx + (pz - p1z) * dz) / (len * len), 0, 1);
                        return [px, lerp(y1, y2, t) + yOff, pz];
                    });
                    return v;
                };
                if (hasMedian) {
                    const med = strip(0, mw, 0.02);
                    if (med) getAcc("__MEDIAN__").poly(med);
                    // dải phản quang/hộ lan giả nhẹ cho cao tốc (2 mép median)
                    if (prof.kind === "expressway") {
                        for (const sgn of [-1, 1]) {
                            const edge = strip(sgn * (mw * 0.5 + 0.08), 0.08, 0.028);
                            if (edge) getAcc("__LINE__").poly(edge);
                        }
                    }
                }
                if (hasShoulder) {
                    for (const s of [-1, 1]) {
                        const sh = strip(s * (hw - sw * 0.5), sw * 0.5, 0.015);
                        if (sh) getAcc("__SHOULDER__").poly(sh);
                    }
                }
            }

            // TRIM THỨC PHỤ (dùng cho vỉa hè + vạch bên dưới): floor-trim
            // (giao lỡ >= 3 nhánh) gộp MAX với bend-trim (node bend 2 nhánh —
            // vạch/vỉa hè không lao qua node bend; quad MẶT đường KHÔNG cắt
            // bend — `_segTrim`/`_bendDecorr`).
            const [tA_, tB_] = this._trimOf(seg.id);
            const [bA_, bB_] = this._bendDecorrTrimOf(seg.id);
            // Phase 3: th?m buffer nh? ?? kh?ng v?ch ch?m m?p junction polygon.
            const jBufA = tA_ > 0 ? 0.8 : 0;
            const jBufB = tB_ > 0 ? 0.8 : 0;
            const trA = Math.max(tA_ + jBufA, bA_), trB = Math.max(tB_ + jBufB, bB_);

            // VỈA HÈ ở vùng đô thị + khu dân cư + khu công nghiệp — chi tiết phố VN
                        // Vỉa hè theo profile + context đô thị (Phase 2)
            const prof2 = this._roadProfile(seg.class);
            const isUrbanContext = (p1.region === "URBAN" || p2.region === "URBAN" ||
                                 seg.class === "COMMERCIAL" || seg.class === "RESIDENTIAL" ||
                                 seg.class === "INDUSTRIAL_ACCESS" || seg.class === "STATION_ACCESS");
            const hasSidewalk = prof2.hasSidewalk && isUrbanContext && (prof2.hasSidewalk === true || isUrbanContext);
            if (hasSidewalk && w >= 7) {
                // sidewalk + lane line dA1ng chung bA3 trim: c��_t theo bend �`���
                // v��%a hA" khA'ng vA�t qua node bend ch���m vA�o patch gA3c ngoA�i.
                const c1x = trA > 0 ? p1x + ux * (trA * 0.9) : p1x;
                const c1z = trA > 0 ? p1z + uz * (trA * 0.9) : p1z;
                const c2x = trB > 0 ? p2x - ux * (trB * 0.9) : p2x;
                const c2z = trB > 0 ? p2z - uz * (trB * 0.9) : p2z;
                const sw = 3.0;
                for (const s of [-1, 1]) {
                    const off = s * (hw + sw * 0.5);
                    const c = [
                        [c1x + nx * (off - sw * 0.5), c1z + nz * (off - sw * 0.5)],
                        [c2x + nx * (off - sw * 0.5), c2z + nz * (off - sw * 0.5)],
                        [c2x + nx * (off + sw * 0.5), c2z + nz * (off + sw * 0.5)],
                        [c1x + nx * (off + sw * 0.5), c1z + nz * (off + sw * 0.5)]
                    ];
                    const cp = clipRect(c, minX, maxX, minZ, maxZ);
                    if (cp.length >= 3) {
                        const v = cp.map(([px, pz]) => {
                            const t = clamp(((px - p1x) * dx + (pz - p1z) * dz) / (len * len), 0, 1);
                            return [px, lerp(y1, y2, t) + 0.14, pz];
                        });
                        getAcc("__SIDEWALK__").poly(v);
                    }
                }
            }

            // VẠCH KẺ ĐƯỜNG — rebuild: module topology-aware thay thế inline cũ.
            // Input: graph + lane metadata thật + trim topology của giao lộ.
            // Output: quad gộp vào __LINE__ / __LDASH__ (1 mesh/bucket/chunk).
            // Không dùng bán kính cố định, không reset phase ở mỗi segment.
            if (this._markings && !this._markings.shouldSkip(
                    seg, p1, p2, (x, z) => this._insideStationYard(x, z))) {
                const junctionTest = (x, z, y) => this._pointInsideJunctionPatch(x, z, y);
                this._markings.emitSegment(seg, {
                    p1x, p1z, p2x, p2z, y1, y2,
                    ux, uz, nx, nz, len,
                    minX, maxX, minZ, maxZ,
                    trimA: trA, trimB: trB,
                    clipRect, getAcc, lift: 0,   // y1/y2 ?`A? g??"m roadLift
                    isInsideJunction: junctionTest
                });
            }

            // CẦU: nhịp cầu + lan can 2 bên (đường cắt sông do generator đánh dấu)
            if (seg.bridge) {
                const my = (y1 + y2) * 0.5;
                const deck = new THREE.Mesh(this._geos.unitBox, this._mats.concrete);
                deck.scale.set(w + 3, 1.1, len + 1);
                deck.position.set((p1x + p2x) / 2, my - 0.75, (p1z + p2z) / 2);
                deck.rotation.y = Math.atan2(dx, dz);
                deck.updateMatrix();
                deck.matrixAutoUpdate = false;
                parent.add(deck);
                for (const sgn of [-1, 1]) {
                    const rail = new THREE.Mesh(this._geos.unitBox, this._mats.metal);
                    rail.scale.set(0.35, 1.2, len + 1);
                    rail.position.set(
                        (p1x + p2x) / 2 + nx * (w * 0.5 + 1.2) * sgn,
                        my + 0.6,
                        (p1z + p2z) / 2 + nz * (w * 0.5 + 1.2) * sgn
                    );
                    rail.rotation.y = Math.atan2(dx, dz);
                    rail.updateMatrix();
                    rail.matrixAutoUpdate = false;
                    parent.add(rail);
                }
            }

            // TRỤ: cho cầu do generator đánh dấu (seg.pier) VÀ cho đoạn thường
            // nhưng cao >12m so với terrain (đường trên cao thực sự) — nếu
            // không có trụ, đoạn đó trông như đường treo.
            if (seg.pier || needsPier) {
                    // P80: TRỤ PHẢI DÀI TỚI MẶT ĐẤT. Bản trước dùng chiều cao
                    // CỐ ĐỊNH 10m đặt ở `my - 6`, nên cầu cạn cao 36-45m
                    // (IC_TL720, IC_QL55, tỉnh lộ bắc thung lũng) vẫn hở
                    // 26-35m dưới đáy trụ — nhìn như đường treo giữa không
                    // trung. Đo trên data p79: 67 node clearance >8m, cao
                    // nhất 45.1m. Giờ đo mặt đất ngay dưới và kéo trụ tới đó.
                    // RẢI NHIỀU TRỤ: nhịp cầu cạn thật 30-50m. Một trụ giữa
                    // đoạn 403m (chuỗi s_9207..s_9229) trông như cột chống
                    // giữa trời. Số trụ theo chiều dài, chặn trên 8 để đoạn
                    // dài không sinh hàng chục box.
                    const nPier = clamp(Math.round(len / 42), 1, 8);
                    const spanX = p2x - p1x, spanZ = p2z - p1z;
                    // GOM vào accumulator của chunk (1 mesh/chunk) thay vì 1
                    // mesh/trụ: 51 cầu × tới 8 trụ = ~400 draw call, quá nặng
                    // cho máy yếu. Trụ là box nên dựng bằng quad cũng rẻ.
                    const gPier = getAcc("__PIER__");
                    const hwP = w * 0.25;              // nửa cạnh trụ
                    for (let k = 1; k <= nPier; k++) {
                        const tk = k / (nPier + 1);
                        // dùng ĐÚNG đoạn đã cắt lùi (`p1x..p2x`), không dùng
                        // vector gốc `dx/dz` — nếu không trụ cuối có thể lòi
                        // ra ngoài đầu cầu khi hai đầu bị trim nhiều.
                        const px = p1x + spanX * tk, pz = p1z + spanZ * tk;
                        // CHỈ vẽ trụ thuộc chunk NÀY. Segment vắt qua 2 chunk
                        // được `_addChunkRoadsBuild` gọi ở cả 2 (mỗi chunk clip
                        // phần mặt đường của mình), nhưng trụ thì không clip —
                        // thiếu guard sẽ double-draw + z-fighting ở biên chunk.
                        if (px < minX || px > maxX || pz < minZ || pz > maxZ) continue;
                        const py = y1 + (y2 - y1) * tk;
                        // P91: trụ đứng trên mặt đường khác = chắn làn xe.
                        if (this._pierHitsRoad(px, pz, py - 0.75, seg.id)) continue;
                        const gnd = this.world.getElevation(px, pz);
                        const top = py - 0.75;          // đáy dầm cầu
                        const bot = Math.min(gnd - 0.3, top - 1.0);
                        if (top - bot < 0.5) continue;
                        // 4 mặt bên của trụ (bỏ mặt trên/dưới: bị dầm che /
                        // nằm dưới đất). Thứ tự đỉnh phải cho normal HƯỚNG RA
                        // NGOÀI (kiểm bằng cross product), nếu không trụ bị
                        // tối do normal quay vào trong.
                        const c00 = [px - hwP, top, pz - hwP];
                        const c10 = [px + hwP, top, pz - hwP];
                        const c11 = [px + hwP, top, pz + hwP];
                        const c01 = [px - hwP, top, pz + hwP];
                        const d00 = [c00[0], bot, c00[2]];
                        const d10 = [c10[0], bot, c10[2]];
                        const d11 = [c11[0], bot, c11[2]];
                        const d01 = [c01[0], bot, c01[2]];
                        gPier.quad(c00, c10, d10, d00);   // -Z
                        gPier.quad(c10, c11, d11, d10);   // +X
                        gPier.quad(c11, c01, d01, d11);   // +Z
                        gPier.quad(c01, c00, d00, d01);   // -X
                    }
                }

            // hầm: vỏ hầm (Box side=BackSide) + 2 cổng hầm
            if (seg.class === "TUNNEL") {
                const shellMat = this._mats.tunnelShell;
                const shell = new THREE.Mesh(this._geos.unitBox, shellMat);
                shell.scale.set(w + 7, 13, len + 3);
                const my = (y1 + y2) * 0.5;
                shell.position.set((p1x + p2x) / 2, my + 3.5, (p1z + p2z) / 2);
                shell.rotation.y = Math.atan2(dx, dz);
                shell.updateMatrix();
                shell.matrixAutoUpdate = false;
                parent.add(shell);

                for (const [p, other] of [[p1, p2], [p2, p1]]) {
                    const g = new THREE.Mesh(this._geos.unitBox, this._mats.tunnelPortal);
                    g.scale.set(w + 6, 11, 1.4);
                    g.position.set(p.x, (typeof p.y === "number" ? p.y : 0) + 4.0, p.z);
                    g.rotation.y = Math.atan2(other.x - p.x, other.z - p.z);
                    g.updateMatrix();
                    g.matrixAutoUpdate = false;
                    parent.add(g);
                }
            }
            // dừng đúng ngân sách giữa 2 segment: frame sau chạy tiếp từ st.i
            if (performance.now() >= deadline) { st.i++; return false; }
        }

        // ---- SÂN GIAO LỠ (rule 12/13) ---------------------------------
        // 1 polygon giao lỡ thay cho N quad chồng nhau. Đây là thứ CHỐNG
        // z-fighting + chặn mép đường cắt ngang. Cùng bucket material với
        // nhánh ưu tiên nên mặt giao lỡ đồng nhất với đường chính.
        const jids = this._junctionByChunk ? this._junctionByChunk.get(key) : null;
        if (jids) {
            for (; st.j < jids.length; st.j++) {
                const J = this._junctions.get(jids[st.j]);
                if (!J) continue;
                const cp = clipRect(J.poly.map(v => [v[0], v[1]]), minX, maxX, minZ, maxZ);
                if (cp.length < 3) continue;
                getAcc("__JUNCTION__" + J.bucket).poly(cp.map(p => {
                    // nội suy cao độ: gần cạnh polygon nào thì lấy y của cạnh đó
                    let bestY = J.y, bestD = Infinity;
                    for (let k = 0; k < J.poly.length; k++) {
                        const a = J.poly[k], b = J.poly[(k + 1) % J.poly.length];
                        const ex = b[0] - a[0], ez = b[1] - a[1];
                        const l2 = ex * ex + ez * ez;
                        if (l2 < 1e-9) continue;
                        let t = ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / l2;
                        t = clamp(t, 0, 1);
                        const d = hypot2(p[0] - (a[0] + ex * t), p[1] - (a[1] + ez * t));
                        if (d < bestD) { bestD = d; bestY = a[2] + (b[2] - a[2]) * t; }
                    }
                    return [p[0], bestY + this._roadLift(), p[1]];
                }));

                // VỈA HÈ GÓC TẠI GIAO LỠ (rule 12: curb / sidewalk)
                // Cạnh nào KHÔNG phải miệng đường là cạnh "góc" -> vẽ lề
                // cao 0.14m. Không có bước này thì giao lỡ trần trụi, mất hết
                // dấu hiệu ngã giao trong phố.
                if (J.urban && J.curbEdges && J.curbEdges.length) {
                    const cacc = getAcc("__SIDEWALK__");
                    for (let k = 0; k < J.curbEdges.length; k++) {
                        const a = J.curbEdges[k][0], b2 = J.curbEdges[k][1];
                        let ex = b2[0] - a[0], ez = b2[1] - a[1];
                        const el = hypot2(ex, ez);
                        if (el < 0.4) continue;
                        ex /= el; ez /= el;
                        const px = -ez, pz = ex;          // vuông goc ra ngoài
                        const t2 = 0.45;                  // be rong le
                        const c = [
                            [a[0], a[1]], [b2[0], b2[1]],
                            [b2[0] + px * t2, b2[1] + pz * t2],
                            [a[0] + px * t2, a[1] + pz * t2]
                        ];
                        const sc2 = clipRect(c, minX, maxX, minZ, maxZ);
                        if (sc2.length < 3) continue;
                        cacc.poly(sc2.map(p => [p[0], this._junctionEdgeY(J, p) + 0.14 + this._roadLift(), p[1]]));
                    }
                }

                // VẠCH DỪNG (rule 12): nhánh nhỏ phải dừng trước miệng giao lỡ.
                // QUAD THẬT: 2 đỉnh dọc theo cạnh cắt (vuông góc trục đường),
                // 2 đỉnh còn lại định chiều dày theo trục đường. Bản cũ dựng
                // sn=(-cos,-sin) với rot=atan2(dx,dz) => sn=-dz,-dx KHÔNG vuông
                // góc với (dx,dz) (chỉ đúng khi dx*dz=0), và cả 4 đỉnh cùng nằm
                // trên 1 đường thẳng => quad diện tích 0 => không bao giờ hiện.
                for (let k = 0; k < J.stopLines.length; k++) {
                    const sl = J.stopLines[k];
                    if (sl.x < minX - sl.hw - 4 || sl.x > maxX + sl.hw + 4 ||
                        sl.z < minZ - sl.hw - 4 || sl.z > maxZ + sl.hw + 4) continue;
                    const px = -sl.dz, pz = sl.dx;      // vuông góc trục đường
                    const t = 0.42;
                    const c = [
                        [sl.x + px * sl.hw, sl.z + pz * sl.hw],
                        [sl.x - px * sl.hw, sl.z - pz * sl.hw],
                        [sl.x - px * sl.hw - sl.dx * t, sl.z - pz * sl.hw - sl.dz * t],
                        [sl.x + px * sl.hw - sl.dx * t, sl.z + pz * sl.hw - sl.dz * t]
                    ];
                    const sc = clipRect(c, minX, maxX, minZ, maxZ);
                    if (sc.length < 3) continue;
                    getAcc("__STOPLINE__").poly(sc.map(p => [p[0], sl.y + this._roadLift() + 0.035, p[1]]));
                }

                // VẠCH SANG ĐƯỜNG NGƯỜI ĐI BỘ: sọc dọc trục đường (QCVN 41),
                // dài 2.0m dọc trục, rộng 0.55m, cách 1.1m, trung tâm tại
                // trim+2.2 — nằm TRƯỚC vạch dừng (trim+4.4).
                for (let k = 0; k < J.crossWalks.length; k++) {
                    const cw = J.crossWalks[k];
                    if (cw.x < minX - cw.hw - 4 || cw.x > maxX + cw.hw + 4 ||
                        cw.z < minZ - cw.hw - 4 || cw.z > maxZ + cw.hw + 4) continue;
                    const px = -cw.dz, pz = cw.dx;      // vuông góc trục đường
                    for (let i = 0; i < cw.count; i++) {
                        const off = (i - (cw.count - 1) / 2) * 1.1;
                        const sx = cw.x + px * off, sz = cw.z + pz * off;
                        const c = [
                            [sx + px * 0.275 + cw.dx * 1.0, sz + pz * 0.275 + cw.dz * 1.0],
                            [sx - px * 0.275 + cw.dx * 1.0, sz - pz * 0.275 + cw.dz * 1.0],
                            [sx - px * 0.275 - cw.dx * 1.0, sz - pz * 0.275 - cw.dz * 1.0],
                            [sx + px * 0.275 - cw.dx * 1.0, sz + pz * 0.275 - cw.dz * 1.0]
                        ];
                        const sc = clipRect(c, minX, maxX, minZ, maxZ);
                        if (sc.length < 3) continue;
                        getAcc("__XWALK__").poly(sc.map(p => [p[0], cw.y + this._roadLift() + 0.045, p[1]]));
                    }
                }
                // dừng đúng ngân sách giữa 2 junction: frame sau chạy tiếp từ st.j
                if (performance.now() >= deadline) { st.j++; return false; }
            }
        }

        // ---- MESH TỪ ACCUMULATOR (cắt lát tiếp: build geometry từng bucket) --
        if (st.buckets === null) st.buckets = [...acc.entries()];
        for (; st.k < st.buckets.length; st.k++) {
            const [cls, a] = st.buckets[st.k];
            if (a.empty) continue;
            let mat;
            if (cls === "__MEDIAN__") mat = this._mats.median;
            else if (cls === "__SHOULDER__") mat = this._mats.shoulder;
            else if (cls === "__LINE__") mat = this._mats.laneLine;
            else if (cls === "__LDASH__") mat = this._mats.laneLine;
            else if (cls === "__SIDEWALK__") mat = this._mats.sidewalk;
            else if (cls === "__STOPLINE__") mat = this._mats.laneLine;
            else if (cls === "__XWALK__") mat = this._mats.laneLine;
            else if (cls === "__PIER__") mat = this._mats.concrete;
            else if (cls.slice(-8) === "__BODY__")
                mat = this._matByClass(cls.slice(0, -8));
            else if (cls.indexOf("__JUNCTION__") === 0) mat = this._matByClass(cls.slice(12));
            else mat = this._matByClass(cls);
            parent.add(a.build(mat, `road_${cls}`));
            if (performance.now() >= deadline) { st.k++; return false; }
        }
        return true;
    }

    // -------------------------------------------------------------- terrain
    // BENCH ĐƯỜNG — vá lỗi đường bị chôn/bị treo.
    // Mặt đường vẽ ở node.y, terrain vẽ ở getElevation(x,z). Hai nguồn đó lệch
    // nhau tới ±8m (_grade_roads cắt/đắp node.y) nên đo được 22.9% km đường
    // bị terrain phủ (chìm) và 23% bị lơ lửng. Cái này dựng một lưới cao độ
    // 8m khớp ĐÚNG lưới terrain (33x33/chunk) rồi ép terrain bám theo mặt
    // đường trong băng hẹp — đường nằm trên nền đắp/cắt như thật.
    // KHÔNG áp cho cầu/hầm (nước/đèo phải giữ nguyên).
    // BENCH NỀN ĐƯỜNG (grid 33×33): phần CẤP PHÁT state — rẻ. Phần NẶNG là
    // vòng duyệt segment bên dưới (đo được 13.15ms cho chunk 119 segment) nên
    // nó được tách ra chạy theo deadline qua _buildRoadBenchStep — drain tự
    // resume giữa 2 segment, giống hệt cách cắt của _addChunkRoadsBuild.
    _buildRoadBenchCreate(cx, cz) {
        if (!this.roadGraph || !this._segByChunk) return null;
        const sids = this._segByChunk.get(cx + "," + cz);
        if (!sids || !sids.length) return null;
        const N = 33, step = CHUNK_SIZE / (N - 1);
        const x0 = cx * CHUNK_SIZE;
        const z0 = cz * CHUNK_SIZE;
        return {
            sids, N, step, x0, z0,
            Y: new Float32Array(N * N).fill(NaN),
            D: new Float32Array(N * N).fill(Infinity),
            HW: new Float32Array(N * N),
            i: 0, hit: false, result: null,
        };
    }

    // Bọc SYNC — giữ nguyên hành vi cũ cho caller 5 tham số của _terrainCreate
    // (warmup, _addChunkTerrain): chạy hết + trả result y như trước.
    _buildRoadBench(cx, cz) {
        const st = this._buildRoadBenchCreate(cx, cz);
        if (!st) return null;
        this._buildRoadBenchStep(st, Infinity);
        return st.result;
    }

    // Chạy tiếp 1 chunk: true = xong (st.result sẵn sàng), false = hết deadline
    // giữa 2 segment — gọi lại để chạy tiếp đúng chỗ (st.i đã tiến trước khi về).
    _buildRoadBenchStep(st, deadline) {
        const N = st.N, step = st.step, x0 = st.x0, z0 = st.z0;
        const Y = st.Y, D = st.D, HW = st.HW;
        const sids = st.sids;
        for (; st.i < sids.length; st.i++) {
            const sid = sids[st.i];
            const seg = this.roadGraph.getSegment(sid);
            if (!seg || seg.bridge || seg.class === "TUNNEL") continue;
            const p1 = this.roadGraph.getNode(seg.from);
            const p2 = this.roadGraph.getNode(seg.to);
            if (!p1 || !p2) continue;
            const hw = (seg.width || 12) * 0.5;
            const reach = hw + 14.0;
            const dx = p2.x - p1.x, dz = p2.z - p1.z;
            const l2 = dx * dx + dz * dz;
            if (l2 <= 0) continue;
            const i0 = clamp(Math.floor((Math.min(p1.x, p2.x) - reach - x0) / step), 0, N - 1);
            const i1 = clamp(Math.ceil((Math.max(p1.x, p2.x) + reach - x0) / step), 0, N - 1);
            const j0 = clamp(Math.floor((Math.min(p1.z, p2.z) - reach - z0) / step), 0, N - 1);
            const j1 = clamp(Math.ceil((Math.max(p1.z, p2.z) + reach - z0) / step), 0, N - 1);
            const y1 = typeof p1.y === "number" ? p1.y : this.world.getElevation(p1.x, p1.z);
            const y2 = typeof p2.y === "number" ? p2.y : this.world.getElevation(p2.x, p2.z);
            // Đoạn lệch terrain > 12m là cầu vượt/đường trên cao (node.y do
            // _fix_bridge_heights nâng) — KHÔNG đắp nền 72m xuống đất bên dưới.
            if (Math.abs(y1 - this.world.getElevation(p1.x, p1.z)) > 12.0) continue;
            if (Math.abs(y2 - this.world.getElevation(p2.x, p2.z)) > 12.0) continue;
            for (let j = j0; j <= j1; j++) {
                const wz = z0 + j * step;
                for (let i = i0; i <= i1; i++) {
                    const wx = x0 + i * step;
                    let t = ((wx - p1.x) * dx + (wz - p1.z) * dz) / l2;
                    t = clamp(t, 0, 1);
                    const ex = wx - (p1.x + dx * t), ez = wz - (p1.z + dz * t);
                    const d = Math.sqrt(ex * ex + ez * ez);
                    if (d > reach) continue;
                    const k = j * N + i;
                    if (d < D[k]) { D[k] = d; Y[k] = lerp(y1, y2, t); HW[k] = hw; st.hit = true; }
                }
            }
            // Hết ngân sách -> tiến con trỏ rồi về; frame sau chạy tiếp segment kế.
            if (performance.now() >= deadline) { st.i++; return false; }
        }
        st.result = st.hit ? { Y, D, HW, N, step, x0, z0 } : null;
        return true;
    }

    // --- Terrain dựng theo slice theo deadline (xem _drainChunkBuilds stage 0) ---
    // TRƯỚC: cả vòng elevation + màu + normals chạy một lần = 100–223ms mỗi chunk;
    // lái nhanh vào vùng mới (vượt ~100km/h) nhiều chunk vào queue liên tục ->
    // dồn thành "treo vài giây lần đầu". GIỜ: _terrainCreate chỉ cấp phát (rẻ),
    // _terrainBuild làm từng đoạn rồi kiểm deadline, hết ngân sách thì frame sau
    // chạy tiếp đúng chỗ dở. _addChunkTerrain (API cũ, _tryBuildChunk dùng) =
    // create + build(Infinity) — dựng đủ một lần như trước.
    // `deferBench` (drain dùng): KHÔNG chạy bench nền đường ngay một cục — trả
    // state `benchSt` để _buildRoadBenchStep chạy theo deadline rồi gán `bench`.
    // Caller 5 tham số (warmup/_addChunkTerrain) giữ y nguyên hành vi cũ.
    _terrainCreate(cx, cz, parent, px, pz, deferBench = false) {
        const originX = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
        const originZ = cz * CHUNK_SIZE + CHUNK_SIZE / 2;
        // LOD terrain: chunk gần dùng lưới 32, chunk xa dùng 16 (tiết kiệm ~60%
        // tam giac o vong ngoai). Fog che het nen KHONG mat chi tiet nhin thay.
        let seg = TERRAIN_SEG;
        if (px !== undefined && pz !== undefined) {
            const d = hypot2(originX - px, originZ - pz);
            if (d > 3.2 * CHUNK_SIZE) seg = TERRAIN_SEG_LOD;
        }
        const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, seg, seg);
        const st = {
            cx, cz, parent, originX, originZ, geo, seg,
            pos: geo.attributes.position,
            colors: new Float32Array(geo.attributes.position.count * 3),
            bench: null,
            benchSt: null,
            benchDone: true,
            sea: this.world.seaLevel,
            hasSea: false, i: 0,
        };
        if (deferBench) {
            st.benchSt = this._buildRoadBenchCreate(cx, cz);
            st.benchDone = !st.benchSt;   // không có segment -> coi như xong (bench = null)
        } else {
            st.bench = this._buildRoadBench(cx, cz);
        }
        return st;
    }

    // Chạy tiếp việc dựng terrain 1 chunk: true = xong (mesh + nước + sông đã
    // gắn vào parent), false = hết deadline giữa chừng (gọi lại để chạy tiếp).
    _terrainBuild(st, deadline) {
        const pos = st.pos;
        const originX = st.originX;
        const originZ = st.originZ;
        const geo = st.geo;
        const colors = st.colors;
        const sea = st.sea;
        const bench = st.bench;
        const cSand = _TERRAIN_PALETTE.sand;
        const cGrass = _TERRAIN_PALETTE.grass;
        const cGrass2 = _TERRAIN_PALETTE.grass2;
        const cDry = _TERRAIN_PALETTE.dry;
        const cDry2 = _TERRAIN_PALETTE.dry2;
        const cRock = _TERRAIN_PALETTE.rock;
        const cDirt = _TERRAIN_PALETTE.dirt;
        const cUrban = _TERRAIN_PALETTE.urban;
        const tmp = _TERRAIN_TMP_COLOR;
        // 1 vòng: height + màu (dùng chung kết quả quét corridor/bờ) — cắt lát
        // theo deadline: mỗi 32 đỉnh mới kiểm 1 lần, quá hạn -> false, frame sau
        // chạy tiếp đúng st.i (vòng chỉ têu ngân sách chung chứ không vượt).
        for (; st.i < pos.count; st.i++) {
            const i = st.i;
            if ((i & 31) === 0 && performance.now() >= deadline) return false;
            const wx = pos.getX(i) + originX;
            const wz = originZ - pos.getY(i);   // TRƯỚC rotateX(-PI/2): local Y -> -world Z
            const info = this.world.getElevationInfo(wx, wz);
            let h = info.h;
            // ép terrain bám mặt đường (xem _buildRoadBench)
            if (bench) {
                const gi = Math.round((wx - bench.x0) / bench.step);
                const gj = Math.round((wz - bench.z0) / bench.step);
                if (gi >= 0 && gi < bench.N && gj >= 0 && gj < bench.N) {
                    const k = gj * bench.N + gi;
                    const by = bench.Y[k];
                    if (by === by) {
                        const inner = bench.HW[k] + 1.5;
                        const outer = inner + 12.0;
                        const d = bench.D[k];
                        if (d <= inner) h = by;
                        else {
                            let t = (d - inner) / (outer - inner);
                            t = t * t * (3 - 2 * t);
                            h = lerp(by, h, t);
                        }
                    }
                }
            }
            // rotateX(-PI/2) anh xa (x,y,z_local) -> (x, z_local, -y): world Y = z_local.
            // Vi the PHAI la +h. Dau -h (uncommitted) lam terrain render o Y = -h
            // trong duong van o +node.y -> khe hloat = node.y + h ~ 2*h: gan spawn
            // (h~2.8m) gap ~6m, len doi (h~74m) gap ~150m -> "duong bay len cao
            // dan tren toan map". Cau van dung vi deck cung dung node.y + roadLift.
            pos.setZ(i, h);
            if (info.h < sea) st.hasSea = true;
            if (info.h < sea + 0.4) tmp.copy(cSand);
            else if (info.h > 180) tmp.copy(cRock);
            else if (info.p && info.p.arid > 0.55) {
                // pha cỏ khô 2 sắc theo noise -> đồng cỏ không bằng phẳng
                const n = fract(Math.sin(wx * 0.013 + wz * 0.021) * 43758.5453);
                tmp.copy(cDry).lerp(cDry2, n);
            } else if (info.d < 260) {
                const n = fract(Math.sin(wx * 0.019 + wz * 0.011) * 24634.6345);
                tmp.copy(cSand).lerp(cDirt, n * 0.55);
            } else {
                // đồng cỏ: 3 sắc xanh xen kẽ theo tần số thấp + cao
                const n1 = fract(Math.sin(wx * 0.0071 + wz * 0.0053) * 15731.743);
                const n2 = fract(Math.sin(wx * 0.031 + wz * 0.027) * 9781.13);
                tmp.copy(cGrass).lerp(cGrass2, n1 * 0.7 + n2 * 0.3);
                // GIẢM CỎ THEO urban: khu đô thị (urban > 0.7) ít cỏ, nhiều đất/bê tông
                const urb = info.p?.urban || 0;
                if (urb > 0.7) {
                    const t = Math.min(1, (urb - 0.7) / 0.3); // 0.7->1.0
                    tmp.lerp(cUrban, t * 0.85); // tối đa 85% đổi sang xám
                }
            }
            colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
        }
        // SEAM LOD 32↔16: mép chunk xa nội suy thẳng giữa 2 đỉnh cách 16m,
        // mép chunk gần có thêm đỉnh ở giữa (8m) lấy mẫu riêng -> rạn nứt khi
        // LOD đổi theo khoảng cách. Ép đỉnh lẻ nằm đúng đường nối đó (cùng
        // phép nội suy hai bên) — không bỏ chi tiết ở bên trong chunk.
        if (st.seg === TERRAIN_SEG && TERRAIN_SEG === TERRAIN_SEG_LOD * 2) {
            const stride = st.seg + 1;
            for (let k = 1; k < st.seg; k += 2) {
                const top = k, bottom = st.seg * stride + k;
                const left = k * stride, right = k * stride + st.seg;
                pos.setZ(top, (pos.getZ(top - 1) + pos.getZ(top + 1)) * 0.5);
                pos.setZ(bottom, (pos.getZ(bottom - 1) + pos.getZ(bottom + 1)) * 0.5);
                pos.setZ(left, (pos.getZ(left - stride) + pos.getZ(left + stride)) * 0.5);
                pos.setZ(right, (pos.getZ(right - stride) + pos.getZ(right + stride)) * 0.5);
            }
        }
        geo.rotateX(-Math.PI / 2);
        geo.computeVertexNormals();
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

        const mesh = new THREE.Mesh(geo, this._terrainMat);
        mesh.position.set(originX, 0, originZ);     // rule 37: đúng world position
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        mesh.name = `terrain_${st.cx}_${st.cz}`;
        st.parent.add(mesh);

        if (st.hasSea) {
            // 1 mesh/chunk, 8x8 luoi: mau theo DO SAU (nen manh -> xanh sau)
            const wg = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 8, 8);
            const wp = wg.attributes.position;
            const wc = new Float32Array(wp.count * 3);
            const shallow = new THREE.Color(0x6fc4cf);
            const mid = new THREE.Color(0x2f8ba6);
            const deep = new THREE.Color(0x14506e);
            const wtmp = new THREE.Color();
            for (let i = 0; i < wp.count; i++) {
                const gx = wp.getX(i) + originX;
                const gz = wp.getY(i) + originZ;
                const depth = Math.max(0, sea - this.world.getElevationInfo(gx, gz).h);
                if (depth < 3) wtmp.copy(shallow);
                else if (depth < 16) wtmp.copy(shallow).lerp(mid, (depth - 3) / 13);
                else wtmp.copy(mid).lerp(deep, clamp((depth - 16) / 34, 0, 1));
                wc[i * 3] = wtmp.r; wc[i * 3 + 1] = wtmp.g; wc[i * 3 + 2] = wtmp.b;
            }
            wg.setAttribute("color", new THREE.BufferAttribute(wc, 3));
            const w = new THREE.Mesh(wg, this._mats.waterDepth);
            w.rotation.x = -Math.PI / 2;
            w.position.set(originX, sea, originZ);
            w.matrixAutoUpdate = false;
            w.updateMatrix();
            w.name = `water_${st.cx}_${st.cz}`;
            st.parent.add(w);
        }

        this._addChunkRivers(st.cx, st.cz, st.parent, sea);
        return true;
    }

    // API cũ (đồng bộ, dựng đủ một lần) — _tryBuildChunk và đường dẫn fallback.
    _addChunkTerrain(cx, cz, parent, px, pz) {
        this._terrainBuild(this._terrainCreate(cx, cz, parent, px, pz), Infinity);
    }

    // Mặt nước sông/hồ trong chunk (nước đứng y = seaLevel + 0.15)
    _addChunkRivers(cx, cz, parent, sea) {
        if (!this.world.rivers.length && !this.world.lakes.length) return;
        const minX = cx * CHUNK_SIZE, maxX = minX + CHUNK_SIZE;
        const minZ = cz * CHUNK_SIZE, maxZ = minZ + CHUNK_SIZE;
        const level = sea + 0.15;
        const acc = new MeshAccum();

        for (const r of this.world.rivers) {
            const poly = r.poly;
            const half = r.width * 0.5;
            for (let i = 0; i < poly.length - 1; i++) {
                const a = poly[i], b = poly[i + 1];
                const dx = b[0] - a[0], dz = b[1] - a[1];
                const L = hypot2(dx, dz);
                if (L < 1) continue;
                // bỏ qua đoạn nằm ngoài chunk (có padding để nước không bị cắt)
                if (Math.max(a[0], b[0]) < minX - half || Math.min(a[0], b[0]) > maxX + half) continue;
                if (Math.max(a[1], b[1]) < minZ - half || Math.min(a[1], b[1]) > maxZ + half) continue;
                const ux = dx / L, uz = dz / L;
                const nx = -uz, nz = ux;
                const corners = [
                    [a[0] + nx * half, a[1] + nz * half], [b[0] + nx * half, b[1] + nz * half],
                    [b[0] - nx * half, b[1] - nz * half], [a[0] - nx * half, a[1] - nz * half]
                ];
                const clipped = clipRect(corners, minX, maxX, minZ, maxZ);
                if (clipped.length < 3) continue;
                acc.poly(clipped.map(p => [p[0], level, p[1]]));
            }
        }
        for (const lk of this.world.lakes) {
            if (lk.x + lk.rx < minX || lk.x - lk.rx > maxX) continue;
            if (lk.z + lk.rz < minZ || lk.z - lk.rz > maxZ) continue;
            const seg = 14;
            const pts = [];
            for (let k = 0; k <= seg; k++) {
                const ang = 2 * Math.PI * k / seg;
                const ca = Math.cos(lk.rot), sa = Math.sin(lk.rot);
                const lx = Math.cos(ang) * lk.rx, lz = Math.sin(ang) * lk.rz;
                pts.push([lk.x + lx * ca - lz * sa, lk.z + lx * sa + lz * ca]);
            }
            const clipped = clipRect(pts, minX, maxX, minZ, maxZ);
            if (clipped.length >= 3) acc.poly(clipped.map(p => [p[0], level, p[1]]));
        }
        if (!acc.empty) {
            const m = acc.build(this._mats.water, `river_${cx}_${cz}`);
            m.renderOrder = 1;
            parent.add(m);
        }
    }

    // ------------------------------------------------------------ buildings
    // MỖI KIỂU NHÀ LÀ MỘT HÌNH KHÁC NHAU (xem `HOUSE_ARCHETYPES` trong
    // tools/map_generator.py): thân nhà + cánh chữ L + tầng 2 lùi + nhà sàn
    // + mái nghi / mái tôn đơn / mái bằng có lan can. KHÔNG dùng lại 1 hộp
    // + 1 mái cho tất cả rồi đổi màu — đó là "100 bản recolor", không phải
    // 100 kiểu nhà.
    // Draw call/chunk: 2 thân (bodies/trim) + 2 mái = 4 (trước: 3 thân +
    // 3 chi tiết = 6). Màu mỗi instance đi qua instanceColor.
    _addChunkBuildings(buildings, parent, far = false, ownerEntry = null) {
        if (!buildings || buildings.length === 0) return;
        // Bug 8 (va chạm môi trường): thân nhà = OBB tĩnh trong collisionSystem.
        // Colliders được lưu theo `ownerEntry._colIds` để `_unloadChunk` remove
        // đúng bội (tránh collider "ma" chặn xe sau khichunk load/unload lặp).
        const _cs = window.collisionSystem;
        if (ownerEntry && _cs && !ownerEntry._colIds) ownerEntry._colIds = [];
        // BỎ nhà trạm thu phí: generator xuất TOLL/TOLL_LANE vào chunk, nhưng
        // _addTollPlaza(POI) đã dựng trọn trạm (mái + 3 làn + gạt + nhà).
        // Vẽ cả hai => chồng hình/z-fighting. Giữ 1 nguồn duy nhất.
        const list = buildings.filter(b => b.type !== "TOLL" && b.type !== "TOLL_LANE");
        if (list.length === 0) return;
        const nP = list.length;

        // --- đếm khối cần vẽ: thân + cánh L + tầng trên lùi
        let nBox = nP;
        for (let i = 0; i < nP; i++) {
            const fl = list[i].fl | 0;
            if (fl & H_WING) nBox += 1;
            if ((fl & H_SETBACK2) && (list[i].nf | 0) >= 2) nBox += 1;
        }
        const bodies = new THREE.InstancedMesh(this._geos.unitBox, this._mats.bldBody, nBox);
        const pitchIdx = [], slabIdx = [];
        for (let i = 0; i < nP; i++) {
            (list[i].roof_type === "pitched" ? pitchIdx : slabIdx).push(i);
        }
        // mái nghi (pyramid) vs mái bằng/mái tôn đơn (slab) — CÙNG geometry
        // unitBox, chỉ khác ma trận nên gộp chung 1 mesh.
        const slabMesh = slabIdx.length
            ? new THREE.InstancedMesh(this._geos.unitBox, this._mats.bldRoof, slabIdx.length) : null;
        const pitchMesh = pitchIdx.length
            ? new THREE.InstancedMesh(this._geos.roofPyramid, this._mats.bldRoof, pitchIdx.length) : null;

        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const qy = new THREE.Quaternion();
        const qp = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v3 = new THREE.Vector3();
        const s3 = new THREE.Vector3();
        const col = new THREE.Color();
        let bi = 0, fi = 0, pi = 0;

        for (let i = 0; i < nP; i++) {
            const b = list[i];
            const w = b.w || 5, d = b.d || 5, h = b.height || 8;
            const th = b.rot || 0;
            const fl = b.fl | 0;
            const nf = b.nf || Math.max(1, Math.round((h - (fl & H_STILT ? H_STILT_LIFT : 0)) / H_FLOOR_H));
            const lift = (fl & H_STILT) ? H_STILT_LIFT : 0;
            // tầng trên lùi: khối dưới cao bằng (nf-1) tầng, khối trên nhỏ lại
            const sb2 = (fl & H_SETBACK2) && nf >= 2;
            const h1 = sb2 ? (nf - 1) * H_FLOOR_H : h;
            const h2 = h - h1;
            const sy = Math.sin(th), cy = Math.cos(th);
            // gương ngang: đổi bên cánh/cửa sổ cầu thang -> 1 byte, hình khác
            const mx = (b.mir ? -1 : 1);
            e.set(0, th, 0); q.setFromEuler(e);

            // thân chính
            v3.set(b.x, b.y + lift + h1 * 0.5, b.z);
            s3.set(w, h1, d);
            m4.compose(v3, q, s3);
            bodies.setMatrixAt(bi, m4);
            col.setHex(b.color || b.facade || 0xe6e2d8);
            bodies.setColorAt(bi, col);
            bi++;

            // Bug 8: khối thân -> OBB tĩnh (hl = dọc hướng tiến, hw = bề ngang —
            // cùng hệ trục SAT của xe; y/height theo khối chính)
            if (_cs && ownerEntry) {
                const _brot = (typeof th === "number") ? th : 0;
                const _hl = d * 0.5, _hw = w * 0.5;
                ownerEntry._colIds.push(_cs.register(
                    b.x, b.z, Math.hypot(_hl, _hw), 'static',
                    { hl: _hl, hw: _hw, rot: _brot },
                    b.y + lift + h1 * 0.5, h1
                ));
            }

            // tầng trên lùi vào (nhà 2 lầu lùi, nhà 3 tầng lùi)
            if (sb2) {
                const uw = w * 0.86, ud = d * 0.84;
                const lz = -(d - ud) * 0.5;
                v3.set(b.x + cy * 0 + sy * lz, b.y + lift + h1 + h2 * 0.5,
                    b.z + cy * lz);
                s3.set(uw, h2, ud);
                m4.compose(v3, q, s3);
                bodies.setMatrixAt(bi, m4);
                col.setHex(b.color || b.facade || 0xe6e2d8);
                bodies.setColorAt(bi, col);
                bi++;
            }

            // cánh chữ L phía sau + bên (nhà L, nhà có gác/nhà phụ)
            if (fl & H_WING) {
                const ww = w * 0.56, wd = d * 0.52;
                const wh = h * (fl & H_STILT ? 0.68 : 0.78);
                const lx = mx * (w - ww) * 0.5;
                const lz = -(d * 0.5 + wd * 0.5);
                const wcx = b.x + cy * lx + sy * lz;
                const wcz = b.z - sy * lx + cy * lz;
                v3.set(wcx, b.y + lift + wh * 0.5,
                    wcz);
                s3.set(ww, wh, wd);
                m4.compose(v3, q, s3);
                bodies.setMatrixAt(bi, m4);
                col.setHex(b.color || b.facade || 0xe6e2d8);
                bodies.setColorAt(bi, col);
                bi++;
                // Bug 8: cánh L cũng cản xe — lưu như khối của cùng entry.
                if (_cs && ownerEntry) {
                    ownerEntry._colIds.push(_cs.register(
                        wcx, wcz, Math.hypot(ww * 0.5, wd * 0.5), 'static',
                        { hl: wd * 0.5, hw: ww * 0.5, rot: (typeof th === "number") ? th : 0 },
                        b.y + lift + wh * 0.5, wh
                    ));
                }
            }

            // --- mái
            const topY = b.y + lift + h;
            if (b.roof_type === "pitched") {
                // MÁI NGHI (nhà vườn/nhà lái): mái nhô 16%, mái nhô sâu (nhà gỗ
                // trại câu, nhà lái) 30% + thấp lại.
                const ov = (fl & H_OVERHANG) ? 1.30 : 1.16;
                const rw = Math.max(w, d) * ov;
                v3.set(b.x, topY + (nf >= 2 ? 0.95 : 0.72), b.z);
                s3.set(rw, nf >= 2 ? 2.5 : 1.9, rw);
                m4.compose(v3, q, s3);
                pitchMesh.setMatrixAt(pi, m4);
                col.setHex(b.roof_color || 0x8b3a3a);
                pitchMesh.setColorAt(pi, col);
                pi++;
            } else if (b.roof_type === "shed") {
                // MÁI ĐƠN (mái tôn nhà nông thôn, mái xưởng): một tấm nghiêng,
                // cao bên sau (-Z) thấp bên trước. Tilt quanh trục X cục bộ
                // theo sau yaw, nên phải nhân 2 quaternion theo đúng thứ tự.
                const rd = d * 1.16;
                e.set(-H_SHED_SLOPE, 0, 0); qp.setFromEuler(e);
                qy.copy(q); qy.multiply(qp);
                v3.set(b.x + sy * 0 + 0, topY + Math.sin(H_SHED_SLOPE) * rd * 0.5 * 0.92,
                    b.z + cy * 0);
                s3.set(w * 1.16, 0.30, rd);
                m4.compose(v3, qy, s3);
                slabMesh.setMatrixAt(fi, m4);
                col.setHex(b.roof_color || 0x7a7a72);
                slabMesh.setColorAt(fi, col);
                fi++;
                e.set(0, th, 0); q.setFromEuler(e);
            } else {
                // MÁI BẰNG: có lan can (nhà phố chỉ tính) thì khối lan can dày
                // hơn và lùi nhẹ — khác hẳn khối mỏng của nhà ống.
                const par = (fl & H_PARAPET) !== 0;
                v3.set(b.x, topY + (par ? 0.50 : 0.22), b.z);
                s3.set(w * (par ? 1.04 : 1.10), par ? 1.00 : 0.44, d * (par ? 1.04 : 1.10));
                m4.compose(v3, q, s3);
                slabMesh.setMatrixAt(fi, m4);
                col.setHex(b.roof_color || 0x8b3a3a);
                slabMesh.setColorAt(fi, col);
                fi++;
            }
        }

        bodies.instanceMatrix.needsUpdate = true;
        if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
        bodies.computeBoundingSphere();
        parent.add(bodies);
        for (const rm of [slabMesh, pitchMesh]) {
            if (!rm) continue;
            rm.instanceMatrix.needsUpdate = true;
            if (rm.instanceColor) rm.instanceColor.needsUpdate = true;
            rm.computeBoundingSphere();
            parent.add(rm);
        }

        this._addShopFronts(list, parent);
        const windowOut = [];
        this._addHouseDetails(list, parent, far, windowOut);
        this._addWindowLights(windowOut, parent);
    }

    // ===== BUILDING LIGHTING HELPERS =====
    _buildingHash(x, z) {
        return ((Math.round(x * 100) * 73856093) ^ (Math.round(z * 100) * 19349663)) | 0;
    }
    _buildingLightGroup(x, z) {
        return (Math.abs(this._buildingHash(x, z)) % 6) + 1; // 1..6
    }
    _buildingLightSpill(x, z) {
        return (Math.abs(this._buildingHash(x + 17, z - 31)) % 4) === 0;
    }
    // Chọn màu đèn theo "loại" suy luận từ hash/flags: ấm cho nhà dân, trắng cho
    // thương mại, RGB cho một số công trình đặc biệt. Kết quả ổn định theo tọa độ.
    _buildingLightColor(b) {
        const h = Math.abs(this._buildingHash(b.x, b.z));
        const roll = h % 100;
        const fl = b.fl | 0;
        const commercial = (fl & (H_ROLLER | H_SLIDING | H_AWNING | H_PORCH)) !== 0 || (b.w > 10 && (b.nf || 1) <= 2);
        if (commercial) {
            // Cửa hàng: chủ yếu trắng/vàng ấm, đôi chút màu LED bảng hiệu
            if (roll < 70) return 0xfff2d8; // trắng ấm
            if (roll < 85) return 0xe8c9a0; // vàng ấm
            const rgb = [0xff4d6d, 0x4dff88, 0x4da6ff, 0xb84dff, 0xff66cc, 0xffd24d];
            return rgb[h % rgb.length];
        }
        // Nhà dân: đa số vàng ấm
        if (roll < 82) return 0xe8c9a0; // vàng ấm
        if (roll < 92) return 0xfff2d8; // trắng ấm
        const rgb = [0xff4d6d, 0x4dff88, 0x4da6ff, 0xb84dff, 0xff66cc, 0xffd24d];
        return rgb[h % rgb.length];
    }

    // CHI TIẾT NHÀ — GỘP HẾT VÀO 1 InstancedMesh (bldTrim), màu phân biệt bằng
    // instanceColor. Mỗi mẫu chỉ vẽ khi template có bit tương ứng, nên nhà ống
    // không mọc ban công còn nhà gỗ trại câu thì có hiên + nhà sàn.
    // `far` (chunk > 900m): bỏ chi tiết nhỏ, fog đã che — N5000 không gánh.
    _addHouseDetails(buildings, parent, far = false, windowOut = null) {
        const trim = [];
        const C_GLASS = 0x2b3a4a, C_ROLLER = 0x8a8a80, C_GATE = 0xbfb9ab,
            C_BALC = 0xd8d2c4, C_PORCH = 0x7a5a38, C_SHED = 0x9aa0a6,
            C_VONG_POST = 0x8a6a4a, C_VONG_NET = 0x6f8f5a, C_VONG_NET2 = 0x9fae72;
        for (const b of buildings) {
            const w = b.w || 5, d = b.d || 5, h = b.height || 8;
            const th = b.rot || 0;
            const fl = b.fl | 0;
            const sy = Math.sin(th), cy = Math.cos(th);
            const mx = (b.mir ? -1 : 1);
            const nf = b.nf || Math.max(1, Math.round((h - (fl & H_STILT ? H_STILT_LIFT : 0)) / H_FLOOR_H));
            const lift = (fl & H_STILT) ? H_STILT_LIFT : 0;
            const front = d * 0.5 + 0.05;
            // kho / xưởng rộng: không khoét dải cửa sổ (không có tường đứng)
            const glazed = !(fl & H_SHEDJOIN) || w <= 11;

            if (!far && glazed) {
                for (let f = 0; f < nf && f < 5; f++) {
                    const y = lift + f * H_FLOOR_H + (f === 0 ? 1.75 : 1.45);
                    const sw = w * (0.86 - 0.05 * f);
                    const sh = f === 0 ? 1.5 : 1.15;
                    const win = [b.x + sy * front, b.y + y, b.z + cy * front,
                        th, sw, sh, C_GLASS, cy, sy];
                    // Đăng ký vào windowOut để tạo đèn sáng (emissive) theo nhóm lịch.
                    // Khi có windowOut thì không đẩy vào trim để tránh z-fight/nhân đôi.
                    if (windowOut) {
                        const group = this._buildingLightGroup(b.x, b.z);
                        const spill = this._buildingLightSpill(b.x, b.z);
                        const colorHex = this._buildingLightColor(b);
                        windowOut.push({win, group, spill, colorHex, bx: b.x, bz: b.z, by: b.y + y});
                    } else {
                        trim.push(win);
                    }
                }
            }
            // cửa cuốn: ô tô ra/thay kính ở tầng trệt, rộng gần hết mặt tiền
            if (!far && (fl & H_ROLLER) && w <= 11) {
                trim.push([b.x + sy * (front + 0.06), b.y + lift + 1.45,
                    b.z + cy * (front + 0.06), th, w * 0.74, 2.7, C_ROLLER, cy, sy]);
            }
            // vách kính cửa trượt tầng 1
            if (!far && (fl & H_SLIDING) && w <= 11) {
                trim.push([b.x + sy * (front + 0.05), b.y + lift + 1.5,
                    b.z + cy * (front + 0.05), th, w * 0.62, 2.5, C_GLASS, cy, sy]);
            }
            // cửa sổ cầu thang bên hông — đặc trưng nhà ống VN
            if (!far && (fl & H_STAIRWIN)) {
                const lx = mx * (w * 0.5 + 0.04);
                trim.push([b.x + cy * lx, b.y + lift + h * 0.45,
                    b.z - sy * lx, th, 0.10, h * 0.62, 0.55, C_GLASS, cy, sy, 1]);
            }
            // tường rào + 2 cánh cổng (chừa lối xe 3m ở giữa)
            // ⚠ `(-1, 1)` là TOÁN TỬ PHẨY -> đánh giá ra `1` -> `for...of 1`
            // ném TypeError, làm SẬP CẢ CHUNK (đo runtime 03/10). Mảng `[-1, 1]`.
            if (!far && (fl & H_GATE)) {
                const off = d * 0.5 + 2.4;
                const seg = Math.max(1.4, (w - 3.0) * 0.5);
                for (const s of [-1, 1]) {
                    trim.push([b.x + cy * (s * (seg * 0.5 + 1.5)) + sy * off,
                        b.y + 0.62, b.z - sy * (s * (seg * 0.5 + 1.5)) + cy * off,
                        th, seg, 1.25, C_GATE, cy, sy]);
                }
            }
            // ban công (tầng 2, và tầng 4 nếu nhà cao)
            if (!far && (fl & H_BALCONY) && nf >= 2) {
                const lv = [1];
                if (nf >= 4) lv.push(3);
                for (const f of lv) {
                    const o = d * 0.5 + 0.72;
                    trim.push([b.x + sy * o, b.y + lift + f * H_FLOOR_H + 0.02,
                        b.z + cy * o, th, w * 0.88, 0.16, C_BALC, cy, sy]);
                }
            }
            // hiên gỗ / mái đón trước cửa (nhà gỗ, nhà lái, nhà sàn)
            if (!far && (fl & H_PORCH)) {
                const o = d * 0.5 + 0.85;
                trim.push([b.x + sy * o, b.y + lift + 2.55, b.z + cy * o,
                    th, w * 0.82, 0.14, C_PORCH, cy, sy]);
            }
            // nhà phụ mái tôn chạm hông (chở xe / hiên kho) — axis 1 = gắn
            // vào MẶT BÊN nên `sizeA` là chiều dài dọc tường.
            if (!far && (fl & H_SHEDJOIN)) {
                const lx = mx * (w * 0.5 + 1.35);
                trim.push([b.x + cy * lx, b.y + lift + 1.25,
                    b.z - sy * lx, th, d * 0.55, 2.5, C_SHED, cy, sy, 1]);
            }
            // VÕNG — khung cọc + lưới phơi ven đường (đặc trưng miền Trung).
            // 5 khối hộp (2 cọc + 2 tấm lưới + 1 thanh giữ) đi vào CHUNG
            // InstancedMesh `bldTrim` ở cuối hàm => KHÔNG tốn thêm draw call.
            if (!far && (fl & H_VONG)) {
                const netW = Math.min(d * 0.80, 8.5);
                const netX = cy, netZ = -sy;            // hướng vuông góc mặt tiền
                const base = d * 0.5 + 2.9;             // đứng ngoài hiên, sát lề đường
                // 2 cọc gỗ đứng (cao 4.2m) — chân đứng, sizeA = bề dày cọc
                // ⚠ `(-1, 1)` là TOÁN TỬ PHẨY: đánh giá ra `1`, rồi
                // `for...of 1` ném TypeError và làm SẬP CẢ CHUNK (đo được
                // runtime 03/10: _addHouseDetails map.js:2315). Phải là `[-1, 1]`.
                for (const s2 of [-1, 1]) {
                    trim.push([b.x + netX * (s2 * netW * 0.5) + sy * base,
                        b.y + lift + 2.1, b.z + netZ * (s2 * netW * 0.5) + cy * base,
                        th, 0.22, 4.2, C_VONG_POST, cy, sy, 1]);
                }
                // 2 tấm lưới căng ngang tầm thấp + tầm cao, hơi chùa xuống
                trim.push([b.x + sy * base, b.y + lift + 1.55,
                    b.z + cy * base, th, netW, 1.9, C_VONG_NET, cy, sy]);
                trim.push([b.x + sy * (base + 0.55), b.y + lift + 3.55,
                    b.z + cy * (base + 0.55), th, netW * 0.82, 1.5, C_VONG_NET2, cy, sy]);
                // thanh giữ dọc — 1 cọc, tạo khung thang thang cho đỡ lưới
                trim.push([b.x + sy * (base + 0.2), b.y + lift + 2.3,
                    b.z + cy * (base + 0.2), th, 0.16, 4.4, C_VONG_POST, cy, sy]);
            }
        }
        if (!trim.length) return;
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v3 = new THREE.Vector3();
        const s3 = new THREE.Vector3();
        const col = new THREE.Color();
        const mesh = new THREE.InstancedMesh(this._geos.unitBox, this._mats.bldTrim, trim.length);
        for (let i = 0; i < trim.length; i++) {
            const t = trim[i];
            const side = t[10] || 0;   // 0 = panel ở mặt trước, 1 = gắn mặt bên
            e.set(0, t[3], 0); q.setFromEuler(e);
            v3.set(t[0], t[1], t[2]);
            if (side) s3.set(0.12, t[5], t[4]);
            else s3.set(t[4], t[5], 0.14);
            m4.compose(v3, q, s3);
            mesh.setMatrixAt(i, m4);
            col.setHex(t[6]);
            mesh.setColorAt(i, col);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
        mesh.name = "house_trim";
        parent.add(mesh);
    }

    // TẠO ĐÈN CỬA SỔ (emissive InstancedMesh) cho các cửa sổ đã đăng ký trong windowOut.
    // Gom theo (màu, nhóm lịch) để mỗi InstancedMesh dùng 1 material emissive riêng;
    // updateBuildingLights() sẽ đổi emissiveIntensity của material theo nhóm lịch + thời gian.
    _addWindowLights(windowOut, parent) {
        if (!windowOut || windowOut.length === 0) return;
        if (!this._windowLightEntries) this._windowLightEntries = [];

        // Nhóm cửa sổ theo (colorHex, group) -> InstancedMesh riêng.
        const groups = new Map();
        for (const entry of windowOut) {
            const {win, group, colorHex} = entry;
            const [x, y, z, th, sw, sh] = win;
            const key = ((colorHex >>> 0).toString(16)) + '|' + group;
            let g = groups.get(key);
            if (!g) { g = {colorHex, group, instances: []}; groups.set(key, g); }
            g.instances.push({x, y, z, th, sw, sh});
        }

        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v3 = new THREE.Vector3();
        const s3 = new THREE.Vector3();
        const col = new THREE.Color();

        if (!this._windowLightMats) this._windowLightMats = new Map();
        for (const g of groups.values()) {
            const matKey = ((g.colorHex >>> 0).toString(16)) + '|' + g.group;
            let mat = this._windowLightMats.get(matKey);
            if (!mat) {
                // Lambert + emissive: đủ cho "đèn cửa sổ" nhưng nhẹ hơn Standard.
                mat = new THREE.MeshLambertMaterial({
                    color: 0x1a1a2a,
                    emissive: new THREE.Color(g.colorHex),
                    emissiveIntensity: 0,
                    transparent: true,
                    opacity: 0.92
                });
                // Tránh bị night-floor patch làm sáng giả ban ngày; ta tự điều khiển emissive.
                mat.userData = mat.userData || {};
                mat.userData.nightFloorPatched = true;
                mat.userData.windowLightGroup = g.group;
                this._windowLightMats.set(matKey, mat);
                if (this._sharedMats) this._sharedMats.add(mat);
            }
            const mesh = new THREE.InstancedMesh(this._geos.unitBox, mat, g.instances.length);
            let idx = 0;
            for (const inst of g.instances) {
                e.set(0, inst.th, 0); q.setFromEuler(e);
                // Đẩy cửa sổ sáng ra ngoài nhẹ để tránh z-fight với trim.
                v3.set(inst.x, inst.y, inst.z);
                s3.set(inst.sw, inst.sh, 0.14);
                m4.compose(v3, q, s3);
                mesh.setMatrixAt(idx, m4);
                col.setHex(0x1a1a2a);
                mesh.setColorAt(idx, col);
                idx++;
            }
            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.name = "windowLights";
            mesh.userData = {colorHex: g.colorHex, group: g.group};
            parent.add(mesh);
            this._windowLightEntries.push({mesh, material: mat, colorHex: g.colorHex, group: g.group});
        }
    }

    // Cập nhật độ sáng cửa sổ theo giờ game (phút tuyệt đối trong ngày 0-1440).
    // Lịch nhóm: nhà dân bật tối dần 17:00-22:00, tắt dần 5:00-7:00; cửa hàng/sắc màu
    // có thể bật muộn hơn. Dùng nhóm 1..6 để phân bố tự nhiên.
    updateBuildingLights(timeMinutes) {
        if (!this._windowLightEntries || this._windowLightEntries.length === 0) return;
        const t = ((timeMinutes % 1440) + 1440) % 1440;
        // Hệ số đêm chung: 0 ban ngày, 1 ban đêm (fade mượt).
        const smooth = (a, b, x) => {
            const k = Math.max(0, Math.min(1, (x - a) / Math.max(0.0001, b - a)));
            return k * k * (3 - 2 * k);
        };
        // nightFactor: sáng lên buổi tối, tắt buổi sáng.
        let night = 0;
        if (t >= 17 * 60 && t < 19 * 60) night = smooth(17 * 60, 19 * 60, t);
        else if (t >= 19 * 60 || t < 4 * 60 + 30) night = 1;
        else if (t >= 4 * 60 + 30 && t < 6 * 60 + 30) night = 1 - smooth(4 * 60 + 30, 6 * 60 + 30, t);
        else night = 0;

        // Lịch riêng theo group (1..6): lệch pha bật/tắt để không đồng loạt.
        const groupOn = (g) => {
            // giờ bật/tắt (phút) cho từng nhóm
            const table = {
                1: [17 * 60 + 10, 5 * 60 + 40], // nhà dân ngủ sớm
                2: [17 * 60 + 30, 6 * 60 + 0],
                3: [18 * 60 + 0,  6 * 60 + 20],
                4: [18 * 60 + 20, 23 * 60 + 30], // thương mại đóng muộn vừa
                5: [18 * 60 + 40, 1 * 60 + 0],   // quán/đèn màu mở muộn
                6: [19 * 60 + 0,  2 * 60 + 0],   // một số nơi sáng khuya
            };
            const [on, off] = table[g] || [18 * 60, 6 * 60];
            // khoảng hoạt động có thể qua nửa đêm
            const active = on <= off ? (t >= on && t < off) : (t >= on || t < off);
            if (!active) return 0;
            // fade ở biên bật/tắt
            let fade = 1;
            const fadeDur = 35; // phút
            if (on <= off) {
                if (t < on + fadeDur) fade = Math.min(fade, smooth(on, on + fadeDur, t));
                if (t > off - fadeDur) fade = Math.min(fade, 1 - smooth(off - fadeDur, off, t));
            } else {
                // qua nửa đêm
                if (t >= on && t < on + fadeDur) fade = Math.min(fade, smooth(on, on + fadeDur, t));
                if (t < off && t > off - fadeDur) fade = Math.min(fade, 1 - smooth(off - fadeDur, off, t));
            }
            return fade;
        };

        for (const entry of this._windowLightEntries) {
            const gFade = groupOn(entry.group);
            const intensity = night * gFade * 1.8;
            // Chỉ set khi thay đổi đáng kể để tránh churn nhỏ.
            if (Math.abs((entry.material.emissiveIntensity || 0) - intensity) > 0.01) {
                entry.material.emissiveIntensity = intensity;
                // Khi tắt hẳn, giảm opacity để kính tối tự nhiên hơn.
                entry.material.opacity = intensity > 0.05 ? 0.95 : 0.75;
                entry.material.needsUpdate = false; // intensity/opacity không cần recompile
            }
        }
    }

    // BANG HIEU + MAI HIEN: mat tien cua nha pho la mat +Z (generator quay
    // nha ve phia duong) => 2 InstancedMesh, nhieu vi tri, mau theo vi trí.
    _addShopFronts(buildings, parent) {
        const signs = [], awns = [];
        for (const b of buildings) {
            if (b.sign) signs.push(b);
            if (b.awning) awns.push(b);
        }
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const v3 = new THREE.Vector3();
        const s3 = new THREE.Vector3();
        const col = new THREE.Color();
        // bang mau cua hang Viet (do/red, xanh blue, vang yellow, trang white)
        const BRAND = [0xd32f2f, 0x1565c0, 0xfbc02d, 0xf5f5f5, 0x2e7d32, 0x6a1b9a];

        if (signs.length) {
            const mesh = new THREE.InstancedMesh(this._geos.unitBox, this._mats.sign, signs.length);
            for (let i = 0; i < signs.length; i++) {
                const b = signs[i];
                const th = b.rot || 0;
                const w = b.w || 5, d = b.d || 5, h = b.height || 8;
                const off = d * 0.5 + 0.09;
                const sy = Math.sin(th), cy = Math.cos(th);
                // bang o tang 1, sat be mat tien
                const hy = b.y + (h > 7.5 ? 4.3 : h * 0.72);
                e.set(0, th, 0); q.setFromEuler(e);
                v3.set(b.x + sy * off, hy, b.z + cy * off);
                s3.set(w * 0.86, 1.25, 0.16);
                m4.compose(v3, q, s3);
                mesh.setMatrixAt(i, m4);
                const k = Math.abs(Math.round(b.x * 0.37 + b.z * 0.61)) % BRAND.length;
                col.setHex(BRAND[k]);
                mesh.setColorAt(i, col);
            }
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.name = "signs";
            parent.add(mesh);
        }

        if (awns.length) {
            const mesh = new THREE.InstancedMesh(this._geos.unitBox, this._mats.awning, awns.length);
            for (let i = 0; i < awns.length; i++) {
                const b = awns[i];
                const th = b.rot || 0;
                const w = b.w || 5, d = b.d || 5;
                const off = d * 0.5 + 0.75;
                const sy = Math.sin(th), cy = Math.cos(th);
                e.set(0, th, -0.16); q.setFromEuler(e);   // nheo xuong nhu mai hien
                v3.set(b.x + sy * off, b.y + 3.25, b.z + cy * off);
                s3.set(w * 0.92, 0.14, 1.6);
                m4.compose(v3, q, s3);
                mesh.setMatrixAt(i, m4);
                const k = Math.abs(Math.round(b.z * 0.53 - b.x * 0.29)) % BRAND.length;
                col.setHex(BRAND[k]).multiplyScalar(0.85);
                mesh.setColorAt(i, col);
            }
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.name = "awnings";
            parent.add(mesh);
        }
    }

    // ------------------------------------------------- runtime street lights
    _initRuntimeStreetLights() {
        this._runtimeStreetLights = true;
        this._lampByChunk = new Map();
        this._lampLast = null;
    }

    // Chặn đèn cắm vào sân bến, mặt đường khác, giao lộ, nhà/cột/cây trong chunk.
    _lampSpotClear(x, z, seg, entry) {
        if (this._insideStationYard(x, z)) return false;
        // `_nearestRoad` chỉ trả kết quả khi điểm nằm TRONG corridor (nửa bề rộng
        // + 2m). Cột mình đặt ở lề +3..6m nên chính đoạn này bị trả null; nếu
        // vẫn có kết quả -> đang cắm vào một mặt đường khác/đường cắt ngang.
        if (this._nearestRoad(x, z)) return false;

        if (this._junctionByChunk && this._junctions) {
            const jk = Math.floor(x / CHUNK_SIZE) + "," + Math.floor(z / CHUNK_SIZE);
            const ids = this._junctionByChunk.get(jk);
            if (ids) {
                for (const id of ids) {
                    const J = this._junctions.get(id);
                    if (!J || !J.poly) continue;
                    let r2 = 0;
                    for (const p of J.poly) {
                        const dx = p[0] - J.x, dz = p[1] - J.z;
                        const d2 = dx * dx + dz * dz;
                        if (d2 > r2) r2 = d2;
                    }
                    const rr = Math.sqrt(r2) + 2.0;
                    if ((x - J.x) ** 2 + (z - J.z) ** 2 < rr * rr) return false;
                }
            }
        }

        const objects = entry?.data?.objects;
        if (objects) {
            for (const o of objects) {
                if (!o || typeof o.x !== "number") continue;
                const r = _LAMP_OBSTACLE_RADIUS[o.type];
                if (!r) continue;
                const dx = x - o.x, dz = z - o.z;
                if (dx * dx + dz * dz < r * r) return false;
            }
        }
        const buildings = entry?.data?.buildings;
        if (buildings) {
            for (const b of buildings) {
                const r = 0.5 * Math.hypot(b.w || 5, b.d || 5) + 1.5;
                const dx = x - b.x, dz = z - b.z;
                if (dx * dx + dz * dz < r * r) return false;
            }
        }
        return true;
    }

    // Sinh đèn cho MỘT chunk từ roadGraph. Chỉ nhận vị trí mà base cột thực sự
    // nằm trong chunk này — tránh nhân đôi ở ranh giới giữa 2 chunk kề nhau.
    _addRuntimeStreetLights(cx, cz, parent, entry, far = false) {
        if (!this._runtimeStreetLights || !this.roadGraph) return;
        const key = cx + "," + cz;
        const sids = this._segByChunk.get(key);
        if (!sids || !sids.length) { this._lampByChunk.set(key, []); return; }

        const records = [];
        const fake = [];
        const lift = this.world?.roadLift || 0;
        for (const sid of sids) {
            const seg = this.roadGraph.getSegment(sid);
            if (!seg || seg.class === "INTERNAL" || seg.class === "TUNNEL" || seg.type === "tunnel") continue;
            const a = this.roadGraph.getNode(seg.from);
            const b = this.roadGraph.getNode(seg.to);
            if (!a || !b) continue;
            // Hầm Đèo Cả nằm ở region TUNNEL dù class vẫn là NATIONAL/EXPRESSWAY.
            // Đèn hầm cần hệ thống riêng, không dùng cột lề ngoài trời.
            if (a.region === "TUNNEL" || b.region === "TUNNEL") continue;
            if (this._insideStationYard(a.x, a.z) && this._insideStationYard(b.x, b.z)) continue;

            const dx = b.x - a.x, dz = b.z - a.z;
            const len = Math.hypot(dx, dz);
            if (len < 24) continue;
            const ux = dx / len, uz = dz / len;
            const nx = -uz, nz = ux;
            const tr = this._trimOf(sid), bd = this._bendDecorrTrimOf(sid);
            const start = Math.max(tr[0], bd[0]) + 10;
            const end = len - Math.max(tr[1], bd[1]) - 10;
            if (end <= start) continue;

            const firstRule = streetLightRule(seg, a, b, start / len, len);
            if (!firstRule) continue;
            const spacing = firstRule.spacing;
            const y1 = (typeof a.y === "number" ? a.y : this.world.getElevation(a.x, a.z)) + lift;
            const y2 = (typeof b.y === "number" ? b.y : this.world.getElevation(b.x, b.z)) + lift;
            let idx = 0;
            for (let d = start; d <= end; d += spacing, idx++) {
                // rule lấy theo t (region có thể đổi dọc đoạn dài)
                const t = d / len;
                const rule = streetLightRule(seg, a, b, t, len);
                if (!rule) break;
                const sides = rule.bothSides ? [-1, 1] : [(idx & 1) ? 1 : -1];
                const off = (seg.width || 12) * 0.5 + rule.shoulder;
                for (const side of sides) {
                    const px = a.x + ux * d + nx * off * side;
                    const pz = a.z + uz * d + nz * off * side;
                    if (Math.floor(px / CHUNK_SIZE) !== cx || Math.floor(pz / CHUNK_SIZE) !== cz) continue;
                    if (!this._lampSpotClear(px, pz, seg, entry)) continue;
                    // Cánh đèn hướng VÀO lòng đường: side = +1 (bên trái theo
                    // hướng đi) thì vector về giữa là -normal.
                    const rot = Math.atan2(-nx * side, -nz * side);
                    const baseY = lerp(y1, y2, t);
                    const hx = px + Math.sin(rot) * 2.25;
                    const hz = pz + Math.cos(rot) * 2.25;
                    records.push({
                        key: sid + "|" + side + "|" + idx,
                        x: hx, y: baseY + 8.5, z: hz,
                        weight: rule.weight, cls: rule.cls, median: !!rule.median
                    });
                    if (!far) fake.push({ type: "STREET_LIGHT", x: px, y: baseY, z: pz, rot });
                }
            }
        }

        this._lampByChunk.set(key, records);
        this._lampLast = null;   // dép cache truy vấn vì dữ liệu chunk vừa đổi
        if (fake.length) this._addChunkObjects(fake, parent, far, entry, true);
    }

    // Trả đèn trong bán kính awaken của pool (180m). Giữ NGUYÊN reference khi xe
    // đi <15m để main.js không gọi setStreetLamps() mỗi frame.
    getStreetLampPositions(px, pz) {
        const last = this._lampLast;
        if (last && (px - last.x) ** 2 + (pz - last.z) ** 2 < 225) return last.result;
        const out = [];
        const seen = new Set();
        const ccx = Math.floor(px / CHUNK_SIZE), ccz = Math.floor(pz / CHUNK_SIZE);
        const R2 = 180 * 180;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const arr = this._lampByChunk.get((ccx + dx) + "," + (ccz + dz));
                if (!arr) continue;
                for (const rec of arr) {
                    if (seen.has(rec.key)) continue;
                    const ddx = rec.x - px, ddz = rec.z - pz;
                    if (ddx * ddx + ddz * ddz > R2) continue;
                    seen.add(rec.key);
                    out.push(rec);
                }
            }
        }
        this._lampLast = { x: px, z: pz, result: out };
        return out;
    }

    // --------------------------------------------------------------- objects
    _addChunkObjects(objects, parent, lowDetail, ownerEntry = null, forceStreetLight = false) {
        if (!objects || objects.length === 0) return;
        // Bug 8 (va chạm môi trường): CÂY/CỘT ĐÈN/CỘT ĐIỆN = collider tròn
        // (data rỗng -> mtvForHit dùng c.r như hl=hw), GUARDRAIL = hộp dài.
        // id lưu trên ownerEntry để unload chunk phải remove sạch.
        const _cs = window.collisionSystem;
        if (ownerEntry && _cs && !ownerEntry._colIds) ownerEntry._colIds = [];
        const _reg = (x, z, r, y, h, box) => {
            if (!_cs || !ownerEntry) return;
            ownerEntry._colIds.push(_cs.register(x, z, r, 'static', box || null, y, h));
        };
        const buckets = new Map();
        const push = (k, geo, mat, x, y, z, sx, sy, sz, ry) => {
            let b = buckets.get(k);
            if (!b) { b = { geo, mat, list: [] }; buckets.set(k, b); }
            b.list.push([x, y, z, sx, sy, sz, ry || 0]);
        };
        const M = this._mats, G = this._geos;
        for (const o of objects) {
            // FAR-LOD: bo vat nho o chunk xa (cay/cot/bui) - fog 1450m che het
            if (lowDetail && o.type !== "RICE_FIELD" && o.type !== "DRY_FIELD") continue;
            const y = o.y || 0, x = o.x, z = o.z;
            switch (o.type) {
                case "TREE":
                    push("trunk", G.trunk, M.trunk, x, y + 1.9, z, 1, 3.8, 1, 0);
                    push("leaf", G.canopy, M.leaves, x, y + 5.0, z, 2.5, 2.1, 2.5, o.rot || 0);
                    _reg(x, z, 0.7, y + 4.0, 8.0);
                    break;
                case "PINE_TREE":
                    push("pine", G.pine, M.leaves, x, y + 4.5, z, 2.1, 8.0, 2.1, o.rot || 0);
                    _reg(x, z, 0.75, y + 4.0, 8.0);
                    break;
                case "PALM_TREE":
                    push("ptrunk", G.palmTrunk, M.trunk, x, y + 4.0, z, 1, 8.0, 1, 0);
                    push("pleaf", G.palmLeaf, M.palmLeaf, x, y + 8.2, z, 3.0, 1.6, 3.0, o.rot || 0);
                    _reg(x, z, 0.6, y + 4.0, 8.0);
                    break;
                case "CASUARINA":
                    push("trunk", G.trunk, M.trunk, x, y + 2.6, z, 1.1, 5.2, 1.1, 0);
                    push("crown", G.canopy, M.leaves, x, y + 6.0, z, 2.2, 3.0, 2.2, 0);
                    _reg(x, z, 0.75, y + 2.6, 5.2);
                    break;
                case "BAMBOO":
                    push("bamboo", G.bamboo, M.bamboo, x, y + 2.4, z, 1, 4.8, 1, 0);
                    _reg(x, z, 0.55, y + 2.4, 4.8);
                    break;
                case "CACTUS":
                    push("cactus", G.cactus, M.cactus, x, y + 0.9, z, 1, 1.2, 1, 0);
                    break;
                case "DRY_BUSH":
                    push("bush", G.bush, M.dryBush, x, y + 0.5, z, 0.8, 0.7, 0.8, o.rot || 0);
                    break;
                case "STREET_LIGHT": {
                    // Sector JSON sinh đèn bằng rule urban thô và có 1.284 vị trí
                    // trùng. Khi runtime lamp bật, chỉ giữ lại đèn facility/bến
                    // (đi qua các case riêng), bỏ bản sector để không nhân đôi.
                    if (this._runtimeStreetLights && !forceStreetLight) break;
                    const rot = o.rot || 0;
                    const ax = Math.sin(rot), az = Math.cos(rot);
                    push("sl_pole", G.pole, M.pole, x, y + 4.5, z, 0.8, 9.0, 0.8, 0);
                    _reg(x, z, 0.45, y + 4.5, 9.0);
                    // cánh đèn hướng về lòng đường (offset khỏi cột, không cắm chồng)
                    push("sl_arm", G.poleArm, M.pole,
                         x + ax * 1.15, y + 8.75, z + az * 1.15, 2.5, 1, 1, rot);
                    // bóng đèn ở đầu cánh
                    push("sl_lamp", G.unitBox, M.lamp,
                         x + ax * 2.25, y + 8.5, z + az * 2.25, 0.72, 0.26, 0.46, rot);
                    break;
                }
                case "GUARDRAIL": {
                    // 1 doan lan can 8.2m (generator dat moi 8m) -> lien mach
                    push("rail", G.unitBox, M.metal,
                         x, y + 0.28, z, 0.16, 0.42, 8.2, o.rot || 0);
                    // Bug 8: hộp dài 8.2m dọc trục (hl) — xe trượt dọc lan can
                    // chứ không xuyên qua (SAT MTV cùng hệ với quad đường).
                    _reg(x, z, Math.hypot(4.1, 0.08), y + 0.28, 0.84,
                         { hl: 4.1, hw: 0.08, rot: o.rot || 0 });
                    break;
                }
                case "EMERGENCY_BAY": {
                    // điểm dừng khẩn cấp cao tốc: vệt bê tông + vạch chéo
                    push("epad", G.unitBox, M.shoulder,
                         x, y + 0.02, z, o.w || 4.0, 0.1, o.d || 30.0, o.rot || 0);
                    break;
                }
                case "KM_MARKER": {
                    // CỘT KM QL1: cột + biển trắng CÓ SỐ KM (generator ghi
                    // sẵn `o.km` theo cột km thật Tuy Hoa 1329 → HCMC 1889).
                    // Cache theo số => tối đa ~537 canvas nhỏ 192x96.
                    const kn = "KM" + (o.km | 0);
                    if (!this._kmSignMats) this._kmSignMats = new Map();
                    let kmat = this._kmSignMats.get(kn);
                    if (!kmat) {
                        kmat = this._makeSignMat(kn, "#f4f2e8", "#101010", 192, 96);
                        this._kmSignMats.set(kn, kmat);
                    }
                    push("kmpost", G.pole, M.metal,
                         x, y + 1.1, z, 0.24, 2.2, 0.24, 0);
                    push("kmplate:" + kn, G.unitBox, kmat,
                         x, y + 2.1, z, 0.95, 0.8, 0.16, o.rot || 0);
                    break;
                }
                case "HIGHWAY_SIGN": {
                    // BIỂN CAO TỐC xanh lá + 2 trụ; nhãn = địa danh gần nhất.
                    // Texture được CACHE theo nhãn => ~30 canvas cho cả map.
                    const lbl = String(o.label || "CT01");
                    if (!this._hwSignMats) this._hwSignMats = new Map();
                    let sm = this._hwSignMats.get(lbl);
                    if (!sm) {
                        sm = this._makeSignMat(lbl, "#0d6b3f");
                        this._hwSignMats.set(lbl, sm);
                    }
                    const rr = o.rot || 0;
                    // trục X cục bộ sau khi quay rr = vuông góc đường
                    const px2 = Math.cos(rr) * 3.7, pz2 = -Math.sin(rr) * 3.7;
                    push("hsignpost", G.pole, M.metal,
                         x + px2, y + 3.2, z + pz2, 0.5, 6.4, 0.5, 0);
                    push("hsignpost", G.pole, M.metal,
                         x - px2, y + 3.2, z - pz2, 0.5, 6.4, 0.5, 0);
                    push("hsign:" + lbl, G.unitBox, sm,
                         x, y + 7.2, z, 7.6, 2.4, 0.3, rr);
                    break;
                }
                case "POLE": {
                    push("pole", G.pole, M.pole, x, y + 4.5, z, 1, 9.0, 1, 0);
                    push("arm", G.poleArm, M.pole, x, y + 8.4, z, 2.4, 1, 1, o.rot || 0);
                    _reg(x, z, 0.5, y + 4.5, 9.0);
                    break;
                }
                case "RICE_FIELD":
                case "DRY_FIELD": {
                    const mat = o.type === "RICE_FIELD" ? M.rice : M.dryField;
                    const w = o.w || 50, d = o.d || 50;
                    push("field", G.field, mat, x, y - 0.12, z, w, 0.14, d, o.rot || 0);
                    break;
                }
                default:
                    break;
            }
        }
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        const v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
        for (const b of buckets.values()) {
            const mesh = new THREE.InstancedMesh(b.geo, b.mat, b.list.length);
            for (let i = 0; i < b.list.length; i++) {
                const [x, y, z, sx, sy, sz, ry] = b.list[i];
                e.set(0, ry, 0); q.setFromEuler(e);
                v3.set(x, y, z); s3.set(sx, sy, sz);
                m4.compose(v3, q, s3);
                mesh.setMatrixAt(i, m4);
            }
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            parent.add(mesh);
        }
    }

    // ------------------------------------------------------------ facilities
    // Nhiều POI cùng tên (Petrolimex, trạm nghỉ, bến...) trước đây mỗi cái tạo
    // 1 CanvasTexture + 1 material riêng → upload/chuyển program thừa ngay frame
    // đầu vào khu đông. Cache theo NỘI DUNG (chữ + màu + kích thước) để dùng lại
    // material, không đổi chữ/màu/kích thước hiển thị. Cache theo loader instance
    // và được clear trong dispose() để restart không lấy material đã giải phóng.
    _getSignMat(text, bg, fg, cw, ch) {
        const name = String(text || "").toUpperCase();
        cw = cw || 512; ch = ch || 128;
        const bgKey = bg || "#0d4f9c";
        const fgKey = fg || "#ffffff";
        const key = name + "|" + bgKey + "|" + fgKey + "|" + cw + "x" + ch;
        if (!this._signMatCache) this._signMatCache = new Map();
        let mat = this._signMatCache.get(key);
        if (!mat) {
            mat = this._makeSignMat(name, bgKey, fgKey, cw, ch);
            this._signMatCache.set(key, mat);
        }
        return mat;
    }

    // Texture biển báo có chữ (bến xe / trạm dừng / cây xăng) — 1 canvas mỗi nội dung
    _makeSignMat(text, bg, fg, cw, ch) {
        const name = String(text || "").toUpperCase();
        // cw/ch tùy chọn: cột KM dùng canvas nhỏ (192x96) thay vì 512x128 —
        // ~537 tấm kia mà canvas to sẽ phình ~140MB VRAM cho máy 4GB.
        cw = cw || 512; ch = ch || 128;
        const cv = document.createElement("canvas");
        cv.width = cw; cv.height = ch;
        const c = cv.getContext("2d");
        c.fillStyle = bg || "#0d4f9c"; c.fillRect(0, 0, cw, ch);
        const band = Math.max(4, Math.round(ch * 0.06));
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, cw, band);
        c.fillStyle = "#f7c948"; c.fillRect(0, ch - band, cw, band);
        c.fillStyle = fg || "#ffffff";
        let size = Math.round(ch * 0.41);
        c.font = "bold " + size + "px Arial, sans-serif";
        c.textAlign = "center"; c.textBaseline = "middle";
        while (size > 12 && c.measureText(name).width > cw * 0.92) {
            size -= 2; c.font = "bold " + size + "px Arial, sans-serif";
        }
        c.fillText(name, cw / 2, ch * 0.53);
        const tex = new THREE.CanvasTexture(cv);
        tex.anisotropy = 2;
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        this._signMats = this._signMats || [];
        this._signMats.push(mat);
        return mat;
    }

    // BÃI DỪNG / TRẠM NGHỈ / CÂY XĂNG dọc tuyến
    //   * cây xăng: mái che + cột bơm + cửa hàng + biển tên
    //   * trạm nghỉ: nhà hàng + WC + cửa hàng + bãi xe khách/xe con
    //     + đường quay đầu + biển tên + cây/đèn  (rule 12 của task)
    _addFacility(f, parent) {
        if (!f) return;
        const g = new THREE.Group();
        const y = f.y || 0;
        g.position.set(f.x, y, f.z);
        g.rotation.y = f.rot || 0;
        const isFuel = f.type === "FUEL_STATION";
        const W = f.w || 50, D = f.d || 40;
        const M = this._mats, GEO = this._geos;
        const box = (w, h, d, px, py, pz, mat) => {
            const m = new THREE.Mesh(GEO.unitBox, mat);
            m.scale.set(w, h, d);
            m.position.set(px, py, pz);
            g.add(m);
            return m;
        };

        // mặt sàn
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.concrete);
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.08;
        g.add(pad);

        if (isFuel) {
            // mái che + cột bơm (Petrolimex/PVOIL)
            const canopy = new THREE.Mesh(GEO.unitBox, M.fuelBrandA);
            canopy.scale.set(W * 0.7, 0.6, D * 0.42);
            canopy.position.set(0, 6.2, 0);
            g.add(canopy);
            for (const sx of [-1, 1]) {
                const col = new THREE.Mesh(GEO.pole, M.metal);
                col.scale.set(1.3, 6.2, 1.3);
                col.position.set(sx * W * 0.28, 3.1, 0);
                g.add(col);
            }
            for (let i = 0; i < 3; i++) {
                const pump = new THREE.Mesh(GEO.unitBox, M.fuel);
                pump.scale.set(1.2, 2.0, 1.0);
                pump.position.set((i - 1) * 5, 1.0, -D * 0.1);
                g.add(pump);
            }
            const shop = new THREE.Mesh(GEO.unitBox, M.wall);
            shop.scale.set(W * 0.28, 5.5, D * 0.22);
            shop.position.set(-W * 0.3, 2.75, D * 0.28);
            g.add(shop);
            // vệt ra vào + đèn cao áp + biển tên cây xăng
            box(W * 0.6, 0.06, 0.3, 0, 0.12, D * 0.42, M.laneLine);
            for (const sx of [-1, 1]) {
                const p = new THREE.Mesh(GEO.pole, M.pole);
                p.scale.set(0.6, 9.0, 0.6);
                p.position.set(sx * W * 0.4, 4.5, -D * 0.4);
                g.add(p);
                const lamp = new THREE.Mesh(GEO.unitBox, M.lamp);
                lamp.scale.set(1.6, 0.3, 0.8);
                lamp.position.set(sx * W * 0.4, 9.0, -D * 0.4);
                g.add(lamp);
            }
            if (f.name) {
                const sm = this._getSignMat(f.name, "#b22222");
                const board = new THREE.Mesh(GEO.unitBox, sm);
                board.scale.set(Math.min(30, W * 0.8), Math.min(30, W * 0.8) * 0.25, 0.5);
                board.position.set(0, 7.5, D * 0.46);
                g.add(board);
                for (const sx of [-1, 1]) {
                    const post = new THREE.Mesh(GEO.pole, M.metal);
                    post.scale.set(0.9, 7.5, 0.9);
                    post.position.set(sx * Math.min(30, W * 0.8) * 0.42, 3.75, D * 0.46);
                    g.add(post);
                }
            }
        } else {
            // ---------- TRẠM DỪNG: KHU NHÀ PHỤC VỤ ----------
            // 1) nhà hàng / nhà điều hành (nửa trái, mái vừa)
            box(W * 0.3, 6.0, D * 0.3, -W * 0.28, 3.0, -D * 0.24, M.wall);
            box(W * 0.34, 0.5, D * 0.34, -W * 0.28, 6.3, -D * 0.24, M.roof);
            box(W * 0.24, 2.6, 0.3, -W * 0.28, 2.0, -D * 0.24 + D * 0.15, M.glass);
            // 2) nhà vệ sinh — tách riêng (kiểu trạm dừng VN)
            box(7.5, 3.6, 6.5, W * 0.34, 1.8, -D * 0.3, M.wall);
            box(8.2, 0.4, 7.2, W * 0.34, 3.8, -D * 0.3, M.roof);
            box(2.0, 2.2, 0.25, W * 0.34, 1.2, -D * 0.3 + 3.4, M.windowBand);
            // 3) cửa hàng / quán cơm nhỏ + mái hiên
            box(W * 0.2, 4.4, D * 0.18, -W * 0.06, 2.2, D * 0.3, M.wall);
            box(W * 0.21, 0.4, D * 0.2, -W * 0.06, 4.6, D * 0.3, M.roof);
            box(W * 0.18, 0.14, 1.8, -W * 0.06, 3.1, D * 0.3 - D * 0.11, M.awning);

            // ---------- BÃI ĐỖ ----------
            // xe khách: slot dài dọc trục X (đứng song song nhau)
            for (let i = 0; i < 5; i++) {
                const zt = (i - 2) * 8.5;
                box(D * 0.34, 0.06, 0.3, W * 0.16, 0.12, zt, M.paintWhite);
                box(0.3, 0.06, 8.0, W * 0.16 - D * 0.17, 0.12, zt + 4.0, M.paintWhite);
                box(0.3, 0.06, 8.0, W * 0.16 + D * 0.17, 0.12, zt + 4.0, M.paintWhite);
            }
            // xe con: slot ngắn phía trong
            for (let i = 0; i < 6; i++) {
                box(4.6, 0.06, 0.25, -W * 0.36 + i * 5.2, 0.12, D * 0.05, M.paintWhite);
            }
            // ---------- ĐƯỜNG QUAY ĐẦU (vệt vòng cua sát mép bãi) ----------
            box(0.3, 0.06, D * 0.5, W * 0.44, 0.12, 0, M.laneLine);
            box(D * 0.2, 0.06, 0.3, W * 0.44 - D * 0.1, 0.12, -D * 0.25, M.laneLine);

            // ---------- MÁI CHE + CỘT ----------
            const canopy = new THREE.Mesh(GEO.unitBox, M.metal);
            canopy.scale.set(W * 0.5, 0.4, 8);
            canopy.position.set(W * 0.1, 5.4, 0);
            g.add(canopy);
            for (const sx of [-1, 1]) {
                const col = new THREE.Mesh(GEO.pole, M.metal);
                col.scale.set(1.2, 5.4, 1.2);
                col.position.set(W * 0.1 + sx * W * 0.22, 2.7, 0);
                g.add(col);
            }

            // ---------- BIỂN TÊN TRẠM DỪNG ----------
            if (f.name) {
                const sw = Math.min(34, W * 0.7);
                const sm = this._getSignMat(f.name, "#0d6b3f");
                const board = new THREE.Mesh(GEO.unitBox, sm);
                board.scale.set(sw, sw * 0.25, 0.5);
                board.position.set(0, 8.0, D * 0.48);
                g.add(board);
                for (const sx of [-sw * 0.44, sw * 0.44]) {
                    const post = new THREE.Mesh(GEO.pole, M.metal);
                    post.scale.set(1.0, 8.0, 1.0);
                    post.position.set(sx, 4.0, D * 0.48);
                    g.add(post);
                }
            }

            // ---------- CÂY + ĐÈN ----------
            for (let i = -2; i <= 2; i++) {
                if (i === 0) continue;
                const tx = i * W * 0.18;
                const tr = new THREE.Mesh(GEO.pole, M.trunk);
                tr.scale.set(1.1, 4.2, 1.1);
                tr.position.set(tx, 2.1, -D * 0.46);
                g.add(tr);
                const cn = new THREE.Mesh(GEO.canopy || GEO.unitBox, M.leaves);
                cn.scale.set(4.6, 3.4, 4.6);
                cn.position.set(tx, 5.6, -D * 0.46);
                g.add(cn);
            }
            for (const sx of [-1, 1]) {
                const p = new THREE.Mesh(GEO.pole, M.pole);
                p.scale.set(0.6, 8.5, 0.6);
                p.position.set(sx * W * 0.42, 4.25, D * 0.1);
                g.add(p);
                const lamp = new THREE.Mesh(GEO.unitBox, M.lamp);
                lamp.scale.set(1.5, 0.3, 0.7);
                lamp.position.set(sx * W * 0.42, 8.5, D * 0.1);
                g.add(lamp);
            }
        }
        parent.add(g);
    }

    // Phase 5: Công trình công cộng (SCHOOL, HOSPITAL, MARKET, INDUSTRIAL)
    _addPublicFacility(s, parent) {
        if (!s) return;
        const g = new THREE.Group();
        const y = s.y || 0;
        g.position.set(s.x, y, s.z);
        g.rotation.y = s.rot || 0;
        const W = s.w || 60, D = s.d || 50;
        const M = this._mats, GEO = this._geos;
        const box = (w, h, d, px, py, pz, mat) => {
            const m = new THREE.Mesh(GEO.unitBox, mat);
            m.scale.set(w, h, d);
            m.position.set(px, py, pz);
            g.add(m);
            return m;
        };
        const v = this._hash01(s.id || s.name || s.type);

        // m?t s?n
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.concrete);
        pad.rotation.x = -Math.PI / 2;
        pad.position.y = 0.08;
        pad.receiveShadow = true;
        g.add(pad);

        if (s.type === "SCHOOL") {
            // Tr??ng h?c: c?ng + t??ng r?o + d?y l?p + s?n + c?
            box(W * 0.55, 9.0, D * 0.35, -W * 0.05, 4.5, -D * 0.18, M.wall);
            box(W * 0.6, 0.55, D * 0.4, -W * 0.05, 9.2, -D * 0.18, M.roof);
            box(W * 0.22, 6.0, D * 0.25, W * 0.3, 3.0, -D * 0.15, M.wallLight);
            box(W * 0.26, 0.45, D * 0.3, W * 0.3, 6.2, -D * 0.15, M.roof);
            box(W * 0.35, 0.06, D * 0.28, W * 0.18, 0.12, D * 0.22, M.grass);
            for (const sx of [-W/2+0.4, W/2-0.4]) box(0.25, 1.8, D*0.9, sx, 0.9, 0, M.concreteBarrier);
            box(W*0.9, 1.2, 0.25, 0, 0.6, -D/2+0.3, M.concreteBarrier);
            box(0.35, 3.2, 0.35, -4, 1.6, D/2-0.4, M.metal); box(0.35,3.2,0.35,4,1.6,D/2-0.4,M.metal);
            box(8.8, 0.4, 0.4, 0, 3.2, D/2-0.4, M.metal);
            const gate = this._makeTextSign(s.name || 'TR??NG H?C', { bg:'#1f6b3a', w:320, h:96, mw:7.5, mh:1.8, font:'bold 28px sans-serif' });
            gate.position.set(0, 4.2, D/2-0.2); g.add(gate);
            const pole = new THREE.Mesh(GEO.pole, M.metal); pole.scale.set(0.12,8,0.12); pole.position.set(W*0.2,4.0,D*0.05); g.add(pole);
            box(1.4,0.8,0.05,W*0.2+0.75,7.2,D*0.05,M.fuelBrandB);
        } else if (s.type === "HOSPITAL") {
            box(W * 0.62, 14.0, D * 0.48, 0, 7.0, -D * 0.12, M.wallLight);
            box(W * 0.66, 0.7, D * 0.52, 0, 14.3, -D * 0.12, M.roof);
            box(W * 0.28, 5.0, D * 0.24, W * 0.26, 2.5, D * 0.2, M.wall);
            box(W * 0.32, 0.4, D * 0.28, W * 0.26, 5.2, D * 0.2, M.roof);
            box(1.2, 3.2, 0.2, -W*0.05, 9.0, D*0.12+0.1, M.fuelBrandB);
            box(3.2, 1.2, 0.2, -W*0.05, 9.0, D*0.12+0.1, M.fuelBrandB);
            for (let i = 0; i < 4; i++) box(4.8, 0.06, 0.25, -W*0.2 + i * 5.6, 0.12, D * 0.35, M.paintWhite);
            const er = this._makeTextSign('C?P C?U', { bg:'#c62828', w:256, h:96, mw:4.5, mh:1.4, font:'bold 34px sans-serif' });
            er.position.set(W*0.26, 3.6, D*0.33); g.add(er);
        } else if (s.type === "MARKET") {
            box(W * 0.72, 5.4, D * 0.55, 0, 2.7, -D * 0.05, M.wall);
            box(W * 0.78, 0.45, D * 0.62, 0, 5.7, -D * 0.05, M.roof);
            box(W * 0.84, 0.25, D * 0.18, 0, 4.1, D * 0.33, M.awning);
            const stalls = 3 + Math.floor(v * 2);
            for (let i = 0; i < stalls; i++) {
                const x = -W*0.28 + i * (W*0.56/Math.max(1,stalls-1));
                box(W * 0.12, 2.2, D * 0.12, x, 1.1, D * 0.28, M.wallLight);
                box(W * 0.14, 0.18, D * 0.14, x, 2.3, D * 0.28, M.awning);
            }
            const gate = this._makeTextSign(s.name || 'CH?', { bg:'#d97706', w:256, h:96, mw:6.0, mh:1.8, font:'bold 34px sans-serif' });
            gate.position.set(0, 4.8, D*0.42); g.add(gate);
        } else if (s.type === "INDUSTRIAL") {
            box(W * 0.52, 8.0, D * 0.42, -W*0.05, 4.0, -D * 0.18, M.metal);
            box(W * 0.56, 0.5, D * 0.46, -W*0.05, 8.3, -D * 0.18, M.roofDark);
            box(W * 0.28, 6.0, D * 0.28, W * 0.28, 3.0, D * 0.1, M.wallLight);
            box(W * 0.32, 0.45, D * 0.32, W * 0.28, 6.2, D * 0.1, M.roof);
            for (let i = 0; i < 4; i++) box(5.2, 0.06, 0.3, -W*0.1 + i * 6.0, 0.12, D * 0.36, M.paintWhite);
            box(0.35,3.0,0.35,-5,1.5,D/2-0.3,M.metal); box(0.35,3.0,0.35,5,1.5,D/2-0.3,M.metal);
            box(10.5,0.35,0.35,0,3.0,D/2-0.3,M.metal);
            const gate = this._makeTextSign(s.name || 'KHU C?NG NGHI?P', { bg:'#455a64', w:320, h:96, mw:8.0, mh:1.8, font:'bold 24px sans-serif' });
            gate.position.set(0, 4.0, D/2-0.1); g.add(gate);
        }

        // bi?n t?n ph?
        if (s.name && !["SCHOOL","MARKET","INDUSTRIAL"].includes(s.type)) {
            const sm = this._getSignMat(s.name, s.type === 'HOSPITAL' ? '#1a73b8' : '#1f6fb2');
            const board = new THREE.Mesh(GEO.unitBox, sm);
            board.scale.set(Math.min(28, W * 0.7), Math.min(28, W * 0.7) * 0.25, 0.5);
            board.position.set(-W*0.2, 8.0, D * 0.48);
            g.add(board);
            for (const sx of [-1, 1]) {
                const post = new THREE.Mesh(GEO.pole, M.metal);
                post.scale.set(0.8, 8.0, 0.8);
                post.position.set(-W*0.2 + sx * Math.min(28, W * 0.7) * 0.42, 4.0, D * 0.48);
                g.add(post);
            }
        }

        parent.add(g);
    }

    // ĐIỂM DỪNG XE BUÝT dọc QL1: mái chờ + biển bảng + ghế + vệt đường
    /**
     * ĐỊA DANH ven QL1 — mũi Vũng Rô, Đại Lãnh, KDL Suối Tiên.
     *
     * Hình dạng theo thực tế VN: bảng tên địa danh (2 cột thép + bảng),
     * mặt bê tông trước bảng để dừng xe chụp, và 4 cọc chắn mép. Không dựng
     * nhà/tường vì đây là điểm dừng chứ không phải cơ sở.
     *
     * Cố tình giữ ~9 mesh: máy N5000 đang ở 1.396 draw call / 13 FPS, mỗi
     * mesh thêm vào là draw call thật.
     */
    _addLandmark(s, parent) {
        const M = this._mats, G = this._geos;
        const g = new THREE.Group();
        g.name = `landmark_${s.id}`;
        g.position.set(s.x, s.y, s.z);
        g.rotation.y = s.rot || 0;
        const v = this._hash01(s.id || s.name || 'lm');
        const styles = ['gate', 'monument', 'plaza'];
        const style = styles[Math.floor(v * styles.length)];

        // S?n n?n
        const apron = new THREE.Mesh(G.unitBox, M.concrete);
        apron.scale.set(16.0, 0.14, 9.0);
        apron.position.set(0, 0.07, 0);
        g.add(apron);

        // Bi?n t?n chung (d?ng t?n d? li?u th?t)
        const title = (s.name || '??A DANH').toUpperCase();
        const signMatBg = style === 'monument' ? '#6b4f2a' : (style === 'plaza' ? '#2e7d6b' : '#1f5fa8');
        const boardFace = this._makeTextSign(title, { bg: signMatBg, w:384, h:128, mw:7.2, mh:2.2, font:'bold 34px sans-serif' });
        boardFace.position.set(0, 4.2, -1.4);
        g.add(boardFace);

        if (style === 'gate') {
            for (const sx of [-2.8, 2.8]) {
                const post = new THREE.Mesh(G.pole, M.metal); post.scale.set(0.22,4.2,0.22); post.position.set(sx,2.1,-1.4); g.add(post);
            }
            const beam = new THREE.Mesh(G.unitBox, M.metal); beam.scale.set(6.2,0.28,0.28); beam.position.set(0,4.2,-1.4); g.add(beam);
            const roof = new THREE.Mesh(G.unitBox, M.roofDark); roof.scale.set(7.2,0.2,2.4); roof.position.set(0,5.2,-1.0); g.add(roof);
        } else if (style === 'monument') {
            const base = new THREE.Mesh(G.unitBox, M.concrete); base.scale.set(3.6,0.8,3.6); base.position.set(0,0.4,1.2); g.add(base);
            const body = new THREE.Mesh(G.unitBox, M.wallLight); body.scale.set(1.8,3.6,1.8); body.position.set(0,2.6,1.2); g.add(body);
            const cap = new THREE.Mesh(G.unitBox, M.roofDark); cap.scale.set(2.2,0.3,2.2); cap.position.set(0,4.55,1.2); g.add(cap);
            for (const sx of [-3.2,3.2]) { const p = new THREE.Mesh(G.pole, M.metal); p.scale.set(0.14,3.6,0.14); p.position.set(sx,1.8,-1.4); g.add(p); }
        } else {
            // plaza / welcome
            for (const sx of [-2.4, 2.4]) { const p = new THREE.Mesh(G.pole, M.metal); p.scale.set(0.18,3.8,0.18); p.position.set(sx,1.9,-1.4); g.add(p); }
            const arch = new THREE.Mesh(G.unitBox, M.fuelBrandA); arch.scale.set(5.8,0.35,0.35); arch.position.set(0,3.9,-1.4); g.add(arch);
            const planterL = new THREE.Mesh(G.unitBox, M.grass); planterL.scale.set(1.4,0.5,1.4); planterL.position.set(-4.5,0.25,1.8); g.add(planterL);
            const planterR = planterL.clone(); planterR.position.x = 4.5; g.add(planterR);
        }

        // 4 c?c ch?n m?p (gi? t?nh n?ng an to?n ?ang c?)
        for (const [cx, cz] of [[-6.2, -3.2], [6.2, -3.2], [-6.2, 3.2], [6.2, 3.2]]) {
            const bol = new THREE.Mesh(G.pole, M.paintWhite);
            bol.scale.set(0.18, 0.85, 0.18);
            bol.position.set(cx, 0.42, cz);
            g.add(bol);
        }

        parent.add(g);
        return g;
    }

    _addBusStop(s) {
        const M = this._mats, G = this._geos;
        const g = new THREE.Group();
        g.name = `busstop_${s.id}`;
        g.position.set(s.x, s.y, s.z);
        g.rotation.y = s.rot || 0;

        // mặt đường lõm (đứng xe khách sát mép đường)
        const bay = new THREE.Mesh(this._geos.unitBox, M.concrete);
        bay.scale.set(4.2, 0.12, 13);
        bay.position.set(0, 0.06, 0);
        g.add(bay);

        // mái chờ 4 cột + roof
        for (const sx of [-1.4, 1.4]) {
            for (const sz of [-1.9, 1.9]) {
                const col = new THREE.Mesh(G.pole, M.metal);
                col.scale.set(0.16, 2.6, 0.16);
                col.position.set(sx, 1.3, sz);
                g.add(col);
            }
        }
        const roof = new THREE.Mesh(this._geos.unitBox, M.fuelBrandA);
        roof.scale.set(3.6, 0.18, 4.8);
        roof.position.set(0, 2.7, 0);
        g.add(roof);
        const back = new THREE.Mesh(this._geos.unitBox, M.glass);
        back.scale.set(3.4, 2.0, 0.12);
        back.position.set(0, 1.4, -2.1);
        g.add(back);

        // biển bảng đứng + cột
        const signPost = new THREE.Mesh(G.pole, M.metal);
        signPost.scale.set(0.12, 3.2, 0.12);
        signPost.position.set(-2.6, 1.6, -2.0);
        g.add(signPost);
        const sign = new THREE.Mesh(this._geos.unitBox, M.paintWhite);
        sign.scale.set(1.3, 0.9, 0.1);
        sign.position.set(-2.6, 3.2, -2.0);
        g.add(sign);
        const signFace = new THREE.Mesh(this._geos.unitBox, M.fuelBrandB);
        signFace.scale.set(1.15, 0.72, 0.06);
        signFace.position.set(-2.6, 3.2, -1.92);
        g.add(signFace);

        // ghế chờ + thùng rác + đèn (trạm dừng VN thật, không phải mái che trơ)
        const bench = new THREE.Mesh(this._geos.unitBox, M.trunk);
        bench.scale.set(2.6, 0.12, 0.5);
        bench.position.set(0, 0.65, -1.6);
        g.add(bench);
        for (const bx of [-1.1, 1.1]) {
            const leg = new THREE.Mesh(G.pole, M.metal);
            leg.scale.set(0.12, 0.6, 0.4);
            leg.position.set(bx, 0.32, -1.6);
            g.add(leg);
        }
        const bin = new THREE.Mesh(G.pole, M.metal);
        bin.scale.set(0.5, 0.9, 0.5);
        bin.position.set(1.9, 0.45, -1.7);
        g.add(bin);
        const lampP = new THREE.Mesh(G.pole, M.pole);
        lampP.scale.set(0.16, 4.6, 0.16);
        lampP.position.set(2.4, 2.3, 2.2);
        g.add(lampP);
        const lampH = new THREE.Mesh(this._geos.unitBox, M.lamp);
        lampH.scale.set(0.7, 0.18, 0.4);
        lampH.position.set(2.4, 4.6, 2.2);
        g.add(lampH);

        this.stationGroup.add(g);
    }

    // ========================================================================
    // BIỂN QUẢNG CÁO BUSDRIVEVN (BILLBOARD)
    // Mặt bảng + khung thép + 2 trụ đỡ + móng bê tông + đèn chiếu.
    // Texture: assets/other/bien-busdrivevn.png — LOAD ĐÚNG 1 LẦN, dùng chung cho
    // mọi biển (xem getBillboardAdMaterial()). Ảnh thật 1196x896 (4:3) →
    // mặt bảng 4.0m x 3.0m GIỮ NGUYÊN TỶ LỆ (không kéo méo).
    // ========================================================================
    _addBillboard(s) {
        const M = this._mats, G = this._geos;
        const g = new THREE.Group();
        g.name = `billboard_${s.id}`;
        g.position.set(s.x, s.y, s.z);
        g.rotation.y = s.rot || 0;

        // --- Thông số mặt bảng: GIỮ TỶ LỆ ẢNH (1196/896 = 1.3348) ---
        const billW = 4.0;                       // rộng 4m (chuẩn biển QC ven QL VN)
        const billH = billW / (1196 / 896);       // = 2.997m -> khớp tỷ lệ ảnh
        const billThick = 0.12;
        const frameThick = 0.18;
        const poleTop = 7.2;      // đỉnh trụ (mặt bảng treo bên dưới)
        const boardBottom = 4.0;  // đáy mặt bảng
        const poleR = 0.16;       // bán kính trụ thép
        const baseW = 1.1, baseD = 1.1, baseH = 0.45;

        // --- Vật liệu mặt quảng cáo (DÙNG CHUNG cho mọi biển) ---
        const adMat = getBillboardAdMaterial();

        // --- Mặt bảng (box mỏng: mặt trước + mặt sau đều hiện ảnh, không lật ngược) ---
        const board = new THREE.Mesh(G.unitBox, adMat);
        board.scale.set(billW, billH, billThick);
        board.position.set(0, boardBottom + billH / 2, 0);
        board.castShadow = true;
        board.receiveShadow = true;
        g.add(board);

        // --- Khung thép bao quanh mặt bảng ---
        const frameMat = M.metal;
        for (const fy of [boardBottom - frameThick / 2, boardBottom + billH + frameThick / 2]) {
            const f = new THREE.Mesh(G.unitBox, frameMat);
            f.scale.set(billW + frameThick * 2, frameThick, billThick + frameThick * 2);
            f.position.set(0, fy, 0);
            f.castShadow = true;
            g.add(f);
        }
        for (const fx of [-billW / 2 - frameThick / 2, billW / 2 + frameThick / 2]) {
            const f = new THREE.Mesh(G.unitBox, frameMat);
            f.scale.set(frameThick, billH + frameThick * 2, billThick + frameThick * 2);
            f.position.set(fx, boardBottom + billH / 2, 0);
            f.castShadow = true;
            g.add(f);
        }
        // Thanh giằng ngang phía sau mặt bảng (2 thanh, đúng kiểu khung thép VN)
        for (const fy of [boardBottom + billH * 0.28, boardBottom + billH * 0.72]) {
            const b = new THREE.Mesh(G.unitBox, frameMat);
            b.scale.set(billW, 0.08, 0.08);
            b.position.set(0, fy, -billThick * 0.9);
            g.add(b);
        }

        // --- 2 trụ đỡ thép + thanh chéo (chân H) ---
        const poleX = billW * 0.36;
        for (const px of [-poleX, poleX]) {
            const pole = new THREE.Mesh(G.pole, frameMat);
            pole.scale.set(poleR * 2, poleTop, poleR * 2);
            pole.position.set(px, poleTop / 2, 0);
            pole.castShadow = true;
            g.add(pole);

            // thanh chéo giữa chân trụ và đáy mặt bảng
            const dxz = poleX - billW / 2 + 0.2;
            const dy = poleTop - boardBottom;
            const braceLen = Math.sqrt(dxz * dxz + dy * dy);
            const brace = new THREE.Mesh(G.pole, frameMat);
            brace.scale.set(poleR * 1.2, braceLen, poleR * 1.2);
            brace.position.set(px + (px > 0 ? -dxz / 2 : dxz / 2), boardBottom + dy / 2, 0);
            brace.rotation.z = (px > 0 ? 1 : -1) * Math.atan2(dxz, dy);
            brace.castShadow = true;
            g.add(brace);

            // móng bê tông
            const base = new THREE.Mesh(G.unitBox, M.concrete);
            base.scale.set(baseW, baseH, baseD);
            base.position.set(px, baseH / 2, 0);
            base.receiveShadow = true;
            g.add(base);
        }

        // --- 2 đèn chiếu mặt bảng (trụ đèn + đầu đèn phía trước) ---
        for (const px of [-poleX, poleX]) {
            const arm = new THREE.Mesh(G.pole, M.pole);
            arm.scale.set(0.1, 0.1, 1.1);
            arm.position.set(px, poleTop + 0.5, 0.55);
            g.add(arm);
            const lampHead = new THREE.Mesh(G.unitBox, M.lamp);
            lampHead.scale.set(0.55, 0.16, 0.4);
            lampHead.position.set(px, poleTop + 0.42, 1.05);
            g.add(lampHead);
        }

        // --- Collider tĩnh cho 2 chân trụ (xe không đâm xuyên biển) ---
        if (window.collisionSystem) {
            const _cs = window.collisionSystem;
            if (!this._billboardColIds) this._billboardColIds = [];
            for (const px of [-poleX, poleX]) {
                const wx = s.x + Math.sin(s.rot || 0) * px;
                const wz = s.z + Math.cos(s.rot || 0) * px;
                this._billboardColIds.push(_cs.register(
                    wx, wz, baseW * 0.7, 'static',
                    { hl: baseD * 0.5, hw: baseW * 0.5, rot: (s.rot || 0) },
                    s.y + baseH * 0.5, baseH
                ));
            }
        }

        // Thêm vào stationGroup -> được _cullPOIs() quản lý (ẩn khi xa)
        this.stationGroup.add(g);
    }

    // TRẠM THU PHÍ: đường + 3 làn + gạt xe + nhà thu phí + mái che
    // ========================================================================
    // CHỐT CSGT (Cảnh sát giao thông) — THỰC THỂ THẬT trong thế giới
    // ------------------------------------------------------------------------
    // Trước đây HUD cảnh báo CSGT không có thực thể nào trong map: cảnh báo
    // hoặc không bao giờ hiện, hoặc hiện ở nơi KHÔNG có CSGT. Nay mỗi chốt là
    // một cụm 3D nhìn thấy được (bảng CSGT, cột, mái che, gậy dừng xe, cọc
    // nón) đặt NGAY TRONG trạm thu phí có thật trong stations.json — không bịa
    // tọa độ, không đặt giữa làn xe. js/csgt.js chỉ cảnh báo quanh các chốt
    // này (xem addCheckpoints của js/csgt.js).
    // ========================================================================
    _csgtMaterials() {
        if (this._csgtMats) return this._csgtMats;
        // Biển "CSGT" dùng CHUNG 1 texture cho mọi chốt (không nạp lặp lại)
        const cv = document.createElement('canvas');
        cv.width = 256; cv.height = 128;
        const cx = cv.getContext('2d');
        cx.fillStyle = '#12327a'; cx.fillRect(0, 0, 256, 128);
        cx.strokeStyle = '#f8fafc'; cx.lineWidth = 8; cx.strokeRect(6, 6, 244, 116);
        cx.fillStyle = '#f8fafc';
        cx.font = 'bold 62px Arial, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText('CSGT', 128, 66);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        this._csgtMats = {
            sign: new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.75 }),
            blue: new THREE.MeshStandardMaterial({ color: 0x1b4fa8, roughness: 0.7 }),
            red: new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 }),
            white: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 }),
            orange: new THREE.MeshStandardMaterial({ color: 0xe8720c, roughness: 0.7 })
        };
        for (const m of Object.values(this._csgtMats)) applyNightColorFloor(m);
        return this._csgtMats;
    }

    _buildCsgtCheckpoints() {
        this.csgtCheckpoints = [];
        const tolls = this.stationsData.filter(t => t.type === 'TOLL'
            && Number.isFinite(t.x) && Number.isFinite(t.z));
        if (!tolls.length) return;
        // Thưa thớt + rải đều: cách nhau ≥ 60km, tối đa 6 chốt trên toàn tuyến.
        // Chỉ lấy trạm thu phí NẰM TRÊN tuyến đang chạy (≤ 4km so với polyline)
        // → chốt nào cũng gặp được khi lái đúng tuyến Phú Yên – Sài Gòn.
        const route = (this.roadGraph?.getRouteWaypoints?.()) || [];
        const distToRoute = (x, z) => {
            if (route.length < 2) return 0;
            let best = Infinity;
            for (let i = 1; i < route.length; i++) {
                const a = route[i - 1], b = route[i];
                const dx = b.x - a.x, dz = b.z - a.z;
                const l2 = dx * dx + dz * dz || 1;
                let t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                const ex = x - (a.x + dx * t), ez = z - (a.z + dz * t);
                const d = Math.sqrt(ex * ex + ez * ez);
                if (d < best) best = d;
            }
            return best;
        };
        const MIN_SPACING = 60000, MAX_CHECKPOINTS = 6;
        const chosen = [];
        for (const t of tolls) {
            if (chosen.length >= MAX_CHECKPOINTS) break;
            if (distToRoute(t.x, t.z) > 4000) continue;
            if (chosen.some(c => Math.hypot(c.x - t.x, c.z - t.z) < MIN_SPACING)) continue;
            chosen.push(t);
        }
        for (const t of chosen) this._addCsgtCheckpoint(t);
        console.log(`[CSGT] Đã đặt ${this.csgtCheckpoints.length} chốt CSGT tại trạm thu phí trên tuyến`);
    }

    _addCsgtCheckpoint(t) {
        const M = this._mats, G = this._geos, CM = this._csgtMaterials();
        const g = new THREE.Group();
        g.name = `csgt_${t.id}`;
        g.position.set(t.x, t.y, t.z);
        g.rotation.y = t.rot || 0;

        // Vị trí trong hệ cục bộ của trạm thu phí: sát mép sân (x=+11.6),
        // lùi về phía trước mái (z=-3) — NGOÀI 3 làn xe (làn ở x=-8/0/+8).
        const OX = 11.6, OZ = -3;
        const pad = new THREE.Mesh(G.unitBox, M.concrete);
        pad.scale.set(3.4, 0.14, 3.2);
        pad.position.set(OX, 0.23, OZ);
        g.add(pad);
        // Cột + mái che nhỏ cho chốt
        for (const dz of [-1.1, 1.1]) {
            const col = new THREE.Mesh(G.pole, M.metal);
            col.scale.set(1, 2.4, 1);
            col.position.set(OX + dz * 0, 1.5, OZ + dz);
            g.add(col);
        }
        const roof = new THREE.Mesh(G.unitBox, CM.blue);
        roof.scale.set(3.6, 0.14, 3.0);
        roof.position.set(OX, 2.76, OZ);
        g.add(roof);
        // Bảng "CSGT" quay về phía làn xe (local +z)
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), CM.sign);
        sign.position.set(OX, 1.7, OZ + 1.62);
        g.add(sign);
        // Gậy dừng xe (đỏ/trắng) dựng cạnh bảng
        const paddle = new THREE.Mesh(G.unitBox, CM.red);
        paddle.scale.set(0.5, 0.7, 0.06);
        paddle.position.set(OX - 1.5, 1.15, OZ + 1.6);
        g.add(paddle);
        const paddleBand = new THREE.Mesh(G.unitBox, CM.white);
        paddleBand.scale.set(0.52, 0.16, 0.07);
        paddleBand.position.set(OX - 1.5, 1.15, OZ + 1.61);
        g.add(paddleBand);
        // 3 cọc nón cam dẫn hướng, đặt NGOÀI làn ngoài cùng (x=+8)
        for (let i = 0; i < 3; i++) {
            const cone = new THREE.Mesh(G.pine, CM.orange);
            cone.scale.set(0.26, 0.62, 0.26);
            cone.position.set(9.9, 0.5, OZ + 2.1 + i * 1.7);
            g.add(cone);
        }
        this.stationGroup.add(g);
        this._poiGroups.push({ g, x: t.x, z: t.z, r: 1300 });

        // Tọa độ world của chốt (để js/csgt.js đo khoảng cách tới xe)
        const off = new THREE.Vector3(OX, 0, OZ).applyAxisAngle(THREE.Object3D.DEFAULT_UP, t.rot || 0);
        this.csgtCheckpoints.push({
            id: `csgt_${t.id}`,
            name: `Chốt CSGT — ${t.name || 'Trạm thu phí'}`,
            type: 'CSGT',
            x: t.x + off.x,
            y: t.y,
            z: t.z + off.z,
            radius: 120,        // tầm phát hiện của chốt (m)
            stopSignal: true    // chốt có hiệu lệnh dừng phương tiện
        });
    }

    _hash01(str) {
        let h = 2166136261;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return ((h >>> 0) % 10000) / 10000;
    }

    _makeTextSign(text, opts = {}) {
        const w = opts.w || 256, h = opts.h || 96;
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = opts.bg || '#1f5fa8';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = opts.border || '#f5f5f5';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = opts.fg || '#ffffff';
        ctx.font = opts.font || 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = String(text || '').split('\n').slice(0, 2);
        lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 28));
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.mw || 6, opts.mh || 2.2), mat);
        mesh.userData.__billboardTex = tex;
        return mesh;
    }

    _addTollPlaza(s) {
        const M = this._mats, G = this._geos;
        const g = new THREE.Group();
        g.name = `toll_${s.id}`;
        g.position.set(s.x, s.y, s.z);

        // Canh theo h??ng segment g?n nh?t ?? tr?m n?m ngang qua l?n ???ng.
        const near = this.roadGraph && this.roadGraph.nearestSegment ? this.roadGraph.nearestSegment(s.x, s.z) : null;
        let dir = s.rot || 0;
        let roadW = 18;
        let lanes = 3;
        if (near && near.seg) {
            const a = this.roadGraph.getNode(near.seg.from);
            const b = this.roadGraph.getNode(near.seg.to);
            if (a && b) {
                dir = Math.atan2(b.x - a.x, b.z - a.z); // tr?c d?c ???ng
                roadW = Math.max(12, near.seg.width || roadW);
                lanes = Math.max(2, Math.min(6, Math.round(near.seg.lanes || (roadW / 3.5))));
            }
        }
        g.rotation.y = dir;

        const laneW = Math.max(3.2, Math.min(3.8, roadW / Math.max(lanes, 2)));
        const laneCount = Math.max(2, Math.min(5, lanes > 4 ? 4 : lanes));
        const totalW = laneCount * laneW + (laneCount - 1) * 1.2 + 3.0;
        const depth = 22;
        const islandW = 1.1;

        // N?n tr?m (kh?ng ph?i nh? k?n gi?a ???ng) + v?ch d?n h??ng.
        const pad = new THREE.Mesh(G.unitBox, M.concrete);
        pad.scale.set(totalW + 4, 0.16, depth);
        pad.position.set(0, 0.08, 0);
        pad.receiveShadow = true;
        g.add(pad);

        // V?ch k?nh l?n (??t ?o?n) ?? t?o c?m gi?c m?/thu h?p, kh?ng t?o h?p ??c.
        for (let i = 0; i < laneCount; i++) {
            const x = (i - (laneCount - 1) / 2) * (laneW + islandW);
            for (let z = -8; z <= 8; z += 4) {
                const dash = new THREE.Mesh(G.unitBox, M.laneLine);
                dash.scale.set(0.22, 0.05, 1.8);
                dash.position.set(x - laneW * 0.45, 0.17, z);
                g.add(dash);
                const dash2 = dash.clone();
                dash2.position.x = x + laneW * 0.45;
                g.add(dash2);
            }
        }

        // Canopy l?n (b? c?c BOT)
        const canopy = new THREE.Mesh(G.unitBox, M.metal);
        canopy.scale.set(totalW + 2, 0.55, 8.5);
        canopy.position.set(0, 6.4, -1.2);
        canopy.castShadow = true;
        g.add(canopy);
        const canopyRoof = new THREE.Mesh(G.unitBox, M.roofDark);
        canopyRoof.scale.set(totalW + 2.4, 0.25, 9.0);
        canopyRoof.position.set(0, 6.75, -1.2);
        g.add(canopyRoof);

        // C?t canopy theo nh?p
        for (let i = 0; i <= laneCount; i++) {
            const cx = (i - laneCount / 2) * (laneW + islandW);
            for (const cz of [-4.2, 1.8]) {
                const col = new THREE.Mesh(G.pole, M.metal);
                col.scale.set(0.45, 6.3, 0.45);
                col.position.set(cx, 3.15, cz);
                g.add(col);
            }
        }

        // Bi?n b?o tr?m thu ph? ph?a tr??c
        const gantryL = new THREE.Mesh(G.pole, M.metal); gantryL.scale.set(0.35,7.2,0.35); gantryL.position.set(-totalW/2-1.2,3.6,-9.5); g.add(gantryL);
        const gantryR = gantryL.clone(); gantryR.position.x = totalW/2+1.2; g.add(gantryR);
        const gantryBeam = new THREE.Mesh(G.unitBox, M.metal); gantryBeam.scale.set(totalW+3.2,0.45,0.45); gantryBeam.position.set(0,7.1,-9.5); g.add(gantryBeam);
        const sign = this._makeTextSign((s.name || 'TR?M THU PH?') + '\nGI?M T?C ??', { bg:'#0f4f9a', w:320, h:128, mw:8.5, mh:3.2, font:'bold 30px sans-serif' });
        sign.position.set(0, 5.2, -9.2);
        g.add(sign);
        const signBack = sign.clone(); signBack.rotation.y = Math.PI; signBack.position.z = -9.8; g.add(signBack);

        // Cabin + ??o + barrier cho t?ng l?n
        for (let i = 0; i < laneCount; i++) {
            const x = (i - (laneCount - 1) / 2) * (laneW + islandW);
            const isEtc = (i % 2 === 0);
            const island = new THREE.Mesh(G.unitBox, M.concreteBarrier);
            island.scale.set(islandW, 0.55, 8.8);
            island.position.set(x + laneW * 0.55, 0.28, -0.8);
            g.add(island);

            const booth = new THREE.Mesh(G.unitBox, isEtc ? M.wallLight : M.wall);
            booth.scale.set(1.9, 2.5, 2.4);
            booth.position.set(x + laneW * 0.55, 1.45, -0.5);
            g.add(booth);
            const boothRoof = new THREE.Mesh(G.unitBox, M.roofDark);
            boothRoof.scale.set(2.1, 0.2, 2.6);
            boothRoof.position.set(x + laneW * 0.55, 2.78, -0.5);
            g.add(boothRoof);
            const win = new THREE.Mesh(G.unitBox, M.glass);
            win.scale.set(1.2, 0.9, 0.08);
            win.position.set(x + laneW * 0.55, 1.7, 0.72);
            g.add(win);

            // Barrier (??t l?ch sang ??o, kh?ng ch?n full l?n b?ng kh?i ??c)
            const pivot = new THREE.Mesh(G.pole, M.metal);
            pivot.scale.set(0.16, 1.1, 0.16);
            pivot.position.set(x + laneW * 0.2, 0.75, 2.8);
            g.add(pivot);
            const arm = new THREE.Mesh(G.unitBox, isEtc ? M.fuelBrandA : M.fuelBrandB);
            arm.scale.set(laneW * 0.95, 0.16, 0.22);
            arm.position.set(x - laneW * 0.15, 1.02, 2.8);
            g.add(arm);

            // ??n t?n hi?u nh? tr?n cabin
            const lamp = new THREE.Mesh(G.unitBox, isEtc ? M.grass : M.fuelBrandB);
            lamp.scale.set(0.35, 0.35, 0.2);
            lamp.position.set(x + laneW * 0.55, 2.35, 0.78);
            g.add(lamp);

            // V?ch d?ng tr??c barrier
            const stop = new THREE.Mesh(G.unitBox, M.laneLine);
            stop.scale.set(laneW * 0.85, 0.05, 0.45);
            stop.position.set(x, 0.17, 3.8);
            g.add(stop);

            const laneSign = this._makeTextSign(isEtc ? 'ETC' : 'THU PH?', { bg: isEtc ? '#1b7f4a' : '#1d5ea8', w:192, h:96, mw:2.2, mh:1.1, font:'bold 36px sans-serif' });
            laneSign.position.set(x, 4.7, -1.2);
            g.add(laneSign);
        }

        // Nh? ?i?u h?nh ??t l?i ra m?p ph?i (kh?ng n?m gi?a l?ng ???ng)
        const office = new THREE.Mesh(G.unitBox, M.wall);
        office.scale.set(7.5, 3.4, 5.2);
        office.position.set(totalW / 2 + 5.2, 1.7, 0.5);
        g.add(office);
        const officeRoof = new THREE.Mesh(G.unitBox, M.roofDark);
        officeRoof.scale.set(8.0, 0.35, 5.8);
        officeRoof.position.set(totalW / 2 + 5.2, 3.6, 0.5);
        g.add(officeRoof);
        const officeSign = this._makeTextSign('PH?NG ?I?U H?NH', { bg:'#2d3e50', w:256, h:96, mw:4.2, mh:1.4, font:'bold 24px sans-serif' });
        officeSign.position.set(totalW / 2 + 5.2, 2.5, 3.2);
        g.add(officeSign);

        // C?c ti?u gi?m t?c 2 ??u
        for (const side of [-1, 1]) {
            for (let k = 0; k < 3; k++) {
                const cone = new THREE.Mesh(G.pole, M.fuelBrandB);
                cone.scale.set(0.18, 0.7, 0.18);
                cone.position.set(side * (totalW * 0.25 + k * 0.8), 0.35, 9.2 + k * 0.8);
                g.add(cone);
            }
        }

        this.stationGroup.add(g);
    }

    // ========================================================================
    // TỰ ĐỘNG SINH BIỂN QUẢNG CÁO DỌC CÁC TUYẾN ĐƯỜNG CHÍNH
    // Gọi sau khi load stationsData, TRƯỚC _buildStations().
    //
    // QUY TẮC BỐ TRÍ (đều có lý do, không đặt mù):
    //  - CHỈ trên QL1A (NATIONAL) + đường tỉnh (PROVINCIAL_ROAD) + đường
    //    đô thị lớn (ARTERIAL). KHÔNG đặt trên CAO TỐC (EXPRESSWAY): cao tốc
    //    VN bị rào chắn, không có quảng cáo ven đường — đúng thực tế.
    //  - Biển đặt BÊN PHẢI hướng xe chạy (VN đi bên phải), lệch khỏi
    //    tim đường > nửa chiều rộng + 3m ⇒ không chắn làn, không chắn lề.
    //  - BỎ QUA khu đông cư (settlement): nhà sát đường 2.8m, không còn
    //    chỗ đặt biển mà không xuyên vào nhà. Ở ngoài đồng (rural) nhà lùi
    //    7-23m ⇒ chỗ đặt rộng rãi.
    //  - BỎ QUA gần bến xe / trạm / trạm xăng / trạm thu phí (>=150m) để
    //    không chồng lên công trình, cổng bến hay biển báo giao thông.
    //  - BỎ QUA nơi đất dốc (lệch cao độ > 1.5m so với mép đường) — biển
    //    phải đứng trên nền phẳng, không "treo" lơ lửng.
    //  - Giãn cách tối thiểu giữa 2 biển (MIN_DIST) ⇒ thưa thớt, không
    //    dày đặc.
    // ========================================================================
    _generateBillboards() {
        if (!this.roadGraph || !this.roadGraph.segments) return;
        const segments = this.roadGraph.segments;
        const nodes = this.roadGraph.nodes || [];
        const nodeMap = new Map();
        for (const n of nodes) nodeMap.set(n.id, n);

        // Lớp đường được phép đặt biển (KHÔNG EXPRESSWAY — xem ghi chú trên)
        const allowedClasses = new Set(["NATIONAL", "PROVINCIAL_ROAD", "ARTERIAL"]);
        const MIN_DIST = 2600;        // giãn cách tối thiểu giữa 2 biển (m)
        const MAX_BILLBOARDS = 24;    // trần số biển trên toàn tuyến
        const CLEAR_FROM_ROAD_EDGE = 3.0;  // lệch tối thiểu ngoài mép đường
        const CLEAR_FROM_POI = 150;        // lệch tối thiểu tới công trình (m)
        const MAX_SLOPE_DIFF = 1.5;        // lệch cao độ tối đa (m)

        // --- Khu đông cư: lấy từ world.json["settlements"] (anchor + radius) ---
        const settlements = (this.worldData && Array.isArray(this.worldData.settlements))
            ? this.worldData.settlements : [];
        const inSettlement = (x, z) => {
            for (let i = 0; i < settlements.length; i++) {
                const st = settlements[i];
                if (typeof st.x !== "number" || typeof st.z !== "number") continue;
                const r = (st.radius || 300) + 70;   // +70m lề an toàn
                const dx = x - st.x, dz = z - st.z;
                if (dx * dx + dz * dz < r * r) return true;
            }
            return false;
        };

        // --- POI hiện có (bến/trạm/thu phí): loại trừ ---
        const poiList = this.stationsData.filter(s => s.type !== "BILLBOARD");
        const tooCloseToPoi = (x, z) => {
            for (let i = 0; i < poiList.length; i++) {
                const p = poiList[i];
                const dx = x - p.x, dz = z - p.z;
                if (dx * dx + dz * dz < CLEAR_FROM_POI * CLEAR_FROM_POI) return true;
            }
            return false;
        };

        // --- Tuyến mặc định (Nam Tuy Hòa -> BX Miền Đông Mới) dạng polyline ---
        const routeWaypoints = this.roadGraph.getRouteWaypoints ? this.roadGraph.getRouteWaypoints() : [];
        if (routeWaypoints.length < 2) {
            console.log("[Billboard] Chưa có tuyến chính — bỏ qua sinh biển quảng cáo.");
            this._billboardCount = 0;
            return;
        }
        // Lũy kế chiều dài tuyến: xếp biển theo đúng thứ tự chạy xe.
        const routeCum = new Float64Array(routeWaypoints.length);
        for (let i = 1; i < routeWaypoints.length; i++) {
            routeCum[i] = routeCum[i - 1] + Math.hypot(
                routeWaypoints[i].x - routeWaypoints[i - 1].x,
                routeWaypoints[i].z - routeWaypoints[i - 1].z);
        }
        // Chiếu 1 điểm lên polyline tuyến -> { dist: m tới tuyến, pos: m dọc tuyến }
        const projectOnRoute = (x, z) => {
            let bestD = Infinity, bestPos = 0;
            for (let i = 1; i < routeWaypoints.length; i++) {
                const a = routeWaypoints[i - 1], b = routeWaypoints[i];
                const dx = b.x - a.x, dz = b.z - a.z;
                const l2 = dx * dx + dz * dz || 1;
                let t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
                t = t < 0 ? 0 : t > 1 ? 1 : t;
                const ex = x - (a.x + dx * t), ez = z - (a.z + dz * t);
                const d = Math.sqrt(ex * ex + ez * ez);
                if (d < bestD) {
                    bestD = d;
                    bestPos = routeCum[i - 1] + t * (routeCum[i] - routeCum[i - 1]);
                }
            }
            return { dist: bestD, pos: bestPos };
        };
        // Bán kính tối đa tới tuyến: quá xa thì không phải "dọc tuyến đường".
        const MAX_OFFSET_FROM_ROUTE = 80;

        const candidateSegs = [];
        for (const s of segments) {
            if (!allowedClasses.has(s.class)) continue;
            if (s.type === "tunnel") continue;               // không đặt trong hầm
            if (s.bridge) continue;                          // không đặt trên cầu
            const f = nodeMap.get(s.from), t = nodeMap.get(s.to);
            if (!f || !t) continue;
            const len = Math.hypot(t.x - f.x, t.z - f.z);
            if (len < 150) continue;                        // đoạn quá ngắn
            const midX0 = (f.x + t.x) / 2, midZ0 = (f.z + t.z) / 2;
            // Dữ liệu chia đoạn rất nhỏ nên KHÔNG thể đòi node trùng waypoint
            // (điều kiện cũ chỉ còn 5 ứng viên -> sinh ra 0 biển). Đo khoảng
            // cách từ trung điểm đoạn tới polyline tuyến chính thay thế.
            const proj = projectOnRoute(midX0, midZ0);
            if (proj.dist > MAX_OFFSET_FROM_ROUTE) continue;
            candidateSegs.push({
                seg: s, from: f, to: t, len,
                routeOrder: proj.pos,
                midX: midX0, midZ: midZ0,
            });
        }
        candidateSegs.sort((a, b) => a.routeOrder - b.routeOrder);

        const placed = [];
        let billboardCount = 0;
        const getElev = (x, z) => {
            if (this.world && typeof this.world.getElevation === "function") {
                return this.world.getElevation(x, z);
            }
            return 0;
        };

        for (const c of candidateSegs) {
            if (billboardCount >= MAX_BILLBOARDS) break;
            const { seg, from, to, len, midX, midZ } = c;

            // Hướng đi của đoạn đường (from -> to)
            const dx = to.x - from.x, dz = to.z - from.z;
            const ux = dx / len, uz = dz / len;
            // Vector PHẢI theo hướng đi (VN chạy bên phải): right = (uz, -ux)
            // Hệ trục: +X = Đông, +Z = Bắc. right = 90° clockwise từ forward.
            const rx = uz, rz = -ux;

            const roadHalfWidth = (seg.width || 12) / 2;
            const offset = roadHalfWidth + CLEAR_FROM_ROAD_EDGE + 1.5;
            const billX = midX + rx * offset;
            const billZ = midZ + rz * offset;

            // 1) Không đặt trong khu đông cư (tránh xuyên vào nhà sát đường)
            if (inSettlement(billX, billZ)) continue;

            // 2) Không đặt gần công trình / biển báo giao thông
            if (tooCloseToPoi(billX, billZ)) continue;

            // 3) Giãn cách với biển đã đặt
            let tooClose = false;
            for (let i = 0; i < placed.length; i++) {
                const d = Math.hypot(billX - placed[i].x, billZ - placed[i].z);
                if (d < MIN_DIST) { tooClose = true; break; }
            }
            if (tooClose) continue;

            // 4) Nền đất phải phẳng: chênh cao giữa vị trí biển và mép đường
            const roadY = (typeof from.y === "number" && typeof to.y === "number")
                ? (from.y + to.y) / 2 : getElev(midX, midZ);
            const billY = getElev(billX, billZ);
            if (Math.abs(billY - roadY) > MAX_SLOPE_DIFF) continue;

            // 5) Rotation: pháp tuyến mặt bảng hướng về phía đường.
            //    Biển ở bên PHẢI đường -> vector từ biển đến đường = -right = (-uz, ux)
            //    local +Z của group -> world (sin θ, cos θ) = (-uz, ux)
            //    ⇒ θ = atan2(-uz, ux)
            const billRot = Math.atan2(-uz, ux);

            const billId = `billboard_${billboardCount}`;
            this.stationsData.push({
                id: billId,
                name: `Biển quảng cáo BusDriveVN ${billboardCount + 1}`,
                type: "BILLBOARD",
                x: billX,
                y: billY,
                z: billZ,
                rot: billRot,
                w: 4.0,   // rộng mặt bảng (khớp tỷ lệ ảnh 4:3)
                d: 3.0,   // cao mặt bảng
            });
            placed.push({ x: billX, z: billZ });
            billboardCount++;
        }

        console.log(`[Billboard] Đã sinh ${billboardCount} biển quảng cáo dọc tuyến đường`);
        this._billboardCount = billboardCount;
    }

    // -------------------------------------------------------------- station
    _buildStations() {
        const M = this._mats, G = this._geos;
        // Collider công trình bến nằm trong stationGroup (KHÔNG phải chunk)
        // nên không dọn được qua `_unloadChunk()`. Giữ danh sách ID để
        // `dispose()` remove — nếu không, restart map để lại tường vô hình.
        this._stationColIds = this._stationColIds || [];
        // Nạp texture biển quảng cáo NGAY 1 LẦN (dùng chung cho mọi biển).
        // Async: material được tạo trước, texture gán vào sau khi tải xong.
        getBillboardAdMaterial();
        // nhóm POI để cull theo khoảng cách (bến nhìn xa, điểm dừng gần)
        this._poiGroups = [];
        const track = (g, s, radius) => this._poiGroups.push(
            { g, x: s.x, z: s.z, r: radius });
        // Chốt CSGT: dựng SAU khi đã có _poiGroups (hàm tự track culling)
        this._buildCsgtCheckpoints();
        for (const s of this.stationsData) {
            if (s.type === "FUEL_STATION" || s.type === "REST_AREA") {
                this._addFacility(s, this.stationGroup);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 1100);
                continue;
            }
            if (s.type === "TOLL" || s.type === "TOLL_LANE") {
                this._addTollPlaza(s);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 1200);
                continue;
            }
            if (s.type === "BUS_STOP") {
                this._addBusStop(s);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 750);
                continue;
            }
            // Phase 5: Công trình công cộng mới
            if (s.type === "SCHOOL" || s.type === "HOSPITAL" || s.type === "MARKET" || s.type === "INDUSTRIAL") {
                this._addPublicFacility(s, this.stationGroup);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 1000);
                continue;
            }
            // ĐỊA DANH (mũi Vũng Rô, Đại Lãnh, Suối Tiên...) — BẮT BUỘC có
            // renderer riêng. Không khai báo ở đây thì rơi xuống nhánh fallback
            // bên dưới, nhánh đó dựng SÂN BẾN + mái che + 4 cổng — tức biển báo
            // ven đường sẽ mọc ra một bến xe khách. Đã kiểm: fallback là
            // `new THREE.Group()` ở cuối hàm, không xử lý type nào.
            if (s.type === "LANDMARK") {
                this._addLandmark(s, this.stationGroup);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 1400);
                continue;
            }
            // BIỂN QUẢNG CÁO (BILLBOARD) — biển quảng cáo game BusDriveVN dọc tuyến đường
            if (s.type === "BILLBOARD") {
                this._addBillboard(s, this.stationGroup);
                track(this.stationGroup.children[this.stationGroup.children.length - 1], s, 1500);
                continue;
            }
            const g = new THREE.Group();
            g.name = `station_${s.id}`;
            g.position.set(s.x, s.y, s.z);
            g.rotation.y = s.rot || 0;
            const W = s.w || 180, D = s.d || 130;
            // Diện mạo riêng của từng bến (từ generator -> stations.json).
            // KHÔNG tự đoán theo id ở runtime: generator là nguồn thật.
            const vis = s.visual || {};
            const accentNum = parseInt(String(vis.accent || "#0d4f9c").slice(1), 16);
            const accentMat = new THREE.MeshLambertMaterial({
                color: Number.isFinite(accentNum) ? accentNum : 0x0d4f9c
            });
            this._stationAccentMats = this._stationAccentMats || [];
            this._stationAccentMats.push(accentMat);
            // Đăng ký OBB tĩnh cho công trình BẰNG THẬT (nhà ga, kho, trụ mái,
            // rào/cổng). Trước đây bến chỉ vẽ mesh rồi freeze matrix nhưng
            // không register collider -> player/NPC đi xuyên tường. Quy ước
            // trục của `registerBox`: heading đo từ +Z, "dọc"=(sin,cos),
            // "ngang"=(cos,-sin) — khớp đúng local Z / local X sau khi group
            // xoay `rot`, nên halfLength=lz/2, halfWidth=lx/2, heading=rot.
            const _colSys = window.collisionSystem;
            const _cosR = Math.cos(s.rot || 0), _sinR = Math.sin(s.rot || 0);
            const addStationCollider = (lx, ly, lz, sx, sy, sz) => {
                if (!_colSys || sx <= 0 || sy <= 0 || sz <= 0) return;
                const wx = s.x + lx * _cosR + lz * _sinR;
                const wz = s.z - lx * _sinR + lz * _cosR;
                this._stationColIds.push(_colSys.registerBox(
                    wx, s.y + ly, wz, sx / 2, sz / 2, sy, s.rot || 0,
                    'static', {
                        source: `station_${s.id}`,
                        // mtvForHit()/TrafficManager đọc data.hl/hw/rot để SAT
                        // đúng hộp xoay. Thiếu 3 field này -> fallback c.r biến
                        // tường rào 61x0.3m thành hộp vuông 61x61m, xe kẹt ngay cổng.
                        hl: sz / 2, hw: sx / 2, rot: s.rot || 0
                    }));
            };

            // 1) SÂN BẾN — MỘT MẶT PHẲNG CÓ THÂN (P50)
            // Bản cũ (trước P44) là `PlaneGeometry` phẳng lẻ, lơ lửng trên nền.
            // Bản P44/P46 dựng lưới 16×12 bám `_surfaceAt` bán kính 160m — SAI:
            // ở mép sân, bán kính 160m nuốt cả đường NGOÀI sân ở cao độ khác,
            // các đỉnh lưới nhảy nhót ⇒ sân vỡ thành tấm vá (đã thấy trong ảnh).
            // Sân là MẶT PHẲNG BÊ TÔNG: nó chỉ cần ĐÚNG CAO ĐỘ (P40 đã bảo đảm
            // `st.y` khớp đường trong sân: cả 5 bến lệch ≤ 0.011m) và CÓ THÂN.
            // Không có node hình học nào trên sân nên không thể vỡ mảnh.
            {
                const yl = this._yardLift();
                const top = new MeshAccum();
                const sideA = new MeshAccum();
                // HỆ CỤC BỘ CỦA GROUP = (oz, ox), KHÔNG phải (ox, oz).
                //   w = 190 là chiều DỌC trục ox (vuông góc đường) -> ô lz (z cục bộ)
                //   d = 140 là chiều NGANG trục oz (dọc đường)     -> ô lx (x cục bộ)
                // Bản cũ đặt W lên x, D lên z = xoay sân 90° so với đường nội bộ.
                const ring = [
                    [-D / 2, 0, -W / 2], [D / 2, 0, -W / 2],
                    [D / 2, 0, W / 2], [-D / 2, 0, W / 2]
                ].map(q => [q[0], yl, q[2]]);
                // chiều kim phải để pháp tuyến hướng LÊN (+Y).
                // `quad(a,b,c,d)` sinh (a,b,c)+(b,d,c); với ring theo chiều
                // kim đồng hồ từ trên xuống thì cross((b-a),(c-b)) = (0,-W*D,0)
                // ⇒ pháp tuyến hướng XUỐNG ⇒ `MeshLambertMaterial` cho sân
                // ĐEN. Đo được: `concrete` là 0x8a8a86 (xám sáng) mà sân vẫn
                // đen. Đảo chiều ở đây.
                top.quad(ring[1], ring[0], ring[3], ring[2]);
                const sa_ = Math.sin(s.rot || 0), ca_ = Math.cos(s.rot || 0);
                // local -> world PHẢI theo ma trận của `g.rotation.y`:
                //   x' = lx·cos(r) + lz·sin(r) ;  z' = −lx·sin(r) + lz·cos(r)
                // Bản cũ dùng w2() của generator (phản xạ, det = −1) ⇒ mẫu
                // terrain lệch hàng chục mét ⇒ váy sân bám nhầm chỗ.
                const bots = ring.map(q => {
                    const wx = s.x + q[0] * ca_ + q[2] * sa_;
                    const wz = s.z - q[0] * sa_ + q[2] * ca_;
                    return Math.min(q[1] - ROAD_THICK,
                        this.world.getElevation(wx, wz) - 0.05);
                });
                let deep = 0;
                for (let k = 0; k < 4; k++) {
                    const d2 = ring[k][1] - bots[k];
                    if (d2 > deep) deep = d2;
                }
                sideA.skirt(ring, bots, deep > 1.2);
                const yard = top.build(M.concrete, `yard_${s.id}`);
                yard.renderOrder = 1;      // render SAU terrain (terrain=0) -> khong bi cao chong
                g.add(yard);
                if (!sideA.empty) {
                    const body = sideA.build(M.shoulder, `yardBody_${s.id}`);
                    body.renderOrder = 1;
                    g.add(body);
                }
            }

            // 2) vạch ranh sân
            const edge = new THREE.Mesh(this._geos.unitBox, M.paintWhite);
            // dọc đường = trục x cục bộ (chiều D), hướng vào bến = trục z (chiều W)
            edge.scale.set(D, 0.05, 0.35);
            edge.position.set(0, this.world.yardLift + 0.03, W / 2 - 2);
            g.add(edge);

            // 3) nhà ga (ticket building) — LẤY TỪ `structures` CỦA GENERATOR.
            //    stations.json ghi rõ "JS vẽ sân + nha ga + cong trinh tu data
            //    nay. Truoc day JS tu tinh lai toa do World => lech khung" — nhưng
            //    bản cũ vẫn hard-code toạ độ CỤC BỘ theo hệ (ox, oz) trong khi
            //    group bến dùng hệ (oz, ox) ⇒ toàn bộ nhà ga/utility lệch 90°.
            //    gen.w nằm trên trục ox (vào bến) -> bề DÀI cục bộ = trục z
            //    gen.d nằm trên trục oz (dọc đường) -> bề NGANG cục bộ = trục x
            const term = (s.structures || []).find(k => k.type === "TERMINAL");
            const tbOut = term ? term.d : D * 0.22;   // bề ngang cục bộ (dọc đường)
            const tbLen = term ? term.w : W * 0.34;   // bề dài cục bộ (vuông góc đường)
            const tbX = term ? term.oz : -D * 0.12;   // = oz
            const tbZ = term ? term.ox : -W * 0.28;   // = ox
            const tbH = Number(vis.terminalH) || 13;
            const tb = new THREE.Mesh(this._geos.unitBox, M.wall);
            tb.scale.set(tbOut, tbH, tbLen);
            tb.position.set(tbX, tbH / 2 + this.world.yardLift, tbZ);
            g.add(tb);
            addStationCollider(tbX, tbH / 2 + this.world.yardLift, tbZ,
                tbOut, tbH, tbLen);
            const glassBand = new THREE.Mesh(this._geos.unitBox, accentMat);
            glassBand.scale.set(tbOut * 1.01, 3.4, tbLen * 1.01);
            glassBand.position.set(tbX, tbH * 0.66 + this.world.yardLift, tbZ);
            g.add(glassBand);
            const roof = new THREE.Mesh(this._geos.unitBox, accentMat);
            roof.scale.set(tbOut * 1.12, 0.7, tbLen * 1.15);
            roof.position.set(tbX, tbH + this.world.yardLift + 0.3, tbZ);
            g.add(roof);
            // Dáng mái theo style: bến miền núi mái nhọn, bến biển mái vát
            // 2 lớp, bến đô thị giữ mái phẳng (đỡ drawcall hơn).
            if (vis.roof === "pitched") {
                const pr = new THREE.Mesh(this._geos.roofPyramid, accentMat);
                pr.scale.set(tbOut * 0.78, 3.4, tbLen * 0.78);
                pr.position.set(tbX, tbH + this.world.yardLift + 2.3, tbZ);
                g.add(pr);
            } else if (vis.roof === "hip") {
                const cap = new THREE.Mesh(this._geos.unitBox, accentMat);
                cap.scale.set(tbOut * 0.86, 0.45, tbLen * 0.88);
                cap.position.set(tbX, tbH + this.world.yardLift + 1.1, tbZ);
                g.add(cap);
            }
            // mái đón khách — nhô về phía CỔNG (+z cục bộ = +ox = hướng đường chính)
            const awn = new THREE.Mesh(this._geos.unitBox, M.metal);
            awn.scale.set(tbOut * 0.9, 0.3, 6);
            awn.position.set(tbX, 5.2, tbZ + tbLen / 2 + 3);
            g.add(awn);

            // 4) tiện ích (kho/nhà vệ sinh/quầy) — cũng từ `structures`
            const utils = [];
            const STRUCT_H = { WAREHOUSE: 6.0, DEPOT: 7.0, WAITING_HALL: 6.0,
                               CANTEEN: 5.0, TICKET_OFFICE: 4.0, RESTROOM: 3.5,
                               GUARDHOUSE: 3.5 };
            for (const k of (s.structures || [])) {
                if (k.type === "TERMINAL") continue;
                utils.push({ x: k.oz, z: k.ox, w: k.d, d: k.w,
                             h: STRUCT_H[k.type] || 4.5 });
            }
            for (const u of utils) {
                const b = new THREE.Mesh(this._geos.unitBox, M.wall);
                b.scale.set(u.w, u.h, u.d);
                b.position.set(u.x, u.h / 2 + this.world.yardLift, u.z);
                g.add(b);
                addStationCollider(u.x, u.h / 2 + this.world.yardLift, u.z,
                    u.w, u.h, u.d);
                // Dải màu nhận diện + dáng mái theo style của BẾN (generator
                // ghi `visual.utilityRoof`): bến núi mái nhọn, bến biển mái
                // vát, bến đô thị mái phẳng. Không đổi footprint/collider.
                const band = new THREE.Mesh(this._geos.unitBox, accentMat);
                band.scale.set(u.w * 1.01, 0.35, u.d * 1.01);
                band.position.set(u.x, u.h * 0.72 + this.world.yardLift, u.z);
                g.add(band);
                if (vis.utilityRoof === "flat") {
                    const flatRoof = new THREE.Mesh(this._geos.unitBox, accentMat);
                    flatRoof.scale.set(u.w * 1.05, 0.35, u.d * 1.05);
                    flatRoof.position.set(u.x, u.h + this.world.yardLift + 0.2, u.z);
                    g.add(flatRoof);
                } else if (vis.utilityRoof === "hip") {
                    const capRoof = new THREE.Mesh(this._geos.unitBox, accentMat);
                    capRoof.scale.set(u.w * 0.95, 0.45, u.d * 0.95);
                    capRoof.position.set(u.x, u.h + this.world.yardLift + 0.5, u.z);
                    g.add(capRoof);
                } else {
                    const r = new THREE.Mesh(this._geos.roofPyramid, accentMat);
                    r.scale.set(u.w * 0.9, 2.0, u.d * 0.9);
                    r.position.set(u.x, u.h + 1.0 + this.world.yardLift, u.z);
                    r.rotation.y = Math.PI / 4;
                    g.add(r);
                }
            }

            // 5) mái che + nan đỗ (theo baySlots thật từ generator)
            const slots = Array.isArray(s.baySlots) ? s.baySlots : [];
            const usedX = new Set();
            for (let i = 0; i < slots.length; i++) {
                const slot = slots[i];
                const lx = slot.x - s.x, lz = slot.z - s.z;
                // world -> cục bộ phải dùng Rᵀ(rot) = ĐẢO ma trận của
                // `g.rotation.y`, tức cos(+rot)/sin(+rot). Bản cũ lấy cos(−rot)
                // = áp DUNG ma trận chuyển tiếp ⇒ xoay HAI LẦN (đo: lệch
                // 110.8 / 115.7 / 130.2 / 130.2 m ⇒ "cột, mái lung tung").
                const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
                const lxx = lx * c - lz * sn, lzz = lx * sn + lz * c;
                // nan nằm trên mặt sân tại độ cao thật của slot (sân có thể nghiêng)
                const baseY = (typeof slot.y === "number" && typeof s.y === "number")
                    ? (slot.y - s.y) : this.world.yardLift;

                const canopy = new THREE.Mesh(this._geos.unitBox, accentMat);
                // mái che/nan bám TRỤC CỦA GROUP (lxx = dọc đường,
                // lzz = trục đỗ xe) — không cần xoay thêm. Bản cũ đặt
                // `rotation.y = −rot` ⇒ tổng quay = 0 (cố định theo WORLD)
                // ⇒ mái che quay lệch so với hàng bãi.
                const canopyH = Number(vis.canopyH) || 6.0;
                const canopyW = Number(vis.canopyW) || 5.0;
                canopy.scale.set(canopyW, 0.35, 13);
                canopy.position.set(lxx, baseY + canopyH, lzz);
                g.add(canopy);

                for (const dz of [-5.5, 5.5]) {
                    const pillar = new THREE.Mesh(G.pole, accentMat);
                    pillar.scale.set(1.1, canopyH, 1.1);
                    pillar.position.set(lxx, baseY + canopyH * 0.5, lzz + dz);
                    g.add(pillar);
                    addStationCollider(lxx, baseY + canopyH * 0.5, lzz + dz,
                        1.1, canopyH, 1.1);
                }

                // vạch đỗ xe (trắng) — dùng chính data slot để xe đậu đúng chỗ
                const mark = new THREE.Mesh(this._geos.unitBox, M.paintWhite);
                mark.scale.set(0.3, 0.06, 12);
                mark.position.set(lxx - 3.2, baseY + 0.06, lzz);
                g.add(mark);

                const key = Math.round(lxx / 18);
                if (!usedX.has(key)) {
                    usedX.add(key);
                    const pillar2 = new THREE.Mesh(G.pole, accentMat);
                    pillar2.scale.set(1.1, canopyH, 1.1);
                    pillar2.position.set(lxx + 3.2, baseY + canopyH * 0.5, lzz);
                    g.add(pillar2);
                    addStationCollider(lxx + 3.2, baseY + canopyH * 0.5, lzz,
                        1.1, canopyH, 1.1);
                }
            }

            // 6) BIỂN TÊN BẾN (rule 16/24: signage) — đặt ở phía CỔNG vào
            // bến (phía đường chính) để khách nhìn thấy khi vào.
            this._addStationSign(g, s, W, D);

            // 7) ĐÈN SÂN + CÂY CẢNH (rule 16/24: lighting + landscaping)
            // Bến xe VN ban đêm sáng trắng, có hàng cây bóng mát dọc lối vào.
            this._addStationLights(g, s, W, D);

            // 8) HÀNG RÀO + CỔNG (ranh giới khuôn viên riêng, không phải bãi đất trống)
            this._addStationFence(g, s, W, D, addStationCollider);

            // 9) ĐẶC SẢN RIÊNG CỦA TỪNG BẾN — generator gửi `visual.feature`,
            // JS dựng mesh có tên để integration test soi scene graph thật.
            // KHÔNG register collider ở đây: giữ nguyên footprint/đường/collider.
            this._addStationFeature(g, s, vis, W, D, accentMat);

            this.stationGroup.add(g);
            track(g, s, 2600);
        }
    }

    // BIỂN TÊN BẾN — texture chữ thật (CanvasTexture), 1 cái / bến = 5 cái
    // cho cả map nên không tốn gì.
    _addStationSign(g, s, W, D) {
        const M = this._mats;
        const name = String(s.name || "BEN XE").toUpperCase();
        const accent = String((s.visual || {}).accent || "#0d4f9c");
        const cv = document.createElement("canvas");
        cv.width = 512; cv.height = 128;
        const c = cv.getContext("2d");
        c.fillStyle = accent; c.fillRect(0, 0, 512, 128);
        c.fillStyle = "#ffffff"; c.fillRect(0, 0, 512, 8);
        c.fillStyle = "#f7c948"; c.fillRect(0, 120, 512, 8);
        c.fillStyle = "#ffffff";
        c.font = "bold 52px Arial, sans-serif";
        c.textAlign = "center"; c.textBaseline = "middle";
        // tự thu nhỏ chữ cho tên dài (bến xe dài tên ở VN rất phổ biến)
        let size = 52;
        while (size > 18 && c.measureText(name).width > 470) {
            size -= 2; c.font = "bold " + size + "px Arial, sans-serif";
        }
        c.fillText(name, 256, 66);
        const tex = new THREE.CanvasTexture(cv);
        tex.anisotropy = 2;
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        this._signMats = this._signMats || [];
        this._signMats.push(mat);

        // trục x cục bộ = DỌC ĐƯỜNG (chiều D), trục z cục bộ = HƯỚNG ĐƯỜNG (W)
        const sw = Math.min(46, D * 0.42);
        const board = new THREE.Mesh(this._geos.unitBox, mat);
        board.scale.set(sw, sw * 0.25, 0.5);
        // CỔNG bến nằm ở phía +Z cục bộ (= +ox = hướng đường chính), đặt biển
        // ở nửa sân hướng ra đường để khách nhìn thấy khi tới.
        board.position.set(0, 9.5, W * 0.42);
        g.add(board);
        for (const sx of [-sw * 0.45, sw * 0.45]) {
            const post = new THREE.Mesh(this._geos.pole, M.metal);
            post.scale.set(1.0, 9.5, 1.0);
            post.position.set(sx, 4.75, W * 0.42);
            g.add(post);
        }
        // Kiểu biển cũng là một phần của "mặt riêng": arch/tower/wave/board.
        // Chỉ thêm mesh tên riêng, không đổi footprint hay collider.
        const signStyle = String((s.visual || {}).sign || "board");
        if (signStyle === "arch") {
            const arch = new THREE.Mesh(this._geos.unitBox, mat);
            arch.name = `signArch_${s.id}`;
            arch.scale.set(sw * 1.1, 1.0, 0.8);
            arch.position.set(0, 11.6, W * 0.42);
            g.add(arch);
        } else if (signStyle === "tower") {
            for (const sx of [-sw * 0.52, sw * 0.52]) {
                const tall = new THREE.Mesh(this._geos.pole, M.metal);
                tall.name = `signTowerPost_${s.id}`;
                tall.scale.set(1.1, 14.5, 1.1);
                tall.position.set(sx, 7.25, W * 0.42);
                g.add(tall);
            }
        } else if (signStyle === "wave") {
            for (const sx of [-sw * 0.38, sw * 0.38]) {
                const fin = new THREE.Mesh(this._geos.roofPyramid, mat);
                fin.name = `signWaveFin_${s.id}`;
                fin.scale.set(6, 2.6, 2);
                fin.position.set(sx, 12.0, W * 0.42);
                fin.rotation.z = sx < 0 ? 0.22 : -0.22;
                g.add(fin);
            }
        } else {
            const cap = new THREE.Mesh(this._geos.unitBox, mat);
            cap.name = `signBoardCap_${s.id}`;
            cap.scale.set(sw * 1.04, 0.8, 0.7);
            cap.position.set(0, 11.2, W * 0.42);
            g.add(cap);
        }
    }

    // ĐẶC SẢN RIÊNG 19 BẾN — đọc hoàn toàn từ generator. Mỗi part có tên
    // riêng để phase-9 integration chứng minh renderer đã dùng, không phải
    // chỉ data có field đẹp. Không đăng ký collider: không đổi vật lý/đường.
    _addStationFeature(g, s, vis, W, D, accentMat) {
        const feat = vis.feature;
        if (!feat || !Array.isArray(feat.parts) || !feat.parts.length) return;
        const M = this._mats, G = this._geos;
        const byMat = {
            accent: accentMat,
            metal: M.metal,
            concrete: M.concrete,
            white: M.paintWhite,
            wall: M.wall,
        };
        const byGeo = {
            box: G.unitBox,
            pole: G.pole,
            pyramid: G.roofPyramid,
            globe: G.canopy,
        };
        const fg = new THREE.Group();
        fg.name = `feature_${feat.id}`;
        fg.userData = {
            styleId: vis.styleId || s.id,
            style: vis.style || "",
            featureId: feat.id,
            partIds: feat.parts.map(p => p.id),
        };
        for (const part of feat.parts) {
            const geo = byGeo[part.t];
            const mat = byMat[part.m] || accentMat;
            if (!geo || !Array.isArray(part.p) || !Array.isArray(part.s)) continue;
            const mesh = new THREE.Mesh(geo, mat);
            mesh.name = `featurePart_${part.id}`;
            // p=[u,y,v]: u nhân D (dọc đường), v nhân W (hướng vào sân).
            mesh.position.set((part.p[0] || 0) * D, part.p[1] || 0,
                              (part.p[2] || 0) * W);
            mesh.scale.set(part.s[0], part.s[1], part.s[2]);
            mesh.rotation.y = part.r || 0;
            fg.add(mesh);
        }
        g.add(fg);
    }

    // ĐÈN SÂN BẾN + CÂY CẢNH — instanced để không nhân draw call
    _addStationLights(g, s, W, D) {
        const M = this._mats, G = this._geos;
        const y = this.world.yardLift;
        const polePos = [], lampPos = [], lampRot = [];
        const treePos = [], treeRot = [];
        // đèn dọc 2 lề dài của sân — P58: x cục bộ = dọc đường (D), z = hướng đường (W)
        for (let i = -2; i <= 2; i++) {
            const t = i / 2.5;
            for (const sx of [-1, 1]) {
                const px = t * D * 0.42, pz = sx * (W * 0.5 - 4);
                polePos.push([px, y, pz]);
                lampPos.push([px, y + 8.6, pz]);
                lampRot.push(sx > 0 ? Math.PI : 0);
            }
        }
        // cây bóng mát dọc rìa sân (không chắn nan đỗ ở giữa)
        // treePos = [px, y, pz, rot] — rot từ treeRot để canopy xoay đúng
        for (let i = -3; i <= 3; i++) {
            const px = i * (D * 0.13);
            if (Math.abs(px) < D * 0.16) continue;
            const rot = (i % 2) * 0.7;
            treePos.push([px, y, -W * 0.5 + 6, rot]);
        }
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
        const e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
        const add = (list, geo, mat, sx, sy, sz, useRot) => {
            if (!list.length) return;
            const mesh = new THREE.InstancedMesh(geo, mat, list.length);
            for (let i = 0; i < list.length; i++) {
                const p = list[i];
                const rot = useRot ? (p[3] || 0) : 0;
                e.set(0, rot, 0); q.setFromEuler(e);
                v3.set(p[0], p[1], p[2]);
                s3.set(sx, sy, sz);
                m4.compose(v3, q, s3);
                mesh.setMatrixAt(i, m4);
            }
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            g.add(mesh);
        };
        add(polePos, G.pole, M.pole, 0.8, 9.0, 0.8, false);
        add(lampPos, G.unitBox, M.lamp, 1.0, 0.26, 0.5, false);
        add(treePos.map(p => [p[0], p[1] + 2.0, p[2], p[3]]), G.trunk, M.trunk, 1.1, 4.0, 1.1, false);
        add(treePos.map(p => [p[0], p[1] + 5.4, p[2], p[3]]), G.canopy, M.leaves, 2.6, 2.2, 2.6, true);
    }

    // HÀNG RÀO + CỔNG BẾN — ranh giới khuôn viên riêng.
    // x cục bộ = dọc đường (D), z = hướng vào bến (W), cổng ở +z.
    _addStationFence(g, s, W, D, addCol) {
        const M = this._mats;
        const y = this.world.yardLift;
        const GATE_HALF = 9.0;   // nửa rộng cổng (xe khách ra vào)
        const FH = 1.8;          // cao hàng rào
        const wall = (sx, sy, sz, px, py, pz, mat) => {
            const m = new THREE.Mesh(this._geos.unitBox, mat || M.metal);
            m.scale.set(sx, sy, sz);
            m.position.set(px, py, pz);
            g.add(m);
            // Chỉ register collider nếu ĐÁY vật cản nằm dưới ngưỡng 3m.
            // So tâm (py) từng làm trụ cao 5.2m bị bỏ sót; so đáy thì dầm
            // cổng (đáy y+4.6) vẫn không cản, còn trụ vẫn có va chạm thật.
            if (addCol && py - sy / 2 < y + 3.0) addCol(px, py, pz, sx, sy, sz);
        };
        // 3 mặt kín: sau (-z), trái (-x), phải (+x)
        wall(D, FH, 0.3, 0, y + FH / 2, -W / 2);
        wall(0.3, FH, W, -D / 2, y + FH / 2, 0);
        wall(0.3, FH, W, D / 2, y + FH / 2, 0);
        // mặt cổng (+z): chừa khoảng trống ở giữa cho xe ra vào
        const sideW = D / 2 - GATE_HALF;
        if (sideW > 1.0) {
            wall(sideW, FH, 0.3, -(GATE_HALF + sideW / 2), y + FH / 2, W / 2);
            wall(sideW, FH, 0.3, GATE_HALF + sideW / 2, y + FH / 2, W / 2);
        }
        // 2 trụ cổng + dầm ngang mang biển.
        // Xe khách cao 3.80m, mặt đường vào bến cao hơn sân 0.10m -> đáy dầm
        // cũ y+4.0 chỉ cách nóc xe ~0.10m: nhìn như cổng thấp, xe nhún là cắn.
        // Nâng trụ lên 5.2m và dầm tâm y+5.0 (đáy y+4.6) -> khe hở ~0.7m.
        for (const px of [-GATE_HALF - 0.6, GATE_HALF + 0.6]) {
            wall(1.2, 5.2, 1.2, px, y + 2.6, W / 2, M.wall);
        }
        wall(GATE_HALF * 2 + 2.4, 0.8, 1.0, 0, y + 5.0, W / 2, M.wall);
    }

    // CULL POI: bến/trạm/điểm dừng ở xa -> ẩn group (không mất nội dung,
    // chỉ không vẽ). 78 phép so sánh, ~0.05ms/khung.
    _cullPOIs(x, z) {
        if (!this._poiGroups) return;
        for (let i = 0; i < this._poiGroups.length; i++) {
            const p = this._poiGroups[i];
            const dx = p.x - x, dz = p.z - z;
            const vis = (dx * dx + dz * dz) < (p.r * p.r);
            if (p.g.visible !== vis) p.g.visible = vis;
        }
    }

    // ------------------------------------------------------------- streaming
    updateChunks(playerX, playerZ, dt = 1 / 60, camDir = null, camera = null) {
        if (!this.world) return;
        // vị trí player để getParkingSlots() chọn đúng bến đang tới (rule 40/42)
        if (!this._playerPos) this._playerPos = { x: playerX, z: playerZ };
        else { this._playerPos.x = playerX; this._playerPos.z = playerZ; }
        this._cullPOIs(playerX, playerZ);
        
        // Update frustum for culling
        if (camera) {
            this._projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
            this._frustum.setFromProjectionMatrix(this._projScreenMatrix);
        }
        
        let dirX = 0, dirZ = -1;
        if (camDir && (camDir.x || camDir.z)) {
            dirX = camDir.x; dirZ = camDir.z;
            const l = hypot2(dirX, dirZ) || 1;
            dirX /= l; dirZ /= l;
        } else {
            dirX = this._lastDir.x; dirZ = this._lastDir.z;
        }
        this._lastDir.x = dirX; this._lastDir.z = dirZ;

        this._adaptQuality(dt);

        // DỰNG HÌNH THEO NGÂN SÁCH — chay MOI FRAME (truoc day chi chay khi
        // _timer vuot STREAM_INTERVAL = 0.25s, nen 1 chunk 1.25s van block
        // het frame do "luon build >= 1 chunk"). Xem _drainChunkBuilds.
        this._drainChunkBuilds(playerX, playerZ, BUILD_BUDGET_MS);

        this._timer += dt;
        if (this._timer < STREAM_INTERVAL) return;
        this._timer = 0;

        // FIX LOD CHET: nho vi tri player de _tryBuildChunk dung tam thuc cu
        // nguoi choi. Truoc day _loadChunk truyen TAM CHUNK, nen
        // `hypot(chunkCenter - chunkCenter) = 0` luon nho hon renderRadius =>
        // MOI chunk vua tai deu duoc build. Do duoc: 181 chunk co geometry
        // thay vi 81, draw call 1370, 29 FPS tren may yEU. Day la ly do
        // "LOD" ton tai trong ma nhung khong hoat dong.
        if (!this._streamPos) this._streamPos = { x: playerX, z: playerZ };
        this._streamPos.x = playerX;
        this._streamPos.z = playerZ;

        const pcx = Math.floor(playerX / CHUNK_SIZE);
        const pcz = Math.floor(playerZ / CHUNK_SIZE);
        const needed = new Set();
        const candidates = [];

        for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
            for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
                const cx = pcx + dx, cz = pcz + dz;
                const key = cx + "," + cz;
                if (this.loadedChunks.has(key) || this.inProgress.has(key)) continue;
                const ccx = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
                const ccz = cz * CHUNK_SIZE + CHUNK_SIZE / 2;
                const vx = ccx - playerX, vz = ccz - playerZ;
                const d = hypot2(vx, vz);
                // distance CHỦ ĐẠO, dot chỉ tie-break nhỏ (ưu tiên phía trước)
                const dot = Math.max(0, (vx * dirX + vz * dirZ) / (d || 1));
                const priority = d - dot * (CHUNK_SIZE * 0.25);
                candidates.push({ key, cx, cz, priority });
                needed.add(key);
            }
        }
        candidates.sort((a, b) => a.priority - b.priority);
        this.loadQueue = candidates;

        // unload với buffer zone (tránh load/unload liên tục)
        for (const [key, chunk] of this.loadedChunks) {
            if (needed.has(key)) continue;
            const [cx, cz] = key.split(",").map(Number);
            const ccx = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
            const ccz = cz * CHUNK_SIZE + CHUNK_SIZE / 2;
            if (hypot2(ccx - playerX, ccz - playerZ) > UNLOAD_RADIUS * CHUNK_SIZE) {
                this._unloadChunk(key, chunk);
            }
        }

        let count = 0;
        while (this.loadQueue.length > 0 && count < MAX_LOAD_PER_TICK) {
            const c = this.loadQueue.shift();
            this._loadChunk(c.cx, c.cz);
            count++;
        }

        // LOD: dua cac chunk da tai data ma moi vao tam nhin vao HANG DUNG.
        // Khong dung trong day nua: viec dung duoc chia giai doan va co ngan
        // sach 8ms/frame o _drainChunkBuilds (goi MOI FRAME o tren). Day chi
        // quet de dua vao hang (O(n) nhe, khong tao geometry nao).
        // (Vong cu co `if (built >= 1 && ...) break;` nghia la LUON build >= 1
        //  chunk moi 0.25s du no mat 1.25s -> chinh la cai khung hinh bi cat.)
        for (const [, entry] of this.loadedChunks) {
            if (entry.built || entry.building) continue;
            const ccx = entry.cx * CHUNK_SIZE + CHUNK_SIZE / 2;
            const ccz = entry.cz * CHUNK_SIZE + CHUNK_SIZE / 2;
            if (Math.hypot(ccx - playerX, ccz - playerZ) > this.renderRadius * CHUNK_SIZE) continue;
            this._queueChunkBuild(entry, playerX, playerZ);
        }

        // Frustum culling for rendered chunks - hide chunks outside view
        // Chạy mỗi 2 frame (frustum ít thay đổi giữa các frame) để giảm tải CPU
        // trên máy yếu. 1 frame trễ ~16ms, không đáng kể về hình ảnh.
        this._frustumCullTick = ((this._frustumCullTick || 0) + 1) & 1;
        if (this._frustum && this._frustumCullTick === 0) {
            for (const [key, entry] of this.loadedChunks) {
                if (!entry.built || !entry.group.boundingBox) continue;
                const visible = this._frustum.intersectsBox(entry.group.boundingBox);
                if (entry.group.visible !== visible) {
                    entry.group.visible = visible;
                }
            }
        }
    }

    _unloadChunk(key, chunk) {
        if (!chunk) return;
        // Đèn runtime đi theo chunk; xóa cache để chunk load lại không trả đèn ma.
        if (this._lampByChunk) this._lampByChunk.delete(key);
        this._lampLast = null;
        // Bug 8: gỡ collider tĩnh (nhà/cây/cột) của chunk unload — nếu không,
        // collider còn kẹt trong collisionSystem: xạ hàng vô hình chặn xe khi
        // lái quay lại vùng đã tải (collider "ma") + phình Map mỗi lần lặp.
        const colIds = chunk._colIds;
        if (colIds && colIds.length && window.collisionSystem) {
            for (let i = 0; i < colIds.length; i++) {
                window.collisionSystem.remove(colIds[i]);
            }
            chunk._colIds = null;
        }
        // Dọn entry đèn cửa sổ thuộc chunk này để tránh rác tích lũy.
        if (this._windowLightEntries && this._windowLightEntries.length && chunk.group) {
            const dead = new Set();
            chunk.group.traverse(o => { if (o && o.name === 'windowLights') dead.add(o); });
            if (dead.size) {
                this._windowLightEntries = this._windowLightEntries.filter(e => !dead.has(e.mesh));
            }
        }
        if (chunk.group) {
            this.chunkRoot.remove(chunk.group);
            const releaseGpu = () => {
                chunk.group.traverse(o => {
                    if (o.geometry && !this._sharedGeos.has(o.geometry)) o.geometry.dispose();
                    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
                    for (const m of mats) if (!this._sharedMats.has(m)) m.dispose();
                    if (o.isInstancedMesh && o.dispose) o.dispose();
                });
            };
            if (chunk._compilePromise && !chunk._compileSettled) {
                // compileAsync() của three.js còn giữ material trong Set và poll
                // currentProgram mỗi 10ms. Dispose lúc này => TypeError 'isReady'.
                // Gỡ group khỏi scene ngay, hoãn GPU dispose tới khi compile xong.
                let released = false;
                const finish = () => { if (!released) { released = true; releaseGpu(); } };
                Promise.resolve(chunk._compilePromise).then(finish, finish);
            } else releaseGpu();
        }
        this.loadedChunks.delete(key);
    }

    // -----------------------------------------------------------------
    // SECTOR DATA: doc 1 file sector (SECTOR_CHUNKS^2 chunk), cache LRU nho
    // -----------------------------------------------------------------
    async _fetchSector(sx, sz) {
        // QUAN TRONG: generator ghi ten file sector theo dau "_" ("-3_2.json")
        // va sectorIndex cung dung dau "_". Dung dau "," se skip TOAN BO sector.
        const key = sx + "_" + sz;
        if (this._sectorCache.has(key)) {
            const hit = this._sectorCache.get(key);
            this._sectorCache.delete(key);
            this._sectorCache.set(key, hit);   // LRU: move to end
            return hit;
        }
        if (this._sectorIndex && !this._sectorIndex.has(key)) return null;
        if (this._sectorPending.has(key)) return this._sectorPending.get(key);
        const p = (async () => {
            try {
                const res = await fetch(`${DATA_PATH}sectors/${key}.json`);
                if (!res.ok) return null;
                const json = await res.json();
                this._sectorCache.set(key, json);
                while (this._sectorCache.size > 12) {
                    const S = this.sectorSize || 1;
                    const active = new Set();
                    for (const ck of this.inProgress) {
                        const [cx, cz] = ck.split(",").map(Number);
                        active.add(Math.floor(cx / S) + "_" + Math.floor(cz / S));
                    }
                    const victim = [...this._sectorCache.keys()].find(
                        k => !this._sectorPending.has(k) && !active.has(k));
                    if (!victim) break;
                    this._sectorCache.delete(victim);
                }
                return json;
            } catch (e) {
                console.error(`[map] sector ${key} loi:`, e);
                return null;
            } finally {
                this._sectorPending.delete(key);
            }
        })();
        this._sectorPending.set(key, p);
        return p;
    }

    async _loadChunk(cx, cz) {
        const key = cx + "," + cz;             // key noi bo (loadedChunks)
        const dataKey = cx + "_" + cz;         // key DU LIEU (generator ghi "_")
        if (this.loadedChunks.has(key) || this.inProgress.has(key)) return;
        this.inProgress.add(key);

        let data = null;
        try {
            if (this.sectorSize) {
                // duong sector: 1 file chua nhieu chunk
                const S = this.sectorSize;
                const sx = Math.floor(cx / S), sz = Math.floor(cz / S);
                const sec = await this._fetchSector(sx, sz);
                if (sec) data = sec[dataKey] || null;
            } else {
                // duong chunk (tuong thich du lieu cu)
                const hasContent = !this._chunkIndex || this._chunkIndex.has(dataKey);
                if (hasContent) {
                    const res = await fetch(`${DATA_PATH}chunks/${cx}_${cz}.json`);
                    if (res.ok) data = await res.json();
                }
            }
        } catch (error) {
            console.error(`[map] chunk ${key} fetch loi:`, error);
        } finally {
            // rule 44: luôn giải phóng in-flight để queue không bị kẹt vĩnh viễn
            this.inProgress.delete(key);
        }

        const entry = { cx, cz, data, group: new THREE.Group(), built: false };
        entry.group.name = `chunk_${key}`;
        this.loadedChunks.set(key, entry);
        // px,pz la TOA DO THE GIOI (m) — truoc day truyen luon chi so chunk
        // lam Math.hypot(..., cx, cz) lech don vi, LOD sai.
        // FIX DONG BANG: truoc day goi _tryBuildChunk NGAY sau fetch -> chunk
        // 901-1258ms chay sync trong microtask, 2 chunk/tick = 1-2.5s khong
        // the xu ly gi khac (khong the nhan phim, khong the render). Gio chi
        // dua vao hang, _drainChunkBuilds() se dung theo ngan sach 8ms/frame.
        const sp = this._streamPos;
        if (sp) {
            this._queueChunkBuild(entry, sp.x, sp.z);
        } else {
            this._queueChunkBuild(entry,
                entry.cx * CHUNK_SIZE + CHUNK_SIZE / 2,
                entry.cz * CHUNK_SIZE + CHUNK_SIZE / 2);
        }
    }

    // ---- DỰNG HÌNH CHUNK THEO GIAI ĐOẠN (fix "đóng băng vài giây khi đang lái") ----
    // SỐ ĐO GỐC: 1 chunk đầy đủ tốn 901-1258ms và trước đây chạy SYNCHRONOUS
    // ngay trong microtask sau fetch (tối đa 2 chunk/tick) -> main thread bị
    // chặn 1-2.5s mỗi lần lái vào vùng bản đồ mới. Đây là nguyên nhân gốc của
    // "toàn bộ gameplay đóng băng vài giây".
    // Chia chunk làm 4 giai đoạn: terrain -> đường -> nhà+cảnh quan -> gắn
    // vào scene + bounding box. _drainChunkBuilds() chạy MỖI FRAME và chỉ tốn
    // <= BUILD_BUDGET_MS (8ms): xe vẫn lái mượt, chunk hiện dần ~1-3s.
    // An toàn vì Y xe lấy từ DATA (getTerrainHeight/road boxes), KHÔNG lấy từ
    // mesh -> xe không bao giờ rơi xuống mặt đất chưa dựng (chunk mới luôn
    // nằm >= ~256m phía trước theo LOAD_RADIUS).
    _queueChunkBuild(entry, px, pz) {
        if (!entry || entry.built || entry.building) return;
        entry.building = true;
        this._buildSortDirty = true;
        this._buildQueue.push({
            entry,
            stage: 0,
            px: (typeof px === 'number') ? px : 0,
            pz: (typeof pz === 'number') ? pz : 0,
        });
    }

    // Attach chunk sau khi prepareChunkForRender (compileAsync) resolve.
    // Nếu đợi tới first-draw, getUniforms()->onFirstUse()->getProgramInfoLog()
    // chặn main thread 1.3-3s trên N5000 (đo bằng CPU trace).
    _finalizeChunkAttach(entry) {
        if (!entry || entry.built || entry.attached || this._disposed) return;
        if (!this.loadedChunks.has(entry.cx + "," + entry.cz)) return;  // đã unload lúc đang compile
        const g = entry.group;
        if (!g.parent) this.chunkRoot.add(g);
        this.freezeStaticMeshes(g);
        g.boundingBox = new THREE.Box3().setFromObject(g);
        entry.built = true;
        entry.building = false;
        entry.attached = true;
        entry.pendingAttach = false;
    }

    _drainChunkBuilds(px, pz, budgetMs) {
        if (!this._buildQueue || !this._buildQueue.length) return;
        const nowMs = performance.now();
        const deadline = nowMs + budgetMs;
        let attachedThisCall = 0;   // tối đa 1 chunk attach/frame (spread GPU upload)
        // Ưu tiên chunk GAN player nhất -> vùng sắp chạy qua luôn được dựng trước.
        // Tính bình phương khoảng cách 1 lần/task thay vì trong mỗi lần so sánh sort.
        // Chỉ làm lại khi cần (xem cờ trong constructor) chứ không mỗi frame.
        const queue = this._buildQueue;
        const mdx = px - this._buildSortX, mdz = pz - this._buildSortZ;
        if (this._buildSortDirty || mdx * mdx + mdz * mdz > 256 ||
            nowMs - this._buildSortAt > 500) {
            for (let i = 0; i < queue.length; i++) {
                const e = queue[i].entry;
                const dx = e.cx * CHUNK_SIZE + CHUNK_SIZE / 2 - px;
                const dz = e.cz * CHUNK_SIZE + CHUNK_SIZE / 2 - pz;
                queue[i].sortD2 = dx * dx + dz * dz;
            }
            queue.sort(_chunkTaskCompare);
            this._buildSortDirty = false;
            this._buildSortAt = nowMs;
            this._buildSortX = px;
            this._buildSortZ = pz;
        }
        for (let i = 0; i < queue.length; i++) {
            const task = queue[i];
            // Ngân sách đã cạn -> KHÔNG khởi động việc mới (nhánh attach bên
            // dưới dùng `continue`, né check cuối vòng — từng khiến terrain
            // create one-shot của chunk kế tiếp chạy với ngân sách đã cháy).
            if (performance.now() >= deadline) break;
            const e = task.entry;
            // chunk da bi unload (khong con trong loadedChunks) -> bo task
            if (e.built || !this.loadedChunks.has(e.cx + "," + e.cz)) {
                e.building = false;
                task._drop = true;
                continue;
            }
            const dist = Math.sqrt(task.sortD2);
            if (dist > this.renderRadius * CHUNK_SIZE) {
                // qua XA tam nhin: giu lai (den khi gan hon se duoc dung), nhung
                // neu qua UNLOAD_RADIUS thi huy luon cho nhe hang
                if (dist > UNLOAD_RADIUS * CHUNK_SIZE) {
                    e.building = false;
                    task._drop = true;
                }
                continue;
            }
            const g = e.group;
            if (task.stage === 0) {
                // Terrain tách slice theo deadline (xem _terrainBuild): mỗi frame
                // chỉ tiêu <= budgetMs, không còn nhánh 100-223ms/chunk — mảnh
                // lớn của "treo vài giây lần đầu vượt 100km/h".
                // Bench nền đường cũng cắt lát (xem _buildRoadBenchStep): chunk
                // 119 segment đo được 13.15ms một cục -> giờ dừng giữa 2 segment.
                if (!task.terr) task.terr = this._terrainCreate(e.cx, e.cz, g, px, pz, true);
                const terr = task.terr;
                if (!terr.benchDone) {
                    if (!this._buildRoadBenchStep(terr.benchSt, deadline)) break;
                    terr.bench = terr.benchSt.result;
                    terr.benchSt = null;
                    terr.benchDone = true;
                }
                if (!this._terrainBuild(terr, deadline)) break;
                task.terr = null;
                task.stage = 1;
            } else if (task.stage === 1) {
                // ROADS cắt lát (xem _addChunkRoadsBuild): chunk 119 segment
                // từng phang thẳng 142ms trong 1 frame -> giờ dừng đúng budget
                // giữa 2 segment, frame sau chạy tiếp.
                if (task.roads === undefined) task.roads = this._addChunkRoadsCreate(e.cx, e.cz, g);
                if (task.roads && !this._addChunkRoadsBuild(task.roads, deadline)) break;
                task.roads = null;
                task.stage = 2;
            } else if (task.stage === 2) {
                if (e.data) {
                    // FAR-LOD giong _tryBuildChunk: >1100m bo cay/cot/ruong,
                    // >900m bo chi tiet nho cua nha
                    this._addChunkBuildings(e.data.buildings, g, dist > 900, e);
                }
                task.stage = 3;
            } else if (task.stage === 3) {
                if (e.data) this._addChunkObjects(e.data.objects, g, dist > 1100, e);
                // Sinh đèn từ roadGraph sau khi đã có buildings/objects để chặn
                // cột cắm vào nhà/cây/cột điện. Chạy trong budget có sẵn.
                this._addRuntimeStreetLights(e.cx, e.cz, g, e, dist > 1100);
                task.stage = 4;
            } else {
                // Giai doan cuoi: gan vao scene + bounding box cho frustum culling.
                // Tối đa 1 chunk attach/frame: LAN GPU upload (first-draw) của
                // chunk mới được chia đều ra các frame thay vì dồn cùng 1 render.
                if (attachedThisCall >= 1) break;
                let prep = null;
                if (typeof this.prepareChunkForRender === "function") {
                    try { prep = this.prepareChunkForRender(g, e); } catch (err) { prep = null; }
                }
                task._drop = true;
                if (prep && typeof prep.then === "function") {
                    // Chờ shader thật sự ready rồi mới cho chunk vào scene.
                    // Vẫn tối đa 1 chunk/frame được đưa vào hàng đợi async.
                    e.pendingAttach = true;
                    attachedThisCall++;
                    prep.then(
                        () => this._finalizeChunkAttach(e),
                        () => this._finalizeChunkAttach(e)   // lỗi compile vẫn giữ chunk
                    );
                    continue;
                }
                this._finalizeChunkAttach(e);
                attachedThisCall++;
                continue;
            }
            if (performance.now() >= deadline) break;   // hết ngân sách -> frame sau
        }
        this._compactBuildQueue();
    }

    // Gom task đã drop thành 1 pass; splice giữa vòng lặp từng làm dịch cả mảng.
    _compactBuildQueue() {
        const q = this._buildQueue;
        let w = 0;
        for (let i = 0; i < q.length; i++) {
            const task = q[i];
            if (task._drop) { task._drop = false; continue; }
            q[w++] = task;
        }
        q.length = w;
    }

    // Dựng hình khi chunk vào tầm nhìn (LOD): chunk ngoài RENDER_RADIUS chỉ giữ
    // data trong RAM, không tạo geometry => draw call + thời gian build giảm mạnh.
    _tryBuildChunk(entry, px, pz) {
        if (!entry || entry.built) return;
        const ccx = entry.cx * CHUNK_SIZE + CHUNK_SIZE / 2;
        const ccz = entry.cz * CHUNK_SIZE + CHUNK_SIZE / 2;
        if (hypot2(ccx - px, ccz - pz) > this.renderRadius * CHUNK_SIZE) return;

        const g = entry.group;
        this._addChunkTerrain(entry.cx, entry.cz, g, px, pz);
        this._addChunkRoads(entry.cx, entry.cz, g);
        if (entry.data) {
            // FAR-LOD: chunk xa > 1100m bo cay/cot/ruong, > 900m bo chi tiet
            // nho cua nha (cua so/cua cuon/hienh/ran) — fog 1450m da che het,
            // giam manh instance count -> N5000 khong bi gio.
            const ccx0 = entry.cx * CHUNK_SIZE + CHUNK_SIZE / 2;
            const ccz0 = entry.cz * CHUNK_SIZE + CHUNK_SIZE / 2;
            const cd = hypot2(ccx0 - px, ccz0 - pz);
            const far = cd > 1100;
            this._addChunkBuildings(entry.data.buildings, g, cd > 900, entry);
            this._addChunkObjects(entry.data.objects, g, far, entry);
            this._addRuntimeStreetLights(entry.cx, entry.cz, g, entry, far);
            // facilities (tram xang/nghi) da render toan cuc 1 lan trong
            // _buildStations -> khong render lai o day (tranh nhan ban + z-fighting)
        }
        this.chunkRoot.add(g);
        // Compute bounding box for frustum culling
        this.freezeStaticMeshes(g);
        const box = new THREE.Box3().setFromObject(entry.group);
        entry.group.boundingBox = box;
        entry.built = true;
    }

    // ----------------------------------------------------------------- API
    // getTerrainHeight: trên đường -> (node.y + roadLift) - BUS_AXLE
    // (để bus.y == MẶT MESH ĐƯỜNG), ngoài đường -> terrain thật.
    // Đây là hàm main.js gọi MỖI FRAME rồi cộng lại BUS_AXLE (0.5).
    //
    // BUG LÚN XE (22/11): mesh đường dựng ở `node.y + roadLift` (map.js:2186)
    // trong khi collision box và `_surfaceAt` giữ node.y thô. Trả node.y thô
    // làm bánh xe chạy THẤP hơn mặt asphalt đúng 0.12m — lún ở mọi đoạn,
    // rõ nhất ở ngã tư (viền +0.14 + roadLift). Cộng lift ở ĐÂY (điểm duy
    // nhất quyết định cao độ xe) để mọi caller — main.js, npc.js,TravelClock,
    // spawn — tự khớp mà không đụng physics hay dữ liệu sinh.
    // `roadLift` nằm trên `this.world` (WorldTerrain); `_roadLift()` đã fallback
    // an toàn, không dùng `this.roadLift` (có thể undefined -> NaN).
    _roadLift() { return (this.world && this.world.roadLift) || ROAD_LIFT; }
    _yardLift() { return (this.world && this.world.yardLift) || YARD_LIFT; }

    // `yHint`: cao độ xe đang ở. Truy vấn mặt trên cùng LIÊN TỤC
    // để xe leo được ramp / chạy được cầu / không chui xuống đường dưới.
    getTerrainHeight(x, z, yHint = null) {
        if (!this.world) return 10;
        
        // yHint là cao độ TÂM XE (= mặt đường + roadLift), còn surfaceY của
        // road box / _surfaceAt là cao độ mặt đường thô. Trừ roadLift để so
        // cùng hệ quy chiếu — nếu không, bias +0.12m làm xe leo nhầm mặt cao hơn.
        const surfaceHint = yHint === null ? null : yHint - this._roadLift();

        // First check collision system for road boxes (most accurate for elevated roads)
        if (window.collisionSystem) {
            const roadY = window.collisionSystem.getRoadSurfaceY(x, z, surfaceHint);
            if (roadY !== null) {
                return roadY + this._roadLift() - BUS_AXLE;
            }
        }
        
        const road = this._surfaceAt(x, z, surfaceHint);
        if (road) return road.y + this._roadLift() - BUS_AXLE;
        // Cùng hệ với hai nhánh trên: trả mặt đất - BUS_AXLE để main.js cộng
        // lại 0.5 thành đúng cao độ mặt đất. Thiếu -BUS_AXLE làm xe nổi 0.5m
        // mỗi khi ra khỏi mặt đường.
        return this.world.getElevation(x, z) - BUS_AXLE;
    }
    // Alias cũ giữ nguyên chữ ký 2 tham số, nhưng nhận thêm yHint để caller
    // cầu/hầm chọn đúng mặt đường liên tục thay vì rơi xuống tầng dưới.
    getHeight(x, z, yHint = null) { return this.getTerrainHeight(x, z, yHint); }

    // HEIGHT QUERY / RAYCAST (P0.2) — trả mặt đường ĐANG LÁI cùng
    // box collision tương ứng. `yHint` = cao độ xe đang ở: chọn
    // mặt LIÊN TỤC theo cao độ → xe leo ramp / đi cầu vượt mà
    // không bị nhầm với mặt đường bên dưới (road nhiều tầng xét
    // X+Y+Z, không chỉ X/Z). Trả null = đang ngoài mặt đường
    // (terrain).
    getDriveableSurface(x, z, yHint = null) {
        const s = this._surfaceAt(x, z, yHint);
        if (!s || !s.sid) return null;
        const box = this._surfaceBoxes ? this._surfaceBoxes.get(s.sid) : null;
        return { y: s.y, dist: s.dist, width: s.width, sid: s.sid, seg: s.seg, box };
    }

    // DEBUG "Xe rơi ở đâu?": xác định road segment + collision box
    // + transform (center / heading / length / width / elevation).
    debugSurfaceAt(x, z, yHint = null) {
        const s = this.getDriveableSurface(x, z, yHint);
        if (!s) return null;
        const b = s.box;
        // Collision thật nằm ở registry toàn cục `collisionSystem.roadBoxes`
        // với id `road_<segId>` (xem _buildRoadCollisionBoxes). `_surfaceBoxes`
        // chỉ là view dùng chung, KHÔNG giữ id collision riêng.
        const boxId = `road_${s.sid}`;
        const cs = window.collisionSystem;
        const collisionId = cs && cs.roadBoxes && cs.roadBoxes.has(boxId) ? boxId : null;
        return {
            segId: s.sid,
            roadId: b ? b.roadId : (s.seg.name || s.seg.id),
            roadType: s.seg.class,
            collisionId,
            surfaceY: s.y,
            offsetFromCenter: s.dist,
            box: b ? {
                cx: b.cx, cy: b.cy, cz: b.cz, heading: b.heading,
                length: b.length, width: b.width, thickness: b.thickness,
                minY: b.minY, maxY: b.maxY
            } : null,
            start: b ? b.start : null,
            end: b ? b.end : null
        };
    }

    // Thống kê registry (perf audit): số box collision THẬT đã đăng ký / tổng box.
    getSurfaceStats() {
        const cs = window.collisionSystem;
        const registered = cs && cs.roadBoxes ? cs.roadBoxes.size : 0;
        return {
            segments: this.roadGraph ? this.roadGraph.segments.length : 0,
            boxes: this._surfaceBoxes ? this._surfaceBoxes.size : 0,
            registered
        };
    }

    getSpawnPoint(direction = "north", routeId = null) {
        if (direction === "south" && this.roadGraph) {
            // Xuất bến chiều ngược phải lấy đúng bến của TUYẾN ĐANG CHỌN,
            // không phải endpoint của routes[0] (Miền Đông/Miền Tây khác nhau).
            const waypoints = this.getRouteWaypoints(routeId);
            const endpoint = waypoints[waypoints.length - 1];
            const terminals = this.stationsData.filter(s =>
                (s.type === "BUS_STATION" || s.type === "MAJOR_BUS_TERMINAL") &&
                Array.isArray(s.baySlots) && s.baySlots.length > 0
            );
            let station = endpoint
                ? terminals.find(s => s.anchor_node === endpoint.id)
                : null;
            if (!station && endpoint) {
                let nearestDistance = Infinity;
                for (const candidate of terminals) {
                    const distance = hypot2(candidate.x - endpoint.x, candidate.z - endpoint.z);
                    if (distance < nearestDistance) {
                        nearestDistance = distance;
                        station = candidate;
                    }
                }
                if (nearestDistance > 1200) station = null;
            }
            const slots = station
                ? station.baySlots.filter(slot => Number.isFinite(slot.x) && Number.isFinite(slot.z))
                : [];
            if (!endpoint || !station || slots.length === 0) {
                throw new Error("Không tìm thấy bến cuối tuyến có vị trí đỗ để khởi hành chiều Nam.");
            }

            const blocked = this._reservedSpawnBays || [];
            const isFree = (s) => !s.occupied &&
                !blocked.some(b => hypot2(b.x - s.x, b.z - s.z) < 4.5);
            const freeSlots = slots.filter(isFree);
            const pool = freeSlots.length ? freeSlots : slots;
            const slot = pool.reduce((best, candidate) =>
                hypot2(candidate.x - endpoint.x, candidate.z - endpoint.z) <
                    hypot2(best.x - endpoint.x, best.z - endpoint.z)
                    ? candidate
                    : best
            );
            if (!this._reservedSpawnBays) this._reservedSpawnBays = [];
            this._reservedSpawnBays.push({ x: slot.x, z: slot.z });
            return {
                x: slot.x,
                z: slot.z,
                // slot.y là cao độ MẶT ĐƯỜNG dữ liệu, chưa có roadLift (0.12m).
                // Trả thẳng slot.y làm xe sinh ra THẤP hơn mesh 12cm rồi bị
                // grounding kéo bật lên ở frame đầu (đo ở bến Miền Đông Mới).
                y: this.getTerrainHeight(slot.x, slot.z, slot.y) + BUS_AXLE,
                heading: typeof slot.heading === "number" ? slot.heading : (station.rot || 0)
            };
        }
        if (this.spawn && typeof this.spawn.x === "number") {
            const x = this.spawn.x, z = this.spawn.z;
            return {
                x, z,
                y: this.getTerrainHeight(x, z) + BUS_AXLE,
                heading: typeof this.spawn.heading === "number" ? this.spawn.heading : 0
            };
        }
        if (this.roadGraph) {
            const st = (this.roadGraph.pois || [])[0];
            if (st) return { x: st.position.x, y: st.position.y + BUS_AXLE, z: st.position.z, heading: 0 };
        }
        return { x: 0, y: 10.5, z: 2000, heading: 0 };
    }

    getRoadGraph() { return this.roadGraph; }

    // P91 — TRỤ CẦU KHÔNG ĐƯỢC ĐỨNG GIỮA LÒNG ĐƯỜNG KHÁC.
    // Vòng lặp trụ rải `tk = k/(nPier+1)` theo chiều dài, nên với nhịp NGẮN
    // (12-21m — nhịp phẳng của cầu vượt) thì `nPier = 1` ⇒ trụ rơi ĐÚNG tâm
    // nhịp = giữa lòng đường chạy bên dưới (đo được: nhịp 21m qua QL1A rộng
    // 15m ⇒ 1 trụ giữa 2 làn). Trước đây không ai thấy vì 63 cầu cũ hầu hết
    // qua nước. Sửa: chỉ dựng trụ ở chỗ KHÔNG có mặt đường nào khác, và chỉ
    // tính đường NẰM DƯỚI (thấp hơn đáy dầm ≥1.0m — đường cùng cao độ hoặc
    // dốc lên tới sát dầm thì không chặn).
    _pierGridBuild() {
        if (this._pierGrid) return;
        const g = new Map();
        const C = 96;
        this._pierGrid = g;
        this._pierCell = C;
        const rg = this.roadGraph;
        if (!rg || !rg.segments || !rg._nodeMap) return;
        for (const s of rg.segments) {
            if (s.class === "TUNNEL") continue;
            const a = rg._nodeMap.get(s.from), b = rg._nodeMap.get(s.to);
            if (!a || !b) continue;
            const hw = (s.width || 12) * 0.5 + 0.8;
            const x0 = Math.min(a.x, b.x) - hw, x1 = Math.max(a.x, b.x) + hw;
            const z0 = Math.min(a.z, b.z) - hw, z1 = Math.max(a.z, b.z) + hw;
            const rec = [a.x, a.z, b.x, b.z, a.y, b.y, hw, s.id];
            for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++) {
                for (let cz = Math.floor(z0 / C); cz <= Math.floor(z1 / C); cz++) {
                    const k = cx + ":" + cz;
                    let arr = g.get(k);
                    if (!arr) { arr = []; g.set(k, arr); }
                    arr.push(rec);
                }
            }
        }
    }

    _pierHitsRoad(px, pz, deckBottom, segId) {
        this._pierGridBuild();
        const C = this._pierCell || 96;
        const arr = this._pierGrid.get(Math.floor(px / C) + ":" + Math.floor(pz / C));
        if (!arr) return false;
        for (let i = 0; i < arr.length; i++) {
            const e = arr[i];
            if (e[7] === segId) continue;              // chính đoạn đang dựng
            const dx = e[2] - e[0], dz = e[3] - e[1];
            const l2 = dx * dx + dz * dz;
            if (l2 < 1e-6) continue;
            let t = ((px - e[0]) * dx + (pz - e[1]) * dz) / l2;
            t = t < 0 ? 0 : (t > 1 ? 1 : t);
            const qx = e[0] + dx * t, qz = e[1] + dz * t;
            if (Math.hypot(px - qx, pz - qz) > e[6]) continue;   // ngoài bề rộng
            const yRoad = e[4] + (e[5] - e[4]) * t;
            if (deckBottom - yRoad < 1.0) continue;              // không ở dưới
            return true;
        }
        return false;
    }

    // MINIMAP (rule 34): CÙNG source of truth với world + PHẢI vẽ POI.
    // Canvas 200px @ scale 0.05 chỉ hiện được bán kính ~2km. Trước đây
    // ui.js quét TOÀN BỘ ~5k segment mỗi lần vẽ (10 lần/s) — trên N5000
    // là một trong những thứ tốn CPU nhất, và POI thì không hề vẽ.
    // -> dựng LƯỚI Ô 1024m 1 lần, rồi chỉ trả về đoạn trong bán kính.
    getMinimapData(routeId = null) {
        if (!this.roadGraph) return { segments: [], route: [], pois: [] };
        const key = routeId || "";
        // Lưới segment chỉ dựng 1 lần; riêng lớp route đổi theo id tuyến đã chọn.
        if (this._minimapCache && this._minimapCacheKey === key) return this._minimapCache;
        const raw = this.roadGraph.getMinimapData(key);
        if (!this._minimapSegs) {
            // Minimap là BẢN ĐỒ ĐƯỜNG THÔN (regional map): giữ xương sống + đường
            // tỉnh + liên xã + vào KCN + đường nội bộ bến. Các class dân cư/
            // thương mại/nông nghiệp vẫn nằm trong KEEP (cần cho đường vào bến),
            // nhưng bị lọc thêm theo chiều dài tối thiểu bên dưới để không biến
            // minimap thành nấm tóc.
            const KEEP = new Set(["NATIONAL", "EXPRESSWAY", "ARTERIAL", "COLLECTOR",
                                  "PROVINCIAL_ROAD", "RAMP", "TUNNEL", "STATION_ACCESS",
                                  "INTER_VILLAGE", "INDUSTRIAL_ACCESS", "COMMERCIAL",
                                  "RESIDENTIAL", "SERVICE", "LOCAL", "RURAL_LOCAL",
                                  "AGRICULTURAL", "ALLEY", "INTERNAL"]);
            const segs = [];
            const all = this.roadGraph.segments || [];
            const nodeMap = this.roadGraph._nodeMap || new Map();
            for (const s of all) {
                if (!KEEP.has(s.class)) continue;
                const f = nodeMap.get(s.from), t = nodeMap.get(s.to);
                if (!f || !t) continue;
                if (Math.abs(f.x - t.x) + Math.abs(f.z - t.z) < 18) continue;
                // class/level là additive fields: ui.js dùng để phân lớp QL, hầm, cầu.
                const y = (Number.isFinite(f.y) ? f.y : 0) + (Number.isFinite(t.y) ? t.y : 0);
                segs.push({
                    from: { x: f.x, z: f.z }, to: { x: t.x, z: t.z }, class: s.class,
                    y: y * 0.5,
                    level: s.class === "TUNNEL" ? -1 : (s.bridge || s.structure === "bridge" ? 1 : 0),
                    name: s.name || null,
                    section: s.section || null
                });
            }
            // KHÔNG lấy mẫu/bỏ bớt (rule 34: minimap phải phản ánh đúng world).
            this._minimapSegs = segs;
            this._minimapGrid = null;
        }
        this._minimapCacheKey = key;
        return (this._minimapCache = { segments: this._minimapSegs, route: raw.route, pois: raw.pois });
    }

    // LƯỚI Ô minimap: segment -> các ô 1024m mà nó chạm qua (dựng 1 lần).
    _ensureMinimapGrid(cell = 1024) {
        if (this._minimapGrid) return this._minimapGrid;
        const grid = new Map();
        const segs = this._minimapSegs || (this.getMinimapData().segments || []);
        for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            const c0x = Math.floor(Math.min(s.from.x, s.to.x) / cell);
            const c1x = Math.floor(Math.max(s.from.x, s.to.x) / cell);
            const c0z = Math.floor(Math.min(s.from.z, s.to.z) / cell);
            const c1z = Math.floor(Math.max(s.from.z, s.to.z) / cell);
            for (let cx = c0x; cx <= c1x; cx++) {
                for (let cz = c0z; cz <= c1z; cz++) {
                    const k = cx + "," + cz;
                    let a = grid.get(k);
                    if (!a) { a = []; grid.set(k, a); }
                    a.push(i);
                }
            }
        }
        this._minimapGrid = grid;
        this._minimapCell = cell;
        return grid;
    }

    // Minimap theo bán kính quanh người chơi (rule 29/34/66): chỉ trả về
    // đoạn nằm trong bán kính nhìn thấy + POI ở gần. API MỚI, không phá
    // getMinimapData() cũ.
    getMinimapNear(x, z, radius = 2200, direction = 'north', routeId = null) {
        const full = this.getMinimapData(routeId);
        if (!full || !this.roadGraph) return { segments: [], route: [], pois: [] };
        const cell = this._minimapCell || 1024;
        const grid = this._ensureMinimapGrid(cell);
        const segs = this._minimapSegs || [];
        const r2 = radius * radius;
        const out = [];
        const seen = new Set();
        const c0x = Math.floor((x - radius) / cell), c1x = Math.floor((x + radius) / cell);
        const c0z = Math.floor((z - radius) / cell), c1z = Math.floor((z + radius) / cell);
        for (let cx = c0x; cx <= c1x; cx++) {
            for (let cz = c0z; cz <= c1z; cz++) {
                const arr = grid.get(cx + "," + cz);
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const idx = arr[i];
                    if (seen.has(idx)) continue;
                    seen.add(idx);
                    const s = segs[idx];
                    if (!s) continue;
                    // khoang cach goc toi doan (nhanh, du khi khong chuan xac)
                    const ddx = s.to.x - s.from.x, ddz = s.to.z - s.from.z;
                    const l2 = ddx * ddx + ddz * ddz || 1;
                    let t = ((x - s.from.x) * ddx + (z - s.from.z) * ddz) / l2;
                    t = clamp(t, 0, 1);
                    const ex = x - (s.from.x + ddx * t), ez = z - (s.from.z + ddz * t);
                    if (ex * ex + ez * ez <= r2) out.push(s);
                }
            }
        }
        // tuyến chính: lấy đoạn route từ vị trí player trở đi (phía trước)
        // thay vì chỉ lọc theo khoảng cách - đảm bảo thấy đường phía trước
        const rt = full.route || [];
        const rseg = [];
        if (rt.length >= 2) {
            // Tìm điểm trên route gần player nhất
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < rt.length; i++) {
                const dx = rt[i].x - x, dz = rt[i].z - z;
                const d2 = dx * dx + dz * dz;
                if (d2 < bestDist) {
                    bestDist = d2;
                    bestIdx = i;
                }
            }
            // Lấy đoạn route PHÍA TRƯỚC theo chiều đi, giới hạn radius*2.
            // Mảng waypoint luôn được truyền theo chiều đi đã chọn (north =
            // Phú Yên → bến, south = bến → Phú Yên), nên south quét NGƯỢC
            // từ bestIdx về đầu mảng; nếu không minimap mất sạch đoạn cam.
            const routeRadius = radius * 2;
            const routeRadius2 = routeRadius * routeRadius;
            if (direction === 'south') {
                for (let i = bestIdx; i > 0; i--) {
                    const a = rt[i], b = rt[i - 1];
                    const dx = a.x - x, dz = a.z - z;
                    if (dx * dx + dz * dz > routeRadius2) break;
                    rseg.push(a, b);
                }
            } else {
                for (let i = bestIdx; i < rt.length - 1; i++) {
                    const a = rt[i], b = rt[i + 1];
                    const dx = a.x - x, dz = a.z - z;
                    if (dx * dx + dz * dz > routeRadius2) break;
                    rseg.push(a, b);
                }
            }
        }
        // POI trong bán kính (rule 34: minimap phải có bến / trạm)
        const pois = (full.pois || []).filter(p => {
            const dx = p.x - x, dz = p.z - z;
            return dx * dx + dz * dz <= r2;
        });
        return { segments: out, route: rseg, pois };
    }
    getRouteWaypoints(routeId = null) {
        return this.roadGraph ? this.roadGraph.getRouteWaypoints(routeId) : [];
    }
    getRouteInfo(routeId = null) {
        return this.roadGraph ? this.roadGraph.getRouteInfo(routeId) : null;
    }
    getPOIs() { return this.stationsData; }
    // Dữ liệu bến NGUYÊN VẸN (structures/fence/hall) cho hệ thống hành khách.
    // Trước đây hàm này CHỈ có trên object của createMap() legacy, còn game
    // dựng `new MapLoader()` trực tiếp -> `map.getStationsData` undefined ->
    // npc.js nhận [] -> 0 hành khách tại bến Nam Tuy Hòa. Đặt trên class để
    // cả hai đường gọi đều có.
    getStationsData() { return this.stationsData; }
    // Chốt CSGT thật (dựng tại trạm thu phí) — js/csgt.js dùng để CHỈ cảnh
    // báo khi xe ở gần chốt có thực thể trong thế giới.
    getCSGTCheckpoints() { return this.csgtCheckpoints || []; }
    isInsideStation(x, z) {
        return this.stationsData.some(station => {
            if (station.type !== "BUS_STATION" && station.type !== "MAJOR_BUS_TERMINAL") return false;
            const dx = x - station.x, dz = z - station.z;
            const angle = station.rot || 0;
            const cos = Math.cos(angle), sin = Math.sin(angle);
            const localX = dx * sin + dz * cos;
            const localZ = dx * cos - dz * sin;
            return Math.abs(localX) <= Math.max(6, (station.w || 20) * 0.5) &&
                Math.abs(localZ) <= Math.max(6, (station.d || 20) * 0.5);
        });
    }

    // ================================================================= LỚP
    // HÀNH CHÍNH (đơn vị sau sáp nhập, hiệu lực 12/6/2025 — NQ 202/2025/QH15)
    // -----------------------------------------------------------------------
    // Dữ liệu do tools/map_generator.py sinh trong world.json["admin"].
    // JS KHÔNG tự dựng lại trục km: dùng đúng polyline `axis` mà generator
    // đã gửi (README 3g/P19 — bản độc lập thứ hai là nguồn lệch).
    _buildAdminIndex() {
        this._adminBands = null;
        this._adminSeats = null;
        this._adminAxis = null;
        this._adminKm = null;
        const a = this.worldData && this.worldData.admin;
        if (!a || !Array.isArray(a.units) || !a.units.length) return;
        // Dải km: chỉ đơn vị nằm trên hành lang và có km. Đã sort sẵn ở
        // generator; sort lại để không phụ thuộc thứ tự file.
        const bands = a.units
            .filter(u => u.onCorridor && typeof u.km === "number")
            .slice()
            .sort((p, q) => p.km - q.km);
        // Trục km = corridor_coarse (mắt lưới 1500 m) + km của từng điểm.
        const axis = Array.isArray(a.axis) && a.axis.length >= 2
            ? a.axis.filter(p => Array.isArray(p) && p.length >= 3)
            : null;
        if (axis) {
            this._adminAxis = axis;
            this._adminKm = axis.map(p => p[2]);
        }
        if (bands.length) this._adminBands = bands;
        const seats = a.units.filter(u => typeof u.x === "number" && typeof u.z === "number");
        if (seats.length) this._adminSeats = seats;
        this._adminNearMaxM = (typeof a.nearMaxKm === "number" ? a.nearMaxKm : 25) * 1000;
    }

    // (x,z) -> { km, lateral, dist } theo trục km. Giống hệt _corridor_project()
    // của generator (cùng bộ điểm, cùng phép chiếu).
    _projectKm(x, z) {
        const ax = this._adminAxis;
        if (!ax) return null;
        let best = -1, bd = Infinity;
        for (let k = 0; k < ax.length - 1; k++) {
            const x1 = ax[k][0], z1 = ax[k][1], x2 = ax[k + 1][0], z2 = ax[k + 1][1];
            const dx = x2 - x1, dz = z2 - z1;
            const l2 = dx * dx + dz * dz;
            if (l2 <= 0) continue;
            let t = ((x - x1) * dx + (z - z1) * dz) / l2;
            t = t < 0 ? 0 : (t > 1 ? 1 : t);
            const ex = x - (x1 + dx * t), ez = z - (z1 + dz * t);
            const d2 = ex * ex + ez * ez;
            if (d2 < bd) { bd = d2; best = k + t; }
        }
        if (best < 0) return null;
        const i = Math.floor(best), t = best - i;
        const k0 = this._adminKm[i];
        const k1 = this._adminKm[Math.min(i + 1, this._adminKm.length - 1)];
        return { km: k0 + (k1 - k0) * t, dist: Math.sqrt(bd) };
    }

    // Đơn vị hành chính tại (x, z). Trả null nếu world không có lớp admin.
    // `via`: "band" = theo dải km trên hành lang, "seat" = đơn vị gần nhất có
    // toạ độ (chỉ dùng khi lệch khỏi hành lang quá xa).
    getAdminUnit(x, z) {
        if (!this._adminBands && !this._adminSeats) return null;
        const proj = this._projectKm(x, z);
        if (proj && this._adminBands) {
            const far = this._adminNearMaxM;
            if (proj.dist <= far) {
                const b = this._adminBands;
                let lo = 0, hi = b.length - 1;
                while (lo < hi) {
                    const mid = (lo + hi + 1) >> 1;
                    if (b[mid].km <= proj.km) lo = mid; else hi = mid - 1;
                }
                const u = b[lo];
                // Ngoài 2 đầu hành lang -> đơn vị ở đầu gần nhất, đánh dấu.
                return Object.assign({}, u, {
                    via: "band", km: Math.round(proj.km * 100) / 100,
                    offCorridor: Math.round(proj.dist)
                });
            }
        }
        if (this._adminSeats) {
            let best = null, bd = Infinity;
            for (const u of this._adminSeats) {
                const dx = u.x - x, dz = u.z - z;
                const d2 = dx * dx + dz * dz;
                if (d2 < bd) { bd = d2; best = u; }
            }
            const d = Math.sqrt(bd);
            if (best && d <= this._adminNearMaxM) {
                return Object.assign({}, best, { via: "seat", offCorridor: Math.round(d) });
            }
        }
        return null;
    }

    // NAN ĐỖ XE TĨNH (npc.js BusStationManager dùng) — lấy từ generator.
    // rule 40/42: bến lớn phải có đủ xe, và bến KHÔNG phải mép thế giới —
    // khi lái tới Bến xe Miền Đông Mới thì phải thấy bến đó có xe.
    // Trước đây chỉ nan của bến spawn trong 800m được trả về, nên 4 bến còn
    // lại luôn trống. Nay chọn theo vị trí NGƯỜI CHƠI (vẫn giới hạn 1 bến
    // mỗi lần gọi để không spawn 60 xe cùng lúc trên máy yếu).
    getParkingSlots(excludePosition = null) {
        const out = [];
        if (!this.stationsData.length) return out;
        // neo theo vị trí player vuaa stream, fallback spawn
        const p = excludePosition || this._playerPos || this.getSpawnPoint();
        let best = null, bestD = 1e9;
        for (const s of this.stationsData) {
            if (s.type !== "BUS_STATION" && s.type !== "MAJOR_BUS_TERMINAL") continue;
            const dd = hypot2(s.x - p.x, s.z - p.z);
            if (dd < bestD) { bestD = dd; best = s; }
        }
        if (!best || bestD > 900) return out;   // chưa tới bến nào -> khong spawn
        const s = best;
        const slots = Array.isArray(s.baySlots) ? s.baySlots : [];
        for (const slot of slots) {
            if (excludePosition && hypot2(slot.x - excludePosition.x, slot.z - excludePosition.z) < 3) continue;
            out.push({
                id: `${s.id}_${slot.x.toFixed(1)}_${slot.z.toFixed(1)}`,
                station: s.id,
                position: {
                    x: slot.x,
                    y: (typeof slot.y === "number" ? slot.y : (s.y || 0) + 0.5),
                    z: slot.z
                },
                rotation: typeof slot.heading === "number" ? slot.heading : (s.rot || 0),
                occupied: false
            });
        }
        return out;
    }

    setPlayerPosition(x, z, dt = 1 / 60, camDir = null, camera = null) {
        this.updateChunks(x, z, dt, camDir, camera);
    }

    dispose() {
        this._disposed = true;
        // Chụp danh sách compile đang chạy TRƯỚC khi _unloadChunk xóa loadedChunks.
        const pendingCompiles = [];
        for (const chunk of this.loadedChunks.values()) {
            if (chunk._compilePromise && !chunk._compileSettled) pendingCompiles.push(chunk._compilePromise);
        }
        for (const [key, chunk] of this.loadedChunks) this._unloadChunk(key, chunk);
        this.loadedChunks.clear();
        this.inProgress.clear();
        this.loadQueue.length = 0;
        // Task build của map cũ không được sống sang lần New Game (nếu không,
        // _drainChunkBuilds vẫn tiêu ngân sách để rồi drop từng task ma).
        this._buildQueue.length = 0;
        this._buildSortDirty = true;
        this._buildSortAt = 0;
        // sector cache/pending chi ton tai sau loadInitialData -> guard cho
        // dispose() goi truoc khi load xong
        if (this._sectorCache) this._sectorCache.clear();
        if (this._sectorPending) this._sectorPending.clear();

        // Một chunk có thể ĐANG ở compileAsync() khi bấm về menu. material dùng
        // chung (_mats/_facadeMats/_roofMats) nằm trong Set poll của three.js;
        // dispose ngay làm checkMaterialsReady() đọc currentProgram = undefined.
        // Chờ các compile đó xong rồi mới trả resource (group đã gỡ từ trước).
        const releaseSharedGpu = () => {
        // roadGroup/stationGroup KHÔNG đi qua _unloadChunk. Nếu chỉ remove group,
        // sân bến (BufferGeometry) + biển CSGT (CanvasTexture) vẫn nằm trong GPU
        // sau mỗi lần New Game. Disposer dùng Set để không dispose đôi material
        // nằm cả trong cây lẫn trong cache (_signMats/_csgtMats/...).
        const disposedMats = new Set(), disposedGeos = new Set(), disposedTex = new Set();
        const disposeMat = (m) => {
            if (!m || disposedMats.has(m)) return;
            disposedMats.add(m); m.dispose?.();
        };
        const disposeGeo = (g) => {
            if (!g || disposedGeos.has(g)) return;
            disposedGeos.add(g); g.dispose?.();
        };
        const disposeTex = (t) => {
            if (!t || disposedTex.has(t)) return;
            disposedTex.add(t); t.dispose?.();
        };
        const billboardMat = _adMat;   // module-level, do disposeBillboardAdMaterial() dọn
        const disposeStaticTree = (root) => {
            if (!root) return;
            root.traverse((o) => {
                if (o.geometry && !this._sharedGeos.has(o.geometry)) disposeGeo(o.geometry);
                const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
                for (const m of mats) {
                    if (m !== billboardMat && !this._sharedMats.has(m)) disposeMat(m);
                }
                if (o.isInstancedMesh && o.dispose) o.dispose();
            });
        };
        disposeStaticTree(this.roadGroup);
        disposeStaticTree(this.stationGroup);

        for (const m of this._sharedMats) disposeMat(m);
        for (const g of this._sharedGeos) disposeGeo(g);
        if (this._windowLightMats) this._windowLightMats.clear();
        if (this._windowLightEntries) this._windowLightEntries.length = 0;
        // texture biển tên bến (rule 29: không rò rỉ GPU memory khi restart)
        if (this._signMats) {
            for (const m of this._signMats) { disposeTex(m.map); disposeMat(m); }
            this._signMats.length = 0;
        }
        // Material màu riêng của 19 bến nằm trong stationGroup nên đã đi qua
        // disposeStaticTree(); chỉ xoá cache tham chiếu để restart không giữ cũ.
        if (this._stationAccentMats) this._stationAccentMats.length = 0;
        // Biển CSGT dùng chung 1 CanvasTexture cho mọi chốt của ĐÚNG map instance
        // này — trước đây không ai dispose -> +1 texture mỗi lần về menu.
        if (this._csgtMats) {
            for (const m of Object.values(this._csgtMats)) { disposeTex(m.map); disposeMat(m); }
            this._csgtMats = null;
        }
        // cache texture biển — nếu không xoá thì lần dispose() kế (restart map)
        // sẽ trả về material ĐÃ GIẢI THỎA => biển đen/không hiện chữ.
        if (this._hwSignMats) this._hwSignMats.clear();
        if (this._kmSignMats) this._kmSignMats.clear();
        if (this._signMatCache) this._signMatCache.clear();
        for (const m of this._facadeMats.values()) disposeMat(m);
        for (const m of this._roofMats.values()) disposeMat(m);
        };
        if (pendingCompiles.length) {
            let released = false;
            const release = () => { if (!released) { released = true; releaseSharedGpu(); } };
            Promise.all(pendingCompiles.map(p => Promise.resolve(p).catch(() => {}))).then(release, release);
        } else releaseSharedGpu();
        // Dọn collider biển quảng cáo (stationGroup không phải chunk, không dọn qua _unloadChunk)
        if (this._billboardColIds && this._billboardColIds.length && window.collisionSystem) {
            for (const id of this._billboardColIds) window.collisionSystem.remove(id);
            this._billboardColIds.length = 0;
        }
        // Dọn collider công trình bến (cùng lý do: nằm trong stationGroup).
        if (this._stationColIds && this._stationColIds.length && window.collisionSystem) {
            for (const id of this._stationColIds) window.collisionSystem.remove(id);
            this._stationColIds.length = 0;
        }
        // Giải phóng texture/material biển quảng cáo dùng chung
        disposeBillboardAdMaterial();
        if (this.group && this.group.parent) this.group.parent.remove(this.group);
    }
}

// =============================================================================
// LEGACY FACTORY — giữ cho caller cũ dùng createMap({scene})
// =============================================================================
export function createMap(options) {
    const loader = new MapLoader(options.scene);
    const api = {
        group: loader.group,
        loader,
        ready: loader.loadInitialData(),
        setPlayerPosition: (x, z, dt, camDir, camera) => loader.setPlayerPosition(x, z, dt, camDir, camera),
        getHeight: (x, z, yHint) => loader.getHeight(x, z, yHint),
        getTerrainHeight: (x, z, yHint) => loader.getTerrainHeight(x, z, yHint),
        getSpawnPoint: (direction, routeId) => loader.getSpawnPoint(direction, routeId),
        getRouteWaypoints: (routeId) => loader.getRouteWaypoints(routeId),
        getRouteInfo: (routeId) => loader.getRouteInfo(routeId),
        getMinimapData: (routeId) => loader.getMinimapData(routeId),
        getRoadGraph: () => loader.getRoadGraph(),
        getPOIs: () => loader.getPOIs(),
        isInsideStation: (x, z) => loader.isInsideStation(x, z),
        getAdminUnit: (x, z) => loader.getAdminUnit(x, z),
        getParkingSlots: (excludePosition) => loader.getParkingSlots(excludePosition),
        // Dữ liệu bến nguyên vẹn (structures/fence/hall cho passenger spawn
        // tại bến) — dùng bởi npc.js; dữ liệu cũ đã có trong loader.stationsData.
        getStationsData: () => loader.stationsData,
        getCSGTCheckpoints: () => loader.csgtCheckpoints || [],
        updateChunks: (x, z, dt, camDir, camera) => loader.updateChunks(x, z, dt, camDir, camera),
        updateBuildingLights: (timeMinutes) => loader.updateBuildingLights(timeMinutes),
        dispose: () => loader.dispose()
    };
    return api;
}

/**
 * Đợi texture biển quảng cáo load xong rồi upload GPU ngay lúc boot.
 * Ảnh 1196x896 gán muộn vào material (TextureLoader async) nên nếu không nạp
 * lúc loading thì first-draw giữa chơi phải texSubImage2D + đổi program.
 */
export function preloadBillboardTexture(renderer = null) {
    return new Promise((resolve) => {
        getBillboardAdMaterial(() => {
            if (renderer && _adTex) {
                try { renderer.initTexture(_adTex); } catch (e) { /* best-effort */ }
            }
            resolve();
        });
    });
}

export { World };
export default MapLoader;
