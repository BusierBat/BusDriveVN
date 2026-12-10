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

