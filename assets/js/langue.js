/* NUB DI — choix de la langue (français par défaut, anglais au choix).
   Le choix est gardé sur l'appareil (localStorage « nubdi-langue »).
   En anglais, la page reste cachée le temps de charger langue-en.js (2,5 s au plus). */
(function () {
  'use strict';
  var d = document, html = d.documentElement, CLE = 'nubdi-langue';
  var src = (d.currentScript && d.currentScript.src) || '';
  var en = false;
  try { en = localStorage.getItem(CLE) === 'en'; } catch (e) {}
  window.NUBDI_LANGUE = en ? 'en' : 'fr';
  window.NUBDI_T = function (s) { return s; };
  function brancher() {
    var b = d.querySelector('[data-langue]'); if (!b) return;
    if (en) { b.textContent = 'FR'; b.lang = 'fr'; b.setAttribute('aria-label', 'Passer en français'); b.title = 'Français'; }
    b.addEventListener('click', function () {
      try { localStorage.setItem(CLE, en ? 'fr' : 'en'); } catch (e) {}
      location.reload();
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', brancher); else brancher();
  if (!en) return;
  html.lang = 'en';
  html.classList.add('trad-attente');
  var montre = false;
  window.NUBDI_MONTRER = function () { if (!montre) { montre = true; html.classList.remove('trad-attente'); } };
  setTimeout(window.NUBDI_MONTRER, 2500);
  var s = d.createElement('script');
  s.src = src.replace(/langue\.js(\?.*)?$/, 'langue-en.js$1');
  s.onerror = window.NUBDI_MONTRER;
  d.head.appendChild(s);
})();
