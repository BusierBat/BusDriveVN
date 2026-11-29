// js/TravelClock.js
// =====================================================================
// ĐỒNG HỒ DUY NHẤT CỦA GAME — THỜI GIAN = QUÃNG ĐƯỜNG / TỐC ĐỘ.
//
// T = D / V. D không gõ tay: lấy từ waypoint tuyến trong generated/maps.
// V mặc định 90 km/h, người chơi đổi được ở Settings hoặc console `speed`.
// Mỗi tick chỉ cộng đúng số phút xe actually đi được:
//
//     dtGame = (stepM / 1000) / vKmh * 60
//
// Xe đứng (stepM = 0) → đồng hồ ĐỨNG. Không có "0.9 phút / giây thực",
// không có "1 phút / giây đứng bến", không có timeScale tự chạy song song.
// Dừng bến/giao lộ chỉ cộng MỘT LẦN khi rời đi, suy từ dữ liệu bến (số bay).
//
// Module này là NGUỒN THỜI GIAN DUY NHẤT. LightingSystem đọc getGameTime()
// qua setTravelClock(), không tự tick TimeSystem khi đã có clock này.
// =====================================================================

import { hypot2 } from "./utils.js";

// Giữ các export cũ để không phá caller/test ngoài repo (giá trị đã đổi nghĩa).
export const REF_SPEED_KMH = 90;
export const BASE_SCALE = 1;
export const CLIMB_K = 0.055;
export const DESCEND_K = 0.018;
export const OFFROAD_FACTOR = 0.35;
export const OFFROAD_KMH = 25;
export const CONGEST_KMH = 5;
export const CONGEST_MIN_PER_S = 0;
export const JUNCTION_DWELL_S = {
    EXPRESSWAY: 6, TUNNEL: 4, RAMP: 3,
    NATIONAL: 14, PROVINCIAL_ROAD: 12, ARTERIAL: 16, COLLECTOR: 14,
    INTER_VILLAGE: 9, INDUSTRIAL_ACCESS: 8, COMMERCIAL: 18,
    LOCAL: 10, RURAL_LOCAL: 8, RESIDENTIAL: 12,
    STATION_ACCESS: 4, SERVICE: 8, ALLEY: 6, INTERNAL: 4,
    AGRICULTURAL: 8, OFFROAD: 4
};
export const STATION_MIN_PER_S = 0;
export const STATION_DEPART_MIN_PER_BAY = 0.35;
export const STATION_BASE_DEPART_MIN = 2.0;
export const JUNCTION_HIT_R = 16;

export const DEFAULT_PLANNED_SPEED_KMH = 90;
const MIN_PLANNED_KMH = 40;
const MAX_PLANNED_KMH = 140;
const SPEED_EMA_TAU = 1.2;
const GRADE_SAMPLE_M = 14;
const TELEPORT_M = 60;
const ROUTE_SCAN_S = 0.4;
// Thời gian đứng tối thiểu để coi là đã phục vụ xong (giây thực).
const STATION_MIN_HOLD_S = 2;
// Nhích ra rồi vào lại cùng một bến trong thời gian này KHÔNG tính chuyến mới
// (trước đây phí rời bến bị charge lại mỗi lần lọt qua mép POI).
const STATION_REVISIT_COOLDOWN_S = 90;

// Chỉ những POI thật sự làm xe ghé/dừng; bảng hiệu dẫn đường không tính.
const DWELL_POI = new Set([
    "BUS_STATION", "MAJOR_BUS_TERMINAL", "BUS_STOP",
    "REST_AREA", "FUEL_STATION", "TOLL"
]);
// `hierarchy` trong roads.json đã xếp hạng sẵn (1 = cao tốc, 5 = ngõ).
const CLASS_RANK = {
    EXPRESSWAY: 1, TUNNEL: 1, NATIONAL: 2, RAMP: 2,
    ARTERIAL: 3, INDUSTRIAL_ACCESS: 3,
    COLLECTOR: 4, PROVINCIAL_ROAD: 4, INTER_VILLAGE: 4, COMMERCIAL: 4,
    LOCAL: 4, RURAL_LOCAL: 4,
    ALLEY: 5, SERVICE: 5, STATION_ACCESS: 5, INTERNAL: 5, AGRICULTURAL: 5
};

function clampValue(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}
function tripNum(v, def = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
}
function tripInt(v) { return Math.max(0, Math.round(tripNum(v, 0))); }

export class TravelClock {
    /**
     * @param {object} o
     * @param {import("./RuntimeRoadGraph.js").RuntimeRoadGraph} o.roadGraph
     * @param {(x:number,z:number)=>number} o.getHeight
     * @param {number} o.initialMinutes giờ xuất bến (phút từ 00:00) — 18:00
     * @param {number} o.plannedSpeedKmh V dùng cho ETA và làm mốc timeScale
     * @param {string} o.direction 'north' | 'south'
     */
    constructor({
        roadGraph, getHeight, initialMinutes = 18 * 60,
        plannedSpeedKmh = DEFAULT_PLANNED_SPEED_KMH, direction = "north",
        routeWaypoints = null
    } = {}) {
        this.graph = roadGraph || null;
        this.getHeight = typeof getHeight === "function" ? getHeight : null;
        this.initialMinutes = initialMinutes;
        this.plannedSpeedKmh = clampValue(
            Number(plannedSpeedKmh) || DEFAULT_PLANNED_SPEED_KMH,
            MIN_PLANNED_KMH, MAX_PLANNED_KMH);
        this.direction = direction === "south" ? "south" : "north";

        this._route = [];
        this._routeCum = null;
        this._routeLengthM = 0;
        const waypoints = routeWaypoints ||
            (this.graph && this.graph.getRouteWaypoints?.()) || [];
        this._buildRoute(waypoints);

        this._buildJunctionIndex();
        this.reset();
    }

    /** D được SUY từ waypoint của tuyến, không đọc số hard-code. */
    _buildRoute(waypoints) {
        if (!waypoints || waypoints.length < 2) return;
        const cum = new Float64Array(waypoints.length);
        for (let i = 1; i < waypoints.length; i++) {
            const a = waypoints[i - 1], b = waypoints[i];
            cum[i] = cum[i - 1] + hypot2(b.x - a.x, b.z - a.z);
        }
        this._route = waypoints;
        this._routeCum = cum;
        this._routeLengthM = cum[cum.length - 1];
        // north = Phú Yên → bến (đi từ waypoint đầu). south = bến → Phú Yên.
        this._routeIndex = this.direction === "north" ? 0 : waypoints.length - 1;
    }

    reset() {
        this.distanceM = 0;
        this.realSeconds = 0;
        this.elapsedMinutes = 0;
        this.gameMinutes = 0;          // alias cho caller/test cũ
        this.startMinutes = this.initialMinutes;
        this.junctionsPassed = 0;
        this.stationsServed = 0;
        this.timeScale = 0;            // chỉ để HUD: v thực / V 계획, đã EMA
        this.roadClass = "OFFROAD";
        this.designKmh = OFFROAD_KMH;
        this.gradePct = 0;
        this.achieveRatio = 0;
        this.dwellReason = "";
        this._hasLast = false;
        this._lastX = 0; this._lastZ = 0; this._lastY = 0;
        this._gradeAccY = 0; this._gradeAccDist = 0; this._gradeEma = 0;
        this._speedEma = 0;
        this._speedEmaKmh = 0;
        this._prevNodeId = null;
        this._hitCooldown = 0;
        this._inStation = null;        // { id, heldS, bays, charged }
        this._stationServedAt = new Map();  // id bến -> realSeconds lúc charge
        this._routeTimer = 0;
        if (this._route.length) {
            this._routeIndex = this.direction === "north" ? 0 : this._route.length - 1;
        }
    }

    /** Giờ tuyệt đối (có thể > 1440 để hack qua 00:00). */
    getGameTime() { return this.startMinutes + this.elapsedMinutes; }
    getRouteLengthM() { return this._routeLengthM; }
    getPlannedSpeedKmh() { return this.plannedSpeedKmh; }
    getRouteIndex() { return this._routeIndex; }

    /**
     * Khôi phục tiến độ từ snapshot localStorage. Dùng cho F5/reload: giữ
     * đúng giờ tuyệt đối, quãng đường, waypoint tuyến và số bến đã phục vụ.
     * Reset các bộ nhớ tạm (độ dốc EMA/junction cooldown/bến đang đỗ) để xe
     * không bị cộng nhầm phút dừng ngay sau khi resume.
     */
    restoreProgress(s) {
        if (!s || !Number.isFinite(s.absoluteMinutes) ||
            !Number.isFinite(s.elapsedMinutes)) return false;
        const elapsed = Math.max(0, s.elapsedMinutes);
        this.elapsedMinutes = elapsed;
        this.gameMinutes = elapsed;
        this.startMinutes = s.absoluteMinutes - elapsed;
        this.distanceM = Math.max(0, tripNum(s.distanceM, 0));
        this.realSeconds = Math.max(0, tripNum(s.realSeconds, 0));
        this.junctionsPassed = tripInt(s.junctionsPassed);
        this.stationsServed = tripInt(s.stationsServed);
        if (this._route.length && Number.isFinite(s.routeIndex)) {
            this._routeIndex = Math.min(this._route.length - 1,
                Math.max(0, tripInt(s.routeIndex)));
        }
        this._hasLast = false;
        this._lastX = 0; this._lastZ = 0; this._lastY = 0;
        this._inStation = null;
        this._stationServedAt?.clear();
        this._prevNodeId = null;
        this._hitCooldown = 0;
        this._routeTimer = 0;
        this.timeScale = 0;
        this._gradeAccY = 0; this._gradeAccDist = 0; this._gradeEma = 0;
        this.gradePct = 0;
        this._speedEma = 0; this._speedEmaKmh = 0;
        return true;
    }

    setPlannedSpeedKmh(kmh) {
        const v = Number(kmh);
        if (!Number.isFinite(v)) return this.plannedSpeedKmh;
        this.plannedSpeedKmh = clampValue(v, MIN_PLANNED_KMH, MAX_PLANNED_KMH);
        return this.plannedSpeedKmh;
    }

    setDirection(dir) {
        if (dir !== "north" && dir !== "south") return;
        if (dir === this.direction) return;
        this.direction = dir;
        // Đổi chiều là chuyến mới: cooldown bến/giao lộ cũ không được dính sang.
        this._stationServedAt?.clear();
        this._inStation = null;
        this._prevNodeId = null;
        this._hitCooldown = 0;
        if (this._route.length) {
            this._routeIndex = dir === "north" ? 0 : this._route.length - 1;
            this._routeTimer = 0;
        }
    }

    /** Console `time HH/MM`: đổi mốc giờ nhưng GIỮ nguyên elapsed đã đi. */
    setGameTime(minutes) {
        const m = Number(minutes);
        if (!Number.isFinite(m)) return;
        this.startMinutes = m - this.elapsedMinutes;
    }

    /** API cũ: cộng phút dừng đỗ (không dùng cho tick thường). */
    addGameMinutes(minutes) {
        if (!Number.isFinite(minutes)) return;
        this.elapsedMinutes += minutes;
        this.gameMinutes = this.elapsedMinutes;
    }

    /**
     * ETA = GIỜ HIỆN TẠI + quãng đường CÒN LẠI / V kế hoạch.
     * `remainingKm` trên HUD và ETA PHẢI cùng nguồn: tiến độ tuyến. Dùng
     * odometer `distanceM` ở đây từng làm ETA đi LÙI khi xe lòng vòng / rẽ
     * nhầm rồi quay lại đúng chỗ (vị trí không đổi nhưng quãng đường tăng).
     * Odometer vẫn giữ trong stats cho mục đích thống kê.
     */
    getETA() {
        const remainM = this.getRemainingM();
        const hours = (remainM / 1000) / this.plannedSpeedKmh;
        return this.getGameTime() + hours * 60;
    }

    getRemainingM() {
        if (!this._routeCum || !this._route.length) return 0;
        const cum = this._routeCum[this._routeIndex];
        return this.direction === "north"
            ? Math.max(0, this._routeLengthM - cum)
            : Math.max(0, cum);
    }

    /**
     * Lưới CHỈ chứa nút giao (bậc >= 3) — tra cứu O(1), không quét 8k node.
     * Đây là chỉ mục nội bộ, dữ liệu gốc vẫn là graph.nodes/segments.
     */
    _buildJunctionIndex(cell = 256) {
        this._jcell = cell;
        this._jgrid = new Map();
        this._jdeg = new Map();
        this._nodeClass = new Map();
        if (!this.graph) return;
        const deg = new Map();
        for (const s of this.graph.segments) {
            deg.set(s.from, (deg.get(s.from) || 0) + 1);
            deg.set(s.to, (deg.get(s.to) || 0) + 1);
            const rank = -(Number(s.hierarchy) || CLASS_RANK[s.class] || 4);
            const a = this._nodeClass.get(s.from), b = this._nodeClass.get(s.to);
            if (a === undefined || rank > a) this._nodeClass.set(s.from, rank);
            if (b === undefined || rank > b) this._nodeClass.set(s.to, rank);
        }
        for (const [nid, d] of deg) {
            this._jdeg.set(nid, d);
            if (d < 3) continue;
            const n = this.graph.getNode(nid);
            if (!n) continue;
            const k = Math.floor(n.x / cell) + "," + Math.floor(n.z / cell);
            let arr = this._jgrid.get(k);
            if (!arr) { arr = []; this._jgrid.set(k, arr); }
            arr.push(nid);
        }
    }

    _nearestSegment(x, z, r) {
        if (!this.graph || !this.graph.segmentsNear) return null;
        const list = this.graph.segmentsNear(x, z, r);
        let best = null, bestD = Infinity;
        for (const s of list) {
            const a = this.graph.getNode(s.from), b = this.graph.getNode(s.to);
            if (!a || !b) continue;
            const dx = b.x - a.x, dz = b.z - a.z;
            const l2 = dx * dx + dz * dz || 1;
            let t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = x - (a.x + dx * t), ez = z - (a.z + dz * t);
            const d2 = ex * ex + ez * ez;
            if (d2 < bestD) {
                bestD = d2;
                const ay = (a.y !== undefined ? a.y : 0);
                const by = (b.y !== undefined ? b.y : 0);
                best = { seg: s, dist: Math.sqrt(d2), roadY: ay + (by - ay) * t };
            }
        }
        return best;
    }

    _nearestJunction(x, z, r) {
        if (!this._jgrid) return null;
        const c = this._jcell, r2 = r * r;
        const c0x = Math.floor((x - r) / c), c1x = Math.floor((x + r) / c);
        const c0z = Math.floor((z - r) / c), c1z = Math.floor((z + r) / c);
        let best = null, bestD = Infinity;
        for (let cx = c0x; cx <= c1x; cx++) {
            for (let cz = c0z; cz <= c1z; cz++) {
                const arr = this._jgrid.get(cx + "," + cz);
                if (!arr) continue;
                for (let i = 0; i < arr.length; i++) {
                    const nid = arr[i];
                    const n = this.graph.getNode(nid);
                    if (!n) continue;
                    const d2 = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
                    if (d2 < bestD) { bestD = d2; best = { id: nid, dist: Math.sqrt(d2) }; }
                }
            }
        }
        return bestD <= r2 ? best : null;
    }

    _insidePoi(poi, x, z) {
        const dx = x - poi.position.x, dz = z - poi.position.z;
        const hw = Math.max(6, (poi.size?.width || 20) * 0.5);
        const hd = Math.max(6, (poi.size?.depth || 20) * 0.5);
        const rot = poi.rotation || 0;
        const c = Math.cos(-rot), s = Math.sin(-rot);
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        return Math.abs(lx) <= hw + 6 && Math.abs(lz) <= hd + 6;
    }

    _findStation(x, z) {
        const pois = this.graph?.pois;
        if (!pois || !pois.length) return null;
        if (!this._stationIdx) {
            this._stationIdx = [];
            for (const p of pois) {
                if (!DWELL_POI.has(p.type)) continue;
                this._stationIdx.push({
                    id: p.id, type: p.type, name: p.name,
                    position: p.position, size: p.size, rotation: p.rotation,
                    busBays: p.busBays, bays: p.bays
                });
            }
        }
        for (const p of this._stationIdx) {
            if (this._insidePoi(p, x, z)) return p;
        }
        return null;
    }

    /** Waypoint gần nhất trên tuyến — chỉ quét vài trăm ms/lần, không mỗi tick. */
    _updateRouteProgress(x, z, dt) {
        if (!this._route.length) return;
        this._routeTimer -= dt;
        if (this._routeTimer > 0) return;
        this._routeTimer = ROUTE_SCAN_S;
        let bestI = this._routeIndex, bestD = Infinity;
        for (let i = 0; i < this._route.length; i++) {
            const w = this._route[i];
            const d2 = (w.x - x) * (w.x - x) + (w.z - z) * (w.z - z);
            if (d2 < bestD) { bestD = d2; bestI = i; }
        }
        this._routeIndex = bestI;
    }

    /**
     * Cập nhật 1 tick — ĐỒNG HỒ DUY NHẤT.
     * @param {number} dt giây thực (fixed step 1/30 từ main)
     * @param {{x:number,z:number,speedKmh:number}} ctx
     * @returns {{timeScale:number, delayMinutes:number}}
     */
    update(dt, ctx) {
        if (!dt || !ctx || !Number.isFinite(dt)) {
            return { timeScale: this.timeScale, delayMinutes: 0 };
        }
        this.realSeconds += dt;
        const x = ctx.x, z = ctx.z;
        const speedKmh = Math.abs(ctx.speedKmh || 0);
        let delayMinutes = 0;

        // ---- Loại đường / cao độ mặt đường (cho stats + độ dốc) ----
        const near = this._nearestSegment(x, z, 26);
        const onRoad = !!(near && near.dist <= (near.seg.width || 12) * 0.5 + 6);
        let y;
        if (onRoad) {
            this.roadClass = near.seg.class || "LOCAL";
            const meta = this.graph ? this.graph.getLaneMeta(near.seg) : null;
            this.designKmh = (meta && meta.speedKmh) || OFFROAD_KMH;
            y = near.roadY;
        } else {
            this.roadClass = "OFFROAD";
            this.designKmh = OFFROAD_KMH;
            y = this.getHeight ? this.getHeight(x, z) : 0;
        }

        // ---- Quãng đường thật (m); bước teleport/spawn không tính ----
        let stepM = 0;
        if (this._hasLast) {
            stepM = hypot2(x - this._lastX, z - this._lastZ);
            if (stepM < 0.02) stepM = 0;
            else if (stepM > TELEPORT_M) stepM = 0;
        }
        this._hasLast = true;
        this._lastX = x; this._lastZ = z; this._lastY = y;
        this.distanceM += stepM;

        // ---- Độ dốc mặt đường (EMA, lấy mẫu mỗi 14m) ----
        if (this._gradeAccDist >= GRADE_SAMPLE_M) {
            const raw = (y - this._gradeAccY) / Math.max(1e-3, this._gradeAccDist);
            const a = Math.min(1, this._gradeAccDist / 40);
            this._gradeEma = this._gradeEma * (1 - a) + raw * a;
            this._gradeAccY = y;
            this._gradeAccDist = 0;
        } else {
            this._gradeAccDist += stepM;
        }
        this.gradePct = this._gradeEma * 100;

        // ---- T = D / V. V là tốc độ THỰT, không phải hệ số nhân ----
        // speedKmh = 0 mà vẫn dịch chuyển (rung physics) → dùng V kế hoạch
        // để không chia cho 0. Đứng yên thật (stepM = 0) → không cộng phút.
        let vKmh = speedKmh;
        if (vKmh < 0.5) vKmh = this.plannedSpeedKmh;
        vKmh = clampValue(vKmh, 1, 200);
        if (stepM > 0) {
            this.elapsedMinutes += (stepM / 1000) / vKmh * 60;
        }

        // timeScale chỉ là TỈ LỆ tốc độ thực / V để HUD đọc, đã EMA cho mượt.
        const aS = Math.min(1, dt / SPEED_EMA_TAU);
        this._speedEmaKmh = this._speedEmaKmh * (1 - aS) + speedKmh * aS;
        const targetScale = stepM > 0
            ? clampValue(this._speedEmaKmh / this.plannedSpeedKmh, 0, 3)
            : 0;
        this.timeScale += (targetScale - this.timeScale) * Math.min(1, dt / SPEED_EMA_TAU);
        this._speedEma = this._speedEmaKmh / Math.max(5, this.designKmh);
        this.achieveRatio = this._speedEma;

        // ---- Giao lộ: cộng MỘT LẦN khi qua nút, có cooldown ----
        this._hitCooldown = Math.max(0, this._hitCooldown - dt);
        const jn = this._nearestJunction(x, z, JUNCTION_HIT_R);
        let reason = "";
        if (jn && jn.id !== this._prevNodeId && this._hitCooldown <= 0) {
            const rank = this._nodeClass.get(jn.id) ?? -CLASS_RANK.LOCAL;
            let cls = "LOCAL";
            for (const k in CLASS_RANK) {
                if (CLASS_RANK[k] === -rank) { cls = k; break; }
            }
            const dwellS = JUNCTION_DWELL_S[cls] ?? JUNCTION_DWELL_S.LOCAL;
            const deg = this._jdeg.get(jn.id) || 3;
            const busy = Math.min(2.2, 1 + (deg - 3) * 0.3);
            delayMinutes += (dwellS * busy) / 60;
            this.junctionsPassed++;
            reason = `giao lộ ${cls.toLowerCase()} (${deg} nhánh)`;
            this._hitCooldown = 1.0;
        }
        if (jn) this._prevNodeId = jn.id;

        // ---- Bến: cộng phút dừng MỘT LẦN lúc rời bến, không lặp 12s ----
        const station = this._findStation(x, z);
        const stopped = speedKmh < CONGEST_KMH;
        if (station) {
            const lastServed = this._stationServedAt.get(station.id);
            const revisit = lastServed !== undefined &&
                this.realSeconds - lastServed < STATION_REVISIT_COOLDOWN_S;
            if (!this._inStation || this._inStation.id !== station.id) {
                // Ra vào lại cùng bến trong ngưỡng cooldown KHÔNG phải chuyến mới.
                // Đánh dấu NGAY LÚC VÀO: vào 1s rồi ra rồi vào lại cũng không
                // được tính thêm chuyến (trước đây chỉ set lúc charge).
                if (!revisit) {
                    this.stationsServed++;
                    this._stationServedAt.set(station.id, this.realSeconds);
                }
                const bays = Math.max(1, station.busBays?.length || station.bays || 1);
                this._inStation = { id: station.id, heldS: 0, bays, charged: revisit };
            }
            const visit = this._inStation;
            if (stopped) visit.heldS += dt;
            // Chỉ "phục vụ xong" sau khi đứng đủ theo quy mô bến.
            if (visit.heldS >= STATION_MIN_HOLD_S) {
                reason = `đứng tại ${station.name || station.id} (${visit.bays} bến)`;
            }
        } else if (this._inStation) {
            const visit = this._inStation;
            if (!visit.charged && visit.heldS >= STATION_MIN_HOLD_S) {
                delayMinutes += STATION_BASE_DEPART_MIN +
                    STATION_DEPART_MIN_PER_BAY * visit.bays;
                this._stationServedAt.set(visit.id, this.realSeconds);
                visit.charged = true;
                reason = `rời bến (${visit.bays} bến)`;
            }
            this._inStation = null;
        }

        // ---- Cập nhật tiến độ tuyến để ETA biết còn bao nhiêu km ----
        this._updateRouteProgress(x, z, dt);

        this.elapsedMinutes += delayMinutes;
        this.gameMinutes = this.elapsedMinutes;
        this.dwellReason = reason;
        return { timeScale: this.timeScale, delayMinutes };
    }

    getStats() {
        const realH = this.realSeconds / 3600;
        const gameH = this.elapsedMinutes / 60;
        return {
            distanceKm: this.distanceM / 1000,
            elapsedRealS: this.realSeconds,
            gameMinutes: this.elapsedMinutes,
            avgKmh: realH > 1e-6 ? (this.distanceM / 1000) / realH : 0,
            gameAvgKmh: gameH > 1e-6 ? (this.distanceM / 1000) / gameH : 0,
            timeScale: this.timeScale,
            roadClass: this.roadClass,
            designKmh: this.designKmh,
            gradePct: this.gradePct,
            achieveRatio: this.achieveRatio,
            junctionsPassed: this.junctionsPassed,
            stationsServed: this.stationsServed,
            dwellReason: this.dwellReason,
            routeKm: this._routeLengthM / 1000,
            remainingKm: this.getRemainingM() / 1000,
            plannedSpeedKmh: this.plannedSpeedKmh,
            etaMinutes: this.getETA()
        };
    }
}

// 0 phút/giây đứng bến: thời gian chỉ trôi theo quãng đường + dừng một lần.
