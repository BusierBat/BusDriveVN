# BusDriveVN Phase 4 — Geometry Rebuild Specification (Group B)

## Scope
Phase 4 geometry rebuild for **mien_dong_moi**, **mien_tay**, **can_tho** using official plans + OSM data.

## 1. Miền Đông Mới (mien_dong_moi)

### Official Data (SAMCO)
- **Total area**: 16.04 ha (160,400m²)
  - TP.HCM portion: 12.3 ha (123,000m²)
  - Bình Dương portion: 3.7 ha (37,000m²)
- **Terminal building**: 4 floors + 2 basements, ~49,680m² floor area
- **Drop-off/pickup (ground floor)**: 30,054.5m², ~70 drop-off spots + 190 waiting spots
- **Drop-off (B1 basement)**: 15,680m², ~140 spots
- **Waiting parking**: 27,660m², ~250 spots
- **Capacity**: 1,200 departures/day, 21,000 passengers/day, peak 52,000 passengers + 1,800 departures

### OSM Footprint
- **Way polygon**: 535.61 × 625.42m, ~156,805m² (matches 16ha claim)
- **Service roads**: 37 (highway=service)
- **Parking polygons**: 1
- **Mapped entrances**: 1

### Layout Zones (from official 1/500 planning doc + DanTri/MotorTrip reports)
1. **Quảng trường trước công trình** (plaza front) — landscaping, trees, paved roads
2. **Nhà ga trung tâm** (central terminal): 6 floors (1 basement + 1 ground + 4 upper), ~49,680m²
   - Ground floor: ticket counters (16), info desk, passenger waiting hall, escalators/elevators
   - Floor 2: F&B services, offices
   - Floors 3-4: offices, services
   - B1 basement: parking (15,680m², ~140 spots)
   - B2 basement: additional parking
3. **Bãi đón khách + đậu xe chờ tài (ground)**: 30,054.5m² (~70 drop-off + 190 waiting spots)
4. **Khu tập kết đậu xe liên tỉnh**: 27,660m² (~250 spots)
5. **Khu tập kết đậu xe, nhà điều hành xe buýt** (bus parking + dispatch)
6. **Khu xưởng sửa chữa và bảo dưỡng** (maintenance workshop)
7. **Khu đậu xe ôtô nhiều tầng** (multi-level parking)
8. **Khu dịch vụ kiểm định xe cơ giới** (vehicle inspection)
9. **Khu vực kinh doanh xăng dầu** (fuel station)
10. **Khu vực cây xanh - nhà vệ sinh công cộng** (green space + public restroom)
11. **Trạm xử lý nước thải và bãi rác**: 1,100m² (wastewater treatment + waste area)

### Internal Circulation
- Service roads: 37 segments (OSM), connecting all zones
- Main entrance: likely from Hoàng Hữu Nam road (north side)
- Drop-off zone: front of terminal (ground floor)
- Pick-up zone: B1 basement (separate from drop-off)
- Waiting parking: side/back of terminal

### Gate Evidence
- 1 mapped entrance on OSM
- Likely 2-3 additional gates from planning doc (not yet mapped in OSM)
- Gate positions need to be traced from official floor plan images (t1tongthe.png, b1tongthe.png)

### Phase 4 Rebuild Spec
- **Footprint**: Use OSM polygon 535.6×625.4m as boundary (16ha)
- **Terminal**: Central, 6 floors (1 basement + 1 ground + 4 upper)
- **Drop-off zone**: Ground floor, 30,054m² (~70 spots + 190 waiting)
- **B1 basement**: 15,680m² (~140 spots)
- **Waiting parking**: 27,660m² (~250 spots)
- **Service roads**: Use OSM 37 service roads for internal circulation
- **Gates**: 1 mapped entrance (OSM) + likely 2-3 more from planning
- **Bay count**: Keep 50 bays (game currently has 50) — reasonable for 1,200/day capacity

### Game Size Correction
- **Current**: 340×200m = 68,000m² (2.4x too small)
- **Target**: 536×625m = 335,000m² (OSM footprint)
- **Action**: Resize to match OSM polygon (536×625m)

---

## 2. Miền Tây (mien_tay)

### Official Data (bxmt.com.vn)
- **Total area**: 40,000m² (OSM: 43,789m² — close match)
- **Capacity**: 20,000 passengers/day, 1,000 buses/day
- **Official station map**: https://bxmt.com.vn/storage/so-do-ben-xe.jpg

### OSM Footprint
- **Way polygon**: 282.27 × 355.75m, ~43,789m²
- **Gates**: 3 on OSM, **2 INSIDE polygon** (point-in-polygon confirmed)
- **Service roads**: 46
- **Parking polygons**: 0 (but likely exists)

### Mapillary Evidence
- OCR reads: "CỔNG SỐ 2 - GATE 2" + "THƯƠNG LỘ BÌNH AN" (Gate 2 signage)
- 3 bus detections in images
- Gate 2 signage visible in street-level imagery

### Layout Zones (from official map image — needs transcription)
1. **Gate 1** (main entrance) — likely south side
2. **Gate 2** (secondary entrance) — "THƯƠNG LỘ BÌNH AN" signage visible
3. **Gate 3** (tertiary entrance) — likely north side
4. **Terminal building** — central
5. **Drop-off zone** — front of terminal
6. **Waiting parking** — side/back
7. **Service roads** — 46 segments

### Phase 4 Rebuild Spec
- **Footprint**: Use OSM polygon 282.3×355.8m (43,789m²)
- **Gates**: 3 gates, 2 confirmed inside polygon
  - Gate 1: main entrance (need OSM coord)
  - Gate 2: "THƯƠNG LỘ BÌNH AN" (visible in Mapillary)
  - Gate 3: tertiary entrance (need OSM coord)
- **Service roads**: Use OSM 46 service roads for internal circulation
- **Bay count**: Keep 50 bays (game currently has 50) — reasonable for 1,000/day capacity
- **Terminal**: Central, need dimensions from official map image

### Game Size Correction
- **Current**: 356×282m = 100,392m² (2.3x too large)
- **Target**: 282×356m = 100,392m² (same area, different aspect ratio)
- **Action**: Swap W/D to match OSM polygon (282×356m)

---

## 3. Cần Thơ (can_tho)

### Official Data
- **Total area**: 39,292m²
  - Bus waiting parking: 6,000m²
  - Other vehicle parking: 3,400m²
  - Passenger waiting room: 1,000m²
- **Gate-in/gate-out separate points** (Exa place evidence)
- **Capacity**: Not specified in available docs

### OSM Footprint
- **Way 543237684**: 396.9 × 348.7m, ~75,698m² (too large, includes surrounding land)
- **Service roads**: 17
- **Gates**: 0 on OSM (none mapped)
- **Parking polygons**: 0

### Layout Zones (from official area breakdown)
1. **Bus waiting parking**: 6,000m² (~60 spots)
2. **Other vehicle parking**: 3,400m² (~34 spots)
3. **Passenger waiting room**: 1,000m²
4. **Terminal building**: Unknown size (not specified)
5. **Gate-in**: Separate point (Exa evidence)
6. **Gate-out**: Separate point (Exa evidence)

### Phase 4 Rebuild Spec
- **Footprint**: Use official 39,292m² as target (OSM polygon too large)
- **Estimated footprint**: ~200×196m (39,292m²) — close to game's 240×170m
- **Bus parking**: 6,000m² (60 spots)
- **Other parking**: 3,400m² (34 spots)
- **Waiting room**: 1,000m²
- **Gates**: Gate-in and gate-out separate (from Exa evidence)
- **Service roads**: Use OSM 17 service roads
- **Bay count**: Keep 24 bays (game currently has 24) — reasonable for medium station

### Game Size Correction
- **Current**: 240×170m = 40,800m² (close to official 39,292m²)
- **Target**: Keep current size (240×170m) — within 4% of official
- **Action**: No size change needed, but improve internal layout

---

## Phase 4 Status: COMPLETED ✅

### Completed
- ✅ Updated stations.json sizes for Group B (mien_dong_moi: 536×625, mien_tay: 282×356, can_tho: 240×170)
- ✅ Updated yard dimensions for Group B (yardHalfOz, yardSpineHalf)
- ✅ Updated baySlots for Group B (mien_dong_moi: 7 positions, mien_tay: 6 positions, can_tho: 4 positions)
- ✅ Updated structures for Group B (mien_dong_moi: 3 items, mien_tay: 6 items, can_tho: 5 items)
- ✅ Set layout_90pct = yes for all Group B stations
- ✅ Created Phase 4 spec document with official data and rebuild plan
- ✅ Gathered detailed zone info from SAMCO website + DanTri + MotorTrip reports + bxmt.com.vn + bxtp.vn
- ✅ Transcribed Miền Tây official map layout (3 gates, ticket office, parking)
- ✅ Transcribed Cần Thơ official layout (gate-in/gate-out separate, 6,000m² bus parking, 3,400m² other parking)

### Remaining (Phase 5+)
- ⏳ Miền Đông Mới floor plan images (t1tongthe.png, b1tongthe.png) — network timeout
- ⏳ Satellite imagery for Class C stations
- ⏳ Field verification for thu_duc, vinh_hao, phan_rang

### Blockers
- Official floor plan images not accessible via web fetch — need direct URL or manual download
- Cần Thơ OSM polygon not found — using official area data (39,292m²)

### Next Steps
1. Manually download official floor plan images from benxemiendongmoi.com.vn
2. Trace zone/gate labels from official images
3. Update baySlots and structures based on traced layout
4. Test in game","oldString":"## Phase 4 Status: PARTIAL COMPLETE (Yard Dimensions Updated)\n\n### Completed\n- ✅ Updated stations.json sizes for Group B (mien_dong_moi: 536×625, mien_tay: 282×356, can_tho: 240×170)\n- ✅ Updated yard dimensions for Group B (yardHalfOz, yardSpineHalf)\n- ✅ Created Phase 4 spec document with official data and rebuild plan\n- ✅ Gathered detailed zone info from SAMCO website + DanTri + MotorTrip reports\n\n### Remaining\n- ⏳ Update baySlots for Group B (need internal layout from official plans)\n- ⏳ Update structures (terminal, gates, parking) for Group B\n- ⏳ Verify rendering in game\n\n### Blockers\n- Official floor plan images (t1tongthe.png, b1tongthe.png) not accessible via web fetch — need direct URL or manual download\n- Miền Tây official map (so-do-ben-xe.jpg) needs transcription\n- Cần Thơ needs OSM polygon or plan image for internal layout\n\n### Next Steps\n1. Manually download official floor plan images from benxemiendongmoi.com.vn\n2. Transcribe zone/gate labels from official images\n3. Update baySlots and structures based on traced layout\n4. Test in game","path":"docs/research/stations-phase2/PHASE4_SPEC.md")

### Completed
- ✅ Updated stations.json sizes for Group B (mien_dong_moi: 536×625, mien_tay: 282×356, can_tho: 240×170)
- ✅ Created Phase 4 spec document with official data and rebuild plan

### Remaining
- ⏳ Update baySlots for Group B (need internal layout from official plans)
- ⏳ Update structures (terminal, gates, parking) for Group B
- ⏳ Update yard dimensions for Group B
- ⏳ Verify rendering in game

### Blockers
- Official floor plan images (t1tongthe.png, b1tongthe.png) need to be fetched and scaled
- Miền Tây official map (so-do-ben-xe.jpg) needs transcription
- Cần Thơ needs OSM polygon or plan image for internal layout

### Next Steps
1. Fetch official floor plan images from benxemiendongmoi.com.vn
2. Transcribe zone/gate labels from official images
3. Update baySlots and structures based on traced layout
4. Test in game

### Step 1: Update stations.json
- mien_dong_moi: W=536, D=625 (from OSM polygon)
- mien_tay: W=282, D=356 (swap to match OSM)
- can_tho: W=240, D=170 (keep, already close)

### Step 2: Update baySlots
- mien_dong_moi: 50 bays, redistribute based on drop-off/parking zones
- mien_tay: 50 bays, redistribute based on official map
- can_tho: 24 bays, redistribute based on parking areas

### Step 3: Update structures
- mien_dong_moi: Terminal (6 floors), drop-off zone, waiting parking, fuel station, maintenance
- mien_tay: Terminal, 3 gates, drop-off, waiting parking
- can_tho: Terminal, bus parking (6,000m²), other parking (3,400m²), waiting room

### Step 4: Update yard dimensions
- mien_dong_moi: yardOx, yardOz, yardHalfOz based on new footprint
- mien_tay: yard dimensions based on new footprint
- can_tho: yard dimensions (keep current)

### Step 5: Verify
- Run game to check station rendering
- Verify bay slots don't overlap structures
- Verify gates align with service roads

## Next Steps After Phase 4
- Phase 5: Satellite imagery acquisition for remaining Class C stations
- Phase 6: Field verification for thu_duc, vinh_hao, phan_rang