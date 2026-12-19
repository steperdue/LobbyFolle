// SPIFFERATA - server senza dipendenze (solo Node 18+). Stato in memoria, SSE + POST.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000, MIN = +process.env.MIN_PLAYERS || 4, SPEED = +process.env.SPEED || 1;
const rooms = {};
const rnd = n => Math.floor(Math.random() * n), pick = a => a.length ? a[rnd(a.length)] : null;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const id = () => crypto.randomBytes(4).toString('hex');
const FIELDS = ['azione', 'frase', 'oggetto'];

// ---------- CONTENUTI ----------
const COCO = [
  ['azione', 'Per 50 euro, {nome} sarebbe capace di ____.'],
  ['azione', '{nome} ha giurato in tribunale di non aver mai provato a ____.'],
  ['azione', 'Sulla lapide di {nome}: «Qui giace chi non ha fatto in tempo a ____.»'],
  ['azione', 'Dopo il terzo drink, {nome} comincia sempre a ____.'],
  ['azione', 'La polizia ha fermato {nome} mentre stava per ____.'],
  ['azione', '{nome} ha tradito la fiducia di tutti quando ha deciso di ____.'],
  ['azione', 'Su OnlyFans {nome} guadagna solo quando promette di ____.'],
  ['frase', 'Le ultime parole di {nome} prima del disastro: «____»'],
  ['frase', 'L’epitaffio sulla tomba di {nome}: «____»'],
  ['frase', 'Messaggio vocale di {nome} alle tre di notte: «____»'],
  ['frase', '{nome} grida «____» mentre viene portat{o} via in manette.'],
  ['oggetto', 'Nel bagagliaio di {nome} la polizia ha trovato ____.'],
  ['oggetto', 'Sotto il letto di {nome} c’è ____, e non è di nessuno degli ultimi tre ex.'],
  ['oggetto', '{nome} si è presentat{o} al colloquio di lavoro con ____ e non l’hanno più richiamat{o}.'],
  ['oggetto', 'Alla sua festa a sorpresa, {nome} ha reagito estraendo ____.']
];
const QP = [
  'Cosa trova la polizia nel frigo di {nome}?',
  'Scrivi l’epitaffio più crudele per {nome}.',
  'Titolo del documentario Netflix sulla vita di {nome}.',
  'Il nome d’arte di {nome} se facesse porno.',
  'Cosa dice {nome} al primo appuntamento che manda tutto a rotoli?',
  'Il peggior consiglio che {nome} darebbe a un bambino di 5 anni.',
  'Se {nome} fosse un farmaco, quali sarebbero gli effetti collaterali?',
  '{nome} ha detto «{frase@T}» e subito dopo è scoppiato il caos. Cosa è successo?',
  'Per 50 euro {nome} sarebbe capace di {azione@T}. E per 5.000 euro cosa aggiunge?',
  'Nel bagagliaio di {nome} c’è {oggetto@T}. Come ce l’ha messo?',
  'Il piano di {nome} per {azione@T} senza farsi scoprire: spiegalo in tre passi.',
  '{nome} tiene a casa {oggetto@T}. Scrivi la lettera di sfratto del padrone di casa.',
  '«{frase@T}»: scrivi la peggior risposta possibile a questa frase.',
  'Pubblicità: «{nome}: ora anche con {oggetto@T}». Scrivi lo slogan.'
];
const FILL = {
  azione: ['mangiare un grillo vivo', 'scrivere all’ex alle 4 di notte', 'vendere il divano della nonna', 'piangere guardando un video di cani', 'rubare il WiFi ai vicini', 'fingersi morto per non pagare il conto', 'parlare da solo in ascensore', 'litigare con un bambino al parco', 'farsi bannare dalla chat del condominio', 'cantare ai funerali', 'mandare un vocale di 7 minuti', 'adottare un piccione', 'farsi tatuare il nome del barista'],
  frase: ['Non sono ubriaco, è la stanza che gira.', 'Fidatevi, ho un piano.', 'Io non l’ho mai detto.', 'Tecnicamente ha cominciato lui.', 'Ma tanto domani smetto.', 'Era già rotto quando sono arrivato.', 'Scusa, non ti avevo riconosciuta.', 'Posso spiegare tutto.', 'Mia madre dice che sono speciale.', 'Questa è l’ultima, giuro.', 'Ho solo fatto una domanda!', 'Lo faccio per voi.'],
  oggetto: ['un criceto con un nome inquietante', 'una parrucca usata', 'un coltello da sub', 'un album di foto di sconosciuti', 'una tuta da Spiderman', 'un cartonato a grandezza naturale di un politico', 'un mazzo di chiavi di casa non sua', 'una busta con scritto «non aprire»', 'un trofeo di bocce mai vinto', 'un diario sui vicini', 'un formaggio ammuffito del 2019', 'un cuscino con la faccia dell’ex']
};

// ---------- UTIL ----------
const P = (r, pid) => r.players.find(p => p.id === pid);
const nick = (r, pid) => (P(r, pid) || { nick: '?' }).nick;
const fillName = (s, r, tid) => { const t = P(r, tid); return s.replace(/\{nome\}/g, t.nick).replace(/\{o\}/g, t.g === 'f' ? 'a' : 'o'); };
function norm(f, t) {
  t = (t || '').trim().replace(/\s+/g, ' ');
  if (t.length < 2 || t.length > 60 || /https?:|www\./i.test(t)) return null;
  if (f === 'azione') { t = t.replace(/[.!?]+$/, '').replace(/^(\S+r)(mi|ti|ci|vi)(?=\s|$)/i, '$1si'); t = t[0].toLowerCase() + t.slice(1); }
  if (f === 'frase') { t = t.replace(/^[«"“]+|[»"”]+$/g, '').trim(); if (!t) return null; t = t[0].toUpperCase() + t.slice(1); if (!/[.!?…]$/.test(t)) t += '.'; }
  if (f === 'oggetto') { if (!/^(un|uno|una|un’|un')/i.test(t)) return null; t = t[0].toLowerCase() + t.slice(1); }
  return t;
}
function newRoom() {
  let c; do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[rnd(24)]).join(''); while (rooms[c]);
  return rooms[c] = { code: c, phase: 'lobby', players: [], clients: new Set(), entries: [], tc: {}, last: Date.now() };
}
function view(r, pid) {
  const me = P(r, pid), c = r.cur, act = r.players.filter(p => p.connected);
  const v = { now: Date.now(), code: r.code, phase: r.phase, endsAt: r.endsAt || 0, host: (act[0] || {}).id, me: pid || null, min: MIN,
    players: r.players.map(p => ({ id: p.id, nick: p.nick, ready: p.ready, score: p.score, on: p.connected })), acted: [] };
  if (r.phase === 'dossier') { v.acted = r.players.filter(p => p.done).map(p => p.id); if (me) { v.targets = me.targets.map(t => ({ id: t, nick: nick(r, t) })); v.drafts = me.drafts; } }
  if (r.phase.startsWith('coco')) { v.round = r.cocoI; v.total = r.cocoN; v.text = c.text; v.target = c.target; v.targetNick = nick(r, c.target); }
  if (r.phase === 'cocoPick') { v.acted = Object.keys(c.plays); if (me) { v.hand = (c.hands[pid] || []).map(k => ({ id: k.id, text: k.text, about: k.about ? nick(r, k.about) : null })); v.played = c.plays[pid] ? c.plays[pid].id : null; } }
  if (r.phase === 'cocoVote') { v.acted = Object.keys(c.votes); v.cards = c.order.map(o => o.card.text); v.mine = c.order.findIndex(o => o.pid === pid); v.voted = c.votes[pid]; }
  if (r.phase === 'cocoReveal') v.res = c.res;
  if (r.phase === 'qpWrite') {
    v.acted = r.players.filter(p => r.prompts.every(q => !q.duel.includes(p.id) || q.ans[p.id])).map(p => p.id);
    if (me) v.tasks = r.prompts.map((q, i) => q.duel.includes(pid) ? { pi: i, text: q.text, ans: q.ans[pid] || '' } : null).filter(Boolean);
  }
  if (r.phase === 'qpVote' || r.phase === 'qpReveal') {
    const q = r.prompts[r.qi]; v.round = r.qi + 1; v.total = r.prompts.length; v.text = q.text; v.target = q.target; v.targetNick = nick(r, q.target);
    v.answers = q.ord.map(i => q.ans[q.duel[i]]); v.acted = Object.keys(q.votes);
    if (me) { v.mine = q.duel.includes(pid) ? q.ord.indexOf(q.duel.indexOf(pid)) : -1; v.canVote = !q.duel.includes(pid) && pid !== q.target; v.voted = q.votes[pid] === undefined ? null : q.ord.indexOf(q.votes[pid]); }
    if (r.phase === 'qpReveal') v.res = q.res;
  }
  if (r.phase === 'end') v.dossier = r.players.map(p => ({ nick: p.nick, items: r.entries.filter(e => e.target === p.id).map(e => ({ f: e.field, t: e.text, by: nick(r, e.author) })) }));
  return v;
}
function send(c, r) { try { c.res.write('data: ' + JSON.stringify(view(r, c.pid)) + '\n\n'); } catch (e) {} }
const bc = r => { for (const c of r.clients) send(c, r); };
function go(r, phase, secs, fn, extra = 0) {
  clearTimeout(r.t); r.adv = null; r.phase = phase; r.endsAt = secs ? Date.now() + secs * 1000 * SPEED : 0;
  r.t = secs ? setTimeout(() => { try { fn(r); } catch (e) { console.error(e); } }, secs * 1000 * SPEED + extra) : null; bc(r);
}
function adv(r, fn, ms) { if (r.adv === fn) return; r.adv = fn; clearTimeout(r.t); r.endsAt = Date.now() + ms; r.t = setTimeout(() => { try { fn(r); } catch (e) { console.error(e); } }, ms); bc(r); }
function chooseT(r, excl) {
  const c = r.players.filter(p => !excl.includes(p.id) && p.id !== r.lastT);
  const pool = c.length ? c : r.players.filter(p => !excl.includes(p.id));
  const m = Math.min(...pool.map(p => r.tc[p.id] || 0));
  const t = pick(pool.filter(p => (r.tc[p.id] || 0) === m)).id; r.tc[t] = (r.tc[t] || 0) + 1; r.lastT = t; return t;
}

// ---------- FLUSSO ----------
function startGame(r) {
  const N = r.players.length, K = Math.min(3, N - 1), ord = shuffle(r.players);
  ord.forEach((p, i) => { p.targets = Array.from({ length: K }, (_, k) => ord[(i + 1 + k) % N].id); p.drafts = {}; p.done = false; p.score = 0; });
  go(r, 'dossier', 180, endDossier, 3000);
}
function endDossier(r) {
  r.entries = [];
  for (const p of r.players) for (const t of p.targets) for (const f of FIELDS) {
    const x = norm(f, p.drafts[t + '|' + f]); if (x) r.entries.push({ id: id(), author: p.id, target: t, field: f, text: x, used: false });
  }
  r.cocoI = 0; r.cocoN = r.players.length >= 8 ? 6 : 5; r.usedT = new Set(); r.tc = {}; r.lastT = null; nextCoco(r);
}
function nextCoco(r) {
  if (r.cocoI >= r.cocoN) return startQP(r);
  r.cocoI++;
  const ti = pick([...COCO.keys()].filter(i => !r.usedT.has(i))); r.usedT.add(ti);
  const [field, txt] = COCO[ti], target = chooseT(r, []), dealt = new Set(), hands = {}; let hits = 0;
  for (const p of shuffle(r.players)) {
    const own = r.entries.filter(e => e.field === field && !e.used && e.author !== p.id && !dealt.has(e.id)), h = [];
    if (hits < 2) { const e = pick(own.filter(e => e.target === target)); if (e) { h.push(e); dealt.add(e.id); hits++; } }
    for (const e of shuffle(own.filter(e => !dealt.has(e.id))).slice(0, 3 - h.length)) { h.push(e); dealt.add(e.id); }
    const cards = h.map(e => ({ id: id(), text: e.text, eid: e.id, about: e.target, author: e.author }));
    shuffle(FILL[field]).filter(f => !cards.some(c => c.text === f)).slice(0, 5 - cards.length).forEach(f => cards.push({ id: id(), text: f, eid: null, about: null, author: null }));
    hands[p.id] = shuffle(cards);
  }
  r.cur = { text: fillName(txt, r, target), field, target, hands, plays: {}, votes: {} };
  go(r, 'cocoPick', 30, toVote);
}
function toVote(r) {
  const c = r.cur;
  for (const p of r.players) if (p.connected && !c.plays[p.id]) c.plays[p.id] = pick(c.hands[p.id]);
  c.order = shuffle(Object.entries(c.plays)).map(([pid, card]) => ({ pid, card }));
  go(r, 'cocoVote', 20, cocoReveal);
}
function cocoReveal(r) {
  const c = r.cur, tally = c.order.map(() => 0), raw = c.order.map(() => 0);
  for (const [v, i] of Object.entries(c.votes)) { tally[i] += v === c.target ? 3 : 1; raw[i]++; }
  const max = Math.max(...tally);
  c.res = c.order.map((o, i) => {
    const win = max > 0 && tally[i] === max, centro = o.card.about === c.target && tally[i] > 0;
    const pts = tally[i] * 100 + (win ? 200 : 0) + (centro ? 300 : 0); P(r, o.pid).score += pts;
    if (o.card.author && P(r, o.card.author)) P(r, o.card.author).score += 50 * raw[i];
    const e = r.entries.find(e => e.id === o.card.eid); if (e) e.used = true;
    return { text: o.card.text, by: nick(r, o.pid), about: o.card.about ? nick(r, o.card.about) : null, votes: tally[i], pts, centro, win };
  }).sort((a, b) => b.pts - a.pts);
  go(r, 'cocoReveal', 10, nextCoco);
}
function resolveQP(r, tpl, target) {
  let ok = true; const used = [];
  const s = tpl.replace(/\{(azione|frase|oggetto)@T\}/g, (m, f) => {
    const e = pick(r.entries.filter(e => e.target === target && e.field === f && !e.used && !used.includes(e)));
    if (!e) { ok = false; return ''; } used.push(e); return e.text;
  });
  if (!ok) return null; used.forEach(e => e.used = true); return fillName(s, r, target);
}
function startQP(r) {
  const N = r.players.length, n = Math.max(4, Math.min(8, N)), dc = {}, usedQ = new Set(); r.prompts = [];
  for (let k = 0; k < n; k++) {
    const duel = shuffle(r.players).sort((a, b) => (dc[a.id] || 0) - (dc[b.id] || 0)).slice(0, 2);
    duel.forEach(d => dc[d.id] = (dc[d.id] || 0) + 1);
    const target = chooseT(r, duel.map(d => d.id)); let text = null;
    for (const qi of shuffle([...QP.keys()])) { if (usedQ.has(qi)) continue; text = resolveQP(r, QP[qi], target); if (text) { usedQ.add(qi); break; } }
    r.prompts.push({ text: text || fillName('Descrivi {nome} in tre parole.', r, target), target, duel: duel.map(d => d.id), ans: {}, votes: {}, ord: shuffle([0, 1]) });
  }
  go(r, 'qpWrite', 100, showQ0);
}
const showQ0 = r => { r.qi = 0; showQ(r); };
function showQ(r) {
  if (r.qi >= r.prompts.length) return go(r, 'end', 0);
  const q = r.prompts[r.qi]; q.duel.forEach(d => { if (!q.ans[d]) q.ans[d] = '[Non ha risposto]'; });
  go(r, 'qpVote', 20, qpReveal);
}
function qpReveal(r) {
  const q = r.prompts[r.qi], w = [0, 0], raw = [0, 0];
  for (const [v, i] of Object.entries(q.votes)) { w[i] += v === q.target ? 3 : 1; raw[i]++; }
  const tot = raw[0] + raw[1];
  q.res = q.duel.map((d, i) => {
    const strac = tot >= 3 && raw[i] / tot >= 0.8, pts = w[i] * 100 + (strac ? 500 : 0); P(r, d).score += pts;
    return { text: q.ans[d], by: nick(r, d), votes: w[i], pts, strac, win: w[i] > w[1 - i] };
  });
  q.res = q.ord.map(i => q.res[i]);
  go(r, 'qpReveal', 8, x => { x.qi++; showQ(x); });
}
function check(r) {
  const act = r.players.filter(p => p.connected); if (!act.length) return;
  if (r.phase === 'dossier' && act.every(p => p.done)) adv(r, endDossier, 1000);
  if (r.phase === 'cocoPick' && act.every(p => r.cur.plays[p.id])) adv(r, toVote, 800);
  if (r.phase === 'cocoVote' && act.every(p => r.cur.votes[p.id] !== undefined)) adv(r, cocoReveal, 800);
  if (r.phase === 'qpWrite' && act.every(p => r.prompts.every(q => !q.duel.includes(p.id) || q.ans[p.id]))) adv(r, showQ0, 800);
  if (r.phase === 'qpVote') { const q = r.prompts[r.qi], el = act.filter(p => !q.duel.includes(p.id) && p.id !== q.target); if (el.every(p => q.votes[p.id] !== undefined)) adv(r, qpReveal, 800); }
}
function addPlayer(r, nk, g) {
  const p = { id: id(), nick: nk, g: g === 'f' ? 'f' : 'm', ready: false, score: 0, connected: false, drafts: {}, targets: [], done: false };
  r.players.push(p); return p;
}
function act(r, p, b) {
  const c = r.cur;
  if (b.type === 'ready' && r.phase === 'lobby') p.ready = !p.ready;
  else if (b.type === 'start' && r.phase === 'lobby') {
    const host = r.players.find(x => x.connected);
    if (host && host.id === p.id && r.players.length >= MIN && r.players.every(x => x.ready || !x.connected)) { r.players = r.players.filter(x => x.connected); startGame(r); return; }
  } else if (b.type === 'draft' && r.phase === 'dossier') {
    const [t, f] = String(b.k).split('|'); if (p.targets.includes(t) && FIELDS.includes(f)) p.drafts[t + '|' + f] = String(b.v).slice(0, 80); return;
  } else if (b.type === 'submit' && r.phase === 'dossier') p.done = true;
  else if (b.type === 'play' && r.phase === 'cocoPick' && !c.plays[p.id]) { const k = (c.hands[p.id] || []).find(k => k.id === b.cid); if (k) c.plays[p.id] = k; }
  else if (b.type === 'vote' && r.phase === 'cocoVote') { const i = +b.i; if (c.order[i] && c.order[i].pid !== p.id) c.votes[p.id] = i; }
  else if (b.type === 'answer' && r.phase === 'qpWrite') { const q = r.prompts[+b.pi], t = String(b.text || '').trim().slice(0, 80); if (q && q.duel.includes(p.id) && t) q.ans[p.id] = t; }
  else if (b.type === 'vote' && r.phase === 'qpVote') { const q = r.prompts[r.qi], i = +b.i; if (!q.duel.includes(p.id) && p.id !== q.target && (i === 0 || i === 1)) q.votes[p.id] = q.ord[i]; }
  bc(r); check(r);
}

// ---------- HTTP ----------
const FILES = { '/': 'play.html', '/tv': 'tv.html' };
const body = req => new Promise(ok => { let s = ''; req.on('data', d => { s += d; if (s.length > 1e5) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { ok({}); } }); });
const json = (res, o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET') {
    if (u.pathname === '/health') return res.end('ok');
    if (FILES[u.pathname]) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(__dirname, 'public', FILES[u.pathname]))); }
    if (u.pathname === '/events') {
      const r = rooms[u.searchParams.get('room')], pid = u.searchParams.get('pid') || null;
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      const p = r && pid ? P(r, pid) : null;
      if (!r || (pid && !p)) { res.write('event: gone\ndata: {}\n\n'); return res.end(); }
      const c = { res, pid }; r.clients.add(c); r.last = Date.now(); if (p) p.connected = true; bc(r);
      return req.on('close', () => { r.clients.delete(c); if (p && ![...r.clients].some(x => x.pid === pid)) { p.connected = false; check(r); bc(r); } });
    }
    res.writeHead(404); return res.end();
  }
  const b = await body(req);
  if (u.pathname === '/api/create') return json(res, { code: newRoom().code });
  const r = rooms[String(b.code || '').toUpperCase()]; if (!r) return json(res, { error: 'Stanza non trovata' }, 404);
  r.last = Date.now();
  if (u.pathname === '/api/join') {
    const nk = String(b.nick || '').trim().slice(0, 12);
    if (!nk) return json(res, { error: 'Scrivi un nickname' }, 400);
    if (r.phase !== 'lobby') return json(res, { error: 'La partita è già iniziata' }, 400);
    if (r.players.length >= 12) return json(res, { error: 'Stanza piena (max 12)' }, 400);
    if (r.players.some(p => p.nick.toLowerCase() === nk.toLowerCase())) return json(res, { error: 'Nickname già preso' }, 400);
    return json(res, { pid: addPlayer(r, nk, b.g).id, code: r.code });
  }
  if (u.pathname === '/api/act') { const p = P(r, b.pid); if (!p) return json(res, { error: 'Giocatore sconosciuto' }, 400); act(r, p, b); return json(res, { ok: 1 }); }
  res.writeHead(404); res.end();
});
if (require.main === module) {
  server.listen(PORT, () => console.log('Spifferata su http://localhost:' + PORT + '/tv'));
  setInterval(() => { for (const r of Object.values(rooms)) for (const c of r.clients) try { c.res.write(': ping\n\n'); } catch (e) {} }, 20000);
  setInterval(() => { for (const [k, r] of Object.entries(rooms)) if (Date.now() - r.last > 4 * 3600e3 && !r.clients.size) delete rooms[k]; }, 600000);
}
module.exports = { rooms, newRoom, addPlayer, act, view };
