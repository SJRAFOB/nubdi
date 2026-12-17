#!/usr/bin/env python3
"""Fabrique assets/js/langue-en.js à partir de textes-en.json (français -> anglais) et moteur.js.
Lancer depuis n'importe où : python3 _outils/langue/faire-en.py
Affiche les textes des sacs (produits.json) qui n'ont pas encore de traduction."""
import json, os, re
ICI = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(os.path.dirname(ICI))
t = json.load(open(os.path.join(ICI, 'textes-en.json'), encoding='utf-8'))
D, C, M = t['textes'], t['couleurs'], t['mesures']
p = json.load(open(os.path.join(SITE, 'assets/data/produits.json'), encoding='utf-8'))
manque = set()
for s in p['sacs']:
    for x in (s.get('accroche'), s.get('contenance')):
        if x and x not in D: manque.add(x)
    for v in s['variantes']:
        for x in (v.get('description'), v.get('inclus')):
            if x and x not in D: manque.add(x)
        for dt in v.get('details', []):
            if dt['titre'] not in D: manque.add(dt['titre'])
            for l in dt['lignes']:
                m = re.match(r'^(.*?)\s*:', l)
                if m and m.group(1) not in M: manque.add('Mesure : ' + m.group(1))
        for im in v.get('images', []):
            if im.get('alt') and im['alt'] not in D: manque.add('Photo : ' + im['alt'])
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
moteur = open(os.path.join(ICI, 'moteur.js'), encoding='utf-8').read()
sortie = moteur.replace('__DICT__', js(D)).replace('__COULEURS__', js(C)).replace('__MESURES__', js(M))
open(os.path.join(SITE, 'assets/js/langue-en.js'), 'w', encoding='utf-8').write(sortie)
print('langue-en.js :', len(sortie.encode()), 'octets,', len(D), 'textes')
for x in sorted(manque): print('  sans traduction :', x)
