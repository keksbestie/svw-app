#!/usr/bin/env python3
"""Taegliche Auto-Uebersetzung der festen Oberflaechentexte.
1) tools/i18n_extract.py (2x) holt neue deutsche Texte aus index.html in lang/de.json.
2) Fehlende Schluessel in en/es/fr/tr werden mit DeepL uebersetzt.
Ohne Schluessel (Umgebungsvariable DEEPL_API_KEY) passiert nichts: sauberes Warten, Exit 0.
Der Schluessel steht nur als GitHub-Secret, nie im Repository."""
import os, sys, json, re, subprocess, urllib.request, urllib.parse

KEY = os.environ.get('DEEPL_API_KEY', '').strip()
if not KEY:
    print('Kein DEEPL_API_KEY gesetzt: nichts zu tun, warte auf den Schluessel.')
    sys.exit(0)
HOST = 'api-free.deepl.com' if KEY.endswith(':fx') else 'api.deepl.com'
TARGET = {'en': 'EN-GB', 'es': 'ES', 'fr': 'FR', 'tr': 'TR'}
MAX_CHARS = 100000  # Schutz fuers Gratis-Kontingent (500000 pro Monat)

for _ in range(2):
    subprocess.run([sys.executable, 'tools/i18n_extract.py'], check=True, stdout=subprocess.DEVNULL)

def load(l): return json.load(open('lang/%s.json' % l, encoding='utf8'))
def save(l, d): json.dump(d, open('lang/%s.json' % l, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
de = load('de')
PH = re.compile(r'\{\}')
used, added = 0, 0
for lang, tgt in TARGET.items():
    d = load(lang)
    todo = [k for k, v in de.items() if v.strip() and not d.get(k, '').strip()]
    if not todo: continue
    for i in range(0, len(todo), 40):
        chunk = todo[i:i + 40]
        chars = sum(len(de[k]) for k in chunk)
        if used + chars > MAX_CHARS:
            print('Zeichen-Limit pro Lauf erreicht, Rest kommt morgen.'); break
        # {} als XML-Marke schuetzen, damit DeepL sie nicht veraendert
        texts = [PH.sub('<x/>', de[k]).replace('&', '&amp;').replace('<x/>', '<x/>') for k in chunk]
        body = urllib.parse.urlencode(
            [('text', t) for t in texts] +
            [('source_lang', 'DE'), ('target_lang', tgt), ('formality', 'prefer_less'),
             ('tag_handling', 'xml'), ('ignore_tags', 'x')]).encode()
        req = urllib.request.Request(os.environ.get('DEEPL_BASE', 'https://%s' % HOST) + '/v2/translate', body, {'Authorization': 'DeepL-Auth-Key ' + KEY})
        try:
            res = json.load(urllib.request.urlopen(req, timeout=60))
        except Exception as e:
            print('DeepL-Fehler (%s), Rest kommt beim naechsten Lauf.' % e); break
        used += chars
        for k, t in zip(chunk, res['translations']):
            tr = t['text'].replace('<x/>', '{}').replace('<x></x>', '{}').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
            if tr.count('{}') != de[k].count('{}'):
                print('Platzhalter passen nicht, uebersprungen:', k); continue
            d[k] = tr; added += 1
    save(lang, d)
print('Uebersetzt:', added, 'Eintraege,', used, 'Zeichen')
if added:
    s = open('sw.js', encoding='utf8').read()
    s = re.sub(r"assistcoach-v(\d+)", lambda m: 'assistcoach-v%d' % (int(m.group(1)) + 1), s, count=1)
    open('sw.js', 'w', encoding='utf8').write(s)
