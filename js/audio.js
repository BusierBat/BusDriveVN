// js/audio.js
// =====================================================================
// HỆ THỐNG ÂM THANH ĐỘNG CƠ BUSDRIVEVN (HTMLAudioElement only)
// - 3 âm thanh động cơ: idle exterior / driving exterior / interior
// - LOOP liên tục, chuyển theo trạng thái xe + camera realtime
// - KHÔNG dùng WebAudio API. Chỉ HTMLAudioElement (new Audio()).
// - Có chỗ mở rộng cho turn_signal/door/horn (chưa triển khai logic).
// =====================================================================

const SOUND_PATHS = Object.freeze({
    engineIdleExterior: "assets/audio/engine_idle_exterior.mp3",
    engineDrivingExterior: "assets/audio/engine_driving_exterior.mp3",
    engineInterior: "assets/audio/engine_interior.mp3",
    // Chuẩn bị cho giai đoạn sau (chưa phát trong đợt này):
    turnSignal: "assets/audio/turn_signal.mp3",
    doorOpen: "assets/audio/door_open.mp3",
    doorClose: "assets/audio/door_close.mp3",
    horn: "assets/audio/horn.mp3",
});

const ENGINE_KEYS = Object.freeze({
    IDLE_EXT: "engineIdleExterior",
    DRIVE_EXT: "engineDrivingExterior",
    INTERIOR: "engineInterior",
});

const MOVE_THRESHOLD_KMH = 1.5;
const STOP_THRESHOLD_KMH = 0.8;
const FADE_MS = 180;
// HTMLAudioElement loop=true có thể chèn khe hở nhỏ ở điểm nối tuỳ trình duyệt.
// Giữ loop=true làm fallback, đồng thời tua về 0 sớm một chút trước cuối file.
// Đo thực tế 3 file hiện tại (decode PCM): 1.084s / 15.199s / 24.04s và KHÔNG
// có khoảng lặng ở cuối, nên tua sớm quá nhiều sẽ cắt mất tiếng thật (nhất là
// clip idle 1s). Chỉ tua sớm tối đa 1% độ dài (20ms..120ms).
const LOOP_GUARD_MAX_SEC = 0.12;
const LOOP_GUARD_MIN_SEC = 0.02;
const LOOP_GUARD_INTERVAL_MS = 20;
// HTMLAudioElement có thể chết hẳn vì lỗi mạng tạm thời (MEDIA_ERR_NETWORK,
// đặc biệt lúc mới vào game server/đĩa còn chậm): element báo paused=false
// nhưng currentTime đứng ở 0 và KHÔNG bao giờ tự phát lại. Tự nạp lại có giới hạn.
const MEDIA_RETRY_DELAY_MS = 900;
const MEDIA_RETRY_MAX = 4;

function clamp01(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
}

function isInteriorMode(mode) {
    return mode === "driver" || mode === "copilot" || mode === "cabin" ||
        (typeof mode === "string" && mode.startsWith("seat_"));
}

function makeEngineAudio(src) {
    const a = new Audio(src);
    a.preload = "auto";
    a.loop = true;
    a.volume = 0;
    // Giảm khoảng lặng/click nhẹ khi loop trên một số trình duyệt.
    a.preservesPitch = true;
    return a;
}

export function createAudioSystem() {
    let volume = 0.6;
    let muted = false;
    let engineStarted = false;
    let cameraMode = "driver";
    let speedKmh = 0;
    let moving = false;
    let activeKey = null;
    let disposed = false;
    let loopGuardTimer = 0;
    let lastLoopRewindAt = 0;
    let lastLoopRewindKey = null;
    const fadeRaf = { id: 0 };

    // Tái sử dụng instance, KHÔNG tạo lại mỗi vòng loop.
    const engines = {
        [ENGINE_KEYS.IDLE_EXT]: makeEngineAudio(SOUND_PATHS.engineIdleExterior),
        [ENGINE_KEYS.DRIVE_EXT]: makeEngineAudio(SOUND_PATHS.engineDrivingExterior),
        [ENGINE_KEYS.INTERIOR]: makeEngineAudio(SOUND_PATHS.engineInterior),
    };
    // key -> { timer, attempts }: cứu track đang nghe khi media lỗi.
    const engineRetry = {};

    function clearEngineRetry() {
        for (const st of Object.values(engineRetry)) {
            if (st.timer) clearTimeout(st.timer);
            st.timer = 0;
        }
    }

    function scheduleEngineRecovery(key) {
        if (disposed) return;
        const st = engineRetry[key] || (engineRetry[key] = { timer: 0, attempts: 0 });
        if (st.timer || st.attempts >= MEDIA_RETRY_MAX) return;
        st.attempts += 1;
        st.timer = setTimeout(() => {
            st.timer = 0;
            if (disposed || !engineStarted || key !== activeKey) return;
            const a = engines[key];
            a.volume = targetVolume();
            try { a.load(); } catch (_) { /* ignore */ }
            void safePlay(a);
            // load() lỗi tiếp sẽ bắn 'error' -> hẹn lần sau (có trần).
        }, MEDIA_RETRY_DELAY_MS * st.attempts);
    }

    for (const [key, a] of Object.entries(engines)) {
        a.addEventListener("playing", () => {
            const st = engineRetry[key];
            if (!st) return;
            if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
            st.attempts = 0;
        });
        a.addEventListener("error", () => {
            if (disposed || !engineStarted || key !== activeKey) return;
            scheduleEngineRecovery(key);
        });
    }

    // Horn: HTMLAudioElement, không WebAudio. Chỉ phát nếu file có thật.
    let hornAudio = null;
    let hornReady = false;

    function targetVolume() {
        return muted ? 0 : volume;
    }

    function cancelFade() {
        if (fadeRaf.id) {
            cancelAnimationFrame(fadeRaf.id);
            fadeRaf.id = 0;
        }
    }

    function safePause(audio) {
        try { audio.pause(); } catch (_) { /* ignore */ }
    }

    function safePlay(audio) {
        if (disposed) return Promise.resolve(false);
        try {
            const p = audio.play();
            if (p && typeof p.then === "function") {
                return p.then(() => true).catch((e) => {
                    // Autoplay/policy: không crash, báo nhẹ.
                    if (e?.name !== "AbortError") {
                        console.warn("[audio] play() failed:", e?.name || e);
                    }
                    return false;
                });
            }
            return Promise.resolve(true);
        } catch (e) {
            console.warn("[audio] play() threw:", e?.message || e);
            return Promise.resolve(false);
        }
    }

    function desiredKey() {
        if (!engineStarted) return null;
        if (isInteriorMode(cameraMode)) return ENGINE_KEYS.INTERIOR;
        return moving ? ENGINE_KEYS.DRIVE_EXT : ENGINE_KEYS.IDLE_EXT;
    }

    function applyVolumesImmediate(key) {
        for (const [k, a] of Object.entries(engines)) {
            a.volume = (k === key) ? targetVolume() : 0;
            if (k !== key && !a.paused) safePause(a);
        }
    }

    function fadeTo(nextKey, immediate = false) {
        cancelFade();
        const tv = targetVolume();
        const prevKey = activeKey;
        const nextAudio = nextKey ? engines[nextKey] : null;
        const prevAudio = (prevKey && prevKey !== nextKey) ? engines[prevKey] : null;

        if (!nextKey) {
            for (const a of Object.values(engines)) {
                a.volume = 0;
                safePause(a);
            }
            activeKey = null;
            return;
        }

        if (nextAudio.error) {
            // Track từng chết vì lỗi media: nạp lại + cho lại hạn mức thử.
            const st = engineRetry[nextKey];
            if (st) st.attempts = 0;
            try { nextAudio.load(); } catch (_) { /* ignore */ }
        }
        if (nextAudio.paused) {
            // Không restart nếu đang cùng key; chỉ play khi cần.
            void safePlay(nextAudio);
        }
        nextAudio.muted = false;

        // Không để 2 âm thanh engine cùng audible: dừng âm cũ ngay, ramp âm mới ngắn.
        if (prevAudio && prevAudio !== nextAudio) {
            prevAudio.volume = 0;
            safePause(prevAudio);
        }
        for (const [k, a] of Object.entries(engines)) {
            if (k === nextKey) continue;
            if (a.volume !== 0) a.volume = 0;
            if (!a.paused) safePause(a);
        }

        if (immediate || tv === 0) {
            nextAudio.volume = tv;
            activeKey = nextKey;
            return;
        }

        const fromNext = Math.min(clamp01(nextAudio.volume), tv * 0.25);
        const start = performance.now();
        activeKey = nextKey;
        nextAudio.volume = fromNext;
        const tick = (now) => {
            const t = Math.min(1, (now - start) / FADE_MS);
            if (activeKey === nextKey) nextAudio.volume = clamp01(fromNext + (tv - fromNext) * t);
            if (t < 1 && activeKey === nextKey) {
                fadeRaf.id = requestAnimationFrame(tick);
            } else {
                fadeRaf.id = 0;
                if (activeKey === nextKey) nextAudio.volume = tv;
            }
        };
        fadeRaf.id = requestAnimationFrame(tick);
    }

    function sync(reason = "") {
        const next = desiredKey();
        if (next === activeKey) {
            // Cùng âm thanh: chỉ cập nhật volume (mute/slider) nếu cần.
            if (next && engines[next]) engines[next].volume = targetVolume();
            return;
        }
        // Camera vào/ra cabin hoặc idle<->driving đều chuyển ngay về logic.
        fadeTo(next, reason === "init" || reason === "engineToggle");
    }

    function updateMoving(nextSpeedKmh) {
        const s = Math.abs(Number(nextSpeedKmh) || 0);
        speedKmh = s;
        if (moving) {
            if (s < STOP_THRESHOLD_KMH) moving = false;
        } else {
            if (s > MOVE_THRESHOLD_KMH) moving = true;
        }
    }

    /** Tua về đầu trước khi HTMLAudioElement kịp loop qua khoảng lặng ~70ms. */
    function guardActiveLoop() {
        if (disposed || !engineStarted || !activeKey) return;
        const a = engines[activeKey];
        if (!a || a.paused || a.ended) return;
        const duration = a.duration;
        if (!Number.isFinite(duration) || duration <= LOOP_GUARD_MIN_SEC * 2) return;
        const remaining = duration - a.currentTime;
        const guardSec = Math.min(LOOP_GUARD_MAX_SEC, Math.max(LOOP_GUARD_MIN_SEC, duration * 0.01));
        if (remaining > 0 && remaining <= guardSec) {
            // Seek có thể mất vài tick mới cập nhật currentTime; tránh seek liên tục.
            const now = performance.now();
            if (lastLoopRewindKey === activeKey && now - lastLoopRewindAt < 250) return;
            lastLoopRewindKey = activeKey;
            lastLoopRewindAt = now;
            try { a.currentTime = 0; } catch (_) { /* ignore */ }
        }
    }

    function startLoopGuard() {
        if (loopGuardTimer || disposed) return;
        loopGuardTimer = setInterval(guardActiveLoop, LOOP_GUARD_INTERVAL_MS);
    }

    function stopLoopGuard() {
        if (!loopGuardTimer) return;
        clearInterval(loopGuardTimer);
        loopGuardTimer = 0;
    }

    function ensureHorn() {
        if (hornAudio) return hornAudio;
        hornAudio = new Audio(SOUND_PATHS.horn);
        hornAudio.preload = "auto";
        hornAudio.loop = false;
        hornAudio.volume = targetVolume();
        hornAudio.addEventListener("canplaythrough", () => { hornReady = true; }, { once: true });
        hornAudio.addEventListener("error", () => { hornReady = false; }, { once: true });
        return hornAudio;
    }

    function startEngine() {
        engineStarted = true;
        startLoopGuard();
        // Động cơ bật lại: cho lại hạn mức tự cứu track nếu lần trước lỗi mạng.
        clearEngineRetry();
        for (const st of Object.values(engineRetry)) st.attempts = 0;
        // Nếu đang ở trạng thái chưa rõ, tính lại theo speed/camera hiện tại.
        updateMoving(speedKmh);
        sync("engineToggle");
        return true;
    }

    function stopEngine() {
        engineStarted = false;
        stopLoopGuard();
        cancelFade();
        clearEngineRetry();
        for (const a of Object.values(engines)) {
            a.volume = 0;
            safePause(a);
        }
        activeKey = null;
    }

    /**
     * Giữ API cũ: setSpeed(kmh, rpm, load). rpm/load không dùng cho 3 file MP3
     * này nhưng giữ chữ ký để không phá caller.
     */
    function setSpeed(kmh, _rpm = null, _load = null) {
        const wasMoving = moving;
        updateMoving(kmh);
        if (!engineStarted) return;
        if (wasMoving !== moving) sync("speed");
        else if (activeKey && engines[activeKey]) engines[activeKey].volume = targetVolume();
    }

    function setCameraMode(mode) {
        const nextMode = typeof mode === "string" ? mode : cameraMode;
        if (nextMode === cameraMode) return;
        cameraMode = nextMode;
        if (!engineStarted) return;
        sync("camera");
    }

    function setVolume(v) {
        volume = clamp01(v);
        if (activeKey && engines[activeKey]) engines[activeKey].volume = targetVolume();
        if (hornAudio) hornAudio.volume = targetVolume();
    }

    function setMuted(m) {
        muted = !!m;
        if (activeKey && engines[activeKey]) engines[activeKey].volume = targetVolume();
        if (hornAudio) hornAudio.volume = targetVolume();
    }

    function horn(duration = 0.45) {
        if (muted) return false;
        const a = ensureHorn();
        a.volume = targetVolume();
        try {
            a.currentTime = 0;
        } catch (_) { /* ignore */ }
        const p = a.play();
        if (p && typeof p.catch === "function") {
            p.catch((e) => {
                // Thiếu file horn.mp3 ở giai đoạn này là bình thường; không crash.
                if (e?.name !== "AbortError") {
                    console.warn("[audio] horn unavailable:", e?.name || e);
                }
            });
        }
        // Dừng sau duration để tránh kéo dài nếu file dài (chỉ khi có file).
        if (Number.isFinite(duration) && duration > 0) {
            setTimeout(() => {
                try {
                    if (!a.paused) { a.pause(); a.currentTime = 0; }
                } catch (_) { /* ignore */ }
            }, Math.max(50, duration * 1000));
        }
        return true;
    }

    function dispose() {
        disposed = true;
        stopLoopGuard();
        stopEngine();
        for (const a of Object.values(engines)) {
            try { a.removeAttribute("src"); a.load(); } catch (_) { /* ignore */ }
        }
        if (hornAudio) {
            try { hornAudio.removeAttribute("src"); hornAudio.load(); } catch (_) { /* ignore */ }
        }
    }

    function getDebug() {
        const snap = {};
        for (const [k, a] of Object.entries(engines)) {
            snap[k] = {
                src: (a.currentSrc || a.src || "").split("/").pop(),
                paused: !!a.paused,
                loop: !!a.loop,
                volume: +Number(a.volume || 0).toFixed(3),
                currentTime: +Number(a.currentTime || 0).toFixed(3),
                duration: Number.isFinite(a.duration) ? +a.duration.toFixed(3) : null,
                readyState: a.readyState,
                networkState: a.networkState,
                error: a.error ? a.error.code : null,
                ended: !!a.ended,
            };
        }
        return {
            started: engineStarted,
            activeKey,
            cameraMode,
            speedKmh: +speedKmh.toFixed(2),
            moving,
            muted,
            volume: +volume.toFixed(3),
            engines: snap,
        };
    }

    return {
        SOUND_PATHS,
        startEngine,
        stopEngine,
        setSpeed,
        setCameraMode,
        sync,
        horn,
        setVolume,
        setMuted,
        dispose,
        getDebug,
        isStarted: () => engineStarted,
        getVolume: () => volume,
        isMuted: () => muted,
        getCameraMode: () => cameraMode,
        getActiveKey: () => activeKey,
    };
}
