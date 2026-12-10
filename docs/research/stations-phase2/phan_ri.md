# Bến xe Phan Rí (phan_ri)

- Classification: **C** (confidence 0.45)
- Project coords: 11.173608, 108.568049
- Project size: 140.0 x 100.0m, bays=10 (ratio 1.4)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Phan Rí, Bến xe Phan Rí Cửa
- Address evidence: vexe24h has Phan Rí Cửa page (URL seen), but details not extracted.
- Size/ratio note: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" match coords. Không polygon.
- Layout evidence: osm_service_roads+osm_station_feature
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N1613898132 Bến Xe Khách Phan Rí Cửa (cách anchor 0.0 m)
- Bus-station features: [{'osm': 'N1613898132', 'name': 'Bến Xe Khách Phan Rí Cửa', 'lat': 11.1736079, 'lon': 108.5680489, 'dist_m': 0.0}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 18
- Mapped entrances: 0

## Mapillary street-level evidence
- Không có ảnh Mapillary trong lưới query (thiếu coverage khu vực, không phải bằng chứng bến không tồn tại).

## Sources
- [OSM overpass/OSM API lookup](https://www.openstreetmap.org/) — osm — Queried by project coords; matched element recorded.
- [vexe24h Phan Ri Cua](https://vexe24h.vn/ben-xe-phan-ri-cua/) — secondary — needs extraction
- [https://www.openstreetmap.org/node/1613898132](https://www.openstreetmap.org/node/1613898132) — web/OSM ref

## Verified
- OSM node 1613898132 Bến Xe Khách Phan Rí Cửa (coords match).
- Possible related station name exists (Phan Ri Cua).
- OSM node 1613898132 'Bến Xe Khách Phan Rí Cửa' (amenity=bus_station) nằm đúng anchor (đường Cao Thắng, Phan Rí Cửa).

## Unverified / needs field confirmation
- Whether project node is same station; layout.
- Size/ratio note: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" match coords. Không polygon.
- Địa chỉ web ghi 'Số 2 Lý Thường Kiệt, Phan Rí Cửa' trong khi OSM ghi đường Cao Thắng — cần xác minh địa chỉ/cổng thực tế.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve identity and anchor with OSM/imagery.

## Mapillary mo rong + vision (2026-12-06)

- Quet bbox ~500m quanh anchor: tim thay 0 anh; tai 0 anh gan nhat, mo ta vision 0 anh (file JPG da xoa theo yeu cau chu dat; giu image_id trong `sources/mapillary/expand_manifest.json`).
- Khong co anh nao trong bbox 500m (coverage Mapillary trong khu vuc nay).
