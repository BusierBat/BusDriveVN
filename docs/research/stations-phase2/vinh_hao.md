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
