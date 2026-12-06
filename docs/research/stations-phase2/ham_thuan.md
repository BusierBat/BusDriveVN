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
