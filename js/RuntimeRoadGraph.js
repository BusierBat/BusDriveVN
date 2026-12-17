import { hypot2 } from "./utils.js";
// js/RuntimeRoadGraph.js
// SOURCE OF TRUTH của road network (rule 56): world render, minimap, NPC
// routing, audit đều đọc từ đây. KHÔNG có bản song song.
// Ngoài API cũ (nodes/segments/routes/pois) có thêm ĐỒ THỊ ĐỒ N HƯỚNG + A*
// (rule 57). Routing phải hiểu node / edge / direction / junction — chọn nhánh
// NGẪU NHIÊN ở ngã ba là cách NPC đi lung tung trong map, không phải lái xe.
// =====================================================================
// LANE / TRAFFIC METADATA (ADDITIVE — không đổi nodes/segments/routes)
// roads.json đã có class/type/width/lanes/twoWay/speed. Thay vì tạo thêm
// 1 file metadata song song (rule 25: không thêm hệ thống song song) và
// thay vì hardcode (rule 26), ta SUY RA ở đây một lần + cache.
// Cả TrafficAI lẫn TrafficManager đều đọc qua getLaneMeta() -> 1 nguồn.
// map_generator.py --traffic-audit (Python) validate đúng công thức này offline.
// =====================================================================
const DEFAULT_SPEED_KMH = {
    EXPRESSWAY: 90, NATIONAL: 70, TUNNEL: 60, ARTERIAL: 50, RAMP: 40,
    COLLECTOR: 40, PROVINCIAL_ROAD: 45, LOCAL: 30, RURAL_LOCAL: 30, ALLEY: 20,
    SERVICE: 25, STATION_ACCESS: 25, INTERNAL: 15,
    // --- Road types mới (Phase 3) ---
    INTER_VILLAGE: 35, INDUSTRIAL_ACCESS: 45, RESIDENTIAL: 25,
    COMMERCIAL: 35, AGRICULTURAL: 25
};
// Không đổi làn / không tấp lề tại đây (rule 11: tôn trọng loại đường)
const NO_LANE_CHANGE = new Set(["TUNNEL", "INTERNAL", "ALLEY", "SERVICE", "STATION_ACCESS", "AGRICULTURAL"]);
const NO_SHOULDER = new Set(["ALLEY", "INTERNAL", "STATION_ACCESS", "AGRICULTURAL"]);
// Mật độ giao thông theo loại đường (rule 14: không spawn đều mọi nơi)
const DENSITY_BY_CLASS = {
    EXPRESSWAY: 1.0, NATIONAL: 1.0, ARTERIAL: 0.9, COLLECTOR: 0.75,
    PROVINCIAL_ROAD: 0.7, LOCAL: 0.6, RURAL_LOCAL: 0.5, TUNNEL: 0.5, RAMP: 0.3,
    SERVICE: 0.15, ALLEY: 0.1, STATION_ACCESS: 0.1, INTERNAL: 0.1,
    // --- Road types mới (Phase 3) ---
    INTER_VILLAGE: 0.55, INDUSTRIAL_ACCESS: 0.65, RESIDENTIAL: 0.45,
    COMMERCIAL: 0.7, AGRICULTURAL: 0.2
};

// Pure: suy metadata làn từ 1 segment (không cần graph).
// laneCenter(t) tính từ MÉT TÂM ĐƯỜNG về phía PHẢI của hướng di chuyển.
//   lane 0 = làn ngoài cùng bên phải (VN đi bên phải) -> t lớn nhất.
export function deriveLaneMeta(seg) {
    if (!seg) return null;
    const cls = seg.class || "";
    const twoWay = seg.twoWay !== false;
    const lanesTotal = Math.max(1, seg.lanes || 1);
    const lanesPerDir = twoWay ? Math.max(1, Math.floor(lanesTotal / 2)) : lanesTotal;
    const effTotal = twoWay ? lanesPerDir * 2 : lanesTotal;
    // Đường hẹp VN vẫn phải đủ 2 chiều: tối thiểu 5.6m -> 2 làn x 2.8m.
    // Mở rộng nhẹ mọi làn (+0.2m mặt đường khi export) nhưng clamp trên vẫn
    // 4.5m như cũ — không biến hẻm/đường nội bộ thành cao tốc.
    const width = Math.max(5.6, seg.width || 12);
    const half = width * 0.5;
    // bề rộng làn:clamp về khoảng hợp lý (đường 10m/2 làn = 5m làn -> vẫn 4.5)
    const laneW = Math.min(4.5, Math.max(2.8, width / effTotal));
    const lane0Center = half - laneW * 0.5;
    const shoulderLateral = half - 1.0;
    const speedKmh = seg.speed || DEFAULT_SPEED_KMH[cls] || 30;
    const isStationRoad = seg.type === "bus_station_road";
    const laneChangeAllowed = lanesPerDir >= 2 && !NO_LANE_CHANGE.has(cls) && !isStationRoad;
    return {
        seg, cls, type: seg.type || "", name: seg.name || "",
        twoWay, lanesTotal, lanesPerDir, effTotal, width, half, laneW,
        lane0Center, shoulderLateral,
        speedKmh, speedMs: speedKmh / 3.6,
        laneChangeAllowed,
        overtakingAllowed: laneChangeAllowed,
        // Chỉ tấp lề khi còn chỗ dịch ra ngoài tâm làn (>=0.5m) — không được
        // dừng giữa làn (rule 10).
        shoulderAllowed: !NO_SHOULDER.has(cls) && !isStationRoad &&
            shoulderLateral >= lane0Center + 0.5,
        density: DENSITY_BY_CLASS[cls] !== undefined ? DENSITY_BY_CLASS[cls] : 0.4,
        // tâm làn tính theo PHẢI tâm đường: làn 0 nằm sát mép phải
        laneCenter(l) {
            const i = Math.min(Math.max(l | 0, 0), this.lanesPerDir - 1);
            return this.half - (i + 0.5) * this.laneW;
        }
    };
}

export class RuntimeRoadGraph {
    constructor(data) {
        this.nodes = [];
        this.segments = [];
        this.routes = [];
        this.pois = [];

        this._nodeMap = new Map();
        this._segMap = new Map();
        this._adj = new Map();
        this._laneMeta = new Map();

        if (data) {
            this.build(data);
        }
    }

    build(data) {
        if (this._laneMeta) this._laneMeta.clear(); else this._laneMeta = new Map();
        this.nodes = data.roads.nodes || [];
        this._nodeMap = new Map(this.nodes.map(n => [n.id, n]));

        this.segments = data.roads.segments || [];
        this._segMap = new Map(this.segments.map(s => [s.id, s]));

        this.routes = data.routes || [];
        this._routeById = new Map(this.routes.map(r => [r.id, r]));

        if (data.stations) {
            this.pois = data.stations.map(s => ({
                id: s.id,
                type: s.type,
                name: s.name,
                position: { x: s.x, y: s.y, z: s.z },
                size: { width: s.w, depth: s.d },
                // stations.json có `rot` (góc quay sân bến, radian) và `bays`
                // (số bến đỗ). Thiếu 2 trường này thì mọi kiểm tra "xe có đang
                // ở trong sân bến không" đều dùng hình chữ nhật KHÔNG XOAY =>
                // đứng ở sân bến xoay 90° vẫn báo là ngoài bến.
                rotation: s.rot || 0,
                bays: s.bays || 0,
                // access_node: node nối bến với đường chính (dùng để route ra bến).
                accessNode: s.access_node || null,
                anchorNode: s.anchor_node || null,
                // stations.json không có trường `buses` (0/78) — `baySlots`
                // mới là vị trí đỗ thật {x,y,z,heading}. Map bug cũ
                // (busBays: s.buses) làm queue bến (setupStationTraffic)
                // không bao giờ có xe -> bến trống lặng.
                busBays: (Array.isArray(s.baySlots) && s.baySlots.length)
                    ? s.baySlots
                    : (Array.isArray(s.buses) ? s.buses : [])
            }));
            // accessPos: toạ độ điểm NỐI bến với đường (access_node, type
            // station_gate) — nằm TRÊN đường, dùng cho decision gate "bến
            // phía trước". POI position là TRUNG TÂM sân (lệch 60-170m khỏi
            // đường) nên không dùng được cho projection forward/lateral.
            for (const p of this.pois) {
                if (!p.busBays || !p.busBays.length) continue;
                const an = p.accessNode ? this._nodeMap.get(p.accessNode) : null;
                const cn = p.anchorNode ? this._nodeMap.get(p.anchorNode) : null;
                const src = (an && Number.isFinite(an.x)) ? an
                    : (cn && Number.isFinite(cn.x)) ? cn : null;
                p.accessPos = src
                    ? { x: src.x, z: src.z }
                    : { x: p.position.x, z: p.position.z };
            }
        }
        this._buildAdjacency();
        this._buildSegGrid();
    }

    // LUOI O segment (cell 256m) - tim doan duong GAN mot diem trong O(1)
    // thay vi quet 10k segment. Khong co cai nay thi NPC khong bao gio spawn:
    // boc ngau nhien tren 10k doan rai khap 500km roi doi xe phai nam trong
    // 100-200m cua nguoi choi => xac suat ~0 (do duoc: 0 xe sau 400 frame).
    _buildSegGrid(cell = 256) {
        this._segCell = cell;
        this._segGrid = new Map();
        for (const s of this.segments) {
            const a = this._nodeMap.get(s.from), b = this._nodeMap.get(s.to);
            if (!a || !b) continue;
            const hw = (s.width || 12) * 0.5;
            const c0x = Math.floor((Math.min(a.x, b.x) - hw) / cell);
            const c1x = Math.floor((Math.max(a.x, b.x) + hw) / cell);
            const c0z = Math.floor((Math.min(a.z, b.z) - hw) / cell);
            const c1z = Math.floor((Math.max(a.z, b.z) + hw) / cell);
            for (let cx = c0x; cx <= c1x; cx++) {
                for (let cz = c0z; cz <= c1z; cz++) {
                    const k = cx + "," + cz;
                    let arr = this._segGrid.get(k);
                    if (!arr) { arr = []; this._segGrid.set(k, arr); }
                    arr.push(s.id);
                }
            }
        }
    }

    // Cac segment nam trong ban kinh r quanh (x,z). accept = loc them.
    segmentsNear(x, z, r = 400, accept = null) {
        if (!this._segGrid) return [];
        const c = this._segCell;
        const r2 = r * r;
        const out = [];
        const seen = new Set();
        const c0x = Math.floor((x - r) / c), c1x = Math.floor((x + r) / c);
        const c0z = Math.floor((z - r) / c), c1z = Math.floor((z + r) / c);
        for (let cx = c0x; cx <= c1x; cx++) {
            for (let cz = c0z; cz <= c1z; cz++) {
                const arr = this._segGrid.get(cx + "," + cz);
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const id = arr[i];
                    if (seen.has(id)) continue;
                    seen.add(id);
                    const s = this._segMap.get(id);
                    if (!s) continue;
                    if (accept && !accept(s)) continue;
                    const a = this._nodeMap.get(s.from), b = this._nodeMap.get(s.to);
                    if (!a || !b) continue;
                    const dx = b.x - a.x, dz = b.z - a.z;
                    const l2 = dx * dx + dz * dz || 1;
                    let t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
                    t = t < 0 ? 0 : t > 1 ? 1 : t;
                    const ex = x - (a.x + dx * t), ez = z - (a.z + dz * t);
                    if (ex * ex + ez * ez <= r2) out.push(s);
                }
            }
        }
        return out;
    }

    // ------------------------------------------------------------ adjacency
    // Mỗi cạnh 2 CHIỀU (xe chạy được cả 2 chiều trên cùng mặt đường).
    // cost = chiều dài * hệ số class: đi ngõ tốn hơn đi QL, nên AI tự bám
    // đường lớn thay vì rẽ vào ngõ cụt ở mỗi ngã ba.
    _buildAdjacency() {
        this._adj.clear();
        for (const n of this.nodes) this._adj.set(n.id, []);
        for (const s of this.segments) {
            const a = this._nodeMap.get(s.from), b = this._nodeMap.get(s.to);
            if (!a || !b) continue;
            const len = hypot2(b.x - a.x, b.z - a.z) || 1;
            const cls = s.class || "";
            const f = cls === "EXPRESSWAY" || cls === "RAMP" ? 0.75
                : cls === "NATIONAL" ? 0.85
                : cls === "ARTERIAL" ? 1.0
                : (cls === "COLLECTOR" || cls === "PROVINCIAL_ROAD") ? 1.25
                : (cls === "LOCAL" || cls === "RURAL_LOCAL") ? 1.9
                : cls === "ALLEY" ? 3.4
                : (cls === "INTERNAL" || cls === "SERVICE" || cls === "STATION_ACCESS") ? 2.6
                : 1.5;
            const cost = len * f;
            const ta = this._adj.get(s.from), tb = this._adj.get(s.to);
            if (ta) ta.push({ seg: s.id, to: s.to, len, cost, w: s.width || 12, cls });
            if (tb) tb.push({ seg: s.id, to: s.from, len, cost, w: s.width || 12, cls });
        }
    }

    // danh sách cạnh đi ra từ 1 node
    neighbors(nodeId) { return this._adj.get(nodeId) || []; }

    // node gần (x,z); accept = hàm lọc (dùng để chỉ chọn node trên đường lớn)
    nearestNode(x, z, accept = null, maxNodes = 1200) {
        let best = null, bestD = Infinity;
        const step = Math.max(1, Math.floor(this.nodes.length / maxNodes));
        for (let i = 0; i < this.nodes.length; i += step) {
            const n = this.nodes[i];
            if (accept && !accept(n)) continue;
            const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
            if (d < bestD) { bestD = d; best = n; }
        }
        return best;
    }

    // node nào CHẠC được tới đích (nằm trong cùng thành phần liên thông)
    canReach(fromId, toId) {
        if (!this._adj.has(fromId) || !this._adj.has(toId)) return false;
        const seen = new Set([fromId]);
        const stack = [fromId];
        while (stack.length) {
            const c = stack.pop();
            if (c === toId) return true;
            for (const e of this._adj.get(c)) {
                if (!seen.has(e.to)) { seen.add(e.to); stack.push(e.to); }
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ A*
    // Đường đi từ `fromId` tới `toId`, trả mảng node id (không gồm fromId).
    // `avoidUturnFrom` = seg vừa đi tới: cấm quay đầu tại ngã (rule 57).
    findPath(fromId, toId, avoidUturnFrom = null) {
        if (fromId === toId) return [];
        if (!this._adj.has(fromId) || !this._adj.has(toId)) return null;
        const goal = this._nodeMap.get(toId);
        if (!goal) return null;
        const h = (n) => hypot2(n.x - goal.x, n.z - goal.z);
        const gScore = new Map([[fromId, 0]]);
        const came = new Map();
        const open = new Set([fromId]);
        const fScore = new Map([[fromId, h(this._nodeMap.get(fromId))]]);
        // Min-heap theo fScore thay cho quét Set O(n)/vòng: đường dài (QL1A/CT01,
        // goi qua nextSegmentToward) tung nảy 73–244ms tren main thread — thay ro
        // khi chay nhanh. Lazy deletion: moi lan cai thien gScore thi push ban sao;
        // ban cu bi bo qua khi pop vi node da roi khoi open.
        const heap = [[fScore.get(fromId), fromId]];
        const heapPush = (f, id) => {
            heap.push([f, id]);
            let c = heap.length - 1;
            while (c > 0) {
                const p = (c - 1) >> 1;
                if (heap[p][0] <= heap[c][0]) break;
                const t = heap[p]; heap[p] = heap[c]; heap[c] = t;
                c = p;
            }
        };
        const heapPop = () => {
            const top = heap[0];
            const last = heap.pop();
            if (heap.length > 0) {
                heap[0] = last;
                let p = 0;
                for (;;) {
                    const l = p * 2 + 1, r = l + 1;
                    let s = p;
                    if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
                    if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
                    if (s === p) break;
                    const t = heap[s]; heap[s] = heap[p]; heap[p] = t;
                    p = s;
                }
            }
            return top;
        };
        let guard = 0;
        while (heap.length > 0 && guard++ < 40000) {
            const cur = heapPop()[1];
            if (!open.has(cur)) continue;   // bản sao cũ đã xử lý (lazy deletion)
            if (cur === toId) {
                const out = [];
                let k = cur;
                while (k !== undefined && k !== fromId) { out.push(k); k = came.get(k); }
                return out.reverse();
            }
            open.delete(cur);
            const gc = gScore.get(cur) || 0;
            const outs = this._adj.get(cur);
            for (let i = 0; i < outs.length; i++) {
                const e = outs[i];
                // `fromId` là node ĐẦU ĐOẠN ĐANG ĐI (TrafficAI._curNodeId trả
                // seg.to / seg.from tuỳ direction). Cạnh quay đầu từ node đó
                // có `to = node đầu kia`, KHÔNG bằng fromId, nên filter cũ
                // (`e.to === fromId && ...`) vô dụng: findPath trả đúng đoạn
                // đang đi (đã đo 413m quay đầu). Chặn theo seg id là đủ —
                // mọi cạnh dùng lại seg này từ node hiện tại đều là U-turn.
                if (avoidUturnFrom && e.seg === avoidUturnFrom) continue;
                const ng = gc + e.cost;
                if (gScore.has(e.to) && gScore.get(e.to) <= ng) continue;
                came.set(e.to, cur);
                gScore.set(e.to, ng);
                const nf = ng + h(this._nodeMap.get(e.to));
                fScore.set(e.to, nf);
                open.add(e.to);
                heapPush(nf, e.to);
            }
        }
        return null;
    }

    // Nhánh đi tiếp tại node theo hướng về đích (rule 57).
    nextSegmentToward(nodeId, goalId, fromSegId) {
        if (!goalId || goalId === nodeId) return null;
        const outs = this._adj.get(nodeId);
        if (!outs || !outs.length) return null;
        const path = this.findPath(nodeId, goalId, fromSegId);
        if (path && path.length) {
            const nx = path[0];
            // Chỉ nhận cạnh KHÔNG phải đoạn đang đi. Fallback cũ "nếu không
            // tìm thấy thì lấy cạnh mọi thế" chính là cửa hậu cho U-turn —
            // bỏ nó, rơi xuống nhánh chọn nhánh rẻ nhất bên dưới (đã chặn
            // fromSegId) thay vì quay đầu.
            for (const c of outs) if (c.to === nx && c.seg !== fromSegId) return c.seg;
        }
        // Không có path (đích bị cắt khỏi thành phần này) -> đi nhánh RẺ nhất
        // để bám đường lớn, tuyệt đối không U-turn tại ngã ba.
        let best = null;
        for (const c of outs) {
            if (c.seg === fromSegId) continue;
            if (!best || c.cost / (c.len || 1) < best.cost / (best.len || 1)) best = c;
        }
        return best ? best.seg : null;
    }

    getNode(id) { return this._nodeMap.get(id); }
    getSegment(id) { return this._segMap.get(id); }

    // Lane metadata (additive, cache). Trả về null nếu không có dữ liệu -> caller tự suy ra.
    getLaneMeta(segOrId) {
        const seg = typeof segOrId === 'string' ? this.getSegment(segOrId) : segOrId;
        if (!seg) return null;
        const id = typeof segOrId === 'string' ? segOrId : seg.id;
        let meta = this._laneMeta.get(id);
        if (!meta) {
            meta = deriveLaneMeta(seg);
            this._laneMeta.set(id, meta);
        }
        return meta;
    }

    // Tâm làn (mét, tính từ TÂM ĐƯỜNG về PHẢI theo hướng di chuyển).
    // lane 0 = làn ngoài cùng bên phải (VN đi bên phải).
    // Trùng công thức với deriveLaneMeta().laneCenter() -> map_generator.py --traffic-audit
    // validate parity offline, không có nguồn thứ 2.
    static laneCenterOf(segOrMeta, laneIndex) {
        const meta = segOrMeta && typeof segOrMeta.laneCenter === "function"
            ? segOrMeta : deriveLaneMeta(segOrMeta);
        if (!meta) return 1.75;
        return meta.laneCenter(laneIndex);
    }

    getSegmentsAtNode(nodeId) {
        const node = this.getNode(nodeId);
        if (!node) return [];
        return (node.connections || []).map(id => this.getSegment(id)).filter(Boolean);
    }

    /** Lấy waypoint theo id tuyến. Không truyền id → routes[0] (API cũ).
     *
     * CHUẨN HOÁ: mảng trả về LUÔN có thứ tự Phú Yên → bến. route chiều ngược
     * trong routes.json lưu node đã đảo; nếu trả nguyên, TravelClock ('north'
     * = index 0), minimap và NPC sẽ xuất phát ở bến thay vì Phú Yên. */
    getRouteWaypoints(routeId = null) {
        if (this.routes.length === 0) return [];
        const route = (routeId && this._routeById.get(routeId)) || this.routes[0];
        const legacyReverse = !route.direction && /reverse$/.test(route.id || "");
        const nodes = (route.direction === "south" || legacyReverse)
            ? [...(route.nodes || [])].reverse() : (route.nodes || []);
        return nodes.map(id => {
            const node = this.getNode(id);
            return node ? { id: node.id, x: node.x, y: node.y, z: node.z } : null;
        }).filter(Boolean);
    }

    /** Metadata để HUD/menu hiển thị đúng tên tuyến đang chọn. */
    getRouteInfo(routeId = null) {
        const route = (routeId && this._routeById.get(routeId)) || this.routes[0];
        if (!route) return null;
        return { id: route.id, name: route.name || "", direction: route.direction || "", length: route.length || 0 };
    }

    getMinimapData(routeId = null) {
        return {
            segments: this.segments.map(s => {
                const f = this.getNode(s.from);
                const t = this.getNode(s.to);
                if (!f || !t) return null;
                // Giữ `class` để ui.js phân biệt QL/cao tốc với đường nhỏ
                // (ném đi thì lớp vẽ đường lớn là dead code).
                return {
                    from: { x: f.x, z: f.z }, to: { x: t.x, z: t.z }, class: s.class,
                    y: ((Number.isFinite(f.y) ? f.y : 0) + (Number.isFinite(t.y) ? t.y : 0)) * 0.5,
                    level: s.class === "TUNNEL" ? -1 : (s.bridge || s.structure === "bridge" ? 1 : 0),
                    name: s.name || null,
                    section: s.section || null
                };
            }).filter(Boolean),
            route: this.getRouteWaypoints(routeId).map(w => ({ x: w.x, z: w.z })),
            pois: this.pois.map(p => ({
                x: p.position.x,
                z: p.position.z,
                type: p.type,
                name: p.name
            }))
        };
    }

    getSpawnPoint() {
        // Spawn tại Bến xe Nam Tuy Hòa
        if (this.pois.length > 0) {
            const st = this.pois[0];
            return { x: st.position.x + 50, y: st.position.y + 0.5, z: st.position.z + 50, heading: 0 };
        }
        if (this.nodes.length > 0) {
            const firstNode = this.nodes[0];
            return { x: firstNode.x, y: firstNode.y + 0.5, z: firstNode.z, heading: 0 };
        }
        return { x: 0, y: 10, z: 0, heading: 0 };
    }
}
