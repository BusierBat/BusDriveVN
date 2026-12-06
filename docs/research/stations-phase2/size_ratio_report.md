# BusDriveVN Station Size/Ratio Report (Web + OSM, no-image pass)

Date: 2026-12-05
Method: OSM way bbox/polygon-area estimate (equirectangular) + web official/secondary text claims. No satellite/street imagery measurement.

| Station | OSM bbox (m) | OSM area (m2) | OSM ratio L/W | Web area claims (m2) | Project WxD (m) | Proj ratio | Confidence |
|---|---:|---:|---:|---|---:|---:|---|
| Bến xe Nam Tuy Hòa (`nam_tuy_hoa`) | 125.12x118.49 | 7986.5 | 1.056 | 8250 | 190.0x140.0 | 1.357 | B |
| Bến xe Nha Trang (`nha_trang`) |  |  |  | 12000 | 240.0x170.0 | 1.412 | C |
| Bến xe Phan Rang (`phan_rang`) |  |  |  | 620 | 220.0x150.0 | 1.467 | C |
| Bến xe Phan Thiết (`phan_thiet`) | 121.84x150.19 | 9966.3 | 1.233 |  | 220.0x150.0 | 1.467 | C |
| Bến xe Miền Đông Mới (`mien_dong_moi`) | 535.61x625.42 | 156804.7 | 1.168 | 160000, 166742 | 340.0x200.0 | 1.7 | B |
| Bến xe Miền Tây (`mien_tay`) | 282.27x355.75 | 43788.5 | 1.26 | 39000, 47392.4, 47000 | 340.0x200.0 | 1.7 | B |
| Bến xe Trung tâm Cần Thơ (`can_tho`) |  |  |  |  | 240.0x170.0 | 1.412 | C |
| Bến xe Sông Cầu (`song_cau`) | 276.16x150.43 | 24436.3 | 1.836 |  | 140.0x100.0 | 1.4 | C |
| Bến xe Đông Hòa (`dong_hoa`) |  |  |  |  | 160.0x120.0 | 1.333 | C |
| Bến xe Ninh Hòa (`ninh_hoa`) |  |  |  |  | 180.0x130.0 | 1.385 | C |
| Bến xe Cam Ranh (`cam_ranh`) | 104.78x99.6 | 5648.4 | 1.052 |  | 200.0x140.0 | 1.429 | C |
| Bến xe Vĩnh Hảo (`vinh_hao`) |  |  |  |  | 170.0x120.0 | 1.417 | C |
| Bến xe Phan Rí (`phan_ri`) |  |  |  |  | 140.0x100.0 | 1.4 | C |
| Bến xe khách Xuân Lộc (`ham_thuan`) | 152.07x73.03 | 5586.1 | 2.082 |  | 150.0x110.0 | 1.364 | C |
| Bến xe Dầu Giây (`dau_giay`) | 91.32x172.06 | 15207.4 | 1.884 |  | 180.0x130.0 | 1.385 | C |
| Bến xe Long Thành (`long_thanh`) |  |  |  |  | 160.0x120.0 | 1.333 | C |
| Bến xe Biên Hòa (`bien_hoa`) | 130.57x155.36 | 11939.1 | 1.19 |  | 220.0x160.0 | 1.375 | C |
| Bến xe Hố Nai (`ho_nai`) | 88.64x105.46 | 5125.5 | 1.19 |  | 150.0x120.0 | 1.25 | C |
| Bến xe Thủ Đức (`thu_duc`) |  |  |  |  | 180.0x130.0 | 1.385 | C |

## Notes per station

### Bến xe Nam Tuy Hòa (`nam_tuy_hoa`)
- OSM: 1472940794 Phu Yen bus station bbox 125.12x118.49m area 7986.5m2
- Web: Bao Phu Yen (2012): Bến xe Nam Tuy Hòa diện tích 8.250m2 (đổi tên từ Bến xe Phú Lâm). Bến xe liên tỉnh Phú Yên 2.840m2.
- Sources: https://baophuyen.vn/82/76140/doi-ten-ben-xe-lien-tinh-va-ben-xe-phu-lam.html ; https://vinwonders.com/vi/wonderpedia/news/ben-xe-nam-tuy-hoa-dia-chi-so-dien-thoai-cac-nha-xe/

### Bến xe Nha Trang (`nha_trang`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: vexe24h: Bến xe phía Nam Nha Trang ~12.000 m2, >300 nhà xe/ngày (nhưng identity game node chưa chốt Bắc/Nam).
- Sources: https://vexe24h.vn/ben-xe-phia-nam-nha-trang/
- Note: Không có polygon OSM trong pass. Web claim 12.000m2 cho "bến phía Nam" (vexe24h) nhưng identity game node chưa chốt Bắc/Nam.

### Bến xe Phan Rang (`phan_rang`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: VinWonders: Bến xe Phan Rang ~620 m2, 2 tầng, >20 quầy vé, >90 hãng xe. Nguồn nhỏ/secondary; cần xác minh.
- Sources: https://vinwonders.com/vi/wonderpedia/news/ben-xe-phan-rang/
- Note: OSM node 6678202185 khớp coords; không có way polygon => không đo bbox/area từ OSM. Web claim 620m2 (VinWonders, secondary) có vẻ nhỏ bất thường so với bến tỉnh - cần xác minh.

### Bến xe Phan Thiết (`phan_thiet`)
- OSM: 671959431 Bến Xe Khách Bình Thuận, Phan Thiết bbox 50.43x42.89m area 943.4m2; 261183242 None bbox 121.84x150.19m area 9966.3m2
- Web: vexe24h: bến lớn tỉnh, địa chỉ Trần Quý Cáp; không thấy số m2 rõ.
- Sources: https://vexe24h.vn/ben-xe-phan-thiet/
- Note: OSM có 2 way gần coords: way 671959431 "Bến Xe Khách Bình Thuận, Phan Thiết" bbox 50.43x42.89m area 943.4m2 (rất nhỏ, có thể chỉ tòa/quầy) và way 261183242 (không tên) bbox 121.84x150.19m area 9966.3m2. CHƯA chốt way nào là ranh bến đầy đủ.

### Bến xe Miền Đông Mới (`mien_dong_moi`)
- OSM: 1178249798 Bến xe Miền Đông Mới bbox 535.61x625.42m area 156804.7m2; 718066047 Bến xe khu A đại học quốc gia (mới) bbox 157.78x133.96m area 11388.0m2
- Web: Trang chính thức benxemiendongmoi.com.vn: tổng diện tích >16 ha (gần gấp 3 bến cũ), phục vụ >7 triệu lượt/năm, ~21.000 khách/ngày, 1.200 lượt xe/ngày; 52.000 khách ngày cao điểm. Nhà ga trung tâm 4 tầng + 2 hầm, sàn ~49.680m2; tầng trệt 30.054,5m2 (70 chỗ đón, 190 chỗ đậu chờ tài); hầm B1 15.680m2 + bãi 27.660m2 (140 trả khách, 250 chờ tài).
- Sources: https://benxemiendongmoi.com.vn/Post/Detail/s/gioi-thieu ; https://benxemiendongmoi.com.vn/
- Note: OSM way 1178249798 "Bến xe Miền Đông Mới" bbox 535.61x625.42m area 156804.7m2 (~15.68ha) khớp claim >16ha. Way 718066047 là "Bến xe khu A ĐHQG (mới)" (khác bến, gần đó) - KHÔNG dùng làm footprint Miền Đông Mới.

### Bến xe Miền Tây (`mien_tay`)
- OSM: 227520322 Bến xe Miền Tây bbox 282.27x355.75m area 43788.5m2
- Web: Trang chính thức bxmt.com.vn: diện tích mở rộng 39.000m2 (1975), sau đó 47.392,4m2 (2004); công suất quy hoạch bến mới (An Phú Tây) 19,64ha (chưa phải bến hiện hữu). MIA.vn: >47.000m2.
- Sources: http://www.bxmt.com.vn/vi/gioi-thieu-chung-ve-ben-xe-mien-tay.html ; https://mia.vn/cam-nang-du-lich/thong-tin-ve-ben-xe-mien-tay-18169 ; https://tphcm.chinhphu.vn/quy-hoach-gan-20ha-lam-ben-xe-mien-tay-moi-10115061.htm

### Bến xe Trung tâm Cần Thơ (`can_tho`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: vexe24h: có địa chỉ cũ Nguyễn Trãi/Ninh Kiều; chưa có số m2. OSM node 4220621789 "Bến xe Trung tâm tp.Cần Thơ" tại Trần Hoàng Na/Cái Răng (khớp project coords).
- Sources: https://vexe24h.vn/ben-xe-can-tho/ ; https://www.openstreetmap.org/node/4220621789
- Note: Node OSM match 4220621789, không có polygon.

### Bến xe Sông Cầu (`song_cau`)
- OSM: 1309995036 Bến xe Thị xã Sông Cầu bbox 276.16x150.43m area 24436.3m2
- Web: vexe24h: chỉ có địa chỉ mơ hồ Sông Cầu, Phú Yên; không có m2/layout.
- Sources: https://vexe24h.vn/ben-xe-song-cau/
- Note: OSM way 1309995036 bbox 276.16x150.43m area 24436.3m2 (polygon).

### Bến xe Đông Hòa (`dong_hoa`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: Chưa có nguồn web mô tả bến; chỉ có tọa độ project/OSM note cũ.
- Note: Overpass/lookup chưa trả polygon trong pass này.

### Bến xe Ninh Hòa (`ninh_hoa`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: Nominatim/OSM có tên "Bến xe Ninh Hoà" gần QL1 Hòa Thắng; chưa có m2 web.
- Sources: https://nominatim.openstreetmap.org/
- Note: Nominatim match tên/coords; Overpass không trả polygon trong bán kính test.

### Bến xe Cam Ranh (`cam_ranh`)
- OSM: 1408821725 Bến xe Cam Ranh bbox 104.78x99.6m area 5648.4m2
- Web: Nominatim/OSM: "Bến xe Cam Ranh", 1 Lê Duẩn, Cam Ranh; chưa có số m2 web rõ.
- Sources: https://nominatim.openstreetmap.org/

### Bến xe Vĩnh Hảo (`vinh_hao`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: Project ref OSM node 11197199499 (public_transport=station) trên QL1 Vĩnh Hảo; không thấy dữ liệu bến xe quy mô/m2.
- Sources: https://www.openstreetmap.org/node/11197199499
- Note: Overpass/lookup chưa trả polygon trong pass này; có node ref cũ trong code.

### Bến xe Phan Rí (`phan_ri`)
- OSM:  OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" matches project coords; no polygon.
- Web: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" tại 11.1736079,108.5680489 (khớp project coords). vexe24h có trang Phan Rí Cửa.
- Sources: https://vexe24h.vn/ben-xe-phan-ri-cua/ ; https://www.openstreetmap.org/node/1613898132
- Note: OSM node 1613898132 "Bến Xe Khách Phan Rí Cửa" match coords. Không polygon.

### Bến xe khách Xuân Lộc (`ham_thuan`)
- OSM: 972748183 Bến xe Xuân Lộc bbox 152.07x73.03m area 5586.1m2
- Web: Project thực thể là Bến xe khách Xuân Lộc (OSM way 972748183 / node 11878252553). vexe24h: Thị trấn Gia Ray, Xuân Lộc, Đồng Nai.
- Sources: https://vexe24h.vn/ben-xe-xuan-loc/ ; https://www.openstreetmap.org/way/972748183

### Bến xe Dầu Giây (`dau_giay`)
- OSM: 973228296 Bến xe Dầu Giây bbox 91.32x172.06m area 15207.4m2
- Web: vexe24h: 1A, Xuân Thạnh, Thống Nhất, Đồng Nai. OSM way/node khớp.
- Sources: https://vexe24h.vn/ben-xe-dau-giay/ ; https://www.openstreetmap.org/way/973228296

### Bến xe Long Thành (`long_thanh`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: Chưa có hit OSM bus_station quanh tọa độ project; nguồn web chưa cho địa chỉ/m2 rõ cho đúng bến Long Thành.
- Note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.

### Bến xe Biên Hòa (`bien_hoa`)
- OSM: 970251629 Bến xe Biên Hòa bbox 130.57x155.36m area 11939.1m2
- Web: vexe24h: Số 4 Nguyễn Ái Quốc, P. Quang Vinh, TP. Biên Hòa, Đồng Nai. Không có m2 rõ.
- Sources: https://vexe24h.vn/ben-xe-bien-hoa/
- Note: OSM way 970251629 bbox 130.57x155.36m area 11939.1m2 (polygon).

### Bến xe Hố Nai (`ho_nai`)
- OSM: 970341390 Bến xe Hố Nai bbox 88.64x105.46m area 5125.5m2
- Web: OSM/Nominatim: Bến xe Hố Nai, Xa lộ Hà Nội, KP7, Long Bình, Đồng Nai (khớp coords).
- Sources: https://www.openstreetmap.org/way/970341390 ; https://nominatim.openstreetmap.org/

### Bến xe Thủ Đức (`thu_duc`)
- OSM: no measured way polygon in current pass (node-only / query miss / no way).
- Web: Không có OSM bus_station trùng coords project; danh tính "Bến xe Thủ Đức" cần chốt (khu vực Thủ Đức có nhiều bến/điểm).
- Sources: https://www.openstreetmap.org/
- Note: Không có OSM bus_station quanh coords project. Danh tính bến chưa chốt.
