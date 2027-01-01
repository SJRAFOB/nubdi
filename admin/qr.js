/* NUB DI Admin — petit générateur de QR code (octets, correction M, versions 1 à 10), sans bibliothèque extérieure.
   qr('https://…') renvoie un tableau de lignes de booléens (true = carré noir). */
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
function modulesBruts(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const octetsUtiles = v => Math.floor(modulesBruts(v) / 8) - ECC[v] * BLOCS[v];
function fois(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; }
function diviseur(degre) {
  const r = Array(degre).fill(0); r[degre - 1] = 1; let racine = 1;
  for (let i = 0; i < degre; i++) { for (let j = 0; j < degre; j++) { r[j] = fois(r[j], racine); if (j + 1 < degre) r[j] ^= r[j + 1]; } racine = fois(racine, 2); }
  return r;
}
function reste(donnees, div) {
  const r = div.map(() => 0);
  for (const b of donnees) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= fois(c, f); }); }
  return r;
}
export function qr(texte) {
  const octets = [...new TextEncoder().encode(texte)];
  let v = 1; const entete = n => (n < 10 ? 12 : 20);
  while (v <= 10 && entete(v) + octets.length * 8 > octetsUtiles(v) * 8) v++;
  if (v > 10) throw new Error('Adresse trop longue pour un QR code.');
  // 1. Données
  const bits = [], ajouter = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  ajouter(4, 4); ajouter(octets.length, entete(v) - 4); octets.forEach(b => ajouter(b, 8));
  const cap = octetsUtiles(v) * 8; ajouter(0, Math.min(4, cap - bits.length)); ajouter(0, (8 - bits.length % 8) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) ajouter(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // 2. Correction d'erreurs et entrelacement
  const nb = BLOCS[v], ecc = ECC[v], brut = Math.floor(modulesBruts(v) / 8), courts = nb - brut % nb, lg = Math.floor(brut / nb), div = diviseur(ecc), blocs = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + lg - ecc + (i < courts ? 0 : 1)); k += d.length; const e = reste(d, div); if (i < courts) d.push(0); blocs.push(d.concat(e)); }
  const mots = [];
  for (let i = 0; i < blocs[0].length; i++) blocs.forEach((b, j) => { if (i !== lg - ecc || j >= courts) mots.push(b[i]); });
  // 3. Motifs fixes
  const t = v * 4 + 17, m = Array.from({ length: t }, () => Array(t).fill(false)), fixe = Array.from({ length: t }, () => Array(t).fill(false));
  const poser = (x, y, n) => { m[y][x] = n; fixe[y][x] = true; }, bit = (x, i) => ((x >>> i) & 1) !== 0;
  for (let i = 0; i < t; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [t - 4, 3], [3, t - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < t && y >= 0 && y < t) poser(x, y, d !== 2 && d !== 4);
  }
  const al = []; if (v > 1) { const n = Math.floor(v / 7) + 2, pas = Math.ceil((t - 13) / (n * 2 - 2)) * 2; al.push(6); for (let p = t - 7; al.length < n; p -= pas) al.splice(1, 0, p); }
  al.forEach((cx, i) => al.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = masque => {
    let r = masque; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((masque << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(b, i)); poser(8, 7, bit(b, 6)); poser(8, 8, bit(b, 7)); poser(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) poser(t - 1 - i, 8, bit(b, i)); for (let i = 8; i < 15; i++) poser(8, t - 15 + i, bit(b, i)); poser(8, t - 8, true);
  };
  format(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = t - 11 + i % 3, c = Math.floor(i / 3); poser(a, c, bit(b, i)); poser(c, a, bit(b, i)); } }
  // 4. Données en zigzag
  let i = 0;
  for (let droite = t - 1; droite >= 1; droite -= 2) { if (droite === 6) droite = 5;
    for (let k = 0; k < t; k++) for (let j = 0; j < 2; j++) { const x = droite - j, y = ((droite + 1) & 2) === 0 ? t - 1 - k : k; if (!fixe[y][x] && i < mots.length * 8) { m[y][x] = bit(mots[i >>> 3], 7 - (i & 7)); i++; } } }
  // 5. Masque le plus lisible
  const MASQUES = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const masquer = f => { for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) if (!fixe[y][x] && f(x, y) === 0) m[y][x] = !m[y][x]; };
  const penalite = () => {
    let p = 0, noirs = 0;
    for (let a = 0; a < t; a++) for (const lire of [b => m[a][b], b => m[b][a]]) { let suite = 0, avant; for (let b = 0; b < t; b++) { const c = lire(b); if (c === avant) { suite++; if (suite === 5) p += 3; else if (suite > 5) p++; } else { avant = c; suite = 1; } } }
    for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) { if (m[y][x]) noirs++; if (x + 1 < t && y + 1 < t && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3; }
    return p + Math.floor(Math.abs(noirs * 20 - t * t * 10) / (t * t)) * 10;
  };
  let choix = 0, mini = Infinity;
  MASQUES.forEach((f, k) => { masquer(f); format(k); const p = penalite(); if (p < mini) { mini = p; choix = k; } masquer(f); });
  masquer(MASQUES[choix]); format(choix);
  return m;
}
