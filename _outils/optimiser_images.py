#!/usr/bin/env python3
"""NUB DI — convertit des photos (PNG/JPG) en WebP pour le site : une grande version (1200 px max)
et une miniature (600 px max) pour la grille et les vignettes.
Utilisation : python3 _outils/optimiser_images.py dossier_des_photos_originales
Nécessite Pillow (pip install Pillow). Les fichiers d'origine ne sont pas modifiés."""
import os, sys
from PIL import Image, ImageOps
SRC = sys.argv[1]; DST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'img', 'sacs')
os.makedirs(os.path.join(DST, 'mini'), exist_ok=True)
for nom in sorted(os.listdir(SRC)):
    if not nom.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')): continue
    im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, nom)))
    im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
    base = os.path.splitext(nom)[0]
    for sous, taille, q in (('', 1200, 80), ('mini', 600, 72)):
        c = im.copy(); c.thumbnail((taille, taille), Image.LANCZOS)
        c.save(os.path.join(DST, sous, base + '.webp'), 'WEBP', quality=q, method=6)
    print('ok', nom, '→', base + '.webp', im.size)
