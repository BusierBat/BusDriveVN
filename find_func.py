with open('tools/map_generator.py', 'r', encoding='utf-8') as f:
    lines = f.read().split('\n')
for i, line in enumerate(lines):
    if 'def _place_stations' in line:
        print(f'Found at line {i+1}')
        for j in range(i+1, min(i+30, len(lines))):
            print(f'{j+1}: {lines[j]}')
        break