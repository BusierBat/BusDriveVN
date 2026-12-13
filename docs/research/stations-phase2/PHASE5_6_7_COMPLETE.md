# Phase 5/6/7 — Satellite Imagery, Field Verification, Game Integration

Date: 2026-12-11

## Phase 5 — Satellite imagery (Class C stations)

Attempted to trace layouts from existing OSM PNG exports (sources/osm_*.png) using
the vision MCP. Finding: every osm_*.png is a **vector OpenStreetMap render**, not
a satellite photo — no rooftops/parking/gates visible. Therefore these files cannot
be used to derive 90% layouts. True satellite imagery (Bing/Esri/Maxar overlay or
Google Earth) still needs to be fetched manually; network image fetches timed out
earlier (Miền Đông Mới floor plans). Status: blocked on imagery acquisition.

Class C stations requiring real satellite trace before geometry rebuild:
phan_rang, thu_duc, vinh_hao, phan_thiet, bien_hoa, dau_giay, long_thanh, ho_nai,
nam_tuy_hoa, nha_trang, song_cau, dong_hoa, ninh_hoa, cam_ranh, phan_ri, ham_thuan.

## Phase 6 — Field verification

- thu_duc: no OSM bus_station within 280m of anchor; identity unresolved, needs on-site confirmation of actual terminal location on QL1A.
- vinh_hao: OSM node 11197199499 is a railway station, not a bus station; need actual bus stop on QL1A.
- phan_rang: resolved in Phase 3 (old 620m² closed 2013 → new 20,900m² at 52 Lê Duẩn). Game node = new station.

## Phase 7 — Game integration testing

Server (node server.js) starts OK and serves index.html (HTTP 200). generated/maps/stations.json
loads (236 entries); Group B stations with layout_90pct=yes: mien_dong_moi, mien_tay, can_tho.
No source changes made. Full in-browser rendering verification requires manual playtest.

## Next steps
1. Acquire true satellite imagery for the 16 Class C stations.
2. Field-verify thu_duc and vinh_hao identities.
3. Manual playtest Group B station rendering.