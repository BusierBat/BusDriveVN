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
