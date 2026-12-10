# Mapillary street-level imagery report

Nguồn: Mapillary Graph API, ảnh © Mapillary contributors (CC BY-SA 4.0).
Đây là ảnh đường phố thực tế để đọc cổng/mặt tiền/biển hiệu/bố trí định tính — KHÔNG phải bản vẽ đo đạc, không dùng để suy ra kích thước chính xác.

- Tổng ảnh đã tải: **70**
- Số bến có ảnh: **12/19**

| id | tên | ảnh tải | tổng ảnh vùng | gần nhất | ngày chụp |
|---|---|---:|---:|---:|---|
| nam_tuy_hoa | Bến xe Nam Tuy Hòa | 0 | 0 | - | - |
| nha_trang | Bến xe Nha Trang | 6 | 67 | 60.3m | 2025-03-10 |
| phan_rang | Bến xe Phan Rang | 0 | 0 | - | - |
| phan_thiet | Bến xe Phan Thiết | 6 | 32 | 50.5m | 2024-07-13 |
| mien_dong_moi | Bến xe Miền Đông Mới | 6 | 142 | 93.8m | 2024-04-05, 2025-01-29 |
| mien_tay | Bến xe Miền Tây | 6 | 200 | 12.5m | 2025-01-18, 2025-01-26 |
| can_tho | Bến xe Trung tâm Cần Thơ | 0 | 0 | - | - |
| song_cau | Bến xe Sông Cầu | 0 | 0 | - | - |
| dong_hoa | Bến xe Đông Hòa | 6 | 52 | 28.4m | 2015-05-06, 2018-03-26 |
| ninh_hoa | Bến xe Ninh Hòa | 4 | 14 | 9.8m | 2025-06-01 |
| cam_ranh | Bến xe Cam Ranh | 6 | 21 | 68.4m | 2024-08-30 |
| vinh_hao | Bến xe Vĩnh Hảo | 0 | 0 | - | - |
| phan_ri | Bến xe Phan Rí | 0 | 0 | - | - |
| ham_thuan | Bến xe khách Xuân Lộc | 6 | 35 | 77.9m | 2024-08-19 |
| dau_giay | Bến xe Dầu Giây | 0 | 0 | - | - |
| long_thanh | Bến xe Long Thành | 6 | 33 | 20.0m | 2024-11-08 |
| bien_hoa | Bến xe Biên Hòa | 6 | 167 | 37.9m | 2024-08-06, 2024-09-11, 2024-09-12 |
| ho_nai | Bến xe Hố Nai | 6 | 94 | 39.3m | 2024-09-12, 2024-09-30 |
| thu_duc | Bến xe Thủ Đức | 6 | 135 | 24.4m | 2023-12-07, 2023-12-08 |

## Bến chưa có coverage trong pass này

- Bến xe Nam Tuy Hòa (`nam_tuy_hoa`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Phan Rang (`phan_rang`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Trung tâm Cần Thơ (`can_tho`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Sông Cầu (`song_cau`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Vĩnh Hảo (`vinh_hao`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Phan Rí (`phan_ri`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.
- Bến xe Dầu Giây (`dau_giay`): không tìm thấy ảnh Mapillary trong lưới query quanh bến.

## Ghi chú
- Query dùng lưới 9 điểm (tâm + biên + góc) theo kích thước project, bán kính 50m/điểm.
- Ảnh được chọn theo: gần bến, ngày chụp mới, hướng chụp đa dạng.
- Cần người xem ảnh để chốt: số cổng, vị trí cổng vào/ra, hướng đỗ, nhà chờ, quầy vé, biển hiệu.

## Cổng bến từ OSM layout (không phải từ ảnh)

Pass này chạy thêm point-in-polygon cho các gate node OSM (xem `gate_polygon_check.json`):

| id | gates trong 280m | gates nằm trong polygon bến | ghi chú |
|---|---:|---:|---|
| mien_tay | 3 | **2** | N11285620733 + N2361894702 (đều access=private) nằm trong W227520322 |
| dau_giay | 2 | **2** | N9719529892 + N9719529893 nằm trong W973228296 |
| song_cau | 2 | 0 | 2 gate cách tâm bến 81,6m / 92,7m, ngoài polygon |
| bien_hoa | 1 | 0 | gate ngoài polygon W970251629 |
| thu_duc | 3 | 0 | không có polygon bến để đối chiếu |

Các bến còn lại: 0 gate node trong 280 m (OSM thiếu, KHÔNG suy ra bến không có cổng).

## Giới hạn của pass này

- Không có model vision trong môi trường chạy → 70 ảnh chỉ được xử lý bằng OCR (Windows OCR en-US) và Mapillary detection classes; **không có diễn giải thị giác đầy đủ**.
- Vì vậy không thể chốt chính xác số làn, hướng đỗ, luồng đón/trả chỉ từ ảnh. Các kết luận cổng/bãi dựa trên OSM + sơ đồ chính thức (nếu có).

## Cập nhật vision 2026-12-06 (sau báo cáo gốc)

Đã cài MCP vision + dùng Groq cloud (`qwen/qwen3.8-27b`) đọc toàn bộ 70 ảnh đã tải (5 ảnh đầu bằng moondream local trước khi Ollama bị tắt theo yêu cầu chủ máy):

- **70/70 ảnh** đều có mô tả trong `sources/mapillary/vision_*.json` và từng dossier. JPG đã xoá theo yêu cầu chủ máy (ổ đĩa ít) — tải lại theo `mapillary_manifest.json` (image_id).
- Bằng chứng cổng từ ảnh: `phan_thiet` thấy cổng sắt trắng đang mở + thanh chắn tự động sọc đỏ trắng; `bien_hoa` 2 ảnh thấy cổng sắt trắng + biển "BẾN XE BIÊN HÒA" (kèm biển "Đường nội bộ"/"ĐIỂM DỪNG XE KHÁCH"); `mien_tay` thấy biển "CỔNG SỐ 2 - GATE 2" và cổng vòm "THƯƠNG LỘ BÌNH AN - HAVE A GOOD TRIP"; `mien_dong_moi` thấy mặt tiền nhà ga kính/mái che cong + sân nhựa rộng (không thấy barrier trong khung).
- Nhiều biển đọc được khớp chéo với OCR cũ (vd Thủ Đức "SƠN DẶM XE TAY GA", Ninh Hòa "GARAGE Ô TÔ KHIÊM", Long Thành "BẾN XE LONG THÀNH" 2 ảnh độc lập). Vẫn có lỗi đọc dấu của model (vd "TƯỜNG LỘ" thay vì "THƯƠNG LỘ") nên mọi trích dẫn đều phải đối chiếu.
- Quét mở rộng bbox ~500m cho 7 bến lần đầu trống: tìm thấy ảnh ở `nam_tuy_hoa` (~287m), `phan_rang` (~227m), `song_cau` (~194m), `vinh_hao` (~21m — xác nhận anchor nằm sát đường sắt/QL1), `dau_giay` (~132m); `can_tho` và `phan_ri` vẫn 0 ảnh trong bbox. Wikimedia Commons không có ảnh bến cho cả 7 bến này.
- Giới hạn còn nguyên: ảnh street-level là đường dẫn tới bến, không phải bản vẽ đo đạc — `layout_90pct` vẫn `no` cho cả 19 bến.

