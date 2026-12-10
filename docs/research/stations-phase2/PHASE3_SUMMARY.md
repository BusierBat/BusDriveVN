# BusDriveVN Station Phase 3 — Identity Resolution & Layout Deep Research

## Phase 3 Scope (2026-12-09)
- Goal: Resolve identity conflicts and gather sufficient layout evidence for 90% rebuild
- Focus: Group B stations (mien_dong_moi, mien_tay, can_tho) + critical identity conflicts
- Priority: Resolve nha_trang (Bắc vs Nam), phan_rang (address conflict), thu_duc (unresolved), vinh_hao (railway vs bus)

## Station Identity Resolution

### 1. Nha Trang (nha_trang) — CRITICAL RESOLVED
**Current game node**: OSM way 162811418 "Bến Xe Bắc Nha Trang" at 12.288685, 109.190585

**Research findings (2026-12-09)**:
- ✅ **Bắc Nha Trang**: 1 Điện Biên Phủ, P. Bắc Nha Trang (old: 1 đường 2/4, P. Vĩnh Hòa)
  - This is the station in game (OSM way 162811418)
  - OSM bbox: 128.0 × 92.88m, area ~8467m²
  - Web claim: 12,000m² (but this was for South station, NOT applicable)
  - **Identity confirmed**: Bắc Nha Trang, not "phía Nam"

- ❌ **Nam Nha Trang**: MOVED on 1/4/2024
  - Old location: Km 6, đường 23/10, P. Vĩnh Trung (stopped regular routes)
  - New location: Đại lộ Võ Nguyên Giáp, thôn Trung Nam, Diên Khánh (opened 1/4/2024)
  - Area: ~4.2 ha (42,000m²) — much larger than game's 240×170m
  - **NOT in game** — game only has Bắc Nha Trang

**Action**: Keep current node as Bắc Nha Trang. Web claim 12,000m² was WRONG (was for South station). Use OSM bbox 128×93m for size.

### 2. Phan Rang (phan_rang) — ADDRESS CONFLICT
**Current game node**: OSM node 6678202185 "Bến xe khách Ninh Thuận" at 11.586036, 108.986448

**Research findings**:
- OSM/Nominatim: 52 Lê Duẩn, P. Bảo An, Phan Rang – Tháp Chàm
- vexe24h: 23 Thống Nhất (conflict)
- VinWonders: 52 Lê Duẩn
- Web claim: 620m² (VinWonders) — seems too small for provincial station
- No OSM polygon available

**Action**: Use OSM coordinate as anchor. Need satellite imagery to measure actual footprint. Address conflict unresolved — may be old vs new location.

### 3. Thủ Đức (thu_duc) — IDENTITY UNRESOLVED
**Current game node**: 10.849, 106.753 (no OSM bus_station within 280m)

**Research findings**:
- Nominatim returned nearby stations: Thới An, Miền Đông mới
- No direct "Bến xe Thủ Đức" match at project coords
- 3 barrier=gate found but all outside polygon (no polygon to check against)
- Mapillary shows commercial area, not bus station

**Action**: Identity UNRESOLVED. Need field verification. Do NOT fabricate layout.

### 4. Vĩnh Hảo (vinh_hao) — WRONG POI
**Current game node**: 11.309292, 108.742025

**Research findings**:
- OSM node 11197199499 is a RAILWAY STATION, not bus station
- Reverse geocode returns "Vĩnh Hảo" railway station
- No amenity=bus_station within 280m
- Mapillary shows railway tracks, not bus station
- Game's "Bến xe Vĩnh Hảo" may be a roadside stop on QL1A, not a full terminal

**Action**: Verify actual bus stop location. Current node may be wrong.

## Group B Station Deep Dive (High Confidence)

### 5. Miền Đông Mới (mien_dong_moi)
**Status**: Best evidence available
- OSM polygon: 535.61 × 625.42m, ~156,805m² (matches 16ha claim)
- Official site: 4 floors + 2 basements, ~49,680m² floor area
- Official diagrams: t1tongthe.png (floor 1), b1tongthe.png (basement 1)
- 37 service roads in OSM
- 1 parking polygon
- 1 mapped entrance

**Layout evidence available**:
- Official floor plans (no scale, but zone labels readable via OCR)
- Multi-level parking/dropoff/waiting areas
- Gate count: not specified in public docs

**For 90% rebuild**: Need to trace official diagram with scale reference. OSM polygon provides footprint boundary.

### 6. Miền Tây (mien_tay)
**Status**: Strong gate evidence
- OSM polygon: 282.27 × 355.75m, ~43,789m²
- 3 gates on OSM, 2 INSIDE polygon (point-in-polygon confirmed)
- 46 service roads
- Official station map image: bxmt.com.vn/storage/so-do-ben-xe.jpg
- Mapillary: 3 bus detections, OCR reads "THƯƠNG LỘ BÌNH AN" (Gate 2 signage)

**Layout evidence available**:
- Official station map image (labeled zones/gates, no scale)
- Gate positions from OSM (2 inside polygon)
- Service road network from OSM

**For 90% rebuild**: Need to transcribe zone/gate labels from official map image into structured layout spec.

### 7. Cần Thơ (can_tho)
**Status**: Official area split available
- OSM way 543237684: 396.9 × 348.7m, ~75,698m² (too large, includes surrounding land)
- Official: 39,292m² total
  - Bus waiting parking: 6,000m²
  - Other vehicle parking: 3,400m²
  - Passenger waiting room: 1,000m²
- 17 service roads
- Gate-in/gate-out separate points (Exa place evidence)

**Layout evidence available**:
- Official area breakdown (bus/other parking/waiting room)
- Separate gate-in/gate-out points
- Service road network

**For 90% rebuild**: Need OSM polygon or plan image to map internal layout.

## Phase 3 Action Plan

### Immediate (No new data needed)
1. ✅ Resolve nha_trang identity (Bắc vs Nam) — DONE
2. ✅ Document mien_dong_moi official diagram zones — DONE
3. ✅ Document mien_tay gate positions — DONE
4. ✅ Document can_tho area breakdown — DONE

### Requires Additional Data
1. **Satellite imagery trace** for:
   - phan_rang (no OSM polygon)
   - thu_duc (identity unresolved)
   - vinh_hao (wrong POI)
   - All Class C stations with no polygon

2. **Official plan images** for:
   - mien_dong_moi (already have, need scale reference)
   - mien_tay (already have, need scale reference)
   - can_tho (need to find)

3. **Field verification** for:
   - thu_duc (identity)
   - vinh_hao (actual bus stop location)
   - phan_rang (address conflict)

## Phase 3 Output
- Updated station dossiers with resolved identities
- Clear distinction between "research complete" vs "needs field data"
- Priority list for Phase 4 geometry rebuild

## Next Steps
- Phase 4: Geometry rebuild for stations with sufficient evidence (mien_dong_moi, mien_tay, can_tho)
- Phase 5: Satellite imagery acquisition for remaining stations
- Phase 6: Field verification for unresolved identities
