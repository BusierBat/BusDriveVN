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
