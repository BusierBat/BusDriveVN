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


===== bien_hoa =====

# Bến xe Biên Hòa (bien_hoa)

- Classification: **C** (confidence 0.55)
- Project coords: 10.954215, 106.809114
- Project size: 220.0 x 160.0m, bays=22 (ratio 1.375)
- OSM measured bbox: 130.57 x 155.36 m (ratio 1.19), area ~11939.1 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W970251629 (Bến xe Biên Hòa): 130.57 x 155.36 m, ~11939.1 m2
  - So với hình chữ nhật project 220.0x160.0 = 35200 m2: polygon lớn nhất = 11939.1 m2 (tỉ lệ 0.34)
- Official/name candidates: Bến xe Biên Hòa
- Address evidence: vexe24h: Số 4 Nguyễn Ái Quốc, P. Quang Vinh, TP. Biên Hòa, Đồng Nai.
- Size/ratio note: OSM way 970251629 bbox 130.57x155.36m area 11939.1m2 (polygon).
- Layout evidence: mapillary_bus_detected+osm_gates+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W970251629 Bến xe Biên Hòa (cách anchor 2.9 m)
- Bus-station features: [{'osm': 'W970251629', 'name': 'Bến xe Biên Hòa', 'lat': 10.9542189, 'lon': 106.8090877, 'dist_m': 2.9}]
- Gates on OSM: **1**
  - N9731894480: ~87.8 m, phía W (bearing 307.7°), access=None
- Parking polygons: 0
- Gates nằm trong polygon bến: 0 (các gate tìm thấy nằm ngoài polygon bến — có thể là cổng đường/hàng xóm, chưa chốt là cổng bến).
- Service roads (highway=service): 12
- Mapped entrances: 2
- Named buildings: ['Phòng Thi hành án dân sự khu vực 1 - Đồng Nai', 'FPT Shop', 'Thế giới Di động', 'Highlands Coffee', 'Hyundai', 'Mắt kính BV Điện Biên Phủ']
- public_transport=station: ['Bến xe Biên Hòa']
- Landuse nearby: ['commercial', 'construction', 'grass', 'retail']

## Mapillary street-level evidence
- 6 ảnh đã tải / 167 ảnh vùng; gần nhất ~37.9 m; ngày 2024-08-06, 2024-09-11, 2024-09-12.
- Mapillary CV: `object--vehicle--bus` xuất hiện 2 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1338), ('construction--structure--building', 262), ('nature--vegetation', 193), ('object--support--pole', 102), ('construction--flat--road', 90), ('construction--barrier--curb', 86)]
- OCR: không đọc được chữ có nghĩa trong các ảnh đã tải.
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/bien_hoa_422612053669246.jpg`
- `sources/mapillary/bien_hoa_2566717187049396.jpg`
- `sources/mapillary/bien_hoa_1481364406073952.jpg`
- `sources/mapillary/bien_hoa_1775229359678472.jpg`
- `sources/mapillary/bien_hoa_3722823147956411.jpg`
- `sources/mapillary/bien_hoa_1998738737258021.jpg`

## Sources
- [OSM overpass/OSM API lookup](https://www.openstreetmap.org/) — osm — Queried by project coords; matched element recorded.
- [vexe24h Bien Hoa](https://vexe24h.vn/ben-xe-bien-hoa/) — secondary — address present

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~37.9m, captured 2024-08-06, 2024-09-11, 2024-09-12).
- OSM way 970251629 Bến xe Biên Hòa (coords match).
- Address candidate.
- OSM footprint estimate: bbox 130.57x155.36m, area ~11939.1m2, ratio 1.19 (OSM way polygon, equirectangular approx).
- OSM way 970251629 'Bến xe Biên Hòa' cách anchor ~2,9 m; 12 đoạn highway=service + 1 barrier=gate + 2 entrance trong 280 m.
- Point-in-polygon: gate N9731894480 nằm NGOÀI polygon W970251629 → chưa chốt là cổng bến (có thể cổng đường/khu lân cận).

## Unverified / needs field confirmation
- Layout/gates/bays.
- Size/ratio note: OSM way 970251629 bbox 130.57x155.36m area 11939.1m2 (polygon).

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Need OSM + aerial imagery.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/bien_hoa_422612053669246.jpg` (cach ben ~37.9 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a car's windshield with a fisheye lens effect, giving the viewer a bird's eye view of the street scene. The car is positioned on the left side of the frame, and the street is lined with trees and buildings. There are several people walking on the sidewalk, and a few cars are parked or driving along the street. The perspective of the image provides a unique and immersive view of the urban environment.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.


===== cam_ranh =====

# Bến xe Cam Ranh (cam_ranh)

- Classification: **C** (confidence 0.5)
- Project coords: 11.918344, 109.146673
- Project size: 200.0 x 140.0m, bays=18 (ratio 1.429)
- OSM measured bbox: 104.78 x 99.6 m (ratio 1.052), area ~5648.4 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W1408821725 (Bến xe Cam Ranh): 104.78 x 99.6 m, ~5648.4 m2
  - So với hình chữ nhật project 200.0x140.0 = 28000 m2: polygon lớn nhất = 5648.4 m2 (tỉ lệ 0.2)
- Official/name candidates: Bến xe Cam Ranh
- Address evidence: Nominatim: Bến xe Cam Ranh, 1 Lê Duẩn, Cam Ranh, Khánh Hòa (coords match project).
- Layout evidence: osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W1408821725 Bến xe Cam Ranh (cách anchor 1.7 m)
- Bus-station features: [{'osm': 'N4874565621', 'name': 'Trạm xe Phương Trang đi Nha Trang', 'lat': 11.9165024, 'lon': 109.1450202, 'dist_m': 272.8}, {'osm': 'W1408821725', 'name': 'Bến xe Cam Ranh', 'lat': 11.9183294, 'lon': 109.146669, 'dist_m': 1.7}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 3
- Mapped entrances: 0
- Named buildings: ['Co.op Mart Cam Ranh', 'Petrolimex']
- public_transport=station: ['Bến xe Cam Ranh']

## Mapillary street-level evidence
- 6 ảnh đã tải / 21 ảnh vùng; gần nhất ~68.4 m; ngày 2024-08-30.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 775), ('void--static', 223), ('construction--structure--building', 185), ('object--wire-group', 121), ('nature--vegetation', 102), ('construction--barrier--curb', 101)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `cam_ranh_2044626432599758.jpg`: F.Stuc\io
  - `cam_ranh_473465245594957.jpg`: F. Studio | spgr•-r
  - `cam_ranh_1553135222220519.jpg`: F.StQclio
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/cam_ranh_4634115173481318.jpg`
- `sources/mapillary/cam_ranh_1183676149525446.jpg`
- `sources/mapillary/cam_ranh_2044626432599758.jpg`
- `sources/mapillary/cam_ranh_1494291681965892.jpg`
- `sources/mapillary/cam_ranh_473465245594957.jpg`
- `sources/mapillary/cam_ranh_1553135222220519.jpg`

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [Nominatim result](https://nominatim.openstreetmap.org/) — osm — name/address match

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~68.4m, captured 2024-08-30).
- OSM way 1408821725 Bến xe Cam Ranh (coords match).
- OSM/Nominatim station name+coords match project.
- OSM footprint estimate: bbox 104.78x99.6m, area ~5648.4m2, ratio 1.052 (OSM way polygon, equirectangular approx).
- OSM way 1408821725 'Bến xe Cam Ranh', địa chỉ 1 Lê Duẩn, cách anchor ~1,7 m; thêm node 4874565621 'Trạm xe Phương Trang đi Nha Trang' cách ~273 m.

## Unverified / needs field confirmation
- Boundary/gates/layout/bays.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use OSM anchor + satellite trace.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/cam_ranh_4634115173481318.jpg` (cach ben ~68.4 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a car driving down a street with a sidewalk on one side and a row of buildings on the other side. The sky is cloudy, and the car is passing by a park with trees. The car's windshield is covered in condensation, indicating that the car is running. The scene captures the essence of a typical urban environment with various elements such as buildings, trees, and a sidewalk.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.


===== can_tho =====

# Bến xe Trung tâm Cần Thơ (can_tho)

- Classification: **B** (confidence 0.72)
- Project coords: 10.005344, 105.771312
- Project size: 240.0 x 170.0m, bays=24 (ratio 1.412)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: [39292]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W543237684 (Bến xe Trung tâm tp.Cần Thơ): 396.9 x 348.7 m, ~75698.4 m2
  - So với claim web 39292 m2: tỉ lệ polygon/claim = 1.93
  - So với hình chữ nhật project 240.0x170.0 = 40800 m2: polygon lớn nhất = 75698.4 m2 (tỉ lệ 1.86)
- Official/name candidates: Bến xe Trung tâm Cần Thơ, Bến xe Cần Thơ (old naming in some sources)
- Address evidence: Project/OSM note: 91B Trần Hoàng Na, P. Cái Răng, TP Cần Thơ. | vexe24h: Nguyễn Trãi, P. An Hội, Q. Ninh Kiều, TP Cần Thơ (conflict/old).
- Size/ratio note: Node OSM match 4220621789, không có polygon.
- Layout evidence: partial_official_text_plus_gate_points_no_plan+osm_service_roads+osm_station_feature+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N4220621789 Bến xe Trung tâm tp.Cần Thơ (cách anchor 0.0 m)
- Bus-station features: [{'osm': 'N4220621789', 'name': 'Bến xe Trung tâm tp.Cần Thơ', 'lat': 10.005344, 'lon': 105.7713117, 'dist_m': 0.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 17
- Mapped entrances: 0
- Named buildings: ['Warehouse_SECWarehouseCanTho Stories 1', 'Abahoa Tattoo Cần Thơ', 'Biwoco', 'WinMart']
- public_transport=station: ['Bến xe Trung tâm tp.Cần Thơ']
- Landuse nearby: ['farmland', 'grass', 'residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [Bến Xe Khách Trung Tâm TP Cần Thơ (official bxtp.vn page)](https://bxtp.vn/don-vi-truc-thuoc/ben-xe-khach-trung-tam-thanh-pho-can-tho/) — official-company-site — States total 39,292m2, bus waiting parking 6,000m2, other vehicle parking 3,400m2, passenger waiting room 1,000m2; ~40,000 pax/day, ~1,000 vehicles/day; located in Nam Can Tho urban area (QL1, Hung Thanh, Cai Rang).
- [Cantho tourism - Bến xe khách trung tâm TP Cần Thơ](https://canthotourism.vn/vi/desutility/?id=3634) — official-tourism — Repeats 39,292m2 total, 6,000m2 bus waiting, 3,400m2 other parking, 1,000m2 waiting room; address KDT Nam Can Tho, QL1, Hung Thanh, Cai Rang.
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [vexe24h Can Tho](https://vexe24h.vn/ben-xe-can-tho/) — secondary — lists older address
- [Project OSM note in STATION_DEFS](https://www.openstreetmap.org/node/4220621789) — osm-ref — needs verification fetch

## Verified
- Gate-in/gate-out are separate points (Exa place evidence: Cổng Vào 2Q4F+74R / Cổng Ra 2Q4C+6VW, separate).
- Official bxtp.vn states total 39,292m2 and internal area split (6,000m2 bus waiting, 3,400m2 other parking, 1,000m2 waiting room).
- OSM node confirms Bến xe Trung tâm TP Cần Thơ (QL1A/Hưng Thạnh/Cái Răng area context from sources).
- OSM node 4220621789 Bến xe Trung tâm tp.Cần Thơ (coords match).
- Station exists; project has OSM-referenced coordinates.
- OSM node 4220621789 + way 543237684 'Bến xe Trung tâm tp.Cần Thơ'; 17 đoạn highway=service trong 280 m (mạng đường nội bộ).
- Lưu ý: polygon W543237684 đo ~396,9 x 348,7 m / ~75.698 m2 — lớn hơn nhiều so với diện tích chính thức 39.292 m2; way này có thể bao gồm đất lân cận, không dùng làm diện tích bến.

## Unverified / needs field confirmation
- Current official address/name formatting
- Layout/gates/bays/terminal footprint
- Size/ratio note: Node OSM match 4220621789, không có polygon.
- Size/ratio note: Identity is Trung tâm Cần Thơ (new), not 91B Nguyễn Văn Linh/Ninh Kiều. No polygon in pass.
- Need official/OSM polygon or plan image to map internal layout (gate positions relative to yard, bay rows, platform).

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve address conflict before geometry edits.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 0 anh; tai 0 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).


===== dau_giay =====

# Bến xe Dầu Giây (dau_giay)

- Classification: **C** (confidence 0.55)
- Project coords: 10.943607, 107.153792
- Project size: 180.0 x 130.0m, bays=16 (ratio 1.385)
- OSM measured bbox: 91.32 x 172.06 m (ratio 1.884), area ~15207.4 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W973228296 (Bến xe Dầu Giây): 91.32 x 172.06 m, ~15207.4 m2
  - So với hình chữ nhật project 180.0x130.0 = 23400 m2: polygon lớn nhất = 15207.4 m2 (tỉ lệ 0.65)
- Official/name candidates: Bến xe Dầu Giây
- Address evidence: vexe24h: 1A, Xuân Thạnh, Thống Nhất, Đồng Nai.
- Layout evidence: osm_gates+osm_service_roads+osm_station_feature+osm_gates_inside_polygon+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W973228296 Bến xe Dầu Giây (cách anchor 38.7 m)
- Bus-station features: [{'osm': 'N11878284535', 'name': 'Bến xe Dầu Giây', 'lat': 10.9426142, 'lon': 107.153726, 'dist_m': 110.8}, {'osm': 'W973228296', 'name': 'Bến xe Dầu Giây', 'lat': 10.9432597, 'lon': 107.1537862, 'dist_m': 38.7}]
- Gates on OSM: **2**
  - N9719529892: ~42.4 m, phía S (bearing 173.3°), access=None
  - N9719529893: ~48.8 m, phía S (bearing 211.1°), access=None
- Parking polygons: 0
- Gates nằm TRONG polygon bến (point-in-polygon): **2** — N9719529892 → W973228296, N9719529893 → W973228296
- Service roads (highway=service): 1
- Mapped entrances: 0
- public_transport=station: ['Bến xe Dầu Giây', 'Bến xe Dầu Giây']
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [vexe24h Dau Giay](https://vexe24h.vn/ben-xe-dau-giay/) — secondary — address present
- [https://www.openstreetmap.org/way/973228296](https://www.openstreetmap.org/way/973228296) — web/OSM ref

## Verified
- OSM way 973228296 Bến xe Dầu Giây (coords match).
- Address candidate.
- OSM footprint estimate: bbox 91.32x172.06m, area ~15207.4m2, ratio 1.884 (OSM way polygon, equirectangular approx).
- OSM way 973228296 'Bến xe Dầu Giây' (amenity=bus_station) cách anchor ~38,7 m; node 11878284535 cùng tên; 2 node barrier=gate trong 280 m.
- Point-in-polygon: CẢ 2 gate N9719529892 + N9719529893 nằm trong polygon W973228296 → bằng chứng có ít nhất 1 cặp cổng vào/ra của bến (OSM chưa ghi access).
- OSM polygon W973228296 đo ~91,3 x 173,3 m / ~15.207 m2; project 180x130 m = 23.400 m2 → project phình ~1,54 lần.

## Unverified / needs field confirmation
- Layout/gates/bays.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Need OSM + aerial imagery.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 100 anh; tai 6 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).
### expand/dau_giay_1241927814141876.jpg (~132.9 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ mặt đường công cộng (đường cao tốc hoặc quốc lộ) với dải phân cách bê tông. Bên kia đường là các công trình dân dụng, nhà hàng (có chữ "Cơm Nii Bana") và cây cối. **Không thấy rõ công trình chính của bến xe** trong khung hình.
*   **Cổng vào/ra hoặc lối xe:** Không thấy cổng vào/ra hay lối xe riêng của bến xe trong ảnh.
*   **Biển hiệu/chữ đọc được:**
    *   Trên xe khách: "NHÀ XE HẢI CƯỜNG", "HẢI CƯỜNG - TRUNG ĐỨC", "15E-006.32".
    *   Trên tòa nhà bên đường: "Cơm Nii Bana".
*   **Xe khách đỗ/chạy:** Có một xe khách lớn màu đỏ (nhà xe Hải Cường) đang chạy trên làn đường bên phải. Phía xa có xe tải và xe con. Không thấy bãi đỗ xe nào.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách nào.

**Kết luận:** Đây **không phải** ảnh chụp bên trong bến xe, mà là ảnh chụp từ **đường công cộng gần bến xe** (có thể là đường dẫn vào hoặc đường song song với bến).
### expand/dau_giay_1295206672178096.jpg (~132.2 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ mặt đường (street-level) tại một nút giao lộ rộng với vạch kẻ đường zebra. Xung quanh là cây xanh, cột điện và một tòa nhà dân dụng màu trắng ở phía xa bên trái.
*   **Cổng vào/ra bến xe:** Không thấy cổng chính hay lối xe chuyên dụng của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:** Biển báo giao thông gồm biển cấm đi ngược chiều (nền đỏ) và biển chỉ dẫn đi bên phải (nền xanh). Các dòng chữ quảng cáo trên thân xe khách màu đỏ (phải) và xe tải (trái) **không đọc được** do độ phân giải và khoảng cách.
*   **Xe khách và bãi đỗ:** Có một xe khách màu đỏ đang chạy trên làn đường bên phải và một xe tải lớn màu trắng đang chạy trên làn đường bên trái. Phía bên phải là một bãi đất trống rộng, không có xe nào đang đỗ.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay các biển hiệu đặc trưng của bến xe.
*   **Nhận định:** Đây là **đường giao thông công cộng đi ngang qua hoặc gần bến xe**, không phải cảnh bên trong khu vực bến xe.

### expand/dau_giay_1682111739160066.jpg (~133.7 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ góc nhìn đường công cộng (đường lớn nhiều làn xe), xung quanh là cây xanh, cột điện và một tòa nhà thấp tầng ở phía xa bên phải. Không thấy rõ mặt tiền chính của bến xe.
*   **Cổng vào/ra hoặc lối xe:** Không thấy rõ cổng chính hay lối xe chuyên dụng của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:** Biển hiệu trên xe tải (bên trái) ghi "60C-145.33" và logo "HOPE". Các biển hiệu khác (nếu có) đều **không đọc được** do khoảng cách xa.
*   **Xe khách đỗ/chạy:** Có một xe khách màu đỏ đen đang chạy trên đường (phía bên phải). Bên trái là xe tải lớn. Không thấy bãi đỗ xe khách riêng biệt.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón trả khách rõ ràng. Có một người đang đẩy xe máy ở lề đường phía xa bên phải.

**Kết luận:** Đây là **đường/phố gần bến xe**, không phải cảnh quay trực tiếp bên trong bến xe.



===== dong_hoa =====

# Bến xe Đông Hòa (dong_hoa)

- Classification: **C** (confidence 0.35)
- Project coords: 12.999679, 109.362157
- Project size: 160.0 x 120.0m, bays=12 (ratio 1.333)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Đông Hòa
- Address evidence: Project coords from OSM lookup note; no station-layout source captured.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này.
- Layout evidence: osm_station_feature+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N4556582878  (cách anchor 0.1 m)
- Bus-station features: [{'osm': 'N4556582878', 'name': None, 'lat': 12.9996785, 'lon': 109.362157, 'dist_m': 0.1}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 0
- Mapped entrances: 0
- public_transport=station: ['N4556582878', 'Phú Hiệp']
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- 6 ảnh đã tải / 52 ảnh vùng; gần nhất ~28.4 m; ngày 2015-05-06, 2018-03-26.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('object--support--utility-pole', 7), ('object--support--pole', 6), ('information--general-directions--g1', 3), ('general--traffic-sign--g1', 3), ('object--sign--store', 1), ('object--traffic-light--general-single', 1)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `dong_hoa_589482859120409.jpg`: CM4
  - `dong_hoa_118391226930618.jpg`: [Ill! | 111/1)
  - `dong_hoa_319566562933909.jpg`: cM4
  - `dong_hoa_214891017106867.jpg`: cM4
  - `dong_hoa_223069859678599.jpg`: iCM4
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/dong_hoa_222604526299894.jpg`
- `sources/mapillary/dong_hoa_589482859120409.jpg`
- `sources/mapillary/dong_hoa_118391226930618.jpg`
- `sources/mapillary/dong_hoa_319566562933909.jpg`
- `sources/mapillary/dong_hoa_214891017106867.jpg`
- `sources/mapillary/dong_hoa_223069859678599.jpg`

## Sources
- [Wikipedia Dong Hoa (weak, locality only)](https://vi.wikipedia.org/wiki/%C4%90%C3%B4ng_H%C3%B2a_(th%E1%BB%8B_x%C3%A3)) — weak-context — not bus-station evidence

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~28.4m, captured 2015-05-06, 2018-03-26).
- OSM node 4556582878 bus_station matches project coords (unnamed).
- Coords present in project.

## Unverified / needs field confirmation
- Everything layout-specific; official station identity.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này.
- Size/ratio note: Coords match an unnamed OSM bus_station node; identity/name/footprint still unverified.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Must find actual station POI imagery before any 90% claim.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/dong_hoa_222604526299894.jpg` (cach ben ~28.4 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a train passing by a small town with houses and buildings. The train is on the tracks, and the houses and buildings are visible in the background. The scene captures the essence of a small town, with the train providing a sense of movement and connection to the outside world. The houses and buildings, along with the train tracks, create a picturesque and charming atmosphere.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.


===== ham_thuan =====

# Bến xe khách Xuân Lộc (ham_thuan)

- Classification: **C** (confidence 0.55)
- Project coords: 10.915376, 107.39847
- Project size: 150.0 x 110.0m, bays=12 (ratio 1.364)
- OSM measured bbox: 152.07 x 73.03 m (ratio 2.082), area ~5586.1 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W972748183 (Bến xe Xuân Lộc): 152.07 x 73.03 m, ~5586.1 m2
  - So với hình chữ nhật project 150.0x110.0 = 16500 m2: polygon lớn nhất = 5586.1 m2 (tỉ lệ 0.34)
- Official/name candidates: Bến xe khách Xuân Lộc (project name), id ham_thuan kept for compatibility
- Address evidence: vexe24h: Thị Trấn Gia Ray, Xuân Lộc, Đồng Nai. Project note: OSM node 11878252553 Hung Vuong, P. Xuan Loc.
- Layout evidence: osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W972748183 Bến xe Xuân Lộc (cách anchor 0.1 m)
- Bus-station features: [{'osm': 'N11878252553', 'name': 'Bến xe khách Xuân Lộc', 'lat': 10.9152584, 'lon': 107.3990049, 'dist_m': 59.9}, {'osm': 'W972748183', 'name': 'Bến xe Xuân Lộc', 'lat': 10.9153772, 'lon': 107.3984701, 'dist_m': 0.1}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 4
- Mapped entrances: 0
- public_transport=station: ['Bến xe khách Xuân Lộc', 'Bến xe Xuân Lộc']

## Mapillary street-level evidence
- 6 ảnh đã tải / 35 ảnh vùng; gần nhất ~77.9 m; ngày 2024-08-19.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1275), ('construction--structure--building', 345), ('object--wire-group', 206), ('nature--vegetation', 160), ('nature--sky', 149), ('void--ground', 133)]
- OCR: không đọc được chữ có nghĩa trong các ảnh đã tải.
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/ham_thuan_1202628857552532.jpg`
- `sources/mapillary/ham_thuan_811663261145763.jpg`
- `sources/mapillary/ham_thuan_1073463741011404.jpg`
- `sources/mapillary/ham_thuan_383175531218275.jpg`
- `sources/mapillary/ham_thuan_799163575438122.jpg`
- `sources/mapillary/ham_thuan_500677742669361.jpg`

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [vexe24h Xuan Loc](https://vexe24h.vn/ben-xe-xuan-loc/) — secondary — Gia Ray, Xuan Loc
- [Project OSM node ref](https://www.openstreetmap.org/node/11878252553) — osm-ref — needs verification
- [https://www.openstreetmap.org/way/972748183](https://www.openstreetmap.org/way/972748183) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~77.9m, captured 2024-08-19).
- OSM way 972748183 / node 11878252553 Bến xe khách Xuân Lộc (coords+name match).
- Identity likely Xuan Loc station; id/name mismatch documented in code.
- OSM footprint estimate: bbox 152.07x73.03m, area ~5586.1m2, ratio 2.082 (OSM way polygon, equirectangular approx).
- OSM way 972748183 'Bến xe Xuân Lộc' + node 11878252553 'Bến xe khách Xuân Lộc' (Hùng Vương, Gia Ray 1); way cách anchor ~0,1 m.

## Unverified / needs field confirmation
- Exact footprint/layout/gates.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Keep id compatibility; rebuild geometry by Xuan Loc evidence only.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/ham_thuan_1202628857552532.jpg` (cach ben ~77.9 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a street scene with a car and a motorcycle driving down the road. The car is positioned on the left side of the street, while the motorcycle is on the right side. The street appears to be empty, with no other vehicles or pedestrians visible in the scene. The perspective of the image is taken from inside a car, giving a unique view of the street and its surroundings.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.


===== ho_nai =====

# Bến xe Hố Nai (ho_nai)

- Classification: **C** (confidence 0.55)
- Project coords: 10.96704, 106.886525
- Project size: 150.0 x 120.0m, bays=12 (ratio 1.25)
- OSM measured bbox: 88.64 x 105.46 m (ratio 1.19), area ~5125.5 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W970341390 (Bến xe Hố Nai): 88.64 x 105.46 m, ~5125.5 m2
  - So với hình chữ nhật project 150.0x120.0 = 18000 m2: polygon lớn nhất = 5125.5 m2 (tỉ lệ 0.28)
- Official/name candidates: Bến xe Hố Nai, Bến xe Ngã tư Vũng Tàu / Hố Nai area (needs disambiguation)
- Address evidence: Nominatim returned "Bến xe Hố Nai, Xa lộ Hà Nội, Khu phố 7, Phường Long Bình, Đồng Nai" at 10.9670401,106.8865254 (matches project coords).
- Layout evidence: mapillary_bus_detected+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W970341390 Bến xe Hố Nai (cách anchor 2.2 m)
- Bus-station features: [{'osm': 'N11874238080', 'name': 'Bến xe Hố Nai', 'lat': 10.9669328, 'lon': 106.8865886, 'dist_m': 13.8}, {'osm': 'W970341390', 'name': 'Bến xe Hố Nai', 'lat': 10.9670494, 'lon': 106.8865069, 'dist_m': 2.2}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 26
- Mapped entrances: 0
- public_transport=station: ['Bến xe Hố Nai', 'Bến xe Hố Nai']
- Landuse nearby: ['cemetery', 'commercial', 'construction', 'retail']

## Mapillary street-level evidence
- 6 ảnh đã tải / 94 ảnh vùng; gần nhất ~39.3 m; ngày 2024-09-12, 2024-09-30.
- Mapillary CV: `object--vehicle--bus` xuất hiện 6 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1782), ('construction--structure--building', 291), ('object--wire-group', 183), ('nature--sky', 158), ('object--support--utility-pole', 97), ('void--ground', 89)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `ho_nai_1283697329285396.jpg`: Y,c.rvcs
  - `ho_nai_1594690137809747.jpg`: KCVA | 1 * rtN | grn
  - `ho_nai_1106218204407310.jpg`: _ryyc
  - `ho_nai_894216525958732.jpg`: DAY
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/ho_nai_1283697329285396.jpg`
- `sources/mapillary/ho_nai_8676119559113628.jpg`
- `sources/mapillary/ho_nai_1321525578730692.jpg`
- `sources/mapillary/ho_nai_1594690137809747.jpg`
- `sources/mapillary/ho_nai_1106218204407310.jpg`
- `sources/mapillary/ho_nai_894216525958732.jpg`

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [Nominatim result](https://nominatim.openstreetmap.org/) — osm — name/address/coords match project
- [https://www.openstreetmap.org/way/970341390](https://www.openstreetmap.org/way/970341390) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~39.3m, captured 2024-09-12, 2024-09-30).
- OSM way 970341390 Bến xe Hố Nai (coords match).
- OSM/Nominatim name+coords match project.
- OSM footprint estimate: bbox 88.64x105.46m, area ~5125.5m2, ratio 1.19 (OSM way polygon, equirectangular approx).
- OSM way 970341390 'Bến xe Hố Nai' cách anchor ~2,2 m; node 11874238080 cùng tên cách ~13,8 m.

## Unverified / needs field confirmation
- Layout/gates/bays/terminal structures.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use OSM anchor + satellite trace.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/ho_nai_1283697329285396.jpg` (cach ben ~39.3 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả chi tiết dựa trên các hình ảnh được cung cấp:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Khu vực giao lộ rộng, đường nhựa trải dài, mặt đường có nhiều vũng nước đọng.
*   Bên phải là một khu nhà xưởng lớn màu trắng, nhiều tầng, có nhiều cửa sổ và cửa cuốn.
*   Bên trái là các dãy nhà dân, nhà hàng và cửa hàng kinh doanh dọc đường.
*   Hệ thống dây điện và cột điện cao thế chạy dọc theo mép đường.
*   Bầu trời nhiều mây, thời tiết có vẻ sau cơn mưa.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
*   Không thấy rõ cổng chính hay lối ra vào riêng biệt của bến xe.
*   Có một dải phân cách thấp sơn sọc đỏ trắng nằm ở giữa khu vực giao lộ.
*   Đường sá thông thoáng, các phương tiện di chuyển tự do qua lại.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
*   Trên container màu trắng: "YANG MING"
*   Trên xe tải nhỏ màu đỏ: "27D"
*   Trên biển hiệu nhà hàng bên trái: "PHỐ XƯỞNG"
*   Các biển hiệu khác: không đọc được

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hoặc xe buýt lớn.
*   Có một xe tải container lớn màu trắng đang di chuyển hoặc dừng ở phía bên phải.
*   Có một xe tải nhỏ (ba bánh) màu đỏ đang chạy trên đường.
*   Nhiều xe máy đang di chuyển trên đường.
*   Có một xe tải nhỏ màu xanh dương đỗ ở phía xa bên trái.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không thấy nhà chờ, quầy vé hay các biển báo chỉ dẫn luồng đón/trả khách của bến xe.
*   Không có các vạch kẻ đường đặc thù cho bến xe.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== long_thanh =====

# Bến xe Long Thành (long_thanh)

- Classification: **C** (confidence 0.25)
- Project coords: 10.780518, 106.952321
- Project size: 160.0 x 120.0m, bays=14 (ratio 1.333)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Long Thành
- Address evidence: Nominatim lookup returned unrelated "Bến xe Hố Nai" near Long Binh; no direct Long Thanh station confirmed.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Layout evidence: osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 5
- Mapped entrances: 0

## Mapillary street-level evidence
- 6 ảnh đã tải / 33 ảnh vùng; gần nhất ~20.0 m; ngày 2024-11-08.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1792), ('construction--structure--building', 396), ('nature--vegetation', 186), ('object--wire-group', 174), ('construction--flat--road', 139), ('void--static', 122)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `long_thanh_8901758743238375.jpg`: conc | AGRIBANk
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/long_thanh_8085178171583643.jpg`
- `sources/mapillary/long_thanh_8901758743238375.jpg`
- `sources/mapillary/long_thanh_570130942071687.jpg`
- `sources/mapillary/long_thanh_438494108999428.jpg`
- `sources/mapillary/long_thanh_491121877311549.jpg`
- `sources/mapillary/long_thanh_1265746664765812.jpg`

## Sources
- [Nominatim test](https://nominatim.openstreetmap.org/) — osm — query returned unrelated station result; identity unresolved

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~20.0m, captured 2024-11-08).
- No confirmed direct OSM hit in this run.

## Unverified / needs field confirmation
- Whether station exists at project coords/name; layout.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Size/ratio note: Identity unresolved; no OSM bus_station at project point.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Must resolve identity before any rebuild.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/long_thanh_8085178171583643.jpg` (cach ben ~20.0 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dựa vào các hình ảnh được cung cấp, đây là mô tả chi tiết:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Khu vực giao lộ đường phố rộng, nhiều phương tiện qua lại.
*   Bên trái: Hàng quán nhỏ, mái che thấp, cây xanh lớn che bóng.
*   Bên phải: Tòa nhà lớn màu hồng/đỏ, các tòa nhà cao tầng màu trắng phía xa.
*   Bầu trời quang đãng, nắng chiếu mạnh.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
*   Không thấy cổng vào/ra bến xe hay lối xe chuyên dụng nào trong khung hình.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
*   Trên xe tải ba bánh màu xanh (bên phải): **"VL XD"** và **"1253"**.
*   Trên biển hiệu tòa nhà màu hồng (bên phải): **"BẢO HIỂM"**.
*   Trên biển hiệu tòa nhà màu trắng (phía xa bên phải): **"VIETCOMBANK"**.
*   Các biển hiệu khác: **không đọc được**.

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hoặc xe buýt trong ảnh.
*   Có xe tải ba bánh (thùng xanh) đang chạy.
*   Có xe ô tô con màu bạc đang chạy.
*   Nhiều xe máy, xe đạp điện đang lưu thông.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không thấy nhà chờ, quầy vé hay các biển báo chỉ dẫn luồng đón/trả khách.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== mien_dong_moi =====

# Bến xe Miền Đông Mới (mien_dong_moi)

- Classification: **B** (confidence 0.8)
- Project coords: 10.879596, 106.815964
- Project size: 340.0 x 200.0m, bays=50 (ratio 1.7)
- OSM measured bbox: 535.61 x 625.42 m (ratio 1.168), area ~156804.7 m2 [equirectangular approx, not survey-grade]
- Web area claims: [160000, 166742]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W1178249798 (Bến xe Miền Đông Mới): 535.61 x 625.42 m, ~156804.7 m2
  - So với claim web 160000 m2: tỉ lệ polygon/claim = 0.98
  - So với hình chữ nhật project 340.0x200.0 = 68000 m2: polygon lớn nhất = 156804.7 m2 (tỉ lệ 2.31)
- Official/name candidates: Bến xe Miền Đông mới
- Address evidence: Official site: 501 Hoàng Hữu Nam, P. Long Bình, TP Thủ Đức, TP HCM.
- Size/ratio note: OSM way 1178249798 "Bến xe Miền Đông Mới" bbox 535.61x625.42m area 156804.7m2 (~15.68ha) khớp claim >16ha. Way 718066047 là "Bến xe khu A ĐHQG (mới)" (khác bến, gần đó) - KHÔNG dùng làm footprint Miền Đông Mới.
- Layout evidence: partial_official_text_plus_osm_footprint+osm_parking+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W1178249798 Bến xe Miền Đông Mới (cách anchor 24.9 m)
- Bus-station features: [{'osm': 'N11868497849', 'name': 'Bến xe Miền Đông mới', 'lat': 10.8802354, 'lon': 106.8154992, 'dist_m': 87.5}, {'osm': 'W1178249798', 'name': 'Bến xe Miền Đông Mới', 'lat': 10.8795527, 'lon': 106.8161871, 'dist_m': 24.9}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 1 — ['W1301575066']
- Service roads (highway=service): 37
- Mapped entrances: 1
- Named buildings: ['Ga Bến Xe Suối Tiên']
- public_transport=station: ['Bến xe Suối Tiên', 'Bến xe Miền Đông mới', 'Ga Bến Xe Suối Tiên', 'Bến xe Miền Đông Mới']
- Landuse nearby: ['commercial', 'construction', 'meadow', 'residential']

## Mapillary street-level evidence
- 6 ảnh đã tải / 142 ảnh vùng; gần nhất ~93.8 m; ngày 2024-04-05, 2025-01-29.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 334), ('nature--vegetation', 85), ('nature--sky', 67), ('construction--structure--building', 65), ('construction--flat--road', 59), ('construction--barrier--curb', 38)]
- OCR: không đọc được chữ có nghĩa trong các ảnh đã tải.
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/mien_dong_moi_1763718664411667.jpg`
- `sources/mapillary/mien_dong_moi_1113748836889950.jpg`
- `sources/mapillary/mien_dong_moi_1354691589218056.jpg`
- `sources/mapillary/mien_dong_moi_886302643270446.jpg`
- `sources/mapillary/mien_dong_moi_460327773098110.jpg`
- `sources/mapillary/mien_dong_moi_9480528091997738.jpg`

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [Official station site - intro](https://benxemiendongmoi.com.vn/Post/Detail/s/gioi-thieu) — official — 16ha; 3 floors + 2 basements central station; ~70 dropoff/190 waiting parking ground; B1 ~140 dropoff+250 waiting; connected to QL1/Hoang Huu Nam; near metro line 1
- [Official station site - home](https://benxemiendongmoi.com.vn/) — official — services/parking/floor functions
- [OSM node](https://www.openstreetmap.org/node/11868497849) — osm — name/coords
- [MapGo parking page](https://mapgo.vn/bai-xe/bai-do-xe-ben-xe-mien-dong-moi-thu-duc) — secondary — parking capacity estimate; not authoritative layout
- [Sơ đồ bến xe Miền Đông mới (t1tongthe.png)](https://benxemiendongmoi.com.vn/images/uploads/t1tongthe.png) — official diagram — sơ đồ tầng 1: khu đón khách, khu bán vé, quầy 01–120; không thước tỉ lệ.
- [Sơ đồ bến xe Miền Đông mới (b1tongthe.png)](https://benxemiendongmoi.com.vn/images/uploads/b1tongthe.png) — official diagram — sơ đồ B1: cửa N–T, cổng vào/ra bãi giữ xe riêng; không thước tỉ lệ.

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~93.8m, captured 2024-04-05, 2025-01-29).
- Official site provides internal functional numbers (arrival/waiting/dropoff parking counts, floor areas) but no public metric floor-plan image captured in this pass.
- OSM node 11868497849 Bến xe Miền Đông mới (coords near project).
- Official address and operator context.
- Large complex (~16ha) with central terminal building + multi-level parking/dropoff/waiting areas.
- Project coord near OSM station node.
- OSM footprint estimate: bbox 535.61x625.42m, area ~156804.7m2, ratio 1.168 (OSM way polygon, equirectangular approx).
- Web area claim(s): [160000, 166742] m2 (see sources).
- Sơ đồ chính thức benxemiendongmoi.com.vn (t1tongthe.png): tầng 1 gồm 'Khu vực đón khách', 2 khu 'Khu vực bán vé', quầy đánh số 01–120, 'Lối thoát hiểm', 'Cửa I/II' (đọc bằng OCR trên ảnh sơ đồ chính thức, không có thước tỉ lệ).
- Sơ đồ chính thức b1tongthe.png: tầng hầm B1 có 'Khu đón trả', 'Khu trả khách', các cửa N/O/P/Q/R/S/T, 'Cổng vào bãi giữ xe' và 'Cổng ra bãi giữ xe' riêng, 'Lối xuống tầng hầm B1/B2', 'Thang cuốn lên tầng 1' (OCR sơ đồ chính thức).
- Website chính thức: nhà ga trung tâm 4 tầng nổi + 2 tầng hầm, diện tích sàn xây dựng ~49.680 m2; giai đoạn 1 gồm nhà ga, khu đậu xe chờ tài, khu đón trả khách, hạ tầng kỹ thuật, trạm xử lý nước thải.

## Unverified / needs field confirmation
- Exact gate locations/counts
- Exact bus bay geometry by operator/route
- Internal one-way lanes and turning loops
- Fence line and service-yard boundaries
- Size/ratio note: OSM way 1178249798 "Bến xe Miền Đông Mới" bbox 535.61x625.42m area 156804.7m2 (~15.68ha) khớp claim >16ha. Way 718066047 là "Bến xe khu A ĐHQG (mới)" (khác bến, gần đó) - KHÔNG dùng làm footprint Miền Đông Mới.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Can start evidence-based zoning (terminal block, dropoff, waiting parking, internal ring) but must not claim 90% without satellite/plan overlay.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/mien_dong_moi_1763718664411667.jpg` (cach ben ~93.8 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả chi tiết dựa trên các hình ảnh được cung cấp:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Công trình chính là một tòa nhà lớn, hiện đại, có mặt tiền sử dụng nhiều kính và các cột trụ bê tông màu nâu đất.
*   Bên trong tòa nhà có hệ thống đèn chiếu sáng trắng, sàn nhà lát gạch bóng.
*   Môi trường xung quanh là ban đêm, trời tối.
*   Phía trước tòa nhà là một khoảng sân rộng bằng nhựa, có dải phân cách cỏ và cây xanh thấp.
*   Có các cột đèn đường cao đang bật sáng.

**2) Cổng vào/ra, lối xe ra vào bến**
*   Không thấy cổng rào chắn (cổng tự động) trong khung hình.
*   Lối xe ra vào là khoảng sân nhựa rộng, thông thoáng, có vạch kẻ đường màu trắng mờ trên mặt đường.
*   Có một trụ đèn báo hiệu màu đỏ trắng (trụ cảnh báo) đặt ở góc tường tòa nhà.

**3) Biển hiệu/chữ đọc được**
*   Trên cột trụ tòa nhà có một tấm biển nhỏ màu xanh dương và một tấm biển trắng nhỏ hơn bên dưới: **không đọc được** (do độ phân giải thấp và ánh sáng yếu).
*   Không thấy các biển hiệu lớn khác.

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Trong khung hình **không thấy** xe khách hay xe buýt nào đang đỗ hoặc chạy.
*   Khoảng sân trước tòa nhà trống, không có phương tiện.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Khu vực có mái che ngay trước mặt tiền tòa nhà (có thể là khu vực đón/trả khách hoặc sảnh chờ).
*   Có các thùng rác công cộng màu xanh lá cây đặt ở khu vực lối đi.
*   Không thấy rõ các quầy vé hay biển chỉ dẫn luồng xe cụ thể.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== mien_tay =====

# Bến xe Miền Tây (mien_tay)

- Classification: **B** (confidence 0.78)
- Project coords: 10.740127, 106.619401
- Project size: 340.0 x 200.0m, bays=50 (ratio 1.7)
- OSM measured bbox: 282.27 x 355.75 m (ratio 1.26), area ~43788.5 m2 [equirectangular approx, not survey-grade]
- Web area claims: [39000, 47392.4, 47000]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W227520322 (Bến xe Miền Tây): 282.27 x 355.75 m, ~43788.5 m2
  - So với claim web 39000 m2: tỉ lệ polygon/claim = 1.12
  - So với hình chữ nhật project 340.0x200.0 = 68000 m2: polygon lớn nhất = 43788.5 m2 (tỉ lệ 0.64)
- Official/name candidates: Bến xe Miền Tây
- Address evidence: Official listing/site refs: 395 Kinh Dương Vương, P. An Lạc, Bình Tân, TP HCM.
- Layout evidence: partial_official_map_image+mapillary_bus_detected+osm_gates+osm_service_roads+osm_station_feature+mapillary_photos+osm_gates_inside_polygon+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W227520322 Bến xe Miền Tây (cách anchor 24.8 m)
- Bus-station features: [{'osm': 'W227520322', 'name': 'Bến xe Miền Tây', 'lat': 10.7400828, 'lon': 106.6191788, 'dist_m': 24.8}, {'osm': 'W1546250106', 'name': 'Nhà chờ Phương Trang', 'lat': 10.7407578, 'lon': 106.6201054, 'dist_m': 104.2}]
- Gates on OSM: **3**
  - N11285620733: ~102.6 m, phía W (bearing 295.0°), access=private
  - N2361894702: ~154.5 m, phía N (bearing 8.2°), access=private
  - N6739621230: ~203.1 m, phía W (bearing 266.6°), access=no
- Parking polygons: 0
- Gates nằm TRONG polygon bến (point-in-polygon): **2** — N11285620733 → W227520322, N2361894702 → W227520322
- Service roads (highway=service): 46
- Mapped entrances: 0
- Named buildings: ['Khu B - Chẩn Đoán', 'Comeco', 'Khu A - Cấp Cứu']
- public_transport=station: ['Bến xe Miền Tây', 'Nhà chờ Phương Trang']

## Mapillary street-level evidence
- 6 ảnh đã tải / 200 ảnh vùng; gần nhất ~12.5 m; ngày 2025-01-18, 2025-01-26.
- Mapillary CV: `object--vehicle--bus` xuất hiện 3 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 491), ('construction--structure--building', 135), ('void--dynamic', 80), ('nature--vegetation', 73), ('void--static', 56), ('construction--flat--road', 50)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `mien_tay_1276065810359057.jpg`: THÜdNG LO BYNH AN | HAVE A GOOD TRIP | 478." | THUöNG
  - `mien_tay_576091245342433.jpg`: üdNG LO BiNH AN | HAVE •A GOOD TRIP | BÅNHCÅNH
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/mien_tay_581771204628792.jpg`
- `sources/mapillary/mien_tay_1697761550801674.jpg`
- `sources/mapillary/mien_tay_1284782172749339.jpg`
- `sources/mapillary/mien_tay_1276065810359057.jpg`
- `sources/mapillary/mien_tay_576091245342433.jpg`
- `sources/mapillary/mien_tay_929398252740674.jpg`

## Sources
- [Bến xe Miền Tây - Sơ đồ nhà ga (official station map image)](https://bxmt.com.vn/storage/so-do-ben-xe.jpg) — official-image-map — Official site-hosted station map image; shows labeled zones/gates/areas. Downloaded as sources/mien_tay_station_map_bxmt.jpg. Not a metric survey drawing.
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [Official website](http://www.bxmt.com.vn/) — official-secondary — official domain listed by sources; content not fully extracted this run
- [SaigonHelp place page](https://saigonhelp.com/places/mien-tay-bus-station/) — secondary — address/24h/contact/official site link
- [xembando historical/info page](http://www.xembando.vn/2199/Ben_Xe_Mien_Tay.aspx) — secondary — history, address, area 39000m2 historical note; old but useful context
- [http://www.bxmt.com.vn/vi/gioi-thieu-chung-ve-ben-xe-mien-tay.html](http://www.bxmt.com.vn/vi/gioi-thieu-chung-ve-ben-xe-mien-tay.html) — web/OSM ref
- [https://mia.vn/cam-nang-du-lich/thong-tin-ve-ben-xe-mien-tay-18169](https://mia.vn/cam-nang-du-lich/thong-tin-ve-ben-xe-mien-tay-18169) — web/OSM ref
- [https://tphcm.chinhphu.vn/quy-hoach-gan-20ha-lam-ben-xe-mien-tay-moi-10115061.htm](https://tphcm.chinhphu.vn/quy-hoach-gan-20ha-lam-ben-xe-mien-tay-moi-10115061.htm) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~12.5m, captured 2025-01-18, 2025-01-26).
- Official sơ đồ nhà ga image exists (bxmt.com.vn/storage/so-do-ben-xe.jpg) showing labeled station layout zones/gates/areas - strong layout reference but not metric/scale-certified in-image.
- OSM way 227520322 Bến xe Miền Tây (coords match).
- Address and identity.
- Large western HCMC interprovincial terminal.
- OSM footprint estimate: bbox 282.27x355.75m, area ~43788.5m2, ratio 1.26 (OSM way polygon, equirectangular approx).
- Web area claim(s): [39000, 47392.4, 47000] m2 (see sources).
- OSM way 227520322 'Bến xe Miền Tây' được đo ~282,3 x 355,8 m / ~43.789 m2 (polygon OSM) — đây là bến hiện hữu; hình chữ nhật project 340x200 m = 68.000 m2 lớn hơn polygon ~1,55 lần.
- Point-in-polygon: 2/3 gate node (N11285620733 access=private, N2361894702 access=private) nằm TRONG polygon W227520322 → bằng chứng OSM có cổng vào/ra bến; gate N6739621230 (access=no) nằm ngoài polygon.
- OSM: 46 đoạn highway=service trong 280 m quanh bến — mạng đường nội bộ dày, dùng làm bằng chứng topology (không phải số đo làn).

## Unverified / needs field confirmation
- Current gate count/positions
- Current internal circulation and bay arrangement
- Post-renovation footprint details
- Need to transcribe zone/gate labels from official map image into structured layout spec; measurements still approximate from OSM/web claims, not from this raster alone.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use official site + satellite map for gate/bay layout; do not copy Miền Đông Mới style.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/mien_tay_581771204628792.jpg` (cach ben ~12.5 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a busy street scene with a large number of buses and cars. There are at least ten buses visible, with some parked and others in motion. A few cars can also be seen on the street, contributing to the bustling atmosphere. The vehicles are parked in various positions, with some closer to the foreground and others further away.

A person is visible in the scene, standing near the middle of the image, possibly waiting for a bus or simply observing the busy street. The overall scene captures the essence of a bustling urban environment with a focus on the vehicles and people navigating through it.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.


===== nam_tuy_hoa =====

# Bến xe Nam Tuy Hòa (nam_tuy_hoa)

- Classification: **C** (confidence 0.6)
- Project coords: 13.041118, 109.311939
- Project size: 190.0 x 140.0m, bays=15 (ratio 1.357)
- OSM measured bbox: 125.12 x 118.49 m (ratio 1.056), area ~7986.5 m2 [equirectangular approx, not survey-grade]
- Web area claims: [8250]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W1472940794 (Phu Yen bus station): 125.12 x 118.49 m, ~7986.5 m2
  - So với claim web 8250 m2: tỉ lệ polygon/claim = 0.97
  - So với hình chữ nhật project 190.0x140.0 = 26600 m2: polygon lớn nhất = 7986.5 m2 (tỉ lệ 0.3)
- Official/name candidates: Bến xe Nam Tuy Hòa, Bến xe khách Phú Lâm
- Address evidence: 507 Nguyễn Văn Linh, P. Phú Lâm, TP Tuy Hòa, Phú Yên (vexe24h/other sources in code comments)
- Layout evidence: partial_photos_plus_osm_bbox+osm_service_roads+osm_station_feature+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W1472940794 Phu Yen bus station (cách anchor 5.0 m)
- Bus-station features: [{'osm': 'W1472940794', 'name': 'Phu Yen bus station', 'lat': 13.0411323, 'lon': 109.3118952, 'dist_m': 5.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 2
- Mapped entrances: 0
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [VinWonders - Ben xe Nam Tuy Hoa](https://vinwonders.com/vi/wonderpedia/news/ben-xe-nam-tuy-hoa-dia-chi-so-dien-thoai-cac-nha-xe/) — secondary — address/overview text; not layout blueprint
- [vexe24h - Ben xe Nam Tuy Hoa](https://vexe24h.vn/ben-xe-nam-tuy-hoa/) — secondary — address + route listing
- [XeThienTri - Bến xe Nam Tuy Hòa (photos/article)](https://xethientri.com/ben-xe-nam-tuy-hoa-cua-ngo-giao-thong-quan-trong-phu-yen/) — web-article-photo — Has photos (yard/terminal/gate area) and address 507 Nguyen Van Linh Phu Lam; useful for qualitative layout, not metric.
- [Vinpearl - Bến xe Nam Tuy Hòa](https://vinpearl.com/vi/ben-xe-nam-tuy-hoa-phu-yen-daklak) — web-article — Address 507 Nguyễn Văn Linh, Phú Yên, Đắk Lắk (old Phú Lâm, Phú Yên); confirms context.
- [https://baophuyen.vn/82/76140/doi-ten-ben-xe-lien-tinh-va-ben-xe-phu-lam.html](https://baophuyen.vn/82/76140/doi-ten-ben-xe-lien-tinh-va-ben-xe-phu-lam.html) — web/OSM ref

## Verified
- OSM way 1472940794 Phu Yen bus station (coords match).
- Project has coordinates/name/address candidate; station exists as named POI in sources.
- OSM footprint estimate: bbox 125.12x118.49m, area ~7986.5m2, ratio 1.056 (OSM way polygon, equirectangular approx).
- Web area claim(s): [8250] m2 (see sources).
- Web photo article exists (XeThienTri) showing yard/terminal/gate context; qualitative only, no metric plan.
- OSM way 1472940794 tagged amenity=bus_station, tên 'Phu Yen bus station', cách anchor ~5 m (Nguyễn Văn Linh).
- OSM polygon W1472940794 đo được ~125,1 x 119,3 m, diện tích ~8.043 m2 — nhỏ hơn đáng kể so với hình chữ nhật project 190x140 m (26.600 m2).
- Nguồn du lịch gọi bến là 'Bến xe Phú Lâm' (phường Phú Lâm, Tuy Hòa); mô tả có quầy vé, phòng chờ, bãi đỗ cho xe liên tỉnh + xe buýt nội tỉnh + xe trung chuyển (xethientri.com, 2025 — bài giới thiệu, không phải hồ sơ kỹ thuật).

## Unverified / needs field confirmation
- Land boundary
- Gate positions/count
- Internal road layout
- Bus bay orientation from aerial
- Terminal/depot building footprint
- Canopy positions

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Keep current footprint only as placeholder; must confirm gate/yard geometry via satellite/street imagery before rebuild.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 100 anh; tai 6 anh gan nhat, mo ta vision 3 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
### expand/nam_tuy_hoa_970008445062279.jpg (~286.9 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

1) **Công trình chính và môi trường:** Ảnh chụp một con đường nhựa trải dài, hai bên là cánh đồng trống (có vẻ đã thu hoạch) và dãy núi xa. Không thấy công trình chính của bến xe nào trong khung hình.
2) **Cổng vào/ra hoặc lối xe:** Không thấy cổng vào, ra hay lối xe riêng của bến xe.
3) **Biển hiệu/chữ đọc được:** Có một vài tấm biển quảng cáo lớn ở xa nhưng chữ **không đọc được** do khoảng cách xa.
4) **Xe khách đỗ/chạy:** Có một chiếc xe khách màu trắng đang chạy trên đường (thấy rõ ở ảnh 4), không thấy bãi đỗ xe nào.
5) **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách.

**Kết luận:** Đây **không phải** chính bến xe, mà chỉ là **đường/phố gần bến** (đường công cộng chạy qua khu vực nông thôn/núi non gần đó).

### expand/nam_tuy_hoa_1429256735172618.jpg (~287.0 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ trên xe đang di chuyển trên một con đường nhựa trải dài, hai bên là đất trống và ruộng đồng, phía xa là dãy núi.
*   **Cổng vào/ra bến xe:** Không thấy cổng vào, ra hay lối xe của bến xe trong khung hình.
*   **Biển hiệu/chữ:** Có các tấm biển quảng cáo lớn ở xa nhưng chữ **không đọc được**.
*   **Xe khách/Bãi đỗ:** Không thấy xe khách hay bãi đỗ xe; chỉ có một chiếc xe tải nhỏ đang chạy ở phía xa.
*   **Dấu hiệu bến xe:** Không có nhà chờ, quầy vé hay biển hiệu nào cho thấy đây là bến xe.
*   **Kết luận:** Đây là **đường/phố gần bến**, không phải khu vực bên trong bến xe Nam Tuy Hòa.

### expand/nam_tuy_hoa_1357529988856834.jpg (~288.0 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ trên xe đang di chuyển trên một con đường nhựa trải dài, hai bên là cánh đồng trống và xa xa là dãy núi. Không thấy công trình bến xe nào nổi bật trong khung hình.
*   **Cổng vào/ra hoặc lối xe:** Không thấy cổng bến xe hay lối ra vào đặc thù nào trong ảnh.
*   **Biển hiệu/chữ:** Có một vài tấm biển quảng cáo lớn ở phía xa bên trái, tuy nhiên do khoảng cách xa nên **không đọc được** nội dung.
*   **Xe khách và bãi đỗ:** Chỉ thấy một chiếc xe khách màu trắng đang chạy trên đường (hình 1 và 4), không có bãi đỗ xe hay xe khách nào đang dừng đỗ.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay bất kỳ dấu hiệu nào của hoạt động đón trả khách.

**Kết luận:** Đây **không phải** cảnh quay bên trong bến xe, mà là cảnh quay từ một con đường lớn (có thể là quốc lộ) đi ngang qua khu vực gần bến xe Nam Tuy Hòa.



===== nha_trang =====

# Bến xe Nha Trang (nha_trang)

- Classification: **C** (confidence 0.62)
- Project coords: 12.288685, 109.190585
- Project size: 240.0 x 170.0m, bays=24 (ratio 1.412)
- OSM measured bbox: 128.0 x 92.88 m (ratio 1.378), area ~8467.1 m2 [equirectangular approx, not survey-grade]
- Web area claims: 8467 (Bắc station OSM bbox area; previous 12,000 claim was for Nam station)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W162811418 (Bến Xe Bắc Nha Trang): 128.0 x 92.88 m, ~8467.1 m2
  - So với claim web 12000 m2: tỉ lệ polygon/claim = 0.71
  - So với hình chữ nhật project 240.0x170.0 = 40800 m2: polygon lớn nhất = 8467.1 m2 (tỉ lệ 0.21)
- Official/name candidates: Bến xe phía Nam Nha Trang, Bến xe phía Bắc Nha Trang, Bến xe khách Nha Trang
- Address evidence: Phía Nam: 58 đường 23/10, TP Nha Trang, Khánh Hòa (vexe24h). | Phía Bắc: 01 đường 2/4, Vĩnh Hòa, Nha Trang (public listings).
- Size/ratio note: Không có polygon OSM trong pass. Web claim 12.000m2 cho "bến phía Nam" (vexe24h) nhưng identity game node chưa chốt Bắc/Nam.
- Layout evidence: partial_osm_bbox_plus_gate_cues+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W162811418 Bến Xe Bắc Nha Trang (cách anchor 12.3 m)
- Bus-station features: [{'osm': 'W162811418', 'name': 'Bến Xe Bắc Nha Trang', 'lat': 12.2887127, 'lon': 109.1904757, 'dist_m': 12.3}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 7
- Mapped entrances: 0

## Mapillary street-level evidence
- 6 ảnh đã tải / 67 ảnh vùng; gần nhất ~60.3 m; ngày 2025-03-10.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 336), ('nature--vegetation', 212), ('nature--sky', 117), ('construction--structure--building', 107), ('construction--flat--road', 34), ('construction--flat--sidewalk', 26)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `nha_trang_1547190716546553.jpg`: 1901
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/nha_trang_1547190716546553.jpg`
- `sources/mapillary/nha_trang_1446932996823083.jpg`
- `sources/mapillary/nha_trang_2077043526423927.jpg`
- `sources/mapillary/nha_trang_731648169825626.jpg`
- `sources/mapillary/nha_trang_1292819102892405.jpg`
- `sources/mapillary/nha_trang_1411905880604945.jpg`

## Sources
- [vexe24h - Ben xe Phia Nam Nha Trang](https://vexe24h.vn/ben-xe-phia-nam-nha-trang/) — secondary — address 58 23/10; states ~12000m2, >300 coaches/day; near rail/sea/QL1C
- [vexe24h - Ben xe Phia Bac Nha Trang](https://vexe24h.vn/ben-xe-phia-bac-nha-trang/) — secondary — address 01 đường 2/4
- [Bến xe Bắc Nha Trang - Vexere (address)](https://vexere.com/vi-VN/ben-xe-phia-bac-nha-trang) — web-directory — Address listed as 1 Điện Biên Phủ, Nha Trang, Khánh Hòa (old). Confirms Bắc Nha Trang identity/coords context.
- [PTH VINA - Hệ thống giữ xe Bến xe Bắc Nha Trang](https://barriertudongthongminh.com/he-thong-giu-xe-ben-xe-bac-nha-trang-14892.html) — web-project-case — Describes gate lanes (2 motorbike lanes, car/bus lanes), barriers/cameras/RFID/UHF/LED; useful for gate/access control layout cues, not full site plan.

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~60.3m, captured 2025-03-10).
- OSM way 162811418 Bến Xe Bắc Nha Trang at same coords as project node. Identity is likely Bắc Nha Trang / FUTA-linked terminal, not "phía Nam".
- There are multiple major bus stations in Nha Trang (north/south naming exists).
- Web area claim(s): [12000] m2 (see sources).
- Access-control case study indicates separated motorbike/car-bus gate lanes at Bắc Nha Trang (layout cue only).
- OSM way 162811418 'Bến Xe Bắc Nha Trang' cách anchor ~12,3 m; 7 đoạn highway=service trong 280 m.

## Unverified / needs field confirmation
- Which station the game node represents
- Exact footprint/gates/internal circulation
- Whether layout should be north or south terminal
- Size/ratio note: Project coords/name point to Bắc Nha Trang (way 162811418) not the South station on 23/10. Web claim 12.000m2 was for phía Nam (different station). Must not reuse south-station layout/size for this node.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Do NOT claim 90%. Resolve identity conflict first (north vs south) using map imagery + local official source.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/nha_trang_1547190716546553.jpg` (cach ben ~60.3 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dựa trên các hình ảnh được cung cấp (bao gồm cả ảnh tổng thể và ảnh phóng to chi tiết), dưới là mô tả chi tiết:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Thời điểm chụp là ban đêm, đường phố có nhiều đèn đường và đèn hiệu.
*   Nổi bật nhất là một tòa nhà cao tầng màu trắng (nhiều tầng) nằm ở phía trước bên phải.
*   Bên phải đường là dãy nhà thấp tầng (nhà dân dụng hoặc mặt bằng kinh doanh) với mái hiên che.
*   Có nhiều cây xanh (cây cọ/cây cảnh) trồng dọc vỉa hè.
*   Hệ thống dây điện chằng chịt trên không.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
*   Không rõ: Trong khung hình không thấy rõ cổng rào hay lối vào riêng biệt của một bến xe khách.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
*   Trên nóc tòa nhà cao tầng: **"HOTEL 1901"** (chữ "HOTEL" màu vàng, số "1901" màu đỏ).
*   Các biển hiệu khác dọc đường: không đọc được (do mờ và ánh sáng ban đêm).

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hay xe buýt.
*   Trung tâm ảnh: Một chiếc ô tô con màu trắng (dạng SUV) đang chạy phía trước, đèn hậu đỏ đang bật.
*   Bên trái: Một chiếc ô tô màu xanh dương (có vẻ là xe bán tải hoặc SUV) đang chạy.
*   Dọc vỉa hè bên phải: Có một số xe máy đang để/đỗ.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không rõ: Không thấy nhà chờ, quầy vé hay các vạch kẻ đường dành riêng cho luồng đón/trả khách của bến xe.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== ninh_hoa =====

# Bến xe Ninh Hòa (ninh_hoa)

- Classification: **C** (confidence 0.35)
- Project coords: 12.476838, 109.129042
- Project size: 180.0 x 130.0m, bays=14 (ratio 1.385)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Ninh Hòa
- Address evidence: Nominatim: Bến xe Ninh Hoà, Quốc lộ 1, Phường Hòa Thắng, Khánh Hòa (coords match project).
- Size/ratio note: Nominatim match tên/coords; Overpass không trả polygon trong bán kính test.
- Layout evidence: mapillary_bus_detected+osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 2
- Mapped entrances: 0
- Landuse nearby: ['quarry', 'residential']

## Mapillary street-level evidence
- 4 ảnh đã tải / 14 ảnh vùng; gần nhất ~9.8 m; ngày 2025-06-01.
- Mapillary CV: `object--vehicle--bus` xuất hiện 1 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 640), ('construction--structure--building', 139), ('object--wire-group', 130), ('nature--sky', 96), ('nature--vegetation', 88), ('void--static', 71)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `ninh_hoa_1435629534548479.jpg`: GARAGE -010 | KHItM
  - `ninh_hoa_1236231378000057.jpg`: KHIÉM
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/ninh_hoa_1838608413537764.jpg`
- `sources/mapillary/ninh_hoa_1215997669975192.jpg`
- `sources/mapillary/ninh_hoa_1435629534548479.jpg`
- `sources/mapillary/ninh_hoa_1236231378000057.jpg`

## Sources
- [Nominatim result](https://nominatim.openstreetmap.org/) — osm — name/address match

## Verified
- Mapillary street-level imagery available (4 downloaded, nearest ~9.8m, captured 2025-06-01).
- OSM/Nominatim station name+coords match project.

## Unverified / needs field confirmation
- Boundary/gates/layout/bays.
- Size/ratio note: Nominatim match tên/coords; Overpass không trả polygon trong bán kính test.
- OSM layout query 280 m quanh anchor KHÔNG trả về amenity=bus_station nào (chỉ 2 service road + landuse quarry), dù Nominatim trước đó khớp tên 'Bến xe Ninh Hoà'. Cần xác minh lại vị trí bến thực tế.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use OSM anchor + satellite trace.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/ninh_hoa_1838608413537764.jpg` (cach ben ~9.8 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả các chi tiết quan sát được từ bộ ảnh:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
- Ảnh chụp từ trên xe đang di chuyển trên một con đường lớn (có dải phân cách bê tông và lan can sắt ở giữa).
- Bên phải đường là khu vực tập trung các công trình thương mại, nhà xưởng và trạm xăng.
- Có hàng rào sắt màu trắng bao quanh các khu đất bên phải.
- Nhiều dây điện và cột điện chạy dọc theo hai bên đường.
- Thời tiết trời quang, nhiều mây trắng.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
- Có các lối ra vào từ các khu đất bên phải ra đường chính (khu vực trạm xăng và các nhà hàng).
- Không quan sát thấy cổng chính của bến xe khách trong các khung hình này.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
- Biển báo đường: "H1", "147".
- Biển hiệu trạm xăng: "PETROLIMEX", "PETRO".
- Biển hiệu nhà hàng: "KENG", "BÚN BÒ HUẾ", "BÚN BÒ HUẾ KENG".
- Biển hiệu khác: "ĐÀO TẠO", "ĐÀO TẠO LÁI XE", "ĐÀO TẠO LÁI XE Ô TÔ", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG B", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG C", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG D", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG E", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG F", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG G", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG H", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG I", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG J", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG K", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG L", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG M", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG N", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG O", "ĐÀO TẠO LÁ

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== phan_rang =====

# Bến xe Phan Rang (phan_rang)

- Classification: **C** (confidence 0.55)
- Project coords: 11.586036, 108.986448
- Project size: 220.0 x 150.0m, bays=20 (ratio 1.467)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: [620]
- Official/name candidates: Bến xe Phan Rang cũ (closed 2013), Bến xe khách Ninh Thuận mới (opened 2013)
- Address evidence: RESOLVED — OSM node 6678202185 at "52 Lê Duẩn, P. Đài Sơn" = NEW station (opened 2013, 20,900m², standard type 1). Old station at "23 Thống Nhất, P. Đài Sơn" (620m², closed 2013). Web 620m² claim was for OLD station.
- Size/ratio note: NEW station = 20,900m² (official). OSM has no polygon. Project 220×150m = 33,000m² — oversize but within reasonable range for type-1 station.
- Layout evidence: osm_station_feature (no polygon)
- Layout đủ 90%? **no** — no OSM polygon, no satellite trace yet

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N6678202185 Bến xe khách Ninh Thuận (cách anchor 0.1 m)
- Bus-station features: [{'osm': 'N6678202185', 'name': 'Bến xe khách Ninh Thuận', 'lat': 11.5860355, 'lon': 108.9864476, 'dist_m': 0.1}, {'osm': 'N14427743882', 'name': 'Hien An', 'lat': 11.5842063, 'lon': 108.985051, 'dist_m': 254.4}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 0
- Mapped entrances: 0
- public_transport=station: ['Bến xe khách Ninh Thuận', 'Hien An']
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM Nominatim result](https://nominatim.openstreetmap.org/) — osm — Bến xe khách Ninh Thuận, 52 Lê Duẩn
- [VinWonders Phan Rang station](https://vinwonders.com/vi/wonderpedia/news/ben-xe-phan-rang/) — secondary — 52 Le Duan; ~620m2; 2 floors; >20 ticket counters; >90 operators
- [vexe24h Phan Rang](https://vexe24h.vn/ben-xe-phan-rang/) — secondary — conflicting address 23 Thong Nhat
- [Bến xe Phan Rang – thông tin chi tiết](https://ivexe.vn/ve-xe-khach/ben-xe/phan-rang/) — web article — 620 m2 + mô tả bố trí định tính; số liệu không kiểm chứng độc lập.

## Verified
- Project coordinates align with OSM/Nominatim station point (52 Le Duan).
- Likely small/medium station footprint (~620m2 reported by secondary source).
- Web area claim(s): [620] m2 (see sources).
- Web (ivexe.vn) mô tả: tổng diện tích 620 m2, nhà 2 tầng, bãi đỗ phân làn, luồng đón-trả tách biệt; địa chỉ 52 QL1A, P. Đài Sơn — khớp OSM node 6678202185 đã xác minh trước đó (chưa đo được polygon).

## Unverified / needs field confirmation
- Actual boundary polygon
- Gate/entry-exit
- Parking bay layout/orientation
- Whether 23 Thong Nhat refers to another office/old location
- Size/ratio note: OSM node 6678202185 khớp coords; không có way polygon => không đo bbox/area từ OSM. Web claim 620m2 (VinWonders, secondary) có vẻ nhỏ bất thường so với bến tỉnh - cần xác minh.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use OSM point as anchor; obtain aerial/satellite for boundary and bay layout before geometry rebuild.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 100 anh; tai 6 anh gan nhat, mo ta vision 1 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
### expand/phan_rang_1246342699808641.jpg (~227.0 m)

Dưới đây là mô tả các chi tiết quan sát được từ ảnh:

*   **Công trình chính và môi trường:** Ảnh chụp từ đường công cộng, không phải bên trong bến xe. Xung quanh là đường nhựa, vỉa hè đất, cây xanh và các công trình phụ trợ (nhà kho, trạm xăng) nằm cách xa khu vực chính.
*   **Cổng vào/ra:** Không thấy cổng chính hay lối xe ra vào của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:** Biển hiệu lớn màu đỏ ghi "5G CUỘC SỐNG MỚI XĂNG DẦU QUỐC TẾ" (trạm xăng). Biển nhỏ hơn ghi "XE TẢI TRỌNG TẢI". Biển hiệu của bến xe không rõ.
*   **Xe khách đỗ/chạy:** Có một xe khách màu trắng (loại 16-29 chỗ) đang chạy trên đường. Có một xe tải lớn màu xanh dương (thương hiệu FAW) đang chạy. Không thấy bãi đỗ xe khách.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách của bến xe.
### expand/phan_rang_1077955857630061.jpg (~226.9 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Môi trường xung quanh:** Ảnh chụp từ một con đường nhựa hai chiều, hai bên là các nhà xưởng, bãi đất trống và cây xanh. Bầu trời nhiều mây.
*   **Cổng vào/ra bến xe:** Không nhìn thấy cổng chính hay lối xe chuyên dụng của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:**
    *   Biển lớn màu xanh: "VẬN TẢI MINH TÚ", "XUẤT VẬN CHUYỂN HÀNG ĐỎ", "KÝ GỬI HÀNG HÓA 24/7 TỈNH - XÃ", "ĐIỂM TRUNG CHUYỂN HÀNG ĐỎ", "THUÊ XE TẢI - PHÍ NHỎ VÀ CÁC TỈNH LÂN CẬN", "ĐỊA CHỈ: ĐƯỜNG PHAN RANG - THÁP CHÀM".
    *   Biển đỏ: "5G", "ĐỨC MINH", "XĂNG DẦU XE GẮT".
    *   Biển vàng: "CH RANG".
    *   Biển báo giao thông: "19:00 - 05:00" (kèm biểu tượng cấm dừng đỗ).
*   **Phương tiện:** Có xe tải lớn màu xanh, xe tải nhỏ, xe khách trắng và xe máy đang lưu thông trên đường.
*   **Dấu hiệu bến xe:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách đặc thù. **Kết luận:** Đây là con đường (có thể là đường Phan Rang - Tháp Chàm) chạy ngang qua hoặc gần khu vực bến xe, không phải bên trong bến.
### expand/phan_rang_1005943988081071.jpg (~227.3 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ đường công cộng, phía bên phải là một khu đất trống rộng, nền đất cát có vũng nước đọng và cây xanh. Phía sau khu đất là một công trình lớn có mái tôn và khung thép (có thể là nhà ga hoặc kho bãi).
*   **Cổng vào/ra:** Có thể thấy một hàng rào cổng sắt màu trắng chạy dọc theo ranh giới khu đất bên phải, nhưng không rõ lối xe ra vào chính của bến.
*   **Biển hiệu/chữ đọc được:** Biển quảng cáo lớn màu đỏ ghi "VIETTEL 5G", "CHUỘC SÓNG MỚI", "XĂNG DẦU QUỐC TẾ". Biển màu xanh lá cây ghi "XĂNG DẦU QUỐC TẾ". Biển màu đen ghi "XE VAN CARGO".
*   **Xe khách và xe tải:** Một xe tải thùng màu xanh dương (mác Hino) đang chạy trên đường. Phía sau xe tải là một xe khách màu trắng - xanh lá cây. Các xe đang di chuyển trên đường nhựa, không thấy bãi đỗ xe riêng biệt.
*   **Dấu hiệu bến xe:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách rõ ràng. **Kết luận:** Đây là con đường chạy ngang qua khu vực bến xe (hoặc khu đất liền kề), không phải bên trong bến xe.


## OSM verification (2026-12-11)
- bus_station node 6678202185 at 11.5860,108.9864 = Bến xe khách Ninh Thuận, 52 Lê Duẩn, Phường Bảo An, Phan Rang — Tháp Chàm. Matches Phase 3 resolved identity (new station 20,900 m²). Confirmed.


===== phan_ri =====

# Bến xe Phan Rí (phan_ri)

- Classification: **C** (confidence 0.45)
- Project coords: 11.173608, 108.568049
- Project size: 140.0 x 100.0m, bays=10 (ratio 1.4)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Phan Rí, Bến xe Phan Rí Cửa
- Address evidence: vexe24h has Phan Rí Cửa page (URL seen), but details not extracted.
- Size/ratio note: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" match coords. Không polygon.
- Layout evidence: osm_service_roads+osm_station_feature
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N1613898132 Bến Xe Khách Phan Rí Cửa (cách anchor 0.0 m)
- Bus-station features: [{'osm': 'N1613898132', 'name': 'Bến Xe Khách Phan Rí Cửa', 'lat': 11.1736079, 'lon': 108.5680489, 'dist_m': 0.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 18
- Mapped entrances: 0

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass/OSM API lookup](https://www.openstreetmap.org/) — osm — Queried by project coords; matched element recorded.
- [vexe24h Phan Ri Cua](https://vexe24h.vn/ben-xe-phan-ri-cua/) — secondary — needs extraction
- [https://www.openstreetmap.org/node/1613898132](https://www.openstreetmap.org/node/1613898132) — web/OSM ref

## Verified
- OSM node 1613898132 Bến Xe Khách Phan Rí Cửa (coords match).
- Possible related station name exists (Phan Ri Cua).
- OSM node 1613898132 'Bến Xe Khách Phan Rí Cửa' (amenity=bus_station) nằm đúng anchor (đường Cao Thắng, Phan Rí Cửa).

## Unverified / needs field confirmation
- Whether project node is same station; layout.
- Size/ratio note: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" match coords. Không polygon.
- Địa chỉ web ghi 'Số 2 Lý Thường Kiệt, Phan Rí Cửa' trong khi OSM ghi đường Cao Thắng — cần xác minh địa chỉ/cổng thực tế.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve identity and anchor with OSM/imagery.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 0 anh; tai 0 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).


===== phan_thiet =====

# Bến xe Phan Thiết (phan_thiet)

- Classification: **C** (confidence 0.58)
- Project coords: 10.939661, 108.102923
- Project size: 220.0 x 150.0m, bays=20 (ratio 1.467)
- OSM measured bbox: 121.84 x 150.19 m (ratio 1.233), area ~9966.3 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W261183242 (unnamed): 121.84 x 150.19 m, ~9966.3 m2
  - W671959431 (Bến Xe Khách Bình Thuận, Phan Thiết): 50.43 x 42.89 m, ~943.4 m2
  - So với hình chữ nhật project 220.0x150.0 = 33000 m2: polygon lớn nhất = 9966.3 m2 (tỉ lệ 0.3)
- Official/name candidates: Bến xe Phan Thiết, Bến xe khách Phan Thiết
- Address evidence: vexe24h: Trần Quý Cáp, P. Đức Long, Phan Thiết, Bình Thuận.
- Size/ratio note: OSM có 2 way gần coords: way 671959431 "Bến Xe Khách Bình Thuận, Phan Thiết" bbox 50.43x42.89m area 943.4m2 (rất nhỏ, có thể chỉ tòa/quầy) và way 261183242 (không tên) bbox 121.84x150.19m area 9966.3m2. CHƯA chốt way nào là ranh bến đầy đủ.
- Layout evidence: mapillary_bus_detected+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W671959431 Bến Xe Khách Bình Thuận, Phan Thiết (cách anchor 3.4 m)
- Bus-station features: [{'osm': 'W261183242', 'name': None, 'lat': 10.9395628, 'lon': 108.1027989, 'dist_m': 17.4}, {'osm': 'W671959431', 'name': 'Bến Xe Khách Bình Thuận, Phan Thiết', 'lat': 10.9396351, 'lon': 108.1029065, 'dist_m': 3.4}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 15
- Mapped entrances: 0
- Named buildings: ['Khách sạn TTC Palace', 'Bến Xe Khách Bình Thuận, Phan Thiết']
- public_transport=station: ['W261183242', 'Bến Xe Khách Bình Thuận, Phan Thiết']

## Mapillary street-level evidence
- 6 ảnh đã tải / 32 ảnh vùng; gần nhất ~50.5 m; ngày 2024-07-13.
- Mapillary CV: `object--vehicle--bus` xuất hiện 7 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1633), ('construction--structure--building', 330), ('object--wire-group', 171), ('nature--vegetation', 148), ('nature--sky', 120), ('void--static', 114)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `phan_thiet_346252888528055.jpg`: MASSAGE
  - `phan_thiet_7791752440879764.jpg`: Whdl/\g/
  - `phan_thiet_828055122612171.jpg`: Eng Ii | • English | THC | 1.1 | $1. | M? & Em Bé | concun6
  - `phan_thiet_1414328839256099.jpg`: N/ YOKOHAMA | SOBEK
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/phan_thiet_956713589529739.jpg`
- `sources/mapillary/phan_thiet_478845011509570.jpg`
- `sources/mapillary/phan_thiet_346252888528055.jpg`
- `sources/mapillary/phan_thiet_7791752440879764.jpg`
- `sources/mapillary/phan_thiet_828055122612171.jpg`
- `sources/mapillary/phan_thiet_1414328839256099.jpg`

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [vexe24h Phan Thiet](https://vexe24h.vn/ben-xe-phan-thiet/) — secondary — address and long-running major station in province
- [Dự án Bến xe trung tâm TP. Phan Thiết: Kêu gọi đầu tư theo hình thức BOT](https://baolamdong.vn/du-an-ben-xe-trung-tam-tp-phan-thiet-keu-goi-dau-tu-theo-hinh-thuc-bot-336353.html) — news — diện tích quy hoạch 2,7–3 ha tại Phong Nẫm; không phải bến hiện hữu.

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~50.5m, captured 2024-07-13).
- OSM way 671959431 Bến Xe Khách Bình Thuận, Phan Thiết (coords match).
- Name/address candidate from secondary source.
- OSM footprint estimate: bbox 121.84x150.19m, area ~9966.3m2, ratio 1.233 (OSM way polygon, equirectangular approx).
- OSM: way 671959431 'Bến Xe Khách Bình Thuận, Phan Thiết' (building=yes, amenity=bus_station) cách anchor ~3,4 m; way 261183242 là khu bến chưa đặt tên cách ~17 m. 15 đoạn highway=service trong 280 m.
- Quy hoạch bến xe trung tâm Phan Thiết mới tại xã Phong Nẫm: ~2,7–3 ha, giáp QL1A và Lê Duẩn (báo Lâm Đồng, 2021) — đây là dự án quy hoạch, KHÔNG phải bến hiện tại trong game.

## Unverified / needs field confirmation
- Boundary/gates/internal circulation/bay layout/depots.
- Size/ratio note: OSM có 2 way gần coords: way 671959431 "Bến Xe Khách Bình Thuận, Phan Thiết" bbox 50.43x42.89m area 943.4m2 (rất nhỏ, có thể chỉ tòa/quầy) và way 261183242 (không tên) bbox 121.84x150.19m area 9966.3m2. CHƯA chốt way nào là ranh bến đầy đủ.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Need OSM way + satellite trace; current generic yard likely not evidence-based.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/phan_thiet_956713589529739.jpg` (cach ben ~50.5 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dựa trên các hình ảnh được cung cấp, dưới đây là mô tả chi tiết:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Bên trái: Tòa nhà lớn màu trắng có mái vòm màu xanh dương đặc trưng (có chữ "PALACE KHÁCH SẠN THUẬN" trên nóc).
*   Bên phải: Nhà điều hành nhỏ màu trắng, mái bằng, có hàng rào sắt và cây xanh bao quanh.
*   Xa hơn bên phải: Tòa nhà văn phòng màu trắng có logo "TTO english".
*   Môi trường: Đường nhựa rộng, trời nhiều mây, có nhiều cột điện và dây điện chằng chịt.

**2) Cổng vào/ra, lối xe ra vào bến**
*   Bên phải: Có cổng sắt màu trắng (đang mở) và một thanh chắn cổng tự động (sọc trắng đỏ) đang ở vị trí hạ xuống.
*   Bên trái: Có một cổng sắt màu trắng khác, phía sau là khu vực trông giữ xe.

**3) Biển hiệu/chữ đọc được**
*   Biển hiệu lớn màu xanh lá cây bên phải:
    *   "CTY TNHH VẬN TẢI HÀNH KHÁCH & HÀNG HÓA"
    *   "TRUNG NGÃ"
    *   "CHẠP TUYẾN: HÀ NỘI - THÁI NGUYÊN - TP HÀ GIANG - HÀ GIANG"
    *   "ĐIỂM ĐÓN KHÁCH: ĐƯỜNG LÊ ĐỨC THỌ - ĐƯỜNG LÊ ĐỨC THỌ - ĐƯỜNG LÊ ĐỨC THỌ" (chữ nhỏ dưới cùng, có thể là tên các tuyến đường cụ thể nhưng hơi mờ).
*   Biển chỉ dẫn đường màu xanh dương (bên trái):
    *   "QUẢNG NINH"
    *   "HỒ ĐẮC BÌ"
    *   "THANH HÓA"
    *   "TP HÀ NỘI"
*   Biển hiệu quán ăn (bên trái): "TRÁI CÂY BỐN MÙA", "BÚN BÒ HUẾ", "BÚN BÒ BÀ NÀ".
*   Biển hiệu tòa nhà (bên trái): "PALACE KHÁCH SẠN THUẬN".
*   Biển hiệu tòa nhà (xa bên phải): "TTO english".

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Bên trái: Một xe tải nhỏ màu xanh dương đang đỗ sát mép đường.
*   Xa hơn bên trái: Một xe khách (bus) màu trắng/xanh lá đang chạy trên đường.
*   Xa hơn bên trái: Một vài ô tô con (màu đỏ, màu trắng) đang đỗ hoặc chạy.
*   Nhiều xe

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== song_cau =====

# Bến xe Sông Cầu (song_cau)

- Classification: **C** (confidence 0.5)
- Project coords: 13.46011, 109.208427
- Project size: 140.0 x 100.0m, bays=10 (ratio 1.4)
- OSM measured bbox: 276.16 x 150.43 m (ratio 1.836), area ~24436.3 m2 [equirectangular approx, not survey-grade]
- Web area claims: (không thấy số m2 rõ)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W1309995036 (Bến xe Thị xã Sông Cầu): 276.16 x 150.43 m, ~24436.3 m2
  - So với hình chữ nhật project 140.0x100.0 = 14000 m2: polygon lớn nhất = 24436.3 m2 (tỉ lệ 1.75)
- Official/name candidates: Bến xe Sông Cầu
- Address evidence: vexe24h: Sông Cầu, Tx. Sông Cầu, Phú Yên (vague).
- Size/ratio note: OSM way 1309995036 bbox 276.16x150.43m area 24436.3m2 (polygon).
- Layout evidence: osm_gates+osm_service_roads+osm_station_feature+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W1309995036 Bến xe Thị xã Sông Cầu (cách anchor 9.9 m)
- Bus-station features: [{'osm': 'W1309995036', 'name': 'Bến xe Thị xã Sông Cầu', 'lat': 13.4601594, 'lon': 109.2085031, 'dist_m': 9.9}]
- Gates on OSM: **2**
  - N12128947646: ~81.6 m, phía E (bearing 66.8°), access=None
  - N12128947645: ~92.7 m, phía W (bearing 314.7°), access=None
- Parking polygons: 0
- Gates nằm trong polygon bến: 0 (các gate tìm thấy nằm ngoài polygon bến — có thể là cổng đường/hàng xóm, chưa chốt là cổng bến).
- Service roads (highway=service): 1
- Mapped entrances: 0
- public_transport=station: ['Bến xe Thị xã Sông Cầu']
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass/OSM API lookup](https://www.openstreetmap.org/) — osm — Queried by project coords; matched element recorded.
- [vexe24h Song Cau](https://vexe24h.vn/ben-xe-song-cau/) — secondary — vague address only
- [Bến xe Sông Cầu – VeXeRe](https://vexere.com/vi-VN/ben-xe-song-cau) — web — địa chỉ đường 1/4, quy mô 25.000 m2, bến loại 2.
- [Địa chỉ tất cả các bến xe Phú Yên](https://tuyhoago.com/dia-chi-ben-xe-phu-yen/) — web — bến hoạt động 2018, 25.000 m2, các khu chức năng.

## Verified
- OSM way 1309995036 Bến xe Thị xã Sông Cầu (coords match).
- Name exists in secondary source.
- OSM footprint estimate: bbox 276.16x150.43m, area ~24436.3m2, ratio 1.836 (OSM way polygon, equirectangular approx).
- OSM way 1309995036 'Bến xe Thị xã Sông Cầu' (amenity=bus_station) + 2 node barrier=gate trong 280 m (cách anchor ~9,9 m tới tâm bến).
- OSM polygon W1309995036 đo được ~276,2 x 151,5 m, diện tích ~24.609 m2 — khớp claim web ~25.000 m2.
- Nguồn du lịch: bến xe loại 2, diện tích ~25.000 m2, đưa vào hoạt động 2018, có bãi đỗ, phòng chờ, khu đón trả, vệ sinh, cây xanh (vexere.com + tuyhoago.com — số liệu web, chưa đo độc lập).
- Point-in-polygon: 2 gate N12128947646/N12128947645 nằm NGOÀI polygon W1309995036 (cách 81,6 và 92,7 m từ tâm bến) — có thể là cổng đường ven, chưa chốt là cổng bến.

## Unverified / needs field confirmation
- Exact address
- Boundary/layout/gates/bays
- Size/ratio note: OSM way 1309995036 bbox 276.16x150.43m area 24436.3m2 (polygon).

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Needs map imagery and local confirmation.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 93 anh; tai 6 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).
### expand/song_cau_938342585517849.jpg (~193.9 m)

Dưới đây là mô tả dựa trên các hình ảnh được cung cấp:

*   **Công trình chính và môi trường:** Ảnh chụp từ trong xe đang di chuyển trên một con đường nhựa ướt (sau mưa), hai bên là cây xanh rậm rạp và một vài công trình nhà dân thấp tầng; không thấy rõ công trình chính của bến xe trong khung hình.
*   **Cổng vào/ra hoặc lối xe:** Không thấy cổng vào/ra hay lối xe riêng của bến xe trong các góc chụp này.
*   **Biển hiệu/chữ đọc được:** Có một biển hiệu màu vàng phía bên phải đường ghi chữ "SAU SŨ" (phần chữ nhỏ bên dưới không rõ); biển hiệu khác bên trái đường không đọc được.
*   **Xe khách đỗ/chạy:** Không thấy xe khách nào; chỉ thấy một xe tải nhỏ (màu xanh dương, phủ bạt đen, biển số 77H-02.53) đang chạy phía trước cùng chiều.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách nào; đây chỉ là đường công cộng đi ngang qua khu vực gần bến.

### expand/song_cau_1320271396802574.jpg (~194.2 m)

Dưới đây là mô tả các chi tiết quan sát được từ ảnh:

*   **Công trình chính và môi trường:** Ảnh chụp từ trong xe đang di chuyển trên một con đường nhựa ướt sau cơn mưa, hai bên đường là cây cối rậm rạp, nhà dân và các công trình phụ nhỏ.
*   **Cổng vào/ra bến xe:** Không thấy cổng chính hay lối xe chuyên dụng của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:** Biển hiệu màu vàng bên phải đường ghi "SÀI GÒN"; biển số xe tải phía trước ghi "72H-008.59".
*   **Xe khách và bãi đỗ:** Có một xe tải thùng màu xanh dương đang chạy phía trước và một xe đầu kéo rơ-moóc màu xám đang đỗ bên phải đường.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón trả khách; đây chỉ là đoạn đường công cộng gần bến xe.

### expand/song_cau_1445706383557134.jpg (~193.9 m)

Dưới đây là mô tả các chi tiết quan sát được trong ảnh:

*   **Công trình chính và môi trường:** Ảnh chụp từ trong xe nhìn ra đường nhựa ướt sau cơn mưa, trời nhiều mây. Hai bên đường là cây xanh rậm rạp và các công trình nhà dân thấp tầng.
*   **Cổng vào/ra bến:** Không thấy rõ cổng chính hay lối xe chuyên dụng của bến xe trong khung hình.
*   **Biển hiệu/chữ đọc được:** Biển hiệu màu vàng bên phải đường có dòng chữ lớn "SÂU S..." (phần còn lại bị khuất); biển hiệu trắng bên trái đường "không đọc được".
*   **Xe khách và bãi đỗ:** Có một xe tải thùng màu xanh dương (biển số 78H-008.59) đang chạy phía trước. Không thấy xe khách lớn nào đang đỗ.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách rõ ràng.


===== thu_duc =====

# Bến xe Thủ Đức (thu_duc)

- Classification: **C** (confidence 0.3)
- Project coords: 10.849, 106.753
- Project size: 180.0 x 130.0m, bays=15 (ratio 1.385)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Thủ Đức (identity unresolved)
- Address evidence: Nominatim query returned Thới An and Miền Đông mới nearby; no direct "Bến xe Thủ Đức" match at project coords.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Layout evidence: mapillary_bus_detected+osm_gates+osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: **3**
  - N13206334319: ~184.2 m, phía N (bearing 339.7°), access=None
  - N13887556963: ~252.4 m, phía S (bearing 212.8°), access=permissive
  - N13887556966: ~253.8 m, phía S (bearing 216.7°), access=permissive
- Parking polygons: 0
- Gates nằm trong polygon bến: 0 (các gate tìm thấy nằm ngoài polygon bến — có thể là cổng đường/hàng xóm, chưa chốt là cổng bến).
- Service roads (highway=service): 48
- Mapped entrances: 0
- Named buildings: ['Chợ Thủ Đức', 'Lan Phuong MHBR Tower', 'Hi88 | Link Truy Cập Hi88 Không Bị Chặn Chính Thức Mới Nhất', 'Đền thờ ông Tạ Dương Minh']

## Mapillary street-level evidence
- 6 ảnh đã tải / 135 ảnh vùng; gần nhất ~24.4 m; ngày 2023-12-07, 2023-12-08.
- Mapillary CV: `object--vehicle--bus` xuất hiện 1 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1572), ('construction--structure--building', 237), ('object--wire-group', 230), ('nature--sky', 170), ('object--vehicle--motorcycle', 117), ('void--dynamic', 97)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `thu_duc_331523763069230.jpg`: SON DAM XE TAY GA
  - `thu_duc_345206818121076.jpg`: SON | SON •
  - `thu_duc_200216099811049.jpg`: CONG TY | HÄN GIAO | QI ANGANH A' A | Rin.... | . iii
  - `thu_duc_367530605757087.jpg`: 'HAN "HONG
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/thu_duc_331523763069230.jpg`
- `sources/mapillary/thu_duc_345206818121076.jpg`
- `sources/mapillary/thu_duc_319893007587232.jpg`
- `sources/mapillary/thu_duc_200216099811049.jpg`
- `sources/mapillary/thu_duc_1545122829590998.jpg`
- `sources/mapillary/thu_duc_367530605757087.jpg`

## Sources
- [Nominatim test](https://nominatim.openstreetmap.org/) — osm — nearby results were different stations
- [https://www.openstreetmap.org/](https://www.openstreetmap.org/) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~24.4m, captured 2023-12-07, 2023-12-08).
- Project has node but identity unclear from OSM name search.

## Unverified / needs field confirmation
- Real station identity/name/address/layout.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Size/ratio note: Identity unresolved; nearby named stations differ (Thới An/Miền Đông mới).
- OSM layout query 280 m quanh anchor KHÔNG trả về amenity=bus_station nào; 3 barrier=gate tìm thấy đều nằm NGOÀI polygon bến (không có polygon để đối chiếu) — cần xác minh lại vị trí bến Thủ Đức thực tế trên OSM.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve identity first; do not fabricate layout.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/thu_duc_331523763069230.jpg` (cach ben ~24.4 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả các chi tiết quan sát được từ ảnh:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Công trình chính là một tòa nhà 2 tầng (có tầng lửng) nằm ở góc đường, mặt tiền rộng.
*   Bên cạnh là các dãy nhà, cửa hàng kinh doanh dọc theo hai bên đường.
*   Đường phố rộng, mặt đường nhựa, thời tiết nhiều mây.
*   Có nhiều xe máy đang di chuyển và dừng chờ trên đường.

**2) Cổng vào/ra, lối xe ra vào bến**
*   Không thấy cổng rào hay lối xe lớn riêng biệt.
*   Lối vào công trình chính (tầng trệt) mở rộng ra sát vỉa hè, có thể là lối ra vào của các cửa hàng bên trong.

**3) Biển hiệu/chữ đọc được**
*   Trên tòa nhà chính: "KLS", "CHUYỂN PHÁT NHANH", "LĐT - 0165.635.688".
*   Cửa hàng bên cạnh (màu xanh): "Truemart".
*   Dãy nhà bên trái: "HUNG", "SON DÂN XE TAY GA", "SON DÂN XE TAY GA - XE ĐẠP", "CÀM XE".
*   Dãy nhà bên phải: "CÀM XE", "SON DÂN XE TAY GA".
*   Biển nhỏ phía dưới tầng trệt tòa nhà chính: "CÀM XE".

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hoặc xe buýt trong khung hình.
*   Có nhiều xe máy (xe tay ga) đang đỗ thành hàng ngay trước mặt tiền các cửa hàng (đặc biệt là trước cửa hàng KLS và dãy nhà bên trái).
*   Một số xe máy đang chạy trên đường.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không thấy nhà chờ, quầy vé hay các biển báo chỉ dẫn luồng đón/trả khách của bến xe.
*   Tầng trệt của các tòa nhà có vẻ là các cửa hàng dịch vụ (chuyển phát nhanh, cầm đồ, xe máy) hơn là khu vực bán vé.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.


===== vinh_hao =====

# Bến xe Vĩnh Hảo (vinh_hao)

- Classification: **C** (confidence 0.25)
- Project coords: 11.309292, 108.742025
- Project size: 170.0 x 120.0m, bays=14 (ratio 1.417)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Vĩnh Hảo
- Address evidence: Project comment references OSM node 11197199499 on QL1, Xa Vinh Hao.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này; có node ref cũ trong code.
- Layout evidence: none
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 0
- Mapped entrances: 0
- public_transport=station: ['Vĩnh Hảo']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [Project code comment / OSM node ref](https://www.openstreetmap.org/node/11197199499) — osm-ref — needs fetch/verification

## Verified
- Project has OSM node reference.

## Unverified / needs field confirmation
- Identity as full terminal vs stop; layout.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này; có node ref cũ trong code.
- Size/ratio note: Need manual OSM object verification for node 11197199499 and imagery.
- Reverse geocode tại đúng anchor trả về ga đường sắt 'Vĩnh Hảo' (OSM node 11197199499, railway=station) — anchor của game đang nằm trên ga tàu, KHÔNG phải bến xe. Không có amenity=bus_station trong 280 m. Tên 'Bến xe Vĩnh Hảo' trong game có thể là điểm dừng ven QL1A, cần xác minh lại danh tính/vị trí.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Verify node tags and physical layout from imagery.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 100 anh; tai 6 anh gan nhat, mo ta vision 1 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
### expand/vinh_hao_479891816548312.jpg (~21.7 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp một tuyến đường sắt đơn ray chạy thẳng tắp xuyên qua vùng đồng bằng, hai bên là cây cối rậm rạp và xa xa là dãy núi.
*   **Cổng vào/ra bến xe:** Không thấy cổng vào, ra hay lối xe của bến xe trong khung hình.
*   **Biển hiệu/chữ:** Không có biển hiệu hay chữ nào xuất hiện trong ảnh.
*   **Xe khách/Bãi đỗ:** Không có xe khách, bãi đỗ xe hay các phương tiện giao thông đường bộ nào được nhìn thấy.
*   **Dấu hiệu bến xe:** Không có nhà chờ, quầy vé hay bất kỳ dấu hiệu nào của hoạt động đón/trả khách.
*   **Nhận định:** Đây **không phải** là hình ảnh của bến xe Vĩnh Hảo, mà là cảnh quan đường sắt (có thể là tuyến đường sắt Bắc - Nam) đi qua khu vực lân cận.
### expand/vinh_hao_738512793491666.jpg (~22.3 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp một tuyến đường sắt đơn chạy thẳng tắp xuyên qua vùng đồng bằng, hai bên là cây cối rậm rạp và xa xa là dãy núi.
*   **Cổng vào/ra bến xe:** Không xuất hiện cổng, tường rào hay lối xe nào của bến xe trong khung hình.
*   **Biển hiệu/chữ:** Không có biển hiệu hay chữ nào được nhìn thấy trong ảnh.
*   **Xe khách và bãi đỗ:** Không có xe khách, xe tải hay bất kỳ phương tiện giao thông đường bộ nào xuất hiện.
*   **Dấu hiệu bến xe:** Không có nhà chờ, quầy vé hay khu vực đón trả khách.
*   **Nhận định:** Đây **không phải** là hình ảnh của bến xe Vĩnh Hảo, mà chỉ là cảnh quan đường sắt đi qua khu vực lân cận (có thể là đoạn đường sắt Bắc Nam chạy qua địa bàn).
### expand/vinh_hao_507205797130026.jpg (~21.4 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp một tuyến đường sắt đơn ray chạy thẳng tắp xuyên qua vùng đồng bằng, hai bên là cây cối rậm rạp và xa xa là dãy núi.
*   **Cổng vào/ra bến xe:** Không thấy cổng, tường rào hay lối xe nào của bến xe trong khung hình.
*   **Biển hiệu/chữ:** Không có bất kỳ biển hiệu hay chữ nào xuất hiện trong ảnh.
*   **Xe khách/Bãi đỗ:** Không có xe khách, xe tải hay bất kỳ phương tiện giao thông nào đang đỗ hoặc chạy.
*   **Dấu hiệu bến xe:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách.
*   **Nhận định:** Đây **không phải** là khu vực bên trong bến xe Vĩnh Hảo, mà là cảnh quan đường sắt chạy qua vùng nông thôn gần khu vực đó.

