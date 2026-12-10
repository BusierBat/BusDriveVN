# BusDriveVN Station Phase 2 — Summary (2026-12-06)

Research-only pass (no game source changes). Scope: all 19 stations in `station_defs.json`.
Goal: evidence for name/address, footprint size/ratio, gates/layout cues — **not** a 90% rebuild plan.
`layout_90pct = no` for all 19 stations.

## Evidence sources used

- Official/web pages (station operators, vexere/ivexe/tuyhoago etc.) — per-station dossiers.
- OpenStreetMap: feature lookup, way-polygon measurement (equirectangular approx, not survey-grade),
  layout queries within 280 m (gates/parking/service roads/buildings), gate point-in-polygon check.
- Mapillary street-level imagery: 70 photos downloaded for 12/19 stations (grid sweep),
  Windows OCR (en-US) + Mapillary CV detection classes.
- Vision pass: MCP vision installed; local moondream (Ollama, stopped at owner request — CPU)
  described 5 photos; Groq cloud `qwen/qwen3.8-27b` described the remaining 65.
  **70/70 downloaded photos have descriptions** (`sources/mapillary/vision_*.json` + dossiers).
  JPGs deleted 2026-12-06 per owner disk request; re-fetch via `mapillary_manifest.json` (image_id).
- Expanded Mapillary sweep (~500 m bbox) for the 7 initially-empty stations:
  found images for `nam_tuy_hoa`, `phan_rang`, `song_cau`, `vinh_hao`, `dau_giay`;
  `can_tho` and `phan_ri` returned 0 in bbox. Wikimedia Commons: no station photos for any of the 7.
- Official diagrams: Miền Tây station map (bxmt.com.vn), Miền Đông Mới floor plans
  T1/B1 (benxemiendongmoi.com.vn) — readable zones/gates, no scale bar.

## Classification (from evidence_matrix.json)

| class | stations |
|---|---|
| B | `mien_dong_moi` (0.80), `mien_tay` (0.78), `can_tho` (0.72) |
| C | other 16 (0.25–0.62) |

## Footprint: OSM polygon vs project rectangle

Measured takeaway: most project rectangles are 1.5–5x larger than the OSM polygon;
two are smaller (`mien_dong_moi` 2.31x, `song_cau` 1.75x; `can_tho` 1.86x is suspect —
OSM way likely includes neighbouring land vs official 39,292 m²).

| id | OSM area m² | project m² | OSM/project |
|---|---:|---:|---:|
| nam_tuy_hoa | 7,986.5 | 26,600 | 0.30x |
| nha_trang | 8,467.1 | 40,800 | 0.21x |
| phan_thiet | 9,966.3 | 33,000 | 0.30x |
| mien_dong_moi | 156,804.7 | 68,000 | 2.31x |
| mien_tay | 43,788.5 | 68,000 | 0.64x |
| can_tho | 75,698.4* | 40,800 | 1.86x* |
| song_cau | 24,436.3 | 14,000 | 1.75x |
| cam_ranh | 5,648.4 | 28,000 | 0.20x |
| ham_thuan | 5,586.1 | 16,500 | 0.34x |
| dau_giay | 15,207.4 | 23,400 | 0.65x |
| bien_hoa | 11,939.1 | 35,200 | 0.34x |
| ho_nai | 5,125.5 | 18,000 | 0.28x |
| phan_rang, dong_hoa, ninh_hoa, vinh_hao, phan_ri, long_thanh, thu_duc | no polygon measured | — | — |

## Strongest gate/layout evidence

- OSM gates inside station polygon (point-in-polygon): `mien_tay` 2 gates,
  `dau_giay` 2 gates. Gates found near `song_cau`/`bien_hoa`/`thu_duc` are **outside**
  their polygons — not confirmed as station gates.
- Vision (photo) gate evidence:
  - `phan_thiet`: white iron gate open + automatic red/white barrier; second gate to parking.
  - `bien_hoa`: white iron gate + fence, inside waiting area/coaches; signs "BẾN XE BIÊN HÒA".
  - `mien_tay`: sign "CỔNG SỐ 2 - GATE 2"; arched gate "THƯƠNG LỘ BÌNH AN - HAVE A GOOD TRIP".
  - `mien_dong_moi`: glass terminal + curved canopy, wide asphalt forecourt, no barrier in frame.
- Official diagrams: `mien_dong_moi` T1 (waiting/ticket zones, counters 01–120)
  and B1 (gates N–T, separate parking in/out); `mien_tay` official map image (no scale certification).

## Known identity/location problems (need field/web confirmation)

- `vinh_hao`: project anchor sits on the **railway** station node (OSM 11197199499);
  no `amenity=bus_station` within 280 m; expanded photos show a rail corridor at the anchor.
  A roadside QL1 stop may exist nearby, but it is not verified.
- `ninh_hoa`, `long_thanh`, `thu_duc`: no `amenity=bus_station` feature within 280 m
  in the layout query despite name matches elsewhere; verify actual station position.
- `phan_ri`: OSM road (Cao Thắng) conflicts with web address (Số 2 Lý Thường Kiệt).
- `can_tho`: no Mapillary coverage even within ~500 m bbox.
- `phan_rang`: web claim 620 m² (ivexe.vn) + "two-storey, lane-split parking, separate
  arrival/departure" — unverified, no OSM polygon.

## Honest limitations

- Vision descriptions are from a small local model (5) and Groq qwen3.8-27b (65):
  sign transcription can contain errors (e.g. "TƯỜNG LỘ" for "THƯƠNG LỘ",
  "BẾN XE BÁT TRẠCH" misread at Biên Hòa). Cross-check OCR/OSM before reuse.
- Most street-level frames show the approach road, not the station interior.
  No metric gate/bay/flow measurements exist for any station, hence `layout_90pct = no`.
- Polygon areas are equirectangular approximations from OSM geometry, not survey data.

## Code đã áp dụng từ bằng chứng Phase 2 (2026-12-06)

- `tools/map_generator.py` — `STATION_DEFS`: cập nhật `w/d` theo OSM polygon cho 9 bến
  (`nam_tuy_hoa` 125x119, `nha_trang` 128x94, `phan_thiet` 122x151, `mien_tay` 356x282,
  `cam_ranh` 105x100, `ham_thuan` 152x73, `dau_giay` 91x173, `bien_hoa` 131x157, `ho_nai` 89x106).
  Chưa áp cho `song_cau`/`mien_dong_moi`/`can_tho` vì polygon chưa chắc là đất bến.
  `--station-audit` PASS, `--verify-parity` OK sau thay đổi.
- Sửa bug có sẵn của generator: `_build_stations` không tiêm `x/z` tâm bến vào `sd`
  nên `_station_plan` văng `KeyError: 'x'` khi regenerate toàn bộ (đường patch
  `--apply-station-visuals` không dính vì stations.json có sẵn x/z). Đã sửa ở `_build_stations`.
- Regenerate toàn bộ để đưa footprint mới vào generated data: đang chạy (máy yếu, >1h);
  `generated/` được git bảo hiểm nên khôi phục được nếu fail.

## Files

- `INDEX.md` — landscape table (class, size, gates, Mapillary counts).
- `<station>.md` — 19 dossiers (verified/unverified, OSM features, vision sections).
- `evidence_matrix.json` — structured evidence incl. `vision_local`, `vision_cloud_groq`,
  `vision_cloud_groq_round2`, `mapillary_expand`.
- `sources/mapillary/vision_descriptions.json`, `vision_cloud_groq.json`,
  `vision_cloud_groq_round2.json`, `expand_manifest.json`, `expand_vision.json`,
  `mapillary_manifest.json`, `ocr.json`, `image_detections.json`.
- `gate_polygon_check.json`, `footprint_comparison.json`, `osm_way_measurements.json`,
  `osm_layout_queries.json`, `MAPILLARY_REPORT.md`.
