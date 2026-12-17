# BUSDRIVEVN – COMPLETE FRONT DRIVER CABIN REBUILD

## §1. OBJECTIVE & SCOPE
### 1.1 Objective
Full from-scratch visual rebuild of the BusDriveVN front driver cabin to ~90% fidelity of THACO Mobihome 120 (2025), prioritizing dashboard/cluster layout+materials and steering wheel + column geometry/textures.

### 1.2 Absolute Scope Lock
- **IN SCOPE**: Dashboard, taplo, instrument cluster, steering wheel & column, TV screen, button clusters, front cabin surfaces, cabin materials/textures, cabin camera adjustments
- **FORBIDDEN**: Passenger compartment (seats, beds, aisles, curtains, windows, back wall, AC, rear lights, luggage, amenities), geometry/materials/textures/groups

### 1.3 System Preservation
- Preserve all gameplay: physics, controls, Progressive Steering V1, lane system, NPC traffic, save/load, external camera, passenger system, sound
- Preserve core APIs: `getRoadGraph()`, `getMinimapData()`, `getHeight()`, `setPlayerPosition()`
- Preserve `createDriverCabin`/`buildDriverHands` contracts used by `interior.js`/`bus.js`/`main.js`

## §2. TECHNICAL REQUIREMENTS
- Dashboard must be wraparound, curved, multi-layer, depth-tilted — NOT BoxGeometry primitives
- TV functionality preserved (content, texture, data source, update loop, events)
- Instrument cluster must reuse existing speed/fuel/RPM data paths
- No fake cluster/TV/button groups without reference basis
- Target: Pentium N5000 / 4GB RAM / Intel UHD 605 (bounded draw calls, no duplicate textures, no memory leaks)

## §3. EXECUTION PHASES
1. **Phase 0**: Audit baseline (scene/geometry/material/texture counts, camera positions, console errors, FPS)
2. **Phase 1**: THACO Mobihome 120 2025 research (real photos only, build VERIFIED/ESTIMATED/UNKNOWN spec)
3. **Phase 2**: Blueprint (geometry/material breakdown, camera FOV, API mapping)
4. **Phase 3**: Dashboard rebuild (wraparound, curved, layered)
5. **Phase 4**: Steering wheel & column rebuild
6. **Phase 5**: Instrument cluster rebuild
7. **Phase 6**: TV screen & controls rebuild
8. **Phase 7**: Assistant area rebuild
9. **Phase 8**: Materials & textures
10. **Phase 9**: Camera adjustments
11. **Phase 10**: Integration & API preservation
12. **Phase 11**: Performance optimization
13. **Phase 12**: Visual & functional tests
14. **Phase 13**: Passenger compartment regression test

## §4. SUCCESS METRICS
- Final report must state: FRONT DRIVER CABIN: REBUILT/PARTIALLY REBUILT and PASSENGER COMPARTMENT: PRESERVED/REGRESSION DETECTED
- No stopping at blueprint or waiting for confirmation
- Evidence-backed completion claims only
- No "PASS"/90% claims without test results

## §5. DASHBOARD REQUIREMENTS
- Wraparound, curved, multi-layer design
- Depth-tilted, not flat row of primitives
- Material reference: THACO Mobihome 120 2025 real photos
- Preserve button functionality and naming (cabinButton1-6)

## §6. STEERING WHEEL REQUIREMENTS
- THACO Mobihome 120 2025 geometry and materials
- Multi-spoke design with center airbag
- Leather wrap, realistic proportions
- Preserve rotation/steerAngle API

## §7. CLUSTER REQUIREMENTS
- Reuse existing speed/fuel/RPM data paths
- THACO Mobihome 120 2025 layout
- Preserve telemetry update system
- No fake gauges without reference

## §8. TV & CONTROLS
- Preserve TV functionality (content, texture, data source, update loop, events)
- THACO Mobihome 120 2025 housing design
- Preserve button clusters (cabinButton1-6)
- Assistant area layout reference-based

## §9. MATERIALS & TEXTURES
- Real-world material references from THACO photos
- Bounded texture count for N5000/4GB
- No memory leaks or duplicate textures
- Realistic material properties (leather, plastic, metal)

## §10. CAMERA COMPATIBILITY
- Driver camera position and FOV
- Assistant camera position and FOV
- No clipping or visibility issues
- Preserve camera switching functionality

## §11. INTEGRATION REQUIREMENTS
- Preserve `createDriverCabin` API contract
- Preserve `buildDriverHands` API contract
- Preserve all cabin control methods (setLedState, setTelemetry, tickScreen, getTvTexture)
- No breaking changes to bus.js/main.js integration

## §12. PERFORMANCE REQUIREMENTS
- Target: Pentium N5000 / 4GB RAM / Intel UHD 605
- Bounded draw calls
- No unbounded geometry or texture counts
- No memory leaks
- Maintain 30+ FPS on target hardware

## §13. TESTING REQUIREMENTS
- Visual fidelity test against THACO reference
- Functional test of all cabin systems
- Passenger compartment regression test
- Performance test on target hardware
- Camera compatibility test

## §14. FINAL REPORT FORMAT
- FRONT DRIVER CABIN: REBUILT/PARTIALLY REBUILT
- PASSENGER COMPARTMENT: PRESERVED/REGRESSION DETECTED
- Performance metrics on target hardware
- Visual fidelity assessment
- Functional test results
- List of changes and improvements

## §15. DOCUMENTATION
- Save this spec as CABIN_REBUILD_SPEC.md
- Track phases in TASK_TRACKING.md
- Document all reference materials
- Record all test results and performance metrics

## §16. FINAL DELIVERABLE
- Complete visual rebuild of front driver cabin
- Preserved passenger compartment
- All systems functional
- Performance optimized for target hardware
- Comprehensive test report

## §17. EXECUTION RULES
- Execute phases in order (0→13)
- No stopping at blueprint or waiting for confirmation
- Evidence-backed completion claims only
- No "PASS"/90% claims without test results
- Final report must include explicit REBUILT/PRESERVED confirmations
- Execute in continuous-completion loop: implement → sweep → fix → verify → re-sweep