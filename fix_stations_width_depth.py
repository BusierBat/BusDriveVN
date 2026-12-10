import json

# Load stations.json
with open('generated/maps/stations.json', 'r', encoding='utf-8') as f:
    stations = json.load(f)

# Fix: Add width/depth from w/d
for station in stations:
    if station.get('w') is not None:
        station['width'] = station['w']
    if station.get('d') is not None:
        station['depth'] = station['d']

# Save back
with open('generated/maps/stations.json', 'w', encoding='utf-8') as f:
    json.dump(stations, f, indent=2, ensure_ascii=False)

print(f"Fixed {len(stations)} stations: added width/depth from w/d")
print(f"Sample: {stations[0]['id']}: width={stations[0].get('width')}, depth={stations[0].get('depth')}")