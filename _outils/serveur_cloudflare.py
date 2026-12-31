#!/usr/bin/env python3
"""Serveur de test qui imite Cloudflare Pages : adresses sans .html, _redirects, _headers et 404.html.
Usage : python _outils/serveur_cloudflare.py [port]   puis ouvrir http://localhost:8000"""
import os, posixpath, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lignes(nom):
    with open(os.path.join(SITE, nom), encoding='utf-8') as f:
        return [l.rstrip() for l in f if l.strip() and not l.startswith('#')]


REDIRECTIONS = [l.split() for l in lignes('_redirects')]
CSP = next(l.split(':', 1)[1].strip() for l in lignes('_headers') if 'Content-Security-Policy' in l)
CSP = CSP.replace('; upgrade-insecure-requests', '')  # pas de https en local


class Pages(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=SITE, **k)

    def aller(self, code, cible):
        self.send_response(code); self.send_header('Location', cible); self.send_header('Content-Length', '0'); self.end_headers()

    def envoyer(self, code, fichier):
        with open(fichier, 'rb') as f:
            corps = f.read()
        type_ = self.guess_type(fichier)
        if fichier.endswith('.html'):
            corps = corps.replace(b'\r\n', b'\n')  # comme dans Git, sinon les empreintes de la CSP ne correspondent pas
            type_ = 'text/html; charset=utf-8'
        self.send_response(code)
        self.send_header('Content-Type', type_); self.send_header('Content-Length', str(len(corps)))
        self.send_header('Content-Security-Policy', CSP); self.send_header('Cache-Control', 'no-cache')
        self.end_headers(); self.wfile.write(corps)

    def do_GET(self):
        u = urlsplit(self.path); p = posixpath.normpath(unquote(u.path)); q = '?' + u.query if u.query else ''
        if u.path.endswith('/') and p != '/':
            p += '/'
        for source, cible, code in REDIRECTIONS:
            if p == source or (source.endswith('*') and p.startswith(source[:-1])):
                return self.aller(int(code), cible)
        if p.endswith('/index.html'):
            return self.aller(308, p[:-10] + q)
        if p.endswith('.html'):
            return self.aller(308, p[:-5] + q)
        base = os.path.join(SITE, p.lstrip('/'))
        if os.path.isdir(base) and not p.endswith('/'):
            return self.aller(308, p + '/' + q)
        for f in (os.path.join(base, 'index.html') if p.endswith('/') else base, base + '.html'):
            if os.path.isfile(f):
                return self.envoyer(200, f)
        self.envoyer(404, os.path.join(SITE, '404.html'))


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f'http://localhost:{port}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Pages).serve_forever()
