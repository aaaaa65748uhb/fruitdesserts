"""Checks the theme's JSON templates against Shopify's section rules before upload.

Shopify silently drops a template it can't accept (for example a section with
more blocks than its max_blocks), and a missing home page template makes the
whole home page show "404 Page not found". Run: python3 scripts/check-templates.py
"""
import glob
import json
import os
import sys

THEME = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shopify-theme')
problems = []
schemas = {}
for path in glob.glob(os.path.join(THEME, 'sections', '*.liquid')):
    text = open(path, encoding='utf-8').read()
    if '{% schema %}' in text:
        body = text[text.index('{% schema %}') + 12:text.index('{% endschema %}')]
        schemas[os.path.basename(path)[:-7]] = json.loads(body)

files = glob.glob(os.path.join(THEME, 'templates', '*.json')) + glob.glob(os.path.join(THEME, 'sections', '*-group.json'))
for path in sorted(files):
    name = os.path.relpath(path, THEME)
    data = json.load(open(path, encoding='utf-8'))
    for sid, sec in data.get('sections', {}).items():
        schema = schemas.get(sec['type'])
        if schema is None:
            problems.append(f'{name}: "{sid}" uses unknown section type {sec["type"]}')
            continue
        blocks = sec.get('blocks', {})
        if schema.get('max_blocks') is not None and len(blocks) > schema['max_blocks']:
            problems.append(f'{name}: "{sid}" has {len(blocks)} blocks, max_blocks is {schema["max_blocks"]}')
        settings = {s['id']: s for s in schema.get('settings', []) if 'id' in s}
        for key, value in sec.get('settings', {}).items():
            if key not in settings:
                problems.append(f'{name}: "{sid}" has unknown setting {key}')
            elif settings[key]['type'] == 'select' and value not in [o['value'] for o in settings[key]['options']]:
                problems.append(f'{name}: "{sid}" setting {key} has invalid value {value!r}')
        block_types = {b['type']: b for b in schema.get('blocks', [])}
        for bid, block in blocks.items():
            btype = block_types.get(block['type'])
            if btype is None:
                if '@app' not in block_types and '@theme' not in block_types:
                    problems.append(f'{name}: "{sid}" block {bid} has unknown type {block["type"]}')
                continue
            bsettings = {s['id']: s for s in btype.get('settings', []) if 'id' in s}
            for key, value in block.get('settings', {}).items():
                if key not in bsettings:
                    problems.append(f'{name}: "{sid}" block {bid} has unknown setting {key}')
                elif bsettings[key]['type'] == 'select' and value not in [o['value'] for o in bsettings[key]['options']]:
                    problems.append(f'{name}: "{sid}" block {bid} setting {key} has invalid value {value!r}')
        if 'block_order' in sec and set(sec['block_order']) != set(blocks):
            problems.append(f'{name}: "{sid}" block_order does not match its blocks')
    if len(data.get('sections', {})) > 25:
        problems.append(f'{name}: more than 25 sections')

print('\n'.join(problems) if problems else f'All {len(files)} templates follow the section rules.')
sys.exit(1 if problems else 0)
