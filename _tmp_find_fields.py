import re
with open('tools/map_generator.py', 'r', encoding='utf-8') as f:
    content = f.read()
lines = content.split('\n')
results = []
for i, line in enumerate(lines):
    if '"width"' in line and ('station' in line.lower() or 's' in line.lower() or 'sd' in line.lower()):
        results.append(f'Line {i+1}: {line}')
    if '"depth"' in line and ('station' in line.lower() or 's' in line.lower() or 'sd' in line.lower()):
        results.append(f'Line {i+1}: {line}')
for r in results[:20]:
    print(r)