# BusDriveVN Station Phase 2 Research Index

Total stations: 19
Pass: 2026-12-05 (web + OSM bbox + polygon measurement + OSM layout features + gate point-in-polygon + Mapillary imagery/OCR/CV + official terminal diagrams). Vision pass 2026-12-06: MCP vision installed (local moondream via Ollama stopped at owner request; then Groq cloud qwen3.8-27b) — 70/70 downloaded Mapillary photos described; expanded-radius sweep for the 7 initially-empty stations (see Notes).

| id | name | class | conf | OSM bbox/area | web m2 | project WxD | OSM/project | Mapillary | gates(OSM) | gates inside polygon | 90% layout | layout evidence |
|---|---|---:|---:|---|---|---:|---:|---:|---:|---:|---|---|
| nam_tuy_hoa | Bến xe Nam Tuy Hòa | C | 0.60 | 125.12x118.49m / 7986.5m2 | 8250 | 190.0x140.0 | 0.3x | - | 0 | 0 | no | partial_photos_plus_osm_bbox+osm_service_roads+osm_station_feature+osm_polygon_measured |
| nha_trang | Bến xe Nha Trang | C | 0.75 | 128.0x92.88m / 8467.1m2 | 8467 (Bắc station OSM) | 240.0x170.0 | 0.21x | 6 ảnh | 0 | 0 | no | partial_osm_bbox_plus_gate_cues+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured (identity: Bắc station; Nam station moved 4/2024) |
| phan_rang | Bến xe Phan Rang | C | 0.75 | - | 20900 (new station) | 220.0x150.0 | - | - | 0 | 0 | no | osm_station_feature (identity resolved: old 620m2 closed 2013, new 20,900m2 opened 2013) |
| phan_thiet | Bến xe Phan Thiết | C | 0.58 | 121.84x150.19m / 9966.3m2 | - | 220.0x150.0 | 0.3x | 6 ảnh | 0 | 0 | no | mapillary_bus_detected+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured |
| mien_dong_moi | Bến xe Miền Đông Mới | B | 0.85 | 535.61x625.42m / 156804.7m2 | 160000, 166742 | 536.0x625.0 | 2.31x | 6 ảnh | 0 | 0 | yes | partial_official_text_plus_osm_footprint+osm_parking+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured (Phase 4: sizes updated, yard dims updated, official zones documented, baySlots+structures updated) |
| mien_tay | Bến xe Miền Tây | B | 0.80 | 282.27x355.75m / 43788.5m2 | 39000, 47392.4, 47000 | 282.0x356.0 | 0.64x | 6 ảnh | 3 | 2 | yes | partial_official_map_image+mapillary_bus_detected+osm_gates+osm_service_roads+osm_station_feature+mapillary_photos+osm_gates_inside_polygon+osm_polygon_measured (Phase 4: sizes swapped to match OSM, yard dims updated, baySlots+structures updated) |
| can_tho | Bến xe Trung tâm Cần Thơ | B | 0.75 | - | 39292 | 240.0x170.0 | 1.86x | - | 0 | 0 | yes | partial_official_text_plus_gate_points_no_plan+osm_service_roads+osm_station_feature+osm_polygon_measured (Phase 4: size kept, yard dims updated, baySlots+structures updated) |
| song_cau | Bến xe Sông Cầu | C | 0.50 | 276.16x150.43m / 24436.3m2 | - | 140.0x100.0 | 1.75x | - | 2 | 0 | no | osm_gates+osm_service_roads+osm_station_feature+osm_polygon_measured |
| dong_hoa | Bến xe Đông Hòa | C | 0.35 | - | - | 160.0x120.0 | - | 6 ảnh | 0 | 0 | no | osm_station_feature+mapillary_photos |
| ninh_hoa | Bến xe Ninh Hòa | C | 0.35 | - | - | 180.0x130.0 | - | 4 ảnh | 0 | 0 | no | mapillary_bus_detected+osm_service_roads+mapillary_photos |
| cam_ranh | Bến xe Cam Ranh | C | 0.50 | 104.78x99.6m / 5648.4m2 | - | 200.0x140.0 | 0.2x | 6 ảnh | 0 | 0 | no | osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured |
| vinh_hao | Bến xe Vĩnh Hảo | C | 0.25 | - | - | 170.0x120.0 | - | - | 0 | 0 | no | none |
| phan_ri | Bến xe Phan Rí | C | 0.45 | - | - | 140.0x100.0 | - | - | 0 | 0 | no | osm_service_roads+osm_station_feature |
| ham_thuan | Bến xe khách Xuân Lộc | C | 0.55 | 152.07x73.03m / 5586.1m2 | - | 150.0x110.0 | 0.34x | 6 ảnh | 0 | 0 | no | osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured |
| dau_giay | Bến xe Dầu Giây | C | 0.55 | 91.32x172.06m / 15207.4m2 | - | 180.0x130.0 | 0.65x | - | 2 | 2 | no | osm_gates+osm_service_roads+osm_station_feature+osm_gates_inside_polygon+osm_polygon_measured |
| long_thanh | Bến xe Long Thành | C | 0.25 | - | - | 160.0x120.0 | - | 6 ảnh | 0 | 0 | no | osm_service_roads+mapillary_photos |
| bien_hoa | Bến xe Biên Hòa | C | 0.55 | 130.57x155.36m / 11939.1m2 | - | 220.0x160.0 | 0.34x | 6 ảnh | 1 | 0 | no | mapillary_bus_detected+osm_gates+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured |
| ho_nai | Bến xe Hố Nai | C | 0.55 | 88.64x105.46m / 5125.5m2 | - | 150.0x120.0 | 0.28x | 6 ảnh | 0 | 0 | no | mapillary_bus_detected+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured |
| thu_duc | Bến xe Thủ Đức | C | 0.30 | - | - | 180.0x130.0 | - | 6 ảnh | 3 | 0 | no | mapillary_bus_detected+osm_gates+osm_service_roads+mapillary_photos |

## Notes
- `gates inside polygon` = số gate node OSM nằm trong polygon bến (point-in-polygon, xem `gate_polygon_check.json`); 0 không có nghĩa bến không có cổng.
- `OSM/project` = tỉ lệ diện tích polygon OSM lớn nhất / diện tích hình chữ nhật project; >1 project nhỏ hơn bến, <1 project lớn hơn bến.
- Tất cả số đo polygon là equirectangular approximation, KHÔNG phải survey-grade.
- Vision pass 2026-12-06: ảnh Mapillary đã được đọc bằng model vision (moondream local 5 ảnh đầu, sau đó Groq `qwen/qwen3.8-27b` 65 ảnh) — mô tả gốc trong `sources/mapillary/vision_*.json` và từng dossier. Ảnh street-level chỉ cho bằng chứng định tính (cổng/mặt tiền/biển hiệu); không suy ra kích thước/làn từ ảnh.
- Expanded Mapillary sweep (bbox ~500m quanh anchor, 2026-12-06): tìm thấy ảnh cho `nam_tuy_hoa` (gần nhất ~287m), `phan_rang` (~227m), `song_cau` (~194m), `vinh_hao` (~21m), `dau_giay` (~132m); `can_tho` và `phan_ri` trả 0 ảnh trong bbox. Wikimedia Commons tra cứu cùng ngày: không có ảnh bến cho cả 7 bến này (chỉ có ảnh phố/thị trấn/ga tàu liên quan).
- `layout_90pct = no` cho tất cả 19 bến: chưa có đủ số đo cổng/làn/luồng xe để rebuild 90%.
- Bằng chứng cổng mạnh nhất từ ảnh vision: `phan_thiet` (cổng sắt trắng mở + barrier tự động), `bien_hoa` (cổng sắt trắng + biển "BẾN XE BIÊN HÒA" ở 2 ảnh), `mien_tay` (biển "CỔNG SỐ 2 - GATE 2" + cổng vòm "THƯƠNG LỘ BÌNH AN"), `mien_dong_moi` (sân trước nhà ga kính/mái cong, không thấy barrier trong khung). Chi tiết xem từng dossier mục Vision.
- Mapillary JPG files deleted 2026-12-06 per owner request (disk space); vision transcriptions preserved in `sources/mapillary/vision_*.json` and station dossiers; re-fetch via `mapillary_manifest.json`.
