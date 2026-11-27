// js/time_system.js
// Thời gian trong ngày: vị trí mặt trời/mặt trăng thật cho Việt Nam và
// BẢNG MÀU LIÊN TỤC 24H nội suy trong OKLab bằng Catmull-Rom/Hermite.
//
// Không có `if (hours < 6) ... else if ...` đổi màu nữa. Mọi tín hiệu
// (sky/fog/sun/moon/ambient/exposure/fog distance) đi qua CÙNG MỘT hàm nội suy
// nên không nhảy ở 05:00 / 18:00 / 00:00, kể cả khi tua giờ liên tục.
import * as THREE from "three";
import { clamp, lerp } from "./utils.js";

export const VIETNAM_LAT = 14.0;     // vĩ độ trung bình tuyến Phú Yên → TP.HCM
export const VIETNAM_LON = 108.0;    // kinh độ trung bình
export const TIMEZONE_OFFSET = 7;    // UTC+7

// Giữ export cũ cho caller/debug (không còn dùng để đổi màu).
export const TIME_MARKERS = {
    MIDNIGHT: 0, PRE_DAWN: 270, DAWN: 300, SUNRISE_START: 330,
    SUNRISE_END: 390, MORNING: 420, NOON: 720, AFTERNOON: 900,
    GOLDEN_HOUR_START: 990, SUNSET_START: 1020, SUNSET_END: 1110,
    TWILIGHT: 1140, NIGHT: 1200,
};

export const SUN_PARAMS = { distance: 15000, angularRadius: 0.00465 };
export const MOON_PARAMS = { distance: 12000, angularRadius: 0.00465, phaseCycleDays: 29.53 };

// Ánh trăng ban đêm: đủ nhận silhouette, không biến đêm thành bán ngày.
export const MOON_NIGHT_MIN = 0.12;
export const MOON_NIGHT_MAX = 0.22;

// ---------------------------------------------------------------------------
// OKLab — không gian màu cảm nhận đều. Nội suy ở đây thì cam → đỏ → tím không
// bị "đục" như lerp HSL (HSL nhảy hue qua 0, lightness không đều mắt người).
// ---------------------------------------------------------------------------
function srgbToOklab(r, g, b, out) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return out;
}

function clamp01(v) { return v <= 0 ? 0 : (v >= 1 ? 1 : v); }

// Catmull-Rom dạng Hermite với KHOẢNG CÁCH THỜI GIAN KHÔNG ĐỀU (có mốc 30',
// có mốc 4h). Dùng chung cho màu và số, derivative liên tục qua mọi keyframe.
function catmullRom(p0, p1, p2, p3, t0, t1, t2, t3, x) {
    const h = t2 - t1;
    const u = clamp01((x - t1) / h);
    const m1 = (p2 - p0) / (t2 - t0);
    const m2 = (p3 - p1) / (t3 - t1);
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * h * m1 +
        (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * h * m2;
}

const COLOR_KEYS = ["sky", "fog", "sun", "moon", "horizon", "zenith", "night", "ground"];
const SCALAR_KEYS = ["sunI", "moonI", "ambI", "near", "far", "haze", "exposure", "nightF"];
const DAY = 1440;

// Mỗi mốc là MỘT trạng thái ánh sáng hoàn chỉnh. Không phải "4 preset" —
// các khoảng giữa được nội suy mượt, kể cả đoạn 22:00 → 00:00 (wrap).
// Thông số đêm giữ nguyên thiết kế cũ: amb 0.035, exp 0.30, fog 60/500.
function key(min, sky, fog, sun, moon, horizon, zenith, night, ground,
    sunI, moonI, ambI, near, far, haze, exposure, nightF) {
    const k = {
        min,
        colors: [sky, fog, sun, moon, horizon, zenith, night, ground],
        scalars: [sunI, moonI, ambI, near, far, haze, exposure, nightF]
    };
    k.lab = k.colors.map((hex) =>
        srgbToOklab(new THREE.Color(hex).r, new THREE.Color(hex).g,
            new THREE.Color(hex).b, [0, 0, 0]));
    return k;
}

const KEYS = [
    // 00:00 đêm
    key(0, 0x010106, 0x010108, 0xff3300, 0xd9e0ff, 0x0a0a26, 0x020208, 0x020209, 0x0a0a14,
        0, 0.18, 0.035, 60, 500, 0.0008, 0.30, 1),
    // 04:30 trước bình minh
    key(270, 0x1a0d18, 0x20101a, 0xff6a2a, 0xc8d0ff, 0x3a1a22, 0x121022, 0x080814, 0x12101a,
        0.02, 0.12, 0.06, 90, 800, 0.0006, 0.42, 0.8),
    // 05:30 bình minh
    key(330, 0x8a3a26, 0xc46a3c, 0xff7a33, 0x9aa8e0, 0xff9a55, 0x4a5a8a, 0x1c1028, 0x4a3028,
        0.35, 0.05, 0.35, 180, 1200, 0.0004, 0.70, 0.45),
    // 06:30 sáng sớm xong
    key(390, 0x87ceeb, 0xcfe8f5, 0xfff3d0, 0x8a92c0, 0xdbefff, 0x4f92d8, 0x101830, 0x6a5a3c,
        1, 0, 0.70, 300, 2000, 0.00015, 1.0, 0),
    // 09:00 sáng
    key(540, 0x78c2eb, 0xd2eaf8, 0xfff8e8, 0x8890b8, 0xe6f4ff, 0x3a86d2, 0x0c1428, 0x6a5a3c,
        1, 0, 0.70, 300, 2000, 0.00015, 1.0, 0),
    // 12:00 trưa
    key(720, 0x6fb8e8, 0xd5ecf8, 0xfff8e8, 0x8088b0, 0xeaf6ff, 0x2f7fd0, 0x0a1224, 0x6a5a3c,
        1, 0, 0.70, 300, 2000, 0.00015, 1.0, 0),
    // 15:00 chiều
    key(900, 0x7cc0ea, 0xdceaf4, 0xffedc0, 0x8890b8, 0xeaf2fa, 0x3f88cf, 0x0c1428, 0x6a5a3c,
        1, 0, 0.70, 300, 2000, 0.00015, 1.0, 0),
    // 17:00 hoàng hôn bắt đầu
    key(1020, 0xf0a060, 0xf5c090, 0xffb060, 0xa8b0d8, 0xffcf9c, 0x5a7fc0, 0x181428, 0x5a4030,
        0.85, 0, 0.50, 250, 1700, 0.0003, 0.85, 0.15),
    // 18:00 mặt trời lặn (giờ xuất bến)
    key(1080, 0x5a2a48, 0x6a3040, 0xff5a20, 0xc0c8f0, 0xff7040, 0x2a2a5a, 0x0c0a1a, 0x241c28,
        0.12, 0.08, 0.12, 120, 800, 0.0006, 0.45, 0.7),
    // 19:00 chạng vạng
    key(1140, 0x100c20, 0x141026, 0xff3300, 0xd0d6f8, 0x2a1838, 0x0e0c1e, 0x060614, 0x100c1a,
        0, 0.16, 0.05, 80, 600, 0.00075, 0.32, 0.92),
    // 20:00 đêm ổn định → nối về mốc 00:00
    key(1200, 0x010106, 0x010108, 0xff3300, 0xd9e0ff, 0x0a0a26, 0x020208, 0x020209, 0x0a0a14,
        0, 0.18, 0.035, 60, 500, 0.0008, 0.30, 1),
];

// Ba chu kỳ để mọi phép nội suy có đủ p0/p3 ngay cả ở ranh giới 00:00.
const TIMELINE = [];
for (let rep = -1; rep <= 1; rep++) {
    for (const k of KEYS) TIMELINE.push({ ...k, at: k.min + rep * DAY });
}
TIMELINE.sort((a, b) => a.at - b.at);

export class TimeSystem {
    constructor(options = {}) {
        this.gameTimeMinutes = options.initialMinutes ?? 360;
        this.timeScale = options.timeScale ?? 1.0;
        this.dayOfYear = options.dayOfYear ?? 172;
        this.latitude = options.latitude ?? VIETNAM_LAT;
        this.longitude = options.longitude ?? VIETNAM_LON;
        this.timezoneOffset = options.timezoneOffset ?? TIMEZONE_OFFSET;
        this._absoluteMinutes = this.gameTimeMinutes;

        this._sunDirection = new THREE.Vector3();
        this._moonDirection = new THREE.Vector3();
        this._sunPosition = new THREE.Vector3();
        this._moonPosition = new THREE.Vector3();
        this._sunIntensity = 0;
        this._moonIntensity = 0;
        this._ambientIntensity = 0.2;
        this._nightFactor = 0;
        this._skyColor = new THREE.Color(0x87CEEB);
        this._fogColor = new THREE.Color(0x87CEEB);
        this._sunColor = new THREE.Color(0xFFFFFF);
        this._moonColor = new THREE.Color(0xAAAAFF);
        this._horizonColor = new THREE.Color(0x87CEEB);
        this._zenithColor = new THREE.Color(0x87CEEB);
        this._nightColor = new THREE.Color(0x020209);
        this._groundColor = new THREE.Color(0x0a0a14);
        this._fogNear = 260;
        this._fogFar = 1450;
        this._hazeDensity = 0;
        this._exposure = 1.0;

        this._moonPhase = 0;
        this._moonPhaseAngle = 0;
        // Scratch dùng lại mỗi frame — không cấp phát trong updateTimeOfDay().
        this._c0 = [0, 0, 0]; this._c1 = [0, 0, 0]; this._c2 = [0, 0, 0];

        this.updateTimeOfDay();
    }

    /** Tick tự chạy chỉ dùng khi KHÔNG có TravelClock (menu/legacy). */
    update(deltaTime) {
        if (!deltaTime) return;
        const step = deltaTime * this.timeScale;
        if (step === 0) return;
        this.setAbsoluteMinutes(this._absoluteMinutes + step);
    }

    /** Nguồn thời gian duy nhất đẩy giờ tuyệt đối vào đây mỗi frame. */
    setAbsoluteMinutes(totalMinutes) {
        if (!Number.isFinite(totalMinutes)) return;
        this._absoluteMinutes = totalMinutes;
        const dayShift = Math.floor(totalMinutes / DAY);
        this.gameTimeMinutes = ((totalMinutes % DAY) + DAY) % DAY;
        this.dayOfYear = 172 + dayShift;
        this.updateTimeOfDay();
    }

    setGameTime(minutes) { this.setAbsoluteMinutes(minutes); }
    addGameMinutes(minutes) {
        if (!Number.isFinite(minutes)) return;
        this.setAbsoluteMinutes(this._absoluteMinutes + minutes);
    }

    getTimeString() {
        const h = Math.floor(this.gameTimeMinutes / 60);
        const m = Math.floor(this.gameTimeMinutes % 60);
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    _solarDeclination() {
        const d = (2 * Math.PI * (this.dayOfYear - 1)) / 365;
        return 0.006918 - 0.399912 * Math.cos(d) + 0.070257 * Math.sin(d) -
            0.006758 * Math.cos(2 * d) + 0.000907 * Math.sin(2 * d) -
            0.002697 * Math.cos(3 * d) + 0.00148 * Math.sin(3 * d);
    }

    _equationOfTime() {
        const d = (2 * Math.PI * (this.dayOfYear - 1)) / 365;
        return 229.18 * (0.000075 + 0.001868 * Math.cos(d) - 0.032077 * Math.sin(d) -
            0.014615 * Math.cos(2 * d) - 0.040849 * Math.sin(2 * d));
    }

    _hourAngle() {
        const solar = this.gameTimeMinutes + this._equationOfTime() +
            4 * (this.longitude - this.timezoneOffset * 15);
        return ((solar / 60) - 12) * (Math.PI / 12);
    }

    updateTimeOfDay() {
        const dec = this._solarDeclination();
        const ha = this._hourAngle();
        const latRad = (this.latitude * Math.PI) / 180;
        const sinAlt = Math.sin(latRad) * Math.sin(dec) +
            Math.cos(latRad) * Math.cos(dec) * Math.cos(ha);
        const altitude = Math.asin(clamp(sinAlt, -1, 1));
        const cosAz = (Math.sin(dec) - Math.sin(latRad) * sinAlt) /
            (Math.cos(latRad) * Math.cos(altitude));
        const sunAz = (ha < 0 ? -1 : 1) * Math.acos(clamp(cosAz, -1, 1));

        this._sunDirection.set(
            Math.sin(sunAz) * Math.cos(altitude),
            Math.sin(altitude),
            Math.cos(sunAz) * Math.cos(altitude)
        ).normalize();
        this._sunPosition.copy(this._sunDirection).multiplyScalar(SUN_PARAMS.distance);
        this._updateMoon(sunAz);
        this._computeAtmosphere();
    }

    _updateMoon(sunAzimuth) {
        const phaseCycle = MOON_PARAMS.phaseCycleDays;
        this._moonPhase = ((this.dayOfYear % phaseCycle) / phaseCycle) * Math.PI * 2;
        this._moonPhaseAngle = this._moonPhase;
        // Hình học trăng: mọc ~18h, lặn ~6h (không liên quan tới màu).
        const hours = this.gameTimeMinutes / 60;
        const nightHours = hours >= 18 ? hours - 18 : (hours < 6 ? hours + 6 : -1);
        const moonAlt = nightHours >= 0
            ? Math.sin((nightHours / 12) * Math.PI) * 0.8
            : -0.5;
        const moonAz = sunAzimuth + Math.PI;
        this._moonDirection.set(
            Math.sin(moonAz) * Math.cos(moonAlt),
            Math.sin(moonAlt),
            Math.cos(moonAz) * Math.cos(moonAlt)
        ).normalize();
        this._moonPosition.copy(this._moonDirection).multiplyScalar(MOON_PARAMS.distance);
    }

    _segmentAt(minutes) {
        const x = clamp(minutes, 0, DAY);
        for (let i = 1; i < TIMELINE.length - 2; i++) {
            if (x < TIMELINE[i + 1].at) {
                return {
                    a: TIMELINE[i - 1], b: TIMELINE[i],
                    c: TIMELINE[i + 1], d: TIMELINE[i + 2]
                };
            }
        }
        const n = TIMELINE.length;
        return { a: TIMELINE[n - 4], b: TIMELINE[n - 3], c: TIMELINE[n - 2], d: TIMELINE[n - 1] };
    }

    _interpColor(target, field, seg) {
        const fi = COLOR_KEYS.indexOf(field);
        const a = seg.a.lab[fi], b = seg.b.lab[fi];
        const c = seg.c.lab[fi], d = seg.d.lab[fi];
        const t0 = seg.a.at, t1 = seg.b.at, t2 = seg.c.at, t3 = seg.d.at;
        const L = catmullRom(a[0], b[0], c[0], d[0], t0, t1, t2, t3, this.gameTimeMinutes);
        const A = catmullRom(a[1], b[1], c[1], d[1], t0, t1, t2, t3, this.gameTimeMinutes);
        const B = catmullRom(a[2], b[2], c[2], d[2], t0, t1, t2, t3, this.gameTimeMinutes);
        const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
        const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
        const s_ = L - 0.0894841775 * A - 1.2914855480 * B;
        const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
        this._c0[0] = clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
        this._c0[1] = clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
        this._c0[2] = clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
        target.r = this._c0[0]; target.g = this._c0[1]; target.b = this._c0[2];
    }

    _interpScalar(field, seg) {
        const i = SCALAR_KEYS.indexOf(field);
        return catmullRom(
            seg.a.scalars[i], seg.b.scalars[i],
            seg.c.scalars[i], seg.d.scalars[i],
            seg.a.at, seg.b.at, seg.c.at, seg.d.at, this.gameTimeMinutes);
    }

    /** MỘT hàm cho mọi tín hiệu ánh sáng — không nhánh theo giờ. */
    _computeAtmosphere() {
        const seg = this._segmentAt(this.gameTimeMinutes);
        this._interpColor(this._skyColor, "sky", seg);
        this._interpColor(this._fogColor, "fog", seg);
        this._interpColor(this._sunColor, "sun", seg);
        this._interpColor(this._moonColor, "moon", seg);
        this._interpColor(this._horizonColor, "horizon", seg);
        this._interpColor(this._zenithColor, "zenith", seg);
        this._interpColor(this._nightColor, "night", seg);
        this._interpColor(this._groundColor, "ground", seg);

        this._sunIntensity = Math.max(0, this._interpScalar("sunI", seg));
        const moonGain = (MOON_NIGHT_MIN +
            (MOON_NIGHT_MAX - MOON_NIGHT_MIN) * Math.max(0, Math.sin(this._moonPhaseAngle))) /
            MOON_NIGHT_MAX;
        this._moonIntensity = Math.max(0, this._interpScalar("moonI", seg)) * moonGain;
        this._ambientIntensity = Math.max(0, this._interpScalar("ambI", seg));
        this._fogNear = Math.max(20, this._interpScalar("near", seg));
        this._fogFar = Math.max(this._fogNear + 100, this._interpScalar("far", seg));
        this._hazeDensity = Math.max(0, this._interpScalar("haze", seg));
        this._exposure = Math.max(0.1, this._interpScalar("exposure", seg));
        this._nightFactor = clamp01(this._interpScalar("nightF", seg));
    }

    // Getter trả REFERENCE nội bộ: atmosphere/lighting chỉ .copy(), không mutate.
    // Trước đây clone() ở mỗi getter gây ~10 allocated Color/frame.
    getGameTime() { return this.gameTimeMinutes; }
    getAbsoluteMinutes() { return this._absoluteMinutes; }
    getSunDirection() { return this._sunDirection; }
    getMoonDirection() { return this._moonDirection; }
    getSunPosition() { return this._sunPosition; }
    getMoonPosition() { return this._moonPosition; }
    getSunIntensity() { return this._sunIntensity; }
    getMoonIntensity() { return this._moonIntensity; }
    getAmbientIntensity() { return this._ambientIntensity; }
    getSkyColor() { return this._skyColor; }
    getFogColor() { return this._fogColor; }
    getSunColor() { return this._sunColor; }
    getMoonColor() { return this._moonColor; }
    getHorizonColor() { return this._horizonColor; }
    getZenithColor() { return this._zenithColor; }
    getNightColor() { return this._nightColor; }
    getGroundColor() { return this._groundColor; }
    getNightFactor() { return this._nightFactor; }
    getFogNear() { return this._fogNear; }
    getFogFar() { return this._fogFar; }
    getHazeDensity() { return this._hazeDensity; }
    getExposure() { return this._exposure; }
    getSunAltitude() { return Math.asin(clamp(this._sunDirection.y, -1, 1)); }
    getMoonPhase() { return this._moonPhase; }
    isDay() { return this._nightFactor < 0.35; }
    isNight() { return this._nightFactor > 0.65; }
    isTwilight() { return this._nightFactor >= 0.35 && this._nightFactor <= 0.65; }
    isGoldenHour() { return this._sunIntensity > 0.05 && this._nightFactor > 0.1; }
}

export function getTimeOfDayLabel(timeSystem) {
    if (timeSystem.isNight()) return "TỐI";
    if (timeSystem.isTwilight()) return "CHẠNG VẠNG";
    if (timeSystem.getSunIntensity() < 0.5) return "SÁNG SỚM / HOÀNG HÔN";
    return "SÁNG";
}
