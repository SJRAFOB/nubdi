"""Change le numéro de version du site, à lancer avant chaque mise en ligne :  python _outils/version.py
Il est écrit dans sw.js et dans l'adresse des fichiers JS et CSS des pages (commun.js?v=25). Ainsi un navigateur
ne mélange jamais d'anciens et de nouveaux fichiers. Un numéro peut être imposé :  python _outils/version.py 30"""
import glob, os, re, sys

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lire(f):
    return open(f, encoding='utf-8', newline='').read()


def ecrire(f, t):
    open(f, 'w', encoding='utf-8', newline='').write(t)


sw = os.path.join(SITE, 'sw.js')
t = lire(sw)
actuel = int(re.search(r"VERSION = 'nubdi-v(\d+)'", t).group(1))
v = int(sys.argv[1]) if len(sys.argv) > 1 else actuel + 1
ecrire(sw, re.sub(r"VERSION = 'nubdi-v\d+'", "VERSION = 'nubdi-v%d'" % v, t))
total = 0
for f in glob.glob(os.path.join(SITE, '*.html')):
    t, n = re.subn(r'((?:src|href)="[^"]*assets/(?:js|css)/[\w-]+\.(?:js|css))(?:\?v=\d+)?"', r'\g<1>?v=%d"' % v, lire(f))
    ecrire(f, t)
    total += n
print('version %d : %d adresses dans les pages' % (v, total))
