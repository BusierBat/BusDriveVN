import json, os, sys, glob

sys.path.insert(0, '.')

# Load station defs
with open('docs/research/stations-phase2/station_defs.json', 'r', encoding='utf-8') as f:
    defs = json.load(f)

# Load generated stations
gen_files = glob.glob('generated/maps/stations.json', recursive=True)
if not gen_files:
    # Try alternate path
    gen_files = glob.glob('generated/**/stations.json', recursive=True)
    
gen_stations = None
for gf in gen_files:
    with open(gf, 'r', encoding='utf-8') as f:
        gen_stations = json.load(f)
    break

if gen_stations is None:
    print("ERROR: cannot find generated stations.json")
    sys.exit(1)

# Build lookup
gen_by_id = {s.get('id'): s for s in gen_stations}

# Compare
mismatches = []
for d in defs:
    sid = d['id']
    mg = gen_by_id.get(sid)
    if mg is None:
        mismatches.append(f"{sid}: NOT IN generated")
    else:
        dw = d.get('w')
        dd = d.get('d')
        gw = mg.get('width')
        gd = mg.get('depth')
        if dw is not None and dd is not None:
            if gw != dw or gd != dd:
                mismatches.append(f"{sid}: def w={dw} d={dd} -> gen w={gw} d={gd} baySlots={mg.get('baySlots')}")
        
if mismatches:
    print("MISMATCHES FOUND:")
    for m in mismatches:
        print(f"  {m}")
else:
    print("All station widths/depths MATCH between defs and generated output!")
    
# Also print baySlots comparison
print("\n--- baySlots comparison ---")
for d in defs:
    sid = d['id']
    mg = gen_by_id.get(sid)
    if mg:
        print(f"{sid}: def bays={d.get('bays')} -> gen baySlots={mg.get('baySlots')}")