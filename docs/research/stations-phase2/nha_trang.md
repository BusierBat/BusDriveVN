# Bến xe Nha Trang (nha_trang)

- Classification: **C** (confidence 0.62)
- Project coords: 12.288685, 109.190585
- Project size: 240.0 x 170.0m, bays=24 (ratio 1.412)
- OSM measured bbox: 128.0 x 92.88 m (ratio 1.378), area ~8467.1 m2 [equirectangular approx, not survey-grade]
- Web area claims: 8467 (Bắc station OSM bbox area; previous 12,000 claim was for Nam station)
- OSM polygons đo được (equirectangular, không phải survey-grade):
  - W162811418 (Bến Xe Bắc Nha Trang): 128.0 x 92.88 m, ~8467.1 m2
  - So với claim web 12000 m2: tỉ lệ polygon/claim = 0.71
  - So với hình chữ nhật project 240.0x170.0 = 40800 m2: polygon lớn nhất = 8467.1 m2 (tỉ lệ 0.21)
- Official/name candidates: Bến xe phía Nam Nha Trang, Bến xe phía Bắc Nha Trang, Bến xe khách Nha Trang
- Address evidence: Phía Nam: 58 đường 23/10, TP Nha Trang, Khánh Hòa (vexe24h). | Phía Bắc: 01 đường 2/4, Vĩnh Hòa, Nha Trang (public listings).
- Size/ratio note: Không có polygon OSM trong pass. Web claim 12.000m2 cho "bến phía Nam" (vexe24h) nhưng identity game node chưa chốt Bắc/Nam.
- Layout evidence: partial_osm_bbox_plus_gate_cues+osm_service_roads+osm_station_feature+mapillary_photos+osm_polygon_measured
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: nearest bus_station feature — W162811418 Bến Xe Bắc Nha Trang (cách anchor 12.3 m)
- Bus-station features: [{'osm': 'W162811418', 'name': 'Bến Xe Bắc Nha Trang', 'lat': 12.2887127, 'lon': 109.1904757, 'dist_m': 12.3}]
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 7
- Mapped entrances: 0

## Mapillary street-level evidence
- 6 ảnh đã tải / 67 ảnh vùng; gần nhất ~60.3 m; ngày 2025-03-10.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 336), ('nature--vegetation', 212), ('nature--sky', 117), ('construction--structure--building', 107), ('construction--flat--road', 34), ('construction--flat--sidewalk', 26)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `nha_trang_1547190716546553.jpg`: 1901
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/nha_trang_1547190716546553.jpg`
- `sources/mapillary/nha_trang_1446932996823083.jpg`
- `sources/mapillary/nha_trang_2077043526423927.jpg`
- `sources/mapillary/nha_trang_731648169825626.jpg`
- `sources/mapillary/nha_trang_1292819102892405.jpg`
- `sources/mapillary/nha_trang_1411905880604945.jpg`

## Sources
- [vexe24h - Ben xe Phia Nam Nha Trang](https://vexe24h.vn/ben-xe-phia-nam-nha-trang/) — secondary — address 58 23/10; states ~12000m2, >300 coaches/day; near rail/sea/QL1C
- [vexe24h - Ben xe Phia Bac Nha Trang](https://vexe24h.vn/ben-xe-phia-bac-nha-trang/) — secondary — address 01 đường 2/4
- [Bến xe Bắc Nha Trang - Vexere (address)](https://vexere.com/vi-VN/ben-xe-phia-bac-nha-trang) — web-directory — Address listed as 1 Điện Biên Phủ, Nha Trang, Khánh Hòa (old). Confirms Bắc Nha Trang identity/coords context.
- [PTH VINA - Hệ thống giữ xe Bến xe Bắc Nha Trang](https://barriertudongthongminh.com/he-thong-giu-xe-ben-xe-bac-nha-trang-14892.html) — web-project-case — Describes gate lanes (2 motorbike lanes, car/bus lanes), barriers/cameras/RFID/UHF/LED; useful for gate/access control layout cues, not full site plan.

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~60.3m, captured 2025-03-10).
- OSM way 162811418 Bến Xe Bắc Nha Trang at same coords as project node. Identity is likely Bắc Nha Trang / FUTA-linked terminal, not "phía Nam".
- There are multiple major bus stations in Nha Trang (north/south naming exists).
- Web area claim(s): [12000] m2 (see sources).
- Access-control case study indicates separated motorbike/car-bus gate lanes at Bắc Nha Trang (layout cue only).
- OSM way 162811418 'Bến Xe Bắc Nha Trang' cách anchor ~12,3 m; 7 đoạn highway=service trong 280 m.

## Unverified / needs field confirmation
- Which station the game node represents
- Exact footprint/gates/internal circulation
- Whether layout should be north or south terminal
- Size/ratio note: Project coords/name point to Bắc Nha Trang (way 162811418) not the South station on 23/10. Web claim 12.000m2 was for phía Nam (different station). Must not reuse south-station layout/size for this node.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Do NOT claim 90%. Resolve identity conflict first (north vs south) using map imagery + local official source.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/nha_trang_1547190716546553.jpg` (cach ben ~60.3 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dựa trên các hình ảnh được cung cấp (bao gồm cả ảnh tổng thể và ảnh phóng to chi tiết), dưới là mô tả chi tiết:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Thời điểm chụp là ban đêm, đường phố có nhiều đèn đường và đèn hiệu.
*   Nổi bật nhất là một tòa nhà cao tầng màu trắng (nhiều tầng) nằm ở phía trước bên phải.
*   Bên phải đường là dãy nhà thấp tầng (nhà dân dụng hoặc mặt bằng kinh doanh) với mái hiên che.
*   Có nhiều cây xanh (cây cọ/cây cảnh) trồng dọc vỉa hè.
*   Hệ thống dây điện chằng chịt trên không.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
*   Không rõ: Trong khung hình không thấy rõ cổng rào hay lối vào riêng biệt của một bến xe khách.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
*   Trên nóc tòa nhà cao tầng: **"HOTEL 1901"** (chữ "HOTEL" màu vàng, số "1901" màu đỏ).
*   Các biển hiệu khác dọc đường: không đọc được (do mờ và ánh sáng ban đêm).

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hay xe buýt.
*   Trung tâm ảnh: Một chiếc ô tô con màu trắng (dạng SUV) đang chạy phía trước, đèn hậu đỏ đang bật.
*   Bên trái: Một chiếc ô tô màu xanh dương (có vẻ là xe bán tải hoặc SUV) đang chạy.
*   Dọc vỉa hè bên phải: Có một số xe máy đang để/đỗ.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không rõ: Không thấy nhà chờ, quầy vé hay các vạch kẻ đường dành riêng cho luồng đón/trả khách của bến xe.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.
