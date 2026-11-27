// js/ui.js - SMART HUD, CONSOLE & RESTORED MENUS
import { formatTime, formatMoney } from "./utils.js";
import { FUEL_CAPACITY } from "./economy.js";

export function createUI({ map = null, callbacks = {} } = {}) {
    let minimapCtx = null, speedoCtx = null;
    let minimapData = null;
    let minimapMap = null;
    let mainMenuAnimation = null;
    let _lastMinimapX = Infinity, _lastMinimapZ = Infinity;
    let _minimapAngle = 0, _minimapDrawnAngle = 0, _minimapAngleReady = false;
    let _lastMoney = NaN;
    let _lastFuel = NaN;
    let _lastHud = { fps: NaN, passengers: '', time: '', eta: '', trip: '', x: '', z: '', warning: '', npcSig: '', zoneSig: '' };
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
        eta: document.getElementById('hud-eta'),
        trip: document.getElementById('hud-trip'),
        x: document.getElementById('hud-x'),
        z: document.getElementById('hud-z'),
        nextDest: document.getElementById('hud-next-dest'),
        minimap: document.getElementById('hud-minimap'),
        speedometer: document.getElementById('hud-speedometer'),
        warning: document.getElementById('hud-warning'),
        notification: document.getElementById('hud-notification'),
        fuelText: document.getElementById('hud-fuel-text'),
        fuelBar: document.getElementById('hud-fuel-bar'),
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

    function setupMinimap(mapInstance) {
        if (mapInstance && typeof mapInstance.getMinimapData === 'function') {
            minimapData = mapInstance.getMinimapData();
        }
        minimapMap = mapInstance || null;
    }

    // rule 34: minimap dùng CÙNG source of truth với world, và CHỈ vẽ
    // phần đang nhìn thấy .
    function drawMinimap(playerX, playerZ, heading, npcZones = [], passengerZones = []) {
        if (!minimapCtx || !minimapData) return;
        const ctx = minimapCtx;
        const scale = 0.18;  // Tăng scale để thấy rõ đường và ngã rẽ (0.18 = 1px = 5.5m, 200px = ~1.1km)
        const radius = 115 / scale;   // bán kính vẽ được trong canvas 200px (~640m)
        const view = (minimapMap && typeof minimapMap.getMinimapNear === 'function')
            ? minimapMap.getMinimapNear(playerX, playerZ, radius * 1.5)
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

    function drawSpeedometer(speedKmh, speedLimit = null) {
        if (!speedoCtx) return;
        const cv = els.speedometer;
        const S = cv.width || 168;
        const k = S / 168;                       // scale theo kích thước canvas
        const cx = S / 2, cy = S / 2, r = 70 * k;
        const light = document.documentElement.dataset.theme === 'light';
        const ink = light ? '#0f172a' : '#ffffff';
        const faint = light ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.14)';
        const ctx = speedoCtx;
        ctx.clearRect(0, 0, S, S);

        const A0 = 0.75 * Math.PI, A1 = 2.25 * Math.PI;
        const MAX = 120;

        // rãnh nền
        ctx.beginPath(); ctx.arc(cx, cy, r, A0, A1);
        ctx.lineWidth = 8 * k; ctx.strokeStyle = faint; ctx.lineCap = 'round'; ctx.stroke();

        // vùng vượt giới hạn
        const lim = (typeof speedLimit === 'number' && speedLimit > 0) ? Math.min(speedLimit, MAX) : null;
        if (lim) {
            const limAngle = A0 + (lim / MAX) * (A1 - A0);
            ctx.beginPath(); ctx.arc(cx, cy, r, limAngle, A1);
            ctx.lineWidth = 8 * k;
            ctx.strokeStyle = light ? 'rgba(220, 38, 38, 0.35)' : 'rgba(239, 68, 68, 0.45)';
            ctx.stroke();
        }

        // vạch chia 0..120
        ctx.save(); ctx.translate(cx, cy);
        for (let i = 0; i <= 12; i++) {
            ctx.rotate((A1 - A0) / 12);
            ctx.beginPath();
            ctx.moveTo(0, -r + 6 * k);
            ctx.lineTo(0, -r + (i % 4 === 0 ? 0 : 3 * k));
            ctx.lineWidth = (i % 4 === 0 ? 2.2 : 1.4) * k;
            ctx.strokeStyle = i % 4 === 0 ? ink : faint;
            ctx.stroke();
        }
        ctx.restore();

        const currentSpeed = Math.abs(speedKmh || 0);
        const isOver = lim && currentSpeed > lim;
        const shown = Math.min(currentSpeed, MAX);
        const angle = A0 + (shown / MAX) * (A1 - A0);

        // kim
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-7 * k, 0); ctx.lineTo(0, -r + 16 * k); ctx.lineTo(7 * k, 0);
        ctx.fillStyle = isOver ? '#ef4444' : (light ? '#1d4ed8' : '#ff5a5a');
        ctx.shadowColor = isOver ? 'rgba(239,68,68,0.85)' : 'transparent';
        ctx.shadowBlur = isOver ? 12 * k : 0;
        ctx.fill();
        ctx.restore();

        // chấm tâm
        ctx.beginPath(); ctx.arc(cx, cy, 4 * k, 0, Math.PI * 2);
        ctx.fillStyle = light ? '#0f172a' : '#e2e8f0'; ctx.fill();

        // số km/h + đơn vị
        ctx.textAlign = 'center';
        ctx.fillStyle = isOver ? '#ef4444' : ink;
        ctx.font = `bold ${Math.round(30 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText(String(Math.round(currentSpeed)), cx, cy + 40 * k);
        ctx.fillStyle = light ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.55)';
        ctx.font = `${Math.round(11 * k)}px 'Segoe UI', sans-serif`;
        ctx.fillText('km/h', cx, cy + 56 * k);

        // biển giới hạn tốc độ
        if (lim) {
            const bx = cx + 52 * k, by = cy - 52 * k, br = 17 * k;
            ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff'; ctx.fill();
            ctx.lineWidth = 3.5 * k; ctx.strokeStyle = '#dc2626'; ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = `bold ${Math.round(13 * k)}px 'Segoe UI', sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillText(String(Math.round(lim)), bx, by + 0.5 * k);
            ctx.textBaseline = 'alphabetic';
        }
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
        els.notification.style.color = isError ? '#ff4d4d' : '#00ff99';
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

    // HUD nhiên liệu: mức lít hiện tại / bình đầy. Cache để không vẽ 10 lần/giây
    // khi mức không đổi. Mức xăng DÂNG TỪ ĐÁY khung vuông lên (đọc như bình).
    // Màu: xanh >50% · vàng 20-50% · đỏ <20% (sắp hết).
    let _lastFuelPct = NaN;
    function setFuelDisplay(value) {
        const v = Number(value);
        if (!Number.isFinite(v)) return;
        const rounded = Math.round(v * 10) / 10;
        if (rounded === _lastFuel) return;
        _lastFuel = rounded;
        const pct = Math.max(0, Math.min(100, (v / FUEL_CAPACITY) * 100));
        const text = `${Math.floor(v)}/${FUEL_CAPACITY}L`;
        if (els.fuelText) els.fuelText.textContent = text;
        if (els.fuelBar) {
            els.fuelBar.style.height = `${pct.toFixed(1)}%`;
            els.fuelBar.style.background = pct > 50
                ? 'linear-gradient(0deg, rgba(16,185,129,0.9), rgba(52,211,153,0.45))'
                : pct > 20
                    ? 'linear-gradient(0deg, rgba(245,158,11,0.9), rgba(251,191,36,0.45))'
                    : 'linear-gradient(0deg, rgba(239,68,68,0.9), rgba(248,113,113,0.45))';
        }
        const pctRounded = Math.round(pct);
        if (pctRounded !== _lastFuelPct) {
            _lastFuelPct = pctRounded;
            if (els.fuelPct) els.fuelPct.textContent = `${pctRounded}%`;
        }
    }

    function update(state = {}) {
        updateFpsColor(state.fps || 0);
        setTextIfChanged(els.fps, Math.round(state.fps || 0), 'fps');
        setMoneyDisplay(state.money);
        setFuelDisplay(state.fuel);
        setTextIfChanged(els.passengers, `${state.passengers ?? 0}/${state.passengerCapacity ?? 24}`, 'passengers');
        setTextIfChanged(els.time, formatTime(state.timeMinutes || 0), 'time');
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
        const dataChanged = npcSig !== _lastHud.npcSig || zoneSig !== _lastHud.zoneSig;
        if (dx > 5 || dz > 5 || dh > 0.012 || dataChanged) {
            drawMinimap(px, pz, nh, npcs, zones);
            _lastMinimapX = px; _lastMinimapZ = pz; _minimapDrawnAngle = _minimapAngle;
            _lastHud.npcSig = npcSig; _lastHud.zoneSig = zoneSig;
        }
        drawSpeedometer(state.speedKmh || 0, state.speedLimit || null);
    }

    return { 
        els, setupMinimap, update, toast, setMoney: setMoneyDisplay, setFuel: setFuelDisplay,
        dispose() {
            els.rngNpcDensity?.removeEventListener('input', updateNpcDensityLabel);
            els.rngCamSens?.removeEventListener('input', updateCamSensLabel);
        },
        showMainMenu() { setMainMenuVisible(true); },
        hideMainMenu() { setMainMenuVisible(false); },
        showConsole() { if (els.console) { els.console.style.display = 'flex'; els.consoleInput.focus(); } },
        hideConsole() { if (els.console) els.console.style.display = 'none'; els.consoleInput.value = ''; els.consoleInput.blur?.(); },
        showSettings() { if (els.settingsPanel) els.settingsPanel.style.display = 'block'; },
        hideSettings() { if (els.settingsPanel) els.settingsPanel.style.display = 'none'; },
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
    };
}
