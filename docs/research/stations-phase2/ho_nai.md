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
