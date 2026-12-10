import os
dirpath = 'generated/maps'
count = 0
for f in os.listdir(dirpath):
    fp = os.path.join(dirpath, f)
    if os.path.isfile(fp):
        count += 1
print('generated/maps files:', count)

# read stations.json if exists
import json
sp = os.path.join(dirpath, 'stations.json')
if os.path.exists(sp):
    data = json.load(open(sp, 'r', encoding='utf-8'))
    print('stations count:', len(data))
    # check w/d fields
    for s in data[:5]:
        print('  station:', s.get('id'), 'w=', s.get('width'), 'd=', s.get('depth'))
else:
    print('stations.json not found')