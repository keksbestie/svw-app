#!/usr/bin/env python3
"""Fuegt neue Laufzeit-Texte (dyn.NNN) in alle fuenf Sprachdateien ein.
Aufruf: python3 tools/i18n_add.py texte.json
texte.json: { "deutscher Text mit {} als Platzhalter": ["en", "es", "fr", "tr"], ... }
Bereits vorhandene deutsche Texte werden uebersprungen. Die Platzhalter {} muessen in allen Sprachen gleich oft vorkommen."""
import json, re, sys
LANGS = ['en', 'es', 'fr', 'tr']
norm = lambda t: re.sub(r'\s+', ' ', t).strip()
def load(l): return json.load(open('lang/%s.json' % l, encoding='utf8'))
def save(l, d): json.dump(d, open('lang/%s.json' % l, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
new = json.load(open(sys.argv[1], encoding='utf8'))
files = {l: load(l) for l in ['de'] + LANGS}
have = {norm(v) for v in files['de'].values()}
nums = [int(k[4:]) for k in files['de'] if re.fullmatch(r'dyn\.\d+', k)]
n = max(nums) if nums else 0
added = skipped = 0
for de, tr in new.items():
    if norm(de) in have: skipped += 1; continue
    assert len(tr) == 4, de
    for t in tr: assert t.count('{}') == de.count('{}'), ('Platzhalter passen nicht', de, t)
    n += 1; key = 'dyn.%03d' % n
    files['de'][key] = de
    for l, t in zip(LANGS, tr): files[l][key] = t
    have.add(norm(de)); added += 1
for l, d in files.items(): save(l, d)
print('neu:', added, 'schon vorhanden:', skipped)
