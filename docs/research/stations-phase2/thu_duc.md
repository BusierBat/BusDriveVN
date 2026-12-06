# Bến xe Thủ Đức (thu_duc)

- Classification: **C** (confidence 0.3)
- Project coords: 10.849, 106.753
- Project size: 180.0 x 130.0m, bays=15 (ratio 1.385)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Thủ Đức (identity unresolved)
- Address evidence: Nominatim query returned Thới An and Miền Đông mới nearby; no direct "Bến xe Thủ Đức" match at project coords.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Layout evidence: mapillary_bus_detected+osm_gates+osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: **3**
  - N13206334319: ~184.2 m, phía N (bearing 339.7°), access=None
  - N13887556963: ~252.4 m, phía S (bearing 212.8°), access=permissive
  - N13887556966: ~253.8 m, phía S (bearing 216.7°), access=permissive
- Parking polygons: 0
- Gates nằm trong polygon bến: 0 (các gate tìm thấy nằm ngoài polygon bến — có thể là cổng đường/hàng xóm, chưa chốt là cổng bến).
- Service roads (highway=service): 48
- Mapped entrances: 0
- Named buildings: ['Chợ Thủ Đức', 'Lan Phuong MHBR Tower', 'Hi88 | Link Truy Cập Hi88 Không Bị Chặn Chính Thức Mới Nhất', 'Đền thờ ông Tạ Dương Minh']

## Mapillary street-level evidence
- 6 ảnh đã tải / 135 ảnh vùng; gần nhất ~24.4 m; ngày 2023-12-07, 2023-12-08.
- Mapillary CV: `object--vehicle--bus` xuất hiện 1 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 1572), ('construction--structure--building', 237), ('object--wire-group', 230), ('nature--sky', 170), ('object--vehicle--motorcycle', 117), ('void--dynamic', 97)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `thu_duc_331523763069230.jpg`: SON DAM XE TAY GA
  - `thu_duc_345206818121076.jpg`: SON | SON •
  - `thu_duc_200216099811049.jpg`: CONG TY | HÄN GIAO | QI ANGANH A' A | Rin.... | . iii
  - `thu_duc_367530605757087.jpg`: 'HAN "HONG
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/thu_duc_331523763069230.jpg`
- `sources/mapillary/thu_duc_345206818121076.jpg`
- `sources/mapillary/thu_duc_319893007587232.jpg`
- `sources/mapillary/thu_duc_200216099811049.jpg`
- `sources/mapillary/thu_duc_1545122829590998.jpg`
- `sources/mapillary/thu_duc_367530605757087.jpg`

## Sources
- [Nominatim test](https://nominatim.openstreetmap.org/) — osm — nearby results were different stations
- [https://www.openstreetmap.org/](https://www.openstreetmap.org/) — web/OSM ref

## Verified
- Mapillary street-level imagery available (6 downloaded, nearest ~24.4m, captured 2023-12-07, 2023-12-08).
- Project has node but identity unclear from OSM name search.

## Unverified / needs field confirmation
- Real station identity/name/address/layout.
- Size/ratio note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
- Size/ratio note: Identity unresolved; nearby named stations differ (Thới An/Miền Đông mới).
- OSM layout query 280 m quanh anchor KHÔNG trả về amenity=bus_station nào; 3 barrier=gate tìm thấy đều nằm NGOÀI polygon bến (không có polygon để đối chiếu) — cần xác minh lại vị trí bến Thủ Đức thực tế trên OSM.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Resolve identity first; do not fabricate layout.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/thu_duc_331523763069230.jpg` (cach ben ~24.4 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả các chi tiết quan sát được từ ảnh:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
*   Công trình chính là một tòa nhà 2 tầng (có tầng lửng) nằm ở góc đường, mặt tiền rộng.
*   Bên cạnh là các dãy nhà, cửa hàng kinh doanh dọc theo hai bên đường.
*   Đường phố rộng, mặt đường nhựa, thời tiết nhiều mây.
*   Có nhiều xe máy đang di chuyển và dừng chờ trên đường.

**2) Cổng vào/ra, lối xe ra vào bến**
*   Không thấy cổng rào hay lối xe lớn riêng biệt.
*   Lối vào công trình chính (tầng trệt) mở rộng ra sát vỉa hè, có thể là lối ra vào của các cửa hàng bên trong.

**3) Biển hiệu/chữ đọc được**
*   Trên tòa nhà chính: "KLS", "CHUYỂN PHÁT NHANH", "LĐT - 0165.635.688".
*   Cửa hàng bên cạnh (màu xanh): "Truemart".
*   Dãy nhà bên trái: "HUNG", "SON DÂN XE TAY GA", "SON DÂN XE TAY GA - XE ĐẠP", "CÀM XE".
*   Dãy nhà bên phải: "CÀM XE", "SON DÂN XE TAY GA".
*   Biển nhỏ phía dưới tầng trệt tòa nhà chính: "CÀM XE".

**4) Xe khách/xe buýt đỗ hoặc chạy, bãi đỗ, hướng đỗ**
*   Không thấy xe khách hoặc xe buýt trong khung hình.
*   Có nhiều xe máy (xe tay ga) đang đỗ thành hàng ngay trước mặt tiền các cửa hàng (đặc biệt là trước cửa hàng KLS và dãy nhà bên trái).
*   Một số xe máy đang chạy trên đường.

**5) Dấu hiệu luồng đón/trả khách, nhà chờ, quầy vé**
*   Không thấy nhà chờ, quầy vé hay các biển báo chỉ dẫn luồng đón/trả khách của bến xe.
*   Tầng trệt của các tòa nhà có vẻ là các cửa hàng dịch vụ (chuyển phát nhanh, cầm đồ, xe máy) hơn là khu vực bán vé.

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.
