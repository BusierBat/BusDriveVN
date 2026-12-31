// js/inputManager.js
// PHASE 1-2: Input Manager — Xử lý tổ hợp phím, ưu tiên, ngăn chặn xung đột.
// Không tạo object global vô kênh, chỉ export hàm/method để main.js dùng.

/**
 * Kiểm tra xem một tổ hợp phím có đang được nhấn không.
 * @param {Array<string>} codes - Mảng các mã phím cần kiểm tra (ví dụ ['KeyC', 'KeyK'])
 * @returns {boolean} - true nếu tất cả phím đều đang được giữ
 */
export function isKeyComboHeld(codes) {
    return codes.every(code => {
        // Kiểm tra window.isKeyHeld (nếu có)
        if (typeof window.isKeyHeld === 'function') {
            return window.isKeyHeld(code);
        }
        // Fallback: kiểm tra window.KEYS
        return !!(window.KEYS && window.KEYS[code]);
    });
}

/**
 * Kiểm tra xem phím có đơn lẻ được nhấn (single press) không.
 * Trả về true chỉ cho 1 frame đầu tiên được nhấn.
 * @param {string} code - Mã phím (ví dụ 'KeyK')
 * @param {Set<string>} keysPressed - Tập phím đang được nhấn
 * @param {Map<string, number>} pressTime - Thời điểm phím được nhấn lần đầu
 * @returns {boolean}
 */
export function isKeySinglePress(code, keysPressed, pressTime) {
    if (!keysPressed.has(code)) return false;
    if (!pressTime.has(code)) {
        pressTime.set(code, performance.now());
        return true;
    }
    // Đã nhấn rồi, trả false cho đến khi release
    return false;
}

/**
 * Xử lý keyup - xóa phím khỏi tập đang nhấn và clear time.
 * @param {string} code - Mã phím
 * @param {Set<string>} keysPressed - Tập phím đang nhấn
 * @param {Map<string, number>} pressTime - Thời điểm nhấn
 * @param {number} minHoldMs - Thời gian tối thiểu để coi là hold (để phân biệt single vs hold)
 */
export function handleKeyUp(code, keysPressed, pressTime, minHoldMs = 200) {
    keysPressed.delete(code);
    pressTime.delete(code);
}

/**
 * Cập nhật trạng thái phím hold - dùng cho C + K, C + N, v.v.
 * @param {string} code - Mã phím
 * @param {Set<string>} keysPressed - Tập phím đang nhấn
 * @param {Map<string, number>} pressTime - Thời điểm nhấn
 * @returns {{ held: boolean, single: boolean }} - Kết quả kiểm tra
 */
export function updateKeyHeldState(code, keysPressed, pressTime) {
    const held = window.isKeyHeld ? window.isKeyHeld(code) : !!(window.KEYS && window.KEYS[code]);
    let single = false;

    if (held) {
        if (!pressTime.has(code)) {
            pressTime.set(code, performance.now());
            single = true;
        }
    } else {
        // Phím vừa thả
        if (pressTime.has(code)) {
            const duration = performance.now() - pressTime.get(code);
            // Nếu giữ dưới minHoldMs coi là single press, trên lại là hold
            if (duration < (minHoldMs || 200)) {
                single = true;
            }
            pressTime.delete(code);
        }
    }

    return { held, single };
}

/**
 * Kiểm tra xem tổ hợp phím có bị chặn bởi menu đang mở không.
 * @param {string} combo - Tên tổ hợp ('CK', 'CN', 'CB')
 * @param {Set<string>} activeKeys - Tập phím đang active
 * @returns {boolean}
 */
export function isComboBlocked(combo, activeKeys) {
    // Nếu phím C không đang nhấn, tổ hợp không hoạt động
    if (!activeKeys.has('KeyC')) return false;

    const required = comboMap[combo];
    if (!required) return false;

    // Tất cả phím trong tổ hợp đều phải được nhấn
    return required.every(code => activeKeys.has(code));
}

/** Ánh xạ tên tổ hợp -> các mã phím cần thiết */
const comboMap = {
    CK: ['KeyC', 'KeyK'],   // C + K → menu passenger
    CN: ['KeyC', 'KeyN'],   // C + N → menu outside
    CB: ['KeyC', 'KeyB'],   // C + B → menu cabin
};

/**
 * Xử lý sự kiện keydown chung - trả về loại phím xử lý.
 * @param {Event} e - Keyboard event
 * @param {Set<string>} keysPressed - Tập phím đang nhấn (module scope)
 * @param {Map<string, number>} pressTime - Thời điểm nhấn (module scope)
 * @returns {{ type: 'combo'|'single'|'none', combo?: string }} - Kết quả
 */
export function processKeydown(e, keysPressed, pressTime) {
    const code = e.code || '';

    // Thêm phím vào tập đang nhấn
    if (code && code.startsWith('Key')) {
        keysPressed.add(code);
    }

    // Kiểm tra các tổ hợp C + key (có độ ưu tiên cao nhất)
    // Chỉ kiểm tra nếu C đang được nhấn
    if (keysPressed.has('KeyC')) {
        for (const [comboName, requiredCodes] of Object.entries(comboMap)) {
            if (requiredCodes.every(c => keysPressed.has(c))) {
                // Xóa pressTime cho các phím trong tổ hợp để tránh double-trigger
                requiredCodes.forEach(c => pressTime.delete(c));
                return { type: 'combo', combo: comboName };
            }
        }
    }

    // Kiểm tra phím đơn lẻ K (chỉ nếu C KHÔNG được nhấn hoặc tổ hợp không khớp)
    if (code === 'KeyK' && keysPressed.has('KeyK') && !keysPressed.has('KeyC')) {
        // Kiểm tra xem phím K đã được nhấn bao lâu chưa
        const result = updateKeyHeldState('KeyK', keysPressed, pressTime);
        if (result.single) {
            return { type: 'single', combo: 'K' };
        }
    }

    // Phím đơn lẻ C (chuyển camera khi không có tổ hợp C+X nào khớp)
    if (code === 'KeyC' && !isKeyComboHeld(['KeyC', 'KeyK'], keysPressed) && !isKeyComboHeld(['KeyC', 'KeyN'], keysPressed) && !isKeyComboHeld(['KeyC', 'KeyB'], keysPressed)) {
        // C đơn lẻ: chuyển camera tiếp theo (default behavior)
        return { type: 'single', combo: 'C' };
    }

    return { type: 'none' };
}

/**
 * Khởi tạo Input Manager - đăng ký event listeners.
 * @param {Object} options - Cấu hình
 * @param {Function} options.onCombo - Callback khi tổ hợp phím được nhấn
 * @param {Function} options.onSingle - Callback khi phím đơn lẻ được nhấn
 * @param {Function} options.onKeyDown - Callback keydown thuần
 */
export function initInputManager({ onCombo, onSingle, onKeyDown }) {
    const keysPressed = new Set();
    const pressTime = new Map();

    const onKeydown = (e) => {
        const result = processKeydown(e, keysPressed, pressTime);

        // Gọi callback tổ hợp phím
        if (result.type === 'combo' && onCombo) {
            onCombo(result.combo);
            // Ngăn chặn hành vi mặc định của browser cho tổ hợp này
            e.preventDefault();
            return;
        }

        // Gọi callback phím đơn lẻ
        if (result.type === 'single' && onSingle) {
            onSingle(result.combo);
            e.preventDefault();
            return;
        }

        // Gọi callback keydown thuần
        if (onKeyDown) onKeyDown(e);
    };

    const onkeyup = (e) => {
        const code = e.code || '';
        if (code && code.startsWith('Key')) {
            handleKeyUp(code, keysPressed, pressTime);
        }
        // Cập nhật trạng thái Shift Held
        if (typeof window.shiftHeldPhysical === 'function') {
            window.shiftHeldPhysical(e);
        }
    };

    document.addEventListener('keydown', onKeydown);
    document.addEventListener('keyup', onkeyup);

    return {
        keysPressed,
        dispose: () => {
            document.removeEventListener('keydown', onKeydown);
            document.removeEventListener('keyup', onkeyup);
        }
    };
}