// js/road/RoadMarkingSystem.js
// HỆ THỐNG VẠCH KẺ ĐƯỜNG (rebuild — thay thế inline marking trong map.js).
//
// Nguyên tắc:
//  - Chỉ SẢN XUẤT quad, đẩy thẳng vào MeshAccum của chunk hiện tại. Không tạo
//    mesh riêng, không đổi surface/collision/minimap/graph.
//  - Offset lấy từ lane metadata thật (deriveLaneMeta), không hardcode.
//  - Phase vạch đứt là CHAINAGE tích lũy dọc chuỗi segment cùng "signature",
//    chỉ reset ở giao lộ thật (node bậc >=3) hoặc đổi loại/làn. Không đặt lại
//    ở từng segment, không dùng bán kính cố định.
//  - Vùng loại trừ giao lộ lấy từ topology polygon/trim của map.js (read-only).
//    Không dùng hệ số 0.9 làm vạch chạm sàn giao lộ.
//  - QCVN 41:2019/BGTVT: đứt 3.2m / gap 5.2m, chu kỳ 8.4m; vạch giữa liền
//    khi hai chiều; hai chiều cùng chiều lệch nửa chu kỳ (4.2m).

import { deriveLaneMeta } from "../RuntimeRoadGraph.js";

export const DASH_LENGTH = 3.2;
export const DASH_GAP = 5.2;
export const DASH_PERIOD = DASH_LENGTH + DASH_GAP;
export const LINE_HALF_W = 0.22;
export const EDGE_HALF_W = 0.12;

const mod = (v, m) => ((v % m) + m) % m;

// Các class đáng có vạch kẻ. Đường nội bộ/hẻm/đồng ruộng KHÔNG vẽ vạch.
const MARKED_CLASSES = new Set([
    "EXPRESSWAY", "RAMP", "NATIONAL", "ARTERIAL", "COLLECTOR",
    "PROVINCIAL_ROAD", "INDUSTRIAL_ACCESS", "COMMERCIAL", "INTER_VILLAGE",
    "RESIDENTIAL", "LOCAL"
]);
const MEDIAN_CLASSES = new Set(["EXPRESSWAY"]); // median đã chiếm trục giữa

function signature(seg) {
    if (!seg || !MARKED_CLASSES.has(seg.class || "")) return null;
    const w = seg.width || 12;
    if (w < 9) return null;
    const meta = deriveLaneMeta(seg);
    if (meta.lanesPerDir < 1) return null;
    // Cùng nhịp vạch chỉ khi cùng dạng mặt đường + cùng số làn mỗi chiều.
    return `${seg.class}:${meta.lanesPerDir}:${Math.round(w)}`;
}

function segLength(graph, seg) {
    const a = graph.getNode(seg.from), b = graph.getNode(seg.to);
    if (!a || !b) return 0;
    return Math.hypot(b.x - a.x, b.z - a.z);
}

export class RoadMarkingSystem {
    constructor(roadGraph) {
        this.graph = roadGraph;
        this.chainAtFrom = new Map();   // segId -> chainage tại đầu `from`
        this.plans = new Map();         // segId -> plan (cache, suy 1 lần)
        this.rebuild();
    }

    // Chainage chạy qua node bậc 2 (bend) của chuỗi cùng signature.
    // Giao lộ bậc >=3 LÀ ĐIỂM RESET HỢP LỆ: vạch đã bị cắt bởi sàn giao lộ.
    rebuild() {
        this.chainAtFrom.clear();
        this.plans.clear();
        const g = this.graph;
        if (!g || !g.segments || typeof g.neighbors !== "function") return;

        const visited = new Set();
        const walk = (seg, chainFrom) => {
            if (!seg || visited.has(seg.id)) return;
            visited.add(seg.id);
            this.chainAtFrom.set(seg.id, chainFrom);
            const len = segLength(g, seg);
            if (!(len > 0)) return;

            for (const nodeId of [seg.to, seg.from]) {
                const node = g.getNode(nodeId);
                // Chỉ đi thẳng qua bend thật (2 nhánh). Giao lộ >=3 => reset.
                if (!node || (node.connections || []).length !== 2) continue;
                const chainAtNode = nodeId === seg.to ? chainFrom + len : chainFrom;
                for (const edge of g.neighbors(nodeId)) {
                    // RuntimeRoadGraph.neighbors() trả `seg` là ID (string), KHÔNG
                    // phải object segment. Phải resolve qua getSegment() nếu không
                    // phase vạch đứt sẽ reset ở MỌI đoạn (bug đã từng xảy ra).
                    const nbId = edge.seg;
                    if (!nbId || nbId === seg.id || visited.has(nbId)) continue;
                    const nb = typeof nbId === 'string' ? g.getSegment(nbId) : nbId;
                    if (!nb || signature(nb) !== signature(seg)) continue;
                    const nbLen = segLength(g, nb);
                    if (!(nbLen > 0)) continue;
                    const nextFrom = nb.from === nodeId ? chainAtNode : chainAtNode - nbLen;
                    walk(nb, nextFrom);
                }
            }
        };

        for (const seg of g.segments) {
            if (!signature(seg) || visited.has(seg.id)) continue;
            walk(seg, 0);
        }
    }

    // Plan topology-aware cho 1 đoạn, suy từ lanes thật — cache lại.
    plan(seg) {
        const cached = this.plans.get(seg.id);
        if (cached) return cached;
        const cls = seg.class || "";
        const meta = deriveLaneMeta(seg);
        const w = meta.width;
        const plan = { marked: false, solid: [], dash: [], edge: [], cls };

        if (!MARKED_CLASSES.has(cls) || w < 9 || meta.lanesPerDir < 1) {
            this.plans.set(seg.id, plan);
            return plan;
        }
        plan.marked = true;

        // Vạch ranh giới 2 chiều: liền, trừ khi đã có dải phân cách vật lý.
        if (meta.twoWay && !MEDIAN_CLASSES.has(cls)) plan.solid.push(0);

        // Divider giữa các làn CÙNG CHIỀU. laneCenter() tính từ tâm về mép
        // phải, nên lấy trung điểm 2 tâm làn kề nhau rồi nhân ±.
        for (let i = 0; i + 1 < meta.lanesPerDir; i++) {
            const d = (meta.laneCenter(i) + meta.laneCenter(i + 1)) * 0.5;
            if (d > 0.6) { plan.dash.push(d); plan.dash.push(-d); }
        }

        // Vạch lề (edge line) chỉ cho đường lớn có làn rõ ràng.
        if (w >= 12) {
            const e = w * 0.5 - 0.45;
            plan.edge.push(e, -e);
        }
        this.plans.set(seg.id, plan);
        return plan;
    }

    // Có nên bỏ qua toàn bộ marking đoạn này không (sân bến, nội bộ...).
    shouldSkip(seg, p1, p2, insideStationYard) {
        if (!seg) return true;
        if (seg.class === "INTERNAL" || seg.class === "STATION_ACCESS") {
            return !!(insideStationYard && insideStationYard(p1.x, p1.z) &&
                      insideStationYard(p2.x, p2.z));
        }
        return false;
    }

    // Trả danh sách [x0,x1] dash theo chainage liên tục, đã cắt trong [s0,s1].
    dashSpans(segId, s0, s1, dashIndex) {
        const spans = [];
        if (s1 - s0 < DASH_LENGTH) return spans;
        const base = this.chainAtFrom.get(segId) || 0;
        const sideShift = (dashIndex % 2) * (DASH_PERIOD * 0.5);
        let t = s0 + mod(-(base + s0 + sideShift), DASH_PERIOD);
        let guard = 0;
        while (t < s1 - 0.05 && guard++ < 512) {
            const a = Math.max(t, s0);
            const b = Math.min(t + DASH_LENGTH, s1);
            if (b - a >= 0.6) spans.push([a, b]);
            t += DASH_PERIOD;
        }
        return spans;
    }

    // Đẩy quad vào accumulator. `ctx` gồm:
    //   p1x,p1z,p2x,p2z,y1,y2,ux,uz,nx,nz,len,minX,maxX,minZ,maxZ,
    //   trimA,trimB,clipRect,getAcc,lift
        emitSegment(seg, ctx) {
        const plan = this.plan(seg);
        if (!plan.marked) return;

        const len = ctx.len;
        // Trim topology-aware: kh?ng cho v?ch chui v?o v?ng junction.
        const s0 = Math.max(0, ctx.trimA);
        const s1 = Math.min(len, len - ctx.trimB);
        if (s1 - s0 < 1.2) return;

        const {
            p1x, p1z, ux, uz, nx, nz, y1, y2,
            minX, maxX, minZ, maxZ, clipRect, getAcc, lift
        } = ctx;
        const isInsideJunction = ctx.isInsideJunction || null;

        // IMPORTANT: dA1ng ux/uz (vector ????N V??S), khA'ng dA1ng dx/dz (dA?i len).
        // B???n c?c nhA?n dx*x0 => dash ??Y mAct 20 c??a ?`o???n 100m b??< ?`??cy 2000m.
        const quad = (offset, halfW, x0, x1, yOff) => {
            // Phase 3: n?u t?m v?ch n?m trong polygon junction c?ng m?c th? b?.
            if (isInsideJunction) {
                const mx = p1x + ux * ((x0 + x1) * 0.5) + nx * offset;
                const mz = p1z + uz * ((x0 + x1) * 0.5) + nz * offset;
                const my = y1 + (y2 - y1) * (((x0 + x1) * 0.5) / len) + lift;
                if (isInsideJunction(mx, mz, my)) return;
            }
            const c = [
                [p1x + ux * x0 + nx * (offset + halfW), p1z + uz * x0 + nz * (offset + halfW)],
                [p1x + ux * x1 + nx * (offset + halfW), p1z + uz * x1 + nz * (offset + halfW)],
                [p1x + ux * x1 + nx * (offset - halfW), p1z + uz * x1 + nz * (offset - halfW)],
                [p1x + ux * x0 + nx * (offset - halfW), p1z + uz * x0 + nz * (offset - halfW)]
            ];
            const cp = clipRect(c, minX, maxX, minZ, maxZ);
            if (cp.length < 3) return;
            const poly = cp.map(([px, pz]) => {
                const t = Math.max(0, Math.min(1, ((px - p1x) * ux + (pz - p1z) * uz) / len));
                return [px, y1 + (y2 - y1) * t + lift + yOff, pz];
            });
            getAcc("__LINE__").poly(poly);
        };

        // V???ch l??? + v???ch gi??_a: li???n. Gom chung bucket __LINE__ (1 mesh/chunk).
        for (const off of plan.edge) quad(off, EDGE_HALF_W, s0, s1, 0.028);
        for (const off of plan.solid) quad(off, LINE_HALF_W, s0, s1, 0.030);

        // V???ch ?`??ct: phase liA?n t???c, m??-i c???p A?2 chu k??3. Gom __LDASH__.
        const dashAcc = getAcc("__LDASH__");
        for (let i = 0; i < plan.dash.length; i++) {
            const off = plan.dash[i];
            for (const [a, b] of this.dashSpans(seg.id, s0, s1, i)) {
                if (isInsideJunction) {
                    const mx = p1x + ux * ((a + b) * 0.5) + nx * off;
                    const mz = p1z + uz * ((a + b) * 0.5) + nz * off;
                    const my = y1 + (y2 - y1) * (((a + b) * 0.5) / len) + lift;
                    if (isInsideJunction(mx, mz, my)) continue;
                }
                const c = [
                    [p1x + ux * a + nx * (off + LINE_HALF_W), p1z + uz * a + nz * (off + LINE_HALF_W)],
                    [p1x + ux * b + nx * (off + LINE_HALF_W), p1z + uz * b + nz * (off + LINE_HALF_W)],
                    [p1x + ux * b + nx * (off - LINE_HALF_W), p1z + uz * b + nz * (off - LINE_HALF_W)],
                    [p1x + ux * a + nx * (off - LINE_HALF_W), p1z + uz * a + nz * (off - LINE_HALF_W)]
                ];
                const cp = clipRect(c, minX, maxX, minZ, maxZ);
                if (cp.length < 3) continue;
                const poly = cp.map(([px, pz]) => {
                    const t = Math.max(0, Math.min(1, ((px - p1x) * ux + (pz - p1z) * uz) / len));
                    return [px, y1 + (y2 - y1) * t + lift + 0.030, pz];
                });
                dashAcc.poly(poly);
            }
        }
    }
}
