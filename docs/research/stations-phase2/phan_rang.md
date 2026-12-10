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

