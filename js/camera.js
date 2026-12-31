// js/camera.js
import * as THREE from "three";

const BED_Z_POSITIONS = [1.85, 2.05, 0.25, -1.85, -3.5, -5.15];
const BED_Y_TIERS = [1.76, 2.70];   // khớp LOWER_BED_Y/UPPER_BED_Y của interior.js
const BED_LENGTH = 1.7;
const BED_WIDTH = 0.7;
const X_OFFSET = 0.75;
const FRONT_VIEW_Z = 6.6;
const TWO_PI = Math.PI * 2;

// Offset camera theo chuyển động thân xe (PHẦN 10.5) — dùng chung, không
// cấp phát trong update() mỗi frame.
const _attachT1 = new THREE.Vector3();

function wrapAngle(angle) {
  return ((angle + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
}

export const PASSENGER_SEATS = [];
let seatId = 1;
for (let row = 0; row < BED_Z_POSITIONS.length; row++) {
  const bedZ = BED_Z_POSITIONS[row];
  for (let tier = 0; tier < BED_Y_TIERS.length; tier++) {
    const bedY = BED_Y_TIERS[tier];
    const camY = bedY + 0.4;
    const camZ = bedZ + 0.2;
    PASSENGER_SEATS.push({
      id: `Seat_${seatId}`,
      berthIndex: row * 4 + tier + 2,   // side -1 (left) trong passenger.js
      localPos: new THREE.Vector3(-X_OFFSET, camY, camZ),
      side: 'left',
      row: row + 1,
      tier: tier + 1,
      bedY: bedY,
      hasWall: true
    });
    seatId++;
    PASSENGER_SEATS.push({
      id: `Seat_${seatId}`,
      berthIndex: row * 4 + tier,       // side +1 (right)
      localPos: new THREE.Vector3(X_OFFSET, camY, camZ),
      side: 'right',
      row: row + 1,
      tier: tier + 1,
      bedY: bedY,
      hasWall: true
    });
    seatId++;
  }
}

// ===== BỘ GHẾ HÀNH KHÁCH CHO CẤU HÌNH 34 GIƯỜNG VIP =====
// 3 dãy (trái 5 · giữa 7 · phải 5) x 2 tầng = 34 chỗ ngồi. Tọa độ lấy
// đúng bố cục interior.js (CFG34): giường bên |x|=0.87 dài 1.70m, giường
// giữa x=0 dài 1.37m (bước 1.39 — khe 0.02 đặt vách ngăn khoang). Dãy giữa
// có lối đi 2 BÊN nên camera nhìn được cả hai hướng (pivot rộng hơn, xen
// kẽ trái/phải theo row) — KHÔNG dùng lại tọa độ của cấu hình 20 phòng.
export const PASSENGER_SEATS_34 = [];
{
  let id = 1;
  const TIERS34 = [1.76, 2.70];   // khớp CFG34 LOWER_Y/UPPER_Y của interior.js
  const SIDE_Z34 = [3.00, 1.00, -1.00, -3.00, -5.00];
  // PHẢI khớp CFG34 Z_CENTER_FIRST 3.11 / Z_CENTER_STEP 1.39 (và BED34_MID_Z
  // trong passenger.js) — nếu lệch, camera ghế giữa sẽ nhìn lệch khỏi nệm.
  const CENTER_Z34 = [3.11, 1.72, 0.33, -1.06, -2.45, -3.84, -5.23];
  const addSeat = (x, z, side, row, berthBase) => {
    TIERS34.forEach((bedY, tierIdx) => {
      PASSENGER_SEATS_34.push({
        id: `Seat34_${id}`,
        berthIndex: berthBase + tierIdx,
        localPos: new THREE.Vector3(x, bedY + 0.4, z + 0.2),
        side, row, tier: tierIdx + 1, bedY, hasWall: true
      });
      id++;
    });
  };
  SIDE_Z34.forEach((z, i) => {
    const base = i * 4;
    addSeat(-0.87, z, 'left', i + 1, base + 2);   // side -1
    addSeat(0.87, z, 'right', i + 1, base);       // side +1
  });
  CENTER_Z34.forEach((z, i) => addSeat(0.0, z, 'center', i + 1, 20 + i * 2));
}

export class CameraSystem {
  constructor(camera, busGroup, options = {}) {
    this.camera = camera;
    this.busGroup = busGroup;
    // Danh sách ghế hành khách theo cấu hình nội thất (20 phòng / 34 giường).
    // Đổi cấu hình -> setSeatList(), KHÔNG tạo lại CameraSystem (tránh đăng ký
    // trùng listener mousedown/mousemove trên document).
    this.seats = options.seats || PASSENGER_SEATS;
    // Đổi mode ghế → báo cho PassengerSystem ẩn đúng người đang nằm ở giường đó.
    this.onModeChange = typeof options.onModeChange === 'function' ? options.onModeChange : null;
    // Báo mode camera hiện tại cho hệ thống âm thanh/UI (driver/copilot/cabin/outside/seat_*).
    this.onCameraModeChange = typeof options.onCameraModeChange === 'function' ? options.onCameraModeChange : null;
    this.settings = {
      cameraSensitivity: 0.0035,
      mouseSensitivity: 0.0035,
      invertX: false,
      invertY: false,
      fov: 70,
      outsideDistance: 12,
      outsideMinDistance: 5,
      outsideMaxDistance: 20
    };
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.modes = [
      'driver',
      'copilot',
      'cabin',
      'outside',
      ...this.seats.map((_, i) => `seat_${i}`)
    ];
    this.currentIndex = 0;

    this.isMouseDown = false;
    this.orbitYaw = Math.PI;
    this.orbitPitch = 0.2;
    this.orbitDistance = this.settings.outsideDistance;
    this._localCamPos = new THREE.Vector3();
    this._localLookAt = new THREE.Vector3();
    this._outsideTarget = new THREE.Vector3(0, 1.5, 0);
    this._outsideCam = new THREE.Vector3();
    this._worldCam = new THREE.Vector3();
    this._worldLook = new THREE.Vector3();

    this.bedLookYaw = 0;
    this.bedLookPitch = 0;
    this.seatPivotYaw = 0;
    this.cabinYaw = 0;
    this.cabinPitch = 0;

    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    // Nguồn vật lý cảm giác (PHYSICS_STATE từ physics_step.js) — set 1 lần
    // từ main.js qua setMotionSource(). null = camera tĩnh như cũ.
    this.motionSource = null;
    this.baseFov = this.settings.fov;
    this._cabinRoll = 0;

    // Kéo slider Settings/console/panel thì phải thuộc UI, không được vừa
    // preventDefault mousedown vừa xoay cabin (camera bắt sự kiện trên document).
    this._isUiEvent = (e) => {
      const t = e?.target;
      return !!(t && typeof t.closest === 'function' &&
        t.closest('button,input,select,textarea,[contenteditable],#settings-panel,#uv-skin-panel,#command-console,#traffic-debug-panel,#confirm-dialog,#pause-menu'));
    };
    this._onMouseDown = (e) => {
      if (this._isUiEvent(e)) { this.isMouseDown = false; return; }
      if (e.button === 0) {
        this.isMouseDown = true;
        e.preventDefault();
      }
    };
    this._onMouseUp = () => { this.isMouseDown = false; };
    this._onMouseMove = (e) => this.onMouseMove(e);
    this._onWheel = (e) => this.onWheel(e);
    this._onBlur = () => { this.isMouseDown = false; };
    this._onVisibilityChange = () => {
      if (document.hidden) this.isMouseDown = false;
    };

    document.addEventListener('mousedown', this._onMouseDown);
    document.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('wheel', this._onWheel);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    this.setMode(this.modes[0]);
  }

    /**
   * Nối camera vào trạng thái vật lý thân xe (PHẦN 10.5).
   * Camera nội thất/giường dán CỨNG theo cabin: pitch/roll/heave tạo offset
   * local cứng (rigid delta), rung động chỉ tồn khi có NGUỒN thật (va chạm,
   * load máy). Không random, không jitter vô hạn.
   */
  setMotionSource(ps) {
    this.motionSource = ps || null;
    // Apply to all cameras
  }

  // Δy = −z·pitch − x·roll (nghiêng rigid về tâm xe z=0), cộng heave/sway.
  // Áp cho cả vị trí ĐIỂM NHÌN để khung hình xoay SOLID theo thân (không fisheye).
  // PHASE 4 (Original): Positional vibration — driver seat vs middle vs rear
  // have different vibration profiles based on suspension geometry.
  _applyMotionAttach(p, look) {
    const ps = this.motionSource;
    if (!ps) return;
    const pitch = Number.isFinite(ps.pitch) ? ps.pitch : 0;
    const roll = Number.isFinite(ps.roll) ? ps.roll : 0;
    const heave = Number.isFinite(ps.heave) ? ps.heave : 0;
    const sway = Number.isFinite(ps.sway) ? ps.sway : 0;
    const adjust = (v) => {
      v.y += -v.z * pitch - v.x * roll - heave;
    };
    adjust(p);
    if (look) adjust(look);

    // Rung động có nguyên nhân thật, TÁCH NGUỒN rõ: engine / road / impact.
    // Động cơ: tồn khi máy nổ (idle cũng rung — xe khách diesel); RPM → 0
    // (tắt máy) thì rung động cơ tắt theo đúng spec. Road/impact: chỉ khi xe
    // lăn bánh / va chạm thật (va chạm được giữ kể cả đứng yên — cú tông khi
    // đỗ xe vẫn giật). Không random — phase theo quãng đường.
    const speedKmh = Number.isFinite(ps.speedKmh) ? ps.speedKmh : 0;
    const isMoving = Math.abs(speedKmh) > 1.0;
    const impact = Number.isFinite(ps.impactIntensity) ? ps.impactIntensity : 0;
    const eng = Number.isFinite(ps.engineLoad) ? ps.engineLoad : 0;
    const rough = Number.isFinite(ps.surfaceRoughness) ? ps.surfaceRoughness : 0;
    const rpm = Number.isFinite(ps.engineRPM) ? ps.engineRPM : 0;
    const roughPhase = Number.isFinite(ps.roughPhase) ? ps.roughPhase : 0;

    // Rung động cơ: load thật (0.004) + rò rỉ idle (0.0012 × tỉ lệ RPM/800).
    // RPM = 0 (tắt máy) ⇒ rung động cơ = 0 — đúng yêu cầu "tắt máy thì dừng".
    const idleNorm = Math.max(0, Math.min(1, (rpm - 700) / 800));
    const engVib = eng * 0.004 + 0.0012 * idleNorm;
    const roadVib = isMoving ? rough * 0.003 : 0;   // đứng yên: không rung đường
    const impactVib = impact * 0.08;                 // va chạm: mọi trạng thái

    // PHASE 4: Positional vibration scaling based on camera position
    // Driver seat (front, z~4.5): more pitch vibration, less heave
    // Middle (z~0): balanced
    // Rear (z~-4.5): more heave/sway, less pitch
    // Upper deck (y~2.5): amplified roll vibration
    const camZ = p.z || 0;
    const camY = p.y || 0;
    const frontFactor = Math.max(0, camZ / 5.0);   // 0 at center, 1 at front (driver)
    const rearFactor = Math.max(0, -camZ / 5.0);   // 0 at center, 1 at rear
    const upperDeckFactor = Math.max(0, (camY - 1.5) / 1.5);  // 0 below, 1 at upper deck

    // Vibration components with positional weights
    const pitchVib = 1.0 + frontFactor * 0.5;           // Front: more pitch from engine/road
    const heaveVib = 1.0 + rearFactor * 0.6;            // Rear: more heave from suspension
    const swayVib = 1.0 + rearFactor * 0.4 + upperDeckFactor * 0.3;  // Rear/upper: more sway
    const rollVib = 1.0 + upperDeckFactor * 0.8;        // Upper deck: amplified roll

    _attachT1.set(
      (sway * 0.6 + roadVib * Math.sin(roughPhase * 80)) * swayVib,
      (impactVib * Math.sin(roughPhase * 55) + engVib * Math.sin(roughPhase * 47) + roadVib * Math.sin(roughPhase * 65)) * heaveVib * rollVib,
      roadVib * Math.cos(roughPhase * 72) * pitchVib
    );
    p.add(_attachT1);
  }

  onMouseMove(e) {
        if (!this.isMouseDown || this._isUiEvent(e)) return;
        const mode = this.modes[this.currentIndex];
        const moveX = Math.max(-100, Math.min(100, e.movementX || 0));
        const moveY = Math.max(-100, Math.min(100, e.movementY || 0));

        const sensX = (this.settings.invertX ? -1 : 1) * this.settings.cameraSensitivity * moveX;
        const sensY = (this.settings.invertY ? -1 : 1) * this.settings.cameraSensitivity * moveY;

        if (isNaN(sensX) || isNaN(sensY)) return;
        if (mode === 'outside') {
            this.orbitYaw = wrapAngle(this.orbitYaw - sensX);
            this.orbitPitch -= sensY;
            this.orbitPitch = Math.max(-Math.PI / 1.7, Math.min(Math.PI / 1.7, this.orbitPitch));
        } else if (mode.startsWith('seat_')) {
            this.bedLookYaw = wrapAngle(this.bedLookYaw - sensX);
            this.bedLookPitch = Math.max(-0.9, Math.min(0.9, this.bedLookPitch - sensY));
        } else {
            this.cabinYaw = wrapAngle(this.cabinYaw - sensX);
            this.cabinPitch -= sensY;
            this.cabinPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.cabinPitch));
        }
    }

  onWheel(e) {
    if (this._isUiEvent(e)) return;
    if (this.modes[this.currentIndex] !== 'outside') return;
    this.orbitDistance += e.deltaY * 0.01;
    this.orbitDistance = Math.max(this.settings.outsideMinDistance, Math.min(this.settings.outsideMaxDistance, this.orbitDistance));
  }

  getCurrentSeat() {
    const mode = this.modes[this.currentIndex];
    if (typeof mode !== 'string' || !mode.startsWith('seat_')) return null;
    const idx = parseInt(mode.split('_')[1], 10);
    if (!Number.isFinite(idx) || !this.seats?.length) return null;
    return this.seats[idx % this.seats.length] || null;
  }

  // Ghế đang nhìn ứng với giường nào (để ẩn đúng hành khách đang nằm đó).
  // Trả -1 ở mọi mode không phải seat_*.
  getHiddenBerthIndex() {
    const seat = this.getCurrentSeat();
    return seat && Number.isFinite(seat.berthIndex) ? seat.berthIndex : -1;
  }

  // Tọa độ mắt ghế là nguồn đối chiếu chính với hệ thống hành khách.
  getHiddenSeatPos() {
    const seat = this.getCurrentSeat();
    return seat?.localPos || null;
  }

  setMode(mode) {
    const idx = this.modes.indexOf(mode);
    if (idx === -1) return;
    const prevMode = this.modes[this.currentIndex];
    this.currentIndex = idx;
    this.cabinYaw = 0;
    this.cabinPitch = 0;
    this.bedLookYaw = 0;
    this.bedLookPitch = 0;
    this.orbitYaw = Math.PI;
    this.orbitPitch = 0.2;
    this._cabinRoll = 0;

    // MẮT NGƯỜI THẬT theo mesh cabin đo runtime (local): cushion driver [0.65,1.71,5.15],
    // headrest [0.65,2.37,4.84], back [0.65,2.03,4.88], wheel [0.65,2.04,5.58]; pax cushion [-0.35,1.68,5.15].
    // Quy ước: đầu xe +z, phải xe = -x => +x = TRÁI xe. LHD Việt Nam: tài xế TRÁI (+x), phụ PHẢI (-x).
    // Đặt mắt gần đầu người, hơi trước tựa đầu/ghế, không dùng FOV để vá vị trí.
    // Nâng mắt lên thêm để nhìn rõ táp-lô/đường (user feedback: góc trong xe thấp).
    if (mode === 'driver') {
      // 2026: nâng mắt lên +24cm, đẩy nhẹ về trước +7cm (user feedback: nhìn khó thấy đường).
      // Đỉnh táp-lô 2.42 nằm thấp hơn đường ngắm tới đáy kính -> kính lái/đường chiếm
      // ~70% khung, cụm đồng hồ cơ vẫn nằm trọn ở 1/3 dưới.
      this.targetPos = new THREE.Vector3(0.65, 2.66, 5.05);
      // Ngắm gần ngang (lên ~4.6° so với cũ -0.25) để ưu tiên tầm nhìn đường,
      // vẫn liếc được cụm đồng hồ/vô lăng ở dưới frame (half-FOV 35°).
      this.cabinPitch = -0.08;
    }
    else if (mode === 'copilot') this.targetPos = new THREE.Vector3(-0.35, 2.57, 4.98);
    else if (mode === 'cabin') this.targetPos = new THREE.Vector3(0, 2.64, 3.2);
    else if (mode === 'outside') { /* nhanh orbit: update() dung orbitYaw/Pitch/Distance, khong dung targetPos */ }
    else if (mode.startsWith('seat_')) {
      const idx = parseInt(mode.split('_')[1]);
      const seat = this.seats[idx % this.seats.length];
      this.targetPos = seat.localPos.clone();
      this.targetPos.y += 0.15;
      // Lùi mắt hành khách thêm ~9cm so với bản trước (+0.11): tránh dính
      // vách đầu giường/TV nhưng vẫn nằm trọn trong khoang ngồi.
      this.targetPos.z += 0.02;
      // Pivot = hướng lối đi (aisle): trái nhìn +x, phải nhìn −x.
      if (seat.side === 'center') this.seatPivotYaw = seat.row % 2 === 1 ? 1.13 : -1.13;
      else this.seatPivotYaw = seat.side === 'left' ? 0.65 : -0.65;
      this.bedLookYaw = this.seatPivotYaw;
      this.bedLookPitch = -0.08;
    }
    this.onModeChange?.(this.getHiddenBerthIndex(), this.getHiddenSeatPos());
    if (prevMode !== mode) this.onCameraModeChange?.(mode);
  }

  /**
   * Đổi bộ ghế hành khách (khi đổi cấu hình nội thất 20 phòng <-> 34 giường).
   * Mode hiện tại được giữ nếu vẫn hợp lệ, nếu không -> về 'driver' (góc nhìn
   * an toàn, không nằm trong giường).
   */
  setSeatList(seats) {
    if (!Array.isArray(seats) || !seats.length) return;
    const prevMode = this.modes[this.currentIndex] || 'driver';
    this.seats = seats;
    this.modes = [
      'driver',
      'copilot',
      'cabin',
      'outside',
      ...this.seats.map((_, i) => `seat_${i}`)
    ];
    const stillThere = this.modes.indexOf(prevMode) !== -1;
    const nextMode = stillThere ? prevMode : 'driver';
    // Không gán currentIndex trước: setMode() tự cập nhật index và so sánh
    // prevMode để bắn onCameraModeChange. Gán trước làm prevMode===mode -> mất event.
    this.setMode(nextMode);
  }

  cycleNext() {
    const nextMode = this.modes[(this.currentIndex + 1) % this.modes.length];
    this.setMode(nextMode);
  }

  getCurrentModeName() {
    const mode = this.modes[this.currentIndex];
    if (mode === 'driver') return "Tài xế";
    if (mode === 'copilot') return "Ghế phụ";
    if (mode === 'cabin') return "Cabin";
    if (mode === 'outside') return "Ngoài xe";
    if (mode.startsWith('seat_')) {
      const idx = parseInt(mode.split('_')[1]);
      // Dùng this.seats (bộ ghế THEO CẤU HÌNH hiện tại) — dùng PASSENGER_SEATS
      // cứng sẽ hiện sai tên ghế khi đã đổi sang cấu hình 34 giường.
      const seat = this.seats[idx % this.seats.length];
      return `Ghế ${seat.id} (T${seat.tier}, H${seat.row})`;
    }
    return mode;
  }

  update(deltaTime) {
    if (!this.busGroup) return;
    // Camera chỉ cần matrixWorld của ROOT xe. updateMatrixWorld(true) ở đây
    // recompose toàn bộ con (nội thất đã freeze) mỗi substep — lãng phí và
    // từng là hotspot multiplyMatrices trong trace.
    this.busGroup.updateWorldMatrix(false, false);
    const busWorldMatrix = this.busGroup.matrixWorld;
    const mode = this.modes[this.currentIndex];
    const isCabin = mode === 'driver' || mode === 'copilot' || mode === 'cabin';

    // Adaptive FOV by viewport/aspect (do not use FOV as a fix for wrong camera placement).
    if (Number.isFinite(this.settings.fov)) this.baseFov = this.settings.fov;
    const aspect = this.camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
    const baseFov = Number.isFinite(this.baseFov) ? this.baseFov : 70;
    // Subtle aspect compensation only; keeps user-selected FOV as base.
    const aspectAdj = THREE.MathUtils.clamp((1.6 - aspect) * 4, -4, 4);
    const targetFov = THREE.MathUtils.clamp(baseFov + aspectAdj, 45, 100);
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const dt = Math.max(0, Math.min(0.1, deltaTime || 0));
    const ps = this.motionSource;
    const lateralAccel = Number.isFinite(ps?.lateralAccel) ? ps.lateralAccel : 0;
    const speedKmh = Math.abs(Number.isFinite(ps?.speedKmh) ? ps.speedKmh : 0);
    // Camera roll only for cabin cameras, driven by real lateral motion/accel, smoothed/limited/recovered.
    // Never affects vehicle body/physics/root.
    const rawRoll = isCabin
      ? THREE.MathUtils.clamp(-lateralAccel * 0.0032 * Math.min(1, speedKmh / 35), -0.045, 0.045)
      : 0;
    const rollSmooth = 1 - Math.exp(-dt * (isCabin ? 7 : 10));
    this._cabinRoll += (rawRoll - this._cabinRoll) * rollSmooth;
    if (!isCabin && Math.abs(this._cabinRoll) < 1e-4) this._cabinRoll = 0;

    if (mode === 'outside') {
      const x = this.orbitDistance * Math.cos(this.orbitPitch) * Math.sin(this.orbitYaw);
      const y = this.orbitDistance * Math.sin(this.orbitPitch);
      const z = this.orbitDistance * Math.cos(this.orbitPitch) * Math.cos(this.orbitYaw);
      const localTarget = this._outsideTarget;
      const localCamPos = this._outsideCam.set(x, y + 1.5, z);

      const worldTargetPos = this._worldCam.copy(localCamPos).applyMatrix4(busWorldMatrix);
      const worldTargetLook = this._worldLook.copy(localTarget).applyMatrix4(busWorldMatrix);

      const smoothFactor = Math.min(1, 20 * dt);
      this.currentPos.lerp(worldTargetPos, smoothFactor);
      this.currentLook.lerp(worldTargetLook, smoothFactor);

      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
    } else if (mode.startsWith('seat_')) {
      const lookDistance = 5.2;
      const localCamPos = this._localCamPos.copy(this.targetPos);
      const localLookAt = this._localLookAt.set(
        localCamPos.x + lookDistance * Math.cos(this.bedLookPitch) * Math.sin(this.bedLookYaw),
        localCamPos.y + lookDistance * Math.sin(this.bedLookPitch),
        localCamPos.z + lookDistance * Math.cos(this.bedLookPitch) * Math.cos(this.bedLookYaw)
      );
      // D-01: trước đây gọi _applyMotionAttach(p, look) với biến KHÔNG tồn tại
      // -> ReferenceError mỗi frame ở mọi mode seat_* (khiến updateWorld ném
      // lỗi trước map.updateChunks/npc/traffic/passenger/HUD). Ghế ngồi dùng
      // đúng cặp vector local vừa tính ở trên, giống nhánh cabin bên dưới.
      this._applyMotionAttach(localCamPos, localLookAt);
      this.camera.position.copy(localCamPos.applyMatrix4(busWorldMatrix));
      this.camera.lookAt(localLookAt.applyMatrix4(busWorldMatrix));
      if (this.motionSource) {
        const mPitch = Number.isFinite(this.motionSource.pitch) ? this.motionSource.pitch : 0;
        const impactSeat = Number.isFinite(this.motionSource.impactIntensity) ? this.motionSource.impactIntensity : 0;
        // Spec: camera roll only for cabin cameras. Seat cameras keep pitch/impact feel only.
        this.camera.rotateX(mPitch * 0.2);
        this.camera.position.y += impactSeat * 0.006 * Math.sin((Number.isFinite(this.motionSource.roughPhase) ? this.motionSource.roughPhase : 0) * 58);
      }
    } else {
      const lookDistance = 11;
      const localCamPos = this._localCamPos.copy(this.targetPos);
      const localLookAt = this._localLookAt.set(
        localCamPos.x + lookDistance * Math.sin(this.cabinYaw) * Math.cos(this.cabinPitch),
        localCamPos.y + lookDistance * Math.sin(this.cabinPitch),
        localCamPos.z + lookDistance * Math.cos(this.cabinYaw) * Math.cos(this.cabinPitch)
      );
      this._applyMotionAttach(localCamPos, localLookAt);
      this.camera.position.copy(localCamPos.applyMatrix4(busWorldMatrix));
      this.camera.lookAt(localLookAt.applyMatrix4(busWorldMatrix));
      if (this.motionSource) {
        const mPitch2 = Number.isFinite(this.motionSource.pitch) ? this.motionSource.pitch : 0;
        const impact = Number.isFinite(this.motionSource.impactIntensity) ? this.motionSource.impactIntensity : 0;
        const roughPhase = Number.isFinite(this.motionSource.roughPhase) ? this.motionSource.roughPhase : 0;
        // Cabin-only camera roll from real lateral accel/centrifugal sensation.
        if (isCabin) this.camera.rotateZ(this._cabinRoll);
        this.camera.rotateX(mPitch2 * 0.25);
        this.camera.position.x += impact * 0.01 * Math.sin(roughPhase * 60);
        this.camera.position.y += impact * 0.008 * Math.cos(roughPhase * 65);
      } else if (isCabin) {
        this.camera.rotateZ(this._cabinRoll);
      }
    }
  }

  dispose() {
        document.removeEventListener('mousedown', this._onMouseDown);
        document.removeEventListener('mouseup', this._onMouseUp);
        document.removeEventListener('mousemove', this._onMouseMove);
        document.removeEventListener('wheel', this._onWheel);
        window.removeEventListener('blur', this._onBlur);
        document.removeEventListener('visibilitychange', this._onVisibilityChange);
        this.busGroup = null;
        this.camera = null;
        this.seats = null;
    }
}
