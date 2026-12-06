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
