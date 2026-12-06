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
