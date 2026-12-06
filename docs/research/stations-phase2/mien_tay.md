# Bến xe Miền Tây (mien_tay)

- Classification: **B** (confidence 0.78)
- Project coords: 10.740127, 106.619401
- Project size: 340.0 x 200.0m, bays=50 (ratio 1.7)
- OSM measured bbox: 282.27 x 355.75 m (ratio 1.26), area ~43788.5 m2 [equirectangular approx, not survey-grade]
- Web area claims: [39000, 47392.4, 47000]
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W227520322 (Bến xe Miền Tây): 282.27 x 355.75 m, ~43788.5 m2
  - So với claim web 39000 m2: tỉ lệ polygon/claim = 1.12
  - So với hình chữ nhật project 340.0x200.0 = 68000 m2: polygon lớn nhất = 43788.5 m2 (tỉ lệ 0.64)
- Official/name candidates: Bến xe Miền Tây
- Address evidence: Official listing/site refs: 395 Kinh Dương Vương, P. An Lạc, Bình Tân, TP HCM.
- Layout evidence: partial_official_map_image+mapillary_bus_detected+osm_gates+osm_service_roads+osm_station_feature+mapillary_photos+osm_gates_inside_polygon+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W227520322 Bến xe Miền Tây (cách anchor 24.8 m)
- Bus-station features: [{'osm': 'W227520322', 'name': 'Bến xe Miền Tây', 'lat': 10.7400828, 'lon': 106.6191788, 'dist_m': 24.8}, {'osm': 'W1546250106', 'name': 'Nhà chờ Phương Trang', 'lat': 10.7407578, 'lon': 106.6201054, 'dist_m': 104.2}]
- Gates on OSM: **3**
  - N11285620733: ~102.6 m, phía W (bearing 295.0°), access=private
  - N2361894702: ~154.5 m, phía N (bearing 8.2°), access=private
  - N6739621230: ~203.1 m, phía W (bearing 266.6°), access=no
- Parking polygons: 0
- Gates nằm TRONG polygon bến (point-in-polygon): **2** — N11285620733 → W227520322, N2361894702 → W227520322
- Service roads (highway=service): 46
- Mapped entrances: 0
- Named buildings: ['Khu B - Chẩn Đoán', 'Comeco', 'Khu A - Cấp Cứu']
- public_transport=station: ['Bến xe Miền Tây', 'Nhà chờ Phương Trang']

## Mapillary street-level evidence
- 6 ảnh đã tải / 200 ảnh vùng; gần nhất ~12.5 m; ngày 2025-01-18, 2025-01-26.
- Mapillary CV: `object--vehicle--bus` xuất hiện 3 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 491), ('construction--structure--building', 135), ('void--dynamic', 80), ('nature--vegetation', 73), ('void--static', 56), ('construction--flat--road', 50)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `mien_tay_1276065810359057.jpg`: THÜdNG LO BYNH AN | HAVE A GOOD TRIP | 478." | THUöNG
  - `mien_tay_576091245342433.jpg`: üdNG LO BiNH AN | HAVE •A GOOD TRIP | BÅNHCÅNH
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/mien_tay_581771204628792.jpg`
- `sources/mapillary/mien_tay_1697761550801674.jpg`
- `sources/mapillary/mien_tay_1284782172749339.jpg`
- `sources/mapillary/mien_tay_1276065810359057.jpg`
- `sources/mapillary/mien_tay_576091245342433.jpg`
- `sources/mapillary/mien_tay_929398252740674.jpg`

## Sources
- [Bến xe Miền Tây - Sơ đồ nhà ga (official station map image)](https://bxmt.com.vn/storage/so-do-ben-xe.jpg) — official-image-map — Official site-hosted station map image; shows labeled zones/gates/areas. Downloaded as sources/mien_tay_station_map_bxmt.jpg. Not a metric survey drawing.
- [OSM overpass batch](https://www.openstreetmap.org/) — osm — Queried by project coords via Overpass API; matched elements recorded in osm_overpass.json
- [Official website](http://www.bxmt.com.vn/) — official-secondary — official domain listed by sources; content not fully extracted this run
- [SaigonHelp place page](https://saigonhelp.com/places/mien-tay-bus-station/) — secondary — address/24h/contact/official site link
- [xembando historical/info page](http://www.xembando.vn/2199/Ben_Xe_Mien_Tay.aspx) — secondary — history, address, area 39000m2 historical note; old but useful context
- [http://www.bxmt.com.vn/vi/gioi-thieu-chung-ve-ben-xe-mien-tay.html](http://www.bxmt.com.vn/vi/gioi-thieu-chung-ve-ben-xe-mien-tay.html) — web/OSM ref
- [https://mia.vn/cam-nang-du-lich/thong-tin-ve-ben-xe-mien-tay-18169](https://mia.vn/cam-nang-du-lich/thong-tin-ve-ben-xe-mien-tay-18169) — web/OSM ref
- [https://tphcm.chinhphu.vn/quy-hoach-gan-20ha-lam-ben-xe-mien-tay-moi-10115061.htm](https://tphcm.chinhphu.vn/quy-hoach-gan-20ha-lam-ben-xe-mien-tay-moi-10115061.htm) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~12.5m, captured 2025-01-18, 2025-01-26).
- Official sơ đồ nhà ga image exists (bxmt.com.vn/storage/so-do-ben-xe.jpg) showing labeled station layout zones/gates/areas - strong layout reference but not metric/scale-certified in-image.
- OSM way 227520322 Bến xe Miền Tây (coords match).
- Address and identity.
- Large western HCMC interprovincial terminal.
- OSM footprint estimate: bbox 282.27x355.75m, area ~43788.5m2, ratio 1.26 (OSM way polygon, equirectangular approx).
- Web area claim(s): [39000, 47392.4, 47000] m2 (see sources).
- OSM way 227520322 'Bến xe Miền Tây' được đo ~282,3 x 355,8 m / ~43.789 m2 (polygon OSM) — đây là bến hiện hữu; hình chữ nhật project 340x200 m = 68.000 m2 lớn hơn polygon ~1,55 lần.
- Point-in-polygon: 2/3 gate node (N11285620733 access=private, N2361894702 access=private) nằm TRONG polygon W227520322 → bằng chứng OSM có cổng vào/ra bến; gate N6739621230 (access=no) nằm ngoài polygon.
- OSM: 46 đoạn highway=service trong 280 m quanh bến — mạng đường nội bộ dày, dùng làm bằng chứng topology (không phải số đo làn).

## Unverified / needs field confirmation
- Current gate count/positions
- Current internal circulation and bay arrangement
- Post-renovation footprint details
- Need to transcribe zone/gate labels from official map image into structured layout spec; measurements still approximate from OSM/web claims, not from this raster alone.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use official site + satellite map for gate/bay layout; do not copy Miền Đông Mới style.

## Vision local (moondream cua MCP vision, 2026-12-05)
- File: `sources/mapillary/mien_tay_581771204628792.jpg` (cach ben ~12.5 m)
- Model tra loi (tieng Anh, dung nguyen van): The image shows a busy street scene with a large number of buses and cars. There are at least ten buses visible, with some parked and others in motion. A few cars can also be seen on the street, contributing to the bustling atmosphere. The vehicles are parked in various positions, with some closer to the foreground and others further away.

A person is visible in the scene, standing near the middle of the image, possibly waiting for a bus or simply observing the busy street. The overall scene captures the essence of a bustling urban environment with a focus on the vehicles and people navigating through it.
- Luu y: model 1.8B rat nho, mo ta chung/theo duong pho, co the sap dat chi tiet (so luong xe, "train"). Chua phai bang chung layout; phai doi chieu OCR + OSM truoc khi ket luan.
