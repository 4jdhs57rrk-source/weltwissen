// Kleiner Server für Freunde (4-stellige Codes, Anfragen, Rangliste) und Live-Battles. Die App selbst liegt auf GitHub Pages.
import { DurableObject } from 'cloudflare:workers';

const APP = 'https://4jdhs57rrk-source.github.io/weltwissen/', HOME = new URL(APP).origin;
const MAX_FRIENDS = 50, MAX_OPEN = 20, MAX_MSG = 6000, HOUR = 3600e3, DAY = 24 * HOUR;
const WRONG_PER_HOUR = 15, NEW_PER_DAY = 10; // gegen Durchprobieren und Massenanmeldungen
const FRESH = 45e3; // wer sich so lange nicht meldet, gilt als offline
const ASK = 5 * 60e3, COUNT = 3600, SHOW = 2800, LIMIT = { f: 12e3, c: 12e3, o: 12e3, p: 20e3, n: 20e3 }, LEN = 10;
const WIN = 20, DRAW = 5, KINDS = 'fpocn', MIN = 3; // gibt jemand auf, zählt der Sieg erst nach drei Fragen für Coins
const no = msg => { throw new Error(msg); };
const hash = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('');
const ID = /^[\w-]{1,40}$/, TOKEN = /^[a-z0-9]{32,64}$/;

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/api') return Response.redirect(APP, 302);
    const from = req.headers.get('Origin');
    if (from !== HOME && !(env.TEST_ORIGIN && from === env.TEST_ORIGIN)) return new Response('Nicht erlaubt', { status: 403 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Nur WebSocket', { status: 426 });
    return env.ARENA.get(env.ARENA.idFromName('alle')).fetch(req);
  },
};

/** Ein einziges Objekt für alle, damit beide Seiten immer denselben Stand haben. */
export class Arena extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray();
    this.sql('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, data TEXT, seen INTEGER)');
    // aus Sicht von a: 'sent' angefragt, 'ok' befreundet, 'no' abgelehnt (das erfährt a nicht)
    this.sql('CREATE TABLE IF NOT EXISTS links (a TEXT, b TEXT, state TEXT, PRIMARY KEY (a, b))');
    this.sql('CREATE TABLE IF NOT EXISTS duels (a TEXT, b TEXT, w INTEGER, PRIMARY KEY (a, b))'); // Siege von a gegen b
    this.sql('CREATE TABLE IF NOT EXISTS prizes (id TEXT, user TEXT, n INTEGER, PRIMARY KEY (id, user))'); // bis die App sie bestätigt
    this.sql('CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, data TEXT)');
    this.tries = new Map(); this.timers = new Map(); this.games = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    for (const r of this.sql('SELECT data FROM games')) { const g = JSON.parse(r.data); this.games.set(g.id, g); this.arm(g); }
  }

  /** zählt Ereignisse je Schlüssel in einem Zeitfenster, nur im Arbeitsspeicher */
  over(key, max, span, add = true) {
    const t = Date.now(), L = (this.tries.get(key) || []).filter(x => t - x < span);
    if (L.length >= max) return true;
    if (add) { L.push(t); if (this.tries.size > 5000) this.tries.clear(); this.tries.set(key, L); }
    return false;
  }

  // ---- Verbindungen ----
  async fetch(req) {
    const ip = req.headers.get('CF-Connecting-IP') || '', now = Date.now();
    if (this.over('netz ' + ip, 400, HOUR)) return new Response('Zu oft', { status: 429 });
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a?.id && now - (a?.t || 0) > 20e3) this.close(ws); }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); server.serializeAttachment({ t: now, ip });
    return new Response(null, { status: 101, webSocket: client });
  }
  close(ws, why = 1000) { ws.serializeAttachment(null); try { ws.close(why); } catch { /* schon zu */ } }
  say(ws, m) { try { ws.send(JSON.stringify(m)); } catch { /* Verbindung weg */ } }
  /** alle, die gerade erreichbar sind: Kennung -> Verbindungen */
  here() {
    const M = new Map(), now = Date.now();
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (!a?.id) continue;
      const t = Math.max(a.t, +(this.ctx.getWebSocketAutoResponseTimestamp(ws) || 0)); if (now - t < FRESH) M.set(a.id, [...(M.get(a.id) || []), ws]); }
    return M;
  }
  to(id, m, H = this.here()) { for (const ws of H.get(id) || []) this.say(ws, m); }
  pals(me) { return this.sql("SELECT b FROM links WHERE a = ? AND state = 'ok'", me).map(l => l.b); }
  user(id) { return this.sql('SELECT code, name FROM users WHERE id = ?', id)[0]; }
  tell(ids) { const H = this.here(); for (const id of new Set(ids)) if (H.has(id)) this.to(id, this.state(id, H), H); }

  async webSocketMessage(ws, text) {
    let m = null; try { if (typeof text === 'string' && text.length <= MAX_MSG) m = JSON.parse(text); } catch { /* unten */ }
    const a = ws.deserializeAttachment(); if (!m || typeof m !== 'object' || !a) return this.close(ws);
    try {
      if (!a.id) return await this.hello(ws, a, m);
      if (this.over('takt ' + a.id, 60, 10e3)) return;
      ws.serializeAttachment({ ...a, t: Date.now() });
      if (!this.user(a.id)) return this.say(ws, { t: 'gone' });
      this.act(a.id, m, ws);
    } catch (e) { this.say(ws, { t: 'err', op: String(m.op).slice(0, 12), text: e.message }); }
  }
  webSocketClose(ws) { const a = ws.deserializeAttachment(); this.close(ws); if (a?.id) this.tell(this.pals(a.id)); }
  webSocketError(ws) { this.webSocketClose(ws); }

  async hello(ws, a, m) {
    if (typeof m.token !== 'string' || !TOKEN.test(m.token)) return this.close(ws, 4001);
    const id = await hash(m.token); // gespeichert wird nur der Fingerabdruck
    if (!this.user(id)) { if (m.op !== 'join') return this.say(ws, { t: 'gone' }); this.join(id, this.name(m.name), a.ip); }
    ws.serializeAttachment({ id, t: Date.now() });
    this.sql('UPDATE users SET seen = ? WHERE id = ?', Date.now(), id);
    if (m.data) this.data(id, m.data);
    this.tell([id, ...this.pals(id)]);
    for (const p of this.sql('SELECT id, n FROM prizes WHERE user = ?', id)) this.say(ws, { t: 'prize', id: p.id, n: p.n });
    for (const g of this.games.values()) { // laufendes Battle oder offene Einladung wieder aufnehmen
      const k = g.who.indexOf(id); if (k < 0) continue;
      if (g.phase === 'ask') { if (k === 0 && g.yes) this.begin(g); else if (k === 1 && !g.yes) this.say(ws, this.invite(g)); else this.say(ws, this.wait(g, k)); }
      else { this.say(ws, this.intro(g, k)); if (g.phase === 'q' && !g.ans[k]) this.say(ws, this.quest(g)); }
    }
  }
  name(s) { const n = String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 16); return n || no('Gib zuerst deinen Namen ein.'); }
  data(id, d) { this.sql('UPDATE users SET data = ? WHERE id = ?', JSON.stringify(Object.fromEntries([...KINDS].map(k => [k, Math.max(0, Math.min(999, Math.floor(+d?.[k]) || 0))]))), id); }

  join(id, name, ip) {
    if (this.over('neu ' + ip, NEW_PER_DAY, DAY)) no('Heute wurden hier schon zu viele Codes geholt. Versuch es morgen wieder.');
    const free = () => { const used = new Set(this.sql('SELECT code FROM users').map(u => u.code)), L = []; for (let i = 1000; i < 10000; i++) if (!used.has('' + i)) L.push('' + i); return L; };
    let L = free();
    if (L.length < 1000) { // lange nicht genutzte Codes ohne Freunde wieder freigeben
      this.sql("DELETE FROM users WHERE seen < ? AND id NOT IN (SELECT a FROM links WHERE state = 'ok')", Date.now() - 90 * DAY);
      this.sql('DELETE FROM links WHERE a NOT IN (SELECT id FROM users) OR b NOT IN (SELECT id FROM users)'); L = free();
    }
    if (!L.length) no('Gerade sind alle Codes vergeben.');
    this.sql("INSERT INTO users (id, code, name, data, seen) VALUES (?, ?, ?, '{}', ?)", id, L[crypto.getRandomValues(new Uint32Array(1))[0] % L.length], name, Date.now());
  }

  state(me, H = this.here()) {
    const u = this.user(me), wins = (a, b) => this.sql('SELECT w FROM duels WHERE a = ? AND b = ?', a, b)[0]?.w || 0, all = id => this.sql('SELECT SUM(w) s FROM duels WHERE a = ?', id)[0].s || 0;
    return { t: 'state', code: u.code, name: u.name, wins: all(me),
      friends: this.sql("SELECT u.id, u.code, u.name, u.data FROM links l JOIN users u ON u.id = l.b WHERE l.a = ? AND l.state = 'ok'", me).map(f => ({ code: f.code, name: f.name, data: JSON.parse(f.data), live: H.has(f.id), wins: all(f.id), me: wins(me, f.id), foe: wins(f.id, me) })),
      asks: this.sql("SELECT u.code, u.name FROM links l JOIN users u ON u.id = l.a WHERE l.b = ? AND l.state = 'sent'", me),
      sent: this.sql("SELECT u.code FROM links l JOIN users u ON u.id = l.b WHERE l.a = ? AND l.state <> 'ok'", me).map(f => f.code) }; // ohne Namen, solange nicht angenommen
  }

  act(me, m, ws) {
    const find = c => typeof c === 'string' && /^\d{4}$/.test(c) ? this.sql('SELECT id, name FROM users WHERE code = ?', c)[0] : null;
    const link = (a, b) => this.sql('SELECT state FROM links WHERE a = ? AND b = ?', a, b)[0]?.state;
    const set = (a, b, s) => this.sql('INSERT INTO links (a, b, state) VALUES (?, ?, ?) ON CONFLICT (a, b) DO UPDATE SET state = excluded.state', a, b, s);
    const g = this.games.get(m.id), k = g ? g.who.indexOf(me) : -1, f = find(m.code);
    switch (m.op) {
      case 'me': { if ('name' in m) this.sql('UPDATE users SET name = ? WHERE id = ?', this.name(m.name), me); if (m.data) this.data(me, m.data); return this.tell([me, ...this.pals(me)]); }
      case 'got': return void this.sql('DELETE FROM prizes WHERE id = ? AND user = ?', String(m.id), me);
      case 'ask': {
        if (this.over('falsch ' + me, WRONG_PER_HOUR, HOUR, false)) no('Zu viele falsche Codes. Versuch es in einer Stunde wieder.');
        if (!f) { this.over('falsch ' + me, WRONG_PER_HOUR, HOUR); no('Diesen Code gibt es nicht.'); }
        if (f.id === me) no('Das ist dein eigener Code.');
        if (link(me, f.id) === 'ok') no(`${f.name} ist schon dein Freund.`);
        if (this.pals(me).length >= MAX_FRIENDS) no('Deine Freundesliste ist voll.');
        if (link(f.id, me) === 'sent') { set(me, f.id, 'ok'); set(f.id, me, 'ok'); }
        else { if (!link(me, f.id)) { if (this.sql("SELECT COUNT(*) n FROM links WHERE a = ? AND state <> 'ok'", me)[0].n >= MAX_OPEN) no('Du hast schon viele offene Anfragen.'); set(me, f.id, 'sent'); } }
        this.say(ws, { t: 'asked', ok: link(me, f.id) === 'ok' }); return this.tell([me, f.id]);
      }
      case 'yes': if (f && link(f.id, me) === 'sent') { if (this.pals(me).length >= MAX_FRIENDS || this.pals(f.id).length >= MAX_FRIENDS) no('Die Freundesliste ist voll.'); set(me, f.id, 'ok'); set(f.id, me, 'ok'); this.tell([me, f.id]); } return;
      case 'no': if (f && link(f.id, me) === 'sent') { set(f.id, me, 'no'); this.tell([me]); } return;
      case 'drop': if (f && link(me, f.id) === 'ok') { this.sql('DELETE FROM links WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', me, f.id, f.id, me); this.sql('DELETE FROM duels WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', me, f.id, f.id, me);
        for (const x of [...this.games.values()]) if (x.who.includes(me) && x.who.includes(f.id)) this.off(x, 'no'); this.tell([me, f.id]); } return;
      case 'delete': {
        const L = [...this.pals(me), ...this.sql('SELECT b FROM links WHERE a = ?', me).map(x => x.b)];
        for (const x of [...this.games.values()]) if (x.who.includes(me)) this.off(x, 'no');
        this.sql('DELETE FROM links WHERE a = ? OR b = ?', me, me); this.sql('DELETE FROM duels WHERE a = ? OR b = ?', me, me); this.sql('DELETE FROM prizes WHERE user = ?', me); this.sql('DELETE FROM users WHERE id = ?', me);
        this.to(me, { t: 'bye' }); return this.tell(L);
      }
      case 'invite': return this.challenge(me, f, m, link);
      case 'accept': if (g && k === 1 && g.phase === 'ask') { g.yes = true; if (this.here().has(g.who[0])) this.begin(g); else { this.keep(g); this.to(me, this.wait(g, 1)); } } else if (!g) this.say(ws, { t: 'off', id: m.id, why: 'late' }); return;
      case 'leave': if (g && k >= 0) { if (g.phase === 'ask') this.off(g, 'no', k); else this.finish(g, k); } return;
      case 'ans': if (g && k >= 0) this.answer(g, k, m); return;
    }
  }

  // ---- Battles: Der Server stellt die Fragen und zählt, die Apps zeigen nur an ----
  keep(g) { this.games.set(g.id, g); this.sql('INSERT INTO games (id, data) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', g.id, JSON.stringify(g)); }
  drop(g) { clearTimeout(this.timers.get(g.id)); this.timers.delete(g.id); this.games.delete(g.id); this.sql('DELETE FROM games WHERE id = ?', g.id); }
  arm(g) { clearTimeout(this.timers.get(g.id)); this.timers.set(g.id, setTimeout(() => this.tick(g.id), Math.max(0, g.t - Date.now()))); }
  go(g, phase, ms) { g.phase = phase; g.t = Date.now() + ms; this.keep(g); this.arm(g); }
  both(g, f) { const H = this.here(); g.who.forEach((id, k) => this.to(id, f(k), H)); }
  invite(g) { const u = this.user(g.who[0]); return { t: 'invite', id: g.id, from: u, rule: g.rule, m: g.m }; }
  wait(g, k) { const u = this.user(g.who[1 - k]); return { t: 'wait', id: g.id, foe: u, live: this.here().has(g.who[1 - k]), back: k === 1 }; }
  intro(g, k) { return { t: 'start', id: g.id, foe: this.user(g.who[1 - k]), rule: g.rule, m: g.m, n: g.qs.length, sc: [g.sc[k], g.sc[1 - k]], log: g.log.map((l, i) => [g.qs[i][0], g.qs[i][1], l[k], l[1 - k]]), in: g.phase === 'count' ? g.t - Date.now() : 0 }; }
  quest(g) { const [m, p, o] = g.qs[g.i]; return { t: 'q', id: g.id, i: g.i, m, p, o, ms: Math.max(0, LIMIT[m] - (Date.now() - g.at)), full: LIMIT[m] }; }
  off(g, why, by) { this.drop(g); this.both(g, k => ({ t: 'off', id: g.id, why: k === by ? 'self' : why, foe: this.user(g.who[1 - k])?.name })); }

  challenge(me, f, m, link) {
    if (!f || link(me, f.id) !== 'ok') no('Ihr seid nicht befreundet.');
    const mine = [...this.games.values()].filter(g => g.who.includes(me)), theirs = [...this.games.values()].filter(g => g.who.includes(f.id));
    const cross = mine.find(g => g.phase === 'ask' && g.who[0] === f.id); if (cross) return this.act(me, { op: 'accept', id: cross.id }); // beide laden sich gleichzeitig ein
    if (mine.some(g => g.phase !== 'ask')) no('Du bist schon in einem Battle.');
    if (theirs.some(g => g.phase !== 'ask')) no(`${f.name} spielt gerade.`);
    for (const g of mine) if (g.who[0] === me) this.off(g, 'no', 0);
    if (this.over('battle ' + me, 30, 10 * 60e3)) no('Das waren viele Einladungen. Warte kurz.');
    const good = Array.isArray(m.qs) && m.qs.length === LEN && m.qs.every(q => Array.isArray(q) && q[0]?.length === 1 && KINDS.includes(q[0]) && ID.test(q[1]) && (q[0] === 'p' || q[0] === 'n' ? !q[2] : Array.isArray(q[2]) && q[2].length === 4 && new Set(q[2]).size === 4 && q[2].every(x => typeof x === 'string' && ID.test(x)) && q[2].includes(q[1])));
    if (!good || !['t', 'w'].includes(m.rule)) no('Das Battle konnte nicht erstellt werden.');
    const g = { id: crypto.randomUUID(), who: [me, f.id], rule: m.rule, m: KINDS.includes(m.m) && m.m?.length === 1 ? m.m : 'x', qs: m.qs.map(q => [q[0], q[1], q[2] || null]), i: -1, sc: [0, 0], ms: [0, 0], miss: [0, 0], log: [], ans: [null, null] };
    this.go(g, 'ask', ASK); this.to(me, this.wait(g, 0)); this.to(f.id, this.invite(g));
  }
  begin(g) {
    for (const x of [...this.games.values()]) if (x !== g && x.phase === 'ask' && g.who.some(id => x.who.includes(id))) this.off(x, 'busy');
    if ([...this.games.values()].some(x => x !== g && g.who.some(id => x.who.includes(id)))) return this.off(g, 'busy');
    this.go(g, 'count', COUNT); this.both(g, k => this.intro(g, k));
  }
  tick(id) {
    const g = this.games.get(id); if (!g) return;
    if (g.phase === 'ask') this.off(g, 'late');
    else if (g.phase === 'q') this.reveal(g);
    else if (g.i + 1 < g.qs.length) { g.i++; g.ans = [null, null]; g.at = Date.now(); this.go(g, 'q', LIMIT[g.qs[g.i][0]] + 500); this.both(g, () => this.quest(g)); }
    else this.finish(g);
  }
  answer(g, k, m) {
    if (g.phase !== 'q' || m.i !== g.i || g.ans[k]) return;
    const ok = m.a === g.qs[g.i][1]; g.ans[k] = { ok, ms: Math.min(Date.now() - g.at, LIMIT[g.qs[g.i][0]]) };
    if (g.ans[1 - k] || g.rule === 't' && ok) return this.reveal(g);
    this.keep(g); this.to(g.who[1 - k], { t: 'pick', id: g.id, i: g.i, ok: g.rule === 't' ? false : undefined });
  }
  reveal(g) {
    const H = this.here(), got = [0, 1].map(k => !!g.ans[k]?.ok);
    for (const k of [0, 1]) { if (got[k]) g.sc[k]++; g.ms[k] += g.ans[k]?.ms ?? LIMIT[g.qs[g.i][0]]; g.miss[k] = H.has(g.who[k]) ? 0 : g.miss[k] + 1; }
    g.log.push(got); this.both(g, k => ({ t: 'open', id: g.id, i: g.i, me: got[k], foe: got[1 - k], sc: [g.sc[k], g.sc[1 - k]] }));
    const gone = g.miss.map(n => n >= 2); if (gone[0] && gone[1]) return this.drop(g); if (gone[0] || gone[1]) return this.finish(g, gone[0] ? 0 : 1);
    this.go(g, 'open', SHOW);
  }
  finish(g, left = -1) {
    this.drop(g); const d = g.sc[0] - g.sc[1] || (g.rule === 'w' && g.sc[0] ? g.ms[1] - g.ms[0] : 0), win = left >= 0 ? 1 - left : d > 0 ? 0 : d < 0 ? 1 : -1;
    const pay = k => left >= 0 ? (k === win && g.log.length >= MIN ? WIN : 0) : win === k ? WIN : win < 0 && g.sc[k] ? DRAW : 0;
    if (win >= 0 && (left < 0 || g.log.length >= MIN)) this.sql('INSERT INTO duels (a, b, w) VALUES (?, ?, 1) ON CONFLICT (a, b) DO UPDATE SET w = w + 1', g.who[win], g.who[1 - win]);
    const H = this.here();
    g.who.forEach((id, k) => { const n = pay(k); if (n) { this.sql('INSERT OR IGNORE INTO prizes (id, user, n) VALUES (?, ?, ?)', g.id, id, n); this.to(id, { t: 'prize', id: g.id, n }, H); }
      this.to(id, { t: 'done', id: g.id, win: win < 0 ? 0 : win === k ? 1 : -1, sc: [g.sc[k], g.sc[1 - k]], s: [g.ms[k], g.ms[1 - k]].map(x => Math.round(x / 100) / 10), left: left >= 0, tie: left < 0 && win >= 0 && g.sc[0] === g.sc[1], n }, H); });
    this.tell([...g.who, ...this.pals(g.who[0]), ...this.pals(g.who[1])]);
  }
}
