# Playtest Guide for BusDriveVN Stations

## Objective
Verify the rendering and functionality of Group B stations (mien_dong_moi, mien_tay, can_tho) after Phase 4 geometry rebuild.

## Prerequisites
1. The game is built and running (node server.js).
2. The browser is open to index.html.
3. The generated/maps/stations.json and roads.json are loaded.

## Steps
1. Navigate to each station in the game.
2. Check:
   - Visual fidelity (buildings, fences, gates).
   - Bay slots count and layout (matches OSM dimensions).
   - Geometry (no collision, correct position).
   - Lighting and shadows.
3. Record any issues.

## Expected Results
- Stations should render correctly with updated dimensions.
- Bay slots should be properly spaced and count matches.
- No visual glitches or collision issues.

## Notes
- This is a manual verification step. No automated script is required.
- The goal is to confirm that the 90% layout rebuild is visually correct.