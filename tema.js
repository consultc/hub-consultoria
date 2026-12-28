// Aplica a aparência escolhida antes de a página aparecer. Fica guardada só neste navegador.
'use strict';
window.aplicarTema = (t, soAplica) => {
  t = t === 'claro' ? 'claro' : 'escuro';
  document.documentElement.dataset.tema = t;
  document.querySelector('meta[name=theme-color]').content = t === 'claro' ? '#fbf8f2' : '#0a0a0a';
  if (!soAplica) try { localStorage.setItem('hub.tema', t); } catch { /* navegador sem armazenamento */ }
};
(() => { let t = null; try { t = localStorage.getItem('hub.tema'); } catch { /* idem */ } window.aplicarTema(t, true); })();
