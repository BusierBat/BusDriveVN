// js/cameraMenu.js
// PHASE 8: Camera Menu & Input Manager — Cung cấp giao diện chọn nhanh ghế/camera
// và phím tắt tiện lợi (1-9 hoặc menu trực quan) cho xe 20P/34P.
// Hỗ trợ nhóm lọc: [BÊN NGOÀI] [CABIN] [HÀNH KHÁCH].

export function createCameraMenu(cameraSystem, uiContainer) {
    if (!cameraSystem) return null;

    const menuEl = document.createElement('div');
    menuEl.id = 'camera-menu-overlay';
    // Thêm dataset để theo dõi nhóm hiện tại
    menuEl.dataset.group = 'cabin'; // mặc định là cabin

    menuEl.style.cssText = `
        position: fixed; bottom: 80px; right: 20px; background: rgba(15,20,30,0.92);
        border: 1px solid rgba(0,212,255,0.35); border-radius: 10px; padding: 12px 14px;
        color: #e8f0f8; font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 13px;
        z-index: 9999; max-height: 420px; overflow: hidden; box-shadow: 0 8px 32px rgba(0,0,0,0.5);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        transition: opacity 0.2s ease, transform 0.2s ease;
        opacity: 0; transform: translateY(10px);
    `;

    // Header với tab navigation
    menuEl.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.1);">
            <div style="display: flex; align-items: center; gap: 6px; background: rgba(0,200,255,0.18); border-radius: 20px; padding: 2px 6px;">
                <button id="tab-cabin" data-group="cabin" style="
                    padding: 4px 8px; border: none; background: transparent; color: #88aacc; border-radius: 10px; font-size: 12px; cursor: pointer;
                    transition: color 0.2s, background 0.2s;
                ">Cabin</button>
                <button id="tab-outside" data-group="outside" style="
                    padding: 4px 8px; border: none; background: transparent; color: #6699bb; border-radius: 10px; font-size: 12px; cursor: pointer;
                    transition: color 0.2s, background 0.2s;
                ">Bên ngoài</button>
                <button id="tab-passenger" data-group="passenger" style="
                    padding: 4px 8px; border: none; background: transparent; color: #5588aa; border-radius: 10px; font-size: 12px; cursor: pointer;
                    transition: color 0.2s, background 0.2s;
                >Hành khách</button>
            </div>
            <span id="menu-title" style="color: #c0d8f0;">Camera Cabin</span>
            <span id="cam-menu-close" style="cursor:pointer; color:#00d4ff; font-size:18px; line-height:1;">✕</span>
        </div>
        <div id="cam-menu-list" style="max-height: 340px; overflow-y: auto; margin-top: 6px; margin-bottom: 6px; scrollbar-width: thin; scrollbar-color: rgba(0,150,200,0.3) transparent;">
            <!-- Sẽ được render bởi refreshList -->
        </div>
        <div id="menu-footer" style="padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 11px; color: #88aacc;">
            <kbd style="background: rgba(0,0,0,0.4); border-radius 4px; padding: 2px 6px; margin-right: 4px;">1-9</kbd> chọn camera · <kbd style="background: rgba(0,0,0,0.4); border-radius: 4px; padding: 2px 6px;">Esc</kbd> đóng
        </div>
    `;

    const listEl = menuEl.querySelector('#cam-menu-list');
    const tabCabin = menuEl.querySelector('#tab-cabin');
    const tabOutside = menuEl.querySelector('#tab-outside');
    const tabPassenger = menuEl.querySelector('#tab-passenger');
    const closeBtn = menuEl.querySelector('#cam-menu-close');
    const menuTitle = menuEl.querySelector('#menu-title');

    // Lưu reference cameraSystem
    let currentGroup = 'cabin';

    // Hàm ẩn/show menu
    function setVisible(visible) {
        if (visible) {
            menuEl.style.display = 'block';
            requestAnimationFrame(() => {
                menuEl.style.opacity = '1';
                menuEl.style.transform = 'translateY(0)';
            });
            // Đăng ký listener phím khi menu mở
            addMenuKeyListeners();
        } else {
            menuEl.style.opacity = '0';
            menuEl.style.transform = 'translateY(10px)';
            // Sử dụng setTimeout để chờ animation xong rồi ẩn
            setTimeout(() => {
                menuEl.style.display = 'none';
                removeMenuKeyListeners();
            }, 200);
        }
    }

    // Thêm listener phím khi menu mở
    function addMenuKeyListeners() {
        const onKeydown = (e) => {
            // ESC đóng menu
            if (e.key === 'Escape' || e.key === 'Esc') {
                setVisible(false);
                return;
            }
            // Số 1-9 chọn camera theo thứ tự
            if (e.key >= '1' && e.key <= '9') {
                const index = parseInt(e.key, 10) - 1;
                const buttons = listEl.querySelectorAll('button');
                if (buttons[index]) {
                    buttons[index].click();
                }
                setVisible(false);
                return;
            }
        };
        document.addEventListener('keydown', onKeydown);
        // Lưu listener để xóa sau này
        menuEl._keydownListener = onKeydown;
    }

    // Xóa listener phím khi menu đóng
    function removeMenuKeyListeners() {
        if (menuEl._keydownListener) {
            document.removeEventListener('keydown', menuEl._keydownListener);
            delete menuEl._keydownListener;
        }
    }

    // Hàm chuyển đổi group
    function openGroup(groupName) {
        currentGroup = groupName;
        menuEl.dataset.group = groupName;

        // Cập nhật tiêu đề
        const titles = { cabin: 'Camera Cabin', outside: 'Camera Ngoài Xe', passenger: 'Ghế Hành Khách' };
        menuTitle.textContent = titles[groupName] || 'Camera';

        // Cập nhật nút tab đang active
        [tabCabin, tabOutside, tabPassenger].forEach(btn => {
            btn.style.color = btn.dataset.group === groupName ? '#00d4ff' : '#88aacc';
        });

        // Làm mới danh sách
        refreshList();
        setVisible(true);
    }

    // Render danh sách camera tùy group
    function refreshList() {
        listEl.innerHTML = '';
        const modes = cameraSystem.modes || [];

        // Xác định filter cho group hiện tại
        let filteredModes;
        if (currentGroup === 'cabin') {
            // Chỉ show cabin-related modes
            filteredModes = modes.filter(m => m === 'driver' || m === 'copilot' || m === 'cabin');
        } else if (currentGroup === 'outside') {
            // Chỉ show outside-related modes
            filteredModes = modes.filter(m => m === 'outside');
            // Nếu có cinematic camera, thêm vào
            if (window.__busvn && window.__busvn.cinematicCamera) {
                const cinematicModes = ['cinematic'];
                filteredModes = filteredModes.concat(cinematicModes);
            }
        } else if (currentGroup === 'passenger') {
            // Chỉ show seat modes
            filteredModes = modes.filter(m => m.startsWith('seat_'));
        } else {
            filteredModes = modes;
        }

        if (filteredModes.length === 0) {
            listEl.innerHTML = '<div style="color: rgba(255,255,255,0.4); padding: 20px; text-align: center;">Không có camera trong nhóm này</div>';
            return;
        }

        filteredModes.forEach((mode, idx) => {
            const btn = document.createElement('button');
            btn.style.cssText = `
                width: 100%; background: rgba(255,255,255,0.06); border: none; color: #c0d8f8;
                padding: 10px 8px; text-align: left; border-radius: 8px; cursor: pointer;
                margin-bottom: 6px; transition: all 0.15s; font-size: 13px;
                display: flex; justify-content: space-between; align-items: center;
            `;

            let label = mode;
            let shortLabel = mode;
            if (mode === 'driver') {
                label = '🚗 Tài xế';
                shortLabel = 'Tài xế';
            } else if (mode === 'copilot') {
                label = '👤 Ghế phụ';
                shortLabel = 'Phụ xe';
            } else if (mode === 'cabin') {
                label = '🚌 Toàn cảnh cabin';
                shortLabel = 'Cabin';
            } else if (mode === 'outside') {
                label = '🌐 Ngoài xe (Orbit)';
                shortLabel = 'Ngoài xe';
            } else if (mode === 'cinematic') {
                label = '📷 Cinematic Bên Đường';
                shortLabel = 'Cinematic';
            } else if (mode.startsWith('seat_')) {
                const sIdx = parseInt(mode.split('_')[1]);
                const seat = cameraSystem.seats?.[sIdx];
                if (seat) {
                    label = `🛏️ Ghế ${seat.id} (T${seat.tier}, H${seat.row})`;
                    shortLabel = `Ghế ${seat.id}`;
                } else {
                    label = `Ghế ${mode}`;
                    shortLabel = `Ghế ${mode}`;
                }
            }

            btn.textContent = `${idx + 1}. ${label}`;
            btn.dataset.index = idx;
            btn.dataset.mode = mode;

            // Highlight nếu là mode đang active
            const currentMode = cameraSystem.getCurrentModeName();
            if (mode === currentMode || (mode.startsWith('seat_') && currentMode.startsWith('seat_'))) {
                btn.style.background = 'rgba(0, 212, 255, 0.18)';
                btn.style.color = '#00d4ff';
            }

            btn.onmouseover = () => {
                btn.style.background = 'rgba(0, 200, 255, 0.12)';
                btn.style.color = '#00d4ff';
            };
            btn.onmouseout = () => {
                // Khôi phục màu gốc
                if (mode !== currentMode && !btn.dataset.active) {
                    btn.style.background = 'rgba(255,255,255,0.06)';
                    btn.style.color = '#c0d8f8';
                }
            };

            btn.onclick = () => {
                cameraSystem.setMode(mode);
                setVisible(false);
            };

            // Number selection highlight
            const numTag = document.createElement('span');
            numTag.style.cssText = `background: rgba(0,0,0,0.3); border-radius: 3px; padding: 0 4px; margin-left: 6px; font-size: 10px; min-width: 18px; text-align: center;`;
            numTag.textContent = `${idx + 1}`;
            btn.appendChild(numTag);

            listEl.appendChild(btn);
        });

        // Cập nhật footer số lượng
        const footer = menuEl.querySelector('#menu-footer');
        if (footer) {
            footer.textContent = `${filteredModes.length} camera · <kbd>1-9</kbd> chọn · <kbd>Esc</kbd> đóng`;
        }
    }

    // Sự kiện close
    closeBtn.onclick = () => setVisible(false);

    // Tab click events
    tabCabin.onclick = () => openGroup('cabin');
    tabOutside.onclick = () => openGroup('outside');
    tabPassenger.onclick = () => openGroup('passenger');

    // Khởi tạo ban đầu
    refreshList();

    return {
        toggle(groupName) {
            if (groupName) {
                openGroup(groupName);
            } else {
                // Toggle hiện tại
                if (menuEl.style.display === 'none' || menuEl.style.opacity === '0') {
                    openGroup(currentGroup);
                } else {
                    setVisible(false);
                }
            }
        },
        close() { setVisible(false); }
    };
}