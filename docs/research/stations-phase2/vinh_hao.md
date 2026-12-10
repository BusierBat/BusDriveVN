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

