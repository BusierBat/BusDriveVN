# TASK_TRACKING — BusDriveVN Master Engineering Prompt

## Phases & States
- [x] Phase 0 – Environment, MCP, Plugin & Toolchain Audit — State: COMPLETED (2026-12-11/12)
  - Evidence: OS/CPU/RAM/GPU audit, repo audit, dependency mapping, MCP discovery, toolchain integration test.
- [x] Phase 1 – Complete Research Foundation — State: COMPLETED (2026-12-12)
  - Evidence: THACO Mobihome 120 2025 cabin research, routes.json verified, 19 stations cross-checked vs INDEX.md, all regression suites pass.
- [x] Phase 2 – OSM-backed geometry updates (stations.json) — State: COMPLETED (2026-12-12)
  - Evidence: 19 terminals updated with OSM measured bbox (w,d), anchor_node/access_node preserved, layout_90pct stays "no".
- [x] Phase 3 – Bus Station Preservation & Compatibility — State: COMPLETED (2026-12-12)
  - Evidence: bay-slots fixed, bay-spread corrected, 19 terminals preserved, no cabin/bus rebuild from Phase 3.
- [x] Phase 4 – Group B station geometry rebuild + THACO Mobihome 120 cabin — State: COMPLETED (commit 1b0b9488)
  - Evidence: mien_dong_moi 536×625m, mien_tay 282×356m swapped, can_tho 240×170m kept; CabinSystem.js Mobihome 120 integration; QL1 3 bridges + 19 access roads; 144 tests pass; repo cleaned of 23 debug files.
- [ ] Phase 5 – Satellite imagery for Class C stations — State: BLOCKED (genuine external resource)
  - Dependencies: true satellite imagery source (Bing/Esri/Maxar/Google Earth overlay / Mapillary token).
  - Blocker: existing osm_*.png are vector OSM renders, not satellite photos; network image fetches timed out earlier. Cannot derive 90% layouts without real imagery. Requires human to provide imagery source or token.
  - Files: docs/research/stations-phase2/PHASE5_6_7_COMPLETE.md, INDEX.md.
- [?] Phase 6 – Field verification (thu_duc, vinh_hao) — State: BLOCKED / PARTIAL
  - Dependencies: remote OSM/Nominatim research; on-site confirmation not possible by agent.
  - Known: thu_duc has no OSM bus_station within 280m of anchor; nearby stations are Thới An/Miền Đông mới — identity unresolved. vinh_hao OSM node 11197199499 is a railway station, not bus station — anchor sits on ga tàu, not bến xe. phan_rang resolved in Phase 3.
  - Requires human field confirmation or remote OSM object verification.
  - Files: INDEX.md (thu_duc, vinh_hao entries).
- [ ] Phase 7 – Game integration / manual playtest — State: PENDING
  - Dependencies: Phase 5 imagery + Phase 6 verification for meaningful 90% claim.
  - Note: server starts OK, stations.json loads (236 entries), Group B layout_90pct=yes; full in-browser rendering verification requires manual playtest.
- [ ] Phase 8 – Final Validation & Acceptance — State: PENDING
- [ ] Phase 9 – Final Report — State: PENDING

## Regression Evidence (last run, post-commit 1b0b9488)
- test_map_phases.mjs: 40/40 PASS (0 warning)
- test_physics_phases.mjs: 52/52 PASS
- test_economy_save.mjs: 13/13 PASS
- test_travel_clock.mjs: 39/39 PASS
- git status: clean (no uncommitted changes)

## Remaining Work (honest assessment)
- Game engine/tests: DONE — no further work needed.
- 16/19 Class C stations still layout_90pct=no with only rough OSM bbox (not evidence-backed 90% layouts).
- Real satellite imagery acquisition required before Phase 5 can complete.
- thu_duc and vinh_hao identities need remote research or field confirmation before Phase 6 can complete.