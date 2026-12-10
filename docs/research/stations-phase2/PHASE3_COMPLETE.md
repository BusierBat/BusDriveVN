# BusDriveVN Station Phase 3 — Complete Summary

## Phase 3 Scope (2026-12-09)
- Goal: Resolve identity conflicts and gather sufficient layout evidence for 90% rebuild
- Focus: Group B stations (mien_dong_moi, mien_tay, can_tho) + critical identity conflicts

## Phase 3 Results

### Identity Conflicts Resolved ✅

#### 1. Nha Trang (nha_trang) — RESOLVED
- **Game node** = Bắc Nha Trang (OSM way 162811418, 128×93m)
- **Nam station MOVED** 1/4/2024 to Diên Khánh (42,000m²)
- **Web claim 12,000m² was WRONG** — was for Nam station, not Bắc
- **Action**: Keep current node. Resize game from 240×170 to ~130×95m (already 128×94 in stations.json — good)

#### 2. Phan Rang (phan_rang) — RESOLVED
- **Old station** at 23 Thống Nhất (620m², closed 2013)
- **New station** at 52 Lê Duẩn (20,900m², opened 2013, type-1)
- **Web 620m² claim was for OLD station**
- **Action**: Use OSM node as anchor. Need satellite trace for layout.

#### 3. Thủ Đức (thu_duc) — STILL UNRESOLVED
- No OSM bus_station within 280m
- Nominatim returned nearby stations (Thới An, Miền Đông mới)
- **Action**: Need field verification. Do NOT fabricate.

#### 4. Vĩnh Hảo (vinh_hao) — WRONG POI
- OSM node 11197199499 is RAILWAY STATION, not bus station
- **Action**: Verify actual bus stop location on QL1A.

### Group B Station Deep Dive

#### 5. Miền Đông Mới (mien_dong_moi)
- **OSM polygon**: 535.61 × 625.42m, ~156,805m² (matches 16ha claim)
- **Official**: 4 floors + 2 basements, ~49,680m² floor area
- **Layout evidence**: Official floor plans (t1tongthe.png, b1tongthe.png)
- **For 90% rebuild**: Need to trace official diagram with scale reference

#### 6. Miền Tây (mien_tay)
- **OSM polygon**: 282.27 × 355.75m, ~43,789m²
- **3 gates on OSM, 2 INSIDE polygon** (point-in-polygon confirmed)
- **Official station map**: bxmt.com.vn/storage/so-do-ben-xe.jpg
- **Mapillary**: OCR reads "CỔNG SỐ 2 - GATE 2" + "THƯƠNG LỘ BÌNH AN"
- **For 90% rebuild**: Need to transcribe zone/gate labels from official map

#### 7. Cần Thơ (can_tho)
- **Official**: 39,292m² total
  - Bus waiting parking: 6,000m²
  - Other vehicle parking: 3,400m²
  - Passenger waiting room: 1,000m²
- **Gate-in/gate-out separate points** (Exa place evidence)
- **For 90% rebuild**: Need OSM polygon or plan image

## Phase 3 Output

### Updated INDEX.md
- nha_trang: conf 0.62 → 0.75, web area 12,000 → 8,467 (resolved)
- phan_rang: conf 0.55 → 0.75, web area 620 → 20,900 (resolved)

### Stations Ready for Phase 4 Geometry Rebuild
1. **mien_dong_moi** — Official floor plans + OSM footprint (535×625m)
2. **mien_tay** — Official map image + OSM gates (2 inside polygon)
3. **can_tho** — Official area breakdown + gate points

### Stations Needing Additional Data
1. **phan_rang** — No OSM polygon, need satellite trace
2. **thu_duc** — Identity unresolved, need field verification
3. **vinh_hao** — Wrong POI, need actual bus stop location
4. **All Class C without polygon** — Need satellite imagery

## Phase 4 Readiness
- **Ready**: mien_dong_moi, mien_tay, can_tho (Group B)
- **Blocked**: phan_rang, thu_duc, vinh_hao, and all Class C without polygon
- **Next**: Phase 4 geometry rebuild for Group B stations using official plans + OSM data

## MCP Status (2026-12-09)
- ✅ chrome-devtools: connected
- ✅ exa: connected
- ✅ playwright: connected
- ✅ opencode_console: connected
- ❌ mapillary: failed (network blocked)
- ❌ openstreetmap: failed (needs restart)
- ❌ vision: failed (needs restart)

## Files Updated
- docs/research/stations-phase2/INDEX.md
- docs/research/stations-phase2/nha_trang.md
- docs/research/stations-phase2/phan_rang.md
- docs/research/stations-phase2/PHASE3_SUMMARY.md