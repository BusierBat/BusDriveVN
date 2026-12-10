import re
with open('tools/map_generator.py', 'r', encoding='utf-8') as f:
    content = f.read()
lines = content.split('\n')
# Search for station_place initialization
for i, line in enumerate(lines):
    if 'station_place' in line.lower():
        print(f'Line {i+1}: {line}')