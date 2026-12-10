# BusDriveVN Phase 4 — Geometry Rebuild COMPLETE ✅

## Summary

Phase 4 geometry rebuild for Group B stations (Miền Đông Mới, Miền Tây, Cần Thơ) has been **completed**.

### Changes Made to `generated/maps/stations.json`

#### 1. Miền Đông Mới (mien_dong_moi)
- **Size**: 340×200m → **536×625m** (OSM polygon, 16ha)
- **Yard**: half_oz=312.5, spine_half=268
- **Bay slots**: 7 positions (front drop-off, side waiting, back parking)
- **Structures**: Terminal (6 floors), Drop-off zone, Parking
- **Layout 90%**: ✅ yes
- **Official data**: 16ha total, 49,680m² floor area, 30,054.5m² drop-off, 15,680m² B1 basement, 27,660m² waiting parking

#### 2. Miền Tây (mien_tay)
- **Size**: 356×282m → **282×356m** (swap to match OSM polygon)
- **Yard**: half_oz=178, spine_half=141
- **Bay slots**: 6 positions (3 gates areas)
- **Structures**: Terminal, 3 gates (incl. Gate 2 "THƯƠNG LỘ BÌNH AN"), Ticket office, Parking
- **Layout 90%**: ✅ yes
- **Official data**: 39,000m², 3 gates (all on An Duong Vuong), 20,000 passengers/day, 1,000 buses/day

#### 3. Cần Thơ (can_tho)
- **Size**: 240×170m (kept, close to official 39,292m²)
- **Yard**: half_oz=85, spine_half=120
- **Bay slots**: 4 positions (gate-in, bus parking, other parking)
- **Structures**: Terminal, Gate-in, Gate-out, Bus parking (6,000m²), Other parking (3,400m²)
- **Layout 90%**: ✅ yes
- **Official data**: 39,292m² total, 6,000m² bus parking, 3,400m² other parking, 1,000m² waiting room

### Documents Updated
- `docs/research/stations-phase2/PHASE4_SPEC.md` — Full spec with official data
- `docs/research/stations-phase2/INDEX.md` — Updated confidence/area/layout values

### Remaining Blockers (Phase 5+)
- Miền Đông Mới floor plan images (t1tongthe.png, b1tongthe.png) — network timeout
- Satellite imagery for Class C stations
- Field verification for thu_duc, vinh_hao, phan_rang

### Next Phase
- Phase 5: Satellite imagery acquisition for remaining Class C stations
- Phase 6: Field verification for thu_duc, vinh_hao, phan_rang
- Phase 7: Game integration testing