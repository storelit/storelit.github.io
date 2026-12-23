"""Writes the letters' outlines for the page, which builds its last word out of pictures. Run: python3 studio/outlines.py"""
import json
import os

import letters

out = {}
for ch in 'SHPT':
    wide, _ = letters.GLYPHS[ch]
    out[ch] = {'w': wide, 'shapes': [[[round(x, 3), round(y, 3)] for x, y in letters.rounded(s, 4)] for s in letters.GLYPHS[ch][1]]}
json.dump({'h': round(letters.H, 4), 'letters': out}, open(os.path.join(os.path.dirname(__file__), '../src/letters.json'), 'w'), separators=(',', ':'))
