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
