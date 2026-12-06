# Bến xe Phan Rang (phan_rang)

- Classification: **C** (confidence 0.55)
- Project coords: 11.586036, 108.986448
- Project size: 220.0 x 150.0m, bays=20 (ratio 1.467)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: [620]
- Official/name candidates: Bến xe Phan Rang, Bến xe khách Ninh Thuận
- Address evidence: Nominatim/OSM: 52 Lê Duẩn, Phường Bảo An, Phan Rang – Tháp Chàm, Khánh Hòa(NT admin label in OSM) . | VinWonders: 52 Lê Duẩn, TX Phan Rang-Tháp Chàm. | vexe24h: 23 đường Thống Nhất, TP Phan Rang (conflict).
- Size/ratio note: OSM node 6678202185 khớp coords; không có way polygon => không đo bbox/area từ OSM. Web claim 620m2 (VinWonders, secondary) có vẻ nhỏ bất thường so với bến tỉnh - cần xác minh.
- Layout evidence: osm_station_feature
- Layout đủ 90%? **no**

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
