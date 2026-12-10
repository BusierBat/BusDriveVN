# Bến xe Trung tâm Cần Thơ (can_tho)

- Classification: **B** (confidence 0.72)
- Project coords: 10.005344, 105.771312
- Project size: 240.0 x 170.0m, bays=24 (ratio 1.412)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: [39292]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W543237684 (Bến xe Trung tâm tp.Cần Thơ): 396.9 x 348.7 m, ~75698.4 m2
  - So với claim web 39292 m2: tỉ lệ polygon/claim = 1.93
  - So với hình chữ nhật project 240.0x170.0 = 40800 m2: polygon lớn nhất = 75698.4 m2 (tỉ lệ 1.86)
- Official/name candidates: Bến xe Trung tâm Cần Thơ, Bến xe Cần Thơ (old naming in some sources)
- Address evidence: Project/OSM note: 91B Trần Hoàng Na, P. Cái Răng, TP Cần Thơ. | vexe24h: Nguyễn Trãi, P. An Hội, Q. Ninh Kiều, TP Cần Thơ (conflict/old).
- Size/ratio note: Node OSM match 4220621789, không có polygon.
- Layout evidence: partial_official_text_plus_gate_points_no_plan+osm_service_roads+osm_station_feature+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N4220621789 Bến xe Trung tâm tp.Cần Thơ (cách anchor 0.0 m)
- Bus-station features: [{'osm': 'N4220621789', 'name': 'Bến xe Trung tâm tp.Cần Thơ', 'lat': 10.005344, 'lon': 105.7713117, 'dist_m': 0.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 17
- Mapped entrances: 0
- Named buildings: ['Warehouse_SECWarehouseCanTho Stories 1', 'Abahoa Tattoo Cần Thơ', 'Biwoco', 'WinMart']
- public_transport=station: ['Bến xe Trung tâm tp.Cần Thơ']
- Landuse nearby: ['farmland', 'grass', 'residential']

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [Bến Xe Khách Trung Tâm TP Cần Thơ (official bxtp.vn page)](https://bxtp.vn/don-vi-truc-thuoc/ben-xe-khach-trung-tam-thanh-pho-can-tho/) — official-company-site — States total 39,292m2, bus waiting parking 6,000m2, other vehicle parking 3,400m2, passenger waiting room 1,000m2; ~40,000 pax/day, ~1,000 vehicles/day; located in Nam Can Tho urban area (QL1, Hung Thanh, Cai Rang).
- [Cantho tourism - Bến xe khách trung tâm TP Cần Thơ](https://canthotourism.vn/vi/desutility/?id=3634) — official-tourism — Repeats 39,292m2 total, 6,000m2 bus waiting, 3,400m2 other parking, 1,000m2 waiting room; address KDT Nam Can Tho, QL1, Hung Thanh, Cai Rang.
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [vexe24h Can Tho](https://vexe24h.vn/ben-xe-can-tho/) — secondary — lists older address
- [Project OSM note in STATION_DEFS](https://www.openstreetmap.org/node/4220621789) — osm-ref — needs verification fetch

## Verified
- Gate-in/gate-out are separate points (Exa place evidence: Cổng Vào 2Q4F+74R / Cổng Ra 2Q4C+6VW, separate).
- Official bxtp.vn states total 39,292m2 and internal area split (6,000m2 bus waiting, 3,400m2 other parking, 1,000m2 waiting room).
- OSM node confirms Bến xe Trung tâm TP Cần Thơ (QL1A/Hưng Thạnh/Cái Răng area context from sources).
- OSM node 4220621789 Bến xe Trung tâm tp.Cần Thơ (coords match).
- Station exists; project has OSM-referenced coordinates.
- OSM node 4220621789 + way 543237684 'Bến xe Trung tâm tp.Cần Thơ'; 17 đoạn highway=service trong 280 m (mạng đường nội bộ).
- Lưu ý: polygon W543237684 đo ~396,9 x 348,7 m / ~75.698 m2 — lớn hơn nhiều so với diện tích chính thức 39.292 m2; way này có thể bao gồm đất lân cận, không dùng làm diện tích bến.

## Unverified / needs field confirmation
- Current official address/name formatting
- Layout/gates/bays/terminal footprint
- Size/ratio note: Node OSM match 4220621789, không có polygon.
- Size/ratio note: Identity is Trung tâm Cần Thơ (new), not 91B Nguyễn Văn Linh/Ninh Kiều. No polygon in pass.
- Need official/OSM polygon or plan image to map internal layout (gate positions relative to yard, bay rows, platform).

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve address conflict before geometry edits.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 0 anh; tai 0 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).
