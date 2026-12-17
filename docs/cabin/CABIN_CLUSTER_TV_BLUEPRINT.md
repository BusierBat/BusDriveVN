# PHASE 2 BLUEPRINT – CLUSTER & TV REBUILD

## 1. MESH INVENTORY

### Cluster (current lines 827–910)
| Object | Name | Geometry | Material | Position | Rotation | Notes |
|--------|------|----------|----------|----------|----------|-------|
| Bay | `cabinClusterBay` | roundedBox(0.392, 0.249, 0.024, r=0.026) | M.dark | (0.66, 2.20, faceZ+0.016) | rx=CLUSTER_TILT(0.12) | Hốc bo tròn chứa màn |
| GlowRim | `cabinClusterGlowRim` | roundedBox(0.400, 0.257, 0.008, r=0.030) | M.clusterGlow | (0.66, 2.20, faceZ+0.016) | rx=CLUSTER_TILT | Vành sáng bo góc, đổi màu theo LED master |
| Screen | `cabinClusterScreen` | Plane(0.33, 0.193) | clusterScreenMat | (0.66, 2.20, faceZ) | rx=CLUSTER_TILT, ry=π | Canvas 768×450 |
| Glass | `cabinClusterGlass` | Plane(0.338, 0.201) | M.screenGlass | (0.66, 2.20, faceZ-0.002) | rx=CLUSTER_TILT, ry=π | raycast=() => {} |
| Vents L/R | (unnamed) | Torus(0.050, 0.008) + Circle(0.044) + 5 blades | M.brushed/M.vent/M.tick | (0.27/1.03, 2.375, faceZ) | — | 2 cửa gió tròn |
| Clock Bezel | `cabinClockBezel` | roundedBox(0.225, 0.072, 0.008, r=0.018) | M.piano | clockGroup local (0,0,-0.006) | — | raycast=() => {} |
| Clock Segments | 28 segments (4 digits × 7) | BoxGeometry(0.030/0.0055, 0.0055/0.026, 0.003) | M.clockDim/M.clockLit | local offsets | — | 7-segment HH:MM |
| Clock Ambient | `cabinClockAmbient` | Box(0.232, 0.003, 0.008) | M.ambient | (0.66, 2.332, faceZ+0.001) | — | Dải sáng dưới đồng hồ |

### TV (current lines 911–942)
| Object | Name | Geometry | Material | Position | Rotation | Notes |
|--------|------|----------|----------|----------|----------|-------|
| Frame H | (unnamed) | roundedBox(0.42, 0.008, 0.050, r=0.004) × 2 | M.brushed | (0.10, 2.338/2.092, DASH_RECESS_Z-0.017) | — | 2 thanh ngang |
| Frame V | (unnamed) | roundedBox(0.008, 0.246, 0.050, r=0.004) × 2 | M.brushed | (0.10±0.206, 2.215, DASH_RECESS_Z-0.017) | — | 2 thanh dọc |
| Screen | `cabinInfoScreen` | Plane(0.396, 0.231) | tvScreenMat | (0.10, 2.215, stackFaceZ-0.006) | ry=π | Canvas 960×560 |
| Glass | `cabinInfoGlass` | Plane(0.398, 0.233) | M.screenGlass | (0.10, 2.215, stackFaceZ-0.010) | ry=π | raycast=() => {} |
| Ambient | `cabinTvAmbient` | Box(0.396, 0.003, 0.008) | M.ambient | (0.10, 2.089, stackFaceZ-0.011) | — | Dải sáng dưới TV |
| Screws | 4× Cylinder(0.004, 0.004, 0.003, 8) | M.chrome | (0.10±0.204, 2.215±0.116, stackFaceZ-0.009) | rx=π/2 | raycast=() => {} | 4 ốc trang trí |

### Button Panel (current lines 944–980)
| Object | Name | Geometry | Material | Position | Rotation | Notes |
|--------|------|----------|----------|----------|----------|-------|
| Panel Base | `cabinButtonPanel` | roundedBox(0.34, 0.12, 0.052, r=0.016) | M.piano | (0.02, 2.03, btnPanelZ+0.027) | rx=DASH_TILT | Bệ nút |
| Panel Trim | `cabinButtonPanelTrim` | roundedBox(0.33, 0.004, 0.024, r=0.010) | M.brushed | (0.02, 2.090, btnPanelZ+0.011) | rx=DASH_TILT | Viền trên |
| Start | `cabinButton1` | Cylinder(0.024, 0.024, 0.012, 20) | M.piano | (-0.10, 2.040, btnPanelZ-0.004) | rx=π/2+DASH_TILT | Nút start |
| Start Ring | (unnamed) | Torus(0.027, 0.0035, 8, 20) | M.chrome | same as start | rx=DASH_TILT | Vành chrome |
| Start Indicator | (unnamed) | Box(0.024, 0.003, 0.003) | M.accent | (-0.10, 2.058, btnPanelZ-0.002) | rx=DASH_TILT | Đèn báo start |
| Small Buttons × 5 | `cabinButton2`–`cabinButton6` | roundedBox(0.030, 0.028, 0.014, r=0.006) | 5 emissive mats | (-0.03+i*0.042, 2.028, btnPanelZ-0.004) | rx=DASH_TILT | 5 nút chức năng |

## 2. MATERIAL INVENTORY (CABIN-ONLY, BOUNDED)

| Key | Color | Type | Roughness | Metalness | Usage |
|-----|-------|------|-----------|-----------|-------|
| M.dark | #0a0c12 | MeshStandardMaterial | 0.90 | 0.05 | Hốc cluster bay |
| M.clusterGlow | dynamic (LED master) | MeshStandardMaterial (emissive) | 0.50 | 0.20 | Vành sáng cluster |
| M.brushed | #8a8d95 | MeshStandardMaterial | 0.35 | 0.65 | Khung TV, cửa gió |
| M.vent | #1a1c24 | MeshStandardMaterial | 0.80 | 0.10 | Ruột cửa gió |
| M.tick | #2a2d35 | MeshStandardMaterial | 0.70 | 0.15 | Lát cửa gió |
| M.piano | #0c0e14 | MeshStandardMaterial | 0.15 | 0.10 | Bệ nút, bezel đồng hồ |
| M.clockDim | #1a2030 | MeshStandardMaterial (emissive low) | 0.60 | 0.05 | Segment tắt |
| M.clockLit | CLOCK_DEFAULT | MeshStandardMaterial (emissive high) | 0.30 | 0.10 | Segment sáng |
| M.chrome | #d8dbe0 | MeshStandardMaterial | 0.10 | 0.90 | Vành, ốc, cần số |
| M.accent | ICE_BLUE (#4a9fd8) | MeshStandardMaterial (emissive) | 0.40 | 0.30 | Đèn báo, chỉ điểm |
| M.ambient | CABIN_LED_COLOR (#e8c9a0) | MeshStandardMaterial (emissive) | 0.60 | 0.20 | Dải sáng ambient |
| M.screenGlass | #0a0c12, opacity 0.15 | MeshStandardMaterial (transparent) | 0.10 | 0.05 | Kính che màn |
| clusterScreenMat | CanvasTexture 768×450 | MeshBasicMaterial (map) | — | — | Màn cluster |
| tvScreenMat | CanvasTexture 960×560 | MeshBasicMaterial (map) | — | — | Màn TV |
| 5× buttonEmissive | #ff4040/#ffd23f/#2fb6ff/#f2f4f0/#35ffd6 | MeshStandardMaterial (emissive) | 0.36 | — | Nút chức năng |

**Total unique materials: ~18** (bounded, no per-frame allocation)

## 3. CANVAS RATIO RULE

```
Cluster:
  Design space: 384×225 (ratio 1.7067)
  Canvas:       768×450  (ratio 1.7067)
  Plane:        0.33×0.193 (ratio 1.7098) ✓
  → ctx.scale(canvas.width/384, canvas.height/225)

TV:
  Design space: 960×560 (ratio 1.7143)
  Canvas:       960×560  (ratio 1.7143)
  Plane:        0.396×0.231 (ratio 1.7143) ✓
  → ctx.scale(1, 1) (native resolution)
```

**RULE**: `plane.width / plane.height` MUST equal `canvas.width / canvas.height`.
Vi phạm → chữ/mã bị kéo co. Kiểm tra bằng `console.assert` trong dev.

## 4. CAMERA VISIBILITY CONSTRAINTS

```
Driver camera: position (0.65, 2.59, 4.98), target same, FOV 70°
Copilot camera: position (-0.35, 2.57, 4.98), FOV 70°

Steering wheel: center (0.65, 2.00, 5.58), ring top y≈2.21
  → Vành trên vô lăng che ~80% màn phẳng đặt ở y≤2.17
  → Cluster phải ở y ≥ 2.20 để nằm TRÊN tầm che
  → Tilt mặt màn 0.12 rad (cùng chiều tilt táp-lô) giúp đọc rõ từ ghế

TV center: (0.10, 2.215, stackFaceZ≈5.970)
  → Cao hơn vô lăng, không bị che
  → Góc nhìn từ ghế: Δy≈0.375, Δz≈-0.93 → angle≈-22° (nhìn xuống nhẹ) ✓

Button panel: y=2.03, z≈5.96
  → Dưới TV, trên cần số, tầm tay phải tài xế ✓
```

## 5. API LOCK LIST (DO NOT TOUCH)

```javascript
// Public API từ createDriverCabin():
{
  Dashboard, DriverArea, Windows, BodyShell,  // 4 nhóm cha
  cabinController: {
    setTelemetry(speed, rpm, gear, fuel, lights),
    setSteering(angle),
    setLedState(state),
    tickScreen(dt),          // gọi mỗi frame
    getTvTexture(),         // trả CanvasTexture
    setNeonColor(hex),
    setClockColor(hex),
  }
}

// Object names (tests reference these):
  "cabinClusterScreen"      → screens.cluster
  "cabinInfoScreen"         → screens.tv
  "cabinButton1"–"cabinButton6"
  "cabinSevenSegmentClock"
  "cabinClusterGlowRim"
  "cabinTvAmbient"
  "cabinClockAmbient"

// Data path (không đổi):
  lastTelemetry = { speed, rpm, gear, fuel, lights }
  lights = { headlights, left, right, hazard, emergency }
  reverseActive: boolean
  neonColor, clockColor: string (hex)
```

## 6. REBUILD PLAN (PHASE 5–6)

### 6.1 Cluster Rebuild (Phase 5)
**Giữ nguyên:**
- Object `cabinClusterScreen` + CanvasTexture 768×450
- Object `cabinClusterGlowRim` (đổi màu theo LED master)
- Object `cabinSevenSegmentClock` + 28 segments
- `drawCluster()` / `drawClock()` data path
- Vent geometry (2 cửa gió tròn)

**Đổi mới:**
- Bay: tăng kích thước nhẹ (0.42×0.28) để cảm giác "màn to" hơn, giữ roundedBox
- GlowRim: tăng độ dày emissive, thêm 2 dải LED dọc 2 bên (ice blue)
- Glass: giữ opacity 0.15, thêm reflection hint (fake, không thêm render pass)
- Bezel đồng hồ: đổi sang M.accent (ice blue) thay vì M.piano, hiện đại hơn
- Segment: tăng size 10%, đổi M.clockLit sang ice blue tone

### 6.2 TV Rebuild (Phase 6)
**Giữ nguyên:**
- Object `cabinInfoScreen` + CanvasTexture 960×560
- 4 screws chrome
- `cabinTvAmbient` glow strip
- TV mode cycle (3 modes: QR, code, BSOD-style, 12s interval)

**Đổi mới:**
- Frame: từ 4 thanh riêng lẻ → 1 roundedBox lớn (0.44×0.27×0.050, r=0.012) M.piano
  → cảm giác "hộp màn hình" liền mạch, như 10.1" Android tablet thực
- Bezel: M.dark viền mỏng 0.004 quanh màn
- Glass: giữ nguyên
- Ambient: đổi từ M.ambient sang M.accent (ice blue), 2 dải dưới TV
- Thêm 2 nút bấm vật lý nhỏ dưới TV (không đổi tên, chỉ visual)

### 6.3 Button Panel (Phase 6)
**Giữ nguyên:**
- 6 nút: `cabinButton1`–`cabinButton6`
- Start button geometry + ring + indicator
- 5 nút nhỏ emissive

**Đổi mới:**
- Bệ panel: tăng kích thước, thêm 2 dải LED ice blue dọc
- Nút nhỏ: đổi sang roundedBox với bevel mạnh hơn, thêm label texture (canvas 64×64)
- Start button: thêm ring glow (ice blue) thay vì chrome

## 7. PERFORMANCE BUDGET

| Metric | Limit (N5000/4GB) |
|--------|-------------------|
| Draw calls (cabin-only) | ≤ 80 |
| Unique textures | ≤ 20 |
| Triangles (cabin-only) | ≤ 5,000 |
| Per-frame allocations | 0 (reuse Vector3, Color) |
| Canvas updates | Only when data changes (dirty flag) |

**Checklist trước khi commit:**
- [ ] `mesh.material` không có `map` trùng (mỗi texture chỉ 1 lần)
- [ ] `geometry.dispose()` / `material.dispose()` trong cleanup
- [ ] Không `new THREE.Color()` trong loop
- [ ] Raycast disabled trên glass/strip (đã có)

## 8. TESTING CHECKLIST

```
1. Visual:
   - [ ] Cluster screen not stretched (ratio check)
   - [ ] TV screen not stretched (ratio check)
   - [ ] LED colors: ice blue, not neon green
   - [ ] 7-segment clock readable from driver seat

2. Functional:
   - [ ] Speed/RPM/gear/fuel update on cluster
   - [ ] TV mode cycle (3 modes, 12s)
   - [ ] LED master state changes glow colors
   - [ ] Start button indicator lights up

3. Regression:
   - [ ] Passenger compartment unchanged (interior.js lines 500+)
   - [ ] Camera switching works
   - [ ] Physics/controls unaffected
   - [ ] test_runtime_phases 24/24 pass

4. Performance:
   - [ ] Draw calls bounded
   - [ ] No memory leak after 10 min
   - [ ] FPS ≥ 30 on N5000
```

## 9. FILES TO MODIFY

| File | Lines | Change Type |
|------|-------|-------------|
| `js/cabin/CabinSystem.js` | 827–1006 (cluster/TV/buttons) | REBUILD visuals |
| `js/cabin/CabinSystem.js` | 1263–1365 (drawCluster/drawClock) | REBUILD canvas |
| `TASK_TRACKING.md` | — | Mark Phase 2 done, 5–6 in progress |
| `docs/cabin/CABIN_REBUILD_SPEC.md` | — | Append Phase 2 blueprint reference |

**DO NOT TOUCH:**
- `js/interior.js` (passenger compartment)
- `js/bus.js` (API contract)
- `js/camera.js` (camera positions)
- `js/main.js` (cleanup)
- `js/traffic/*` (user WIP)
- `js/RuntimeRoadGraph.js` (user WIP)

## 10. EXECUTION ORDER

```
1. Read current CabinSystem.js lines 827–1006 (DONE)
2. Read current drawCluster/drawClock (DONE)
3. Rebuild cluster visuals (bay, glow, glass, vents, clock bezel)
4. Rebuild TV visuals (frame, bezel, glass, ambient)
5. Rebuild button panel visuals (base, trim, buttons, start)
6. Rebuild drawCluster canvas (new layout, ice blue accents)
7. Rebuild TV canvas (3 modes, new styling)
8. Update TASK_TRACKING.md
9. Run syntax check
10. Run test_runtime_phases.mjs
11. Verify no regression in passenger compartment
```
