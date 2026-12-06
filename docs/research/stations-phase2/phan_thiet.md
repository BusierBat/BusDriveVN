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
