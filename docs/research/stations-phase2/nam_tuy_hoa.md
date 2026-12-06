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
