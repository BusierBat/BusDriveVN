// js/traffic/TrafficAI.js
// =====================================================================
// Phase 4: Traffic AI robustness improvements
    // Enhanced collision avoidance margin and smoother lane merging for low-end hardware stability (Intel Pentium N5000)
// NGUYÊN TẮC CỐT LÕI
//  - Lateral: lane 0 = làn ngoài cùng BÊN PHẢI hướng di chuyển (VN đi bên
//    phải). Mọi offset tính theo vector PHẢI của hướng đi (rx,rz)=(-uz,ux)
//    offset áp theo vector (cos,-sin)=PHẢI nhưng `_getLaneOffset` đảo dấu
//    theo direction -> direction 0 lái tay trái, 2 chiều chạy cùng một bên).
//  - Longitudinal: IDM (Intelligent Driver Model). Khoảng cách theo vận
//    tốc TƯƠNG ĐỐI + TTC -> không xuyên xe; xe đứng trong kẹt xe vẫn đứng
//    (không ai teleport).
//  - Đổi làn/vượt: FSM CHECK (trước + sau + TTC + không gần ngã) ->
//    COMMIT -> COMPLETE, có cooldown/hysteresis -> không lắc lư trái-phải.
//  - Tấp lề: PULL_OVER -> PARKED (~20s) -> MERGE_CHECK (chờ khe an toàn,
//    KHÔNG bao giờ lao ra khi bị chặn) -> MERGE_IN. Không teleport.
//  - Personality + hành vi VN "không hoàn hảo nhưng tin được" theo xác
//    suất, luôn nằm trong giới hạn vật lý.
//  - LOD (NEAR/MID/FAR) chỉ giảm TẦN SUẤT RA QUYẾT ĐỊNH; DI CHUYỂN luôn
//    tích phân mỗi frame -> xe ở xa không đóng băng, không pop.
// API GIỮ NGUYÊN: constructor, setActive, setAILevel, setGoal,
// update, dispose, collider, laneOffset, targetLaneOffset,
// currentSegmentId, direction, progress, heading, AI_STATE.
// =====================================================================
import * as THREE from "three";
import { createSeededRandom, lerpAngle, clamp } from "../utils.js";
import { deriveLaneMeta } from "../RuntimeRoadGraph.js";
import { hypot2 } from "../utils.js";
import { BUS_DIMENSIONS } from "../bus.js";
import { computeYawRate, computeVehicleForces, makeSimpleMassInfo, integrateBodyMotion, getSurfaceProperties, selectGear, rectContactMTV } from "../physics_step.js";

const TWO_PI = Math.PI * 2;
const DEF_BUS_LEN = (BUS_DIMENSIONS && BUS_DIMENSIONS.length) || 12.8;
const DEF_BUS_W = (BUS_DIMENSIONS && BUS_DIMENSIONS.width) || 2.5;
const DEF_HALF_LEN = DEF_BUS_LEN * 0.5;
const DEF_HALF_W = DEF_BUS_W * 0.5;

const LOOKAHEAD = 90;        // m: quét xe quanh xe (trước + sau)
const EMERGENCY_TTC = 0.8;   // s: TTC dưới mức này -> phanh khẩn cấp
// Nhường ngã tư: xe khác KHÁC chiều trong bán kính này quanh node đầu đoạn
// -> xe mình dừng ở vạch cách node JUNCTION_STOP_M. Đường vượt tầng (chênh
// cao độ > JUNCTION_Y_EPS) KHÔNG tính — không phải giao cắt mặt phẳng.
const JUNCTION_BOX = 10;
const JUNCTION_STOP_M = 8;
const JUNCTION_Y_EPS = 3;
const YIELD_TIMEOUT = 8;     // s: chờ nhường quá lâu -> xe kia bị kẹt, mình đi
const ENTRY_WAIT_MAX = 5;    // s: chờ cửa ra segment mới bị xe chiếm quá lâu -> vào anyway
const DECIDE_NEAR = 1 / 30;  // s: ra quyết định mỗi frame ở cự ly gần
const DECIDE_MID = 1 / 12;
const DECIDE_FAR = 1 / 4;

// `_initPosition()` từng filter TOÀN BỘ ~12k segment mỗi lần spawn để lấy
// đoạn hợp lệ, rồi manager lại gọi placeOnSegment() với đoạn đã chọn sẵn.
// Road graph là dữ liệu tĩnh sau load, nên cache theo graph (WeakMap) — giữ
// NGUYÊN chuỗi random và fallback như cũ, chỉ bỏ chi phí filter lặp lại.
const _spawnSegmentCache = new WeakMap();
function getSpawnableSegments(roadGraph) {
    if (!roadGraph || !Array.isArray(roadGraph.segments)) return null;
    const segments = roadGraph.segments;
    if (!segments.length) return null;
    const cached = _spawnSegmentCache.get(roadGraph);
    const first = segments[0], last = segments[segments.length - 1];
    if (cached && cached.length === segments.length && cached.first === first && cached.last === last) {
        return cached.segments;
    }
    const valid = segments.filter(s => s.type !== 'tunnel' && s.type !== 'bus_station_road');
    _spawnSegmentCache.set(roadGraph, { length: segments.length, first, last, segments: valid });
    return valid;
}

// Nhân cách tài xế. Đơn vị: m, m/s, s.
//   speedFactor      : hệ số trên tốc độ giới hạn của đoạn đường
//   followingDistance: s0 — khoảng cách tối thiểu (bumper) theo mét
//   timeGap          : T — headway theo giây (khoảng cách tăng theo tốc độ)
//   overtakeChance   : xác suất mỗi giây được CÂN NHẮC vượt
//   laneChangeAggro  : 0..1 — cắt giảm khoảng cách cần cho đổi làn
//   recklessChance   : xác suất hành vi VN "hơi thiếu chuẩn" (vẫn hợp lý)
//   roadsideStopChance: xác suất mỗi giây được CÂN NHẮC tấp lề
const DRIVER_TYPES = {
    CAUTIOUS: { speedFactor: 0.80, followingDistance: 14, timeGap: 1.3, acceleration: 2.4, deceleration: 5.5, emergencyDecel: 8.0, reactionTime: 0.45, overtakeChance: 0.05, laneChangeAggro: 0.15, recklessChance: 0.02, roadsideStopChance: 0.006, yieldProbability: 0.9, isBus: false },
    NORMAL: { speedFactor: 0.95, followingDistance: 10, timeGap: 1.1, acceleration: 3.2, deceleration: 6.0, emergencyDecel: 9.0, reactionTime: 0.30, overtakeChance: 0.15, laneChangeAggro: 0.40, recklessChance: 0.06, roadsideStopChance: 0.004, yieldProbability: 0.5, isBus: false },
    FAST: { speedFactor: 1.08, followingDistance: 7, timeGap: 0.95, acceleration: 4.5, deceleration: 7.0, emergencyDecel: 10.0, reactionTime: 0.22, overtakeChance: 0.40, laneChangeAggro: 0.65, recklessChance: 0.15, roadsideStopChance: 0.002, yieldProbability: 0.25, isBus: false },
    AGGRESSIVE: { speedFactor: 1.15, followingDistance: 5, timeGap: 0.85, acceleration: 5.5, deceleration: 8.0, emergencyDecel: 11.0, reactionTime: 0.18, overtakeChance: 0.60, laneChangeAggro: 0.85, recklessChance: 0.28, roadsideStopChance: 0.001, yieldProbability: 0.2, isBus: false },
    BUS_DRIVER: { speedFactor: 0.88, followingDistance: 12, timeGap: 1.2, acceleration: 2.6, deceleration: 5.5, emergencyDecel: 9.0, reactionTime: 0.32, overtakeChance: 0.10, laneChangeAggro: 0.30, recklessChance: 0.05, roadsideStopChance: 0.012, yieldProbability: 0.7, isBus: true, busStopProbability: 0.3 },
    // "Học sinh cá biệt trốn tiết thực hành GDCD" — TỈ LỆ RẤT THẤP khi spawn
    // (PERSONALITY_TABLE w:0.03). Phá cách nhưng vẫn gói trong vật lý IDM:
    // không yield, bám sát, auto công cỏi. Tình huống cụ thể chọn 1/2/3 lúc spawn.
    GDCD_SKIPPER: { speedFactor: 1.18, followingDistance: 4, timeGap: 0.70, acceleration: 5.8, deceleration: 7.5, emergencyDecel: 10.0, reactionTime: 0.20, overtakeChance: 0.55, laneChangeAggro: 0.95, recklessChance: 0.45, roadsideStopChance: 0, yieldProbability: 0.05, isBus: false, gdcd: true }
};

// Lời thoại của con "trốn tiết GDCD" — chỉ xuất hiện đúng khoảnh khắc tình
// huống được kích hoạt, đẩy qua manager._emitDialogue (throttle 1.5s) -> HUD.
const GDCD_QUOTES = {
    HIT_RUN: '[icon:bus] NPC: "Tao không biết gì hết!"',
    OVERDRIVE: '[icon:bus] NPC: "An toàn giao thông là hạnh phúc của mọi nhà. Nhưng nhà tao ở phía trước."',
    OWNER: '[icon:bus] NPC: "Đường này bố tao xây nên bố mày thích đi kiểu gì kệ tao."'
};
// Tên cũ (CAREFUL) vẫn chạy được — TrafficManager/ngoài kia có thể gọi tới.
DRIVER_TYPES.CAREFUL = DRIVER_TYPES.CAUTIOUS;

export const AI_STATE = {
    // Bộ trạng thái chính
    CRUISING: 'CRUISING', FOLLOWING: 'FOLLOWING', BRAKING: 'BRAKING',
    ACCELERATING: 'ACCELERATING', OVERTAKING: 'OVERTAKING',
    LANE_CHANGING: 'LANE_CHANGING', STOPPING: 'STOPPING', MERGING: 'MERGING',
    EMERGENCY_BRAKING: 'EMERGENCY_BRAKING',
    // Trạng thái phụ. Xe khách tấp lề đi đúng chuỗi:
    // DRIVING → DECELERATING → PULLING_OVER → STOPPED → MERGING → DRIVING.
    DECELERATING: 'DECELERATING', PULLING_OVER: 'PULLING_OVER',
    PARKED: 'PARKED', TURNING: 'TURNING', YIELDING: 'YIELDING',
    STOPPED: 'STOPPED', RECOVERING: 'RECOVERING',
    // Trốn hiện trường sau va chạm (chỉ đúng cho GDCD_SKIPPER case 1)
    FLEEING: 'FLEEING',
    // Alias cũ (API đọc ngoài: AI_STATE.DRIVING / SLOWING / ...) trỏ về tên mới
    // Giữ CRUISING làm tên cũ; state thực tế sau khi nhập làn là DRIVING.
    DRIVING: 'DRIVING', SLOWING: 'ACCELERATING', CHANGING_LANE: 'LANE_CHANGING',
    BUS_STOPPING: 'STOPPING', BUS_MERGING: 'MERGING'
};

export class TrafficAI {
    constructor({ vehicle, roadGraph, personality = 'NORMAL', seed = null, isStatic = false, isParked = false, parkTimer = 0, trafficManager = null }) {
        this.vehicle = vehicle;
        // KICH THUOC XE THEO LOAI (bus / o to con / van / tai / dau keo container).
        // bus.js xuat BUS_DIMENSIONS; npc_vehicles.js xuat dimensions rieng.
        // Mac dinh = kich thuoc xe khach neu vehicle khong co dimensions.
        const _vd = (vehicle && vehicle.dimensions) || null;
        this.vehLen = _vd && _vd.length ? _vd.length : DEF_BUS_LEN;
        this.vehWid = _vd && _vd.width ? _vd.width : DEF_BUS_W;
        this.vehHalfLen = this.vehLen * 0.5;
        this.vehHalfWid = this.vehWid * 0.5;
        this.roadGraph = roadGraph;
        this._trafficManager = trafficManager; // tham chiếu TrafficManager (cho bay check/reserve)
        this.seed = seed || Math.random() * 999999;
        this.random = createSeededRandom(this.seed);

        const base = DRIVER_TYPES[personality] || DRIVER_TYPES.NORMAL;
        const variance = 0.9 + this.random() * 0.2;   // mỗi tài xế 1 kiểu
        this.personality = DRIVER_TYPES[personality] ? personality : 'NORMAL';
        this.profile = {
            speedFactor: base.speedFactor * variance,
            followingDistance: base.followingDistance * (0.9 + this.random() * 0.2),
            timeGap: base.timeGap,
            acceleration: base.acceleration * (0.95 + this.random() * 0.1),
            deceleration: base.deceleration,
            emergencyDecel: base.emergencyDecel,
            reactionTime: base.reactionTime * (0.85 + this.random() * 0.3),
            overtakeChance: base.overtakeChance,
            laneChangeAggro: base.laneChangeAggro,
            recklessChance: base.recklessChance,
            roadsideStopChance: base.roadsideStopChance,
            yieldProbability: base.yieldProbability,
            isBus: base.isBus,
            busStopProbability: base.busStopProbability || 0,
            gdcd: base.gdcd || false
        };

        // Tình huống "trốn tiết thực hành" của từng con: 1 = hit-run,
        // 2 = vượt bất chấp, 3 = "đường này bố tao xây...". Chỉ 1 case/xe,
        // chọn trong constructor (dựa seed nên không giật khi reload).
        if (this.profile.gdcd) this.gdcdCase = 1 + Math.floor(this.random() * 3);

        this.isStatic = isStatic;
        this.state = isParked ? AI_STATE.STOPPED : AI_STATE.DRIVING;
        this.parkTimer = parkTimer;
        this.speed = 0;
        this.targetSpeed = 0;        // v0 mong muốn (m/s)
        this.accel = 0;              // gia tốc hiện tại (m/s^2)
        // PHASE 8 — trạng thái động cơ được giữ theo xe (không reset khi đổi
        // mức mô phỏng LOD): số, RPM, tải máy, massInfo lazily theo kind.
        this.engine = {
          gear: 1, rpm: 800, engineLoad: 0, massInfo: null,
          wet: false, grip: 1.0, surfaceRoughness: 0, massNorm: 1.0,
        };
        // PHASE 8 — body motion (pitch/roll/heave/sway) dùng bộ giải chung
        this.body = { pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, heave: 0, heaveVel: 0, sway: 0 };
        this.accLongFiltered = 0;
        this.latAccel = 0;
        this.steerAngle = 0;
        this.heading = 0;
        this.targetHeading = 0;
        this.oldHeading = 0;
        this.laneOffset = 0;         // khoảng cách từ tâm đường về PHẢI hướng đi (m)
        this.targetLaneOffset = 0;
        this.lane = 0;               // chỉ số làn (0 = ngoài cùng bên phải)
        this._inJunction = false;   // PHASE: đang trong vùng ngã tư (reservation)
        this.currentSegmentId = null;
        this.direction = 0;
        this.progress = 0;
        // Sàn progress: khi sang đoạn mới, phân rã lại toạ độ có thể ra tiến
        // ÂM (xe chưa vượt hết node trong khung mới) — không cho clamp(0) nuốt
        // mất phần đó (nuốt là vị trí nhảy cóc). Tự về 0 khi progress >= 0.
        this._progFloor = 0;
        this.turning = false;
        this.turnTimer = 0;
        this.followTarget = null;    // xe dẫn đường (debug/compat)
        this.overtakeTarget = null;
        this.busStopNode = null;
        this.busStopTimer = 0;
        this.reactTimer = 0;        // phản xạ trễ khi phanh (dùng trong _decide/_updateAccel)

        // Collider radius: half width + small buffer for safety margin
        // this.vehHalfWid = 1.25 (half of 2.5m bus width), +0.3 = 1.55m radius
        // This is tighter than before (was this.vehHalfWid + 0.6 = 1.85) to prevent "phantom" collisions
        this.collider = { x: 0, y: 0.5, z: 0, r: this.vehHalfWid + 0.3 };
        this.active = true;
        this.colId = -1;
        this.aiLevel = 'NEAR';
        this.updateInterval = DECIDE_NEAR;
        this.decTimer = 0;
        this.lastUpdateTime = 0;

        this.pathNodes = [];
        this.currentPathIndex = 0;
        this.goalNodeId = null;      // rule 57: xe luôn có đích để A* nối đường

        // --- FSM đổi làn (REQUEST/CHECK/COMMIT/COMPLETE + cooldown) ---
        this.lc = { phase: 'IDLE', kind: null, targetLane: 0, target: null, timer: 0, badT: 0, holdTimer: 0, cooldown: 0 };
        this.overtakeCooldown = 0;
        this._emergencyTimer = 0;
        // --- FSM tấp lề (PULL_OVER/PARKED/MERGE_CHECK/MERGE_IN) ---
        this.stop = { phase: 'IDLE', timer: 0, hold: 0, offset: 0, station: null };
        // Quyết định tấp lề được bốc MỘT LẦN cho mỗi lần tiếp cận bến —
        // không phải tung đồng xu mỗi frame (100% sẽ dừng, 0% sẽ sót bến).
        this._busStopNodeId = null;
        this._busStopGo = false;
        // --- FSM vào bến đỗ xe (APPROACHING→ENTERING→SEARCHING→PARKING→PARKED→DEPARTING→EXITING→MERGING) ---
        this.station = {
            phase: 'IDLE',           // IDLE, ROUTING_TO_BAY, PARKING, PARKED, ROUTING_OUT, MERGING
            targetStationId: null,   // POI id của bến mục tiêu
            targetBay: null,         // {x,z,y,heading,node} bay đã chọn
            dwellTimer: 0,          // giây còn lại trước khi rời bến
            exitGoalNodeId: null,   // node đường chính để route ra
            reserved: false,        // đã markBayBusy chưa (release khi dispose/exit)
        };
        // --- Hành vi VN theo xác suất (traffic memory: cooldown thật) ---
        this.vn = { tailgateTimer: 0, boostTimer: 0 };
        // --- NPC "học sinh cá biệt GDCD" (spawn hiếm, xem GDCD_SKIPPER) ---
        // fleeT: TTL trốn chạy; manager despawn sớm khi fleeing.
        // _gdcdT: đang ở giữa "tiktok" (giây còn lại); _gdcdCd: cd giữa các lần.
        this.fleeing = false;
        this.fleeT = 0;
        this._gdcdT = 0;
        this._gdcdCd = 12 + this.random() * 25;
        this.speak = null;   // manager gán: (text) => this._emitDialogue(text)
        this.onHonk = null;  // manager gán: (duration) => play horn
        this.honkTimer = 0;  // s: cooldown giữa các lần còi
        this._brakePending = false;
        this._lastVehicles = null;
        this._frame = null;
        this._frameSegId = null;
        this._frameDir = -1;
        this.meta = null;
        this._pathFails = 0;
        // Budget A* toàn hệ thống: setGoal() vẫn GÁN ĐÍCH khi hết budget,
        // chỉ hoãn findPath. TrafficManager sẽ gọi resolvePendingPath() ở
        // chu kỳ kế tiếp thay vì để goal bị stale (đo: 33/43 xe không path).
        this._canRetarget = true;
        this._pathPending = false;
        this._recoverCount = 0;
        this._yieldTimer = 0;      // thời gian chờ nhường ngã tư liên tục (s)
        this._stuckT = 0;          // thời gian xe chồng nhau/leaderGap<0 liên tục (s)
        this._stuckCreep = false;  // đang "trườn ra" giải cứu kẹt cùng chiều
        this._entryWait = 0;       // thời gian chờ cửa ra segment mới bị chiếm (s)

        // kết quả quét giao thông (dùng cho AI + debug, không cấp phát mới/frame)
        this.scan = {
            leader: null, leaderGap: Infinity, leaderSpeed: 0,
            rear: null, rearGap: Infinity, rearSpeed: 0,
            candFrontGap: Infinity, candFrontSpeed: 0,
            candRearGap: Infinity, candRearSpeed: 0,
            nearestFrontGap: Infinity, ttc: Infinity, junctionBlocked: false
        };
        this._scanLane = -1;

        if (!isStatic && !isParked) { this._initPosition(); this._retarget(); }
        if (isParked) { this.speed = 0; this.targetSpeed = 0; }
    }

    _getSegment(id) { return this.roadGraph.getSegment(id); }
    _getNode(id) { return this.roadGraph.getNode(id); }

    _seg() { return this._getSegment(this.currentSegmentId); }

    _canTraverseConnection(fromSeg, toSeg) {
        if (!toSeg) return false;
        if (!fromSeg) return true;
        const fa = this._getNode(fromSeg.from);
        const fb = this._getNode(fromSeg.to);
        const ta = this._getNode(toSeg.from);
        const tb = this._getNode(toSeg.to);
        if (!fa || !fb || !ta || !tb) return true;
        const fromConn = fromSeg.class === 'RAMP' || fromSeg.class === 'TUNNEL' || fromSeg.type === 'highway_ramp';
        const toConn = toSeg.class === 'RAMP' || toSeg.class === 'TUNNEL' || toSeg.type === 'highway_ramp';
        if (fromConn || toConn) return true;
        const fy = ((fa.y ?? 0) + (fb.y ?? 0)) * 0.5;
        const ty = ((ta.y ?? 0) + (tb.y ?? 0)) * 0.5;
        if (Math.abs(fy - ty) > 4.0) return false;
        return true;
    }

    // ---------------------------------------------------------- metadata
    _refreshMeta() {
        const seg = this._getSegment(this.currentSegmentId);
        let meta = null;
        if (seg && this.roadGraph.getLaneMeta) meta = this.roadGraph.getLaneMeta(seg);
        if (!meta && seg) meta = deriveLaneMeta(seg);
        this.meta = meta;
        if (meta) {
            this.lane = clamp(this.lane | 0, 0, meta.lanesPerDir - 1);
            this.targetLaneOffset = clamp(this.targetLaneOffset, this._minOffset(), this._maxOffset());
        }
        return meta;
    }

    // Giới hạn offset để không vượt mép đường và KHÔNG LỌT QUA ĐƯỜNG
    // TRỤNG (hai chiều: tâm đường = 0, xe không được có offset âm).
    _minOffset() { return 0.15; }
    _maxOffset() {
        if (!this.meta) return 6;
        return Math.max(this._minOffset(), this.meta.half - this.vehHalfWid * 0.9);
    }

    _laneCenter(lane) {
        if (!this.meta) return 1.75;
        return clamp(this.meta.laneCenter(lane), this._minOffset(), this._maxOffset());
    }

    // ---------------------------------------------------------- hình học
    // Khung toạ độ của đoạn hiện tại: p0 -> p1 theo `direction`,
    // u = đơn vị hướng đi, r = vector PHẢI (-uz, ux).
    _updateFrame() {
        const seg = this._getSegment(this.currentSegmentId);
        if (!seg) { this._frame = null; return false; }
        const a = this._getNode(this.direction === 0 ? seg.from : seg.to);
        const b = this._getNode(this.direction === 0 ? seg.to : seg.from);
        if (!a || !b) { this._frame = null; return false; }
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = hypot2(dx, dz);
        if (!(len > 0.5)) { this._frame = null; return false; }
        const ux = dx / len, uz = dz / len;
        this._frame = { seg, p0: a, p1: b, len, ux, uz, rx: -uz, rz: ux };
        this._frameSegId = this.currentSegmentId;
        this._frameDir = this.direction;
        if (!this.meta || this.meta.seg !== seg) this._refreshMeta();
        return true;
    }

    _getSegmentPoints() {
        const seg = this._getSegment(this.currentSegmentId);
        if (!seg) return null;
        const f = this._getNode(seg.from);
        const t = this._getNode(seg.to);
        if (!f || !t) return null;
        return this.direction === 0 ? { p0: f, p1: t } : { p0: t, p1: f };
    }

    _getSegmentHeading() {
        const f = this._frame;
        if (f) return Math.atan2(f.ux, f.uz);
        const pts = this._getSegmentPoints();
        if (!pts) return 0;
        return Math.atan2(pts.p1.x - pts.p0.x, pts.p1.z - pts.p0.z);
    }

    // Đặt vị trí trên đường theo làn PHẢI (lane 0 = sát lề phải).
    _updatePositionFromSegment() {
        const f = this._frame;
        if (!f) return;
        const t = clamp(this.progress, Math.min(this._progFloor, 0), 1);
        const cx = f.p0.x + f.ux * (t * f.len);
        const cz = f.p0.z + f.uz * (t * f.len);
        const cy = f.p0.y + (f.p1.y - f.p0.y) * t;
        this.collider.x = cx + f.rx * this.laneOffset;
        this.collider.z = cz + f.rz * this.laneOffset;
        this.collider.y = cy + 0.5;
    }

    // API cũ (dir không còn đổi dấu nữa — vector PHẢI đã mang dấu theo hướng đi).
    _getLaneOffset(seg, dir, laneIndex) {
        const meta = (seg && seg === (this.meta && this.meta.seg)) ? this.meta
            : (this.roadGraph.getLaneMeta ? this.roadGraph.getLaneMeta(seg) : null) || deriveLaneMeta(seg);
        if (!meta) return (laneIndex + 0.5) * 3.5;
        return meta.laneCenter(laneIndex);
    }
    _getRightLaneOffset(seg, dir) { return this._getLaneOffset(seg, dir, 0); }
    _getLeftLaneOffset(seg, dir) { return this._getLaneOffset(seg, dir, 1); }
    _hasMultipleLanes(seg) {
        const meta = (this.meta && this.meta.seg === seg) ? this.meta : deriveLaneMeta(seg);
        return meta ? meta.lanesPerDir >= 2 : false;
    }
    _isLaneChangeComplete(targetOffset) { return Math.abs(this.laneOffset - targetOffset) < 0.1; }

    // ---------------------------------------------------------- spawn
    _initPosition() {
        const allSegs = this.roadGraph && this.roadGraph.segments;
        if (!allSegs || !allSegs.length) return;
        const validSegs = getSpawnableSegments(this.roadGraph) || allSegs;
        const seg = validSegs[Math.floor(this.random() * validSegs.length)] || allSegs[0];
        this.direction = seg.twoWay ? Math.floor(this.random() * 2) : 0;
        this.placeOnSegment(seg.id, this.direction, 0.1 + this.random() * 0.3, null);
    }

    // Đặt xe lên đoạn đường theo làn 0 (phải). speed = null -> suy từ meta.
    placeOnSegment(segId, dir, progress, speed) {
        this.currentSegmentId = segId;
        this.direction = dir;
        this.progress = clamp(progress, 0.001, 0.999);
        this.lane = 0;
        if (!this._updateFrame()) return false;
        const meta = this.meta;
        this.laneOffset = this._laneCenter(0);
        this.targetLaneOffset = this.laneOffset;
        this.speed = (speed === null || speed === undefined)
            ? (meta ? meta.speedMs * (0.65 + this.random() * 0.3) : 8)
            : Math.max(0, speed);
        this.targetSpeed = this.speed;
        this.accel = 0;
        this.heading = this._getSegmentHeading();
        this.targetHeading = this.heading;
        this.oldHeading = this.heading;
        this.turning = false;
        this.turnTimer = 0;
        this.lc.phase = 'IDLE'; this.lc.kind = null; this.lc.cooldown = 0;
        this.stop.phase = 'IDLE'; this.stop.hold = 0; this.stop.station = null;
        this._busStopNodeId = null; this._busStopGo = false;
        // Clear station parking state (pool reuse: xe cũ có thể đang PARKED/ROUTING).
        this._clearStationState();
        // Reset state "học sinh cá biệt" khi xe tái thu hồi từ pool: fleeing
        // sót lại sẽ khiến xe mới spawn bị despawn ngay frame kế (pop ảo).
        this.fleeing = false; this.fleeT = 0; this._gdcdT = 0;
        this._gdcdCd = 12 + this.random() * 25;
        this.pathNodes = []; this.currentPathIndex = 0; this._pathFails = 0;
        this._updatePositionFromSegment();
        this._updateVehicle();
        return true;
    }

    // ---------------------------------------------------------- quét xe
    // Một vòng quét duy nhất cho cả leader/rear/làn đích. O(N), không
    // raycast, không cấp phát bộ nhớ (mảng kết quả dùng lại).
    _scan(allVehicles) {
        const s = this.scan;
        s.leader = null; s.leaderGap = Infinity; s.leaderSpeed = 0;
        s.rear = null; s.rearGap = Infinity; s.rearSpeed = 0;
        s.candFrontGap = Infinity; s.candFrontSpeed = 0;
        s.candRearGap = Infinity; s.candRearSpeed = 0;
        s.nearestFrontGap = Infinity; s.ttc = Infinity;
        const f = this._frame;
        if (!f || !allVehicles || !allVehicles.length) {
            this.followTarget = null; this.scan.junctionBlocked = false; return s;
        }

        const meta = this.meta;
        const laneW = meta ? meta.laneW : 3.5;
        const sameLat = laneW * 0.55;                       // cùng làn - tighter
        // Cửa cứng = tổng bề rộng xe + 0.2m: xe LÁT qua làn mình, xe cản
        // ở làn kế (cách 3.5m) KHÔNG bị coi là xe dẫn -> vượt mới làm được.
        const hardLat = this.vehWid + 0.2;
        const candLat = laneW * 0.55;
        const mine = this.laneOffset;
        const candCenter = (this._scanLane >= 0 && meta) ? meta.laneCenter(this._scanLane) : null;
        const ux = f.ux, uz = f.uz, rx = f.rx, rz = f.rz;
        const look2 = LOOKAHEAD * LOOKAHEAD;

        // --- nhường ngã tư: node sắp tới của đoạn này ---
        // Xe KHÁC ĐƯỜNG (ngược chiều, hoặc cùng chiều nhưng trên đoạn KHÁC =
        // nhánh rẽ/cắt/merge) đang đứng trong hộp ngã (≤ JUNCTION_BOX quanh
        // node) -> mình coi như có vật cản đứng yên ở vạch dừng (cách node
        // JUNCTION_STOP_M). Xe CÙNG đoạn cùng chiều = xe dẫn theo đúng đường
        // mình, IDM lo. Xe trong hộp LUÔN thắng xe còn ở ngoài vạch.
        const nodeX = f.p1.x, nodeZ = f.p1.z;
        const distToEnd = f.len - this.progress * f.len;    // tâm xe -> node
        const checkJunction = distToEnd < LOOKAHEAD;
        const box2 = JUNCTION_BOX * JUNCTION_BOX;
        const myY = this.collider.y;
        let junctionBlock = false;
        s.junctionBlocked = false;

        for (let i = 0; i < allVehicles.length; i++) {
            const o = allVehicles[i];
            if (!o || o === this || !o.collider) continue;
            const dx = o.collider.x - this.collider.x;
            const dz = o.collider.z - this.collider.z;
            const d2 = dx * dx + dz * dz;
            if (d2 > look2) continue;
            const t = dx * ux + dz * uz;              // >0: trước mặt, <0: sau lưng
            const lat = dx * rx + dz * rz;            // lệch ngang tương đối
            const oCenter = mine + lat;               // khoảng cách tâm đường của xe kia
            const latDiff = Math.abs(oCenter - mine);
            const oSpeed = o.speed || 0;
            const sameDir = (typeof o.heading !== 'number') ? true
                : (Math.sin(o.heading) * ux + Math.cos(o.heading) * uz) > 0.1;

            if (checkJunction && t > 0 &&
                (!sameDir || o.currentSegmentId !== this.currentSegmentId) &&
                Math.abs(o.collider.y - myY) < JUNCTION_Y_EPS) {
                const dnx = o.collider.x - nodeX, dnz = o.collider.z - nodeZ;
                const dn2 = dnx * dnx + dnz * dnz;
                if (dn2 <= box2) {
                    const oD = Math.sqrt(dn2);
                    let pri;
                    if (distToEnd > JUNCTION_STOP_M - 2) {
                        // Mình còn ở NGOÀI vạch mà đã có xe khác đường trong
                        // hộp -> nhường (xe trong hộp = xe ĐÃ vào trước).
                        pri = 1;
                    } else if (oD < distToEnd - 0.5) pri = 1;    // cả 2 đều trong vùng: xe gần tâm hơn
                    else if (distToEnd < oD - 0.5) pri = 0;
                    else {                                          // sát nút: đúng 1 xe nhường
                        const kO = o.id != null ? o.id : 0;
                        const kM = this.id != null ? this.id : 0;
                        pri = (kO !== kM) ? (kO < kM ? 1 : 0)
                            : (oSpeed > this.speed + 0.05 ? 1 : 0);
                    }
                    if (pri) junctionBlock = true;
                }
            }

            // Khoảng bumper->bumper phải trừ NỬA TỔNG chiều dài 2 xe, không
            // phải chiều dài của riêng mình. Bản cũ `t - this.vehLen` đúng khi
            // 2 xe cùng cỡ, nhưng xe con 4.475m đứng sau đầu kéo 16.9m thì
            // tưởng còn 4.4m trong khi mũi xe đã nằm trong thùng xe trước
            // 1.8m -> IDM không phanh -> chồng kim. 7/8 cặp chồng xe đo được
            // trong harness là cặp LỆCH CỠ (xe con/đầu kéo/xe khách).
            const oLen = (typeof o.vehLen === 'number' && o.vehLen > 0) ? o.vehLen : this.vehLen;
            const halfSum = (this.vehLen + oLen) * 0.5;
            if (t > 0) {
                const gap = t - halfSum;                  // khoảng cách bumper->bumper
                if (gap < s.nearestFrontGap) s.nearestFrontGap = gap;
                const inLane = latDiff < sameLat && sameDir;
                const hard = latDiff < hardLat && gap < 20;     // lấn làn / ngược chiều / player
                // Xe đang ở LÀN MÌH SẮP VỀ (offset mình còn dịch dở qua ngã
                // hay đang đổi làn): nó trên đường đi của mình dù chưa cùng
                // laneOffset thật. Không có gate này, xe vừa rẽ vào (offset
                // theo trục cũ) MÙ leader ở ngay trước đầu -> IDM không phanh
                // -> đè đuôi xe đang đứng trên làn đích.
                const inTargetLane = sameDir &&
                    Math.abs(oCenter - this.targetLaneOffset) < sameLat;
                if ((inLane || inTargetLane || hard) && gap < s.leaderGap) {
                    s.leader = o; s.leaderGap = Math.max(gap, -halfSum);
                    // Xe ngược chiều tiệm cận với vận tốc RELATIVE = v_mình +
                    // |v_nó|. IDM tính dv = v - leaderSpeed -> phải để SỐ ÂM
                    // (đang lái vào mặt nhau), nếu không sẽ trừ ngược ra
                    // v - |vo| = phanh thiếu, lao chồng lên nhau rồi kẹt.
                    s.leaderSpeed = sameDir ? oSpeed : -oSpeed;
                }
                if (candCenter !== null && Math.abs(oCenter - candCenter) < candLat && gap < s.candFrontGap) {
                    s.candFrontGap = gap; s.candFrontSpeed = oSpeed;
                }
            } else {
                const gapBack = -t - halfSum;
                if (latDiff < sameLat && sameDir && gapBack < s.rearGap) {
                    s.rear = o; s.rearGap = gapBack; s.rearSpeed = oSpeed;
                }
                if (candCenter !== null && Math.abs(oCenter - candCenter) < candLat && gapBack < s.candRearGap) {
                    s.candRearGap = gapBack; s.candRearSpeed = oSpeed;
                }
            }
        }
        // Vật cản ảo ở vạch dừng: ghi đè gap nếu nó gần hơn xe dẫn thật.
        if (junctionBlock) {
            // Chốt liveness: chờ nhường quá YIELD_TIMEOUT -> xe trong hộp đang
            // bị kẹt (chờ hàng của nó), không việc gì mình đứng chết đạo.
            this._yieldTimer += this.updateInterval;
            if (this._yieldTimer > YIELD_TIMEOUT) junctionBlock = false;
        } else {
            this._yieldTimer = 0;
        }
        if (junctionBlock) {
            const gap = distToEnd - this.vehHalfLen - JUNCTION_STOP_M;   // bumper -> vạch
            if (gap < s.leaderGap) {
                s.leaderGap = Math.max(gap, -this.vehLen);
                s.leaderSpeed = 0;
                s.junctionBlocked = true;
            }
        }
        this.followTarget = s.leader;
        if (s.leaderGap < Infinity && s.leader) {
            const rel = this.speed - s.leaderSpeed;
            s.ttc = rel > 0.2 ? s.leaderGap / rel : Infinity;
        }
        return s;
    }

    // Khoảng cách cần có để vào làn/khe an toàn (có tính nhân cách).
    _gapOk(frontGap, rearGap, rearSpeed) {
        const aggro = this.profile.laneChangeAggro;
        const needF = Math.max(22, 12 + this.speed * 0.9) * (1 - 0.25 * aggro);
        const closing = Math.max(0, (rearSpeed || 0) - this.speed);
        const needR = Math.max(24, 14 + closing * 2.2) * (1 - 0.2 * aggro);
        return frontGap >= needF && rearGap >= needR;
    }

    // ---------------------------------------------------------- quyết định
    _decide(dt, allVehicles) {
        const f = this._frame;
        if (!f || !this.meta) return;
        const meta = this.meta;

        this.reactTimer -= dt;
        if (this.lc.cooldown > 0) this.lc.cooldown -= dt;
        if (this.overtakeCooldown > 0) this.overtakeCooldown -= dt;
        if (this.vn.tailgateTimer > 0) this.vn.tailgateTimer -= dt;
        if (this.vn.boostTimer > 0) this.vn.boostTimer -= dt;

        // làn cần kiểm khi đổi làn / nhập lại từ lề
        this._scanLane = (this.lc.phase === 'CHECK') ? this.lc.targetLane
            : (this.stop.phase === 'MERGE_CHECK' || this.stop.phase === 'MERGE_IN') ? 0 : -1;
        this._scan(allVehicles);
        this._vnBehavior(dt);

        // 1) nguyện vọng tốc độ (đường + tính cách + góc cua)
        this._updateDesiredSpeed();

        // 1.5) Phase 4: NPC traffic horn reaction (e.g. honking when blocked for >2s)
        if (this.honkTimer > 0) this.honkTimer -= dt;
        const s = this.scan;
        if (s && s.leaderGap < 6 && s.leaderGap >= 0 && Math.abs(this.speed) < 0.5 && s.leaderSpeed < 0.2) {
            if (!this._stuckBlockTime) this._stuckBlockTime = 0;
            this._stuckBlockTime += dt;
            if (this._stuckBlockTime > 2.5 && this.honkTimer <= 0 && this.random() < 0.35) {
                this.honkTimer = 5 + this.random() * 5;
                if (typeof this.onHonk === 'function') this.onHonk(0.45);
            }
        } else {
            this._stuckBlockTime = 0;
        }

        // 2) FSM tấp lề / FSM đổi làn / FSM station parking
        if (this.station.phase !== 'IDLE') {
            // Station parking FSM ưu tiên (xe đang vào/đỗ/rời bến).
            this._stationFSM(dt);
        } else if (this.stop.phase !== 'IDLE') {
            this._stopFSM(dt);
        } else {
            if (this.lc.phase !== 'IDLE') this._laneChangeFSM(dt);
            else this._considerLaneChange(dt);
            // Không FSM nào đang giữ target (ngoại trừ COMMIT vừa tự set làn
            // đích trong tick này) -> ghim về tâm làn hiện tại. applyAvoidance
            // xích lệch target mỗi lần va chạm (+/-0.6m) nhưng không ai đưa
            // về lại: tích tụ nhiều lần = xe trôi hẳn ra giữa đường/ghé sát
            // xe ngược chiều -> 2 xe chồng nhau, mỗi xe coi xe kia là leader
            // -> deadlock đứng vĩnh viễn. Ghim ở đây để lệch làn chỉ tạm thời.
            if (this.lc.phase !== 'COMMIT' && this.stop.phase === 'IDLE') {
                this.targetLaneOffset = this._laneCenter(this.lane);
            }
            this._maybeRequestStop(dt);
        }

        // 2b) giải cứu xe đã CHỒNG nhau (leaderGap < 0 mà đứng im mãi): IDM
        // chỉ phanh nên không bao giờ tự gỡ -> phải tự tách (ưu tiên CAO hơn
        // re-center ở trên).
        this._updateStuckEscape(dt);

        // 2c) "học sinh cá biệt GDCD": mọi override tốc độ/làn đặt ở đây,
        // IDM (bước 3) vẫn là cổng vật lý cuối — không xuyên xe, không ra đường.
        this._gdcdBehavior(dt);

        // 3) điều khiển dọc (IDM)
        this._updateAccel(dt);

        // 4) nhãn trạng thái cho debug/HUD
        this._updateStateLabel();
    }

    // V_NPC = min(V_desired, V_road, V_safe).
    //  - V_desired: mong muốn theo nhân cách (có thể > giới hạn).
    //  - V_road: limit THẬT của đoạn — không cho phép nhân cách phóng quá tốc độ.
    //  - V_safe: tốc độ dự báo theo khoảng cách + headway + TTC của xe dẫn,
    //            cộng thêm cổng va chạm OBB thật (không phải bán kính tròn giả).
    _updateDesiredSpeed() {
        const meta = this.meta;
        const roadV = meta ? meta.speedMs : 8;
        let vDesired = roadV * this.profile.speedFactor;
        if (this.vn.boostTimer > 0) vDesired *= 1.12;

        const f = this._frame;
        if (this.turning) {
            vDesired *= 0.35;                        // ôm cua / rẽ
        } else if (f) {
            const remain = f.len - this.progress * f.len;
            // PHASE (junction reservation): còn <40m tới node cuối đoạn (đi
            // qua ngã) -> xe đang ở vùng ngã tư. Dùng để chặn mở làn/vượt.
            this._inJunction = this._endNodeDegree() >= 3 && remain < 40;
            if (remain < 25 && this._endNodeDegree() >= 3) {
                vDesired *= 0.55 + 0.45 * clamp(remain / 25, 0, 1);
            }
        }

        let vSafe = Infinity;
        const s = this.scan;
        if (s && s.leaderGap < Infinity) {
            const gap = Math.max(0, s.leaderGap);
            const leadV = Math.max(0, s.leaderSpeed || 0);
            const horizon = Math.max(0.2, this.profile.timeGap + this.profile.reactionTime);
            // Dự báo: sau s0 mét đứng an toàn, phần còn lại chia cho headway.
            vSafe = leadV + Math.max(0, gap - this.profile.followingDistance) / horizon;
            // TTC thấp = đang đóng quá nhanh -> siết thêm, không đợi IDM phanh.
            if (s.ttc > 0 && s.ttc < Infinity) {
                vSafe = Math.min(vSafe, leadV + gap / Math.max(s.ttc, 0.2));
            }
        }

        // Chồng xe THẬT (OBB theo heading) mới được ép dừng. Bản cũ dùng
        // bán kính (vehLen/2)*2 ≈ 12.85m: xe ở làn kế cách ngang 3.75m cũng
        // bị coi là đè -> 27/27 NPC đứng im cả đoạn. SAT dùng chung với
        // player/collisionSystem nên không tạo luật vật lý thứ hai.
        const vehs = this._lastVehicles;
        if (vehs) {
            const ux = f ? f.ux : Math.sin(this.heading);
            const uz = f ? f.uz : Math.cos(this.heading);
            for (let i = 0; i < vehs.length; i++) {
                const o = vehs[i];
                if (!o || o === this || !o.collider) continue;
                if (Math.abs(o.collider.y - this.collider.y) >= JUNCTION_Y_EPS) continue;
                const dx = o.collider.x - this.collider.x;
                const dz = o.collider.z - this.collider.z;
                const oLen = (typeof o.vehLen === 'number' && o.vehLen > 0) ? o.vehLen : DEF_BUS_LEN;
                const oWid = (typeof o.vehWid === 'number' && o.vehWid > 0) ? o.vehWid : DEF_BUS_W;
                const reach = this.vehHalfLen + oLen * 0.5 + 1;
                if (dx * dx + dz * dz > reach * reach) continue;
                if (!rectContactMTV(
                    this.collider.x, this.collider.z, this.heading,
                    this.vehHalfLen, this.vehHalfWid,
                    o.collider.x, o.collider.z,
                    typeof o.heading === 'number' ? o.heading : 0,
                    oLen * 0.5, oWid * 0.5, 0.05)) continue;
                // Chỉ xe nằm TRƯỚC (hoặc đang đè ngay mũi) mới khóa ga. Xe
                // sau/làn kế va chạm nhẹ thì để IDM + _stuckEscape xử lý.
                if (dx * ux + dz * uz > -0.5) { vSafe = 0; break; }
            }
        }
        this.targetSpeed = Math.max(0, Math.min(vDesired, roadV, vSafe));
    }

    _endNodeDegree() {
        const seg = this._getSegment(this.currentSegmentId);
        if (!seg) return 0;
        const nodeId = this.direction === 0 ? seg.to : seg.from;
        const node = this._getNode(nodeId);
        return node && node.connections ? node.connections.length : 0;
    }

    // Xe đã chồng nhau/nhìn nhau mà cả 2 cùng đứng im -> không FSM nào tự
    // gỡ: IDM chỉ phanh, không bao giờ tăng ga. Sau 4s chồng nhau, tự tách:
    //  - leader NGƯỢC CHIỀU: ép sát lề PHẢI tối đa (target = maxOffset) ->
    //    2 xe đẩy sang 2 bên, hết hard-leader thì mỗi xe chạy tiếp;
    //  - leader CÙNG CHIỀU giao cắt (lệch ngang > 1.2m): "trườn" ra thật
    //    chậm (_stuckCreep, ≤1.5 m/s) để thoát khỏi giao điểm.
    _updateStuckEscape(dt) {
        const s = this.scan, f = this._frame;
        // junctionBlock chỉ có ý nghĩa với xe còn ở NGOÀI hộp ngã (chờ vạch
        // dừng). Xe ĐÃ NẰM TRONG hộp mà vẫn bị giữ tại chỗ -> nó khoá chặt
        // cả 2 nhánh: nhánh đối diện chờ đủ YIELD_TIMEOUT (8s) rồi ùa vào
        // -> hàn dính 2 xe giữa ngã (harness tick 1376+: cặp 33-37).
        // Nguyên tắc ra đè: đã vào ngã thì phải TRƯỜN QUA, không đứng chết.
        let blocked = s.junctionBlocked;
        if (blocked && f) {
            const dn = hypot2(f.p1.x - this.collider.x, f.p1.z - this.collider.z);
            if (dn <= JUNCTION_BOX) blocked = false;   // chính mình trong hộp -> được trườn
        }
        const overlapped = s.leader && s.leaderGap < 0.5 && !blocked &&
            this.stop.phase === 'IDLE';
        if (!overlapped || !f) {
            this._stuckT = 0;
            this._stuckCreep = false;
            return;
        }
        this._stuckT += dt;
        if (this._stuckT < 4) return;                 // chưa kẹt lâu -> để IDM lo

        const L = s.leader;
        let lat = 0, oncoming = false;
        if (L.collider) {
            const dx = L.collider.x - this.collider.x;
            const dz = L.collider.z - this.collider.z;
            lat = Math.abs(dx * f.rx + dz * f.rz);
            oncoming = typeof L.heading === 'number' &&
                (Math.sin(L.heading) * f.ux + Math.cos(L.heading) * f.uz) <= 0.1;
        }
        if (oncoming) {
            this.targetLaneOffset = this._maxOffset();   // ép sát lề phải = tách 2 bên
        } else if (this.speed < 0.6 && this._stuckT > 5) {
            // Cùng làn thẳng hàng (lat ≈ 0) cũng phải trườn: cả 2 xe cùng
            // emergency-brake ngắt ga và đình tại chỗ mãi (harness: cặp 33-37
            // kẹt v=0 giữa s_4403/s_4504 >60 tick, gap −11m). Trước đây chỉ
            // trườn khi lat > 1.2 (giao cắt), nên ca hàn cùng làn không có
            // nhánh nào tự gỡ — vạch dừng không cứu được xe đang ĐI QUA nhau.
            // Trườn ≤1.5 m/s, IDM vẫn giữ ga khẩn nếu gap âm.
            this._stuckCreep = true;
        }
    }

    _updateAccel(dt) {
        const p = this.profile;
        const v0 = Math.max(0, this.targetSpeed);
        const v = this.speed;
        const s = this.scan;

        // Đang trườn ra giải cứu kẹt: IDM bị gác (khoảng cách vẫn âm -> IDM
        // chỉ phanh mãi), giữ tốc độ trườn ≤1.5 m/s tới khi hở ra là
        // _updateStuckEscape tự tắt.
        // PHẢI đứng TRƯỚC cổng `v0=0 && v=0`: chồng xe thì targetSpeed bị
        // cổng OBB ở _updateDesiredSpeed ép về 0, return sớm xưa kia làm nhánh
        // trườn chết trước khi kịp chạy -> 109 giây vẫn đứng im (đo bằng CDP).
        if (this._stuckCreep) {
            this.accel = v < 1.5 ? 1.2 : -3;
            this._brakePending = false;
            this._emergencyTimer = 0;
            return;
        }

        if (v0 <= 0.05 && v < 0.05) { this.speed = 0; this.accel = 0; this._brakePending = false; return; }

        let want;
        if (s.leaderGap === Infinity || s.leaderGap > LOOKAHEAD) {
            want = v >= v0 ? -Math.min(p.deceleration, (v - v0) * 2 + 0.5)
                : clamp(p.acceleration * (1 - Math.pow(clamp(v / Math.max(v0, 0.1), 0, 2), 4)),
                    -p.deceleration, p.acceleration);
        } else {
            const s0 = p.followingDistance * (this.vn.tailgateTimer > 0 ? 0.55 : 1);
            const dv = v - s.leaderSpeed;
            const sStar = s0 + Math.max(0,
                v * p.timeGap + (v * dv) / (2 * Math.sqrt(p.acceleration * p.deceleration)));
            const gap = Math.max(s.leaderGap, 0.5);
            want = clamp(p.acceleration *
                (1 - Math.pow(clamp(v / Math.max(v0, 0.1), 0, 2), 4) - (sStar / gap) * (sStar / gap)),
                -p.emergencyDecel * 0.9, p.acceleration);
        }

        // Phanh khẩn cấp: TTC thấp hoặc đã gần chạm -> bỏ qua phản xạ trễ.
        const rel = v - s.leaderSpeed;
        const ttc = (rel > 0.2 && s.leaderGap < Infinity) ? s.leaderGap / rel : Infinity;
        s.ttc = ttc;
        if (s.leaderGap < p.followingDistance * 0.45 || ttc < EMERGENCY_TTC) {
            this.accel = -p.emergencyDecel;
            this._brakePending = false;
            this._emergencyTimer = 0.3;
            return;
        }
        if (this._emergencyTimer > 0) this._emergencyTimer -= dt;

        // Phản xạ trễ thật (reactionTime) khi MỚI CẦN phanh.
        if (want < this.accel - 0.4) {
            if (!this._brakePending) { this._brakePending = true; this.reactTimer = p.reactionTime; }
            if (this.reactTimer > 0 && this._emergencyTimer <= 0) return;   // giữ pha cũ thêm reactionTime
            this.accel = want;
        } else {
            this._brakePending = false;
            this.accel = want;
        }
    }

    _updateStateLabel() {
        if (this.fleeing) { this.state = AI_STATE.FLEEING; return; }   // đang trốn: giữ nhãn
        if (this.stop.phase !== 'IDLE') return;      // FSM tấp lề tự giữ nhãn
        if (this.turning) { this.state = AI_STATE.TURNING; return; }
        if (this.lc.phase === 'COMMIT') { this.state = AI_STATE.LANE_CHANGING; return; }
        if (this.lc.phase === 'OVERTAKING') { this.state = AI_STATE.OVERTAKING; return; }
        if (this._emergencyTimer > 0) { this.state = AI_STATE.EMERGENCY_BRAKING; return; }
        if (this.scan.junctionBlocked) { this.state = AI_STATE.YIELDING; return; }

        const p = this.profile, s = this.scan;
        if (s.leaderGap === Infinity || s.leaderGap > LOOKAHEAD) {
            this.state = this.accel > 0.5 ? AI_STATE.ACCELERATING : AI_STATE.DRIVING;
            return;
        }
        const rel = this.speed - s.leaderSpeed;
        const ttc = rel > 0.2 ? s.leaderGap / rel : Infinity;
        if (ttc < 2.2 || s.leaderGap < p.followingDistance * 0.8 || this.accel < -1.5) {
            this.state = AI_STATE.BRAKING;
        } else if (s.leaderGap < p.followingDistance * 3.5) {
            this.state = AI_STATE.FOLLOWING;
        } else {
            this.state = this.accel > 0.5 ? AI_STATE.ACCELERATING : AI_STATE.DRIVING;
        }
    }

    // ------------------------------------------------- FSM đổi làn / vượt
    _considerLaneChange(dt) {
        const meta = this.meta, f = this._frame, lc = this.lc;
        if (!meta || !f || !meta.laneChangeAllowed) return;
        if (this.fleeing) return;   // đang bỏ chạy khỏi hiện trường: đừng đùa
        if (this.turning || this.lane >= meta.lanesPerDir) return;
        if (lc.cooldown > 0 || this.overtakeCooldown > 0) return;
        // Không đổi làn khi còn <30m là tới hai đầu đoạn (gần ngã/ramp)
        const myT = this.progress * f.len, remain = f.len - myT;
        if (myT < 30 || remain < 30) return;
        // PHASE (junction reservation): không mở làn/vượt khi xe đang đi
        // vào/qua vùng ngã tư (xe đang rẽ/vượt trong hộp ngã không được mở
        // làn mới — hai xe cùng node phải luân bằng qua cơ chế hold node).
        if (this._inJunction) return;

        const p = this.profile;

        // 1) CÂN NHẮC vượt: đang bị giữ tốc độ dưới mong muốn, xe dẫn chặn
        //    trước mặt và còn làn bên trái
        if (this.lane < meta.lanesPerDir - 1 &&
            this.speed < this.targetSpeed - 2 &&
            this.scan.leaderGap < p.followingDistance * 2.5 + this.speed * 1.6 &&
            this.random() < p.overtakeChance * dt) {
            this._beginLaneChange('OVERTAKING_MOVE', this.lane + 1);
            return;
        }

        // 2) GIỮ BÊN PHẢI: đường trống -> về làn 0 (hysteresis qua cooldown)
        if (this.lane > 0 &&
            (this.scan.leaderGap === Infinity || this.scan.leaderGap > 65) &&
            this.random() < 0.6 * dt) {
            this._beginLaneChange('KEEP_RIGHT', this.lane - 1);
        }
    }

    _beginLaneChange(kind, targetLane) {
        const meta = this.meta;
        if (!meta) return;
        const lc = this.lc;
        lc.phase = 'CHECK';
        lc.kind = kind;
        lc.targetLane = clamp(targetLane, 0, meta.lanesPerDir - 1);
        lc.target = (kind === 'OVERTAKING_MOVE') ? this.scan.leader : null;
        lc.timer = 0;
        lc.badT = 0;
        this.overtakeTarget = lc.target;
    }

    _laneChangeFSM(dt) {
        const meta = this.meta, lc = this.lc;
        if (!meta) { lc.phase = 'IDLE'; return; }
        // Không giữ trạng thái đổi làn qua giao lộ: còn <12m tới node mà
        // đang CHECK/COMMIT -> về làn hiện tại (tránh ôm cua ngay giữa ngã).
        const fNow = this._frame;
        if ((lc.phase === 'CHECK' || lc.phase === 'COMMIT') && fNow &&
            fNow.len - this.progress * fNow.len < 12) {
            this._abortLaneChange();
            return;
        }

        if (lc.phase === 'CHECK') {
            lc.timer += dt;
            // quét lại với làn đích (đã set _scanLane trước khi _scan trong _decide)
            const ok = this._gapOk(this.scan.candFrontGap, this.scan.candRearGap, this.scan.candRearSpeed);
            if (ok && lc.timer >= 0.15) {
                lc.phase = 'COMMIT';
                this.targetLaneOffset = this._laneCenter(lc.targetLane);
                this.state = AI_STATE.LANE_CHANGING;
            } else if (!ok) {
                lc.badT += dt;
                if (lc.badT > 0.6 || lc.timer > 2.0) this._abortLaneChange();
            } else if (lc.timer > 2.5) {
                this._abortLaneChange();
            }
            return;
        }

        if (lc.phase === 'COMMIT') {
            this.state = AI_STATE.LANE_CHANGING;
            this.targetLaneOffset = this._laneCenter(lc.targetLane);
            if (Math.abs(this.laneOffset - this.targetLaneOffset) < 0.1) {
                this.lane = lc.targetLane;
                if (lc.kind === 'OVERTAKING_MOVE') {
                    lc.phase = 'OVERTAKING';
                    lc.holdTimer = 3 + this.random() * 3;      // giữ làn vượt 3-6s
                    this.overtakeTarget = this.scan.leader;
                    this.state = AI_STATE.OVERTAKING;
                } else {
                    this._finishLaneChange();
                }
            }
            return;
        }

        if (lc.phase === 'OVERTAKING') {
            lc.holdTimer -= dt;
            this.state = AI_STATE.OVERTAKING;
            // "Đã vượt xong" = xe bị vượt đã hẳn SAO LƯNG (t < -độ dài xe -
            // 8m), KHÔNG phải vì nó lệch làn (lúc đó nó lệch 3.5m và bị coi
            // là xe làn kế -> cắt về sẽ cắt đầu xe kia).
            const passed = this._overtakePassed();
            if (passed && lc.holdTimer <= 0 && this.lane > 0 && lc.cooldown <= 0) {
                this._beginLaneChange('KEEP_RIGHT', this.lane - 1);
            }
            return;
        }
        lc.phase = 'IDLE';
    }

    _overtakePassed() {
        const tg = this.lc.target;
        const f = this._frame;
        if (!tg || !tg.collider) return true;
        if (tg.active === false) return true;          // xe kia đã despawn
        if (!f) return false;
        const dx = tg.collider.x - this.collider.x;
        const dz = tg.collider.z - this.collider.z;
        const t = dx * f.ux + dz * f.uz;               // >0: trước mặt
        if (t > 0) return false;                       // vẫn còn phía trước
        // thêm khe an toàn khi cắt về
        return (-t - this.vehLen) > 8 && (this.scan.leaderGap === Infinity || this.scan.leaderGap > 40);
    }

    _abortLaneChange() {
        const lc = this.lc;
        lc.phase = 'IDLE';
        lc.kind = null;
        lc.target = null;
        lc.cooldown = 5 + this.random() * 6;      // hysteresis: không lắc lư
        this.overtakeCooldown = lc.cooldown;
        if (this.meta) this.targetLaneOffset = this._laneCenter(this.lane);
        this.overtakeTarget = null;
    }

    _finishLaneChange() {
        const lc = this.lc;
        lc.phase = 'IDLE';
        lc.kind = null;
        lc.target = null;
        lc.cooldown = 2 + this.random() * 3;
        this.overtakeCooldown = lc.cooldown;
        this.overtakeTarget = null;
    }

    // ------------------------------------------------- FSM tấp lề (lề đường)
    _maybeRequestStop(dt) {
        const meta = this.meta, f = this._frame;
        if (this.fleeing) return;   // vừa gây tai nạn chạy trốn: KHÔNG tấp lề đàng tử tế
        if (!meta || !f) return;
        if (!meta.shoulderAllowed) return;
        if (this.lane !== 0 || this.turning) return;
        if (this.lc.phase !== 'IDLE') return;
        const myT = this.progress * f.len, remain = f.len - myT;
        if (myT < 40 || remain < 40) return;                 // tránh giao lộ/cuối đoạn
        if (!(this.scan.leaderGap === Infinity || this.scan.leaderGap > 40)) return;
        // Có xe bám sát phía sau -> đừng tấp: nó sẽ xếp hàng sau mình và khe
        // nhập lại (MERGE_CHECK) không bao giờ mở -> deadlock nguyên con dốc.
        if (!(this.scan.rearGap === Infinity || this.scan.rearGap > 20)) return;
        if (this.speed < 3) return;
        // BUS_DRIVER: 67% xe khách tấp lề khi có bến phía trước. Quyết định
        // bốc MỘT LẦN/bến (latch), không tung đồng xu mỗi frame. Bến thật
        // nằm ở POI (14 bến + 3 bến lớn + 69 điểm dừng), không chỉ ở node
        // `bus_station` — node đó thường nằm trên đường nội bộ, không có lề.
        let nearStation = false;
        let stationRef = null;
        if (this.profile.isBus && remain < 260) {
            const station = this._upcomingBusStop(remain, f);
            if (station && station.ahead < 160) {
                nearStation = true;
                stationRef = station.ref;
                if (this._busStopNodeId !== station.id) {
                    this._busStopNodeId = station.id;
                    // Xe khách: busStopProbability (0.3) quyết định vào bến hay đi thẳng.
                    // Bến có bays → ưu tiên vào bến (parking FSM). Bến không có bays
                    // → rơi về roadside stop (FSM tấp lề cũ, probability thấp hơn).
                    const hasBays = stationRef.busBays && stationRef.busBays.length > 0;
                    const prob = hasBays ? (this.profile.busStopProbability || 0.3) : 0.15;
                    this._busStopGo = this.random() < prob;
                }
                if (!this._busStopGo) return;
                // Nếu bến có bays trống → kích hoạt station parking FSM thay vì roadside stop.
                if (stationRef.busBays && stationRef.busBays.length > 0) {
                    const entered = this._maybeEnterStation(stationRef);
                    if (!entered) this._busStopGo = false; // bến đầy -> bỏ vào bến này, đi thẳng
                    return;
                }
            }
        }
        const chance = nearStation ? 1 : this.profile.roadsideStopChance * dt;
        if (this.random() > chance) return;

        const parkOffset = Math.max(this._laneCenter(0) + 0.4, meta.half - Math.max(0.9, this.vehHalfWid));
        this.stop.phase = 'DECELERATING';
        this.stop.offset = clamp(parkOffset, this._laneCenter(0), this._maxOffset());
        this.stop.timer = 0;
        this.stop.hold = 0;
        this.stop.station = stationRef ? (stationRef.id || null) : null;
        this.targetLaneOffset = this._laneCenter(this.lane);
        this.targetSpeed = Math.min(this.targetSpeed, 6);
        this.state = AI_STATE.DECELERATING;
        if (stationRef) this.busStopNode = stationRef;
    }

    // Bến phía trước theo POI thật của map (ưu tiên node bus_station nếu có).
    // Không cấp phát mảng mới; chỉ đọc dữ liệu graph đã load sẵn.
    _upcomingBusStop(remain, f) {
        const node = this._getNode(this.direction === 0 ? f.seg.to : f.seg.from);
        if (node && (node.type === 'bus_station' || node.type === 'BUS_STATION')) {
            return { id: node.id, ref: node, ahead: remain };
        }
        const pois = this.roadGraph && this.roadGraph.pois;
        if (!pois || !pois.length) return null;
        let best = null;
        for (let i = 0; i < pois.length; i++) {
            const p = pois[i];
            const type = p && p.type;
            if (type !== 'BUS_STATION' && type !== 'MAJOR_BUS_TERMINAL' && type !== 'BUS_STOP') continue;
            // Stations có bays (parking FSM) project theo accessPos (điểm NỐI
            // bến với đường, nằm trên đường) — KHÔNG dùng POI center (lệch 60-170m).
            // Các điểm dừng bên đường (không bays) vẫn dùng position + lateral 35m.
            const hasBays = p.busBays && p.busBays.length > 0;
            const pos = (hasBays && p.accessPos) ? p.accessPos : p.position;
            if (!pos) continue;
            const latMax = hasBays ? 45 : 35;
            const dx = pos.x - this.collider.x, dz = pos.z - this.collider.z;
            const ahead = dx * f.ux + dz * f.uz;
            if (ahead < -8 || ahead > remain + 80) continue;
            if (Math.abs(dx * f.rx + dz * f.rz) > latMax) continue;
            if (!best || ahead < best.ahead) {
                best = { id: p.id || `${pos.x.toFixed(1)},${pos.z.toFixed(1)}`, ref: p, ahead };
            }
        }
        return best;
    }

    _stopFSM(dt) {
        const st = this.stop, meta = this.meta;
        if (!meta) { st.phase = 'IDLE'; return; }

        if (st.phase === 'DECELERATING') {
            this.state = AI_STATE.DECELERATING;
            this.targetLaneOffset = this._laneCenter(this.lane);
            this.targetSpeed = Math.min(this.targetSpeed, 6);
            const fNow = this._frame;
            const remain = fNow ? fNow.len - this.progress * fNow.len : 999;
            if (this.speed < 6 || remain < 45) {
                st.phase = 'PULL_OVER';
                st.timer = 0;
            }
            return;
        }

        if (st.phase === 'PULL_OVER') {
            this.state = AI_STATE.PULLING_OVER;
            this.targetLaneOffset = st.offset;
            this.targetSpeed = 0;
            if (this.scan.leaderGap < 12 && this.speed > 6) {
                // Bị xe khác chắn lối ra -> bỏ ý định, về làn (không lao ra)
                st.phase = 'IDLE';
                this.targetLaneOffset = this._laneCenter(this.lane);
                return;
            }
            if (this.speed < 0.4) {
                this.speed = 0; this.accel = 0;
                st.phase = 'PARKED';
                st.timer = 20;                            // đúng 20 giây
                this.state = AI_STATE.STOPPED;
                this.parkTimer = st.timer;
            }
            return;
        }

        if (st.phase === 'PARKED') {
            this.speed = 0; this.accel = 0;
            this.targetSpeed = 0;
            this.state = AI_STATE.STOPPED;
            st.timer -= dt;
            this.parkTimer = st.timer;
            if (st.timer <= 0) {
                st.phase = 'MERGE_CHECK';
                st.timer = 0; st.hold = 0;
                this.state = AI_STATE.MERGING;
            }
            return;
        }

        if (st.phase === 'MERGE_CHECK') {
            this.state = AI_STATE.MERGING;
            this.targetSpeed = 0;
            this.targetLaneOffset = st.offset;
            st.timer += dt;
            const ok = this._gapOk(this.scan.candFrontGap, this.scan.candRearGap, this.scan.candRearSpeed);
            // Nhập "trườn": xe sau ĐÃ DỪNG mà còn đủ chỗ (>=8m). Khe chuẩn
            // (24m) không bao giờ tới khi hàng xe đã dựng sau lưng mình — chờ
            // mãi = chặn nguyên đoạn đường. Xe sau đứng yên nên vào làn an toàn.
            const creep = this.scan.candFrontGap >= 6 &&
                this.scan.candRearGap >= 8 && this.scan.candRearSpeed <= 1.5;
            // Zipper merge (Phase 4): xe sau tại làn đích đang chậm hơn mình
            // (hiệu ứng nhường/phanh) -> cho nhập làn ngay với khe nhỏ hơn,
            // tránh cả 2 xe dừng chồng nhau ở mép đường (deadlock merge).
            const rearYielding = this.scan.candRearGap < Infinity &&
                this.scan.candRearGap < 18 &&
                this.scan.candRearSpeed <= Math.max(0, this.speed - 0.5) &&
                this.scan.candFrontGap >= 6;
            // Chốt thời gian (liveness): >15s mà vẫn kẹt thì vào khi có tối
            // thiểu chỗ; >25s chỉ cần xe sau chậm (đủ để không bị húc đuôi).
            const desperate = st.timer > 15 && this.scan.candFrontGap >= 6 &&
                this.scan.candRearSpeed <= 3 && (st.timer > 25 || this.scan.candRearGap >= 4);
            st.hold = (ok || creep || desperate) ? st.hold + dt : 0;
            if (st.hold > 0.25) {
                st.phase = 'MERGE_IN';
                this.targetLaneOffset = this._laneCenter(0);
                this.targetSpeed = (this.meta ? this.meta.speedMs * this.profile.speedFactor : 6) * 0.6;
            }
            // Không an toàn -> CHỜ (vẫn có nhánh creep/desperate ở trên để
            // không bao giờ chờ vĩnh viễn).
            return;
        }

        if (st.phase === 'MERGE_IN') {
            this.state = AI_STATE.MERGING;
            this.targetLaneOffset = this._laneCenter(0);
            if (this.scan.leaderGap < 8 && this.scan.leaderGap > -this.vehLen && this.speed < 4) {
                // xe trước chắn ngay đầu làn -> đứng chờ lại
                this.targetSpeed = 0;
                return;
            }
            this.targetSpeed = (this.meta ? this.meta.speedMs * this.profile.speedFactor : 6) * 0.7;
            if (Math.abs(this.laneOffset - this.targetLaneOffset) < 0.15 &&
                this.speed > this.targetSpeed * 0.5) {
                st.phase = 'IDLE'; st.hold = 0; st.station = null;
                this.busStopNode = null;
                this.lane = 0;
                this.state = AI_STATE.DRIVING;
            }
        }
    }

    // ---------------------------------------------------------- STATION PARKING FSM
    // Xe khách vào bến: ROUTING_TO_BAY → PARKING → PARKED → ROUTING_OUT → IDLE.
    // Dùng A* để route vào/ra bến (station internal roads nằm trong graph).
    // Bay position = bay node position (khớp stations.json baySlots).

    // Kích hoạt station parking khi xe quyết định vào bến.
    _maybeEnterStation(stationPoi) {
        const st = this.station;
        if (st.phase !== 'IDLE') return;
        const tm = this._trafficManager;
        if (!tm) return;
        const bays = stationPoi.busBays;
        if (!bays || !bays.length) return;
        // Ưu tiên bay xa center (rìa sân), giữ giữa sân trống.
        const stationCenter = { x: stationPoi.position.x, z: stationPoi.position.z };
        let bestBay = null;
        let bestDist = -1;
        for (const b of bays) {
            if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
            if (!tm.isBayFree(b.x, b.z)) continue;
            const d = hypot2(b.x - stationCenter.x, b.z - stationCenter.z);
            if (d > bestDist) { bestDist = d; bestBay = b; }
        }
        if (!bestBay) return false; // bến đầy → tiếp tục hành trình
        st.phase = 'ROUTING_TO_BAY';
        st.targetStationId = stationPoi.id || null;
        st.targetBay = bestBay;
        st.dwellTimer = 0;
        st.exitGoalNodeId = null;
        st.reserved = false;
        this.stop.phase = 'IDLE';
        this.setGoal(bestBay.node);
        this.state = AI_STATE.ACCELERATING;
        return true;
    }

    // AI tới đúng bay node trong phase ROUTING_TO_BAY → đỗ xe.
    _enterStationParking() {
        const st = this.station;
        if (st.phase !== 'ROUTING_TO_BAY') return;
        const bay = st.targetBay;
        if (!bay) { st.phase = 'IDLE'; return; }
        if (this._trafficManager) {
            this._trafficManager.markBayBusy(bay.x, bay.z);
            st.reserved = true;
        }
        st.phase = 'PARKING';
        this.speed = 0;
        this.accel = 0;
        this.targetSpeed = 0;
        this.heading = bay.heading || this.heading;
        this.targetHeading = this.heading;
        this.state = AI_STATE.STOPPED;
        st.dwellTimer = 30 + this.random() * 90;
    }

    // FSM station parking — gọi mỗi tick từ _decide.
    _stationFSM(dt) {
        const st = this.station;
        if (st.phase === 'IDLE') return;
        if (st.phase === 'PARKING') {
            st.phase = 'PARKED';
            this.state = AI_STATE.STOPPED;
            this.targetSpeed = 0;
            return;
        }
        if (st.phase === 'PARKED') {
            st.dwellTimer -= dt;
            this.parkTimer = st.dwellTimer;
            this.targetSpeed = 0;
            if (st.dwellTimer <= 0) this._exitStationParking();
            return;
        }
        if (st.phase === 'ROUTING_OUT') {
            return; // route ra, khi tới goal sẽ clear state (xử lý trong _handleJunction)
        }
    }

    // Route từ bay node ra đường chính.
    _exitStationParking() {
        const st = this.station;
        if (st.phase !== 'PARKED') return;
        st.phase = 'ROUTING_OUT';
        const rg = this.roadGraph;
        const bayNode = st.targetBay ? st.targetBay.node : null;
        if (!bayNode) { this._clearStationState(); return; }
        // access_node của station (nối bến với đường chính).
        const stationPoi = rg.pois ? rg.pois.find(p => p.id === st.targetStationId) : null;
        const exitNode = stationPoi ? (stationPoi.accessNode || stationPoi.anchorNode) : null;
        if (exitNode && typeof rg.findPath === 'function') {
            const path = rg.findPath(bayNode, exitNode);
            if (path && path.length) {
                st.exitGoalNodeId = exitNode;
                this.setGoal(exitNode);
                this.targetSpeed = 5;
                this.state = AI_STATE.ACCELERATING;
                return;
            }
        }
        // Fallback: nearest main-road node.
        const bn = rg.getNode(bayNode);
        if (bn && rg.nearestNode) {
            const nearest = rg.nearestNode(bn.x, bn.z);
            if (nearest && nearest.id !== bayNode) {
                st.exitGoalNodeId = nearest.id;
                this.setGoal(nearest.id);
                this.targetSpeed = 5;
                this.state = AI_STATE.ACCELERATING;
                return;
            }
        }
        this._clearStationState();
        this.state = AI_STATE.DRIVING;
    }

    // Release bay + clear station state.
    _clearStationState() {
        const st = this.station;
        if (st.reserved && st.targetBay && this._trafficManager) {
            this._trafficManager.releaseBay(st.targetBay.x, st.targetBay.z);
        }
        st.phase = 'IDLE';
        st.targetStationId = null;
        st.targetBay = null;
        st.dwellTimer = 0;
        st.exitGoalNodeId = null;
        st.reserved = false;
    }

    // Hành vi VN "không hoàn hảo nhưng tin được" — chỉ theo xác suất,
    // mọi thứ vẫn nằm trong vật lý (giãn cách/tốc độ hợp lý).
    _vnBehavior(dt) {
        if (this.aiLevel === 'FAR') return;
        const p = this.profile;
        if (this.vn.tailgateTimer <= 0 && this.random() < p.recklessChance * dt * 0.15) {
            this.vn.tailgateTimer = 4 + this.random() * 6;      // bám gần hơn 1 chút
        }
        if (this.vn.boostTimer <= 0 && this.random() < p.recklessChance * dt * 0.2) {
            this.vn.boostTimer = 3 + this.random() * 5;         // vượt nhẹ giới hạn
        }
    }

    // ----------------------------------------- "học sinh cá biệt trốn GDCD"
    // Spawn hiếm (GDCD_SKIPPER ~3%). Mỗi con chỉ biết đúng 1 tình huống:
    //   1: gây tai nạn rồi bỏ chạy  (kích từ manager: gdcdHitRun khi va chạm)
    //   2: vượt xe bất chấp         (bỏ cổng khe an toàn -> COMMIT ngay)
    //   3: "đường này bố tao xây"   (đi sát tâm đường ép xe ngược chiều tách)
    // Mọi mọi thứ vẫn là vỏ bus trên bitum: IDM + emergency brake không bao giờ
    // cho xe xuyên nhau; laneOffset bị clamp trong _min/_maxOffset.
    _gdcdBehavior(dt) {
        const meta = this.meta, f = this._frame;
        // Đang bỏ chạy (case 1): nhấn ga hết bình. TTL `fleeT` do manager đếm
        // từng frame — AI không trừ nữa (tránh trừ đôi, TTL giữ đúng 12-18s).
        // Đặt TRƯỚC guard FAR để xe fleeing vẫn được boost khi đã ra xa.
        if (this.fleeing) {
            if (meta && f) this.targetSpeed = Math.max(this.targetSpeed, meta.speedMs * 1.25);
            this.state = AI_STATE.FLEEING;
            return;
        }
        if (!meta || !f || this.aiLevel === 'FAR') return;
        if (this._gdcdCd > 0) this._gdcdCd -= dt;
        if (!this.gdcdCase) return;

        // CASE 3 act đang diễn: trán bám TÂM đường (0.22*half — luôn phía
        // đúng chiều nhờ _minOffset, ép xe ngược chiều phải phanh/tách).
        // Đang giải cứu kẹt (_stuckT > 2 = 2 xe đối đầu cùng bám tâm) -> hạ
        // act NGAY, kẻo override target của _updateStuckEscape = chết đạo. Đặt
        // cd ngắn để act không kích lại ngay cùng frame (tránh lặp vô tận).
        if (this.gdcdCase === 3 && this._stuckT > 2) {
            this._gdcdT = 0;
            this._gdcdCd = 2 + this.random() * 4;
        }
        if (this.gdcdCase === 3 && this._gdcdT > 0) {
            this._gdcdT -= dt;
            if (this._gdcdT <= 0) {
                this._gdcdCd = 20 + this.random() * 25;
            } else {
                this.targetLaneOffset = clamp(meta.half * 0.22, this._minOffset(), this._maxOffset());
            }
            return;
        }
        if (this._gdcdCd > 0) return;

        // CASE 3 kích: đường trống phía trước + đủ nhanh → "làm tới" 8-15s.
        if (this.gdcdCase === 3 && !this.turning && this.speed > 6 &&
            this.stop.phase === 'IDLE' && this.lc.phase === 'IDLE' &&
            (this.scan.leaderGap === Infinity || this.scan.leaderGap > 40)) {
            this._gdcdT = 8 + this.random() * 7;
            this.speak?.(GDCD_QUOTES.OWNER);
            return;
        }

        // CASE 2 kích: thấy xe chậm phía trước là vượt — KHÔNG chờ CHECK khe
        // an toàn. Là mascot "An toàn giao thông là hạnh phúc của mọi nhà…".
        if (this.gdcdCase === 2 && meta.laneChangeAllowed && meta.lanesPerDir >= 2 &&
            this.lc.phase === 'IDLE' && this.stop.phase === 'IDLE' && !this.turning &&
            this.speed > 4 && this.lane < meta.lanesPerDir - 1 &&
            this.scan.leaderGap < Infinity && this.scan.leaderGap < this.profile.followingDistance * 4 &&
            this.scan.leaderSpeed > 0) {
            this.lc.phase = 'COMMIT';
            this.lc.kind = 'OVERTAKING_MOVE';
            this.lc.target = this.scan.leader || null;
            this.lc.targetLane = Math.min(meta.lanesPerDir - 1, this.lane + 1);
            this.lc.timer = 0; this.lc.badT = 0;
            this.overtakeCooldown = 0;
            this.speak?.(GDCD_QUOTES.OVERDRIVE);
            this._gdcdCd = 16 + this.random() * 20;
        }
    }

    // Manager gọi khi xe này VỪA va chạm THẬT (narrow overlap đã xác nhận).
    // Chỉ case 1 phản ứng: "Tao không biết gì hết!" -> quay đầu 180° tại chỗ
    // (_uTurn chuẩn của game), nhấn ga, fleeT TTL — manager despawn sớm.
    gdcdHitRun() {
        if (this.isStatic || this.fleeing || this.gdcdCase !== 1) return false;
        this.fleeing = true;
        this.fleeT = 12 + this.random() * 6;
        this.stop.phase = 'IDLE'; this.stop.hold = 0;
        this.lc.phase = 'IDLE'; this.lc.kind = null; this.lc.target = null;
        this._uTurn();                                // quay đầu 180° tại chỗ
        this.state = AI_STATE.FLEEING;
        this.speak?.(GDCD_QUOTES.HIT_RUN);
        return true;
    }

    // ---------------------------------------------------------- tích phân
    // Chạy MỖI FRAME bất kể LOD -> xe không đóng băng / không nhảy cóc.
    // PHASE 8 — Động cơ/hộp số/tải trọng dùng chung physics core với xe người chơi.
    // IDM (bên dưới) quyết định Ý ĐỊNH; computeVehicleForces thực thi → gia tốc thật
    // theo khối lượng xe, tỉ số truyền, mô-men, bám đường, cản lăn/khí động/dốc.
    _updateEngineDynamics(dt) {
        // massInfo dựng 1 lần khi biết kind (TrafficManager gán vehicleKind SAU constructor)
        if (!this.engine.massInfo) {
            const kind = this.vehicleKind || 'BUS';
            const massKg = kind === 'CAR' ? 1350 : kind === 'VAN16' ? 3500 : kind === 'TRUCK' ? 8000 : kind === 'SEMI' ? 9200 : 12000;
            this.engine.massInfo = makeSimpleMassInfo(massKg, kind === 'CAR' ? 0.6 : 1.1);
            this.engine.massNorm = clamp(massKg / 4000, 0.6, 1.8);
        }
        // Bề mặt đoạn đường đang chạy (cùng bảng SEGMENT_SURFACE_MAP của player)
        const seg = (this.meta && this.meta.seg) || (this.roadGraph && this.roadGraph.getSegment ? this.roadGraph.getSegment(this.currentSegmentId) : null);
        const props = getSurfaceProperties(seg || null);
        this.engine.wet = props.wet;
        this.engine.grip = props.tireGrip;
        this.engine.surfaceRoughness = props.roughness;
        // Độ dốc đoạn (từ cao độ node — cùng nguồn với map)
        let gradeRad = 0;
        const f = this._frame;
        if (f) {
            const dy = f.p1.y - f.p0.y;
            // f.len đã là hypot2(p1.x-p0.x, p1.z-p0.z) lúc _updateFrame() —
            // tính lại Math.hypot ở đây là trùng việc (~5 ms/s khi có nhiều xe).
            gradeRad = Math.atan2(dy, f.len || 1) * (this.direction === 0 ? 1 : -1);
        }
        // IDM → pedal
        const aDes = this.accel;   // ý định gia tốc (chưa kẹp)
        const acc = this.profile.acceleration;
        let throttle = 0, brake = 0;
        if (aDes >= 0.05) throttle = clamp(aDes / Math.max(acc, 0.5), 0, 1);
        else if (aDes <= -0.05) brake = clamp(-aDes / Math.max(this.profile.emergencyDecel, 0.5), 0, 1);
        // Hộp số tự động — CÙNG hàm selectGear với player (RPM + vùng trễ).
        // gear được giữ trong engine → có trạng thái hysteresis giữa các frame,
        // không còn chặn cứng 12/28/52/82 km/h riêng lẻ như trước.
        const kmh = Math.abs(this.speed) * 3.6;
        this.engine.gear = selectGear(kmh, this.engine.gear || 1);
        const gear = this.engine.gear;
        const forces = computeVehicleForces(
            this.speed, throttle, brake, gear, false,
            this.engine.massInfo, gradeRad, this.engine.wet, this.engine.grip, null,
            this.latAccel || 0
        );
        this.accel = forces.accelLong;
        this.engine.rpm = forces.engineRPM;
        this.engine.load = Math.min(1, forces.engineTorque / 800);
        // EMA gia tốc dài — dùng cho body motion (pitch)
        this.accLongFiltered += (this.accel - this.accLongFiltered) * Math.min(1, dt * 8);
    }

    _integrate(dt) {
        if (!this._frame && !this._updateFrame()) return;

        if (this.stop.phase === 'PARKED') { this.speed = 0; this.accel = 0; }

        // PHASE 8 — gia tốc THẬT từ computeVehicleForces (khối lượng xe, tỉ số truyền,
        // mô-men, bám đường, cản lăn/khí động). emergencyDecel vẫn do IDM quyết định
        // khi cần phanh gấp; forces chỉ kẹp theo giới hạn vật lý của lốp.
        this._updateEngineDynamics(dt);

        this.speed = Math.max(0, this.speed + this.accel * dt);
        if (this.targetSpeed <= 0.05 && this.speed < 0.2 && this.accel <= 0) { this.speed = 0; this.accel = 0; }

        // chuyển dịch ngang: đổi làn giữ vận tốc ngang ~1.6-3.2 m/s (mượt).
        // Lệch > 4m = vừa thoát ngã (phân rã lại toạ độ theo trục mới) ->
        // nhập làn nhanh hơn (5 m/s) để thời gian "ngoài làn" ngắn nhất.
        // ⚠ Giữ ngưỡng 4m: hạ xuống 1.5 từng làm xe rẽ ngang 5m/s (quỹ
        // đạo chéo) cắt qua xe đang đứng ở làn đích -> overlap nghìn frame.
        const diff = this.targetLaneOffset - this.laneOffset;
        if (Math.abs(diff) > 0.002) {
            const rate = (this.lc.phase === 'COMMIT')
                ? clamp(1.6 + this.speed * 0.08, 1.6, 3.2)
                : (Math.abs(diff) > 4 ? 5 : 2.4);
            const step = Math.min(Math.abs(diff), rate * dt);
            this.laneOffset += (diff > 0 ? step : -step);
        } else {
            this.laneOffset = this.targetLaneOffset;
        }

        const f = this._frame;
        this.progress += (this.speed / f.len) * dt;
        // _entryWait > 0: đang giữ xe tại node chờ cửa ra — vẫn phải vào
        // junction mỗi frame để đếm timeout, kể cả khi speed về 0 (progress
        // không tăng nên < 1.0).
        if (this.progress >= 1.0 || this._entryWait > 0) {
            this._handleJunction(dt);
            if (!this._frame && !this._updateFrame()) return;
        }
        this.progress = clamp(this.progress, Math.min(this._progFloor, 0), 0.9999);
        if (this.progress >= 0 && this._progFloor < 0) this._progFloor = 0;
        this._updatePositionFromSegment();
        this._updateHeading(dt);
    }

    // ---------------------------------------------------------- junction
    _handleJunction(dt = 0) {
        const seg = this._getSegment(this.currentSegmentId);
        if (!seg) { this._recover(); return; }
        const curId = this.direction === 0 ? seg.to : seg.from;
        const node = this._getNode(curId);
        if (!node?.connections?.length) { this._uTurn(); return; }

        // Đã tới đích -> chọn đích mới (rule 57: xe PHẢI có đường đi)
        if (this.goalNodeId && curId === this.goalNodeId) {
            // Station parking: tới bay node → đỗ; tới exit node → clear state.
            if (this.station.phase === 'ROUTING_TO_BAY') {
                this._enterStationParking();
                return; // đỗ ở bay, không tiếp tục qua node tiếp theo
            } else if (this.station.phase === 'ROUTING_OUT') {
                this._clearStationState();
                this._retarget();
                return;
            } else {
                this._retarget();
            }
        }

        // 1) đi theo path đã lên kế hoạch
        if (this.pathNodes.length > 0 && this.currentPathIndex < this.pathNodes.length - 1) {
            const nextNodeId = this.pathNodes[this.currentPathIndex + 1];
            const nextSeg = node.connections.find(id => {
                const s = this._getSegment(id);
                return s && (s.from === nextNodeId || s.to === nextNodeId);
            });
            if (nextSeg) {
                if (this._enterNewSegment(nextSeg, curId, dt)) this.currentPathIndex++;
                return;
            }
            this.pathNodes = [];            // path hỏng -> tính lại
        }

        // 2) hết path -> tính lại A* (1 lần, không phải mỗi ngã).
        //    Hết budget thì đánh dấu pending cho manager cấp lượt sau —
        //    KHÔNG gọi findPath ở đây (N5000: A* 40ms, cấm mỗi ngã).
        if (this.goalNodeId && this.pathNodes.length === 0) {
            if (this._canRetarget === false) {
                this._pathPending = true;
            } else {
                const from2 = this._curNodeId();
                if (from2 && from2 !== this.goalNodeId &&
                    typeof this.roadGraph.findPath === "function") {
                    const p2 = this.roadGraph.findPath(from2, this.goalNodeId, this.currentSegmentId);
                    if (p2 && p2.length) { this.pathNodes = p2; this.currentPathIndex = 0; this._pathFails = 0; }
                    else {
                        // A* thất bại (đích bị cô lập) -> đổi đích sau 2 lần liên tiếp
                        this._pathFails++;
                        if (this._pathFails >= 2) { this._retarget(); this._pathFails = 0; }
                    }
                }
            }
        }
        if (this.goalNodeId && this.pathNodes.length === 0 &&
            typeof this.roadGraph.nextSegmentToward === "function") {
            const nextSegId = this.roadGraph.nextSegmentToward(curId, this.goalNodeId, this.currentSegmentId);
            if (nextSegId) {
                const s2 = this._getSegment(nextSegId);
                // Phase 2: không cho AI nhảy sang segment khác tầng nếu không có connector hợp lệ.
                if (s2 && this._canTraverseConnection(this._seg(), s2)) { this._enterNewSegment(s2, curId, dt); return; }
            }
        }

        // 3) chưa có đích -> rẻ nhất, cấm U-turn tại ngã
        const outs = typeof this.roadGraph.neighbors === "function"
            ? this.roadGraph.neighbors(curId)
            : node.connections.map(id => ({ seg: id, to: null, cost: 1, len: 1 }));
        const cand = outs.filter(c => {
            if (c.seg === this.currentSegmentId) return false;
            const ns = this._getSegment(c.seg);
            return this._canTraverseConnection(this._seg(), ns);
        });
        if (cand.length === 0) { this._uTurn(); return; }
        let best = cand[0];
        for (const c of cand) {
            if ((c.cost / (c.len || 1)) < (best.cost / (best.len || 1))) best = c;
        }
        const nextSeg = this._getSegment(best.seg);
        if (!nextSeg) { this._uTurn(); return; }
        this._enterNewSegment(nextSeg, curId, dt);
    }

    // Vào segment mới CHỈ KHI cửa ra chưa bị xe cùng chiều chiếm. 2 xe cùng
    // rẽ vào 1 đoạn lúc này từng chồng prog ~0.1 lên nhau (đứng chết stack).
    // Bị chặn -> giữ xe tại node (progress gần 1, giảm tốc), đếm timeout:
    // quá ENTRY_WAIT_MAX mà xe trong cửa ra vẫn đứng đó (nó cũng kẹt) thì
    // vào anyway để không chết đạo — sau đó IDM + collision avoidance lo.
    _enterNewSegment(nextSeg, curId, dt) {
        if (this._entryOccupied(nextSeg, curId)) {
            this._entryWait += dt || (1 / 30);
            if (this._entryWait < ENTRY_WAIT_MAX) {
                this.progress = Math.min(this.progress, 0.9999);
                if (this.speed > 1.5) { this.speed = 1.5; }
                this.accel = Math.min(this.accel, -3);
                return false;
            }
        }
        this._entryWait = 0;
        this._setNewSegment(nextSeg, curId);
        return true;
    }

    // Xe khác đang đứng trong vùng cửa ra (0 -> this.vehLen+14m) của segment đích,
    // cùng chiều -> chặn. O(N) với N = số xe active, chỉ chạy khi tới ngã.
    _entryOccupied(nextSeg, curId) {
        const vehs = this._lastVehicles;
        if (!vehs || !vehs.length) return false;
        const dir = nextSeg.from === curId ? 0 : 1;
        const a = this._getNode(dir === 0 ? nextSeg.from : nextSeg.to);
        const b = this._getNode(dir === 0 ? nextSeg.to : nextSeg.from);
        if (!a || !b) return false;
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = hypot2(dx, dz) || 1;
        const ux = dx / len, uz = dz / len;
        const win = this.vehLen + 14;
        for (let i = 0; i < vehs.length; i++) {
            const o = vehs[i];
            if (!o || o === this || !o.collider || o.isStatic) continue;
            if (o.currentSegmentId !== nextSeg.id) continue;
            if (typeof o.direction === 'number' && o.direction !== dir) continue;
            const t = (o.collider.x - a.x) * ux + (o.collider.z - a.z) * uz;
            // t âm = vừa rẽ vào, tâm xe chưa vượt điểm đầu segment (progr-
            // ess decompose ra số âm khi cua). Mở tới -this.vehLen để bắt cả
            // xe đứng sờ sờ ngay cửa với prog -0.03 (trước đó window -2m
            // để lọt -> xe thứ 2 ùa vào đè lên).
            if (t >= -this.vehLen && t < win) return true;
        }

        // (2) KHOÁ NODE: hai xe không được cùng "vật chất hoá" tại một node
        // trong cùng lúc, KỂ CẢ khi chúng rẽ vào hai NHÁNH KHÁC NHAU. Vòng
        // lặp trên chỉ kiểm segment đích (cùng segment + cùng chiều) nên hai
        // xe rời node theo hai nhánh vẫn đứng chồng nhau ngay tại node:
        // harness đo 5 cặp chồng 700+ tick, nặng nhất 382 tick / sâu 3.47m.
        // Quy tắc ưu tiên: xe GẦN NODE hơn thì đi trước (trực giác ngã rẽ —
        // ai tới vạch trước đi trước). Đây là trật tự toàn cục một chiều theo
        // khoảng cách nên KHÔNG thể có deadlock hai xe cùng nhường nhau —
        // bản tie-break theo chiều chiếu `ahead` trước đây làm cả 2 nhánh
        // thấy đối phương ở trước mình (harness: xe 37 đứng v=0 suốt 60s tại
        // node s_4504 vì cả nó và xe 24 đều thấy "ahead > 0"). Chênh lệch
        // < 0.3m coi là hoà -> tie-break theo id (id nhỏ đi trước). Quá
        // ENTRY_WAIT_MAX (5s) vẫn vào để không chết đạo.
        const myHalf = this.vehLen * 0.5;
        const myId = (this.id != null) ? this.id : 1e9;
        const myDn = hypot2(this.collider.x - a.x, this.collider.z - a.z);
        for (let i = 0; i < vehs.length; i++) {
            const o = vehs[i];
            if (!o || o === this || !o.collider || o.isStatic) continue;
            if (o.currentSegmentId === nextSeg.id) continue;   // đã xét ở trên
            const oLen = (typeof o.vehLen === 'number' && o.vehLen > 0) ? o.vehLen : this.vehLen;
            const oDn = hypot2(o.collider.x - a.x, o.collider.z - a.z);
            if (oDn > myHalf + oLen * 0.5 + 0.5) continue;      // nó đã rời node
            if (oDn < myDn - 0.3) return true;   // nó gần node hơn -> mình chờ
            if (Math.abs(oDn - myDn) <= 0.3) {
                const oId = (o.id != null) ? o.id : -1;
                if (oId < myId) return true;     // hoà -> id nhỏ đi trước
            }
        }
        return false;
    }

    // Đích mới. Ưu tiên POI thật (bến/trạm nghỉ/cây xăng) gần, không có
    // thì chọn node đường lớn 0.4-2.5km. Đích phải CÙNG thành phần liên
    // thông với xe, nếu không A* không ra đường.
    // ⚠ CHỈ CHẠY A* MỘT LẦN ở đây. Các ngã khác đi theo pathNodes; chỉ
    // khi hết path / path hỏng mới tính lại (N5000: A* 40ms là cấm mỗi ngã).
    // Budget A* (do TrafficManager cấp) CHỈ gate việc findPath — KHÔNG được
    // chặn gán đích. Trước đây `if (_canRetarget===false) return` làm đích
    // cũ bị stale ở hầu hết xe: đo runtime 20/43 xe false, 33/43 không path
    // => xe rơi về fallback "rẻ nhất" thay vì route thật.
    setGoal(nodeId) {
        this.goalNodeId = nodeId || null;
        this.pathNodes = [];
        this.currentPathIndex = 0;
        this._pathFails = 0;
        this._pathPending = false;
        const from = this._curNodeId();
        if (!this.goalNodeId || !from ||
            typeof this.roadGraph.findPath !== "function") return;
        if (this._canRetarget === false) {
            this._pathPending = true;   // đích đã có, chỉ chờ lượt A*
            return;
        }
        const p = this.roadGraph.findPath(from, this.goalNodeId, this.currentSegmentId);
        if (p && p.length) {
            this.pathNodes = p;
            this.currentPathIndex = 0;
        }
    }

    // TrafficManager gọi TỐI ĐA 1 lần / 0.5s cho xe có A* bị hoãn.
    resolvePendingPath() {
        if (!this._pathPending || !this.active || this.isStatic) return;
        this._pathPending = false;
        const from = this._curNodeId();
        if (!from || !this.goalNodeId ||
            typeof this.roadGraph.findPath !== "function") return;
        const p = this.roadGraph.findPath(from, this.goalNodeId, this.currentSegmentId);
        if (p && p.length) {
            this.pathNodes = p;
            this.currentPathIndex = 0;
            this._pathFails = 0;
        } else {
            this._pathFails++;
        }
    }

    // API cũ từng là stub -> nối thẳng vào setGoal (không còn placeholder).
    setDestination(endNodeId) { this.setGoal(endNodeId); }

    _curNodeId() {
        const s = this._getSegment(this.currentSegmentId);
        if (!s) return null;
        return this.direction === 0 ? s.to : s.from;
    }

    _retarget() {
        const rg = this.roadGraph;
        if (!rg || typeof rg.neighbors !== "function") { this.goalNodeId = null; return; }
        const hereId = this._curNodeId();
        const here = hereId ? rg.getNode(hereId) : null;
        if (!here) { this.goalNodeId = null; return; }
        const ox = here.x, oz = here.z;

        // 1) POI thật trong 350m-6km
        if (rg.pois && rg.pois.length && this.random() < 0.55) {
            const cand = [];
            for (const p of rg.pois) {
                const d = hypot2(p.position.x - ox, p.position.z - oz);
                if (d < 350 || d > 6000) continue;
                cand.push(p);
            }
            if (cand.length) {
                const pick = cand[Math.floor(this.random() * cand.length)];
                const n = rg.nearestNode(pick.position.x, pick.position.z);
                if (n && rg.canReach(hereId, n.id)) { this.setGoal(n.id); return; }
            }
        }
        // 2) node đường lớn ngẫu nhiên 0.4-2.5km
        const BIG = new Set(["NATIONAL", "EXPRESSWAY", "ARTERIAL", "COLLECTOR", "PROVINCIAL_ROAD"]);
        for (let tries = 0; tries < 8; tries++) {
            const n = rg.nodes[Math.floor(this.random() * rg.nodes.length)];
            if (!n) break;
            const d = hypot2(n.x - ox, n.z - oz);
            if (d < 400 || d > 2500) continue;
            if (!rg.neighbors(n.id).some(e => BIG.has(e.cls))) continue;
            this.setGoal(n.id);
            return;
        }
        this.goalNodeId = null;   // không có đích -> tự bám đường lớn (bước 3)
    }

    // Giữ NGUYÊN vị trí vật lý khi đổi khung đoạn: phân rã lại toạ độ (tiến,
    // ngang) trong khung MỚI thay vì đặt progress = 0 rồi giữ nguyên laneOffset.
    // vuông góc MỚI đảo chiều -> tâm xe nhảy ngang tới 2×offset (10.8m với làn
    // 5.63m) trong 1 frame. Phân rã là DUY NHẤT nên có thể ra tiến/lệch ÂM —
    // đó là vị trí thật trong hộp ngã, xe sẽ từ từ về làn phải.
    // Yêu cầu: _frame đã cập nhật cho segment/direction mới.
    _adoptWorldPos(wx, wz) {
        const f = this._frame;
        if (!f) return;
        const sx = wx - f.p0.x, sz = wz - f.p0.z;
        this.progress = (sx * f.ux + sz * f.uz) / f.len;
        this.laneOffset = sx * f.rx + sz * f.rz;
        this._progFloor = Math.min(0, this.progress);
    }

    _setNewSegment(nextSeg, curId) {
        const wx = this.collider.x, wz = this.collider.z;   // vị trí trước khi đổi khung
        if (nextSeg.from === curId) this.direction = 0;
        else if (nextSeg.to === curId) this.direction = 1;
        else { this._uTurn(); return; }
        this.oldHeading = this.heading;
        this.currentSegmentId = nextSeg.id;
        this.progress = 0;
        this._entryWait = 0;
        // Qua ngã: hủy FSM đổi làn/tấp lề (không đổi làn/tấp lề qua giao lộ).
        // Station parking FSM (ROUTING_TO_BAY/ROUTING_OUT) KHÔNG reset: xe đang
        // đi qua station internal roads, path vẫn hợp lệ.
        this.lc.phase = 'IDLE'; this.lc.kind = null;
        this.stop.phase = 'IDLE'; this.stop.hold = 0; this.stop.station = null;
        this._busStopNodeId = null; this._busStopGo = false;
        this._updateFrame();
        if (this.meta) this.lane = clamp(this.lane, 0, this.meta.lanesPerDir - 1);
        this.targetLaneOffset = this._laneCenter(this.lane);
        this.targetHeading = this._getSegmentHeading();
        // đoạn mới (đường thẳng tắp cũng vậy) đều bật turning -> speed *= 0.35
        // mỗi đoạn -> xe giật cục giảm tốc liên tục. Góc nhỏ: heading tự mượt
        // qua lerpAngle trong _updateHeading (nhánh không turning).
        let hd = this.targetHeading - this.oldHeading;
        while (hd > Math.PI) hd -= TWO_PI;
        while (hd < -Math.PI) hd += TWO_PI;
        if (Math.abs(hd) > 0.30) {                     // ~17 độ: thật sự rẽ
            this.turning = true;
            this.turnTimer = 0;
            this.state = AI_STATE.TURNING;
        } else {
            this.turning = false;
            this.turnTimer = 0;
        }
        this._adoptWorldPos(wx, wz);        // không nhảy cóc qua ngã
        this._updatePositionFromSegment();
    }

    // Xe khác đang ở quanh đuôi/mũi mình (bất kể chiều) -> chưa quay đầu được.
    // Quay đầu là đổi hướng 180° tại chỗ: nếu có xe ngược chiều trong bán
    // kính này, mình quay thẳng vào mặt nó và kẹt cứng (harness: cặp 63-67
    // chồng 7.3m suốt 54 tick, phải chờ _updateStuckEscape kéo 8m ngang).
    _uturnBlocked() {
        const vehs = this._lastVehicles;
        if (!vehs || !vehs.length) return false;
        const lim = this.vehLen * 1.5 + 12;
        for (let i = 0; i < vehs.length; i++) {
            const o = vehs[i];
            if (!o || o === this || !o.collider || o.isStatic) continue;
            if (hypot2(o.collider.x - this.collider.x, o.collider.z - this.collider.z) > lim) continue;
            return true;
        }
        return false;
    }

    _uTurn() {
        // Chờ khe trống trước khi quay (tối đa ENTRY_WAIT_MAX như cửa ra
        // segment mới -> đường đông cũng không đứng chết).
        if (this._uturnBlocked()) {
            this._entryWait += this.updateInterval || (1 / 30);
            if (this._entryWait < ENTRY_WAIT_MAX) {
                this.progress = Math.min(this.progress, 0.9999);
                if (this.speed > 1.5) this.speed = 1.5;
                this.accel = Math.min(this.accel, -3);
                this.state = AI_STATE.YIELDING;
                return;
            }
        }
        // Quay đầu TẠI ĐƯỜNG CÙNG (chỉ xảy ra ở đường cụt): phân rã lại toạ
        // độ trong khung chiều mới -> xe đứng yên tại chỗ, rồi từ từ trôi về
        // làn phải của chiều mới (offset âm = đang ở bên trái, hợp lý khi vừa
        // quay xong).
        const wx = this.collider.x, wz = this.collider.z;
        this.direction = 1 - this.direction;
        this._entryWait = 0;
        this.oldHeading = this.heading;
        this.targetHeading = this.heading + Math.PI;
        this.lane = 0;
        this.lc.phase = 'IDLE';
        this.stop.phase = 'IDLE';
        this.turning = true;
        this.turnTimer = 0;
        this.state = AI_STATE.TURNING;
        if (!this._updateFrame()) { this.progress = 0; return; }
        this.targetLaneOffset = this._laneCenter(0); // rồi trôi về làn phải
        this._adoptWorldPos(wx, wz);
        this._updatePositionFromSegment();
    }

    _recover() {
        this.state = AI_STATE.RECOVERING;
        this._recoverCount++;
        this._entryWait = 0;
        if (!this.roadGraph.segments?.length) return;
        // Lọc CÙNG rule với spawn hợp lệ: cấm hầm, đường nội bộ bến, ramp,
        // hẻm/dân cư. Trước đây bốc random từ segments thô -> xe xuất hiện
        // trong hầm/sân bến rồi mới lo merge. Không có đoạn hợp lệ thì GIỮ
        // xe chờ despawn, không teleport bừa.
        const pool = [];
        for (const s of this.roadGraph.segments) {
            if ((s.class === 'TUNNEL' || s.type === 'tunnel') ||
                (s.class === 'INTERNAL' || s.type === 'bus_station_road') ||
                (s.class === 'RAMP' || s.type === 'highway_ramp') ||
                s.class === 'ALLEY' || s.class === 'RESIDENTIAL' ||
                s.class === 'SERVICE' || s.class === 'STATION_ACCESS' ||
                s.class === 'AGRICULTURAL') continue;
            if ((s.width || 0) < 4) continue;
            pool.push(s);
        }
        if (!pool.length) return;
        const seg = pool[Math.floor(this.random() * pool.length)];
        const dir = seg.twoWay !== false ? Math.floor(this.random() * 2) : 0;
        // Không teleport về chỗ random khi GRAPH còn lành lặn — chỉ đặt lại
        // khi thực sự mất đoạn hiện tại (frame không tính được).
        this.placeOnSegment(seg.id, dir, 0.1 + this.random() * 0.3, null);
        this.state = AI_STATE.DRIVING;
    }

    // ---------------------------------------------------------- chuyển động
    _updateHeading(dt) {
        if (this.turning) {
            this.turnTimer += dt;
            const turnDuration = this.profile.isBus ? 2.5 : 1.5;
            const p = Math.min(1, this.turnTimer / turnDuration);
            const smooth = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            let diff = this.targetHeading - this.oldHeading;
            while (diff > Math.PI) diff -= TWO_PI;
            while (diff < -Math.PI) diff += TWO_PI;
            this.heading = this.oldHeading + diff * smooth;
            if (p >= 1) {
                this.turning = false;
                this.heading = this.targetHeading;
                if (this.state === AI_STATE.TURNING) this.state = AI_STATE.DRIVING;
            }
            return;
        }
        // Nghiêng lái nhẹ theo chuyển dịch ngang (yaw sai số khi đổi làn)
        const yawBias = clamp((this.targetLaneOffset - this.laneOffset) * -0.05, -0.16, 0.16);
        const segHeading = this._getSegmentHeading() + yawBias;

        // PHASE 5: Use shared physics core for heading (computeYawRate)
        // instead of simple lerpAngle — ensures NPC yaw matches player physics.
        // Compute desired heading change, derive steering angle, apply physics.
        let diff = segHeading - this.heading;
        while (diff > Math.PI) diff -= TWO_PI;
        while (diff < -Math.PI) diff += TWO_PI;

        // Steering angle proportional to heading error (PID-ish)
        // Max steer 0.55 rad (from physics_step MAX_STEER_ANGLE)
        const steerAngle = clamp(diff * 2.5, -0.55, 0.55);
        this.steerAngle = steerAngle;   // cho đồng bộ vô lăng/tay lái NPC

        // Apply shared yaw rate physics
        const yawRate = computeYawRate(this.speed, steerAngle);
        this.latAccel = this.speed * yawRate;   // gia tốc ngang — body motion + friction ellipse
        const headingDelta = yawRate * dt;

        // Blend physics heading with direct lerp for stability
        // (physics gives realistic turn rate limits; lerp ensures convergence)
        const physicsHeading = this.heading + headingDelta;
        this.heading = lerpAngle(physicsHeading, segHeading, Math.min(1, dt * 0.5));
    }

    _updateVehicle(dt) {
        if (!this.vehicle) return;
        const fdt = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 1 / 60;
        this.vehicle.group.position.set(this.collider.x, this.collider.y, this.collider.z);
        this.vehicle.group.rotation.y = this.heading;
        // Xoay bánh theo vòng tua động cơ (setWheelRotation dùng cho CẢ bus khách lẫn xe tải/con)
        this.wheelSpin = (this.wheelSpin || 0) + (this.speed / Math.max(0.05, this.vehicle.wheelRadius || 0.525)) * fdt;
        if (typeof this.vehicle.setWheelRotation === 'function') {
            this.vehicle.setWheelRotation(this.wheelSpin);
        }
        let gradePitch = 0;
        const pts = this._getSegmentPoints();
        if (pts) {
            const dy = pts.p1.y - pts.p0.y;
            const dxz = hypot2(pts.p1.x - pts.p0.x, pts.p1.z - pts.p0.z) || 1;
            gradePitch = Math.atan2(dy, dxz) * (this.direction === 0 ? -1 : 1) * 0.5;
        }
        // PHASE 8 — body motion qua bộ giải chung (pitch gia tốc + roll dồn tải)
        let bodyPitch = 0, bodyRoll = 0;
        if (this.engine && this.body) {
            integrateBodyMotion(this.body, fdt, {
                accelLong: this.accLongFiltered,
                speedMs: this.speed,
                speedKmh: this.speed * 3.6,
                surfaceRoughness: this.engine.surfaceRoughness,
                massNorm: this.engine.massNorm,
                tireGrip: this.engine.grip,
                impact: 0,
                latAccel: this.latAccel,
                isMoving: this.speed > 0.05,
            });
            bodyPitch = this.body.pitch;
            bodyRoll = this.body.roll;
        }
        const targetPitch = gradePitch + bodyPitch;
        const k = 1 - Math.exp(-6 * fdt);   // tiến gần theo thời gian, không giật
        this.vehicle.group.rotation.x += (targetPitch - this.vehicle.group.rotation.x) * k;
        this.vehicle.group.rotation.z += ((-bodyRoll) - this.vehicle.group.rotation.z) * k;
    }

    // ---------------------------------------------------------- vòng đời
    update(deltaTime, playerPos, allVehicles) {
        if (!this.active || this.isStatic) return;
        const dt = Math.min(deltaTime, 0.1);
        if (allVehicles) this._lastVehicles = allVehicles;
        if (!this._updateFrame()) {
            this._recover(); this._updateVehicle(dt);
            this._lastVehicles = null;
            return;
        }

        this.decTimer -= dt;
        if (this.decTimer <= 0) {
            this.decTimer = this.updateInterval;
            this._decide(this.updateInterval, this._lastVehicles);
        }
        this._integrate(dt);
        this._updateVehicle(dt);
        // `_nearbyOut` của manager là mảng DÙNG LẠI cho mọi xe trong tick.
        // Giữ reference tới mảng đó làm mọi AI trỏ chung participant của xe
        // cuối cùng (mìn nổ chậm cho debug/test). Chỉ dùng trong cùng tick.
        this._lastVehicles = null;
        this.lastUpdateTime = 0;
    }

    // Gọi từ TrafficManager khi va chạm -> CHỈ chỉnh vận tốc/độ lệch làn
    // trong giới hạn đường (không dịch chuyển toạ độ: vị trí luôn suy ra
    // từ làn -> không có kiểu "đẩy xuyên xe").
    // N5000-friendly: trước khi xích lệch ngang để tránh va chạm, kiểm tra xe
    // sau tại làn đích. Nếu xe sau đang sát và nhanh hơn -> phanh mạnh thay vì
    // lẻt qua (tránh gây va chạm đuôi nối tiếp, giữ FPS ổn định trên máy yếu).
    applyAvoidance(dx, dz, strength = 1) {
        if (this.isStatic) return;
        const f = this._frame;
        const lat = f ? (dx * f.rx + dz * f.rz) : 0;
        const push = clamp(-lat, -1, 1) * 0.6 * strength;
        const s = this.scan;
        const rearTooClose = s && s.candRearGap < Infinity &&
            s.candRearGap < 14 && s.candRearSpeed > this.speed + 1;
        if (rearTooClose && Math.abs(push) > 0.3) {
            // Xe sau sát và nhanh hơn -> không lẻt qua (tránh đè đuôi xe sau).
            // Phanh khẩn + giảm nhẹ độ lệch, để IDM + stuckEscape lo phần còn lại.
            this.speed = Math.max(0, this.speed - 5 * strength);
            this.accel = Math.min(this.accel, -this.profile.emergencyDecel);
            this.targetLaneOffset = clamp(this.targetLaneOffset + push * 0.25, this._minOffset(), this._maxOffset());
        } else {
            this.targetLaneOffset = clamp(this.targetLaneOffset + push, this._minOffset(), this._maxOffset());
            this.laneOffset = clamp(this.laneOffset + push * 0.5, this._minOffset(), this._maxOffset());
            this.speed = Math.max(0, this.speed - 3 * strength);
            this.accel = Math.min(this.accel, -1.5);
        }
    }

    setAILevel(level) {
        this.aiLevel = level;
        this.updateInterval = level === 'NEAR' ? DECIDE_NEAR
            : level === 'MID' ? DECIDE_MID : DECIDE_FAR;
    }

    setActive(a) {
        this.active = a;
        if (this.vehicle?.group) this.vehicle.group.visible = a;
    }

    dispose() {
        if (this.station.reserved && this.station.targetBay && this._trafficManager) {
            this._trafficManager.releaseBay(this.station.targetBay.x, this.station.targetBay.z);
        }
        if (this.vehicle?.group?.parent) this.vehicle.group.parent.remove(this.vehicle.group);
        // createNpcBus() dựng geometry/material riêng cho LED/seat/vô lăng.
        // Chỉ remove group là GPU resource còn dính sau mỗi lần New Game.
        this.vehicle?.dispose?.();
        this.vehicle = null;
        this.active = false;
    }
}
