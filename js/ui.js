// js/ui.js - SMART HUD, CONSOLE & RESTORED MENUS
import { formatTime, formatMoney } from "./utils.js";
import { FUEL_CAPACITY } from "./economy.js";

export function createUI({ map = null, callbacks = {} } = {}) {
    let minimapCtx = null, speedoCtx = null, fuelCtx = null, clockCtx = null;
    // Màu riêng cho 2 loại đồng hồ: neon taplo/HUD và LED 7 đoạn. Không đụng
    // dải LED cabin, đèn xe hay ánh sáng môi trường (các hệ thống khác).
    let neonAccent = '#2fb6ff';
    let clockColor = '#5cffd6';
    let clockLastMinutes = 18 * 60;
    let clockDrawnMinute = -1, clockDrawnColor = '';
    let minimapData = null;
    let minimapMap = null;
    let minimapRouteId = null;
    let mainMenuAnimation = null;
    let _lastMinimapX = Infinity, _lastMinimapZ = Infinity;
    let _minimapAngle = 0, _minimapDrawnAngle = 0, _minimapAngleReady = false;
    let _lastMoney = NaN;
    let _lastFuel = NaN;
    let _lastHud = { fps: NaN, passengers: '', time: '', eta: '', trip: '', x: '', z: '', warning: '', npcSig: '', zoneSig: '' };
    // Nhãn FPS là DOM duy nhất đổi liên tục (6 lần/10s khi đo). Mỗi lần ghi
    // textContent bắt browser recalc style; giá trị thì vẫn là FPS thật, chỉ
    // cập nhật hiển thị 2 lần/giây thay vì mỗi tick HUD.
    let _lastFpsTextAt = -Infinity;
    const setTextIfChanged = (el, value, key) => {
        if (!el) return;
        if (_lastHud[key] === value) return;
        _lastHud[key] = value;
        el.textContent = value;
    };
    const els = {
        hud: document.getElementById('hud'),
        fps: document.getElementById('hud-fps'),
        money: document.getElementById('hud-money-value'),
        mainMoney: document.getElementById('main-money-value'),
        passengers: document.getElementById('hud-passengers'),
        time: document.getElementById('hud-time'),
        digitalClock: document.getElementById('hud-digital-clock'),
        eta: document.getElementById('hud-eta'),
        trip: document.getElementById('hud-trip'),
        x: document.getElementById('hud-x'),
        z: document.getElementById('hud-z'),
        nextDest: document.getElementById('hud-next-dest'),
        minimap: document.getElementById('hud-minimap'),
        speedometer: document.getElementById('hud-speedometer'),
        warning: document.getElementById('hud-warning'),
        notification: document.getElementById('hud-notification'),
        fuelGauge: document.getElementById('hud-fuel-gauge'),
        fuelText: document.getElementById('hud-fuel-text'),
        fuelPct: document.getElementById('hud-fuel-pct'),
        loadingScreen: document.getElementById('loading-screen'),
        mainMenu: document.getElementById('main-menu'),
        console: document.getElementById('command-console'),
        consoleInput: document.getElementById('console-input'),
        consoleOutput: document.getElementById('console-output'),
        // Khôi phục các phần tử cũ
        settingsPanel: document.getElementById('settings-panel'),
        selGraphics: document.getElementById('setting-graphics'),
        rngNpcDensity: document.getElementById('setting-npc-density'),
        valNpcDensity: document.getElementById('val-npc-density'),
        rngCamSens: document.getElementById('setting-cam-sens'),
        valCamSens: document.getElementById('val-cam-sens')
    };

    if (els.minimap) {
        minimapCtx = els.minimap.getContext('2d');
        minimapCtx.imageSmoothingEnabled = false;
    }
    if (els.speedometer) {
        speedoCtx = els.speedometer.getContext('2d');
        speedoCtx.imageSmoothingEnabled = false;
    }
    if (els.fuelGauge) {
        fuelCtx = els.fuelGauge.getContext('2d');
        fuelCtx.imageSmoothingEnabled = false;
    }
    if (els.digitalClock) {
        clockCtx = els.digitalClock.getContext('2d');
        clockCtx.imageSmoothingEnabled = false;
    }

    function setMainMenuVisible(visible) {
        const menu = els.mainMenu;
        if (!menu) return;
        mainMenuAnimation?.cancel();
        mainMenuAnimation = null;
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion || typeof menu.animate !== 'function') {
            menu.style.display = visible ? 'flex' : 'none';
            menu.style.pointerEvents = '';
            return;
        }
        if (visible) {
            menu.style.display = 'flex';
            menu.style.pointerEvents = '';
        } else {
            if (menu.style.display === 'none') return;
            menu.style.pointerEvents = 'none';
        }
        const animation = menu.animate(
            visible
                ? [{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }]
                : [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 20px' }],
            { duration: visible ? 260 : 200, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards' }
        );
        mainMenuAnimation = animation;
        animation.onfinish = () => {
            if (mainMenuAnimation !== animation) return;
            mainMenuAnimation = null;
            menu.style.opacity = '';
            menu.style.translate = '';
            if (!visible) menu.style.display = 'none';
            menu.style.pointerEvents = '';
        };
    }

    const updateNpcDensityLabel = () => { if (els.valNpcDensity) els.valNpcDensity.textContent = els.rngNpcDensity.value; };
    const updateCamSensLabel = () => { if (els.valCamSens) els.valCamSens.textContent = els.rngCamSens.value; };
    els.rngNpcDensity?.addEventListener('input', updateNpcDensityLabel);
    els.rngCamSens?.addEventListener('input', updateCamSensLabel);

    function setupMinimap(mapInstance, routeId = null) {
        minimapRouteId = routeId || null;
        if (mapInstance && typeof mapInstance.getMinimapData === 'function') {
            minimapData = mapInstance.getMinimapData(minimapRouteId);
        }
        minimapMap = mapInstance || null;
    }

    /** Đổi tuyến đang vẽ: main.js gọi khi người chơi chọn card khác. */
    function setMinimapRoute(routeId) {
        minimapRouteId = routeId || null;
        if (minimapMap && typeof minimapMap.getMinimapData === 'function') {
            minimapData = minimapMap.getMinimapData(minimapRouteId);
        }
    }

    // rule 34: minimap dùng CÙNG source of truth với world, và CHỈ vẽ
    // phần đang nhìn thấy .
    function drawMinimap(playerX, playerZ, heading, npcZones = [], passengerZones = [], direction = 'north', routeId = null) {
        if (!minimapCtx || !minimapData) return;
        const ctx = minimapCtx;
        const scale = 0.18;  // Tăng scale để thấy rõ đường và ngã rẽ (0.18 = 1px = 5.5m, 200px = ~1.1km)
        const radius = 115 / scale;   // bán kính vẽ được trong canvas 200px (~640m)
        const view = (minimapMap && typeof minimapMap.getMinimapNear === 'function')
            ? minimapMap.getMinimapNear(playerX, playerZ, radius * 1.5, direction, routeId || minimapRouteId)
            : minimapData;
        ctx.clearRect(0, 0, 200, 200);
        ctx.save();
        ctx.beginPath(); ctx.arc(100, 100, 100, 0, Math.PI * 2); ctx.clip();
        ctx.translate(100, 100); ctx.rotate(_minimapAngle); ctx.translate(-100, -100);
        ctx.fillStyle = '#1a1a24'; ctx.fillRect(0, 0, 200, 200);
        
        // Vẽ lưới tham chiếu nhẹ (500m spacing) — bám WORLD, không bám xe:
        // trừ phần dư 500m của toạ độ player để đường lưới LUÔN nằm trên
        // bội số 500 của toạ độ world (trước đây lưới đứng yên tương đối xe).
        const offX = playerX - Math.floor(playerX / 500) * 500;  // [0, 500)
        const offZ = playerZ - Math.floor(playerZ / 500) * 500;  // [0, 500)
        ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = -2000; i <= 2000; i += 500) {
            const x = 100 + (i - offX) * scale;
            const z = 100 + (i - offZ) * scale;
            if (x >= 0 && x <= 200) { ctx.moveTo(x, 0); ctx.lineTo(x, 200); }
            if (z >= 0 && z <= 200) { ctx.moveTo(0, z); ctx.lineTo(200, z); }
        }
        ctx.stroke();
        
        // Vẽ đường thường (mảnh)
        ctx.strokeStyle = '#4a4a5a'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const seg of view.segments || []) {
            ctx.moveTo(100 + (seg.from.x - playerX) * scale, 100 + (seg.from.z - playerZ) * scale);
            ctx.lineTo(100 + (seg.to.x - playerX) * scale, 100 + (seg.to.z - playerZ) * scale);
        }
        ctx.stroke();
        
        // Tuyến CHÍNH = cao tốc + quốc lộ (EXPRESSWAY/NATIONAL) — đúng khái niệm
        // "tuyến chính" của xe khách liên tỉnh (QL1A, CT01...).
        // BUG "minimap qua nhieu xanh": truoc do ke ca ARTERIAL (duong truc do
        // thi) cung ve xanh -> o do thi ke 30% doan duong mau xanh, lan to
        // (do ve width 3) = HET NUA MUC NEN, bang ca duong xam cong lai
        // (do luong: xanh 1714px ~ xam 1671px). Giu dung mau #6b9fff nhu anh
        // mau, giam do dam (chi quoc lo/cao to) + do day 3 -> 2.2 de xanh tro
        // thanh diem nhan, khong che duong xam va duong cam (route).
        ctx.strokeStyle = '#6b9fff'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (const seg of view.segments || []) {
            if (seg.class && ['EXPRESSWAY', 'NATIONAL'].includes(seg.class)) {
                ctx.moveTo(100 + (seg.from.x - playerX) * scale, 100 + (seg.from.z - playerZ) * scale);
                ctx.lineTo(100 + (seg.to.x - playerX) * scale, 100 + (seg.to.z - playerZ) * scale);
            }
        }
        ctx.stroke();

        // Lớp công trình chồng tầng (additive): hầm nét đứt xanh đậm, cầu
        // nét liền xanh nhạt. Không đụng shape {segments,route,pois} của API.
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#3f6f9f'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (const seg of view.segments || []) {
            if (seg.level !== -1) continue;
            ctx.moveTo(100 + (seg.from.x - playerX) * scale, 100 + (seg.from.z - playerZ) * scale);
            ctx.lineTo(100 + (seg.to.x - playerX) * scale, 100 + (seg.to.z - playerZ) * scale);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#8ab4ff'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (const seg of view.segments || []) {
            if (seg.level !== 1) continue;
            ctx.moveTo(100 + (seg.from.x - playerX) * scale, 100 + (seg.from.z - playerZ) * scale);
            ctx.lineTo(100 + (seg.to.x - playerX) * scale, 100 + (seg.to.z - playerZ) * scale);
        }
        ctx.stroke();
        
        // Vẽ tuyến đường đi (route) - màu cam đậm, dày nhất
        ctx.strokeStyle = '#ff8800'; ctx.lineWidth = 4;
        ctx.beginPath();
        const rt = view.route || [];
        for (let i = 0; i < rt.length - 1; i++) {
            const p1 = rt[i], p2 = rt[i + 1];
            ctx.moveTo(100 + (p1.x - playerX) * scale, 100 + (p1.z - playerZ) * scale);
            ctx.lineTo(100 + (p2.x - playerX) * scale, 100 + (p2.z - playerZ) * scale);
        }
        ctx.stroke();
        
        // Vẽ mũi tên chỉ hướng trên route (cứ 200m một mũi tên)
        ctx.fillStyle = '#ffaa00';
        for (let i = 0; i < rt.length - 1; i += 10) {
            const p1 = rt[i], p2 = rt[i + 1];
            const dx = p2.x - p1.x, dz = p2.z - p1.z;
            const len = Math.hypot(dx, dz);
            if (len > 5) {
                // Mũi tên đi cùng đoạn đường; lớp xoay ngoài xoay chung.
                const angle = Math.atan2(dx, dz);
                const mx = 100 + (p1.x - playerX) * scale;
                const mz = 100 + (p1.z - playerZ) * scale;
                ctx.save();
                ctx.translate(mx, mz);
                ctx.rotate(Math.PI - angle);
                ctx.beginPath();
                ctx.moveTo(0, -4); ctx.lineTo(-2, 1); ctx.lineTo(2, 1); ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        }

        // POI: bến xe / trạm nghỉ / cây xăng / điểm dừng (rule 34)
        ctx.fillStyle = '#fbbf24';
        for (const p of view.pois || []) {
            ctx.beginPath();
            ctx.arc(100 + (p.x - playerX) * scale, 100 + (p.z - playerZ) * scale, 3, 0, Math.PI * 2);
            ctx.fill();
            if (p.name) {
                ctx.save();
                ctx.translate(100 + (p.x - playerX) * scale, 100 + (p.z - playerZ) * scale);
                ctx.rotate(-_minimapAngle);
                ctx.fillStyle = '#fff';
                ctx.font = '9px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(p.name, 0, -5);
                ctx.restore();
                ctx.fillStyle = '#fbbf24';
            }
        }

        ctx.fillStyle = '#ff4d4d';
        for (const npc of npcZones) {
            ctx.beginPath(); ctx.arc(100 + (npc.x - playerX) * scale, 100 + (npc.z - playerZ) * scale, 2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        
        // Vẽ khoảng cách tiêu chuẩn (thang đo) — nằm TRONG vòng tròn clip
        // (trước đây ở góc (5,195), khoảng cách từ tâm ≈ 134px > bán kính
        // 100px của ctx.clip() + CSS border-radius:50% → bị cắt mất).
        // scale = 0.18 px/m → mét = px / scale; 100px ≈ 100/0.18 ≈ 556m.
        ctx.fillStyle = '#666';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        const scaleM = (100 / scale).toFixed(0);
        ctx.fillText(scaleM + 'm', 100, 184);   // dưới tâm, bán kính 84px < 100px

        // Tên tuyến thật (QL1/CT01) từ segment.name — trước đây generator có
        // nhưng bị nén thành màu nên người chơi không thấy mình đang đi tuyến nào.
        const roadNames = new Set();
        for (const seg of view.segments || []) {
            if (!seg.name || (seg.class !== 'EXPRESSWAY' && seg.class !== 'NATIONAL')) continue;
            roadNames.add(seg.name);
        }
        if (roadNames.size) {
            ctx.fillStyle = '#93c5fd'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText([...roadNames].slice(0, 2).join(' · '), 100, 15);
        }
        
        // Hướng la bàn: chuẩn hoá heading về [0, 2π) TRƯỚC khi tính chỉ số,
        // vì main.js tích luỹ rotation.y vô hạn (có thể < 0 → chỉ số âm →
        // dirs[âm] = undefined → in chữ "undefined").
        let h = heading % (Math.PI * 2);
        if (h < 0) h += Math.PI * 2;
        // Bearing đúng với forward = (sin h, cos h), −Z = Bắc, +X = Đông là
        // π − h (công thức cũ (h + π) bị soi gương East/West).
        // Kiểm chứng: h = π/2 (đi +X = Đông) → (π − π/2)/(π/4) = 2 → 'Đông'. ✓
        const dirs = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
        let dirIdx = Math.round((Math.PI - h) / (Math.PI / 4)) % 8;
        if (dirIdx < 0) dirIdx += 8;   // h > π → (π − h) âm → wrap về [0,8)
        // Nhãn hướng cũng dời vào trong vòng tròn (trước đây góc (195,195)
        // nằm ngoài clip).
        ctx.fillStyle = '#3b82f6';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(dirs[dirIdx], 100, 24);   // trên tâm, bán kính 76px < 100px

        // Lớp bản đồ đã xoay theo xe, nên mũi xe luôn hướng lên.
        ctx.save();
        ctx.translate(100, 100);
        ctx.fillStyle = '#fff'; ctx.beginPath();
        ctx.moveTo(0, -6); ctx.lineTo(-4, 4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
        // PHAI co restore() tai day: save() o tren luu trang thai transform, neu
        // khong tra lai thi frame sau clearRect/fillRect chay trong khong gian da
        // translate(100,100)+rotate -> khong xoa het canvas duoc, noi dung cu con
        // lai tich luy qua moi frame -> hinh tam giac den lon + chu bi cat.
        ctx.restore();
    }

    // --- 2 đồng hồ taplo: dùng chung khung vạch/kim để không nhân đôi code ---
    const DIAL_A0 = 0.75 * Math.PI;          // 135°: đầu kim (dưới trái)
    const DIAL_A1 = 2.25 * Math.PI;          // 405°: cuối kim (dưới phải)
    const DIAL_SWEEP = DIAL_A1 - DIAL_A0;    // 270° quay kim như xe thật
    const TAU = Math.PI * 2;

    function dialTheme() {
        const light = document.documentElement.dataset.theme === 'light';
        return {
            light,
            ink: light ? '#0f172a' : '#eaf2ff',
            faint: light ? 'rgba(15,23,42,0.18)' : 'rgba(226,232,240,0.18)',
            face: light ? 'rgba(255,255,255,0.40)' : 'rgba(8,15,28,0.55)',
            panel: light ? 'rgba(15,23,42,0.08)' : 'rgba(2,6,23,0.62)'
        };
    }
    function dialRoundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
    function dialFace(ctx, cx, cy, r, k, tone) {
        ctx.beginPath(); ctx.arc(cx, cy, r + 17 * k, 0, TAU);
        ctx.fillStyle = tone.face; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, r + 13 * k, 0, TAU);
        ctx.lineWidth = 1.6 * k;
        ctx.strokeStyle = tone.light ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.14)';
        ctx.stroke();
    }
    function dialArc(ctx, cx, cy, r, from, to, width, color) {
        ctx.beginPath(); ctx.arc(cx, cy, r, from, to);
        ctx.lineWidth = width; ctx.lineCap = 'butt'; ctx.strokeStyle = color; ctx.stroke();
    }
    function dialTicks(ctx, cx, cy, r, k, tone, opts) {
        const { max, step, majorEvery, labelFor, labelRadius } = opts;
        ctx.save();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let v = 0; v <= max + 1e-6; v += step) {
            const a = DIAL_A0 + (v / max) * DIAL_SWEEP;
            const major = Math.abs(v % majorEvery) < 1e-6;
            const r1 = r - (major ? 15 : 9) * k;
            const r2 = r - 2 * k;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
            ctx.lineWidth = (major ? 2.4 : 1.2) * k;
            ctx.strokeStyle = major ? tone.ink : tone.faint;
            ctx.stroke();
            const label = labelFor ? labelFor(v) : String(v);
            if (label != null) {
                ctx.fillStyle = tone.ink;
                ctx.font = `bold ${Math.round(10 * k)}px 'Segoe UI', sans-serif`;
                ctx.fillText(label, cx + Math.cos(a) * labelRadius, cy + Math.sin(a) * labelRadius);
            }
        }
        ctx.restore();
    }
    function dialNeedle(ctx, cx, cy, r, angle, color, k, glow) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
        if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 10 * k; }
        ctx.beginPath();
        ctx.moveTo(0, 7 * k);
        ctx.lineTo(-3.2 * k, 0);
        ctx.lineTo(0, -r);
        ctx.lineTo(3.2 * k, 0);
        ctx.closePath();
        ctx.fillStyle = color; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    function dialHub(ctx, cx, cy, k, tone) {
        ctx.beginPath(); ctx.arc(cx, cy, 6 * k, 0, TAU);
        ctx.fillStyle = tone.light ? '#1e293b' : '#dbeafe'; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, 2.4 * k, 0, TAU);
        ctx.fillStyle = neonAccent; ctx.fill();
    }

    function drawSpeedometer(speedKmh, speedLimit = null) {
        if (!speedoCtx) return;
        const cv = els.speedometer;
        const S = cv.width || 168;
        const k = S / 168;                       // scale theo kích thước canvas
        const cx = S / 2, cy = S / 2, r = 66 * k;
        const ctx = speedoCtx;
        const tone = dialTheme();
        ctx.clearRect(0, 0, S, S);
        dialFace(ctx, cx, cy, r, k, tone);

        const MAX = 120;
        const current = Math.abs(Number(speedKmh) || 0);
        const lim = (typeof speedLimit === 'number' && speedLimit > 0) ? Math.min(speedLimit, MAX) : null;
        const shown = Math.min(current, MAX);
        const angle = DIAL_A0 + (shown / MAX) * DIAL_SWEEP;
        const over = lim && current > lim;

        // rãnh + vùng vượt limit + vệt sáng theo tốc độ hiện tại
        dialArc(ctx, cx, cy, r, DIAL_A0, DIAL_A1, 9 * k, tone.faint);
        if (lim) {
            dialArc(ctx, cx, cy, r, DIAL_A0 + (lim / MAX) * DIAL_SWEEP, DIAL_A1,
                9 * k, tone.light ? 'rgba(220,38,38,0.28)' : 'rgba(239,68,68,0.40)');
        }
        dialArc(ctx, cx, cy, r - 7 * k, DIAL_A0, angle, 2.6 * k, over ? '#ef4444' : neonAccent);

        // vạch 0..120, số mỗi 20 km/h
        dialTicks(ctx, cx, cy, r, k, tone, {
            max: MAX, step: 10, majorEvery: 20,
            labelFor: v => String(v), labelRadius: r - 24 * k
        });

        dialNeedle(ctx, cx, cy, r - 9 * k, angle,
            over ? '#ff4d4d' : (tone.light ? '#1d4ed8' : '#ff6b6b'), k, over);
        dialHub(ctx, cx, cy, k, tone);

        // ô số giữa mặt đồng hồ (đọc nhanh hơn kim, không che số 0/120)
        const pw = 52 * k, ph = 34 * k;
        dialRoundRect(ctx, cx - pw / 2, cy + 24 * k, pw, ph, 6 * k);
        ctx.fillStyle = tone.panel; ctx.fill();
        ctx.lineWidth = 1 * k; ctx.strokeStyle = tone.faint; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = over ? '#ff6b6b' : tone.ink;
        ctx.font = `bold ${Math.round(22 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText(String(Math.round(current)), cx, cy + 47 * k);
        ctx.fillStyle = tone.light ? 'rgba(15,23,42,0.58)' : 'rgba(226,232,240,0.62)';
        ctx.font = `600 ${Math.round(9 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText('km/h', cx, cy + 56 * k);

        // biển giới hạn tốc độ (đọc từ seg.speed thật của đường)
        if (lim) {
            const bx = cx + 50 * k, by = cy - 51 * k, br = 15 * k;
            ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU);
            ctx.fillStyle = '#ffffff'; ctx.fill();
            ctx.lineWidth = 3 * k; ctx.strokeStyle = '#dc2626'; ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = `bold ${Math.round(12 * k)}px 'Segoe UI', sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillText(String(Math.round(lim)), bx, by + 0.5 * k);
            ctx.textBaseline = 'alphabetic';
        }
    }

    // Đồng hồ xăng kim tròn: E → F, đổi màu theo mức như taplo xe khách.
    function drawFuelGauge(value, pct) {
        if (!fuelCtx) return;
        const cv = els.fuelGauge;
        const S = cv.width || 168;
        const k = S / 168;
        const cx = S / 2, cy = S / 2, r = 66 * k;
        const ctx = fuelCtx;
        const tone = dialTheme();
        ctx.clearRect(0, 0, S, S);
        dialFace(ctx, cx, cy, r, k, tone);

        const p = Math.max(0, Math.min(100, Number(pct) || 0));
        const angle = DIAL_A0 + (p / 100) * DIAL_SWEEP;
        const levelColor = p <= 20 ? '#ef4444' : p <= 50 ? '#f59e0b' : '#34d399';
        const [lr, lg, lb] = hexRgb(levelColor, [52, 211, 153]);
        const soft = `rgba(${lr},${lg},${lb},0.78)`;

        dialArc(ctx, cx, cy, r, DIAL_A0, DIAL_A1, 9 * k, tone.faint);
        dialArc(ctx, cx, cy, r, DIAL_A0, angle, 9 * k, soft);
        dialArc(ctx, cx, cy, r - 7 * k, DIAL_A0, angle, 2.6 * k, levelColor);
        dialTicks(ctx, cx, cy, r, k, tone, {
            max: 100, step: 10, majorEvery: 25, labelRadius: r - 24 * k,
            labelFor: v => ({ 0: 'E', 25: '¼', 50: '½', 75: '¾', 100: 'F' })[v] || null
        });

        dialNeedle(ctx, cx, cy, r - 9 * k, angle, levelColor, k, p <= 20);
        dialHub(ctx, cx, cy, k, tone);

        const pw = 56 * k, ph = 36 * k;
        dialRoundRect(ctx, cx - pw / 2, cy + 22 * k, pw, ph, 6 * k);
        ctx.fillStyle = tone.panel; ctx.fill();
        ctx.lineWidth = 1 * k; ctx.strokeStyle = tone.faint; ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = tone.light ? 'rgba(15,23,42,0.60)' : 'rgba(226,232,240,0.62)';
        ctx.font = `700 ${Math.round(8 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText('XĂNG', cx, cy + 32 * k);
        ctx.fillStyle = levelColor;
        ctx.font = `bold ${Math.round(21 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText(String(Math.floor(Number(value) || 0)), cx, cy + 49 * k);
        ctx.font = `700 ${Math.round(9 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText(`L · ${Math.round(p)}%`, cx, cy + 57 * k);
    }

    // FPS 5 ngưỡng (yêu cầu gốc): <15 đỏ · 15-24 cam · 25-39 vàng ·
    // 40-59 xanh lá · >=60 xanh dương. Đổi class, không ghi style mỗi frame.
    let _lastFpsClass = '';
    function updateFpsColor(value) {
        const v = Number(value);
        const cls = !Number.isFinite(v) || v < 15 ? 'fps-crit'
            : v < 25 ? 'fps-low'
                : v < 40 ? 'fps-mid'
                    : v < 60 ? 'fps-good'
                        : 'fps-best';
        if (cls === _lastFpsClass) return;
        _lastFpsClass = cls;
        if (!els.fps) return;
        els.fps.classList.remove('fps-crit', 'fps-low', 'fps-mid', 'fps-good', 'fps-best', 'fps-bad');
        els.fps.classList.add(cls);
    }

    let toastTimer = null, toastFadeTimer = null;
    // Toast dùng icon SVG/CSS qua marker nội bộ "[icon:name]" — không nhận HTML
    // từ caller ( év injection ), vẫn giữ nguyên chữ ký toast(msg, isError).
    function toast(msg, isError = false) {
        if (!els.notification) return;
        const text = String(msg ?? '');
        const match = text.match(/^\[icon:([a-z-]+)\]\s*/i);
        const iconName = match?.[1];
        const body = match ? text.slice(match[0].length) : text;
        els.notification.replaceChildren();
        if (iconName) {
            const icon = document.createElement('span');
            icon.className = `ui-icon ui-icon--${iconName}`;
            icon.setAttribute('aria-hidden', 'true');
            els.notification.appendChild(icon);
        }
        els.notification.appendChild(document.createTextNode(body));
        // class thay vì inline style: rule glass trong style.css có !important
        // nên inline color bị đè → toast lỗi hiển thị màu thường (rất rõ ở Light theme).
        els.notification.classList.toggle('is-error', !!isError);
        els.notification.classList.toggle('is-ok', !isError);
        els.notification.style.display = 'flex';
        // Tip hiện 3s rồi FADE 300ms mới ẩn — không phải tắt đột ngột.
        // Toast mới hủy timer của toast cũ để không bị class is-fading dính lại.
        clearTimeout(toastTimer);
        clearTimeout(toastFadeTimer);
        els.notification.classList.remove('is-fading');
        toastTimer = setTimeout(() => {
            els.notification.classList.add('is-fading');
            toastFadeTimer = setTimeout(() => {
                els.notification.style.display = 'none';
                els.notification.classList.remove('is-fading');
            }, 300);
        }, 3000);
    }

    // HUD tiền: MỘT nguồn định dạng duy nhất là formatMoney() (js/utils.js).
    // Cache giá trị để không ghi DOM 10 lần/giây khi số dư không đổi.
    function setMoneyDisplay(value) {
        if (!Number.isFinite(value)) return;
        const v = Math.round(value);
        if (v === _lastMoney) return;
        _lastMoney = v;
        const text = formatMoney(v);
        if (els.money) els.money.textContent = text;
        if (els.mainMoney) els.mainMoney.textContent = text;
    }

    // Text nhiên liệu vẫn cập nhật cho script/đọc màn hình; thị giác là kim tròn
    // (drawFuelGauge). Cache để không ghi DOM 10 lần/giây khi mức không đổi.
    let _lastFuelPct = NaN;
    function setFuelDisplay(value) {
        const v = Number(value);
        if (!Number.isFinite(v)) return;
        const rounded = Math.round(v * 10) / 10;
        if (rounded === _lastFuel) return;
        _lastFuel = rounded;
        const pct = Math.max(0, Math.min(100, (v / FUEL_CAPACITY) * 100));
        if (els.fuelText) els.fuelText.textContent = `${Math.floor(v)}/${FUEL_CAPACITY}L`;
        const pctRounded = Math.round(pct);
        if (pctRounded !== _lastFuelPct) {
            _lastFuelPct = pctRounded;
            if (els.fuelPct) els.fuelPct.textContent = `${pctRounded}%`;
        }
    }

    // ---- Đồng hồ LED 7 đoạn HH:MM: chỉ đọc giờ game, không tự chạy ----
    // bit 0..6 = a,b,c,d,e,f,g (cùng chuẩn với đồng hồ trong cabin).
    const SEG_MASK = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
    let hudSpeed = 0, hudSpeedLimit = null, hudFuel = NaN;
    function hexRgb(value, fallback = [47, 182, 255]) {
        const h = typeof value === 'string' ? value.trim().replace(/^#/, '') : '';
        if (!/^[0-9a-fA-F]{6}$/.test(h)) return fallback;
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    function drawClockDigit(ctx, digit, x, lit, dim, glow) {
        const w = 20, rects = [
            [x + 4, 1, w - 8, 4], [x + w - 3, 4, 4, 10],
            [x + w - 3, 19, 4, 10], [x + 4, 29, w - 8, 4],
            [x + 1, 19, 4, 10], [x + 1, 4, 4, 10], [x + 4, 15, w - 8, 4]
        ];
        ctx.fillStyle = dim;
        for (const r of rects) ctx.fillRect(r[0], r[1], r[2], r[3]);
        const mask = SEG_MASK[digit] || 0;
        ctx.fillStyle = lit;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 5;
        for (let i = 0; i < 7; i++) {
            if (!(mask & (1 << i))) continue;
            const r = rects[i];
            ctx.fillRect(r[0], r[1], r[2], r[3]);
        }
        ctx.shadowBlur = 0;
    }
    function drawHudClock(minutes) {
        if (!clockCtx) return;
        const mins = ((Math.floor(minutes) % 1440) + 1440) % 1440;
        clockLastMinutes = mins;
        if (mins === clockDrawnMinute && clockColor === clockDrawnColor) return;
        clockDrawnMinute = mins; clockDrawnColor = clockColor;
        const [r, g, b] = hexRgb(clockColor, [92, 255, 214]);
        const lit = clockColor;
        const dim = `rgb(${Math.round(r * 0.12)}, ${Math.round(g * 0.16)}, ${Math.round(b * 0.14)})`;
        const glow = `rgb(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)})`;
        const hh = Math.floor(mins / 60), mm = mins % 60;
        const text = `${hh < 10 ? '0' : ''}${hh}${mm < 10 ? '0' : ''}${mm}`;
        const ctx = clockCtx;
        ctx.fillStyle = '#020806'; ctx.fillRect(0, 0, 112, 34);
        ctx.strokeStyle = dim; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, 111, 33);
        const xs = [4, 29, 60, 85];
        for (let i = 0; i < 4; i++) drawClockDigit(ctx, Number(text[i]), xs[i], lit, dim, glow);
        ctx.fillStyle = lit; ctx.shadowColor = glow; ctx.shadowBlur = 5;
        ctx.fillRect(54, 10, 4, 4); ctx.fillRect(54, 21, 4, 4);
        ctx.shadowBlur = 0;
    }
    drawHudClock(clockLastMinutes);

    // Neon taplo/HUD: đổi điểm nhấn rồi vẽ lại ngay; KHÔNG đụng LED vật lý.
    function setNeonColor(value) {
        const h = typeof value === 'string' ? value.trim().replace(/^#/, '') : '';
        if (!/^[0-9a-fA-F]{6}$/.test(h)) return false;
        neonAccent = `#${h.toLowerCase()}`;
        drawSpeedometer(hudSpeed, hudSpeedLimit);
        if (Number.isFinite(hudFuel)) {
            drawFuelGauge(hudFuel, (hudFuel / FUEL_CAPACITY) * 100);
        }
        return true;
    }
    // Màu LED 7 đoạn: chỉ HUD + cabin (bus.setClockColor ở main.js).
    function setClockColor(value) {
        const h = typeof value === 'string' ? value.trim().replace(/^#/, '') : '';
        if (!/^[0-9a-fA-F]{6}$/.test(h)) return false;
        clockColor = `#${h.toLowerCase()}`;
        clockDrawnMinute = -1;
        drawHudClock(clockLastMinutes);
        return true;
    }

    function update(state = {}) {
        updateFpsColor(state.fps || 0);
        const fpsNow = performance.now();
        if (fpsNow - _lastFpsTextAt >= 500 || !Number.isFinite(_lastHud.fps)) {
            _lastFpsTextAt = fpsNow;
            setTextIfChanged(els.fps, Math.round(state.fps || 0), 'fps');
        }
        setMoneyDisplay(state.money);
        setFuelDisplay(state.fuel);
        setTextIfChanged(els.passengers, `${state.passengers ?? 0}/${state.passengerCapacity ?? 24}`, 'passengers');
        setTextIfChanged(els.time, formatTime(state.timeMinutes || 0), 'time');
        drawHudClock(state.timeMinutes || 0);
        if (els.eta) {
            const eta = state.etaMinutes;
            const etaText = Number.isFinite(eta)
                ? `${formatTime(eta)}${eta >= 1440 ? ' (+1)' : ''}` : '—';
            setTextIfChanged(els.eta, etaText, 'eta');
        }
        if (els.trip && state.trip) {
            const t = state.trip;
            // độ dốc có dấu: lên (↑) / xuống (↓), làm tròn 0.1%
            const g = Math.round(t.gradePct * 10) / 10;
            const grade = Math.abs(g) < 0.1 ? '' : ` · dốc ${g > 0 ? '↑' : '↓'}${Math.abs(g)}%`;
            // Đồng hồ không còn là "phút game / giây thực": T = D / V, xe đứng
            // thì đồng hồ đứng. avgKmh là tốc độ thật, timeScale chỉ là tỉ lệ
            // v hiện tại / V kế hoạch để người chơi thấy mình chạy nhanh/hậm.
            const tripText =
                `${t.distanceKm.toFixed(1)} km · TB ${t.avgKmh.toFixed(0)} km/h` +
                ` · ${t.roadClass.toLowerCase()}${grade}`;
            const tripTitle =
                `T = D / V · ${(t.routeKm ?? 0).toFixed(1)} km / ` +
                `${(t.plannedSpeedKmh ?? 0).toFixed(0)} km/h\n` +
                `Còn lại: ${(t.remainingKm ?? 0).toFixed(1)} km · ` +
                `ETA ${formatTime(t.etaMinutes ?? state.etaMinutes ?? 0)}\n` +
                `V thực TB: ${t.avgKmh.toFixed(0)} km/h | tỉ lệ V/VKế hoạch: ${t.timeScale.toFixed(2)}\n` +
                `Thời gian thực: ${Math.round(t.elapsedRealS)}s | ` +
                `thời gian mô phỏng: ${t.gameMinutes.toFixed(1)} phút\n` +
                `Giao lộ đã qua: ${t.junctionsPassed}\n` +
                `Bến đã ghé: ${t.stationsServed}` +
                (t.dwellReason ? `\nĐang dừng: ${t.dwellReason}` : '');
            setTextIfChanged(els.trip, tripText, 'trip');
            if (_lastHud.tripTitle !== tripTitle) { _lastHud.tripTitle = tripTitle; els.trip.title = tripTitle; }
        }
        setTextIfChanged(els.x, state.x !== undefined ? String(state.x.toFixed(0)) : '0', 'x');
        setTextIfChanged(els.z, state.z !== undefined ? String(state.z.toFixed(0)) : '0', 'z');
        if (els.warning) {
            const w = state.warning || '';
            if (_lastHud.warning !== w) {
                _lastHud.warning = w;
                els.warning.style.display = w ? 'block' : 'none';
                if (w) els.warning.innerText = w;
            }
        }
        
        const px = state.x || 0, pz = state.z || 0;
        const rawHeading = state.heading || 0;
        const TAU = Math.PI * 2;
        let nh = rawHeading % TAU;
        if (nh < 0) nh += TAU;
        const targetAngle = nh - Math.PI;
        if (!_minimapAngleReady) {
            _minimapAngle = targetAngle;
            _minimapAngleReady = true;
        } else {
            const diff = targetAngle - _minimapAngle;
            _minimapAngle += Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.25;
        }
        const npcs = state.npcZones || [];
        const zones = state.passengerZones || [];
        const mapDirection = state.direction === 'south' ? 'south' : 'north';
        const mapRouteId = state.routeId || null;
        let npcSig = String(npcs.length);
        const npcStep = Math.max(1, (npcs.length / 10) | 0);
        for (let i = 0; i < npcs.length; i += npcStep) {
            const n = npcs[i];
            npcSig += '|' + (n.x | 0) + ',' + (n.z | 0);
        }
        let zoneSig = String(zones.length);
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            zoneSig += '|' + (z.x | 0) + ',' + (z.z | 0) + ',' + (z.active ? 1 : 0);
        }
        const dx = Math.abs(px - _lastMinimapX);
        const dz = Math.abs(pz - _lastMinimapZ);
        const angleDiff = _minimapAngle - _minimapDrawnAngle;
        const dh = Math.abs(Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff)));
        const dataChanged = npcSig !== _lastHud.npcSig || zoneSig !== _lastHud.zoneSig ||
            mapDirection !== _lastHud.mapDirection || mapRouteId !== _lastHud.mapRouteId;
        if (dx > 5 || dz > 5 || dh > 0.012 || dataChanged) {
            drawMinimap(px, pz, nh, npcs, zones, mapDirection, mapRouteId);
            _lastMinimapX = px; _lastMinimapZ = pz; _minimapDrawnAngle = _minimapAngle;
            _lastHud.npcSig = npcSig; _lastHud.zoneSig = zoneSig;
            _lastHud.mapDirection = mapDirection;
            _lastHud.mapRouteId = mapRouteId;
        }
        hudSpeed = state.speedKmh || 0;
        hudSpeedLimit = state.speedLimit || null;
        drawSpeedometer(hudSpeed, hudSpeedLimit);
        if (Number.isFinite(state.fuel)) {
            hudFuel = Number(state.fuel);
            drawFuelGauge(hudFuel, (hudFuel / FUEL_CAPACITY) * 100);
        }
    }

    // ===== MÀN HÌNH TẢI: tiến độ THẬT + tip đổi mỗi 3s (mờ dần) =====
    // Tip chạy bằng timer RIÊNG, không chặn tiến trình tải: bar/status vẫn cập
    // nhật theo p thật, tip chỉ là lớp trang trí phía trên.
    const LOADING_TIPS = [
        'Mẹo: giữ đúng làn phải, chỉ vượt khi đường cho phép.',
        'Mẹo: xe khách giường nằm cần phanh sớm hơn xe con.',
        'Mẹo: ban đêm 18:00–05:00 bật đèn chiếu sáng.',
        'Mẹo: vào cua ở Đèo Cả thì giảm tốc, đừng thắng gấp.',
        'Mẹo: dừng đón khách đúng bến, tránh dừng giữa đường.',
        'Mẹo: nhiên liệu dưới 20% nên tấp vào cây xăng gần nhất.',
        'Mẹo: giữ khoảng cách an toàn với xe tải phía trước.',
        'Mẹo: nhấn ESC để mở menu tạm dừng bất cứ lúc nào.',
        'Mẹo: F9 để cứu hộ xe (Recovery V2) khi bị kẹt — không làm mất chuyến đi.',
        'Mẹo: W giữ tốc độ, Shift+W tăng tốc, S phanh rồi lùi khi dừng an toàn, Shift+A/D vừa lái vừa tăng tốc.',
        'Mẹo: đổi màu neon và đồng hồ LED trong phần Cài đặt.',
        'Mẹo: đường cao tốc và QL1A là hai hệ thống riêng — chú ý biển báo.',
    ];
    let tipTimer = null, tipFadeTimer = null, tipIndex = -1;
    function showNextTip() {
        const tipEl = document.getElementById('loading-tip');
        if (!tipEl) return;
        tipEl.classList.add('is-fading');
        clearTimeout(tipFadeTimer);
        tipFadeTimer = setTimeout(() => {
            let next = Math.floor(Math.random() * LOADING_TIPS.length);
            if (next === tipIndex) next = (next + 1) % LOADING_TIPS.length;
            tipIndex = next;
            tipEl.textContent = LOADING_TIPS[next];
            tipEl.classList.remove('is-fading');
        }, 320);
    }
    function startLoadingTips() {
        if (tipTimer) return;
        showNextTip();
        tipTimer = setInterval(showNextTip, 3000);
    }
    function stopLoadingTips() {
        clearInterval(tipTimer); tipTimer = null;
        clearTimeout(tipFadeTimer); tipFadeTimer = null;
    }

    function setLoading(t, p) {
        if (!els.loadingScreen) return;
        els.loadingScreen.style.display = p < 1 ? 'flex' : 'none';
        const bar = document.getElementById('loading-progress-bar');
        if (bar) bar.style.width = `${Math.max(0, Math.min(1, p)) * 100}%`;
        const status = document.getElementById('loading-status');
        if (status) status.textContent = t;
        if (p < 1) startLoadingTips(); else stopLoadingTips();
    }
    function hideLoading() {
        if (els.loadingScreen) els.loadingScreen.style.display = 'none';
        stopLoadingTips();
    }
    // Persistence thuộc về main.js (saveSettingsToStorage) — không giả vờ
    // "saveSettings()" ở đây: bản cũ chỉ trả object rác, không ghi gì cả.
    return {
        els, setupMinimap, setMinimapRoute, update, toast,
        setMoney: setMoneyDisplay, setFuel: setFuelDisplay,
        setLoading, hideLoading, setClockColor, setNeonColor,
        dispose() {
            stopLoadingTips();
            els.rngNpcDensity?.removeEventListener('input', updateNpcDensityLabel);
            els.rngCamSens?.removeEventListener('input', updateCamSensLabel);
        },
        showMainMenu() { setMainMenuVisible(true); },
        hideMainMenu() { setMainMenuVisible(false); },
        showConsole() { if (els.console) { els.console.style.display = 'flex'; els.consoleInput.focus(); } },
        hideConsole() { if (els.console) els.console.style.display = 'none'; els.consoleInput.value = ''; els.consoleInput.blur?.(); },
        showSettings() { if (els.settingsPanel) els.settingsPanel.style.display = 'block'; },
        hideSettings() { if (els.settingsPanel) els.settingsPanel.style.display = 'none'; }
    };
}
