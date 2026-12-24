{
const $ = id => document.getElementById(id);
const REG = [['w', 'Welt', 12, 24, 1], ['eu', 'Europa', 14, 53, 2.7], ['as', 'Asien', 85, 30, 1.35], ['af', 'Afrika', 18, 2, 1.65], ['na', 'Nordamerika', -90, 34, 1.4], ['sa', 'Südamerika', -60, -21, 1.6], ['oc', 'Ozeanien', 162, -14, 1.4], ['de', 'Deutschland', 10.4, 51.2, 12.5]];
const SCALE = { w: 12000, eu: 3500, as: 8000, af: 7000, na: 6000, sa: 5000, oc: 8000, de: 650 };
const ICON = {
  f: '<path d="M5 21V4M5 4c5-3 8 3 14 0v10c-6 3-9-3-14 0"/>', p: '<path d="M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  o: '<path d="M7 4l5 1 4-2 3 5-1 5 2 4-6 4-4-2-5 1-1-6 2-4z"/>', c: '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>' };
const MODE = [
  ['f', 'Flaggen', 'Flaggen', ['Bekannte Flaggen, vier Antworten', 'Alle Flaggen, ähnliche Antworten', 'Alle Flaggen, Namen selbst eintippen'], ['Vier Antworten', 'Vier ähnliche Antworten', 'Namen selbst eintippen']],
  ['p', 'Länder finden', 'Länder finden', ['Bekannte Länder, drei Versuche', 'Ohne Zwergstaaten, zwei Versuche', 'Alle Länder, ein Versuch'], ['Drei Versuche', 'Zwei Versuche', 'Ein Versuch']],
  ['o', 'Umriss', 'Umriss', ['Bekannte Länder, mit Entfernung und Richtung', 'Ohne Zwergstaaten, mit Entfernung', 'Alle Länder, nur die Farbe hilft'], ['Mit Entfernung und Richtung', 'Mit Entfernung', 'Nur die Farbe hilft']],
  ['c', 'Hauptstädte', 'Hauptstädte', ['Bekannte Länder, vier Antworten', 'Alle Länder, vier Antworten aus der Region', 'Alle Länder, Hauptstadt selbst eintippen'], ['Vier Antworten', 'Vier Antworten', 'Hauptstadt selbst eintippen']]];
MODE.push(['n', 'Natur', 'Natur', ['Bekannte Namen, drei Versuche', 'Alle Namen, zwei Versuche', 'Alle Namen, ein Versuch, ohne Meeresgrenzen'], ['Bekannte Namen, drei Versuche', 'Alle Namen, zwei Versuche', 'Alle Namen, ein Versuch']]);
ICON.n = '<path d="M2 15l5-8 4 6 3-4 5 6"/><path d="M3 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>'; ICON.d = '<path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4"/>';
const KIND = { r: ['Flüsse', 'Fluss', 'den Fluss'], b: ['Gebirge', 'Gebirge', 'das Gebirge'], s: ['Meere', 'Meer', 'das Meer'] };
const TIP = 10;
const TWIN = { ro: 'td', td: 'ro', id: 'mc', mc: 'id' }, CLOSE = { nl: 'lu', lu: 'nl' };
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

// ---- Speicher: sofort lokal, zusätzlich im Konto, wenn verfügbar ----
const KEY = 'weltwissen1';
// box = Lernstufe je Frage, coins: e verdient / s ausgegeben, day = Tagesrätsel und Serie
// shop = Gekauftes (own), Ausgewähltes (use) und Serien-Schutz (b gekauft / u verbraucht)
let save = { cfg: { r: 'w', m: 'f', d: 0, n: 10, k: 'a', th: 'auto', snd: 1, tab: 's', vr: 't', vm: 'x', vd: 0 }, know: {}, box: {}, coins: { e: 0, s: 0 }, day: { id: 0, res: [], last: 0, streak: 0 }, shop: { own: [], use: { s: 'klassisch', g: 'klassisch', k: 'punkte', t: 0 }, b: 0, u: 0 }, pal: null };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.know) save = { cfg: { ...save.cfg, ...s.cfg }, know: s.know, box: s.box || {}, coins: { ...save.coins, ...s.coins }, day: { ...save.day, ...s.day }, shop: { ...save.shop, ...s.shop }, pal: s.pal?.token ? { got: [], ...s.pal } : null }; } catch {}
let fresh = true; try { fresh = !localStorage.getItem(KEY); } catch {}
let cloud = null, timer = 0, busy = false, dirty = false, where = 'local', stale = false; // where: local, wait, cloud, fail
const pack = () => JSON.parse(JSON.stringify({ know: save.know, box: save.box, coins: save.coins, day: save.day, shop: save.shop, cfg: save.cfg, ...(save.pal ? { pal: save.pal } : {}) }));
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
  share(); dirty = true; if (cloud && !timer) timer = setTimeout(push, 500);
}
// Immer nur ein Schreibvorgang; schlägt er fehl, wird er wiederholt
async function push() {
  clearTimeout(timer); timer = 0; if (!cloud || busy || !dirty) return;
  busy = true; dirty = false;
  try { await cloud.set(pack()); where = 'cloud'; } catch (e) { console.warn('Speichern im Konto fehlgeschlagen', e?.code); dirty = true; where = 'fail'; }
  busy = false; status(); if (dirty && !timer) timer = setTimeout(push, where === 'fail' ? 5000 : 500);
}
for (const [t, n] of [[document, 'visibilitychange'], [window, 'pagehide']]) t.addEventListener(n, () => { if (n === 'pagehide' || document.hidden) push(); });
// Fremde Daten (Konto oder Datei) erst prüfen, dann den besseren Stand übernehmen
function merge(o) {
  if (!o || typeof o !== 'object' || !o.know || typeof o.know !== 'object') return false;
  const num = v => Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  for (const k in o.know) if (/^[a-z]:[\w-]+$/.test(k) && Number.isFinite(o.know[k]) && Math.abs(o.know[k]) > Math.abs(save.know[k] || 0)) { save.know[k] = o.know[k]; if (o.box?.[k] !== undefined) save.box[k] = Math.min(6, num(o.box[k])); else delete save.box[k]; }
  if (o.coins) save.coins = { e: Math.max(save.coins.e, num(o.coins.e)), s: Math.max(save.coins.s, num(o.coins.s)) };
  const a = o.day, b = save.day;
  if (a && Array.isArray(a.res) && (num(a.last) > b.last || num(a.last) === b.last && (num(a.id) > b.id || num(a.id) === b.id && a.res.length > b.res.length))) save.day = { id: num(a.id), last: num(a.last), streak: num(a.streak), won: num(a.won), res: a.res.slice(0, 5).map(r => [!!r?.[0], num(r?.[1])]) };
  const z = o.shop, m = save.shop;
  if (z && Array.isArray(z.own)) {
    const real = (t, id) => SHOP[t].some(x => x[0] === id), own = [...new Set([...m.own, ...z.own.filter(k => typeof k === 'string' && SHOP[k[0]] && k[1] === ':' && real(k[0], k.slice(2)))])], u = z.use;
    save.shop = { own, use: u && num(u.t) > m.use.t && ['s', 'g', 'k'].every(t => real(t, u[t])) ? { s: u.s, g: u.g, k: u.k, t: num(u.t) } : m.use, b: Math.max(m.b, num(z.b)), u: Math.max(m.u, num(z.u)) };
  }
  if (fresh && o.cfg) { const c = o.cfg; if (/^(auto|light|dark)$/.test(c.th)) save.cfg.th = c.th; if (c.snd === 0) save.cfg.snd = 0; fresh = false; }
  const f = o.pal; if (!save.pal && f && /^[a-z0-9]{32,64}$/.test(f.token) && typeof f.name === 'string') { save.pal = { token: f.token, name: f.name.slice(0, 16), got: Array.isArray(f.got) ? f.got.filter(x => typeof x === 'string').slice(-30) : [], on: 1 }; setTimeout(connect); }
  if (shown !== 'shop') dress();
  if (shown === 'home' && G) { if ($('load').hidden) home(); else stale = true; } // während der Startanimation erst danach auffrischen
  return true;
}
async function link(tries = 0) {
  if (!window.claude?.use) { if (top === self) navigator.storage?.persist?.().catch(() => {}); return; }
  const again = () => { cloud = null; where = 'fail'; status(); setTimeout(() => link(tries + 1).catch(again), Math.min(60000, 3000 * (tries + 1))); };
  where = 'wait'; status();
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id(); if (!id) return again();
    const doc = db.doc(`data/users/${id}/progress`);
    // Bleibt angemeldet: Ein vorläufiger Stand wird nur gelesen, geschrieben wird erst nach der Bestätigung
    doc.onSnapshot(snap => {
      const m = snap.metadata || {}; if (m.hasPendingWrites) return;
      if (snap.exists) merge(JSON.parse(JSON.stringify(snap.data())));
      if (m.fromCache || cloud) return;
      cloud = doc; tries = 0; where = 'cloud'; status(); store();
    }, again);
  } catch { again(); }
}
function status() {
  const text = { local: 'Dein Spielstand wird automatisch auf diesem Gerät gespeichert. Löschst du die App oder die Browserdaten, ist er weg. Sichere ihn deshalb ab und zu als Datei.', wait: 'Verbindung zu deinem Claude-Konto wird aufgebaut …', cloud: 'Dein Spielstand wird automatisch in deinem Claude-Konto gespeichert.', fail: 'Das Speichern im Claude-Konto klappt gerade nicht. Es wird weiter versucht.' }[where];
  $('saveText').textContent = text; $('backup').hidden = top !== self;
}
$('backup').onclick = async () => {
  const name = `globle-spielstand-${new Date().toISOString().slice(0, 10)}.json`, file = new File([JSON.stringify(pack())], name, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); $('saveText').textContent = 'Spielstand gesichert.'; return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); $('saveText').textContent = 'Spielstand als Datei gesichert.';
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return; let ok = false;
  try { ok = f.size < 1e6 && merge(JSON.parse(await f.text())); } catch {}
  if (ok) { store(); SND.buy(); } else shake($('restore')); $('saveText').textContent = ok ? `Spielstand geladen, du hast jetzt ${word(coins())}.` : 'Das ist keine gültige Spielstand-Datei.';
};
// know["f:de"] = Zeitstempel der letzten Antwort, negativ wenn falsch
// Lernstufen: richtig zum fälligen Zeitpunkt = eine Stufe höher, falsch = zurück auf null
const WAIT = [0, 1, 3, 7, 16, 35, 80], NOW = () => Math.round(Date.now() / 1000);
const level = k => save.box[k] ?? (save.know[k] > 0 ? 1 : 0);
const due = k => save.know[k] !== undefined && (save.know[k] < 0 || NOW() - save.know[k] >= WAIT[level(k)] * 86400 - 14400);
function learn(p, ok) {
  const k = run.c.m + ':' + p.id, up = save.know[k] === undefined || due(k);
  save.box[k] = ok ? Math.min(6, level(k) + (up ? 1 : 0)) : 0; save.know[k] = (ok ? 1 : -1) * NOW(); store();
}
// Zieht n Fragen: Fehler zuerst, dann Fälliges und Neues, sicher Gekonntes nur selten
function draw(list, m, n) {
  const w = p => { const k = m + ':' + p.id; return save.know[k] === undefined ? 2 : save.know[k] < 0 ? 8 : due(k) ? 4 : .25 / level(k); };
  return shuffle(list.map(p => [Math.random() ** (1 / w(p)), p]).sort((a, b) => b[0] - a[0]).slice(0, n || 999).map(x => x[1]));
}
const coins = () => save.coins.e - save.coins.s;
// ---- Was eine richtige Antwort wert ist: je Spielart leicht, mittel, schwer ----
const WORTH = { f: [1, 2, 4], p: [1, 2, 3], c: [1, 2, 5], n: [1, 3, 4], o: [2, 3, 5] };
const clean = n => n > 20 ? 25 : n === 20 ? 12 : n >= 10 ? 5 : 0; // Bonus für eine Runde ohne Fehler
const word = n => `${n.toLocaleString('de')} ${n === 1 ? 'Coin' : 'Coins'}`;
function worth(p) { // vor learn() aufrufen, denn das überschreibt den letzten Stand
  const { c, tips, tries, day } = run, k = c.m + ':' + p.id, t = save.know[k];
  const slow = tips || (c.m === 'o' ? tries.length > 4 : c.m === 'p' || c.m === 'n' ? tries.length > 1 : false);
  if (day) return slow ? 1 : 2;
  if (t !== undefined && new Date(Math.abs(t) * 1000).toDateString() === new Date().toDateString()) return 1; // heute schon dran gewesen
  return (slow ? 1 : WORTH[c.m][c.d]) + (due(k) ? 1 : 0);
}
const cfg = () => save.cfg;
const guards = () => save.shop.b - save.shop.u;

// ---- Aussehen: Hell/Dunkel, Stil und Globus hängen als Attribute an der Seite ----
function dress(use = save.shop.use) {
  const d = document.documentElement.dataset; d.mode = cfg().th; d.style = use.s; d.globe = use.g;
  const bg = getComputedStyle(document.body).backgroundColor; for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = bg;
  if (G) { G.colors(); G.size(); }
}
// Weich überblenden, wo der Browser es kann
const fade = f => { if (CALM || !document.startViewTransition) return f(); const v = document.startViewTransition(f); v.ready.catch(() => {}); v.finished.catch(() => {}); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => dress(shown === 'shop' ? look2() : undefined));

// ---- Töne: direkt im Browser erzeugt, keine Dateien ----
let AC = null;
function wake() {
  if (!cfg().snd) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} // Musik im Hintergrund läuft weiter
  AC ??= new A(); if (AC.state !== 'running') AC.resume().catch(() => {});
}
for (const t of ['pointerup', 'keydown']) addEventListener(t, wake, true);
// Töne als [Frequenz, Start in s, Länge in s]
function sound(list, type = 'sine', vol = .16) {
  if (!cfg().snd || AC?.state !== 'running') return;
  for (const [f, at, len] of list) {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at + .01; o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + len);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + len + .02);
  }
}
const SND = {
  ok: () => sound([[659, 0, .16], [988, .1, .32]]), no: () => sound([[262, 0, .2], [208, .13, .34]], 'triangle'),
  coin: () => sound([[1319, 0, .08], [1760, .06, .28]], 'sine', .07), tip: () => sound([[784, 0, .14], [1047, .08, .22]], 'sine', .1),
  near: t => sound([[220 + 440 * t, 0, .24]], 'triangle'), buy: () => sound([523, 659, 784, 1047].map((f, i) => [f, i * .08, .35])),
  end: q => sound((q >= .7 ? [523, 659, 784, 1047, 1319] : q >= .4 ? [523, 659, 784] : [523, 587]).map((f, i, a) => [f, i * .13, i === a.length - 1 ? .8 : .3])) };

let P, N, BY, FLAG, G, run = null;
const urls = {};
const flagUrl = id => urls[id] ??= URL.createObjectURL(FLAG[id].startsWith('w:')
  ? new Blob([Uint8Array.from(atob(FLAG[id].slice(2)), c => c.charCodeAt())], { type: 'image/webp' }) : new Blob([FLAG[id]], { type: 'image/svg+xml' }));
const inReg = r => P.filter(p => r === 'w' ? p.r !== 'de' : p.r === r);
const listOf = (r, m, k = 'a') => m === 'n' ? N.filter(x => (r === 'w' ? x.r.join() !== 'de' : x.r.includes(r)) && (k === 'a' || x.k === k)) : inReg(r);
function pool({ r, m, d, k }) {
  if (m === 'n') { const all = listOf(r, m, k), easy = all.filter(x => x.e); return d || easy.length < 2 ? all : easy; }
  const all = inReg(r); if (r === 'de' || d === 2) return all;
  if (d === 0) return all.filter(p => p.e);
  return m === 'f' || m === 'c' ? all : all.filter(p => p.km >= 1000);
}

// ---- Eingaben vergleichen ----
const norm = (s, long) => { s = s.toLowerCase().replace(/ß/g, 'ss'); if (long) s = s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' und ').replace(/^(saint|sankt)\b/, 'st').replace(/[^a-z0-9]/g, ''); };
const keys = list => [...new Set(list.flatMap(s => [norm(s), norm(s, true)]))];
const names = p => p.kn ??= keys([p.n, ...(p.a || [])]), caps = p => p.kc ??= keys([p.c, ...(p.ca || [])]);
function lev(a, b) { let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let w = [i]; for (let j = 1; j <= b.length; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); v = w; } return v[b.length]; }
// Findet das gemeinte Land; kleine Tippfehler sind erlaubt, solange nichts anderes exakt passt
function read(text, list, get) {
  const q = keys([text]); if (!q[0]) return null;
  const exact = list.filter(p => get(p).some(k => q.includes(k))); if (exact.length) return exact;
  let best = 9, hit = [];
  for (const p of list) for (const k of get(p)) for (const u of q) { const max = k.length > 8 ? 2 : k.length > 4 ? 1 : 0, d = lev(u, k); if (d <= max && d < best) { best = d; hit = [p]; } }
  return hit.length ? hit : null;
}

// ---- Bewegung ----
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, SPRING = 'cubic-bezier(.3,1.45,.45,1)', GLIDE = 'cubic-bezier(.22,.9,.3,1)';
const move = (el, frames, ms, o = {}) => { const a = el.animate(frames, { duration: CALM ? 1 : ms, easing: GLIDE, fill: 'backwards', ...o, delay: CALM ? 0 : o.delay || 0 }); a.done = a.finished.catch(() => {}); return a; };
const rise = (els, gap = 45, from = 22, first = 0) => [...els].filter(e => e && !e.hidden).forEach((e, i) => move(e, [{ opacity: 0, transform: `translateY(${from}px) scale(.97)` }, { opacity: 1, transform: 'none' }], 520, { delay: first + i * gap }));
const pop = (el, o) => move(el, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 480, { easing: SPRING, ...o });
const shake = el => move(el, [0, -9, 8, -6, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), 420, { easing: 'ease-out' });
const pulse = el => move(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 460, { easing: 'ease-out' });
function pill(box) { const on = box.querySelector('[aria-pressed=true]'), p = box.querySelector('.pill'); if (on && p) { p.style.width = on.offsetWidth + 'px'; p.style.transform = `translate(${on.offsetLeft}px,${box.id === 'regions' ? on.offsetTop : 0}px)`; } }
const SHAPE = {
  punkte: '<circle cx="7" cy="8" r="3.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="15" cy="16" r="4"/><circle cx="6" cy="18" r="2"/>',
  sterne: '<path d="M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.600-5.900-3.200-5.900 3.200 1.200-6.600L2.500 9.400l6.600-.9z"/>', herzen: '<path d="M12 21C5 16 2.500 12.500 2.500 8.500a5 5 0 0 1 9.500-2 5 5 0 0 1 9.500 2C21.500 12.500 19 16 12 21z"/>',
  schnee: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M12 6L9.500 3.500M12 6l2.500-2.500M12 18l-2.500 2.500M12 18l2.500 2.500" style="fill:none;stroke:#5bb4e0;stroke-width:2.200;stroke-linecap:round"/>',
  flaggen: '<path d="M5 22V3" style="stroke:var(--ink);stroke-width:2;stroke-linecap:round"/><path d="M6 4c5-3 8 3 14 0v10c-6 3-9-3-14 0z"/>',
  feuerwerk: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.500 3.500M15.500 15.500L19 19M19 5l-3.500 3.500M8.500 15.500L5 19" style="stroke:var(--sun);stroke-width:2.600;stroke-linecap:round"/>',
  blasen: '<g style="fill:#5bb4e033;stroke:#5bb4e0;stroke-width:1.800"><circle cx="9" cy="14" r="6.500"/><circle cx="18" cy="6" r="3.700"/><circle cx="19" cy="17" r="2"/></g>', laub: '<path d="M4 20C3 10 9 3 20 4c1 11-6 17-16 16z" style="fill:#e0702c"/><path d="M3 21L15 9" style="stroke:var(--soft);stroke-width:1.600;stroke-linecap:round"/>',
  muenzen: '<circle cx="12" cy="12" r="10" style="fill:#e9a400"/><circle cx="12" cy="12" r="8" style="fill:#ffd75e"/><circle cx="12" cy="12" r="4.500" style="fill:none;stroke:#e9a400;stroke-width:1.600"/>',
  ballons: '<path d="M12 1.500c4.500 0 7 3 7 7 0 4.300-3.700 8.500-7 8.500s-7-4.200-7-8.500c0-4 2.500-7 7-7zM10.300 19.500h3.400L12 16.500z" style="fill:#ff4f7e"/><path d="M12 19.500q2 2 0 4" style="fill:none;stroke:var(--mute);stroke-width:1.300"/>',
  kometen: '<path d="M2 2l15 11.500a4 4 0 1 1-4 4z" style="fill:#2ea8f5"/>', supernova: '<path d="M12 0l2.200 8.200L21 4l-4.200 6.800L24 12l-7.200 1.800L21 20l-6.800-4.200L12 24l-2.200-8.200L3 20l4.200-6.200L0 12l7.200-1.200L3 4l6.800 4.200z" style="fill:#8b6cff"/><circle cx="12" cy="12" r="3.500" style="fill:#ffd75e"/>' };
function confetti(kind = save.shop.use.k) {
  if (CALM) return; const bg = G.c.bg.match(/[\d.]+/g).map(Number);
  FX.run(kind, { dark: bg[0] + bg[1] + bg[2] < 380, cols: [G.c.sun, G.c.sea, G.c.ok, getComputedStyle($('buy')).getPropertyValue('--sun')].map(c => c.startsWith('light-dark') ? G.c.ink : c), flags: kind === 'flaggen' ? shuffle(P).slice(0, 24).map(p => flagUrl(p.id)) : [] });
}
// Wechselt den Bildschirm: alter blendet weg, neuer baut sich auf
let shown = 'home';
async function screen(id, fill) {
  const old = $(shown);
  if (shown !== id) await move(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], 170, { easing: 'ease-in', fill: 'both' }).done;
  for (const s of ['home', 'play', 'end', 'shop', 'pals']) $(s).hidden = s !== id;
  old.getAnimations().forEach(a => a.cancel()); shown = id; fill();
}

// ---- Menü ----
const choose = (el, list, key, done) => {
  const box = $(el), sig = list.map(l => l[1]).join();
  if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = '<i class="pill"></i>' + list.map(([v, h]) => `<button data-v="${v}">${h}</button>`).join('');
    for (const b of box.querySelectorAll('button')) b.onclick = () => { cfg()[key] = isNaN(b.dataset.v) ? b.dataset.v : +b.dataset.v; store(); done(); }; }
  for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(cfg()[key]) === b.dataset.v); pill(box);
};
const known = (m, all) => all.filter(p => save.know[m + ':' + p.id] > 0).length;
function home() {
  run = null; const c = cfg(), de = c.r === 'de', all = inReg(c.r);
  G.mount($('homeStage'), true);
  choose('regions', REG, 'r', () => { home(); look(); });
  const box = $('regions'), on = box.querySelector('[aria-pressed=true]'); box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: CALM ? 'auto' : 'smooth' });
  if (!$('modes').children.length) {
    $('modes').innerHTML = [['d', 'Tagesrätsel'], ...MODE].map(m => `<button data-v="${m[0]}"><span class="dial"><svg class="arc" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><circle cx="24" cy="24" r="22" pathLength="100"/></svg><svg class="ico" viewBox="0 0 24 24">${ICON[m[0]]}</svg></span><span>${m[1]}<small></small></span></button>`).join('');
    for (const b of $('modes').children) b.onclick = b.dataset.v === 'd' ? daily : () => { cfg().m = b.dataset.v; store(); setup(); };
  }
  $('coins').lastElementChild.textContent = coins(); $('coins').setAttribute('aria-label', `Shop öffnen, ${coins()} Coins`);
  { const b = $('modes').firstElementChild, t = today(), D = save.day, n = D.id === t ? D.res.length : 0, on = D.last && t - D.last - 1 <= guards() ? D.streak : 0, s = b.querySelector('svg');
    s.classList.toggle('nil', !n); s.style.setProperty('--p', n * 20); b.classList.toggle('did', D.last === t); b.querySelector('small').textContent = on ? `${on} ${on === 1 ? 'Tag' : 'Tage'} in Folge` : ''; }
  for (const b of [...$('modes').children].slice(1)) { const all = listOf(c.r, b.dataset.v), n = known(b.dataset.v, all), s = b.querySelector('svg'); s.classList.toggle('nil', !n); s.style.setProperty('--p', n / all.length * 100); b.setAttribute('aria-label', `${b.textContent}, ${n} von ${all.length} gekonnt`); }
  const fill = new Map(all.map(p => [p.id, G.c.sun]));
  G.show(c.r === 'w' ? {} : de ? { keep: true, plain: true, states: true, active: new Set(), fill } : { keep: true, plain: c.r === 'eu', fill });
  G.spin = c.r === 'w'; G.ask();
}
function goHome() { screen('home', () => { home(); look(); pop($('homeStage'), { easing: GLIDE }); rise([$('home').querySelector('header'), $('regions'), ...$('modes').children]); }); }
function look(r = cfg().r, ms) { const v = REG.find(x => x[0] === r); G.go(v[2], v[3], v[4], ms); }

// ---- Blatt für Schwierigkeit und Länge ----
const card = $('sheet').querySelector('section');
function setup(open = true) {
  const c = cfg(), de = c.r === 'de', nat = c.m === 'n';
  if (nat && !listOf(c.r, 'n', c.k).length) c.k = 'a';
  const all = listOf(c.r, c.m, c.k), n = pool(c).length, again2 = all.filter(p => due(c.m + ':' + p.id)).length, m = MODE.find(m => m[0] === c.m);
  part('setup');
  $('shTitle').textContent = m[1]; $('shSub').textContent = `${REG.find(r => r[0] === c.r)[1]}, ${known(c.m, all)} von ${all.length} gekonnt${again2 ? `, ${again2} zum Wiederholen` : ''}`;
  $('kinds').hidden = !nat; if (open) sheet();
  const again = () => setup(false);
  choose('diffs', [[0, 'Leicht'], [1, 'Mittel'], [2, 'Schwer']], 'd', again); choose('lens', [[5, '5'], [10, '10'], [20, '20'], [0, 'Alle']], 'n', again);
  if (nat) choose('kinds', [['a', 'Alles'], ...Object.entries(KIND).filter(([k]) => listOf(c.r, 'n', k).length).map(([k, v]) => [k, v[0]])], 'k', again);
  const text = `${m[de ? 4 : 3][c.d]}${nat ? `, ${n} insgesamt` : `, ${n} ${de ? 'Bundesländer' : 'Länder'}`}`;
  const len = Math.min(c.n || 999, n), pay = `${word(WORTH[c.m][c.d])} pro Antwort${clean(len) ? `, ${clean(len)} extra ohne Fehler` : ''}`;
  if ($('desc').textContent !== text + pay) { $('desc').innerHTML = `${text}<span><i class="coin"></i>${pay}</span>`; if (!open) move($('desc'), [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 320); }
}
const part = id => { for (const x of ['setup', 'duel', 'about']) $(x).hidden = x !== id; };
function sheet() { $('sheet').hidden = false; move($('shade'), [{ opacity: 0 }, { opacity: 1 }], 280); move(card, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 520); }
async function shut() { if ($('sheet').hidden) return; const y = card.style.transform || 'none'; move($('shade'), [{ opacity: 1 }, { opacity: 0 }], 230, { fill: 'both' }); await move(card, [{ transform: y }, { transform: 'translateY(105%)' }], 230, { easing: 'ease-in', fill: 'both' }).done; $('sheet').hidden = true; card.style.transform = ''; for (const e of [card, $('shade')]) e.getAnimations().forEach(a => a.cancel()); }
$('shade').onclick = $('close').onclick = () => shut();
$('info').onclick = () => { part('about'); status(); $('shTitle').textContent = 'Einstellungen'; $('shSub').textContent = ''; $('install').hidden = top !== self || matchMedia('(display-mode: standalone)').matches || !!navigator.standalone; sheet(); prefs(); };
function prefs() {
  choose('theme', [['auto', 'Auto'], ['light', 'Hell'], ['dark', 'Dunkel']], 'th', () => { prefs(); fade(() => { dress(); home(); }); });
  choose('sound', [[1, 'An'], [0, 'Aus']], 'snd', () => { prefs(); if (cfg().snd) { wake(); setTimeout(SND.ok, 120); } });
}
{ // Blatt mit dem Finger nach unten wegziehen
  let y0 = null, d = 0;
  card.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; d = 0; card.setPointerCapture(e.pointerId); });
  card.addEventListener('pointermove', e => { if (y0 === null) return; d = Math.max(0, e.clientY - y0); card.style.transform = `translateY(${d}px)`; });
  const up = () => { if (y0 === null) return; y0 = null; if (d > 90) shut(); else { const f = card.style.transform; card.style.transform = ''; if (f) move(card, [{ transform: f }, { transform: 'none' }], 380); } };
  card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
}
addEventListener('resize', () => ['regions', 'diffs', 'lens', 'kinds', 'theme', 'sound', 'tabs', 'dRule', 'dMode', 'dDiff'].forEach(i => pill($(i))));

// ---- Runde ----
// ---- Tagesrätsel: für alle am selben Tag gleich, fünf gemischte Fragen ----
const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const DAY = ['f', 'f', 'f', 'c', 'o'];
function daily() {
  const t = today(); if (save.day.id !== t) { save.day.id = t; save.day.res = []; save.day.won = 0; }
  let a = t * 2654435761 >>> 0; const rnd = () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const all = inReg('w'), easy = all.filter(p => p.e), used = [];
  for (const l of [easy, easy, all, easy, easy]) { let p; do p = l[rnd() * l.length | 0]; while (used.includes(p)); used.push(p); }
  const res = save.day.res.map(([ok, t], i) => ({ p: used[i], ok, t }));
  play({ c: { r: 'w', d: 0, n: 5, k: 'a', m: 'f' }, q: used, ms: DAY, day: t, i: res.length, res, won: save.day.won || 0 });
}
function start(list, ms) { const c = cfg(); play({ c: { ...c, ...(ms ? { r: 'w', d: 0 } : {}) }, q: list || draw(pool(c), c.m, c.n), drill: !!list, ms, i: 0, res: [] }); }
function play(r) {
  run = r; if (r.i >= r.q.length) return end();
  G.spin = false;
  shut(); screen('play', () => { G.mount($('playStage')); question(); });
}
let auto = 0;
function question() {
  clearTimeout(auto);
  if (run.ms) { run.c.m = run.ms[run.i]; run.c.d = run.c.m === 'f' ? 1 : 0; }
  const { c, q, i } = run, p = run.p = q[i], de = c.r === 'de', nat = c.m === 'n', tap = c.m === 'p' || nat, vs = run.vs, typed = !vs && (c.m === 'o' || c.d === 2 && !tap);
  run.done = false; run.tips = 0; $('tips').innerHTML = ''; $('purse').hidden = !!vs; $('vs').hidden = !vs; purse(); run.tries = []; run.typed = typed;
  $('bar').firstElementChild.style.width = i / q.length * 100 + '%'; $('num').textContent = `${i + 1}/${q.length}`;
  const ask = { f: [de ? 'Zu welchem Bundesland gehört diese Flagge?' : 'Zu welchem Land gehört diese Flagge?', ''], p: ['Tippe auf', p.n], n: [nat ? `Tippe auf ${KIND[p.k][2]}` : '', p.n], o: [de ? 'Welches Bundesland ist das?' : 'Welches Land ist das?', ''], c: [de ? 'Wie heißt die Landeshauptstadt von' : 'Wie heißt die Hauptstadt?', p.n] }[c.m];
  $('askSmall').textContent = ask[0]; $('askBig').textContent = ask[1]; $('askBig').hidden = !ask[1];
  $('pic').hidden = tap || c.m === 'c'; $('pic').style.flex = '';
  $('pic').innerHTML = '';
  if (c.m === 'f') { $('pic').style.flex = typed ? '' : '1'; const im = flagImg(p, typed ? 30 : 38); $('pic').append(im); }
  if (c.m === 'o') { $('pic').innerHTML = G.outline(p.id); $('pic').style.height = 'min(34vh,320px)'; } else $('pic').style.height = '';
  $('typing').hidden = !typed; $('guess').value = ''; $('sugg').innerHTML = ''; $('sugg').hidden = c.m !== 'o';
  $('guess').placeholder = c.m === 'c' ? 'Hauptstadt' : de ? 'Bundesland' : 'Land'; $('guess').setAttribute('aria-label', $('guess').placeholder);
  $('tries').innerHTML = ''; $('tries').hidden = c.m !== 'o' || !!vs;
  $('opts').hidden = typed || tap; $('tip').hidden = c.m !== 'o' || !!vs; tipText(); $('next').hidden = true; $('msg').hidden = true;
  $('giveup').hidden = !typed; $('giveup').textContent = c.m === 'o' ? 'Auflösen' : 'Weiß ich nicht';
  $('foot').hidden = !typed;
  // Bei Flaggen und vor dem ersten Umriss-Tipp gibt es keinen Globus
  stage(tap || c.m === 'c');
  if (!$('opts').hidden) options(p);
  const all = inReg(c.r), ids = new Set(all.map(x => x.id));
  const base = { keep: tap }; Object.assign(base, de ? { states: true, active: new Set() } : { active: ids });
  if (nat) {
    run.left = vs ? 1 : [3, 2, 1][c.d]; const ids = new Set(listOf(c.r, 'n', p.k).map(x => x.id)), fill = new Map(), last = run.res.at(-1);
    if (c.d < 2 && !vs) run.res.forEach(r => fill.set(r.p.id, r.ok ? tint('ok') : tint('no')));
    G.show({ keep: true, active: de ? new Set(['de']) : null, fill, marks: ids, label: new Map(), nat: { ids, lines: c.d < 2 }, tap: hits => find(hits.includes(p.id) ? p.id : hits[0]) }); if (vs || !i || !last.ok) look(c.r);
  } else if (c.m === 'p') {
    run.left = vs ? 1 : [3, 2, 1][c.d]; const fill = new Map();
    if (c.d < 2 && !vs) run.res.forEach(r => fill.set(r.p.id, r.ok ? tint('ok') : tint('no')));
    G.show({ ...base, fill, marks: ids, label: new Map(), tap: find }); if (vs || !i || !run.res.at(-1).ok) look(c.r);
  } else if (c.m === 'c') { G.show({ ...base, fill: new Map([[p.id, G.c.sun]]) }); de ? look() : G.goTo(p.id, 5); }
  else G.show({ ...base, blind: c.m === 'o', fill: new Map(), label: new Map() });
  rise([$('askSmall'), $('askBig')], 50, 14);
  if (!$('pic').hidden) move($('pic').firstElementChild, [{ opacity: 0, transform: 'translateX(70px) rotate(3deg) scale(.9)' }, { opacity: 1, transform: 'none' }], 620);
  $('opts').className = ''; rise($('opts').children, 55, 26, 90); if (typed) rise([$('typing'), $('giveup')], 60, 18, 120);
  if (typed && matchMedia('(hover:hover)').matches) $('guess').focus();
}
const tint = n => { const m = G.c[n].match(/[\d.]+/g).map(Number), l = G.c.land.match(/[\d.]+/g).map(Number); return `rgb(${[0, 1, 2].map(i => Math.round(m[i] * .5 + l[i] * .5)).join()})`; };
function stage(on) { const fresh = on && $('playStage').hidden; if (fresh) move($('playStage'), [{ opacity: 0, transform: 'translateY(50px) scale(.94)' }, { opacity: 1, transform: 'none' }], 620); $('playStage').hidden = !on; $('play').classList.toggle('globe', on); }
function flagImg(p, vh) { const im = new Image(); im.src = flagUrl(p.id); im.alt = 'Flagge'; im.className = 'flag'; im.style.cssText = `aspect-ratio:${p.ar};width:min(88%,460px,${(vh * p.ar).toFixed(1)}vh)`; return im; }

function others(p, c) {
  const all = pool(c), bad = x => x.id === p.id || TWIN[p.id] === x.id || CLOSE[p.id] === x.id; let o;
  if (c.d === 1 && c.m === 'f') { const near = p.s.map(i => BY.get(i)).filter(x => !bad(x) && all.includes(x)); o = shuffle(near.slice(0, 4)).slice(0, 3); }
  else if (c.d === 1) o = shuffle(all.filter(x => !bad(x) && x.r === p.r)).slice(0, 3);
  else o = [];
  for (const x of shuffle(all)) { if (o.length >= 3) break; if (!bad(x) && !o.includes(x)) o.push(x); }
  return o;
}
function options(p) {
  const { c } = run; $('opts').innerHTML = '';
  for (const x of run.vs ? run.opts.map(i => BY.get(i)).filter(Boolean) : shuffle([p, ...others(p, c)])) {
    const b = document.createElement('button'); b.textContent = c.m === 'c' ? x.c : x.n; b.dataset.id = x.id; b.lang = 'de';
    b.onclick = () => { if (run.done) return; if (run.vs) return lock(x.id); if (x !== p) b.className = 'no'; finish(x === p); }; $('opts').append(b);
  }
}

function finish(ok, extra) {
  const { p, c } = run; if (run.done) return; run.done = true;
  if (G.scene.blind) { G.scene.blind = false; G.scene.open = performance.now(); G.ask(); }
  const gain = ok ? worth(p) : 0; run.won = (run.won || 0) + gain; save.coins.e += gain;
  run.res.push({ p, ok, t: run.tries.length });
  if (ok) { earn(gain); SND.ok(); } else SND.no();
  if (run.day) { const D = save.day; D.res.push([ok, run.tries.length]); if (D.res.length === 5 && D.last !== run.day) { const gap = run.day - D.last - 1, kept = D.last && gap <= guards(); if (kept && gap) { save.shop.u += gap; run.kept = true; } D.streak = kept ? D.streak + 1 : 1; D.last = run.day; run.extra = 5 + Math.min(10, D.streak); save.coins.e += run.extra; run.won += run.extra; } D.won = run.won; }
  learn(p, ok && (c.m !== 'o' || run.tries.length <= 4 && !run.tips));
  for (const b of $('opts').children) if (b.dataset.id === p.id) { b.className = 'ok'; if (ok) pulse(b); } else if (b.className === 'no') shake(b);
  $('opts').className = 'done'; if (!$('pic').hidden) (ok ? pulse : shake)($('pic').firstElementChild); if (!$('playStage').hidden) G.ping(p.id, ok ? G.c.ok : G.c.sun);
  $('guess').blur(); $('giveup').hidden = $('tip').hidden = true; $('typing').hidden = true;
  $('foot').hidden = false; $('msg').hidden = false; $('next').hidden = false;
  const sub = extra || (c.m === 'c' ? p.n : c.m === 'n' ? KIND[p.k][1] : `Hauptstadt: ${p.c}`);
  const answer = c.m === 'c' ? p.c : p.n;
  $('msg').innerHTML = `<b class="${ok ? 'g' : 'r'}">${ok ? 'Richtig' : 'Leider nein'}: ${esc(answer)}${gain ? `<em aria-label="${word(gain)}">+${gain}<i class="coin"></i></em>` : ''}</b><span>${esc(sub)}</span>`;
  rise([$('msg'), $('next')], 60, 16);
  $('next').textContent = run.i + 1 < run.q.length ? 'Weiter' : 'Ergebnis ansehen';
  $('bar').firstElementChild.style.width = (run.i + 1) / run.q.length * 100 + '%';
  if (ok && c.m !== 'o') auto = setTimeout(next, 1300);
}
function next() { clearTimeout(auto); if (!run?.done || run.vs || run.done === 'gone') return; run.done = 'gone';
  if (++run.i >= run.q.length) return end(); const r = run;
  const out = [$('ask'), $('pic'), $('opts'), $('foot')].filter(e => !e.hidden).map(e => move(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${e.id === 'pic' ? -70 : 0}px)` }], 160, { easing: 'ease-in', fill: 'both' }));
  Promise.all(out.map(a => a.done)).then(() => { out.forEach(a => a.cancel()); if (run === r) question(); });
}

// Länder finden
let hush = 0;
function find(id) {
  if (run.done || !id) return; const { p, c } = run, s = G.scene, f = G.by.get(id);
  clearTimeout(hush);
  if (!s.marks.has(id)) { note(id, `${f.properties.n || ''}`); return; }
  if (run.vs) { s.fill.set(id, id === p.id ? G.c.ok : G.c.no); s.label.clear(); s.label.set(id, f?.properties.n || BY.get(id).n); G.ask(); return lock(id); }
  run.tries.push(id);
  if (id === p.id) { s.label.clear(); s.fill.set(id, G.c.ok); s.label.set(id, p.n); G.ask(); return finish(true); }
  if (--run.left > 0) {
    const old = s.fill.get(id); s.fill.set(id, G.c.no); note(id, BY.get(id).n, () => { old ? s.fill.set(id, old) : s.fill.delete(id); });
    SND.near(0); shake($('ask')); $('askSmall').textContent = `Noch ${run.left === 1 ? 'ein Versuch' : run.left + ' Versuche'}`; return;
  }
  s.fill.set(id, G.c.no); s.label.clear(); s.fill.set(p.id, G.c.sun); s.label.set(p.id, p.n);
  c.r === 'de' && c.m !== 'n' ? G.ask() : G.goTo(p.id, Math.max(3, Math.min(G.k, 9)));
  finish(false, `Du hast ${BY.get(id).n} angetippt`);
}
function note(id, text, undo) {
  const s = G.scene; s.label.clear(); s.label.set(id, text); G.ask();
  const ends = run.undo; ends?.(); run.undo = undo;
  hush = setTimeout(() => { run && (run.undo?.(), run.undo = null); s.label.delete(id); G.ask(); }, 1500);
}

// Tippen: Flaggen, Hauptstädte, Umriss
$('form').onsubmit = e => {
  e.preventDefault(); if (!run || run.done) return; const { p, c } = run, text = $('guess').value; if (!text.trim()) return;
  const all = inReg(c.r);
  if (c.m === 'o') { const hit = read(text, all, names) || suggest(text).slice(0, 1); if (hit[0]) guess(hit[0]); else { $('askSmall').textContent = 'Das kenne ich nicht. Prüfe die Schreibweise.'; $('guess').select(); } return; }
  const hit = read(text, all, c.m === 'c' ? caps : names) || [], twin = c.m === 'f' && hit.find(x => x.id === TWIN[p.id]);
  const ok = hit.includes(p) || !!twin;
  finish(ok, ok ? (twin && !hit.includes(p) ? `${twin.n} hat praktisch dieselbe Flagge, das zählt auch` : '') : `Deine Antwort: ${text.trim()}`);
};
function suggest(text) {
  const q = norm(text); if (!q) return []; const used = new Set(run.tries.map(t => t.id));
  const rank = p => Math.min(...names(p).map((k, i) => k.startsWith(q) ? (i ? 1 : 0) : q.length > 2 && k.includes(q) ? 2 : 9));
  return inReg(run.c.r).filter(p => !used.has(p.id) && rank(p) < 9).sort((a, b) => rank(a) - rank(b) || a.n.localeCompare(b.n, 'de')).slice(0, 7);
}
$('guess').oninput = () => {
  if (run?.c.m !== 'o') return; $('sugg').innerHTML = ''; $('sugg').scrollLeft = 0;
  for (const p of suggest($('guess').value)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.n; b.onclick = () => guess(p); $('sugg').append(b); }
  if (!$('sugg').dataset.on) rise($('sugg').children, 30, 10); $('sugg').dataset.on = $('sugg').children.length ? 1 : '';
};
// ---- Coins und Tipps ----
const purse = (rest = 0) => { $('purse').lastElementChild.textContent = coins() - rest; };
// Jede Münze fliegt einzeln, der Zähler steigt beim Landen
function earn(n) {
  const to = $('purse').getBoundingClientRect(), x = to.left + 18, y = to.top + to.height / 2; const p = run.p; if (CALM) { SND.coin(); return purse(); }
  for (let i = 0; i < n; i++) { const b = document.createElement('i'), X = innerWidth / 2 + (i - (n - 1) / 2) * 34; b.className = 'bit coin'; b.style.cssText = `left:${X - 14}px;top:${innerHeight * .55}px;width:28px;height:28px`; document.body.append(b);
  b.animate([{ transform: 'scale(0) rotateY(0)' }, { transform: 'translateY(-50px) scale(1.4) rotateY(360deg)', offset: .4, easing: 'ease-in' }, { transform: `translate(${x - X}px,${y - innerHeight * .55 - 14}px) scale(.6) rotateY(720deg)` }], { duration: 800, delay: i * 90, fill: 'backwards', easing: 'ease-out' }).onfinish = () => { b.remove(); if (run?.p === p) purse(n - 1 - i); else purse(); pulse($('purse')); SND.coin(); }; }
}
const TIPS = () => [run.c.r === 'w' ? 'Kontinent' : 'Lage', 'Buchstabe', 'Flagge'];
function tipText() { if (!run || run.c.m !== 'o' || run.vs) return; const t = TIPS()[run.tips]; $('tip').hidden = !t || !!run.done; $('tipName').textContent = `Tipp: ${t}`; $('tip').classList.toggle('poor', coins() < TIP); }
$('tip').onclick = () => {
  if (!run || run.done) return; const { p, c } = run, miss = TIP - coins();
  if (miss > 0) { shake($('tip')); $('askSmall').textContent = `Dir ${miss === 1 ? 'fehlt noch 1 Coin' : `fehlen noch ${miss} Coins`}. Richtige Antworten bringen neue.`; return; }
  const e = document.createElement('div');
  if (run.tips === 0) {
    if (c.r === 'w') e.textContent = `Liegt in ${REG.find(r => r[0] === p.r)[1]}`;
    else { const used = new Set(run.tries.map(t => t.id)), [km, x] = inReg(c.r).filter(x => x !== p && !used.has(x.id)).map(x => [G.dist(x.id, p.id), x]).sort((a, b) => a[0] - b[0])[0]; e.textContent = km ? `In der Nähe: ${x.n}` : `Nachbar: ${x.n}`; }
  } else if (run.tips === 1) e.textContent = `Beginnt mit ${p.n[0]}`;
  else { const im = new Image(); im.src = flagUrl(p.id); im.alt = 'Flagge als Tipp'; im.style.aspectRatio = p.ar; e.className = 'fl'; e.append(im); }
  save.coins.s += TIP; run.tips++; store(); purse(); pulse($('purse')); $('tips').append(e); pop(e); SND.tip(); tipText();
};
// 0 = weit weg (rot), 1 = direkt daneben (grün)
const heat = t => { const s = [[200, 40, 32], [238, 120, 40], [250, 205, 60], [150, 205, 70], [70, 180, 85]], x = Math.max(0, Math.min(.999, t)) * 4, i = x | 0; return `rgb(${s[i].map((v, j) => Math.round(v + (s[i + 1][j] - v) * (x - i))).join()})`; };
function guess(g) {
  const { p, c } = run; if (run.done) return; $('guess').value = ''; $('sugg').innerHTML = '';
  if (run.tries.some(t => t.id === g.id)) { $('askSmall').textContent = `${g.n} hattest du schon`; return; }
  const win = g === p, km = win ? 0 : G.dist(g.id, p.id), t = 1 - Math.min(1, km / SCALE[c.r]) ** .6;
  run.tries.push({ id: g.id, km });
  const s = G.scene, col = win ? G.c.ok : heat(t); s.fill.set(g.id, col); s.label = new Map([[g.id, g.n]]);
  $('guess').blur(); $('pic').style.height = 'min(19vh,170px)'; stage(true); G.size();
  const de = c.r === 'de'; if (de && run.tries.length === 1) look(); else if (!de) G.goTo(g.id, 3.2);
  const n = run.tries.length; $('askSmall').textContent = win ? '' : km === 0 ? 'Direkter Nachbar!' : t > .72 ? 'Sehr nah dran' : t > .45 ? 'Es wird wärmer' : 'Noch weit weg';
  if (!win) {
    const d = document.createElement('div');
    d.innerHTML = `<i style="background:${col}"></i>${esc(g.n)}${c.d < 2 ? `<span>${km ? km.toLocaleString('de') + ' km' : 'Nachbar'}</span>` : ''}${c.d === 0 ? `<svg viewBox="0 0 24 24" role="img" aria-label="Richtung zum Ziel" style="transform:rotate(${Math.round(G.bearing(g.id, p.id))}deg)"><path d="M12 21V4M5 11l7-7 7 7"/></svg>` : ''}`;
    $('tries').prepend(d); $('tries').scrollLeft = 0; pop(d); G.ping(g.id, col); SND.near(t); shake($('pic').firstElementChild); return;
  }
  finish(true, `${n === 1 ? 'Beim ersten Versuch' : `Nach ${n} Versuchen`}, Hauptstadt: ${p.c}`);
}
$('giveup').onclick = () => {
  const { p, c } = run; if (c.m === 'o') { stage(true); $('pic').style.height = 'min(19vh,170px)'; $('askSmall').textContent = ''; G.scene.fill.set(p.id, G.c.sun); G.scene.label = new Map([[p.id, p.n]]); G.size(); c.r === 'de' ? look() : G.goTo(p.id, 4); }
  finish(false);
};

// ---- Ergebnis ----
function end() {
  const r = run, n = r.res.length; // Bonus nur für ganze Runden, nicht beim Fehlerüben
  if (!r.day && !r.ms && !r.drill && !r.extra && n === r.q.length && r.res.every(x => x.ok) && clean(n)) { r.extra = clean(n); r.won = (r.won || 0) + r.extra; save.coins.e += r.extra; store(); }
  screen('end', result);
}
function result() {
  G.mount($('endStage'), true, .84);
  const { res, c, ms, day } = run, ok = res.filter(r => r.ok).length, bad = res.filter(r => !r.ok), de = c.r === 'de', q = ok / res.length;
  const t0 = performance.now(), count = t => { const u = CALM ? 1 : Math.min(1, Math.max(0, t - t0) / 900); $('score').textContent = `${Math.round(ok * (1 - (1 - u) ** 3))} von ${res.length}`; if (u < 1) requestAnimationFrame(count); }; count(t0);
  const arc = $('ring').lastElementChild; arc.style.opacity = q ? 1 : 0; arc.style.strokeDasharray = `${q * 100} 200`; move(arc, [{ strokeDasharray: '0 200' }, { strokeDasharray: `${q * 100} 200` }], 1200, { delay: 150 });
  const avg = res.filter(r => r.ok).reduce((a, r) => a + r.t, 0) / (ok || 1);
  $('scoreText').textContent = day ? `Tagesrätsel geschafft, ${save.day.streak} ${save.day.streak === 1 ? 'Tag' : 'Tage'} in Folge${run.kept ? '. Dein Serien-Schutz hat die Serie gerettet' : ''}` : c.m === 'o' && ok && !ms ? `im Schnitt ${avg.toLocaleString('de', { maximumFractionDigits: 1 })} Versuche pro Umriss` : q === 1 ? 'Alles richtig' : q >= .7 ? 'Starke Runde' : q >= .4 ? 'Die Fehler unten kannst du direkt üben' : 'Das wird mit jeder Runde mehr';
  $('gain').hidden = !run.won; $('gain').innerHTML = `<i class="coin"></i>+${run.won}${run.extra ? `<small>davon ${run.extra} ${day ? 'fürs Tagesrätsel' : 'ohne Fehler'}</small>` : ''}`;
  if (run.won) { pop($('gain'), { delay: 700 }); if (run.extra) setTimeout(SND.coin, 750); }
  $('list').innerHTML = [...bad, ...res.filter(r => r.ok)].map(({ p, ok }) => `<li>${p.k ? `<svg class="ico" viewBox="0 0 24 24">${ICON.n}</svg>` : `<img src="${flagUrl(p.id)}" alt="">`}<div>${esc(p.n)}<small>${esc(p.k ? KIND[p.k][1] : p.c)}</small></div><span style="color:var(--${ok ? 'ok' : 'no'})">${ok ? 'Richtig' : 'Falsch'}</span></li>`).join(''); $('list').scrollTop = 0;
  $('retry').hidden = !bad.length; $('retry').textContent = bad.length === 1 ? 'Fehler üben' : `${bad.length} Fehler üben`; $('retry').onclick = () => ms ? start(bad.map(r => r.p), bad.map(r => ms[res.indexOf(r)])) : start(shuffle(bad.map(r => r.p)));
  $('again').hidden = !!ms; $('back').textContent = 'Zur Auswahl';
  const nat = c.m === 'n';
  G.show({ ...(nat ? { nat: { ids: new Set(res.map(r => r.p.id)) }, active: de ? new Set(['de']) : null } : de ? { states: true, active: new Set() } : {}), fill: new Map(res.map(r => [r.p.id, r.ok ? G.c.ok : G.c.no])) }); G.spin = c.r === 'w'; look(c.r);
  SND.end(q); pop($('endStage')); rise([$('sum'), ...[...$('list').children].slice(0, 9), $('acts')], 50, 24, 120); if (q >= .7) setTimeout(() => confetti(), 350);
}

// ---- Shop: antippen probiert aus, erst der Knopf kauft ----
const SHOP = {
  s: [['klassisch', 'Klassisch', 0], ['minze', 'Minze', 40], ['beere', 'Beere', 60], ['lavendel', 'Lavendel', 80], ['papier', 'Papier', 120], ['edel', 'Edel', 150], ['himmel', 'Himmel', 200], ['koralle', 'Koralle', 250], ['wald', 'Wald', 350], ['neon', 'Neon', 500], ['galaxie', 'Galaxie', 700], ['aurora', 'Aurora', 1000]],
  g: [['klassisch', 'Klassisch', 0], ['nacht', 'Nacht', 50], ['vintage', 'Vintage', 70], ['satellit', 'Satellit', 90], ['bonbon', 'Bonbon', 90], ['mars', 'Mars', 130], ['mond', 'Mond', 200], ['venus', 'Venus', 300], ['neptun', 'Neptun', 400], ['pluto', 'Pluto', 600], ['saturn', 'Saturn', 800], ['alien', 'Alien', 1000]],
  k: [['punkte', 'Punkte', 0], ['sterne', 'Sterne', 30], ['herzen', 'Herzen', 40], ['schnee', 'Schnee', 50], ['flaggen', 'Flaggen', 70], ['feuerwerk', 'Feuerwerk', 100], ['blasen', 'Blasen', 150], ['laub', 'Laub', 200], ['muenzen', 'Münzregen', 300], ['ballons', 'Ballons', 450], ['kometen', 'Kometen', 650], ['supernova', 'Supernova', 1000]] };
const GUARD = 40, MAXG = 2, LANDS = '<path d="M8 11c4-5 10-5 13-2s-1 6-4 7-2 7-6 6-6-7-3-11zM27 20c4-2 9 0 9 4s-4 9-7 8-5-10-2-12zM26 7c3 0 7 2 6 4s-6 1-7-1 0-3 1-3z"/>';
const PIC = { s: id => `<i class="sw st" data-style="${id}"></i>`, g: id => `<svg class="sw gl" data-globe="${id}" viewBox="0 0 44 44">${LANDS}</svg>`, k: id => `<svg class="sw ko" viewBox="0 0 24 24">${SHAPE[id]}</svg>` };
let sel = null; // gerade ausprobiert: [Kategorie, id]
const owned = (t, id) => SHOP[t].find(x => x[0] === id)[2] === 0 || save.shop.own.includes(t + ':' + id);
const look2 = () => ({ ...save.shop.use, ...(sel ? { [sel[0]]: sel[1] } : {}) });
const lack = n => `Dir ${n === 1 ? 'fehlt noch 1 Coin' : `fehlen noch ${n} Coins`}`;
$('coins').onclick = () => { sel = null; $('goods').dataset.t = ''; screen('shop', () => { G.mount($('shopStage'), true); globeShow(); G.spin = true; G.go(14, 26, 1); shop(); pop($('shopStage'), { easing: GLIDE }); rise([$('shop').querySelector('header'), $('tabs'), ...$('goods').children, $('buy')], 40); }); };
$('shopBack').onclick = () => { sel = null; dress(); goHome(); };
const globeShow = () => G.show({ keep: true, plain: true, fill: new Map(inReg('eu').map(p => [p.id, G.c.sun])) });
function shop() {
  choose('tabs', [['s', 'Stil'], ['g', 'Globus'], ['k', 'Konfetti'], ['x', 'Serie']], 'tab', () => { const had = sel; sel = null; if (had) fade(() => { dress(); globeShow(); shop(); }); else shop(); rise($('goods').children, 35, 14); });
  const t = cfg().tab, use = save.shop.use, box = $('goods'), buy = $('buy'); $('shopPurse').lastElementChild.textContent = coins();
  const cost = (n, word) => { const miss = n - coins(); buy.className = 'big' + (miss > 0 ? ' off' : ''); buy.innerHTML = miss > 0 ? lack(miss) : `${word}<i class="coin"></i>${n.toLocaleString('de')}`; };
  if (t === 'x') {
    const n = guards();
    box.innerHTML = `<div id="guard"><svg viewBox="0 0 24 24"><path d="M12 2.500l8 3v6c0 5-3.400 8.400-8 10-4.600-1.600-8-5-8-10v-6z"/><path d="M8.500 12l2.500 2.500 4.500-5" style="fill:none"/></svg><b>Serien-Schutz</b><p>Verpasst du ein Tagesrätsel, bleibt deine Serie trotzdem erhalten. Ein Schutz gilt für einen Tag und wird von selbst benutzt.</p><p>Du hast ${n} von ${MAXG}.</p></div>`;
    if (n >= MAXG) { buy.className = 'big off'; buy.textContent = 'Mehr als zwei gehen nicht'; } else cost(GUARD, 'Kaufen'); return;
  }
  const cur = sel ? sel[1] : use[t];
  if (box.dataset.t !== t || !box.querySelector('button')) { box.dataset.t = t; box.innerHTML = SHOP[t].map(([id, n]) => `<button data-id="${id}">${PIC[t](id)}${n}<small></small></button>`).join('');
    for (const b of box.children) b.onclick = () => pick(t, b.dataset.id);
    const on = box.querySelector(`[data-id="${cur}"]`); box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - 20); }
  SHOP[t].forEach(([id, , n], i) => { const b = box.children[i]; b.setAttribute('aria-pressed', id === cur); b.lastElementChild.innerHTML = use[t] === id ? 'Aktiv' : owned(t, id) ? 'Gehört dir' : `<i class="coin"></i>${n.toLocaleString('de')}`; });
  if (sel) cost(SHOP[t].find(x => x[0] === cur)[2], 'Kaufen'); else { buy.className = 'big off'; buy.textContent = 'Aktiv'; }
}
function pick(t, id) {
  if (owned(t, id)) { sel = null; save.shop.use = { ...save.shop.use, [t]: id, t: NOW() }; store(); } else sel = [t, id];
  if (t === 'k') { shop(); confetti(id); } else fade(() => { dress(look2()); globeShow(); shop(); });
  SND.tip();
}
$('buy').onclick = () => {
  const t = cfg().tab, n = t === 'x' ? GUARD : sel && SHOP[t].find(x => x[0] === sel[1])[2]; if (!n || t === 'x' && guards() >= MAXG) return;
  if (coins() < n) { shake($('buy')); SND.near(0); return; }
  save.coins.s += n;
  if (t === 'x') save.shop.b++; else { save.shop.own = [...save.shop.own, sel.join(':')]; save.shop.use = { ...save.shop.use, [t]: sel[1], t: NOW() }; sel = null; }
  store(); shop(); pulse($('shopPurse')); pop(t === 'x' ? $('guard').firstElementChild : $('goods').querySelector('[aria-pressed=true] .sw')); SND.buy(); confetti();
};

$('start').onclick = () => start(); $('again').onclick = () => start(); $('next').onclick = next;
$('back').onclick = () => run?.vs ? palScreen() : goHome();
$('quit').onclick = () => { if (run.vs) return give(); clearTimeout(auto); clearTimeout(hush); if (run.res.length && !run.day) end(); else goHome(); };
$('zin').onclick = () => G.zoom(1.8); $('zout').onclick = () => G.zoom(1 / 1.8);
addEventListener('keydown', e => { if (!run || $('play').hidden) return; if (e.key === 'Enter' && run.done && e.target.id !== 'next') { e.preventDefault(); next(); } else if (/^[1-4]$/.test(e.key) && !run.typed) $('opts').children[e.key - 1]?.click(); });

// ---- Freunde und Battles: laufen über einen kleinen Server (server/worker.js) ----
const API = /^localhost$/.test(location.hostname) ? 'ws://localhost:8787/api' : 'wss://weltwissen.4jdhs57rrk.workers.dev/api';
const WEB = top === self, CAT = [...MODE.map(m => m[0]), 'v'], catName = m => m === 'x' ? 'Gemischt' : m === 'v' ? 'Battles' : m === 'g' ? 'Gesamt' : MODE.find(x => x[0] === m)[1];
ICON.v = '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M15.500 15.500L20 20M8.500 15.500L4 20"/>'; ICON.x = '<path d="M3 7h4l9 10h5M3 17h4l3-3.300M13 10.300L16 7h5M18.500 4.500L21 7l-2.500 2.500M18.500 14.500L21 17l-2.500 2.500"/>'; ICON.g = '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H3.800C3.800 9 5 11 7.500 11.200M17 5.500h3.200C20.200 9 19 11 16.500 11.200M12 14v5M8 20h8"/>';
const svg = m => `<svg class="ico" viewBox="0 0 24 24">${ICON[m]}</svg>`;
let sock = null, online = false, club = null, joining = '', sentData = '', beat = 0, lastPong = 0, redo = 0, tries = 0, shareT = 0, tile = 'g', foe = null, call = null;
const mine = () => { const d = { f: 0, p: 0, o: 0, c: 0, n: 0 }; for (const k in save.know) if (save.know[k] > 0 && k[0] in d) d[k[0]]++; return d; };
const send = m => { if (sock?.readyState === 1 && online) { sock.send(JSON.stringify(m)); return true; } return false; };
function connect() {
  clearTimeout(redo); if (!WEB || !save.pal && !joining || sock && sock.readyState < 2) return;
  const w = sock = new WebSocket(API); let opened = false;
  w.onopen = () => { opened = true; tries = 0; lastPong = Date.now(); sentData = JSON.stringify(mine());
    if (!save.pal) { save.pal = { token: [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''), name: joining, got: [], on: 0 }; }
    w.send(JSON.stringify({ op: save.pal.on ? 'hello' : 'join', token: save.pal.token, name: save.pal.name, data: mine() }));
    clearInterval(beat); beat = setInterval(() => { if (Date.now() - lastPong > 32e3) return w.close(); if (w.readyState === 1) w.send('ping'); }, 12e3); };
  w.onmessage = e => { if (w !== sock) return; lastPong = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } heard(m); };
  w.onclose = () => { if (w !== sock) return; sock = null; online = false; clearInterval(beat); if (joining && !opened) { joining = ''; say('Der Server für Freunde ist gerade nicht erreichbar. Versuch es später noch einmal.', true); }
    net(); if (save.pal && !document.hidden) redo = setTimeout(connect, Math.min(30e3, 1000 * 2 ** tries++)); };
}
function hang() { const w = sock; sock = null; online = false; clearInterval(beat); clearTimeout(redo); w?.close(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (sock?.readyState === 1 && Date.now() - lastPong > 20e3) hang(); tries = 0; connect(); });
addEventListener('online', () => { tries = 0; connect(); });
function share() { clearTimeout(shareT); shareT = setTimeout(() => { const d = JSON.stringify(mine()); if (d !== sentData && send({ op: 'me', data: JSON.parse(d) })) sentData = d; }, 1500); }
const say = (t, bad) => { $('palMsg').textContent = t; $('palMsg').className = bad ? 'r' : ''; if (t && shown === 'pals') pop($('palMsg')); };
const net = () => { $('net').textContent = !WEB || !save.pal || online ? '' : 'Verbinde …'; };

const HEAR = {
  state(m) { online = true; const asks = club?.asks.length || 0, was = club?.friends.map(f => f.code), add = was && m.friends.find(f => !was.includes(f.code)); club = m; if (add) { if (shown === 'pals') say(`${add.name} ist jetzt dein Freund.`); else toast(`${add.name} ist jetzt dein Freund`); } if (save.pal && (!save.pal.on || save.pal.name !== m.name)) { save.pal.on = 1; save.pal.name = m.name; store(); } joining = ''; if (m.asks.length > asks) SND.tip(); if (shown === 'pals') friends(); badge(); },
  gone() { if (!save.pal) return; save.pal.on = 0; hang(); connect(); }, // der Server kennt uns nicht mehr: neu anmelden
  bye() { hang(); save.pal = null; club = null; store(); badge(); if (shown === 'pals') friends(); say('Du bist abgemeldet.'); },
  asked(m) { $('addCode').value = ''; if (!m.ok) say('Anfrage verschickt.'); SND.ok(); },
  err(m) { if (m.op === 'join') { joining = ''; if (save.pal && !save.pal.on) save.pal = null; hang(); friends(); }
    if (m.op === 'invite') { ring(null); toast(m.text); } else { say(m.text, true); if (m.op === 'ask') { shake($('addForm')); SND.near(0); } } },
  prize(m) { const P = save.pal; if (!P.got.includes(m.id)) { P.got = [...P.got, m.id].slice(-30); save.coins.e += m.n; store(); if (shown === 'home') $('coins').lastElementChild.textContent = coins(); } send({ op: 'got', id: m.id }); },
  invite(m) { SND.buy(); ring({ id: m.id, kind: 'in', text: `${m.from.name} fordert dich heraus`, sub: rules(m), yes: 'Annehmen' }); },
  wait(m) { ring({ id: m.id, kind: 'out', text: `Warte auf ${m.foe.name} …`, sub: m.live ? 'Die Einladung ist angekommen' : 'Gerade nicht in Globle. Die Einladung gilt 5 Minuten', yes: m.live && !m.back ? '' : 'Bescheid sagen' }); },
  off(m) { if (run?.vs?.id === m.id) { run.vs.over = true; palScreen(); } if (call?.id === m.id) ring(null); const n = m.foe || 'Dein Freund'; if (m.why !== 'self') toast(m.why === 'late' ? 'Die Einladung ist abgelaufen' : m.why === 'busy' ? `${n} spielt gerade` : call?.kind === 'in' ? 'Einladung zurückgezogen' : `${n} kann gerade nicht`); },
  start(m) { begin(m); }, q(m) { quest(m); }, pick(m) { if (run?.vs?.id === m.id && run.i === m.i) { $('vsFoe').className = 'set'; pulse($('vsFoe')); if (run.done && !run.vs.shown) $('askSmall').textContent = ''; } },
  open(m) { judge(m); }, done(m) { finale(m); } };
const heard = m => HEAR[m.t]?.(m);
const rules = m => `${catName(m.m)}, ${m.rule === 't' ? 'wer schneller ist' : 'wer mehr weiß'}`;
const badge = () => { $('cup').lastElementChild.hidden = !club?.asks.length; };

// Karte oben: Einladung, Warten oder kurzer Hinweis
let toastT = 0;
function ring(c) {
  clearTimeout(toastT); const old = call; call = c; if (!c) { if (!$('call').hidden) move($('call'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-60px)' }], 220, { easing: 'ease-in' }).done.then(() => { if (!call) $('call').hidden = true; }); return; }
  $('call').hidden = false; $('call').className = c.kind; $('callText').textContent = c.text; $('callSub').textContent = c.sub || ''; $('callSub').hidden = !c.sub; $('callYes').hidden = !c.yes; $('callYes').textContent = c.yes || ''; $('callNo').hidden = c.kind === 'note';
  $('callNo').setAttribute('aria-label', c.kind === 'in' ? 'Ablehnen' : 'Abbrechen'); if (old?.id !== c.id || !c.id) move($('call'), [{ opacity: 0, transform: 'translateY(-90px) scale(.92)' }, { opacity: 1, transform: 'none' }], 560, { easing: SPRING });
}
function toast(text) { const keep = call?.kind === 'in' || call?.kind === 'out'; if (keep) return; ring({ kind: 'note', text }); toastT = setTimeout(() => { if (call?.kind === 'note') ring(null); }, 2800); }
$('callNo').onclick = () => { if (!call) return; send({ op: 'leave', id: call.id }); ring(null); };
$('callYes').onclick = () => { if (!call) return; if (call.kind === 'in') { if (!send({ op: 'accept', id: call.id })) toast('Gerade keine Verbindung'); else $('callYes').hidden = true; } else tellFriend('Ich fordere dich in Globle heraus! Öffne die App, dann geht es los:'); };
async function tellFriend(text, link = 'https://4jdhs57rrk-source.github.io/weltwissen/') {
  if (navigator.share) { try { await navigator.share({ text: `${text} ${link}` }); } catch {} return; }
  try { await navigator.clipboard.writeText(`${text} ${link}`); say('Nachricht kopiert.'); toast('Nachricht kopiert'); } catch { say(`${text} ${link}`); }
}

// Freunde-Bildschirm
function palScreen() { screen('pals', () => { run = null; G.spin = false; say(''); friends(); $('palBody').scrollTop = 0; rise([$('pals').querySelector('header'), ...$('palBody').children], 45); }); connect(); }
$('cup').onclick = palScreen; $('palBack').onclick = goHome;
const total = d => CAT.slice(0, 5).reduce((n, k) => n + (d?.[k] || 0), 0);
const points = (x, k) => k === 'g' ? total(x.data) : k === 'v' ? x.wins : x.data?.[k] || 0;
function friends() {
  const ok = WEB && save.pal?.on && club; $('palWeb').hidden = WEB; $('palNew').hidden = !WEB || !!save.pal?.on; $('palAdd').hidden = $('palMe').hidden = !ok; net();
  $('palAsks').innerHTML = ''; $('palRank').hidden = !ok || !club.friends.length; if (!ok) return;
  $('myCode').textContent = club.code;
  for (const a of club.asks) { const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<div>${esc(a.name)}<small>möchte dein Freund sein</small></div><button class="round" aria-label="Ablehnen"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><button class="big">Annehmen</button>`;
    const [n, y] = d.querySelectorAll('button'); n.onclick = () => send({ op: 'no', code: a.code }); y.onclick = () => { send({ op: 'yes', code: a.code }); SND.ok(); }; $('palAsks').append(d); }
  if (!club.friends.length) return;
  const all = [{ name: 'Du', me: true, data: mine(), wins: club.wins }, ...club.friends], best = k => { const m = Math.max(...all.map(x => points(x, k))); return m ? all.filter(x => points(x, k) === m) : []; };
  const lead = k => { const b = best(k); return !b.length ? 'noch offen' : b.length > 1 ? 'Gleichstand' : b[0].name; };
  $('tiles').innerHTML = ['g', ...CAT].map(k => `<button data-k="${k}" aria-pressed="${k === tile}">${svg(k)}<span>${catName(k)}<small>${esc(lead(k))}</small></span></button>`).join('');
  for (const b of $('tiles').children) b.onclick = () => { if (tile === b.dataset.k) return; tile = b.dataset.k; friends(); rise($('table').children, 40, 14); };
  const L = [...all].sort((a, b) => points(b, tile) - points(a, tile)), max = points(L[0], tile) || 1, unit = tile === 'v' ? 'gewonnen' : 'gekonnt';
  $('table').innerHTML = L.map(x => { const n = points(x, tile), r = L.findIndex(y => points(y, tile) === n) + 1;
    return `<li class="${x.me === true ? 'me' : ''}"><i class="rk r${n ? r : 0}">${r}</i><div>${esc(x.name)}${x.live ? '<u aria-label="online"></u>' : ''}<small>${n} ${unit}</small><s style="width:${n / max * 100}%"></s></div>${x.me === true ? '' : `<button class="plain" data-c="${x.code}">${svg('v')}Battle</button>`}</li>`; }).join('');
  for (const b of $('table').querySelectorAll('button')) b.onclick = () => duelSheet(club.friends.find(f => f.code === b.dataset.c));
}
$('palNew').onsubmit = e => { e.preventDefault(); const n = $('palName').value.replace(/\s+/g, ' ').trim(); if (!n) return shake($('palName')); $('palName').blur(); say('');
  if (save.pal?.on) { send({ op: 'me', name: n }); $('palNew').hidden = true; $('palAdd').hidden = $('palMe').hidden = false; return; } joining = n; save.pal = null; hang(); connect(); };
$('addForm').onsubmit = e => { e.preventDefault(); const c = $('addCode').value.trim(); $('addCode').blur(); if (!/^\d{4}$/.test(c)) { say('Der Code hat vier Ziffern.', true); return shake($('addForm')); } if (!send({ op: 'ask', code: c })) say('Gerade keine Verbindung.', true); };
$('addCode').oninput = () => { $('addCode').value = $('addCode').value.replace(/\D/g, ''); };
for (const i of ['palName', 'addCode']) $(i).addEventListener('blur', () => scrollTo(0, 0));
$('shareCode').onclick = () => tellFriend(`Spiel mit mir Globle! Mein Freundescode ist ${club.code}.`, `https://4jdhs57rrk-source.github.io/weltwissen/?code=${club.code}`);
$('rename').onclick = () => { $('palNew').hidden = false; $('palAdd').hidden = $('palMe').hidden = true; $('palName').value = club.name; $('palNew').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('palName').focus(); };
// Zweimal tippen statt Nachfrage
function sure(b, text, f) { const old = b.textContent; if (b.dataset.sure) { delete b.dataset.sure; b.textContent = old; return f(); } b.dataset.sure = 1; b.textContent = text; shake(b); setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = old; } }, 3500); }
$('quitPals').onclick = () => sure($('quitPals'), 'Freunde löschen?', () => { $('quitPals').textContent = 'Abmelden'; send({ op: 'delete' }); });

function duelSheet(f, open = true) {
  foe = f; const c = cfg(); part('duel'); $('shTitle').textContent = f.name; $('shSub').textContent = f.me || f.foe ? `Battles bisher: du ${f.me}, ${f.name} ${f.foe}` : 'Euer erstes Battle'; if (open) sheet();
  const again = () => duelSheet(foe, false);
  choose('dRule', [['t', 'Wer schneller ist'], ['w', 'Wer mehr weiß']], 'vr', again); choose('dDiff', [[0, 'Leicht'], [1, 'Mittel']], 'vd', again);
  choose('dMode', ['x', ...MODE.map(m => m[0])].map(m => [m, svg(m).replace('<svg', `<svg role="img" aria-label="${catName(m)}"`)]), 'vm', again);
  $('dDesc').innerHTML = `<b>${catName(c.vm)}, 10 Fragen</b>${c.vr === 't' ? 'Der Punkt geht an den, der zuerst richtig liegt.' : 'Jede richtige Antwort zählt. Bei Gleichstand gewinnt der Schnellere.'}<span><i class="coin"></i>20 Coins für den Sieg, verlieren kostet nichts</span>`;
  delete $('dDrop').dataset.sure; $('dDrop').textContent = 'Freund entfernen';
}
$('dDrop').onclick = () => sure($('dDrop'), 'Wirklich entfernen?', () => { send({ op: 'drop', code: foe.code }); shut(); });
$('dGo').onclick = () => { shut(); challenge(foe.code); };
// Beide bekommen dieselben Fragen mit denselben Antworten
function challenge(code) {
  const { vr, vm, vd } = cfg(), all = shuffle('fpocn'), used = new Set(), qs = [];
  for (let i = 0; i < 10; i++) { const m = vm === 'x' ? all[i % 5] : vm, c = { r: 'w', m, d: vd, k: 'a' }, p = shuffle(pool(c)).find(x => !used.has(x.id)); used.add(p.id); qs.push([m, p.id, m === 'p' || m === 'n' ? null : shuffle([p, ...others(p, c)]).map(x => x.id)]); }
  cfg().vc = code; if (!send({ op: 'invite', code, rule: vr, m: vm, qs })) toast('Gerade keine Verbindung');
}

// Battle
const secs = m => m.in > 0 ? Math.ceil((m.in - 500) / 1000) : 0;
let countT = [];
function begin(m) {
  ring(null); shut(); clearTimeout(auto); clearTimeout(hush); countT.forEach(clearTimeout); countT = [];
  const back = run?.vs?.id === m.id && !run.vs.over;
  run = { c: { r: 'w', d: 1, m: 'f', k: 'a', n: m.n }, vs: { id: m.id, foe: m.foe, rule: m.rule, m: m.m, sc: m.sc }, q: Array(m.n).fill(null), i: 0, res: m.log.map(([, p, a, b]) => ({ p: BY.get(p), ok: a, foe: b, t: 0 })), tries: [], done: true };
  if (back || !m.in) { $('count').hidden = true; score(); return; }
  const [p, h, b] = $('count').children; p.textContent = rules(m); h.textContent = `Du gegen ${m.foe.name}`; b.textContent = ''; $('count').hidden = false; move($('count'), [{ opacity: 0 }, { opacity: 1 }], 260); rise([p, h], 90, 40);
  const n = Math.min(3, secs(m)); for (let i = 0; i < n; i++) countT.push(setTimeout(() => { b.textContent = n - i; move(b, [{ opacity: 0, transform: 'scale(2.2)' }, { opacity: 1, transform: 'none' }], 420, { easing: SPRING }); SND.tip(); }, m.in - (n - i) * 1000));
}
function score(k) { const V = run.vs; $('vsA').textContent = V.sc[0]; $('vsB').textContent = V.sc[1]; $('vsFoe').textContent = V.foe.name; if (k !== undefined) pop($(k ? 'vsB' : 'vsA')); }
async function quest(m) {
  const r = run; if (r?.vs?.id !== m.id || !BY.get(m.p)) return; const t0 = performance.now();
  r.i = m.i; r.q[m.i] = BY.get(m.p); r.c.m = m.m; r.c.d = 1; r.opts = m.o; r.vs.shown = false;
  const show = () => { if (run !== r || r.i !== m.i) return; $('vsMe').className = $('vsFoe').className = ''; score(); question(); const left = Math.max(0, m.ms - (performance.now() - t0));
    r.clock = $('bar').firstElementChild.animate([{ width: m.ms / m.full * 100 + '%' }, { width: 0 }], { duration: left, fill: 'both' }); };
  if (shown !== 'play') { G.spin = false; await screen('play', () => { G.mount($('playStage')); show(); }); }
  else { const out = [$('ask'), $('pic'), $('opts'), $('foot')].filter(e => !e.hidden).map(e => move(e, [{ opacity: 1 }, { opacity: 0 }], 130, { easing: 'ease-in', fill: 'both' })); await Promise.all(out.map(a => a.done)); out.forEach(a => a.cancel()); show(); }
  if (!$('count').hidden) move($('count'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.15)' }], 240).done.then(() => { $('count').hidden = true; });
}
function lock(id) { // eigene Antwort abgeben
  const { p, vs, i } = run, ok = id === p.id; if (run.done) return; run.done = true; send({ op: 'ans', id: vs.id, i, a: id }); $('vsMe').className = 'set';
  for (const b of $('opts').children) if (b.dataset.id === id) { b.className = ok ? 'ok' : 'no'; (ok ? pulse : shake)(b); } $('opts').className = 'done';
  if (!ok) SND.no(); if ($('vsFoe').className !== 'set') $('askSmall').textContent = `${ok ? 'Richtig' : 'Leider falsch'}. ${vs.foe.name} überlegt noch …`;
}
function judge(m) {
  const r = run; if (r?.vs?.id !== m.id || r.i !== m.i || !r.p || r.vs.shown || r.p !== r.q[m.i]) { if (r?.vs?.id === m.id) { r.vs.sc = m.sc; r.res[m.i] ??= { p: r.q[m.i], ok: m.me, foe: m.foe, t: 0 }; } return; }
  const { p, c, vs } = r, name = vs.foe.name; r.done = true; vs.shown = true; r.clock?.pause(); clearTimeout(hush);
  r.res[m.i] = { p, ok: m.me, foe: m.foe, t: 0 }; const old = vs.sc; vs.sc = m.sc; score(m.sc[0] > old[0] ? 0 : m.sc[1] > old[1] ? 1 : undefined);
  if (G.scene.blind) { G.scene.blind = false; G.scene.open = performance.now(); G.ask(); }
  for (const b of $('opts').children) if (b.dataset.id === p.id) { b.className = 'ok'; pulse(b); } $('opts').className = 'done';
  if (!$('playStage').hidden) { const s = G.scene; (s.label ??= new Map()).clear(); s.fill.set(p.id, m.me ? G.c.ok : G.c.sun); s.label.set(p.id, p.n); if (c.m !== 'c' && !m.me) G.goTo(p.id, Math.max(3, Math.min(G.k, 9))); G.ping(p.id, m.me ? G.c.ok : G.c.sun); G.ask(); }
  if (m.me) SND.ok(); else SND.near(m.foe ? 0 : .3);
  const t = vs.rule === 't' ? (m.me ? 'Punkt für dich' : m.foe ? `${name} war schneller` : 'Keiner lag richtig') : m.me && m.foe ? 'Beide richtig' : m.me ? 'Nur du lagst richtig' : m.foe ? `Nur ${name} lag richtig` : 'Keiner lag richtig';
  $('askSmall').textContent = c.m === 'c' ? 'Wie heißt die Hauptstadt?' : ''; $('foot').hidden = $('msg').hidden = false; $('next').hidden = $('giveup').hidden = $('tip').hidden = true;
  $('msg').innerHTML = `<b class="${m.me ? 'g' : m.foe ? 'r' : ''}">${esc(t)}</b><span>${esc(c.m === 'c' ? p.c : p.n)}</span>`; rise([$('msg')], 0, 16);
}
function finale(m) {
  const r = run; if (r?.vs?.id !== m.id || r.vs.over) return; const V = r.vs; V.over = true; V.sc = m.sc; r.clock?.cancel(); countT.forEach(clearTimeout); $('count').hidden = true; clearTimeout(auto); clearTimeout(hush);
  screen('end', () => {
    G.mount($('endStage'), true, .84); const n = r.q.length, res = r.res.filter(x => x?.p), q = m.sc[0] / n, arc = $('ring').lastElementChild;
    $('score').textContent = `${m.sc[0]} : ${m.sc[1]}`; arc.style.opacity = q ? 1 : 0; arc.style.strokeDasharray = `${q * 100} 200`; move(arc, [{ strokeDasharray: '0 200' }, { strokeDasharray: `${q * 100} 200` }], 1200, { delay: 150 });
    const t = s => s.toLocaleString('de', { minimumFractionDigits: 1 });
    $('scoreText').textContent = m.left ? (m.win > 0 ? `${V.foe.name} ist weg, du gewinnst` : 'Du warst zu lange weg') : m.win > 0 ? `Du hast gegen ${V.foe.name} gewonnen${m.tie ? `, weil du schneller warst (${t(m.s[0])} statt ${t(m.s[1])} Sekunden)` : ''}` : m.win < 0 ? `${V.foe.name} hat gewonnen${m.tie ? `, war aber nur schneller (${t(m.s[1])} statt ${t(m.s[0])} Sekunden)` : ''}` : 'Unentschieden';
    $('gain').hidden = !m.n; $('gain').innerHTML = `<i class="coin"></i>+${m.n}`; if (m.n) { pop($('gain'), { delay: 700 }); setTimeout(SND.coin, 750); }
    $('list').innerHTML = res.map(({ p, ok, foe }) => `<li>${p.k ? svg('n') : `<img src="${flagUrl(p.id)}" alt="">`}<div>${esc(p.n)}<small>${esc(p.k ? KIND[p.k][1] : p.c)}</small></div><span style="color:var(--${ok ? 'ok' : foe ? 'no' : 'mute'})">${ok && foe ? 'Beide' : ok ? 'Du' : foe ? esc(V.foe.name) : 'Keiner'}</span></li>`).join(''); $('list').scrollTop = 0;
    const f = club?.friends.find(x => x.code === V.foe.code); $('retry').hidden = !f; $('retry').textContent = 'Revanche'; $('retry').onclick = () => { if (V.m !== undefined) { cfg().vr = V.rule; cfg().vm = V.m; } challenge(V.foe.code); };
    $('again').hidden = true; $('back').textContent = 'Zu den Freunden';
    G.show({ fill: new Map(res.filter(x => !x.p.k).map(x => [x.p.id, x.ok ? G.c.ok : G.c.no])) }); G.spin = true; look('w'); SND.end(m.win > 0 ? 1 : m.win < 0 ? .2 : .5);
    pop($('endStage')); rise([$('sum'), ...[...$('list').children].slice(0, 9), $('acts')], 50, 24, 120); if (m.win > 0) setTimeout(() => confetti(), 350);
  });
}
const give = () => { const V = run.vs; if (V.sure) { V.over = true; send({ op: 'leave', id: V.id }); run.clock?.cancel(); palScreen(); return; } V.sure = true; shake($('quit')); $('askSmall').textContent = 'Zum Aufgeben noch einmal tippen'; setTimeout(() => { V.sure = false; }, 3000); };

// ---- Die Seite selbst lässt sich nicht zoomen, nur die Karte ----
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
// iOS schiebt die Seite beim Tippen hoch und lässt sie manchmal dort stehen
$('guess').addEventListener('blur', () => scrollTo(0, 0));

// ---- Startanimation: Kugel, Umlaufbahn, Kontinente, Name, dann gleitet alles an seinen Platz ----
function title() { const h = $('home').querySelector('h1'); h.innerHTML = [...'Globle'].map(l => `<span>${l}</span>`).join(''); return h; }
async function intro() {
  const h = title(), L = $('load'), v = REG.find(x => x[0] === cfg().r); home();
  if (CALM) { look(); L.hidden = true; if (stale) { stale = false; home(); } return; }
  const wait = ms => new Promise(r => { const t = setTimeout(r, ms); skip.push(() => { clearTimeout(t); r(); }); }), skip = []; let fast = false;
  L.onclick = () => { fast = true; skip.splice(0).forEach(f => f()); };
  const ui = [$('coins'), $('info'), $('regions'), ...$('modes').children]; ui.forEach(e => e.style.opacity = 0); h.style.opacity = 0;
  // Der echte Globus übernimmt genau dort, wo die Ladekugel steht
  const st = $('homeStage'), a = st.getBoundingClientRect(), b = $('ball').getBoundingClientRect(), size = G.R * 2;
  const pos = (s, dy = 0) => `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2 + dy}px) scale(${s})`, from = pos(190 / size), mid = pos(204 / size);
  G.spin = false; G.k = 1; G.lat = 8; G.lon = v[2] + 560; G.landA = 0; st.style.transform = from; st.style.zIndex = 7; st.style.position = 'relative';
  G.fly = { a: [G.lon, 8, 1], b: [v[2], 22, 1], d: -560, ms: 2300 }; G.fly.ease = 'out'; G.ask();
  const t0 = performance.now(), land = t => { G.landA = Math.max(0, Math.min(1, (t - t0 - 120) / 650)); if (G.landA < 1) requestAnimationFrame(land); }; requestAnimationFrame(land);
  $('ball').style.visibility = 'hidden'; const ring = L.querySelector('svg');
  const grow = st.animate([{ transform: from }, { transform: mid }], { duration: 900, easing: SPRING, fill: 'both' });
  await wait(420); // Umlaufbahn schließt sich und löst sich als Welle auf
  ring.querySelector('circle').animate([{ strokeDasharray: '22 78' }, { strokeDasharray: '100 0' }], { duration: 420, easing: 'ease-in-out', fill: 'both' });
  await wait(400);
  ring.animate([{ scale: 1, opacity: 1 }, { scale: 2.6, opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' });
  // Buchstaben springen einzeln unter dem Globus hoch
  const hb = h.getBoundingClientRect(), wide = h.lastChild.getBoundingClientRect().right - hb.left, s = Math.min(2, (innerWidth - 48) / wide), big = `translate(${innerWidth / 2 - hb.left - wide * s / 2}px,${b.bottom + 34 - hb.top}px) scale(${s})`;
  h.style.cssText = `position:relative;z-index:8;transform-origin:0 0;transform:${big}`;
  [...h.children].forEach((l, i) => move(l, [{ opacity: 0, transform: 'translateY(34px) rotate(8deg) scale(.5)' }, { opacity: 1, transform: 'none' }], 560, { easing: SPRING, delay: i * 42 }));
  await wait(1150);
  L.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'both' });
  const o = { duration: fast ? 380 : 850, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'both' };
  grow.cancel(); st.style.transform = ''; h.style.transform = ''; h.style.transformOrigin = '0 0';
  st.animate([{ transform: mid }, { transform: 'none' }], { ...o, fill: 'none' }); const last = h.animate([{ transform: big }, { transform: 'none' }], { ...o, fill: 'none' });
  G.landA = 1; look(cfg().r, 1300);
  ui.forEach(e => e.style.opacity = ''); rise(ui, 60, 36, fast ? 60 : 380);
  await last.finished.catch(() => {}); L.hidden = true; h.style.cssText = ''; st.style.zIndex = ''; if (stale) { stale = false; home(); } G.spin = cfg().r === 'w'; G.ask();
}

// ---- Laden ----
(async () => {
  const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); };
  const [map, places, flags, nature] = await Promise.all(['map', 'places', 'flags', 'nature'].map(f => get(f + '.json')));
  P = places; N = nature.items; BY = new Map([...P, ...N].map(p => [p.id, p])); FLAG = flags; G = new Globe(map, nature); dress(); FX.onRun = on => { G.slow = on; if (!on) { G.pace = 0; G.ask(); } };
  // Laufende Runde überlebt ein Neuladen nach einem Update
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => run && shown === 'play' && !run.day && !run.vs ? { c: run.c, ms: run.ms, won: run.won, drill: run.drill, q: run.q.map(p => p.id), i: run.i + (run.done ? 1 : 0), res: run.res.map(r => [r.p.id, r.ok, r.t]) } : {});
  const boot = d => {
    const q = d?.q?.map(i => BY.get(i)).filter(Boolean);
    if (q?.length && d.i < q.length) { $('load').hidden = true; for (const s of ['home', 'play']) $(s).hidden = s !== 'play'; shown = 'play'; title(); save.cfg = { ...save.cfg, ...d.c }; run = { c: { ...d.c }, ms: d.ms, won: d.won, drill: d.drill, q, i: d.i, res: d.res.map(([i, ok, t]) => ({ p: BY.get(i), ok, t })) }; G.mount($('playStage')); question(); look(); } else intro();
  };
  await document.fonts?.load('900 30px Nunito').catch(() => {});
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
  document.fonts?.ready.then(() => G.ask()); link().catch(() => {});
  const code = new URLSearchParams(location.search).get('code'); if (/^\d{4}$/.test(code || '')) { history.replaceState(null, '', location.pathname); $('addCode').value = code; const go = () => $('load').hidden ? palScreen() : setTimeout(go, 200); go(); }
  connect();
})().catch(e => { console.error(e); $('loadText').textContent = 'Die Karten konnten nicht geladen werden. Bitte die Seite neu öffnen.'; });
// Offline-Modus nur in der eigenständigen Web-App
if (top === self && 'serviceWorker' in navigator && /github\.io$|^localhost$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
