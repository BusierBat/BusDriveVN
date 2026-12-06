# Bến xe Ninh Hòa (ninh_hoa)

- Classification: **C** (confidence 0.35)
- Project coords: 12.476838, 109.129042
- Project size: 180.0 x 130.0m, bays=14 (ratio 1.385)
- OSM measured bbox: (chưa đo được polygon trong pass này)
- Web area claims: (không thấy số m2 rõ)
- Official/name candidates: Bến xe Ninh Hòa
- Address evidence: Nominatim: Bến xe Ninh Hoà, Quốc lộ 1, Phường Hòa Thắng, Khánh Hòa (coords match project).
- Size/ratio note: Nominatim match tên/coords; Overpass không trả polygon trong bán kính test.
- Layout evidence: mapillary_bus_detected+osm_service_roads+mapillary_photos
- Layout đủ 90%? **no**

## OSM layout features (within 280 m)
- Reference point: project anchor (no bus_station feature within 280 m)
- Bus-station features: none within 280 m
- Gates on OSM: 0 (OSM thường thiếu cổng nội bộ; 0 không có nghĩa bến không có cổng).
- Parking polygons: 0
- Service roads (highway=service): 2
- Mapped entrances: 0
- Landuse nearby: ['quarry', 'residential']

## Mapillary street-level evidence
- 4 ảnh đã tải / 14 ảnh vùng; gần nhất ~9.8 m; ngày 2025-06-01.
- Mapillary CV: `object--vehicle--bus` xuất hiện 1 lần trong các ảnh đã tải.
- Detection classes nổi bật: [('void--unlabeled', 640), ('construction--structure--building', 139), ('object--wire-group', 130), ('nature--sky', 96), ('nature--vegetation', 88), ('void--static', 71)]
- OCR chữ trên ảnh (Windows OCR en-US, có thể sai dấu):
  - `ninh_hoa_1435629534548479.jpg`: GARAGE -010 | KHItM
  - `ninh_hoa_1236231378000057.jpg`: KHIÉM
- Lưu ý: ảnh chỉ dùng đọc định tính; pass này KHÔNG có diễn giải thị giác đầy đủ (model không nhận ảnh), nên chưa thể chốt số cổng/luồng xe chỉ từ ảnh.

### Files
- `sources/mapillary/ninh_hoa_1838608413537764.jpg`
- `sources/mapillary/ninh_hoa_1215997669975192.jpg`
- `sources/mapillary/ninh_hoa_1435629534548479.jpg`
- `sources/mapillary/ninh_hoa_1236231378000057.jpg`

## Sources
- [Nominatim result](https://nominatim.openstreetmap.org/) — osm — name/address match

## Verified
- Mapillary street-level imagery available (4 downloaded, nearest ~9.8m, captured 2025-06-01).
- OSM/Nominatim station name+coords match project.

## Unverified / needs field confirmation
- Boundary/gates/layout/bays.
- Size/ratio note: Nominatim match tên/coords; Overpass không trả polygon trong bán kính test.
- OSM layout query 280 m quanh anchor KHÔNG trả về amenity=bus_station nào (chỉ 2 service road + landuse quarry), dù Nominatim trước đó khớp tên 'Bến xe Ninh Hoà'. Cần xác minh lại vị trí bến thực tế.

## Current-game vs evidence (Phase 2 delta)
- Current game: rectangular procedural yard + generic terminal/fence/gate from generator; no evidence-backed footprint/bay layout.
- Evidence-backed rebuild possible now: **no (not to 90%)**. Có anchor/tên/địa chỉ/kích thước thô + gate/parking/service road OSM + ảnh street-level, nhưng thiếu số đo cổng/làn/bãi.

## Phase 4 proposal
- Use OSM anchor + satellite trace.

## Vision cloud (Groq qwen3.8-27b, 2026-12-06)
- File: `sources/mapillary/ninh_hoa_1838608413537764.jpg` (cach ben ~9.8 m)
- Mo ta nguyen van tu model (co the sai khi doc chu nho):

Dưới đây là mô tả các chi tiết quan sát được từ bộ ảnh:

**1) Công trình/nhà cửa chính và môi trường xung quanh**
- Ảnh chụp từ trên xe đang di chuyển trên một con đường lớn (có dải phân cách bê tông và lan can sắt ở giữa).
- Bên phải đường là khu vực tập trung các công trình thương mại, nhà xưởng và trạm xăng.
- Có hàng rào sắt màu trắng bao quanh các khu đất bên phải.
- Nhiều dây điện và cột điện chạy dọc theo hai bên đường.
- Thời tiết trời quang, nhiều mây trắng.

**2) Cổng vào/ra, lối xe ra vào bến (nếu thấy)**
- Có các lối ra vào từ các khu đất bên phải ra đường chính (khu vực trạm xăng và các nhà hàng).
- Không quan sát thấy cổng chính của bến xe khách trong các khung hình này.

**3) Biển hiệu/chữ đọc được - trích nguyên văn**
- Biển báo đường: "H1", "147".
- Biển hiệu trạm xăng: "PETROLIMEX", "PETRO".
- Biển hiệu nhà hàng: "KENG", "BÚN BÒ HUẾ", "BÚN BÒ HUẾ KENG".
- Biển hiệu khác: "ĐÀO TẠO", "ĐÀO TẠO LÁI XE", "ĐÀO TẠO LÁI XE Ô TÔ", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG B", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG C", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG D", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG E", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG F", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG G", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG H", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG I", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG J", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG K", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG L", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG M", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG N", "ĐÀO TẠO LÁI XE Ô TÔ HẠNG O", "ĐÀO TẠO LÁ

- Luu y: anh street-level, phan lon khung hinh la duong pho den banh, khong phai so do cong/lan. Chi dung lam bang chung dinh tinh, doi chieu OCR + OSM.
