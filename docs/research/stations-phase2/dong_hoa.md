# Bến xe Đông Hòa (dong_hoa)

- Classification: **C** (confidence 0.35)
- Project coords: 12.999679, 109.362157
- Project size: 160.0 x 120.0m, bays=12 (ratio 1.333)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Đông Hòa
- Address evidence: Project coords from OSM lookup note; no station-layout source captured.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này.
- Layout evidence: osm_station_feature+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — N4556582878  (cách anchor 0.1 m)
- Bus-station features: [{'osm': 'N4556582878', 'name': None, 'lat': 12.9996785, 'lon': 109.362157, 'dist_m': 0.1}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 0
- Mapped entrances: 0
- public_transport=station: ['N4556582878', 'Phú Hiệp']
- Landuse nearby: ['residential']

## Mapillary street-level evidence
- 6 ảnh đã tải / 52 ảnh vùng; gần nhất ~28.4 m; ngày 2015-05-06, 2018-03-26.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('object--support--utility-pole', 7), ('object--support--pole', 6), ('information--general-directions--g1', 3), ('general--traffic-sign--g1', 3), ('object--sign--store', 1), ('object--traffic-light--general-single', 1)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `dong_hoa_589482859120409.jpg`: CM4
  - `dong_hoa_118391226930618.jpg`: [Ill! | 111/1)
  - `dong_hoa_319566562933909.jpg`: cM4
  - `dong_hoa_214891017106867.jpg`: cM4
  - `dong_hoa_223069859678599.jpg`: iCM4
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/dong_hoa_222604526299894.jpg`
- `sources/mapillary/dong_hoa_589482859120409.jpg`
- `sources/mapillary/dong_hoa_118391226930618.jpg`
- `sources/mapillary/dong_hoa_319566562933909.jpg`
- `sources/mapillary/dong_hoa_214891017106867.jpg`
- `sources/mapillary/dong_hoa_223069859678599.jpg`

## Sources
- [Wikipedia Dong Hoa (weak, locality only)](https://vi.wikipedia.org/wiki/%C4%90%C3%B4ng_H%C3%B2a_(th%E1%BB%8B_x%C3%A3)) — weak-context — not bus-station evidence

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~28.4m, captured 2015-05-06, 2018-03-26).
- OSM node 4556582878 bus_station matches project coords (unnamed).
- Coords present in project.

## Unverified / needs field confirmation
- Everything layout-specific; official station identity.
- Size/ratio note: Overpass/lookup chưa trả polygon trong pass này.
- Size/ratio note: Coords match an unnamed OSM bus_station node; identity/name/footprint still unverified.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Must find actual station POI imagery before any 90% claim.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/dong_hoa_222604526299894.jpg` (cach ben ~28.4 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a train passing by a small town with houses and buildings. The train is on the tracks, and the houses and buildings are visible in the background. The scene captures the essence of a small town, with the train providing a sense of movement and connection to the outside world. The houses and buildings, along with the train tracks, create a picturesque and charming atmosphere.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.
