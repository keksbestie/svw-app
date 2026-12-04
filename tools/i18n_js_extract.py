#!/usr/bin/env python3
"""Sammelt deutsche Texte aus den JS-Dateien (Meldungen, Karten, Dialoge) fuer die Laufzeit-Uebersetzung.
Ausgabe: JSON-Liste der deutschen Texte (Platzhalter {} fuer ${...}). Aufruf: python3 tools/i18n_js_extract.py > liste.json"""
import re, glob, json, sys
SKIP = ('01-i18n-theme.js', 'icons.js', '09-default-descs.js')
GER_WORD = re.compile(r"[äöüÄÖÜß]|\b(und|oder|nicht|bitte|wurde|wird|Fehler|gespeichert|gelöscht|löschen|Speichern|Abbrechen|keine|keinen|noch|Übung|Plan|Verein|Trainer|werden|kann|Alle|Zurück|Weiter|Titel|Katalog|Saison|Training|Spieler|Mannschaft|Woche|Datum|Neu|Anmelden|Hilfe|Einstellungen|Name|Konto|Block|Kader|Bitte|Du|Dein|Deine|dich|dir|ist|sind|von|für|mit|zum|zur|auf|im|am|der|die|das|den|dem|ein|eine|einen|wähle|wählen|hinzufügen|erstellen|bearbeiten|Alle|Mehr|Weniger|Ja|Nein|OK|Schließen|Öffnen|Laden|Senden)\b")
def literals(src):
    i, n = 0, len(src)
    while i < n:
        c = src[i]
        if c == '/' and src[i:i+2] == '//':
            j = src.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and src[i:i+2] == '/*':
            j = src.find('*/', i); i = n if j < 0 else j + 2; continue
        if c in '\'"`':
            q = c; j = i + 1; buf = []
            while j < n:
                d = src[j]
                if d == '\\': buf.append(src[j:j+2]); j += 2; continue
                if q == '`' and d == '$' and src[j:j+2] == '${':
                    depth = 1; k = j + 2
                    while k < n and depth:
                        if src[k] == '{': depth += 1
                        elif src[k] == '}': depth -= 1
                        k += 1
                    buf.append('\x00'); j = k; continue
                if d == q: break
                if d == '\n' and q != '`': break
                buf.append(d); j += 1
            yield ''.join(buf), src.count('\n', 0, i) + 1
            i = j + 1; continue
        i += 1
def unesc(s):
    return s.replace("\\'", "'").replace('\\"', '"').replace('\\n', ' ').replace('\\u00b7', '·').replace('\\\\', '\\')
def pieces(s):
    s = unesc(s)
    out = []
    for m in re.finditer(r'(?:title|placeholder|aria-label|alt)="([^"]*)"', s):
        out.append(m.group(1))
    s = re.sub(r'<[^>]*>', '\x01', s)
    for p in s.split('\x01'):
        out.append(p)
    return out
def clean(p):
    p = p.replace('\x00', '{}')
    p = re.sub(r'&nbsp;|&amp;', lambda m: ' ' if m.group(0) == '&nbsp;' else '&', p)
    p = re.sub(r'\s+', ' ', p).strip()
    return p
seen = {}
for f in sorted(glob.glob('js/*.js')):
    if f.endswith(SKIP): continue
    src = open(f, encoding='utf8').read()
    for lit, ln in literals(src):
        for p in pieces(lit):
            p = clean(p)
            if len(p) < 3 or not GER_WORD.search(p): continue
            if re.search(r'[=;]\s|=>|\(\)|function|\bvar\b|\bconst\b|\.\w+\(|https?:|^[\w.#\[\]-]+$', p): continue
            if re.fullmatch(r'[{}\s.,:;·–—/|()+-]*', p): continue
            seen.setdefault(p, f + ':' + str(ln))
json.dump(seen, sys.stdout, ensure_ascii=False, indent=0)
