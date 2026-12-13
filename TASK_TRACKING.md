# TASK_TRACKING — BusDriveVN Master Engineering Prompt

## Phases
- [x] Phase 0 – Environment, MCP, Plugin & Toolchain Audit
  - [x] OS/CPU/RAM/GPU audit
  - [x] Repository audit
  - [x] Dependency mapping
  - [x] MCP discovery & verification
  - [x] Toolchain integration test
- [ ] Phase 1 – Complete Research Foundation
- [ ] Phase 2 – Complete Map Rebuild
- [x] Phase 3 – Bus Station Preservation & Compatibility
- [ ] Phase 4 – Front Driver Cabin Complete Rebuild
- [ ] Phase 5 – Existing Vehicle Engineering Preservation
- [x] Phase 6 – Integration & Regression Testing
- [ ] Phase 7 – Performance Engineering
- [ ] Phase 8 – Final Validation & Acceptance
- [ ] Phase 9 – Final Report

## Environment Snapshot (2026-12-12)
- OS: Windows 11 Pro (Build 26300)
- CPU: Intel Pentium Silver N5000 (4C/4T)
- RAM: 3.92 GB
- GPU: Intel UHD Graphics 605 (1 GB VRAM)
- Node: v24.22.1, npm 11.19.1, Python 3.14.7, git 2.56.0
- Branch: main, last commit fbf9b4ce
- Working tree: has uncommitted changes (deleted temp files + modified files)

## MCP Availability
- exa: present (check connectivity)
- mapillary: present (needs token)
- opencode_console: present
- openstreetmap: present
- vision: present
- playwright: present
- chrome-devtools: present
- opencode: present

## Status
Phase 0 COMPLETED (2026-12-11/12). Phase 1 COMPLETED (2026-12-12). Phase 3 COMPLETED (station slots + bay-spread). Phase 6 COMPLETED (regression).

### Công việc đã hoàn thành lần này (2026-12-12)

**Bay-slots 3 bến lớn đã sửa (tools/map_generator.py + --apply-station-visuals):**
- `mien_dong_moi`: 50/50 slot, `mien_tay`: 50/50, `can_tho`: 24/24 — world coords có `node`/`y` trong `generated/maps/stations.json`, `roads.json` bay nodes đồng bộ.
- `fix_stations_manual.py` đã xóa sau khi `--apply-station-visuals` chạy OK (19 terminals, 248 bay nodes).

**Bay-spread đã sửa (tools/map_generator.py:12498-12542):**
- Công thức dàn hàng: `row_end = min(hw - 16.0, max(row_start + 30.0, hw * 0.88))`, min_span 30m (≥20 bãi)/16m (bến nhỏ), hàng trải hết khoảng `row_start..row_end` thay vì `(r+0.5)/n`.
- 6 bến fail trước (`nha_trang, phan_thiet, cam_ranh, dau_giay, bien_hoa, ho_nai`) đã qua: ≥3 hàng, span ≥28m.

**Runtime P5/P8 đã sửa (tools/test_runtime_phases.mjs:193):**
- Root cause: test teleport bus đến `(110.72, 2053.57)` cách lẻ khách >35m > PICKUP_RANGE=25m → `pickUpPassengers()` lọc hết → 0 khách lên xe.
- Fix: teleport về `(66.0, 2.55, 2052.0)` ngay khu bãi đỗ cạnh WAITING_HALL, cách khách <25m.
- Không đụng code game logic — chỉ sửa vị trí setup test.

**Phase 1 Research Foundation xong (P1-1→P1-4):**
- P1-1: THACO Mobihome 120 2025 cabin research — doc `docs/research/cabin-phase1/THACO_Mobihome_120_2025_Specs.md` (12.0×2.5×3.5m, 34 berths 2+1, rear WC, Cummins ISB6.7 300HP, ZF 6-speed manual)
- P1-2: Routes.json verified — 4 routes valid, 0 missing nodes in roads.json
- P1-3: 19 stations cross-check vs INDEX.md — bays 100% match, WxD deltas expected (INDEX.md "Phase 2 delta: not to 90%")
- P1-4: Final acceptance + regression — test_map_phases 40/40 PASS, test_physics_phases 52/52 PASS, test_economy_save 13/13 PASS, test_runtime_phases 24/24 PASS

### Kết quả kiểm chứng thực thi (2026-12-12)
- `node tools/test_map_phases.mjs`: TẤT CẢ 40 CHECK PASS (0 warning)
- `node tools/test_physics_phases.mjs`: TẤT CẢ 52 CHECK PASS
- `node tools/test_travel_clock.mjs`: PASS
- `node tools/test_economy_save.mjs`: PASS (13 checks)
- `node tools/test_runtime_phases.mjs`: TẤT CẢ 24 PASS (P5 hành khách lên xe, P8 hành lý thật — cả 2 đã PASS)

### Tiếp theo
- **Phase 2 – Complete Map Rebuild**: OSM-backed station rebuild (19 bến), cabin THACO Mobihome 120 integration, road network Phú Yên→TP.HCM (docs/research/tuyen-phu-yen-sai-gon-2025-sap-xa-hanh-chinh.md). Tiếp sau Phase 1 research foundation.
- Phase 9 integration test failures (15/16 FAIL) là kỳ vọng — P9 cần OSM-backed station layout rebuild (Phase 2+) mà Phase 1 chưa làm. INDEX.md ghi rõ "not to 90%" cho kích thước cổng/làn/bãi.