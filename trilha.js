// Desenho da trilha: relevo no fundo, estrada sinuosa, uma estação por mês e o marcador de hoje.
'use strict';
const Trilha = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const ZIG = [.55, -.45, .4, -.7, .3, -.5, .7, -.35, .45, -.7, .35, -.55, .2];

  const zig = i => ZIG[i < ZIG.length ? i : i % 12]; // depois do 13º mês continua alternando em cima e embaixo

  // curva suave que passa por todos os pontos
  function curva(p) {
    let d = `M${p[0].x} ${p[0].y}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, k = .19;
      d += `C${(b.x + (c.x - a.x) * k).toFixed(1)} ${(b.y + (c.y - a.y) * k).toFixed(1)} ${(c.x - (e.x - b.x) * k).toFixed(1)} ${(c.y - (e.y - b.y) * k).toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
    }
    return d;
  }

  // curvas de nível, como num mapa de montanha
  function relevo(cv, w, h) {
    const dpr = Math.min(devicePixelRatio || 1, 2), g = cv.getContext('2d'), s = 9;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const morros = [[.93, .12, .3, 1.25], [.62, .3, .2, .7], [.3, .78, .24, .8], [.08, .3, .18, .55], [.5, .95, .16, .5], [.8, .8, .17, .6], [.42, .12, .13, .4]];
    const r = Math.max(w, h), alt = (x, y) => {
      let v = .09 * Math.sin(x / 71 + y / 113) + .07 * Math.sin(y / 59 - x / 157) + .035 * Math.sin((x + y) / 31);
      for (const [mx, my, t, f] of morros) { const dx = (x - mx * w) / (t * r), dy = (y - my * h) / (t * r * .72); v += f * Math.exp(-(dx * dx + dy * dy) * 1.6); }
      return v;
    };
    const [cor, f1, f2] = getComputedStyle(cv).getPropertyValue('--relevo').trim().split('/'); // cor e força das linhas vêm do tema
    const nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, z = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z.push(alt(i * s, j * s));
    for (let n = 0; n < 17; n++) {
      const L = -.05 + n * .085, forte = n % 4 === 0;
      g.beginPath();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = z[j * nx + i], b = z[j * nx + i + 1], c = z[(j + 1) * nx + i + 1], d = z[(j + 1) * nx + i], q = [];
        const m = (p, o, x1, y1, x2, y2) => { if ((p > L) !== (o > L)) { const t = (L - p) / (o - p); q.push(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); } };
        const X = i * s, Y = j * s;
        m(a, b, X, Y, X + s, Y); m(b, c, X + s, Y, X + s, Y + s); m(c, d, X + s, Y + s, X, Y + s); m(d, a, X, Y + s, X, Y);
        for (let k = 0; k + 3 < q.length; k += 4) { g.moveTo(q[k], q[k + 1]); g.lineTo(q[k + 2], q[k + 3]); }
      }
      g.strokeStyle = `rgba(${cor},${forte ? f1 : f2})`; g.lineWidth = forte ? 1 : .8; g.stroke();
    }
  }

  // ms: [{id, rot, ano, tema, feitas, total, atraso, marcos:[...]}] ; hoje: posição em meses (0 = início do 1º mês) ou null
  function desenhar(el, ms, sel, hoje, hojeTxt, animar) {
    const W = el.clientWidth, n = ms.length, pe = matchMedia('(max-width:860px)').matches, P = [];
    const H = pe ? 166 + n * 88 : Math.max(560, Math.min(640, W * .46));
    if (pe) ms.forEach((_, i) => P.push({ x: 44 + (i % 2 ? 62 : 0) + (i % 3) * 7, y: 214 + i * 84 }));
    else {
      const m = 84, passo = (W - 2 * m) / (n - 1);
      ms.forEach((_, i) => P.push({ x: m + i * passo, y: H * .7 - (H * .33) * i / (n - 1) + zig(i) * 62 }));
    }
    const ini = pe ? { x: P[0].x + 12, y: P[0].y - 32 } : { x: -30, y: P[0].y + 34 };
    const u = P[n - 1], fim = pe ? { x: u.x + 26, y: u.y + 70 } : { x: W + 30, y: u.y - 46 };
    const pts = [ini, ...P, fim], d = curva(pts);
    const med = document.createElementNS(NS, 'path'), ate = k => { med.setAttribute('d', curva2(pts, k)); return med.getTotalLength(); };
    // comprimento da estrada até cada estação (corta a mesma curva, segmento a segmento)
    const seg = d.split('C'), curva2 = (_, k) => seg.slice(0, k + 1).join('C');
    const comp = P.map((_, i) => ate(i + 1));
    med.setAttribute('d', d);
    const total = med.getTotalLength();
    let lh = 0, ph = null;
    if (hoje !== null && hoje >= 0) { // antes de começar não há marcador
      const i = Math.max(0, Math.min(n - 1, Math.floor(hoje))), prox = i + 1 < n ? comp[i + 1] : total;
      lh = Math.min(total, comp[i] + (prox - comp[i]) * Math.min(1, hoje - i));
      ph = med.getPointAtLength(lh);
    }
    const lado = i => pe ? 'dir' : (zig(i) > 0 ? 'baixo' : 'cima');
    const est = ms.map((m, i) => {
      const p = P[i], f = m.total ? m.feitas / m.total : 0, cheio = f >= 1;
      const t = 11, y0 = t - 2 * t * f;
      const cls = ['est', lado(i), m.id === sel ? 'sel' : '', cheio ? 'feita' : '', m.atraso ? 'atraso' : '', hoje !== null && i > hoje ? 'futura' : ''].join(' ');
      return `<button class="${cls}" style="left:${p.x}px;top:${p.y}px${pe ? `;--rot:${168 - p.x}px` : ''}" data-a="mes" data-id="${m.id}" aria-label="${m.rot} de ${m.ano}: ${m.tema}. ${m.feitas} de ${m.total} entregas feitas" ${m.id === sel ? 'aria-current="true"' : ''}>`
        + `<svg viewBox="-16 -16 32 32" aria-hidden="true"><path class="halo" d="M0-15 15 0 0 15-15 0Z"/><path class="base" d="M0-11 11 0 0 11-11 0Z"/>`
        + (f > 0 ? `<clipPath id="c${i}"><rect x="-12" y="${y0}" width="24" height="24"/></clipPath><path class="cheia" clip-path="url(#c${i})" d="M0-11 11 0 0 11-11 0Z"/>` : '')
        + `</svg><span class="rot"><b>${m.rot}</b><em>${m.tema}</em><small>${m.feitas} de ${m.total}${m.atraso ? ` · <i>${m.atraso} atrasada${m.atraso > 1 ? 's' : ''}</i>` : ''}</small>`
        + m.marcos.map(x => `<strong>${x}</strong>`).join('') + `</span></button>`;
    }).join('');
    const perto = ph ? P.reduce((b, p, i) => Math.hypot(p.x - ph.x, p.y - ph.y) < b.d ? { d: Math.hypot(p.x - ph.x, p.y - ph.y), i } : b, { d: 1e9, i: 0 }).i : 0;
    const velho = el.querySelector('canvas'), marca = [W, H, document.documentElement.dataset.tema].join();
    el.style.height = H + 'px';
    el.innerHTML = `<canvas aria-hidden="true"></canvas><svg class="estrada" width="${W}" height="${H}" aria-hidden="true">`
      + `<path d="${d}" class="borda"/><path d="${d}" class="pista"/><path d="${d}" class="eixo"/>`
      + (lh ? `<path d="${d}" class="andou" stroke-dasharray="${lh} ${total}" ${animar ? `style="--l:${lh}"` : ''}/>` : '') + `</svg>${est}`
      + (ph ? `<div class="hoje ${lado(perto) === 'baixo' ? 'cima' : lado(perto) === 'cima' ? 'baixo' : ph.x > 73 ? 'esq' : 'dir'}" style="left:${ph.x}px;top:${ph.y}px"><i></i><span>${pe ? 'Hoje' : hojeTxt}</span></div>` : '');
    if (animar) el.querySelector('.andou')?.classList.add('anima');
    const cv = el.querySelector('canvas');
    if (velho?.dataset.m === marca) cv.replaceWith(velho); else { cv.dataset.m = marca; relevo(cv, W, H); } // só redesenha o fundo se mudou tamanho ou tema
  }
  return { desenhar };
})();
