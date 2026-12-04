// js/economy.js
const KEY = 'busdrivevn_direction';
const VALID = ['north', 'south'];
const ROUTE_KEY = 'busdrivevn_route';
// 4 chiều từ routes.json. Giữ đúng thứ tự để snapshot/card UI đối chiếu được.
export const VALID_ROUTES = ['main_route', 'main_route_reverse',
  'mien_tay_route', 'mien_tay_route_reverse'];
// Số dư người chơi (VNĐ). Lưu localStorage để HUD tiền không reset mỗi lần F5.
const MONEY_KEY = 'busdrivevn_money';
// Khớp đúng số dư khởi điểm cũ in cứng trên HUD/menu (9.000.000 VNĐ).
export const STARTING_MONEY = 9000000;
// Giá vé bình quân các tuyến Phú Yên ↔ BX Miền Đông / Miền Tây (giường nằm)
// lên xe. Một nguồn sự thật duy nhất để HUD tiền có số liệu thật.
export const FARE_PER_PASSENGER = 350000;

// Cache trong RAM: getMoney() được gọi mỗi lần updateHUD (10 Hz) nên không
// đọc localStorage liên tục (localStorage là API đồng bộ, có thể gây giật).
let moneyCache = null;

function sanitizeMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return STARTING_MONEY;
  // VNĐ là số nguyên, không âm (không cho "âm quỹ" làm HUD hiện -1.000 ₫).
  return Math.max(0, Math.round(n));
}

export function getTravelDirection() {
  try {
    const v = localStorage.getItem(KEY);
    return VALID.includes(v) ? v : 'north';
  } catch (err) {
    console.warn('economy: đọc chiều chạy lỗi, dùng mặc định north', err);
    return 'north';
  }
}

export function setTravelDirection(dir) {
  if (!VALID.includes(dir)) return getTravelDirection();
  try {
    localStorage.setItem(KEY, dir);
  } catch (err) {
    console.warn('economy: lưu chiều chạy lỗi (private mode?)', err);
  }
  return dir;
}

/** Tuyến đang chọn (4 chiều). Save cũ không có key → main_route. */
export function getTravelRoute() {
  try {
    const v = localStorage.getItem(ROUTE_KEY);
    return VALID_ROUTES.includes(v) ? v : 'main_route';
  } catch (err) {
    console.warn('economy: đọc tuyến lỗi, dùng main_route', err);
    return 'main_route';
  }
}

export function setTravelRoute(routeId) {
  const id = VALID_ROUTES.includes(routeId) ? routeId : getTravelRoute();
  try {
    localStorage.setItem(ROUTE_KEY, id);
  } catch (err) {
    console.warn('economy: lưu tuyến lỗi (private mode?)', err);
  }
  return id;
}

/** Số dư hiện tại (VNĐ, số nguyên ≥ 0). */
export function getMoney() {
  if (moneyCache !== null) return moneyCache;
  try {
    const raw = localStorage.getItem(MONEY_KEY);
    moneyCache = raw === null ? STARTING_MONEY : sanitizeMoney(raw);
  } catch (err) {
    console.warn('economy: đọc số dư lỗi, dùng số dư khởi điểm', err);
    moneyCache = STARTING_MONEY;
  }
  return moneyCache;
}

/** Ghi đè số dư (VNĐ). Trả về giá trị đã chuẩn hoá. */
export function setMoney(value) {
  moneyCache = sanitizeMoney(value);
  try {
    localStorage.setItem(MONEY_KEY, String(moneyCache));
  } catch (err) {
    console.warn('economy: lưu số dư lỗi (private mode?)', err);
  }
  return moneyCache;
}

/** Cộng/trừ số dư (delta VNĐ, âm = chi). Trả về số dư mới. */
export function addMoney(delta) {
  const d = Number(delta);
  if (!Number.isFinite(d) || d === 0) return getMoney();
  return setMoney(getMoney() + d);
}

// ===== NHIÊN LIỆU (bình 300L xe giường nằm) =====
const FUEL_KEY = 'busdrivevn_fuel';
// Thể tích bình (lít) — bình thật của xe giường nằm cỡ lớn.
export const FUEL_CAPACITY = 300;
// Lần đầu chơi: đổ đầy bình.
export const STARTING_FUEL = 300;
// Mức tiêu hao ~30 L/100 km (xe giường nằm) = 0.30 L/km.
export const FUEL_PER_KM = 0.30;
// Giá xăng dầu bình quân VN (VNĐ/lít).
export const FUEL_PRICE = 20000;
// Phí cứu hộ khi hết xăng giữa đường (kéo về trạm gần nhất).
export const RESCUE_FEE = 800000;

// Cache RAM: fuel bị trừ mỗi bước vật lý (30 Hz) nên KHÔNG ghi localStorage
// mỗi lần — flushFuel() được main.js gọi định kỳ (5s) và ở các sự kiện lớn.
let fuelCache = null;
let fuelDirty = false;

function sanitizeFuel(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return STARTING_FUEL;
  return Math.min(FUEL_CAPACITY, Math.max(0, n));
}

/** Mức nhiên liệu hiện tại (lít, 0..FUEL_CAPACITY). */
export function getFuel() {
  if (fuelCache !== null) return fuelCache;
  try {
    const raw = localStorage.getItem(FUEL_KEY);
    fuelCache = raw === null ? STARTING_FUEL : sanitizeFuel(raw);
  } catch (err) {
    console.warn('economy: đọc mức xăng lỗi, dùng đầy bình', err);
    fuelCache = STARTING_FUEL;
  }
  return fuelCache;
}

/** Ghi đè mức xăng (lít). Ghi localStorage ngay. */
export function setFuel(value) {
  fuelCache = sanitizeFuel(value);
  fuelDirty = false;
  try {
    localStorage.setItem(FUEL_KEY, String(fuelCache));
  } catch (err) {
    console.warn('economy: lưu mức xăng lỗi (private mode?)', err);
  }
  return fuelCache;
}

/** Cộng/trừ xăng (delta lít, âm = tiêu hao). Ghi localStorage ngay. */
export function addFuel(delta) {
  const d = Number(delta);
  if (!Number.isFinite(d) || d === 0) return getFuel();
  return setFuel(getFuel() + d);
}

/** Trừ xăng tiêu hao — CHỈ cập nhật RAM, phải gọi flushFuel() để lưu. */
export function consumeFuel(litres) {
  const n = Number(litres);
  if (!Number.isFinite(n) || n <= 0) return getFuel();
  fuelCache = sanitizeFuel(getFuel() - n);
  fuelDirty = true;
  return fuelCache;
}

/** Lưu mức xăng vào localStorage nếu có phần chưa lưu. */
export function flushFuel() {
  if (!fuelDirty) return;
  fuelDirty = false;
  try {
    localStorage.setItem(FUEL_KEY, String(fuelCache));
  } catch (err) {
    console.warn('economy: lưu mức xăng lỗi (private mode?)', err);
  }
}

// ===== TIẾN TRÌNH CHUYẾN ĐI (F5 / reload không mất vị trí và giờ) =====
// Đây là snapshot, KHÔNG phải hệ thống save mới: tiền/xăng/khách vẫn dùng key
// riêng của chúng. Snapshot chỉ gồm state xe + TravelClock + tiến độ tuyến.
const TRIP_KEY = 'busdrivevn_trip';
// v2: thêm routeId. Snapshot v1 không biết tuyến nào (có thể là Miền Tây cũ)
// nên phải bỏ, không được ăn nhầm vào main_route rồi teleport xe.
const TRIP_VERSION = 2;
const tripNum = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};
const tripInt = (v) => Math.max(0, Math.round(tripNum(v, 0)));

export function getTripSave() {
  try {
    const raw = localStorage.getItem(TRIP_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    // Migration v1 -> v2: snapshot v1 KHÔNG có routeId. Đoán tuyến bằng
    // routeIndex/tọa độ sẽ teleport xe sang main_route nhầm chuyến Miền Tây,
    // nên migration ĐÚNG là xoá snapshot cũ, bắt đầu chuyến mới. Xoá ngay tại
    // đây để localStorage không giữ rác v1 qua nhiều lần F5.
    if (s && s.version === 1) {
      try { localStorage.removeItem(TRIP_KEY); } catch (_) {}
      return null;
    }
    if (!s || s.version !== TRIP_VERSION || !VALID.includes(s.direction) ||
        !VALID_ROUTES.includes(s.routeId)) return null;
    // Dữ liệu localStorage do bản cũ / user ghi ra: KHÔNG tin kiểu dáng.
    const needed = [s.x, s.y, s.z, s.heading, s.absoluteMinutes,
      s.elapsedMinutes, s.distanceM, s.routeIndex];
    if (!needed.every(Number.isFinite)) return null;
    return {
      version: TRIP_VERSION,
      routeId: s.routeId,
      direction: s.direction,
      x: s.x, y: s.y, z: s.z, heading: s.heading,
      absoluteMinutes: s.absoluteMinutes,
      elapsedMinutes: Math.max(0, s.elapsedMinutes),
      realSeconds: Math.max(0, tripNum(s.realSeconds, 0)),
      distanceM: Math.max(0, s.distanceM),
      routeIndex: tripInt(s.routeIndex),
      junctionsPassed: tripInt(s.junctionsPassed),
      stationsServed: tripInt(s.stationsServed),
      savedAt: Math.max(0, tripNum(s.savedAt, 0))
    };
  } catch (_) {
    return null;
  }
}

export function setTripSave(s) {
  if (!s || !VALID.includes(s.direction) || !VALID_ROUTES.includes(s.routeId)) return false;
  const needed = [s.x, s.y, s.z, s.heading, s.absoluteMinutes,
    s.elapsedMinutes, s.distanceM, s.routeIndex];
  if (!needed.every(Number.isFinite)) return false;
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify({
      version: TRIP_VERSION,
      routeId: s.routeId,
      direction: s.direction,
      x: s.x, y: s.y, z: s.z, heading: s.heading,
      absoluteMinutes: s.absoluteMinutes,
      elapsedMinutes: Math.max(0, s.elapsedMinutes),
      realSeconds: Math.max(0, tripNum(s.realSeconds, 0)),
      distanceM: Math.max(0, s.distanceM),
      routeIndex: tripInt(s.routeIndex),
      junctionsPassed: tripInt(s.junctionsPassed),
      stationsServed: tripInt(s.stationsServed),
      savedAt: Date.now()
    }));
    return true;
  } catch (_) {
    return false;
  }
}

export function clearTripSave() {
  try {
    localStorage.removeItem(TRIP_KEY);
    return true;
  } catch (_) {
    return false;
  }
}
