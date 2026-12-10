import json
d = json.load(open('generated/maps/stations.json'))
print("Total stations:", len(d))
# Check first 5
for i in range(min(5, len(d))):
    s = d[i]
    print(f"{s.get('id')}: w={s.get('w')}, d={s.get('d')}, width={s.get('width')}, depth={s.get('depth')}")
# Check all w/d
has_w = sum(1 for s in d if s.get('w') is not None)
has_d = sum(1 for s in d if s.get('d') is not None)
no_w = sum(1 for s in d if s.get('w') is None)
no_d = sum(1 for s in d if s.get('d') is None)
print(f"has w: {has_w}, has d: {has_d}, no w: {no_w}, no d: {no_d}")
# Show stations without w/d
no_wd = [(s.get('id'), s.get('w'), s.get('d')) for s in d if s.get('w') is None or s.get('d') is None]
print(f"Stations without w/d: {len(no_wd)}")
if no_wd:
    for item in no_wd[:10]:
        print(f"  {item}")