// Hub de Controle da Consultoria. Página sem dados: tudo vem do servidor depois do login.
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tx = v => esc(v).replace(/R\$ (?=\d)/g, 'R$\u00a0'); // o R$ não se separa do número
const min1 = s => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; // sigla no começo continua em maiúscula
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const guarda = { ler: k => { try { return localStorage.getItem('hub.' + k); } catch { return null; } }, por: (k, v) => { try { v === null ? localStorage.removeItem('hub.' + k) : localStorage.setItem('hub.' + k, v); } catch { /* navegador sem armazenamento */ } } };

const ST = { fazer: 'A fazer', andamento: 'Em andamento', conferencia: 'Em conferência', entregue: 'Entregue' };
const PERFIL = { admin: 'Administrador', equipe: 'Equipe', leitura: 'Só vê e comenta' };
const CAMPO = { titulo: 'o nome', status: 'a situação', prazo: 'o prazo', turno: 'o período', resp: 'os responsáveis', setor: 'o setor', frente: 'a frente', entrega: 'a entrega', valor: 'o ganho para a empresa', notas: 'as anotações', link: 'o link', passos: 'os passos', dep: 'a ordem', economia: 'a economia', arquivada: 'arquivada' };
const soCons = c => c.escopo === 'consultoria'; // a contabilidade é de outro escritório
const ESCOPO = [['', 'Contabilidade e consultoria'], ['consultoria', 'Só consultoria']];
const mesAno = k => `${nomeMes(k)} de ${k.slice(0, 4)}`;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const AXIA = '<svg class="axia" viewBox="390 230 180 61" fill="none" stroke="currentColor" stroke-width="3.4" role="img" aria-label="Axia"><path d="M394.43 290.58 415.76 237.25 437.09 290.58"/><path d="M448.32 237.25 489.22 290.58M489.22 237.25 448.32 290.58"/><path d="M504.89 237.25V290.58"/><path d="M522.47 290.58 543.8 237.25 565.13 290.58"/></svg>';

const E = { t: guarda.ler('t'), rev: 0, eu: null, cons: new Map(), tar: new Map(), com: new Map(), hist: new Map(), us: new Map(), c: null, aba: 'trilha', mes: null, tarefa: null, salvando: 0, rede: true, fluxo: 'quadro', f: { mes: '', setor: '', resp: '', busca: '' }, hpessoa: '', animar: true, proximas: null, rolarGuia: false, dia: '' };

// ------------------------------------------------------------------ datas
const dois = n => String(n).padStart(2, '0');
const isoDe = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const dt = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +(s.slice(8, 10) || 1));
const hoje = () => isoDe(new Date());
const difDias = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const ddmm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const dataBr = s => `${ddmm(s)}/${s.slice(0, 4)}`;
const nomeMes = k => MES[+k.slice(5, 7) - 1];
const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const somaMes = (k, n) => { const t = +k.slice(0, 4) * 12 + +k.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${dois(t % 12 + 1)}`; };
const fimMes = k => isoDe(new Date(+k.slice(0, 4), +k.slice(5, 7), 0));
function falta(t) {
  const n = difDias(hoje(), t.prazo), per = t.turno === 'manha' ? ' de manhã' : t.turno === 'tarde' ? ' à tarde' : '';
  if (t.status === 'entregue') return 'entregue';
  if (n < 0) return `atrasada ${-n} dia${n < -1 ? 's' : ''}`;
  if (n === 0) return 'hoje' + per;
  if (n === 1) return 'amanhã' + per;
  return `faltam ${n} dias`;
}
const quando = t => `${DIA[dt(t.prazo).getDay()]}, ${ddmm(t.prazo)}${t.turno === 'manha' ? ', de manhã' : t.turno === 'tarde' ? ', à tarde' : ''}`;
const fds = s => { const d = dt(s).getDay(); return d === 0 ? 'Cai no domingo' : d === 6 ? 'Cai no sábado' : ''; };
const atrasada = t => t.status !== 'entregue' && t.prazo < hoje();
function haQuanto(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (m < 1) return 'agora'; if (m < 60) return `há ${m} min`; if (m < 1440) return `há ${Math.round(m / 60)} h`;
  const d = new Date(iso); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
const reais = (v, c = 2) => 'R$\u00a0' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
const curto = v => v >= 1e6 ? `R$\u00a0${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${v < 2e6 ? 'milhão' : 'milhões'}` : v >= 1e3 ? `R$\u00a0${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : reais(v, 0);

// ------------------------------------------------------------------ servidor
async function api(a, dados = {}) {
  let r;
  try {
    r = await fetch(window.HUB_API, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a, t: E.t, ...dados }) });
    r = await r.json();
    E.rede = true;
  } catch {
    E.rede = false; selo();
    throw { aviso: 'Sem conexão com o servidor. Nada foi perdido na tela, mas a última mudança não foi salva.' };
  }
  if (r.sair) { sair(false); throw { aviso: r.erro }; }
  if (r.erro) throw { aviso: r.erro, conflito: r.conflito };
  return r;
}
function juntar(r, tudo) {
  if (tudo || r.rev === E.rev + 1) E.rev = r.rev;
  if (r.eu) E.eu = r.eu;
  for (const [k, m] of [['consultorias', E.cons], ['tarefas', E.tar], ['comentarios', E.com], ['usuarios', E.us]])
    for (const x of r[k] || []) { const v = m.get(x.id); if (!v || !(v.rev > x.rev)) m.set(x.id, x); }
  for (const h of r.historico || []) E.hist.set(h.id, h);
}
let fila = Promise.resolve();
function enviar(fn) {
  E.salvando++; selo();
  const p = fila.then(fn).finally(() => { E.salvando--; selo(); });
  fila = p.catch(() => {});
  return p;
}
async function carregar() { juntar(await api('tudo'), true); }
let espiando = false;
async function espiar() {
  if (!E.t || !E.eu || document.hidden || espiando || E.salvando) return;
  espiando = true;
  try {
    const r = await api('novidades', { desde: E.rev });
    if (r.rev > E.rev && !E.salvando) {
      juntar(r, true);
      const dos = (r.historico || []).filter(h => h.usuario !== E.eu.id);
      if (dos.length) { const h = dos[dos.length - 1]; aviso(`${h.c && h.c !== E.c && E.cons.has(h.c) ? E.cons.get(h.c).nome + ': ' : ''}${frase(h, true)}${dos.length > 1 ? ` E mais ${dos.length - 1} mudança${dos.length > 2 ? 's' : ''}.` : ''}`, { rot: 'Ver', f: () => ir({ ...(h.c && h.c !== E.c && E.cons.has(h.c) ? { c: h.c, mes: null } : {}), aba: 'novidades', tarefa: null }) }); }
      desenhar();
    } else selo();
  } catch { /* tenta de novo na próxima volta */ } finally { espiando = false; }
}

// ------------------------------------------------------------------ mudanças
const pode = () => E.eu && E.eu.perfil !== 'leitura';
const admin = () => E.eu && E.eu.perfil === 'admin';
const tarefa = id => E.tar.get(id);
const ativas = () => [...E.tar.values()].filter(t => t.c === E.c && !t.arquivada);
const doMes = k => ativas().filter(t => t.prazo.slice(0, 7) === k);
const presas = t => (t.dep || []).map(tarefa).filter(d => d && !d.arquivada && d.status !== 'entregue');

function salvar(id, novo, op = {}) {
  if (!pode()) { aviso('Seu acesso é só para ver e comentar.'); return Promise.resolve(false); }
  const t = tarefa(id), mud = {}, antes = {};
  for (const k in novo) if (op.proximas || JSON.stringify(t[k] ?? null) !== JSON.stringify(novo[k])) { mud[k] = { de: t[k] ?? null, para: novo[k] }; antes[k] = t[k]; }
  if (!Object.keys(mud).length) return Promise.resolve(false);
  const soltas = novo.status === 'entregue' ? ativas().filter(x => x.status !== 'entregue' && presas(x).length === 1 && presas(x)[0].id === id) : [];
  Object.assign(t, novo); desenhar();
  return enviar(() => api('tarefaSalvar', { id, mud, proximas: !!op.proximas, forcar: !!op.forcar })).then(r => {
    juntar(r);
    if (!op.quieto) {
      const k = Object.keys(mud)[0];
      const desf = op.proximas ? null : { rot: 'Desfazer', f: () => salvar(id, antes, { quieto: true }) };
      if (soltas.length) aviso(`Entregue. Liberou: ${soltas.map(x => x.titulo).join(', ')}.`, desf);
      else if (op.proximas) aviso(`Mudou nesta e em mais ${r.tarefas.filter(x => x.id !== id).length}.`);
      else aviso(k === 'status' ? `${t.titulo}: ${ST[novo.status].toLowerCase()}.` : 'Salvo.', desf);
    }
    desenhar();
    return true;
  }).catch(e => {
    if (e.conflito) {
      Object.assign(t, antes, { [e.conflito.campo]: e.conflito.atual }); desenhar();
      const quem = E.us.get(e.conflito.por)?.nome || 'Outra pessoa';
      janela(`<h2>${esc(quem)} mudou isto agora há pouco</h2><p>${esc(Cap(CAMPO[e.conflito.campo] || 'o campo'))} está como <b>${esc(legivel(e.conflito.campo, e.conflito.atual))}</b>. A sua mudança era <b>${esc(legivel(e.conflito.campo, novo[e.conflito.campo]))}</b>.</p><div class="botoes"><button type="button" class="bt" data-a="fechar">Deixar como está</button><button class="bt forte">Usar a minha</button></div>`,
        () => { salvar(id, novo, { forcar: true }); return true; });
      return false;
    }
    Object.assign(t, antes); desenhar(); aviso(e.aviso || 'Não salvou. Tente de novo.', null, true);
    return false;
  });
}
function legivel(k, v) {
  if (v && k === 'periodo') return `${mesAno(v.inicio)} a ${mesAno(v.fim)}`;
  if (k === 'escopo') return v ? 'só consultoria' : 'contabilidade e consultoria';
  if (k === 'previsto') return v?.classificacao_mes ? `${reais(v.classificacao_mes)} por mês desde ${mesAno(v.classificacao_desde)}` : 'sem previsão';
  if (v?.length && k === 'marcos') return v.map(m => `${m.titulo} ${dataBr(m.data)}`).join(', ');
  if (v?.length && (k === 'setores' || k === 'frentes')) return v.join(', ');
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return 'vazio';
  if (k === 'prazo') return dataBr(v); if (k === 'status') return ST[v] || v; if (k === 'turno') return v === 'manha' ? 'de manhã' : 'à tarde';
  if (k === 'resp') return v.map(x => E.us.get(x)?.nome || '?').join(', '); if (k === 'economia') return reais(v);
  if (k === 'passos') return `${v.filter(p => p.f).length} de ${v.length} feitos`; if (k === 'dep') return `depois de ${v.map(x => tarefa(x)?.titulo || '?').join(', ')}`;
  const s = typeof v === 'object' ? '' : String(v); return s.length > 90 ? s.slice(0, 88) + '…' : s;
}
function frase(h, simples) {
  const q = simples ? (E.us.get(h.usuario)?.nome || 'Alguém') : `<b>${esc(E.us.get(h.usuario)?.nome || 'Alguém')}</b>`, e = simples ? x => x : esc, T = simples ? h.titulo : `<b>${esc(h.titulo)}</b>`;
  const L = (k, v) => simples ? legivel(k, v) : `<mark>${esc(legivel(k, v))}</mark>`;
  switch (h.campo) {
    case 'criou': return `${q} criou ${T}.`;
    case 'comentou': return `${q} comentou em ${T}: “${e(h.depois)}”.`;
    case 'usuario': return `${q} ${e(h.depois)}: ${T}.`;
    case 'valores': return `${q} mudou os valores fechados.`;
    case 'guia': return `${q} mudou o roteiro de ${nomeMes(h.titulo)}.`;
    case 'nome': case 'sub': case 'escopo': case 'periodo': case 'setores': case 'frentes': case 'marcos': case 'previsto':
      return `${q} mudou ${{ nome: 'o nome do cliente', sub: 'a descrição do cliente', escopo: 'o que o cliente contratou', periodo: 'o período da consultoria', setores: 'os setores', frentes: 'as frentes', marcos: 'os marcos da trilha', previsto: 'a previsão de economia' }[h.campo]}: ${L(h.campo, h.antes)} para ${L(h.campo, h.depois)}.`;
    case 'arquivada': return `${q} ${h.depois ? 'arquivou' : 'trouxe de volta'} ${T}.`;
    case 'status': return `${q} passou ${T} para ${L('status', h.depois)}.`;
    case 'passos': { const a = (h.antes || []).filter(p => p.f).length, d = (h.depois || []).filter(p => p.f).length; return d > a ? `${q} concluiu um passo de ${T} (${d} de ${h.depois.length}).` : `${q} mudou os passos de ${T}.`; }
    case 'resp': return `${q} definiu ${L('resp', h.depois)} em ${T}.`;
    case 'prazo': return `${q} mudou o prazo de ${T}: ${L('prazo', h.antes)} para ${L('prazo', h.depois)}.`;
    case 'economia': return `${q} registrou ${L('economia', h.depois)} de economia em ${T}.`;
    default: return `${q} mudou ${CAMPO[h.campo] || h.campo} de ${T}.`;
  }
}

// ------------------------------------------------------------------ peças
const losango = (st, tarde) => `<svg class="gl ${st}${tarde ? ' tarde' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path class="c" d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/>${st === 'andamento' ? '<path class="m" d="M2.5 12h19L12 21.5Z"/>' : st === 'conferencia' ? '<path class="m" d="M12 7.5 16.5 12 12 16.5 7.5 12Z"/>' : st === 'entregue' ? '<path class="v" d="m8.2 12.2 2.7 2.6 5-5.2"/>' : ''}</svg>`;
const IC = {
  sino: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>', mais: '<path d="M12 5v14M5 12h14"/>', lapis: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  fala: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', trava: '<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z"/>', fora: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', seta: '<path d="M5 12h14M13 6l6 6-6 6"/>', lixo: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', copia: '<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>', ajuste: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/>', gente: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-5 4-7 8-7s8 2 8 7"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/>', lua: '<path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z"/>', desce: '<path d="m6 9.5 6 6 6-6"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
// o logo branco é do modo noturno e o vinho, do modo claro: o estilo mostra só um
const logo = alt => `<img class="lg-e" src="canella.png" alt="${alt}" width="720" height="251"><img class="lg-c" src="canella-claro.png" alt="${alt}" width="560" height="164">`;
const claro = () => document.documentElement.dataset.tema === 'claro';
function porTema(t) {
  const muda = () => { window.aplicarTema(t); if (E.eu) desenhar(); };
  if (document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(muda); else muda();
}
const iniciais = n => { const p = n.trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : p[0][1] || '')).toUpperCase(); };
const cara = id => { const u = E.us.get(id); return u ? `<span class="cara" title="${esc(u.nome)}">${esc(iniciais(u.nome))}</span>` : ''; };
const caras = t => t.resp?.length ? `<span class="caras">${t.resp.slice(0, 3).map(cara).join('')}</span>` : '';
const nCom = id => { let n = 0; for (const c of E.com.values()) if (c.tarefa === id && !c.apagado) n++; return n; };
const botSt = t => `<button class="bst" data-a="menuSt" data-id="${t.id}" aria-label="Situação: ${ST[t.status]}. Mudar" title="${ST[t.status]}">${losango(t.status, atrasada(t))}</button>`;
const passosDe = t => t.passos?.length ? `<span class="prog" title="${t.passos.filter(p => p.f).length} de ${t.passos.length} passos"><i style="width:${100 * t.passos.filter(p => p.f).length / t.passos.length}%"></i></span>` : '';
const VEZ = { manha: 0, tarde: 2 };
const ordem = (a, b) => a.prazo.localeCompare(b.prazo) || (VEZ[a.turno] ?? 1) - (VEZ[b.turno] ?? 1) || a.titulo.localeCompare(b.titulo);

let tAviso;
function aviso(txt, bot, erro) {
  const el = $('#avisos'); clearTimeout(tAviso);
  el.innerHTML = `<div class="aviso${erro ? ' erro' : ''}"><span>${esc(txt)}</span>${bot ? `<button class="lig">${esc(bot.rot)}</button>` : ''}</div>`;
  if (bot) $('button', el).onclick = () => { el.innerHTML = ''; bot.f(); };
  tAviso = setTimeout(() => { el.innerHTML = ''; }, erro ? 9000 : 6000);
}
// caixa de diálogo; aoEnviar devolve true para fechar
function janela(html, aoEnviar, larga) {
  const j = $('#janela');
  j.className = larga ? 'larga' : '';
  j.innerHTML = `<form method="dialog" novalidate>${html}<p class="falha" role="alert"></p></form>`;
  const f = $('form', j);
  f.onsubmit = async ev => {
    ev.preventDefault();
    if (!aoEnviar) return j.close();
    const b = $$('button:not([type=button])', f); b.forEach(x => { x.disabled = true; });
    try { if (await aoEnviar(Object.fromEntries(new FormData(f)), f) === true) j.close(); }
    catch (e) { $('.falha', f).textContent = e.aviso || e.message || 'Não deu certo. Tente de novo.'; }
    b.forEach(x => { x.disabled = false; });
  };
  if (!j.open) j.showModal();
  $('[autofocus]', j)?.focus();
}
const campo = (rot, html, dica) => `<label class="campo"><span>${rot}</span>${html}${dica ? `<small>${dica}</small>` : ''}</label>`;
const opcoes = (ls, v) => ls.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('');

// ------------------------------------------------------------------ entrada
async function derivar(senha, sal, iter) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: iter }, k, 256);
  return [...new Uint8Array(b)].map(x => dois(x.toString(16))).join('').replace(/ /g, '0');
}
const capa = miolo => `<main class="porta"><canvas aria-hidden="true"></canvas><section>${logo('Canella &amp; Santos')}${miolo}<footer><span>Parceiro</span>${AXIA}</footer></section></main>`;
function telaEntrar(msg) {
  $('#app').innerHTML = capa(`<h1>Hub da Consultoria</h1><form id="fentrar" novalidate>${campo('Usuário', `<input id="login" name="login" autocomplete="username" autocapitalize="none" value="${esc(guarda.ler('login') || '')}" required>`)}${campo('Senha', '<input id="senha" name="senha" type="password" autocomplete="current-password" required>')}<button class="bt forte">Entrar</button><p class="falha" role="alert">${esc(msg || '')}</p></form>`);
  $(guarda.ler('login') ? '#senha' : '#login').focus();
  $('#fentrar').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, b = $('button', f), login = f.login.value.trim();
    b.disabled = true; b.textContent = 'Entrando…'; $('.falha', f).textContent = '';
    try {
      const s = await api('sal', { login });
      const r = await api('entrar', { login, chave: await derivar(f.senha.value, s.sal, s.iter) });
      guarda.por('login', login); await abrir(r.t);
    } catch (e) { b.disabled = false; b.textContent = 'Entrar'; $('.falha', f).textContent = e.aviso || 'Não foi possível entrar.'; }
  };
}
async function telaConvite(codigo) {
  $('#app').innerHTML = capa('<h1>Abrindo o convite…</h1>');
  let c;
  try { c = await api('convite', { codigo }); } catch (e) { history.replaceState(null, '', '#/'); return telaEntrar(e.aviso); }
  $('#app').innerHTML = capa(`<h1>Bem-vindo, ${esc(c.nome)}</h1><p>Seu usuário é <b>${esc(c.login)}</b>. Escolha uma senha só sua: ninguém mais consegue ver.</p><form id="fconv" novalidate><input type="hidden" name="username" autocomplete="username" value="${esc(c.login)}">${campo('Senha', '<input id="s1" type="password" autocomplete="new-password" minlength="8" required autofocus>', 'Pelo menos 8 caracteres.')}${campo('Repita a senha', '<input id="s2" type="password" autocomplete="new-password" required>')}<button class="bt forte">Criar senha e entrar</button><p class="falha" role="alert"></p></form>`);
  $('#s1').focus();
  $('#fconv').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, x = $('.falha', f), b = $('button', f), a = $('#s1').value;
    if (a.length < 8) return void (x.textContent = 'Use pelo menos 8 caracteres.');
    if (a !== $('#s2').value) return void (x.textContent = 'As duas senhas estão diferentes.');
    b.disabled = true; b.textContent = 'Criando…';
    try {
      const r = await api('aceitar', { codigo, chave: await derivar(a, c.sal, c.iter) });
      guarda.por('login', c.login); history.replaceState(null, '', '#/'); await abrir(r.t);
    } catch (e) { b.disabled = false; b.textContent = 'Criar senha e entrar'; x.textContent = e.aviso || 'Não deu certo. Tente de novo.'; }
  };
}
async function abrir(t) { E.t = t; guarda.por('t', t); await carregar(); rota(); }
function sair(limpar = true) {
  E.t = null; E.eu = null; guarda.por('t', null);
  for (const k of ['cons', 'tar', 'com', 'hist', 'us']) E[k].clear();
  E.rev = 0; fecharGaveta(); $('#janela').close();
  telaEntrar(limpar ? '' : 'Entre de novo para continuar.');
}

// ------------------------------------------------------------------ endereço da página
const ABAS = [['trilha', 'Trilha'], ['fluxo', 'Fluxo'], ['cronograma', 'Cronograma'], ['resultado', 'Resultado'], ['novidades', 'Novidades']];
// texto digitado e ainda não gravado: sai do campo antes de trocar de tela, e o campo grava na tarefa dele
function soltarCampo() { const x = document.activeElement; if (x && x.dataset?.k && $('#gaveta').contains(x)) x.blur(); }
function rota() {
  soltarCampo();
  let p; try { p = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); } catch { p = ['']; }
  if (p[0] === 'convite' && p[1]) return telaConvite(p[1]);
  if (!E.eu) return E.t ? null : telaEntrar();
  const vivas = [...E.cons.values()].filter(c => !c.arquivada);
  if (p[0] === 'equipe' || p[0] === 'consultorias') { E.aba = p[0]; E.c = E.c || vivas[0]?.id || null; E.tarefa = null; return desenhar(); }
  const ant = E.c;
  E.c = E.cons.has(p[0]) ? p[0] : vivas.some(c => c.id === guarda.ler('c')) ? guarda.ler('c') : vivas[0]?.id || null;
  if (!E.c) { E.aba = 'consultorias'; return desenhar(); }
  if (ant !== E.c) { E.f = { mes: '', setor: '', resp: '', busca: '' }; E.mes = null; E.animar = true; E._corte = undefined; }
  guarda.por('c', E.c);
  const abaEra = E.aba; E.aba = ABAS.some(a => a[0] === p[1]) ? p[1] : 'trilha';
  if (abaEra !== E.aba) E._corte = undefined;
  const c = E.cons.get(E.c), h = hoje().slice(0, 7), [ini, fim] = limites(c);
  if (E.mes && (E.mes < ini || E.mes > fim)) E.mes = null;
  E.mes = p[2] >= ini && p[2] <= fim ? p[2] : E.mes || (h < ini ? ini : h > fim ? fim : h);
  const era = E.tarefa; E.tarefa = E.tar.get(p[3])?.c === E.c ? p[3] : null;
  if (era !== E.tarefa) E.proximas = null;
  desenhar();
}
function ir(n) {
  const v = { c: E.c, aba: E.aba, mes: E.mes, tarefa: E.tarefa, ...n };
  if (!ABAS.some(a => a[0] === v.aba)) v.aba = 'trilha';
  const h = `#/${[v.c, v.aba, v.mes, v.tarefa].filter(Boolean).join('/')}`;
  if (location.hash === h) rota(); else location.hash = h;
}

// ------------------------------------------------------------------ moldura
let abaAnt = null;
function desenhar() {
  if (!E.eu) return;
  const app = $('#app'), rol = scrollY, c = E.cons.get(E.c), fAnt = chaveFoco(document.activeElement);
  E.dia = hoje();
  if (!$('.casca', app)) app.innerHTML = '<div class="casca"><header id="topo"></header><main id="corpo" tabindex="-1"></main></div>';
  const naoVi = novas().length, hub = E.aba === 'equipe' || E.aba === 'consultorias';
  $('#topo').innerHTML = `<a class="marca" href="#/consultorias" aria-label="Canella &amp; Santos: todas as consultorias">${logo('')}</a>${c && soCons(c) ? '' : `<span class="parc">${AXIA}</span>`}`
    + (c ? `<button class="cli" id="t-cli" data-a="menuCli" aria-haspopup="menu" aria-label="Cliente: ${esc(c.nome)}. Trocar"><b>${esc(c.nome)}</b>${ic('desce')}</button>` : '')
    + `<nav aria-label="Áreas">${c ? ABAS.map(([k, r]) => `<button data-a="aba" data-id="${k}" ${E.aba === k ? 'aria-current="page"' : ''}>${r}${k === 'novidades' && naoVi ? `<i class="n">${naoVi > 99 ? '99+' : naoVi}</i>` : ''}</button>`).join('') : ''}</nav>`
    + `<span id="selo" role="status"></span><button class="luz" id="t-tema" data-a="tema" aria-label="${claro() ? 'Mudar para o modo noturno' : 'Mudar para o modo claro'}" title="${claro() ? 'Modo noturno' : 'Modo claro'}">${ic(claro() ? 'lua' : 'sol')}</button><button class="eu" id="t-eu" data-a="menuEu" aria-haspopup="menu" aria-label="Sua conta: ${esc(E.eu.nome)}">${esc(iniciais(E.eu.nome))}</button>`;
  selo();
  document.title = `${hub ? (E.aba === 'equipe' ? 'Equipe' : 'Consultorias') : c?.nome || 'Hub'} · Hub da Consultoria`;
  const corpo = $('#corpo'), id = E.aba + E.c, mesma = abaAnt === id, foco = fAnt, cur = foco ? document.activeElement.selectionStart : null;
  const lados = mesma ? ROLAM.map(q => $(q, corpo)?.scrollLeft || 0) : [], abertos = mesma ? $$('details', corpo).map(d => d.open) : [];
  corpo.className = 'v-' + E.aba;
  ({ trilha: vTrilha, fluxo: vFluxo, cronograma: vCronograma, resultado: vResultado, novidades: vNovidades, equipe: vEquipe, consultorias: vConsultorias }[E.aba])(corpo, c);
  if (foco) { const ns = $$(foco[0], app), n = ns[foco[1]] || ns[0]; if (n && n !== document.activeElement) { n.focus({ preventScroll: true }); if (typeof cur === 'number' && n.setSelectionRange) try { n.setSelectionRange(cur, cur); } catch { /* campo sem cursor */ } } }
  ROLAM.forEach((q, i) => { if (lados[i]) { const x = $(q, corpo); if (x) x.scrollLeft = lados[i]; } });
  $$('details', corpo).forEach((d, i) => { if (abertos[i]) d.open = true; });
  if (scrollY !== (mesma ? rol : 0)) scrollTo(0, mesma ? rol : 0);
  abaAnt = id;
  gaveta();
  $$('[data-q]', corpo).forEach(x => x.classList.toggle('vendo', !!E.tarefa && (x.dataset.q === E.tarefa || (x.classList.contains('lin') && !!$(`[data-id="${E.tarefa}"]`, x)))));
  if (E.rolarGuia) { E.rolarGuia = false; $('.guia', corpo)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
}
const ROLAM = ['.quadro', '.rola', '.gantt'];
// quem estava com o foco antes de redesenhar, para devolver depois
function chaveFoco(x) {
  if (!x || !$('#app').contains(x)) return null;
  const q = x.id ? '#' + CSS.escape(x.id) : x.dataset?.a ? `[data-a="${x.dataset.a}"]${x.dataset.id ? `[data-id="${CSS.escape(x.dataset.id)}"]` : ''}` : '';
  return q && [q, $$(q, $('#app')).indexOf(x)];
}
function selo() {
  const s = $('#selo'); if (!s) return;
  s.className = !E.rede ? 'off' : E.salvando ? 'ind' : 'ok';
  s.textContent = !E.rede ? 'Sem conexão' : E.salvando ? 'Salvando…' : 'Tudo salvo';
}

// ------------------------------------------------------------------ Trilha
function resumoMes(k) {
  const ts = doMes(k), pr = ts.filter(t => t.tipo !== 'constante');
  return { ts, total: pr.length, feitas: pr.filter(t => t.status === 'entregue').length, atraso: ts.filter(atrasada).length };
}
// tarefa com prazo fora do período estica a trilha, para nunca ficar escondida (até 18 meses)
function limites(c) {
  let a = c.inicio, z = c.fim;
  for (const t of E.tar.values()) if (t.c === c.id && !t.arquivada) { const k = t.prazo.slice(0, 7); if (k < a && k >= somaMes(z, -17)) a = k; if (k > z && k <= somaMes(a, 17)) z = k; }
  return [a, z];
}
const foraDoPeriodo = (c, s) => s.slice(0, 7) < c.inicio || s.slice(0, 7) > c.fim;
const mesesDe = c => { const r = [], [a, z] = limites(c); for (let k = a; k <= z; k = somaMes(k, 1)) r.push(k); return r; };
const posHoje = c => { const h = hoje(), k = h.slice(0, 7), i = mesesDe(c).indexOf(k); return i < 0 ? (k < c.inicio ? -1 : null) : i + (+h.slice(8) - 1) / +fimMes(k).slice(8); };
function vTrilha(el, c) {
  const tds = ativas(), pr = tds.filter(t => t.tipo !== 'constante'), feitas = pr.filter(t => t.status === 'entregue').length;
  const eco = tds.reduce((s, t) => s + (t.economia || 0), 0), marco = (c.marcos || []).filter(m => m.data >= hoje()).sort((a, b) => a.data.localeCompare(b.data))[0];
  const ms = mesesDe(c).map(k => { const r = resumoMes(k), g = c.meses?.[k]; return { id: k, rot: Cap(nomeMes(k).slice(0, 3)), ano: k.slice(0, 4), tema: esc(g?.tema || ''), feitas: r.feitas, total: r.total, atraso: r.atraso, marcos: (c.marcos || []).filter(m => m.data.slice(0, 7) === k).map(m => esc(`${m.titulo} ${ddmm(m.data)}`)) }; });
  const jaTem = $('.mapa', el), mesma = jaTem && jaTem.dataset.c === c.id;
  if (!mesma) el.innerHTML = '<section class="mapa"><div class="desenho"></div><div class="tit"></div><dl class="nums"></dl><div class="aj"></div></section><section class="agora"></section><section class="guia"></section>';
  $('.mapa', el).dataset.c = c.id;
  Trilha.desenhar($('.desenho', el), ms, E.mes, posHoje(c), `Hoje, ${ddmm(hoje())}`, E.animar); E.animar = false;
  $('.tit', el).innerHTML = `<h1>${esc(c.nome)}</h1><p>${esc(c.sub || '')}</p>${soCons(c) ? '<span class="so">Só consultoria</span>' : ''}`;
  $('.aj', el).innerHTML = admin() ? `<button class="bt leve" data-a="ajustes" data-id="cliente" aria-label="Ajustar esta consultoria">${ic('ajuste')}<span>Ajustar</span></button>` : '';
  $('.nums', el).innerHTML = `<div><dt>Entregas feitas</dt><dd>${feitas}<small> de ${pr.length}</small></dd></div><div><dt>Economia confirmada</dt><dd>${curto(eco)}</dd></div>${marco ? `<div title="${esc(marco.texto)}"><dt>${esc(marco.titulo)} em</dt><dd>${difDias(hoje(), marco.data)}<small> dias</small></dd></div>` : ''}`;
  $('.agora', el).innerHTML = blocoAgora(tds);
  $('.guia', el).innerHTML = blocoMes(c);
}
// ainda não começou, mas vence em até 7 dias e nada a segura
const venceLogo = t => t.status === 'fazer' && difDias(hoje(), t.prazo) <= 7 && !presas(t).length;
function blocoAgora(tds) {
  const vivos = tds.filter(t => t.tipo !== 'constante' && (atrasada(t) || t.status === 'andamento' || t.status === 'conferencia' || venceLogo(t))), g = new Map();
  for (const t of vivos.sort(ordem)) g.set(t.setor, [...(g.get(t.setor) || []), t]);
  if (!g.size) {
    const px = tds.filter(t => t.status === 'fazer' && t.tipo !== 'constante').sort(ordem).slice(0, 3);
    return `<h2>Agora</h2><p class="vazio">Nada em andamento.${px.length ? ' As próximas são estas:' : ''}</p><div class="linhas">${px.map(t => linha(t)).join('')}</div>`;
  }
  return `<h2>Agora</h2><div class="cartoes">${[...g].map(([s, ts]) => {
    const p = ts[0], n = difDias(hoje(), p.prazo);
    return `<article class="${n < 0 ? 'tarde' : n <= 2 ? 'perto' : ''}"><header><h3>${esc(s)}</h3><span>${falta(p)}</span></header>${ts.map(t => `<div class="mini" data-q="${t.id}">${botSt(t)}<button data-a="abrir" data-id="${t.id}"><b>${esc(t.titulo)}</b><small>${quando(t)}${t.status === 'fazer' ? ' · ainda não começou' : ''}${presas(t).length ? ` · espera ${esc(min1(presas(t)[0].titulo))}` : ''}</small></button>${caras(t)}</div>`).join('')}</article>`;
  }).join('')}</div>`;
}
function linha(t, cliente) {
  const n = nCom(t.id), pr = presas(t), f = t.status !== 'entregue' && fds(t.prazo);
  return `<div class="linha ${t.status}${atrasada(t) ? ' tarde' : ''}" data-q="${t.id}">${botSt(t)}<button class="abre" data-a="abrir" data-id="${t.id}"><b>${esc(t.titulo)}</b><small>${esc(t.entrega)}</small>${pr.length ? `<small class="espera">${ic('trava')}Espera ${esc(pr.map(x => min1(x.titulo)).join(' e '))}</small>` : ''}</button>`
    + `<span class="setor">${esc(cliente || t.setor)}</span>${passosDe(t) || '<span></span>'}<span class="lado">${n ? `<span class="nc">${ic('fala')}${n}</span>` : ''}${caras(t)}</span><span class="prazo"><b>${quando(t)}</b><small>${falta(t)}${f ? ` · ${f.toLowerCase()}` : ''}</small></span></div>`;
}
function blocoMes(c) {
  const k = E.mes, g = c.meses?.[k] || { tema: '', frase: '', foco: [], atencao: [], pergunta: '' }, r = resumoMes(k), ms = mesesDe(c), i = ms.indexOf(k);
  const marc = r.ts.filter(t => t.tipo !== 'constante').sort(ordem), cons = r.ts.filter(t => t.tipo === 'constante').sort(ordem);
  const lista = (t, ls, cl = '') => ls?.length ? `<h4>${t}</h4><ul class="${cl}">${ls.map(x => `<li>${tx(x.t)}</li>`).join('')}</ul>` : '';
  return `<div class="roteiro"><div class="passa"><button id="m-ant" data-a="mes" data-id="${ms[i - 1] || ''}" ${i ? '' : 'disabled'} aria-label="Mês anterior">${ic('seta')}</button><button id="m-prox" data-a="mes" data-id="${ms[i + 1] || ''}" ${i < ms.length - 1 ? '' : 'disabled'} aria-label="Próximo mês">${ic('seta')}</button></div>`
    + `<h2><em>${Cap(nomeMes(k))}</em> <span>${k.slice(0, 4)}</span></h2><p class="tema">${esc(g.tema)}</p><p class="frase">${tx(g.frase)}</p>${lista('O que importa neste mês', g.foco)}${lista('Atenção', g.atencao, 'at')}${g.pergunta ? `<h4>Pergunta para o cliente</h4><blockquote>${tx(g.pergunta)}</blockquote>` : ''}`
    + (pode() ? `<button class="bt leve" data-a="editarMes">${ic('lapis')}Editar roteiro</button>` : '') + `</div>`
    + `<div class="lista"><header><h3>Entregas com data</h3><span>${r.feitas} de ${r.total}</span>${pode() ? `<button class="bt leve" data-a="nova">${ic('mais')}Nova tarefa</button>` : ''}</header><div class="linhas">${marc.map(t => linha(t)).join('') || '<p class="vazio">Nenhuma entrega com data neste mês.</p>'}</div>`
    + (cons.length ? `<header><h3>Durante o mês inteiro</h3><span>${cons.filter(t => t.status === 'entregue').length} de ${cons.length}</span></header><div class="linhas const">${cons.map(t => linha(t)).join('')}</div>` : '') + `</div>`;
}

// ------------------------------------------------------------------ Fluxo
function filtradas() {
  const f = E.f, b = semAcento(f.busca.trim()), mes = f.mes || E.mes;
  return ativas().filter(t => (b || mes === 'todos' || t.prazo.slice(0, 7) === mes || (atrasada(t) && t.prazo.slice(0, 7) < mes)) && (!f.setor || t.setor === f.setor)
    && (!f.resp || (f.resp === '-' ? !t.resp?.length : t.resp?.includes(f.resp))) && (!b || semAcento(`${t.titulo} ${t.entrega} ${t.setor} ${t.frente}`).includes(b))).sort(ordem);
}
function vFluxo(el, c) {
  if (E.f.setor && !c.setores.includes(E.f.setor)) E.f.setor = '';
  const f = E.f, us = [...E.us.values()].filter(u => u.ativo);
  el.innerHTML = `<header class="cab"><h1>Fluxo</h1><div class="troca" role="group" aria-label="Forma de ver">${[['quadro', 'Quadro'], ['ordem', 'Ordem das tarefas']].map(([k, r]) => `<button data-a="modo" data-id="${k}" aria-pressed="${E.fluxo === k}">${r}</button>`).join('')}</div></header>`
    + `<div class="filtros"><select id="fmes" data-m="mes" aria-label="Mês">${opcoes([['todos', 'Todos os meses'], ...mesesDe(c).map(k => [k, `${Cap(nomeMes(k))} de ${k.slice(0, 4)}`])], f.mes || E.mes)}</select><select id="fsetor" data-m="setor" aria-label="Setor">${opcoes([['', 'Setor: todos'], ...c.setores.map(s => [s, s])], f.setor)}</select><select id="fresp" data-m="resp" aria-label="Responsável">${opcoes([['', 'Pessoa: todas'], [E.eu.id, 'Só as minhas'], ['-', 'Sem responsável'], ...us.filter(u => u.id !== E.eu.id).map(u => [u.id, u.nome])], f.resp)}</select><input id="fbusca" type="search" placeholder="Procurar tarefa" value="${esc(f.busca)}" aria-label="Procurar tarefa">${pode() ? `<button class="bt leve" data-a="nova">${ic('mais')}Nova tarefa</button>` : ''}</div>`
    + '<div id="fres"></div>';
  resFluxo();
}
function resFluxo() {
  const ts = filtradas(), f = E.f, tem = f.busca.trim() || f.setor || f.resp || f.mes;
  const conta = tem ? `<p class="legenda conta"><span>${ts.length ? `${ts.length} tarefa${ts.length > 1 ? 's' : ''}${f.busca.trim() ? ' em todos os meses' : ''}` : 'Nenhuma tarefa com esses filtros.'}</span><button class="lig" data-a="limpar">Limpar filtros</button></p>` : '';
  $('#fres').innerHTML = conta + (E.fluxo === 'quadro' ? quadro(ts) : ordemTarefas(ts));
}
const quadro = ts => `<div class="quadro">${Object.entries(ST).map(([k, r]) => {
  const x = ts.filter(t => t.status === k);
  return `<section data-st="${k}"><h2>${losango(k)}${r}<span>${x.length}</span></h2><div>${x.map(t => `<article class="${atrasada(t) ? 'tarde' : ''}" draggable="${pode()}" data-id="${t.id}" data-q="${t.id}"><button class="abre" data-a="abrir" data-id="${t.id}"><small>${esc(t.setor)}</small><b>${esc(t.titulo)}</b>${presas(t).length && k !== 'entregue' ? `<small class="espera">${ic('trava')}Espera ${esc(min1(presas(t)[0].titulo))}</small>` : ''}</button><footer>${botSt(t)}<span class="prazo"><b>${quando(t)}</b><small>${k === 'entregue' ? '' : falta(t)}</small></span>${nCom(t.id) ? `<span class="nc">${ic('fala')}${nCom(t.id)}</span>` : ''}${caras(t)}</footer>${passosDe(t)}</article>`).join('') || `<p class="vazio">${pode() && !matchMedia('(pointer:coarse)').matches ? 'Arraste uma tarefa para cá' : 'Nada aqui'}</p>`}</div></section>`;
}).join('')}</div>`;
function ordemTarefas(ts) {
  const dentro = new Map(ts.filter(t => t.tipo !== 'constante').map(t => [t.id, t])), lig = [], inclui = new Map();
  for (const t of dentro.values()) for (const d of t.dep || []) { const x = tarefa(d); if (x && !x.arquivada) { inclui.set(x.id, x); inclui.set(t.id, t); lig.push([x.id, t.id]); } }
  for (const x of ativas()) for (const d of x.dep || []) if (dentro.has(d)) { inclui.set(x.id, x); inclui.set(d, tarefa(d)); if (!lig.some(l => l[0] === d && l[1] === x.id)) lig.push([d, x.id]); }
  const nivel = new Map(), n = (id, p = 0) => { if (nivel.has(id)) return nivel.get(id); if (p > 30) return 0; const v = Math.max(-1, ...lig.filter(l => l[1] === id).map(l => n(l[0], p + 1))) + 1; nivel.set(id, v); return v; };
  for (const id of inclui.keys()) n(id);
  const cols = []; for (const [id, v] of nivel) (cols[v] = cols[v] || []).push(tarefa(id));
  const LC = 262, AL = 84, G = 66, pos = new Map();
  cols.forEach((col, i) => {
    const peso = t => { const p = lig.filter(l => l[1] === t.id).map(l => pos.get(l[0])?.y).filter(y => y !== undefined); return p.length ? p.reduce((a, b) => a + b) / p.length : 1e6; };
    col.sort((a, b) => (i ? peso(a) - peso(b) : 0) || ordem(a, b)).forEach((t, j) => pos.set(t.id, { x: i * (LC + G), y: j * (AL + 18) }));
  });
  const w = cols.length * (LC + G) - G, h = Math.max(1, ...cols.map(x => x?.length || 0)) * (AL + 18);
  const solta = [...dentro.values()].filter(t => !inclui.has(t.id));
  return (lig.length ? `<p class="legenda">Cada linha mostra quem precisa terminar para o próximo começar.</p><div class="rola"><div class="ordem" style="width:${w}px;height:${h}px"><svg width="${w}" height="${h}" aria-hidden="true">${lig.map(([a, b]) => { const p = pos.get(a), q = pos.get(b), x1 = p.x + LC, y1 = p.y + AL / 2, y2 = q.y + AL / 2, m = (q.x - x1) / 2; return `<path class="${tarefa(a).status === 'entregue' ? 'livre' : ''}" d="M${x1} ${y1}C${x1 + m} ${y1} ${q.x - m} ${y2} ${q.x} ${y2}"/>`; }).join('')}</svg>${[...inclui.values()].map(t => `<button class="no ${t.status}${atrasada(t) ? ' tarde' : ''}${dentro.has(t.id) ? '' : ' fora'}" style="left:${pos.get(t.id).x}px;top:${pos.get(t.id).y}px;width:${LC}px;height:${AL}px" data-a="abrir" data-id="${t.id}">${losango(t.status, atrasada(t))}<span><small>${esc(t.setor)} · ${ddmm(t.prazo)}</small><b>${esc(t.titulo)}</b></span></button>`).join('')}</div></div>` : '<p class="vazio">Nenhuma tarefa deste filtro depende de outra.</p>')
    + (solta.length ? `<h2 class="sub">Podem ser feitas a qualquer momento</h2><div class="linhas">${solta.map(t => linha(t)).join('')}</div>` : '');
}

// ------------------------------------------------------------------ Cronograma
function vCronograma(el, c) {
  const lim = limites(c), a = lim[0] + '-01', z = fimMes(lim[1]), tot = difDias(a, z) + 1, pos = s => 100 * (difDias(a, s) + .5) / tot, ms = mesesDe(c), h = hoje(), g = new Map();
  for (const t of ativas().sort(ordem)) { const k = t.serie || t.id, f = g.get(t.frente) || new Map(); f.set(k, [...(f.get(k) || []), t]); g.set(t.frente, f); }
  const fr = [...new Set([...c.frentes, ...g.keys()])].filter(x => g.has(x)), ja = !!$('.gantt', el);
  const cols = ms.map(k => `<i style="left:${100 * difDias(a, k + '-01') / tot}%"></i>`).join(''), dia = h >= a && h <= z ? `<u style="left:${pos(h)}%"></u>` : '';
  const nome = ts => ts.length > 1 && ts[0].serie === 'reuniao' ? 'Reunião de resultado' : ts[0].titulo;
  el.innerHTML = `<header class="cab"><h1>Cronograma</h1><p>${pode() && !matchMedia('(pointer:coarse)').matches ? 'Clique na linha para abrir a tarefa. Arraste o losango para mudar a data.' : 'Toque na linha para abrir a tarefa e mudar a data.'}</p></header><div class="gantt"><div class="tab"><div class="lin tm"><span></span><div>${cols}${ms.map(k => `<button data-a="verMes" data-id="${k}" style="left:${100 * difDias(a, k + '-01') / tot}%;width:${100 * (difDias(k + '-01', fimMes(k)) + 1) / tot}%">${Cap(nomeMes(k).slice(0, 3))}${k.endsWith('-01') || k === lim[0] ? ` <small>${k.slice(0, 4)}</small>` : ''}</button>`).join('')}</div></div>`
    + fr.map(f => `<h2>${esc(f)}</h2>` + [...g.get(f).values()].map(ts => `<div class="lin" data-q=""><button data-a="abrir" data-id="${(ts.find(t => t.status !== 'entregue') || ts[0]).id}">${esc(nome(ts))}<small>${esc(ts[0].setor)}</small></button><div>${cols}${dia}${ts.map(t => t.tipo === 'constante'
      ? `<button class="barra ${t.status}${atrasada(t) ? ' tarde' : ''}" style="left:${100 * difDias(a, t.prazo.slice(0, 7) + '-01') / tot}%;width:${100 * (difDias(t.prazo.slice(0, 7) + '-01', fimMes(t.prazo.slice(0, 7))) + 1) / tot}%" data-a="abrir" data-id="${t.id}" data-dica="${esc(`${t.titulo}|${Cap(nomeMes(t.prazo))} · ${ST[t.status]}`)}" aria-label="${esc(t.titulo)}, ${nomeMes(t.prazo)}, ${ST[t.status]}"></button>`
      : `<button class="los" style="left:${pos(t.prazo)}%" data-a="abrir" data-id="${t.id}" data-arr="${tot}" data-dica="${esc(`${t.titulo}|${quando(t)} · ${ST[t.status]}`)}" aria-label="${esc(t.titulo)}, ${quando(t)}, ${ST[t.status]}">${losango(t.status, atrasada(t))}</button>`).join('')}</div></div>`).join('')).join('')
    + `</div></div><p class="chave">${Object.entries(ST).map(([k, r]) => `<span>${losango(k)}${r}</span>`).join('')}<span>${losango('fazer', true)}Atrasada</span></p>`;
  const x = $(`.tm [data-id="${h.slice(0, 7)}"]`, el);
  if (!ja && x) $('.gantt', el).scrollLeft = x.offsetLeft - 60;
}

// ------------------------------------------------------------------ Resultado
function vResultado(el, c) {
  const v = c.valores, p = c.previsto || {}, ms = mesesDe(c), noPrazo = ms.filter(k => k >= c.inicio && k <= c.fim), tds = ativas(), conf = {};
  for (const t of tds) if (t.economia) conf[t.prazo.slice(0, 7)] = (conf[t.prazo.slice(0, 7)] || 0) + t.economia;
  const prev = k => p.classificacao_mes && k >= p.classificacao_desde && k <= c.fim ? p.classificacao_mes : 0, totP = ms.reduce((s, k) => s + prev(k), 0), totC = Object.values(conf).reduce((s, x) => s + x, 0);
  const feitas = tds.filter(t => t.status === 'entregue' && t.tipo !== 'constante').sort((a, b) => ordem(b, a));
  const mesesCobr = v?.consultoria_desde ? noPrazo.filter(k => k >= v.consultoria_desde).length : noPrazo.length;
  let h = '<header class="cab"><h1>Resultado</h1></header>';
  if (v) {
    const tot = (v.contabilidade || 0) + (v.consultoria || 0);
    const topo = `<section class="contrato"><header><h2>Valores fechados</h2>${admin() ? `<button class="bt leve" data-a="editarValores">${ic('lapis')}Editar</button>` : ''}</header>`;
    if (soCons(c)) h += topo + (v.consultoria ? `<div class="tres"><div class="oc"><span>Consultoria</span><b>${reais(v.consultoria)}</b><small>por mês${v.consultoria_desde ? `, a partir de ${mesAno(v.consultoria_desde)}` : ''}</small></div><div><span>Até ${mesAno(c.fim)}</span><b>${reais(v.consultoria * mesesCobr)}</b><small>em ${mesesCobr} meses</small></div></div>` : '<p>O valor da consultoria ainda não foi preenchido.</p>') + `<p>${v.obs ? tx(v.obs) + ' ' : ''}A contabilidade desta empresa é de outro escritório.</p></section>`;
    else h += topo + `<div class="tres"><div><span>Contabilidade</span><b>${reais(v.contabilidade)}</b><small>por mês</small></div><div class="oc"><span>Consultoria Canella + Axia</span><b>${reais(v.consultoria)}</b><small>por mês${v.consultoria_desde ? `, a partir de ${nomeMes(v.consultoria_desde)} de ${v.consultoria_desde.slice(0, 4)}` : ''}</small></div><div><span>Total</span><b>${reais(tot)}</b><small>por mês</small></div></div>`
      + (tot ? `<div class="faixa" aria-hidden="true"><i style="flex:${v.contabilidade || 0}"></i><i class="oc" style="flex:${v.consultoria || 0}"></i></div>` : '') + `<p>${v.obs ? tx(v.obs) + ' ' : ''}${v.consultoria && v.consultoria_desde ? `Até ${nomeMes(c.fim)} de ${c.fim.slice(0, 4)}, a consultoria soma ${reais(v.consultoria * mesesCobr)} em ${mesesCobr} meses.` : ''}</p></section>`;
  }
  const max = Math.max(p.classificacao_mes || 0, ...Object.values(conf), 1000) * 1.12, extra = (p.classificacao_mes || 0) - (p.comum_mes || 0);
  const nada = !totP && !totC;
  h += `<section class="eco"><header><h2>${totP ? `A classificação dos produtos deve economizar ${curto(totP)} até ${nomeMes(c.fim)} de ${c.fim.slice(0, 4)}` : 'Economia mês a mês'}</h2>${admin() ? `<button class="bt leve" data-a="ajustes" data-id="previsao">${ic('lapis')}Editar</button>` : ''}</header>`
    + (nada ? '<p class="nota semnum">Ainda não há economia prevista nem confirmada. Quando uma tarefa for entregue com o valor preenchido em “Economia confirmada”, o gráfico aparece aqui.</p>' : '') + `<div class="par" ${nada ? 'hidden' : ''}><div><b>${curto(totC)}</b><small>já confirmado nas entregas</small></div>${extra > 0 && p.comum_mes ? `<div><b>${curto(extra)}</b><small>por mês acima de uma classificação comum</small></div>` : ''}${v?.consultoria && p.classificacao_mes ? `<div><b>${(p.classificacao_mes / v.consultoria).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes</b><small>o valor mensal da consultoria, se a previsão se confirmar</small></div>` : ''}</div>`
    + `<ul class="chaveg" ${nada ? 'hidden' : ''}>${!totP ? '' : p.comum_mes ? '<li><i class="b1"></i>Previsto com classificação comum</li><li><i class="b2"></i>Previsto a mais com a estratégica</li>' : '<li><i class="b2"></i>Previsto</li>'}<li><i class="b3"></i>Confirmado</li></ul>`
    + `<div class="barras" ${nada ? 'hidden' : ''}>${ms.map(k => { const pv = prev(k), cm = Math.min(p.comum_mes || 0, pv), cf = conf[k] || 0; return `<div data-dica="${esc(`${Cap(nomeMes(k))} de ${k.slice(0, 4)}|Previsto ${reais(pv, 0)}${pv && cm ? ` (comum ${reais(cm, 0)} + estratégica ${reais(pv - cm, 0)})` : ''}|Confirmado ${reais(cf, 0)}`)}" tabindex="0" aria-label="${Cap(nomeMes(k))}: previsto ${reais(pv, 0)}, confirmado ${reais(cf, 0)}"><div class="col"><span class="pv">${pv ? `<i class="b2" style="height:${100 * (pv - cm) / max}%"></i>${cm ? `<i class="b1" style="height:${100 * cm / max}%"></i>` : ''}` : ''}</span><span class="cf">${cf ? `<i class="b3" style="height:${100 * cf / max}%"></i>` : ''}</span></div><small>${Cap(nomeMes(k).slice(0, 3))}</small></div>`; }).join('')}</div>`
    + `${p.nota ? `<p class="nota">${tx(p.nota)}</p>` : ''}${p.estudo_ano ? `<p class="nota">O estudo do ano inteiro previu ${curto(p.estudo_ano)} de economia em 2027. ${tx(p.estudo_nota || '')}</p>` : ''}`
    + `<details ${nada ? 'hidden' : ''}><summary>Ver em tabela</summary><div class="rola"><table><thead><tr><th>Mês</th><th>Previsto</th><th>Confirmado</th></tr></thead><tbody>${ms.map(k => `<tr><td>${Cap(nomeMes(k))} de ${k.slice(0, 4)}</td><td>${reais(prev(k))}</td><td>${reais(conf[k] || 0)}</td></tr>`).join('')}<tr><td>Total</td><td>${reais(totP)}</td><td>${reais(totC)}</td></tr></tbody></table></div></details></section>`
    + `<section><header class="hs"><h2>O que já foi entregue</h2><span>${feitas.length}</span></header><div class="linhas">${feitas.map(t => linha(t) + (t.link ? `<a class="arq" href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">${ic('fora')}Abrir o arquivo: ${esc(t.titulo)}</a>` : '')).join('') || '<p class="vazio">Quando uma tarefa for marcada como entregue, ela aparece aqui com o arquivo e a economia.</p>'}</div></section>`;
  el.innerHTML = h;
}

// ------------------------------------------------------------------ Novidades
const visto = () => +(guarda.ler(`visto.${E.eu.id}.${E.c}`) || guarda.ler('visto.' + E.eu.id) || 0);
const novas = () => { if (!E.eu) return []; const v = visto(); return [...E.hist.values()].filter(h => h.rev > v && h.usuario !== E.eu.id && (!h.c || h.c === E.c)); };
let marcaVisto = 0;
function vNovidades(el) {
  const corte = E._corte ?? (E._corte = visto()), hs = [...E.hist.values()].filter(h => (!h.c || h.c === E.c) && (!E.hpessoa || h.usuario === E.hpessoa)).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 300), dias = new Map();
  for (const h of hs) { const d = isoDe(new Date(h.data)); dias.set(d, [...(dias.get(d) || []), h]); }
  el.innerHTML = `<header class="cab"><h1>Novidades</h1><p>Tudo o que mudou, quem mudou e como estava antes.</p></header><div class="filtros"><select id="hp" aria-label="Pessoa">${opcoes([['', 'Todas as pessoas'], ...[...E.us.values()].map(u => [u.id, u.nome])], E.hpessoa)}</select></div>`
    + ([...dias].map(([d, x]) => `<h2 class="sub">${d === hoje() ? 'Hoje' : difDias(d, hoje()) === 1 ? 'Ontem' : `${Cap(DIA[dt(d).getDay()])}, ${dataBr(d)}`}</h2><ul class="hist">${x.map(h => {
      const t = tarefa(h.tarefa), volta = t && pode() && CAMPO[h.campo] && h.campo !== 'arquivada' && JSON.stringify(t[h.campo] ?? null) === JSON.stringify(h.depois);
      return `<li class="${h.rev > corte && h.usuario !== E.eu.id ? 'nova' : ''}" ${t ? `data-q="${t.id}"` : ''}><span class="cara">${esc(iniciais(E.us.get(h.usuario)?.nome || '??'))}</span><p>${frase(h)}<small>${haQuanto(h.data)}</small></p>${t ? `<button class="lig" data-a="abrir" data-id="${t.id}">Abrir</button>` : ''}${volta ? `<button class="lig" data-a="voltar" data-id="${h.id}">Desfazer</button>` : ''}</li>`;
    }).join('')}</ul>`).join('') || '<p class="vazio">Ninguém mudou nada ainda. Cada mudança de prazo, situação, responsável ou comentário aparece aqui.</p>');
  clearTimeout(marcaVisto);
  marcaVisto = setTimeout(() => { if (E.aba === 'novidades' && E.eu) { guarda.por(`visto.${E.eu.id}.${E.c}`, String(E.rev)); $('#topo .n')?.remove(); } }, 1500);
}

// ------------------------------------------------------------------ Equipe e consultorias
// tarefas de todas as consultorias que não estão arquivadas
const vivasTodas = () => [...E.tar.values()].filter(t => !t.arquivada && E.cons.get(t.c) && !E.cons.get(t.c).arquivada);
function vEquipe(el) {
  const us = [...E.us.values()].sort((a, b) => b.ativo - a.ativo || a.nome.localeCompare(b.nome));
  const n = u => vivasTodas().filter(t => t.resp?.includes(u.id) && t.status !== 'entregue').length;
  el.innerHTML = `<header class="cab"><h1>Equipe</h1>${admin() ? `<button class="bt forte" data-a="novaPessoa">${ic('mais')}Cadastrar pessoa</button>` : ''}</header><div class="gente">${us.map(u => `<article class="${u.ativo ? '' : 'fora'}" ${admin() ? 'data-q=""' : ''}><span class="cara g">${esc(iniciais(u.nome))}</span><div><h2>${esc(u.nome)}</h2><p>${esc([u.setor, PERFIL[u.perfil]].filter(Boolean).join(' · '))}</p><small>${!u.ativo ? 'Sem acesso' : !u.entrou ? 'Convite ainda não usado' : `${n(u)} tarefa${n(u) === 1 ? '' : 's'} em aberto${u.valores || u.perfil === 'admin' ? ' · vê valores' : ''}`}</small></div>${admin() ? `<button class="bt leve" data-a="pessoa" data-id="${u.id}">${ic('lapis')}Editar</button>` : ''}</article>`).join('')}</div>`;
}
function vConsultorias(el) {
  const cs = [...E.cons.values()].filter(c => !c.arquivada).sort((a, b) => a.nome.localeCompare(b.nome)), arq = [...E.cons.values()].filter(c => c.arquivada);
  el.innerHTML = `<header class="cab"><h1>Consultorias</h1>${admin() ? `<button class="bt forte" data-a="novaCons">${ic('mais')}Nova consultoria</button>` : ''}</header><div class="cons">${cs.map(c => {
    const ts = [...E.tar.values()].filter(t => t.c === c.id && !t.arquivada), pr = ts.filter(t => t.tipo !== 'constante'), f = pr.filter(t => t.status === 'entregue').length, at = ts.filter(atrasada).length, px = pr.filter(t => t.status !== 'entregue').sort(ordem)[0], v = c.valores;
    return `<a href="#/${c.id}/trilha"><h2>${esc(c.nome)}</h2><p>${esc(c.sub || '')}${soCons(c) ? '<span class="so">Só consultoria</span>' : ''}</p><span class="prog"><i style="width:${pr.length ? 100 * f / pr.length : 0}%"></i></span><dl><div><dt>Entregas</dt><dd>${f} de ${pr.length}</dd></div><div><dt>Atrasadas</dt><dd class="${at ? 'ruim' : ''}">${at}</dd></div>${v ? `<div><dt>Consultoria</dt><dd>${soCons(c) && !v.consultoria ? 'a preencher' : reais(v.consultoria)}</dd></div>${soCons(c) ? '' : `<div><dt>Contabilidade</dt><dd>${reais(v.contabilidade)}</dd></div>`}` : ''}</dl>${px ? `<small>Próxima: ${esc(px.titulo)}, ${quando(px)}</small>` : ''}</a>`;
  }).join('')}</div>${cs.length > 1 ? semana() : ''}${arq.length && admin() ? `<h2 class="sub">Arquivadas</h2><div class="linhas">${arq.map(c => `<div class="linha arqv"><b>${esc(c.nome)}</b><button class="lig" data-a="volta" data-id="${c.id}">Trazer de volta</button></div>`).join('')}</div>` : ''}`;
}

// tudo o que está atrasado ou vence em 7 dias, de todos os clientes, por data
function semana() {
  const ts = vivasTodas().filter(t => t.status !== 'entregue' && t.tipo !== 'constante' && difDias(hoje(), t.prazo) <= 7).sort(ordem), li = t => linha(t, E.cons.get(t.c).nome), N = 12;
  return `<section class="todas"><header class="hs"><h2>Próximos 7 dias, em todas</h2><span>${ts.length || ''}</span></header>${ts.length ? `<div class="linhas">${ts.slice(0, N).map(li).join('')}</div>${ts.length > N ? `<details><summary>Ver mais ${ts.length - N}</summary><div class="linhas">${ts.slice(N).map(li).join('')}</div></details>` : ''}` : '<p class="vazio">Nada vence nos próximos 7 dias.</p>'}</section>`;
}

// ------------------------------------------------------------------ gaveta da tarefa
function fecharGaveta() { const g = $('#gaveta'); g.hidden = true; g.innerHTML = ''; g.dataset.id = ''; document.body.classList.remove('aberta'); }
function gaveta() {
  const g = $('#gaveta'), t = E.tarefa && tarefa(E.tarefa);
  if (!t) {
    if (g.hidden) return;
    const era = g.dataset.id, dentro = g.contains(document.activeElement); fecharGaveta();
    if (dentro) $(`#corpo [data-a=abrir][data-id="${CSS.escape(era)}"]`)?.focus({ preventScroll: true }); // devolve o foco para a tarefa que estava aberta
    return;
  }
  const mesma = g.dataset.id === t.id, at = document.activeElement;
  // não redesenha enquanto a pessoa digita: o texto dela não pode sumir
  if (mesma && g.contains(at) && /^(TEXTAREA|INPUT)$/.test(at.tagName) && at.type !== 'checkbox' && at.type !== 'date' && at.value !== at.defaultValue) return;
  const ed = pode() ? '' : 'disabled', c = E.cons.get(t.c), rol = mesma ? $('.miolo', g)?.scrollTop : 0, rasc = guarda.ler('rasc.' + t.id) || '', det = mesma && $('.miolo details', g)?.open, fid = mesma && g.contains(at) ? at.id : '';
  const us = [...E.us.values()].filter(u => u.ativo || t.resp?.includes(u.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  const cs = [...E.com.values()].filter(x => x.tarefa === t.id && !x.apagado).sort((a, b) => a.data.localeCompare(b.data)), hs = [...E.hist.values()].filter(h => h.tarefa === t.id && h.campo !== 'comentou').sort((a, b) => b.data.localeCompare(a.data));
  const irmas = t.serie ? ativas().filter(x => x.serie === t.serie && x.prazo > t.prazo && x.id !== t.id).length : 0, px = E.proximas && irmas ? E.proximas : null;
  const pr = presas(t), feitos = t.passos.filter(p => p.f).length, f = fds(t.prazo);
  const alem = ativas().filter(x => (x.dep || []).includes(t.id));
  g.dataset.id = t.id;
  g.innerHTML = `<header><span>${esc(t.frente)}</span><button data-a="copiar" data-txt="${esc(location.href)}" aria-label="Copiar o link desta tarefa" title="Copiar o link desta tarefa">${ic('copia')}</button><button data-a="fechaGav" aria-label="Fechar">${ic('x')}</button></header><div class="miolo">`
    + `<textarea id="g-titulo" class="gt" rows="1" data-k="titulo" maxlength="160" aria-label="Nome da tarefa" ${ed}>${esc(t.titulo)}</textarea>`
    + (t.arquivada ? '<p class="nota">Tarefa arquivada.</p>' : '')
    + `<div class="sts" role="group" aria-label="Situação">${Object.entries(ST).map(([k, r]) => `<button data-a="st" data-id="${t.id}" data-st="${k}" aria-pressed="${t.status === k}" ${ed}>${losango(k)}${r}</button>`).join('')}</div>`
    + (pr.length && t.status !== 'entregue' ? `<p class="bloq">${ic('trava')}<span>Antes precisa terminar: ${pr.map(x => `<button class="lig" data-a="abrir" data-id="${x.id}">${esc(x.titulo)}</button>`).join(', ')}</span></p>` : '')
    + `<div class="dupla">${campo('Prazo', `<input id="g-prazo" type="date" data-k="prazo" value="${t.prazo}" ${ed}>`, `${Cap(DIA[dt(t.prazo).getDay()])}, ${falta(t)}${f && t.status !== 'entregue' ? `. ${f}` : ''}${foraDoPeriodo(c, t.prazo) ? '. Fora do período da consultoria' : ''}`)}${campo('Período', `<select id="g-turno" data-k="turno" ${ed}>${opcoes([['', 'Qualquer hora'], ['manha', 'De manhã'], ['tarde', 'À tarde']], t.turno || '')}</select>`)}</div>`
    + (px ? `<div class="serie"><span>Mudar também as próximas ${irmas}?</span><button class="bt" data-a="naoProx">Só esta</button><button class="bt forte" data-a="simProx">Mudar todas</button></div>` : '')
    + `<fieldset class="campo" ${ed}><legend>Responsáveis</legend><div class="pess">${us.map(u => `<button type="button" data-a="resp" data-id="${u.id}" aria-pressed="${!!t.resp?.includes(u.id)}">${cara(u.id)}${esc(u.nome)}</button>`).join('')}${admin() ? `<button type="button" class="ad" data-a="novaPessoa">${ic('mais')}Cadastrar pessoa</button>` : ''}</div></fieldset>`
    + `<div class="dupla">${campo('Setor', `<select id="g-setor" data-k="setor" ${ed}>${opcoes([...new Set([...c.setores, t.setor])].filter(Boolean).map(s => [s, s]), t.setor)}</select>`)}${campo('Frente', `<select id="g-frente" data-k="frente" ${ed}>${opcoes([...new Set([...c.frentes, t.frente])].filter(Boolean).map(s => [s, s]), t.frente)}</select>`)}</div>`
    + `<section><h3>Passos <span>${feitos} de ${t.passos.length}</span></h3><ul class="passos">${t.passos.map((p, i) => `<li class="${p.f ? 'f' : ''}"><input type="checkbox" id="p${i}" data-a2="passo" data-i="${i}" ${p.f ? 'checked' : ''} ${ed}><label for="p${i}">${tx(p.t)}</label>${ed ? '' : `<button data-a="tiraPasso" data-i="${i}" aria-label="Tirar este passo">${ic('x')}</button>`}</li>`).join('')}</ul>${ed ? '' : '<input id="g-passo" placeholder="Acrescentar um passo e apertar Enter" maxlength="300" aria-label="Novo passo">'}</section>`
    + campo('O que fica pronto', `<textarea id="g-entrega" data-k="entrega" rows="2" maxlength="600" ${ed}>${esc(t.entrega)}</textarea>`) + campo('O que a empresa ganha', `<textarea id="g-valor" data-k="valor" rows="2" maxlength="600" ${ed}>${esc(t.valor)}</textarea>`)
    + `<div class="dupla">${campo('Link do arquivo entregue', `<input id="g-link" data-k="link" type="url" placeholder="https://" value="${esc(t.link)}" ${ed}>`, t.link ? `<a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : '')}${campo('Economia confirmada (R$)', `<input id="g-eco" data-k="economia" inputmode="decimal" placeholder="0,00" value="${t.economia ? Number(t.economia).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}" ${ed}>`)}</div>`
    + campo('Anotações', `<textarea id="g-notas" data-k="notas" rows="2" maxlength="4000" ${ed}>${esc(t.notas || '')}</textarea>`)
    + (ed ? '' : campo('Só começa depois de', `<select id="g-dep"><option value="">Escolher uma tarefa</option>${ativas().filter(x => x.id !== t.id && !(t.dep || []).includes(x.id) && x.prazo <= t.prazo && difDias(x.prazo, t.prazo) < 100 && !(x.dep || []).includes(t.id)).sort(ordem).map(x => `<option value="${x.id}">${ddmm(x.prazo)} · ${esc(x.titulo)}</option>`).join('')}</select>`)
      + ((t.dep || []).length ? `<div class="deps">${t.dep.map(d => tarefa(d)).filter(Boolean).map(d => `<span>${losango(d.status)}${esc(d.titulo)}<button data-a="tiraDep" data-id="${d.id}" aria-label="Tirar esta ordem">${ic('x')}</button></span>`).join('')}</div>` : ''))
    + (alem.length ? `<p class="nota">Quando terminar, libera: ${alem.map(x => `<button class="lig" data-a="abrir" data-id="${x.id}">${esc(x.titulo)}</button>`).join(', ')}</p>` : '')
    + `<section class="coms"><h3>Comentários <span>${cs.length || ''}</span></h3>${cs.map(x => `<article><span class="cara">${esc(iniciais(E.us.get(x.usuario)?.nome || '??'))}</span><div><b>${esc(E.us.get(x.usuario)?.nome || 'Alguém')}</b><small>${haQuanto(x.data)}</small><p>${esc(x.texto)}</p></div>${x.usuario === E.eu.id || admin() ? `<button data-a="apagaCom" data-id="${x.id}" aria-label="Apagar comentário">${ic('lixo')}</button>` : ''}</article>`).join('')}<form id="fcom"><textarea id="g-com" rows="2" maxlength="4000" placeholder="Escreva um comentário" aria-label="Escreva um comentário">${esc(rasc)}</textarea><button class="bt">Comentar</button></form></section>`
    + (hs.length ? `<details><summary>O que mudou nesta tarefa (${hs.length})</summary><ul class="hist">${hs.map(h => `<li><p>${frase(h)}<small>${haQuanto(h.data)}</small></p></li>`).join('')}</ul></details>` : '')
    + (ed ? '' : `<button class="bt leve" data-a="arquivar">${ic('lixo')}${t.arquivada ? 'Trazer de volta' : 'Arquivar tarefa'}</button>`) + '</div>';
  g.hidden = false; document.body.classList.add('aberta');
  $$('textarea', g).forEach(cresce);
  if (det) { const d = $('.miolo details', g); if (d) d.open = true; }
  if (rol) $('.miolo', g).scrollTop = rol;
  if (fid) document.getElementById(fid)?.focus({ preventScroll: true }); else if (!mesma) g.focus({ preventScroll: true });
}
const cresce = x => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px'; };

// ------------------------------------------------------------------ ações dos botões
function menu(b, itens) {
  $('.menu')?.remove();
  const r = b.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = itens.map((x, i) => `<button role="menuitem" data-i="${i}" ${x.sel ? 'aria-current="true"' : ''}>${x.ic || ''}${esc(x.r)}</button>`).join('');
  document.body.append(m);
  m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.left)) + 'px';
  m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 6) : r.bottom + 6) + 'px';
  $('button', m).focus();
  m.onclick = ev => { const x = ev.target.closest('button'); if (x) { m.remove(); if (b.isConnected) b.focus({ preventScroll: true }); itens[+x.dataset.i].f(); } };
  m.onkeydown = ev => { const bs = $$('button', m), i = bs.indexOf(document.activeElement); if (ev.key === 'ArrowDown') bs[(i + 1) % bs.length].focus(); else if (ev.key === 'ArrowUp') bs[(i - 1 + bs.length) % bs.length].focus(); else if (ev.key === 'Escape') { m.remove(); b.focus(); ev.stopPropagation(); } else return; ev.preventDefault(); };
}
const depoisDe = (id, novo) => salvar(id, novo).then(gravou => { const t = tarefa(id); if (gravou && id === E.tarefa && t?.serie && ['prazo', 'resp', 'setor', 'titulo', 'entrega', 'valor', 'frente', 'turno'].some(k => k in novo)) { E.proximas = { ...(E.proximas || {}), ...novo }; gaveta(); } });
const numero = s => { s = String(s).replace(/[^\d,.]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = Number(s); return isFinite(n) ? n : NaN; };
async function copiar(t, msg) { try { await navigator.clipboard.writeText(t); aviso(msg || 'Copiado.'); } catch { aviso('Não consegui copiar. Selecione o texto e copie.', null, true); } }
const mostrarConvite = (nome, link) => janela(`<h2>Convite de ${esc(nome)}</h2><p>Mande este link só para ${esc(nome)}. A pessoa abre, cria a própria senha e entra. Vale 7 dias e funciona uma vez.</p>${campo('Link do convite', `<textarea id="linkc" rows="3" readonly>${esc(link)}</textarea>`)}<div class="botoes"><button type="button" class="bt" data-a="fechar">Fechar</button><button type="button" class="bt forte" data-a="copiar" data-txt="${esc(link)}" autofocus>${ic('copia')}Copiar o link</button></div>`);
const formPessoa = u => `${campo('Nome', `<input name="nome" id="u-nome" value="${esc(u?.nome || '')}" required ${u ? '' : 'autofocus'}>`)}${u ? '' : campo('Usuário para entrar', '<input name="login" id="u-login" autocapitalize="none" spellcheck="false" required>', 'Letras minúsculas, sem espaço. Exemplo: ana.silva')}<div class="dupla">${campo('Setor', `<select name="setor" id="u-setor">${opcoes([['', 'Sem setor'], ...[...new Set([...[...E.cons.values()].flatMap(c => c.setores), u?.setor].filter(Boolean))].map(s => [s, s])], u?.setor || '')}</select>`)}${campo('Acesso', `<select name="perfil" id="u-perfil">${opcoes(Object.entries(PERFIL), u?.perfil || 'equipe')}</select>`)}</div><label class="marca-op"><input type="checkbox" name="valores" ${u?.valores ? 'checked' : ''}><span>Pode ver os valores fechados</span></label>`;
const numCampo = (n, r, v) => campo(r, `<input name="${n}" id="v-${n}" inputmode="decimal" value="${v ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}" placeholder="0,00">`);
const leValores = d => { const v = { contabilidade: numero(d.contabilidade || ''), consultoria: numero(d.consultoria), consultoria_desde: d.consultoria_desde || '', fechado_em: d.fechado_em || '', obs: d.obs || '' }; if (Number.isNaN(v.contabilidade) || Number.isNaN(v.consultoria)) throw { aviso: 'Confira os valores digitados.' }; return v; };
const linhasT = ls => (ls || []).map(x => x.t).join('\n');

const AC = {
  aba: b => { E._corte = undefined; ir({ aba: b.dataset.id, tarefa: null }); },
  mes: b => { if (!b.dataset.id) return; E.rolarGuia = !!b.closest('.mapa'); ir({ mes: b.dataset.id, tarefa: null }); },
  verMes: b => ir({ aba: 'trilha', mes: b.dataset.id, tarefa: null }),
  abrir: b => { const t = tarefa(b.dataset.id); if (t) ir(t.c === E.c && ABAS.some(a => a[0] === E.aba) ? { tarefa: t.id } : { c: t.c, aba: 'trilha', mes: t.prazo.slice(0, 7), tarefa: t.id }); },
  tema: () => porTema(claro() ? 'escuro' : 'claro'),
  limpar: () => { E.f = { mes: '', setor: '', resp: '', busca: '' }; desenhar(); $('#fbusca').focus({ preventScroll: true }); },
  menuCli: b => menu(b, [...[...E.cons.values()].filter(c => !c.arquivada).sort((x, y) => x.nome.localeCompare(y.nome)).map(c => ({ r: c.nome, sel: c.id === E.c, f: () => ir({ c: c.id, mes: null, tarefa: null }) })), { r: 'Ver todas as consultorias', f: () => { location.hash = '#/consultorias'; } }]),
  fechaGav: () => ir({ tarefa: null }),
  fechar: () => $('#janela').close(),
  modo: b => { E.fluxo = b.dataset.id; desenhar(); },
  st: b => salvar(b.dataset.id, { status: b.dataset.st }),
  menuSt: b => { const t = tarefa(b.dataset.id); if (!pode()) return ir({ tarefa: t.id }); menu(b, Object.entries(ST).map(([k, r]) => ({ r, ic: losango(k), sel: t.status === k, f: () => salvar(t.id, { status: k }) }))); },
  menuEu: b => menu(b, [{ r: 'Consultorias', f: () => { location.hash = '#/consultorias'; } }, { r: 'Equipe', f: () => { location.hash = '#/equipe'; } }, ...(admin() && E.cons.get(E.c) ? [{ r: 'Ajustar esta consultoria', f: () => AC.ajustes({ dataset: { id: 'cliente' } }) }] : []), ...(admin() ? [{ r: 'Todos os hubs', f: () => { location.href = '../hub-estrategia/'; } }] : []), { r: 'Trocar minha senha', f: trocarSenha }, { r: 'Sair', f: () => sair() }]),
  resp: b => { const t = tarefa(E.tarefa), r = t.resp || []; depoisDe(t.id, { resp: r.includes(b.dataset.id) ? r.filter(x => x !== b.dataset.id) : [...r, b.dataset.id] }); },
  tiraPasso: b => { const t = tarefa(E.tarefa); salvar(t.id, { passos: t.passos.filter((_, i) => i !== +b.dataset.i) }); },
  tiraDep: b => { const t = tarefa(E.tarefa); salvar(t.id, { dep: t.dep.filter(x => x !== b.dataset.id) }); },
  naoProx: () => { E.proximas = null; gaveta(); },
  simProx: () => { const n = E.proximas; E.proximas = null; salvar(E.tarefa, n, { proximas: true }); },
  arquivar: () => { const t = tarefa(E.tarefa), v = !t.arquivada; if (v) ir({ tarefa: null }); salvar(t.id, { arquivada: v }); },
  copiar: b => copiar(b.dataset.txt, 'Link copiado.'),
  apagaCom: b => enviar(() => api('comentarioApagar', { id: b.dataset.id })).then(r => { juntar(r); desenhar(); }).catch(e => aviso(e.aviso, null, true)),
  voltar: b => { const h = E.hist.get(b.dataset.id); salvar(h.tarefa, { [h.campo]: h.antes ?? (['resp', 'dep', 'passos'].includes(h.campo) ? [] : h.campo === 'economia' ? null : '') }); },
  volta: b => consSalvar(b.dataset.id, { arquivada: false }),
  nova: () => {
    const c = E.cons.get(E.c), m = E.aba === 'fluxo' && E.f.mes && E.f.mes !== 'todos' ? E.f.mes : E.mes, h = hoje();
    janela(`<h2>Nova tarefa</h2>${campo('O que precisa ser feito', '<input name="titulo" id="n-titulo" maxlength="160" required autofocus>')}<div class="dupla">${campo('Prazo', `<input type="date" name="prazo" id="n-prazo" value="${m === h.slice(0, 7) ? h : fimMes(m)}" required>`)}${campo('Setor', `<select name="setor" id="n-setor">${opcoes(c.setores.map(s => [s, s]), E.eu.setor)}</select>`)}</div>${campo('Frente', `<select name="frente" id="n-frente">${opcoes(c.frentes.map(s => [s, s]))}</select>`)}${campo('O que fica pronto', '<textarea name="entrega" id="n-entrega" rows="2" maxlength="600"></textarea>')}<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Criar tarefa</button></div>`, async d => {
      if (!d.titulo.trim()) throw { aviso: 'Escreva o nome da tarefa.' };
      if (!d.prazo) throw { aviso: 'Escolha o prazo.' };
      const r = await enviar(() => api('tarefaCriar', { c: E.c, tarefa: d })); juntar(r); ir({ tarefa: r.tarefas[0].id, mes: d.prazo.slice(0, 7) }); return true;
    });
  },
  editarMes: () => {
    const c = E.cons.get(E.c), k = E.mes, g = c.meses?.[k] || {};
    const volta = (txt, ant) => txt.split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ t, ...((ant || []).find(x => x.t === t)?.so ? { so: true } : {}) }));
    janela(`<h2>Roteiro de ${nomeMes(k)}</h2><div class="dupla">${campo('Tema', `<input name="tema" id="m-tema" maxlength="60" value="${esc(g.tema || '')}" autofocus>`)}${campo('Frase', `<input name="frase" id="m-frase" maxlength="160" value="${esc(g.frase || '')}">`)}</div>${campo('O que importa neste mês', `<textarea name="foco" id="m-foco" rows="5">${esc(linhasT(g.foco))}</textarea>`, 'Um item por linha.')}${campo('Atenção', `<textarea name="atencao" id="m-at" rows="4">${esc(linhasT(g.atencao))}</textarea>`, 'Um item por linha.')}${campo('Pergunta para o cliente', `<input name="pergunta" id="m-perg" maxlength="300" value="${esc(g.pergunta || '')}">`)}<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Salvar roteiro</button></div>`,
      async d => { await consSalvar(E.c, { mes: { id: k, tema: d.tema, frase: d.frase, foco: volta(d.foco, g.foco), atencao: volta(d.atencao, g.atencao), pergunta: d.pergunta } }, true); return true; }, true);
  },
  editarValores: () => {
    const c = E.cons.get(E.c), v = c.valores;
    janela(`<h2>Valores fechados</h2>${soCons(c) ? numCampo('consultoria', 'Consultoria por mês', v.consultoria) : `<div class="dupla">${numCampo('contabilidade', 'Contabilidade por mês', v.contabilidade)}${numCampo('consultoria', 'Consultoria por mês', v.consultoria)}</div>`}<div class="dupla">${campo('Consultoria começa em', `<input type="month" name="consultoria_desde" id="v-desde" value="${esc(v.consultoria_desde || '')}">`)}${campo('Fechado em', `<input type="date" name="fechado_em" id="v-fech" value="${esc(v.fechado_em || '')}">`)}</div>${campo('Observação', `<textarea name="obs" id="v-obs" rows="2" maxlength="300">${esc(v.obs || '')}</textarea>`)}<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Salvar valores</button></div>`,
      async d => { await consSalvar(E.c, { valores: leValores(d) }, true); return true; });
  },
  ajustes: b => {
    const c = E.cons.get(E.c), p = c.previsto || {}, ini = b.dataset.id || 'cliente', reg = { cliente: 'Cliente', marcos: 'Marcos', setores: 'Setores', frentes: 'Frentes', previsao: 'Previsão' };
    const usa = (campo, s) => ativas().filter(t => t[campo] === s).length, parte = (k, h) => `<section data-parte="${k}" ${k === ini ? '' : 'hidden'}>${h}</section>`;
    const lista = (tipo, campo, ls, um) => `<div class="lis" data-tipo="${tipo}">${ls.map(s => linhaItem(s, usa(campo, s), um)).join('')}</div><button type="button" class="bt leve" data-a="maisItem" data-id="${tipo}">${ic('mais')}Acrescentar ${um}</button>`;
    janela(`<h2>Ajustar ${esc(c.nome)}</h2><div class="troca" role="group" aria-label="O que ajustar">${Object.entries(reg).map(([k, r]) => `<button type="button" data-a="parte" data-id="${k}" aria-pressed="${k === ini}">${r}</button>`).join('')}</div>`
      + parte('cliente', `${campo('Nome do cliente', `<input name="nome" id="a-nome" maxlength="160" value="${esc(c.nome)}">`)}${campo('Descrição curta', `<input name="sub" id="a-sub" maxlength="160" value="${esc(c.sub || '')}">`)}${campo('O que o cliente contratou', `<select name="escopo" id="a-escopo">${opcoes(ESCOPO, c.escopo || '')}</select>`)}<div class="dupla">${campo('Começa em', `<input type="month" name="inicio" id="a-ini" value="${c.inicio}">`)}${campo('Termina em', `<input type="month" name="fim" id="a-fim" value="${c.fim}">`)}</div><p class="nota">Mudar o período não mexe no prazo das tarefas. O máximo é 18 meses.</p><button type="button" class="bt leve" data-a="arquivaCons">${ic('lixo')}Arquivar consultoria</button>`)
      + parte('marcos', `<p class="nota">Datas que aparecem na trilha. O próximo marco também vira a contagem de dias.</p><div class="lis" data-tipo="marcos">${(c.marcos || []).map(linhaMarco).join('')}</div><button type="button" class="bt leve" data-a="maisItem" data-id="marcos">${ic('mais')}Acrescentar marco</button>`)
      + parte('setores', `<p class="nota">Ao mudar o nome, as tarefas do setor mudam junto. Só dá para tirar um setor sem tarefas.</p>${lista('setores', 'setor', c.setores, 'setor')}`)
      + parte('frentes', `<p class="nota">São os grupos do cronograma. Ao mudar o nome, as tarefas mudam junto. Só dá para tirar uma frente sem tarefas.</p>${lista('frentes', 'frente', c.frentes, 'frente')}`)
      + parte('previsao', `<div class="dupla">${numCampo('classificacao_mes', 'Economia prevista por mês', p.classificacao_mes)}${numCampo('comum_mes', 'Quanto viria de uma classificação comum', p.comum_mes)}</div><div class="dupla">${campo('Vale a partir de', `<input type="month" name="classificacao_desde" id="a-desde" value="${esc(p.classificacao_desde || '')}">`)}${numCampo('estudo_ano', 'Economia do estudo no ano', p.estudo_ano)}</div>${campo('De onde vem a previsão', `<textarea name="nota" id="a-nota" rows="2" maxlength="400">${esc(p.nota || '')}</textarea>`)}${campo('Observação sobre o estudo', `<textarea name="estudo_nota" id="a-enota" rows="2" maxlength="400">${esc(p.estudo_nota || '')}</textarea>`)}`)
      + `<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Salvar ajustes</button></div>`, async (d, f) => {
      const mud = {}, dif = (x, y) => JSON.stringify(x) !== JSON.stringify(y), itens = t => $$(`[data-tipo=${t}] .li`, f);
      if (d.nome.trim() !== c.nome) mud.nome = d.nome.trim();
      if (d.sub.trim() !== (c.sub || '')) mud.sub = d.sub.trim();
      if (d.escopo !== (c.escopo || '')) mud.escopo = d.escopo;
      if (d.inicio !== c.inicio || d.fim !== c.fim) mud.periodo = { inicio: d.inicio, fim: d.fim };
      for (const k of ['setores', 'frentes']) {
        const ls = itens(k).map(l => ({ de: l.dataset.de || null, nome: $('input', l).value.trim() })).filter(x => x.de || x.nome);
        if (dif(ls.map(x => [x.de, x.nome]), c[k].map(s => [s, s]))) mud[k] = ls;
      }
      const mk = itens('marcos').map(l => { const [dia, tit, obs] = $$('input', l).map(i => i.value.trim()); return { data: dia, titulo: tit, texto: obs, ...(l.dataset.so ? { so: true } : {}) }; }).filter(m => m.data || m.titulo);
      const so = m => [m.data, m.titulo, m.texto || '', !!m.so];
      if (dif(mk.map(so), (c.marcos || []).map(so))) {
        const x = mk.find(m => !m.data || !m.titulo); if (x) throw { aviso: 'Preencha a data e o nome de cada marco.' };
        const y = mk.find(m => m.data.slice(0, 7) < d.inicio || m.data.slice(0, 7) > d.fim); if (y) throw { aviso: `O marco “${y.titulo}” fica fora do período da consultoria.` };
        mud.marcos = mk;
      }
      const pv = { classificacao_mes: numero(d.classificacao_mes), comum_mes: numero(d.comum_mes), classificacao_desde: d.classificacao_desde, nota: d.nota.trim(), estudo_ano: numero(d.estudo_ano), estudo_nota: d.estudo_nota.trim() };
      if ([pv.classificacao_mes, pv.comum_mes, pv.estudo_ano].some(Number.isNaN)) throw { aviso: 'Confira os valores da previsão.' };
      if (Object.keys(pv).some(k => (pv[k] || '') !== (p[k] || ''))) mud.previsto = pv;
      if (Object.keys(mud).length) await consSalvar(c.id, mud, true, c.rev);
      return true;
    }, true);
    $('#janela [data-a=parte][aria-pressed=true]').focus();
  },
  parte: b => { $$('#janela [data-a=parte]').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#janela [data-parte]').forEach(x => { x.hidden = x.dataset.parte !== b.dataset.id; }); $$('#janela textarea').forEach(cresce); },
  maisItem: b => { const t = b.dataset.id, l = $(`#janela [data-tipo=${t}]`); l.insertAdjacentHTML('beforeend', t === 'marcos' ? linhaMarco({}) : linhaItem('', 0, t === 'setores' ? 'setor' : 'frente')); $('input', l.lastElementChild).focus(); },
  tiraItem: b => b.closest('.li').remove(),
  arquivaCons: () => { const id = E.c; $('#janela').close(); E.c = null; guarda.por('c', null); location.hash = '#/consultorias'; consSalvar(id, { arquivada: true }).then(ok => ok && aviso('Consultoria arquivada.', { rot: 'Desfazer', f: () => consSalvar(id, { arquivada: false }) })); },
  novaPessoa: () => janela(`<h2>Cadastrar pessoa</h2>${formPessoa()}<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Gerar convite</button></div>`, async d => {
    const r = await enviar(() => api('usuarioCriar', { nome: d.nome, login: d.login, setor: d.setor, perfil: d.perfil, valores: !!d.valores })); juntar(r); desenhar(); mostrarConvite(d.nome, r.convite);
  }),
  pessoa: b => {
    const u = E.us.get(b.dataset.id), mandar = async (mud, convidar) => { const r = await enviar(() => api('usuarioSalvar', { id: u.id, mud, convidar })); juntar(r); desenhar(); return r; };
    janela(`<h2>${esc(u.nome)}</h2><p>Usuário: <b>${esc(u.login)}</b></p>${formPessoa(u)}<div class="botoes">${u.id === E.eu.id ? '' : `<button type="button" class="bt leve" id="b-ativo">${u.ativo ? 'Tirar o acesso' : 'Devolver o acesso'}</button>${u.ativo ? `<button type="button" class="bt leve" id="b-conv">${u.entrou ? 'Trocar a senha por convite' : 'Gerar outro convite'}</button>` : ''}`}<button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Salvar</button></div>`,
      async d => { await mandar({ nome: d.nome, setor: d.setor, perfil: d.perfil, valores: !!d.valores }); return true; });
    const erro = e => { $('#janela .falha').textContent = e.aviso || 'Não deu certo.'; };
    $('#b-ativo')?.addEventListener('click', () => mandar({ ativo: !u.ativo }).then(() => $('#janela').close()).catch(erro));
    $('#b-conv')?.addEventListener('click', () => mandar({}, true).then(r => mostrarConvite(u.nome, r.convite)).catch(erro));
  },
  novaCons: () => {
    const cs = [...E.cons.values()].filter(c => !c.arquivada);
    janela(`<h2>Nova consultoria</h2>${campo('Nome do cliente', '<input name="nome" id="c-nome" maxlength="160" required autofocus>')}${campo('Descrição curta', '<input name="sub" id="c-sub" maxlength="160">')}<div class="dupla">${campo('Começa em', `<input type="month" name="inicio" id="c-ini" value="${somaMes(hoje().slice(0, 7), 1)}" required>`)}${campo('Roteiro', `<select name="modelo" id="c-mod">${opcoes([...cs.map(c => [c.id, `Copiar de ${c.nome}`]), ['', 'Começar vazio']])}</select>`, 'A cópia leva as tarefas de rotina com as datas ajustadas e deixa de fora o que é só daquele cliente.')}</div>${campo('O que o cliente contratou', `<select name="escopo" id="c-escopo">${opcoes(ESCOPO, '')}</select>`)}<div class="dupla">${numCampo('contabilidade', 'Contabilidade por mês')}${numCampo('consultoria', 'Consultoria por mês')}</div><div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Criar consultoria</button></div>`, async d => {
      if (!d.nome.trim()) throw { aviso: 'Escreva o nome do cliente.' };
      const r = await enviar(() => api('consultoriaCriar', { nome: d.nome, sub: d.sub, inicio: d.inicio, modelo: d.modelo, escopo: d.escopo, valores: { ...leValores(d), consultoria_desde: d.inicio } }));
      juntar(r); location.hash = `#/${r.id}/trilha`; return true;
    });
  },
};
const linhaItem = (s, n, um) => `<div class="li" data-de="${esc(s)}"><input maxlength="60" value="${esc(s)}" aria-label="Nome: ${um}" placeholder="Nome"><span>${n ? `${n} tarefa${n > 1 ? 's' : ''}` : 'sem tarefas'}</span><button type="button" data-a="tiraItem" aria-label="Tirar ${esc(s || um)}" ${n ? 'disabled title="Passe as tarefas para outro item antes de tirar"' : ''}>${ic('x')}</button></div>`;
const linhaMarco = m => `<div class="li marco" data-so="${m.so ? 1 : ''}"><input type="date" value="${esc(m.data || '')}" aria-label="Data do marco"><input maxlength="22" value="${esc(m.titulo || '')}" placeholder="Nome do marco" aria-label="Nome do marco"><input maxlength="200" value="${esc(m.texto || '')}" placeholder="Observação (opcional)" aria-label="Observação do marco"><button type="button" data-a="tiraItem" aria-label="Tirar este marco">${ic('x')}</button></div>`;
async function consSalvar(id, mud, relanca, rev) {
  try { juntar(await enviar(() => api('consultoriaSalvar', { id, mud, rev }))); desenhar(); aviso('Salvo.'); return true; } catch (e) { if (relanca) throw e; aviso(e.aviso, null, true); return false; }
}
function trocarSenha() {
  janela(`<h2>Trocar minha senha</h2>${campo('Senha atual', '<input type="password" name="atual" id="t-atual" autocomplete="current-password" autofocus>')}${campo('Senha nova', '<input type="password" name="nova" id="t-nova" autocomplete="new-password">', 'Pelo menos 8 caracteres.')}${campo('Repita a senha nova', '<input type="password" name="nova2" id="t-nova2" autocomplete="new-password">')}<div class="botoes"><button type="button" class="bt" data-a="fechar">Cancelar</button><button class="bt forte">Trocar senha</button></div>`, async d => {
    if (d.nova.length < 8) throw { aviso: 'Use pelo menos 8 caracteres.' };
    if (d.nova !== d.nova2) throw { aviso: 'As duas senhas novas estão diferentes.' };
    const s = await api('sal', { login: E.eu.login }), sal = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    const r = await api('trocarSenha', { atual: await derivar(d.atual, s.sal, s.iter), chave: await derivar(d.nova, sal, s.iter), sal });
    E.t = r.t; guarda.por('t', r.t); aviso('Senha trocada.'); return true;
  });
}

// ------------------------------------------------------------------ eventos
document.addEventListener('click', ev => {
  const tinhaMenu = ev.target.closest('.menu') ? null : $('.menu'); tinhaMenu?.remove();
  const b = ev.target.closest('[data-a]');
  if (b && !b.disabled) { if (b.dataset.arrastou) { delete b.dataset.arrastou; return; } ev.preventDefault(); AC[b.dataset.a]?.(b); return; }
  if (tinhaMenu) return; // o clique fora só fecha o menu
  // o quadro inteiro da tarefa responde, não só a frase; na linha do cronograma vale o losango mais perto
  const q = !ev.target.closest('a,button,input,label,select,textarea,summary') && ev.target.closest('[data-q]');
  if (q) {
    if (String(getSelection()).trim() && getSelection().containsNode(q, true)) return; // estava selecionando texto
    const perto = q.classList.contains('lin') && ev.target.closest('.lin>div') && $$('.los,.barra', q).map(x => { const r = x.getBoundingClientRect(); return [Math.max(r.left - ev.clientX, ev.clientX - r.right, 0), x]; }).sort((x, y) => x[0] - y[0])[0]?.[1];
    return (perto || $('[data-a=abrir],[data-a=pessoa]', q))?.click();
  }
  if (E.tarefa && !ev.target.closest('#gaveta,#janela,.menu,#avisos')) ir({ tarefa: null });
});
document.addEventListener('change', ev => {
  const x = ev.target;
  if (x.dataset.a2 === 'passo') {
    const t = tarefa(E.tarefa), passos = t.passos.map((p, i) => i === +x.dataset.i ? { ...p, f: x.checked } : p);
    if (x.checked && t.status !== 'entregue' && passos.every(p => p.f)) aviso('Todos os passos estão feitos.', { rot: 'Marcar como entregue', f: () => salvar(t.id, { status: 'entregue' }) });
    return void salvar(t.id, { passos }, { quieto: true });
  }
  const dona = x.closest('#gaveta')?.dataset.id; // a tarefa que está no quadro lateral, mesmo se a página já mudou de endereço
  if (x.dataset.k && dona) {
    let v = x.value; const k = x.dataset.k;
    if (k === 'economia') { v = numero(v); if (Number.isNaN(v)) return aviso('Confira o valor digitado.', null, true); }
    if (k === 'prazo' && !v) return gaveta();
    if (k === 'titulo' && !v.trim()) { x.value = tarefa(dona).titulo; return; }
    if (k === 'link' && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v.trim())) v = 'https://' + v.trim();
    x.defaultValue = x.value;
    return void depoisDe(dona, { [k]: typeof v === 'string' ? v.trim() : v });
  }
  if (x.dataset.m) { E.f[x.dataset.m] = x.value; if (x.dataset.m === 'mes' && x.value !== 'todos') { E.f.mes = ''; return ir({ mes: x.value }); } return desenhar(); }
  if (x.id === 'hp') { E.hpessoa = x.value; return desenhar(); }
  if (x.id === 'g-dep' && x.value) { const t = tarefa(E.tarefa); salvar(t.id, { dep: [...(t.dep || []), x.value] }); }
});
document.addEventListener('input', ev => {
  const x = ev.target;
  if (x.tagName === 'TEXTAREA') cresce(x);
  if (x.id === 'fbusca') { E.f.busca = x.value; resFluxo(); }
  if (x.id === 'g-com') guarda.por('rasc.' + E.tarefa, x.value || null);
});
document.addEventListener('submit', ev => {
  if (ev.target.id !== 'fcom') return;
  ev.preventDefault();
  const x = $('#g-com'), texto = x.value.trim(), id = E.tarefa, b = $('button', ev.target);
  if (!texto) return;
  b.disabled = true;
  enviar(() => api('comentar', { tarefa: id, texto })).then(r => { guarda.por('rasc.' + id, null); juntar(r); if (E.tarefa === id) { x.value = x.defaultValue = ''; x.blur(); } desenhar(); })
    .catch(e => { b.disabled = false; aviso(e.aviso, null, true); });
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.id === 'g-passo') { ev.preventDefault(); const v = ev.target.value.trim(), t = tarefa(E.tarefa); if (v) { ev.target.value = ''; salvar(t.id, { passos: [...t.passos, { t: v, f: false }] }, { quieto: true }); } }
  else if (ev.key === 'Enter' && ev.target.id === 'g-titulo') { ev.preventDefault(); ev.target.blur(); }
  else if (ev.key === 'Escape' && E.tarefa && !$('#janela').open) ir({ tarefa: null });
});
// quadro: arrastar entre colunas
let arr = null;
document.addEventListener('dragstart', ev => { const c = ev.target.closest?.('.quadro article'); if (c) { arr = c.dataset.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arr); c.classList.add('indo'); } });
document.addEventListener('dragend', () => { arr = null; $$('.indo,.alvo').forEach(x => x.classList.remove('indo', 'alvo')); });
document.addEventListener('dragover', ev => { const s = arr && ev.target.closest?.('.quadro section'); $$('.alvo').forEach(x => x !== s && x.classList.remove('alvo')); if (s) { ev.preventDefault(); s.classList.add('alvo'); } });
document.addEventListener('drop', ev => { const s = arr && ev.target.closest?.('.quadro section'); if (s) { ev.preventDefault(); const id = arr; arr = null; salvar(id, { status: s.dataset.st }); } });
// cronograma: arrastar o losango muda a data
document.addEventListener('pointerdown', ev => {
  const b = ev.target.closest?.('.los'); if (!b || !pode() || ev.button || ev.pointerType === 'touch') return;
  const t = tarefa(b.dataset.id), px = b.parentElement.clientWidth / +b.dataset.arr, x0 = ev.clientX; let n = 0, moveu = false;
  const nova = () => { const d = dt(t.prazo); d.setDate(d.getDate() + n); return isoDe(d); };
  const mv = e => { const dx = e.clientX - x0; if (!moveu && Math.abs(dx) < 4) return; moveu = true; n = Math.round(dx / px); b.style.transform = `translate(calc(-50% + ${dx}px),-50%)`; b.classList.add('puxa'); dica(`${t.titulo}|${quando({ ...t, prazo: nova() })}`, e.clientX, e.clientY); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!moveu) return; b.dataset.arrastou = '1'; setTimeout(() => delete b.dataset.arrastou, 50); dica(); if (n) setTimeout(() => salvar(t.id, { prazo: nova() }), 60); else { b.style.transform = ''; b.classList.remove('puxa'); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); ev.preventDefault();
});
function dica(txt, x, y) {
  const d = $('#dica'); if (!txt) { d.hidden = true; return; }
  const [a, ...r] = txt.split('|'); d.innerHTML = `<b>${esc(a)}</b>${r.map(s => `<span>${esc(s)}</span>`).join('')}`; d.hidden = false;
  d.style.left = Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, x - d.offsetWidth / 2)) + 'px'; d.style.top = (y - d.offsetHeight - 16 < 8 ? y + 20 : y - d.offsetHeight - 16) + 'px';
}
const mostra = ev => { const b = ev.target.closest?.('[data-dica]'); if (!b || (ev.type === 'focusin' && !b.matches(':focus-visible'))) return dica(); const r = b.getBoundingClientRect(); dica(b.dataset.dica, r.left + r.width / 2, r.top); };
document.addEventListener('pointerover', mostra); document.addEventListener('focusin', mostra); addEventListener('scroll', ev => { dica(); if (!ev.target.closest?.('.menu')) $('.menu')?.remove(); }, true);
$('#janela').addEventListener('click', ev => { if (ev.target === $('#janela') && !$('#janela input')) $('#janela').close(); });
addEventListener('hashchange', rota);
let tw, lw = innerWidth;
addEventListener('resize', () => { if (innerWidth === lw) return; lw = innerWidth; clearTimeout(tw); tw = setTimeout(desenhar, 160); });
const volta = () => { if (document.hidden || !E.eu) return; if (E.dia !== hoje()) desenhar(); espiar(); }; // virou o dia: prazos e atrasos mudam
document.addEventListener('visibilitychange', volta); addEventListener('online', volta);
addEventListener('storage', ev => { if (ev.key === 'hub.tema') { window.aplicarTema(ev.newValue, true); if (E.eu) desenhar(); } });
addEventListener('beforeunload', ev => { soltarCampo(); if (E.salvando) ev.preventDefault(); });
setInterval(volta, 20000);

(async () => {
  if (!window.HUB_API) { $('#app').innerHTML = capa('<h1>Hub da Consultoria</h1><p>O Hub está sendo preparado. Volte daqui a pouco.</p>'); return; }
  if (location.hash.startsWith('#/convite/')) return rota();
  if (!E.t) return telaEntrar();
  try { await carregar(); rota(); } catch (e) { if (E.t) $('#app').innerHTML = capa(`<h1>Sem conexão</h1><p>${esc(e.aviso || '')}</p><button class="bt forte">Tentar de novo</button>`); $('.porta .bt')?.addEventListener('click', () => location.reload()); }
})();
