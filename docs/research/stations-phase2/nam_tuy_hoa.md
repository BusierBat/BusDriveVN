# Bến xe Nam Tuy Hòa (nam_tuy_hoa)

- Classification: **C** (confidence 0.6)
- Project coords: 13.041118, 109.311939
- Project size: 190.0 x 140.0m, bays=15 (ratio 1.357)
- OSM measured bbox: 125.12 x 118.49 m (ratio 1.056), area ~7986.5 m2 [equirectangular approx, not survey-grade]
- Web area claims: [8250]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W1472940794 (Phu Yen bus station): 125.12 x 118.49 m, ~7986.5 m2
  - So với claim web 8250 m2: tỉ lệ polygon/claim = 0.97
  - So với hình chữ nhật project 190.0x140.0 = 26600 m2: polygon lớn nhất = 7986.5 m2 (tỉ lệ 0.3)
- Official/name candidates: Bến xe Nam Tuy Hòa, Bến xe khách Phú Lâm
- Address evidence: 507 Nguyễn Văn Linh, P. Phú Lâm, TP Tuy Hòa, Phú Yên (vexe24h/other sources in code comments)
- Layout evidence: partial_photos_plus_osm_bbox+osm_service_roads+osm_station_feature+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W1472940794 Phu Yen bus station (cách anchor 5.0 m)
- Bus-station features: [{'osm': 'W1472940794', 'name': 'Phu Yen bus station', 'lat': 13.0411323, 'lon': 109.3118952, 'dist_m': 5.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 2
- Mapped entrances: 0
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [VinWonders - Ben xe Nam Tuy Hoa](https://vinwonders.com/vi/wonderpedia/news/ben-xe-nam-tuy-hoa-dia-chi-so-dien-thoai-cac-nha-xe/) — secondary — address/overview text; not layout blueprint
- [vexe24h - Ben xe Nam Tuy Hoa](https://vexe24h.vn/ben-xe-nam-tuy-hoa/) — secondary — address + route listing
- [XeThienTri - Bến xe Nam Tuy Hòa (photos/article)](https://xethientri.com/ben-xe-nam-tuy-hoa-cua-ngo-giao-thong-quan-trong-phu-yen/) — web-article-photo — Has photos (yard/terminal/gate area) and address 507 Nguyen Van Linh Phu Lam; useful for qualitative layout, not metric.
- [Vinpearl - Bến xe Nam Tuy Hòa](https://vinpearl.com/vi/ben-xe-nam-tuy-hoa-phu-yen-daklak) — web-article — Address 507 Nguyễn Văn Linh, Phú Yên, Đắk Lắk (old Phú Lâm, Phú Yên); confirms context.
- [https://baophuyen.vn/82/76140/doi-ten-ben-xe-lien-tinh-va-ben-xe-phu-lam.html](https://baophuyen.vn/82/76140/doi-ten-ben-xe-lien-tinh-va-ben-xe-phu-lam.html) — web/OSM ref

## Verified
- OSM way 1472940794 Phu Yen bus station (coords match).
- Project has coordinates/name/address candidate; station exists as named POI in sources.
- OSM footprint estimate: bbox 125.12x118.49m, area ~7986.5m2, ratio 1.056 (OSM way polygon, equirectangular approx).
- Web area claim(s): [8250] m2 (see sources).
- Web photo article exists (XeThienTri) showing yard/terminal/gate context; qualitative only, no metric plan.
- OSM way 1472940794 tagged amenity=bus_station, tên 'Phu Yen bus station', cách anchor ~5 m (Nguyễn Văn Linh).
- OSM polygon W1472940794 đo được ~125,1 x 119,3 m, diện tích ~8.043 m2 — nhỏ hơn đáng kể so với hình chữ nhật project 190x140 m (26.600 m2).
- Nguồn du lịch gọi bến là 'Bến xe Phú Lâm' (phường Phú Lâm, Tuy Hòa); mô tả có quầy vé, phòng chờ, bãi đỗ cho xe liên tỉnh + xe buýt nội tỉnh + xe trung chuyển (xethientri.com, 2025 — bài giới thiệu, không phải hồ sơ kỹ thuật).

## Unverified / needs field confirmation
- Land boundary
- Gate positions/count
- Internal road layout
- Bus bay orientation from aerial
- Terminal/depot building footprint
- Canopy positions

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Keep current footprint only as placeholder; must confirm gate/yard geometry via satellite/street imagery before rebuild.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 100 anh; tai 6 anh gan nhat, mo ta vision 3 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
### expand/nam_tuy_hoa_970008445062279.jpg (~286.9 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

1) **Công trình chính và môi trường:** Ảnh chụp một con đường nhựa trải dài, hai bên là cánh đồng trống (có vẻ đã thu hoạch) và dãy núi xa. Không thấy công trình chính của bến xe nào trong khung hình.
2) **Cổng vào/ra hoặc lối xe:** Không thấy cổng vào, ra hay lối xe riêng của bến xe.
3) **Biển hiệu/chữ đọc được:** Có một vài tấm biển quảng cáo lớn ở xa nhưng chữ **không đọc được** do khoảng cách xa.
4) **Xe khách đỗ/chạy:** Có một chiếc xe khách màu trắng đang chạy trên đường (thấy rõ ở ảnh 4), không thấy bãi đỗ xe nào.
5) **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay khu vực đón/trả khách.

**Kết luận:** Đây **không phải** chính bến xe, mà chỉ là **đường/phố gần bến** (đường công cộng chạy qua khu vực nông thôn/núi non gần đó).

### expand/nam_tuy_hoa_1429256735172618.jpg (~287.0 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ trên xe đang di chuyển trên một con đường nhựa trải dài, hai bên là đất trống và ruộng đồng, phía xa là dãy núi.
*   **Cổng vào/ra bến xe:** Không thấy cổng vào, ra hay lối xe của bến xe trong khung hình.
*   **Biển hiệu/chữ:** Có các tấm biển quảng cáo lớn ở xa nhưng chữ **không đọc được**.
*   **Xe khách/Bãi đỗ:** Không thấy xe khách hay bãi đỗ xe; chỉ có một chiếc xe tải nhỏ đang chạy ở phía xa.
*   **Dấu hiệu bến xe:** Không có nhà chờ, quầy vé hay biển hiệu nào cho thấy đây là bến xe.
*   **Kết luận:** Đây là **đường/phố gần bến**, không phải khu vực bên trong bến xe Nam Tuy Hòa.

### expand/nam_tuy_hoa_1357529988856834.jpg (~288.0 m)

Dựa trên các hình ảnh được cung cấp, đây là mô tả chi tiết:

*   **Công trình chính và môi trường:** Ảnh chụp từ trên xe đang di chuyển trên một con đường nhựa trải dài, hai bên là cánh đồng trống và xa xa là dãy núi. Không thấy công trình bến xe nào nổi bật trong khung hình.
*   **Cổng vào/ra hoặc lối xe:** Không thấy cổng bến xe hay lối ra vào đặc thù nào trong ảnh.
*   **Biển hiệu/chữ:** Có một vài tấm biển quảng cáo lớn ở phía xa bên trái, tuy nhiên do khoảng cách xa nên **không đọc được** nội dung.
*   **Xe khách và bãi đỗ:** Chỉ thấy một chiếc xe khách màu trắng đang chạy trên đường (hình 1 và 4), không có bãi đỗ xe hay xe khách nào đang dừng đỗ.
*   **Dấu hiệu đón/trả khách:** Không thấy nhà chờ, quầy vé hay bất kỳ dấu hiệu nào của hoạt động đón trả khách.

**Kết luận:** Đây **không phải** cảnh quay bên trong bến xe, mà là cảnh quay từ một con đường lớn (có thể là quốc lộ) đi ngang qua khu vực gần bến xe Nam Tuy Hòa.

