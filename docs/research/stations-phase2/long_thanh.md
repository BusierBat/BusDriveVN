# Bến xe Long Thành (long_thanh)

- Classification: **C** (confidence 0.25)
- Project coords: 10.780518, 106.952321
- Project size: 160.0 x 120.0m, bays=14 (ratio 1.333)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Long Thành
- Address evidence: Nominatim lookup returned unrelated "Bến xe Hố Nai" near Long Binh; no direct Long Thanh station confirmed.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Layout evidence: osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 5
- Mapped entrances: 0

## Mapillary street-level evidence
- 6 ảnh đã tải / 33 ảnh vùng; gần nhất ~20.0 m; ngày 2024-11-08.
- Mapillary CV: `object--vehicle--bus` xuất hiện 0 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1792), ('construction--structure--building', 396), ('nature--vegetation', 186), ('object--wire-group', 174), ('construction--flat--road', 139), ('void--static', 122)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `long_thanh_8901758743238375.jpg`: conc | AGRIBANk
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/long_thanh_8085178171583643.jpg`
- `sources/mapillary/long_thanh_8901758743238375.jpg`
- `sources/mapillary/long_thanh_570130942071687.jpg`
- `sources/mapillary/long_thanh_438494108999428.jpg`
- `sources/mapillary/long_thanh_491121877311549.jpg`
- `sources/mapillary/long_thanh_1265746664765812.jpg`

## Sources
- [Nominatim test](https://nominatim.openstreetmap.org/) — osm — query returned unrelated station result; identity unresolved

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~20.0m, captured 2024-11-08).
- No confirmed direct OSM hit in this run.

## Unverified / needs field confirmation
- Whether station exists at project coords/name; layout.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Size/ratio note: Identity unresolved; no OSM bus_station at project point.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Must resolve identity before any rebuild.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/long_thanh_8085178171583643.jpg` (cach ben ~20.0 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dựa vào các hình ảnh được cung cấp, đây là mô tả chi tiết:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Khu vực giao lộ đường phố rộng, nhiều phương tiện qua lại.
*   Bên trái: Hàng quán nhỏ, mái che thấp, cây xanh lớn che bóng.
*   Bên phải: Tòa nhà lớn màu hồng/đỏ, các tòa nhà cao tầng màu trắng phía xa.
*   Bầu trời quang đãng, nắng chiếu mạnh.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
*   Không thấy cổng vào/ra bến xe hay lối xe chuyên dụng nào trong khung hình.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
*   Trên xe tải ba bánh màu xanh (bên phải): **"VL XD"** và **"1253"**.
*   Trên biển hiệu tòa nhà màu hồng (bên phải): **"BẢO HIỂM"**.
*   Trên biển hiệu tòa nhà màu trắng (phía xa bên phải): **"VIETCOMBANK"**.
*   Các biển hiệu khác: **không đọc được**.

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hoặc xe buýt trong ảnh.
*   Có xe tải ba bánh (thùng xanh) đang chạy.
*   Có xe ô tô con màu bạc đang chạy.
*   Nhiều xe máy, xe đạp điện đang lưu thông.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không thấy nhà chờ, quầy vé hay các biển báo chỉ dẫn luồng đón/trả khách.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.
