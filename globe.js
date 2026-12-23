// Besondere Oberflächen: Krater, Wolkenbänder, Plutos Herz, Ringe, Monde und Lufthülle
const PLANET = (() => {
  let a = 7; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  const spots = (n, min, max) => Array.from({ length: n }, () => ({ at: [rnd() * 360 - 180, Math.asin(rnd() * 2 - 1) * 57.3], r: min + (max - min) * rnd() ** 2.5 })).map(s => ({ ...s, shape: d3.geoCircle().center(s.at).radius(s.r).precision(15)() }));
  const bands = list => list.map(([lat, w, col]) => { const edge = (h, d) => Array.from({ length: 73 }, (_, i) => { const l = d * (i % 72 * 5 - 180); return [l, h + Math.sin(l / 57.29578 * 3 + lat) * 1.6]; }); return { col, shape: { type: 'Polygon', coordinates: [edge(lat + w / 2, 1), edge(lat - w / 2, -1)] } }; });
  const heart = (lon, lat, s) => ({ type: 'Polygon', coordinates: [Array.from({ length: 41 }, (_, i) => { const t = i / 40 * 6.283185; return [lon + s * 16 * Math.sin(t) ** 3, lat + s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })] });
  return {
    mond: { craters: spots(64, 1.5, 11), air: '#aeb6c4', fit: .93 }, venus: { bands: bands([[-55, 9, '#ffd99a40'], [-28, 13, '#8a3f0f38'], [-5, 10, '#ffd99a45'], [20, 12, '#8a3f0f30'], [45, 10, '#ffd99a40'], [68, 8, '#8a3f0f38']]), air: '#ffb458', fit: .9 },
    neptun: { bands: bands([[-60, 10, '#0d2f9a50'], [-32, 7, '#8fc3ff40'], [-8, 12, '#0d2f9a40'], [24, 6, '#8fc3ff45'], [50, 10, '#0d2f9a50']]), storm: d3.geoCircle().center([-28, -22]).radius(9)(), air: '#5f9bff', fit: .9 },
    pluto: { craters: spots(40, 1.5, 7), hearts: [heart(-14, -24, .85), heart(-140, 2, 1.7), heart(75, -28, .9)], air: '#8fbcff', fit: .9 },
    saturn: { bands: bands([[-62, 9, '#8a5a2440'], [-38, 8, '#ffe6b455'], [-14, 10, '#8a5a2433'], [10, 7, '#ffe6b455'], [32, 9, '#8a5a2433'], [58, 10, '#ffe6b450']]), ring: true, fit: .72 },
    alien: { craters: spots(70, .6, 2.6), glow: ['#3dffb4', '#ff5cf0', '#53d8ff'], air: '#9a5cff', air2: '#3dffb4', moons: [[1.17, .055, 1, '#ff8ad8', .35], [1.24, .032, -1.7, '#7dffd0', -.5]], fit: .8 } };
})();
// Drehbarer Globus auf Canvas. Zeichnet Länder (zwei Detailstufen) und optional Bundesländer.
class Globe {
  constructor(map, nature) {
    this.map = map; this.hi = this.prep(map.hi); this.lo = this.prep(map.lo); this.states = this.prep(map.states);
    this.by = new Map([...this.hi, ...this.states].map(f => [f.id, f]));
    this.natal(nature);
    this.lon = 10; this.lat = 25; this.k = 1; this.roll = 0; this.spin = false; this.fit = .96; this.landA = 1; this.seen = new Map(); this.pings = []; this.v = null;
    this.scene = {};
    this.cv = document.createElement('canvas'); this.cx = this.cv.getContext('2d');
    this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', 'Globus');
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(this.cv);
    this.colors(); this.bind();
    const again = () => { this.colors(); this.ask(); };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
    this.mo = new MutationObserver(again); this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-style', 'data-globe'] });
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  // Schwerpunkt und Größe je Land: für Ausblenden, Marker und Kameraflug
  prep(topo) {
    return topojson.feature(topo, topo.objects.c).features.map(f => {
      let polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const real = polys.filter(c => d3.geoArea({ type: 'Polygon', coordinates: c }) > 0); // entartete Ringe weglassen
      f.flat = !real.length; if (!f.flat) { polys = real; f.geometry = { type: 'MultiPolygon', coordinates: real }; }
      const areas = polys.map(c => d3.geoArea({ type: 'Polygon', coordinates: c }));
      const i = areas.indexOf(Math.max(...areas));
      f.polys = polys; f.areas = areas; f.main = i; f.area = areas.reduce((a, b) => a + b, 0);
      f.mid = d3.geoCentroid({ type: 'Polygon', coordinates: polys[i] });
      const far = c => c[0].reduce((m, p) => Math.max(m, d3.geoDistance(p, f.mid)), 0);
      f.mainR = far(polys[i]); f.r = Math.max(...polys.map(far));
      return f;
    });
  }
  // Landmassen ohne Ländergrenzen, für den Umriss-Modus
  mass(k) {
    return (this.masses ??= {})[k] ??= topojson.merge(this.map[k], this.map[k].objects.c.geometries).coordinates.map(c => {
      const geometry = { type: 'Polygon', coordinates: c }, area = d3.geoArea(geometry), mid = d3.geoCentroid(geometry);
      return { geometry, area, mid, r: c[0].reduce((m, p) => Math.max(m, d3.geoDistance(p, mid)), 0) };
    }).filter(f => f.area > 0 && f.area < 7);
  }
  // Flüsse (Linien), Gebirge und Meere (Flächen)
  natal(n) {
    this.nat = new Map();
    for (const t of [n.lines, n.polys]) for (const f of topojson.feature(t, t.objects.c).features) {
      const c = f.geometry.coordinates; f.line = f.geometry.type === 'MultiLineString'; f.kind = f.id[2]; f.area = 1;
      if (f.line) { const l = c.reduce((a, b) => b.length > a.length ? b : a); f.mid = l[l.length >> 1]; f.size = 0; }
      else { const a = c.map(p => d3.geoArea({ type: 'Polygon', coordinates: p })), i = a.indexOf(Math.max(...a)); f.mid = d3.geoCentroid({ type: 'Polygon', coordinates: c[i] }); f.size = a[i]; }
      f.mid = { 'n-s-sudpolarmeer': [0, -65], 'n-s-magellanstrasse': [-70.9, -53.6] }[f.id] || f.mid; // Schwerpunkt läge an Land
      f.r = f.mainR = Math.max(...c.flatMap(p => f.line ? p : p[0]).map(p => d3.geoDistance(p, f.mid)));
      this.nat.set(f.id, f); this.by.set(f.id, f);
    }
  }
  // Alle Flüsse, Gebirge oder Meere unter dem Finger, das passendste zuerst
  hitNat(px, py) {
    const p = this.proj(), g = p.invert([px, py]), out = [], mid = [this.lon, this.lat];
    if (!g || Math.hypot(px - this.w / 2, py - this.h / 2) > this.R * this.k) return out;
    for (const id of this.scene.nat.ids) {
      const f = this.nat.get(id); let d = 99;
      if (d3.geoDistance(f.mid, g) > f.r + 30 / (this.R * this.k)) continue;
      const edge = lines => { for (const l of lines) { let a = null; for (const q of l) { if (d3.geoDistance(q, mid) > 1.5) { a = null; continue; } const b = p(q); if (a) { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1))); d = Math.min(d, Math.hypot(a[0] + t * vx - px, a[1] + t * vy - py)); } a = b; } } };
      if (f.line) edge(f.geometry.coordinates); else if (d3.geoContains(f, g)) d = 0; else if (f.kind === 'b' || f.size < .01) edge(f.geometry.coordinates.map(c => c[0]));
      if (d < (f.line ? 22 : 12)) out.push([id, d, f.size]);
    }
    out.sort((a, b) => a[1] - b[1] || a[2] - b[2]); const best = out[0]?.[1];
    return out.filter(o => o[1] <= best + 5).map(o => o[0]);
  }
  colors() {
    const p = document.createElement('i'); document.body.append(p); this.c = {};
    const as = { sun: 'mark', ok: 'gok', no: 'gno' }; // eigene Signalfarben je Globus
    for (const n of ['sea', 'land', 'dim', 'edge', 'sun', 'ok', 'no', 'ink', 'bg', 'river', 'rock']) { p.style.color = `var(--${as[n] || n})`; this.c[n] = getComputedStyle(p).color; }
    p.remove(); this.ex = PLANET[document.documentElement.dataset.globe] || {};
  }
  show3() { return this.lens && this.fit > .9; } // Ringe und Monde nur im Menü und Shop, nicht um den Ergebnisring
  // lens: Karte bleibt rund, auch wenn sie vergrößert ist (Menü und Ergebnis)
  mount(el, lens = false, fit = .96) { clearTimeout(this.back); this.hold = false; el.prepend(this.cv); this.lens = lens; this.fit = fit; this.size(); }
  ping(id, color) { if (!this.calm) { this.pings.push({ id, color, t0: performance.now() }); this.ask(); } }
  size() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2.5);
    this.w = w; this.h = h; this.R = Math.min(w, h) / 2 * this.fit * (this.show3() && this.ex.fit || 1);
    this.cv.width = w * d; this.cv.height = h * d; this.cx.setTransform(d, 0, 0, d, 0, 0); this.draw();
  }
  show(scene) { this.scene = scene; if (!scene.keep) this.seen.clear(); this.ask(); }
  // Zwei Sekunden nach dem Loslassen sanft in die Ausgangslage zurück. Wer im Spiel hineingezoomt hat, behält seinen Ausschnitt.
  settle() {
    clearTimeout(this.back); if (!this.rest) return; this.hold = true; this.pace = 0;
    this.back = setTimeout(() => { if (this.ptr.size || this.fly) return; const [lon, lat, k] = this.rest; this.hold = false;
      if (!this.lens && this.k > k * 1.15) return;
      const to = this.spin ? this.lon : lon, far = d3.geoDistance([this.lon, this.lat], [to, lat]) + Math.abs(this.roll) / 57.3 + Math.abs(Math.log(this.k / k)); if (far < .002) return this.ask();
      this.go(to, lat, k, Math.min(2400, 1300 + far * 600)); }, 2000);
  }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(t => { this.raf = 0; this.tick(t); this.draw(); }); }
  tick(t) {
    if (this.fly) {
      const f = this.fly; f.t0 ??= t; const u = Math.min(1, (t - f.t0) / f.ms), e = f.ease ? 1 - (1 - u) ** 3 : u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      this.lon = f.a[0] + f.d * e; this.lat = f.a[1] + (f.b[1] - f.a[1]) * e; this.roll = (f.a[3] || 0) * (1 - e); this.k = Math.exp(Math.log(f.a[2]) + (Math.log(f.b[2]) - Math.log(f.a[2])) * e);
      if (u < 1) this.ask(); else { this.fly = null; this.ask(); }
    } else if (this.v && !this.ptr.size) { // nach dem Loslassen ausrollen
      const dt = Math.min(40, t - (this.lt || t)), f = Math.exp(-dt / 260); this.turn(this.v[0] * dt, this.v[1] * dt); this.v = [this.v[0] * f, this.v[1] * f];
      if (Math.hypot(...this.v) < .015) this.v = null; this.ask();
    } else if (this.spin && !this.hold && !this.slow && // während Konfetti fliegt, ruht die Drehung
      !this.ptr.size && !this.calm && !document.hidden) { // nach Osten wie die echte Erde, sanft anlaufend
      const dt = Math.min(60, t - (this.lt || t)); this.pace = Math.min(1, (this.pace || 0) + dt / 1500); this.lon -= dt * .006 * this.pace; this.ask(); }
    this.lt = t;
  }
  go(lon, lat, k, ms = 900, stay = false) {
    k = Math.min(60, Math.max(.9, k)); if (!stay) this.rest = [lon, lat, k];
    if (this.calm) { this.lon = lon; this.lat = lat; this.k = k; if (!stay) this.roll = 0; return this.ask(); }
    const d = ((lon - this.lon) % 360 + 540) % 360 - 180;
    this.fly = { a: [this.lon, this.lat, this.k, this.roll], b: [lon, lat, k], d, ms }; this.v = null; this.ask();
  }
  goTo(id, max = 9) { const f = this.by.get(id); this.go(f.mid[0], f.mid[1], Math.min(max, Math.max(1, .42 / Math.sin(Math.min(1.5, Math.max(f.mainR, .012)))))); }
  zoom(m) { const f = this.fly; this.go(f ? f.b[0] : this.lon, f ? f.b[1] : this.lat, (f ? f.b[2] : this.k) * m, 900, true); this.settle(); }
  proj() {
    const s = this.R * this.k, vis = Math.asin(Math.min(1, Math.hypot(this.w, this.h) / 2 / s));
    this.vis = vis;
    return d3.geoOrthographic().rotate([-this.lon, -this.lat, this.roll]).scale(s).translate([this.w / 2, this.h / 2]).precision(0)
      .clipAngle(Math.min(90, vis * 57.3 + .5) - 1e-3);
  }
  draw() {
    if (!this.w) return;
    const { cx: x, c, scene: s } = this, p = this.proj(), path = d3.geoPath(p, x), mid = [this.lon, this.lat], S = this.R * this.k;
    x.clearRect(0, 0, this.w, this.h);
    const X = this.w / 2, Y = this.h / 2, now = performance.now(), ease = u => 1 - (1 - u) ** 3; let busy = false;
    this.around(X, Y, S, false); x.save();
    if (this.lens) { x.beginPath(); x.arc(X, Y, this.R, 0, 7); x.clip(); }
    x.beginPath(); x.arc(X, Y, S, 0, 7); x.fillStyle = c.sea; x.fill(); this.surface(X, Y, S, path); x.globalAlpha = this.landA;
    const moving = this.fly || this.v || this.ptr.size || this.spin;
    const set = this.k > (moving ? 3 : 1.9) ? this.hi : this.lo;
    x.lineJoin = 'round';
    // Neue Farben blenden weich ein
    const age = (id, col) => { let s = this.seen.get(id); if (!s || s.col !== col) this.seen.set(id, s = { col, t0: now }); const u = this.calm ? 1 : Math.min(1, (now - s.t0) / 420); if (u < 1) busy = true; return ease(u); };
    // Umriss-Modus: noch nicht getippte Länder bleiben unsichtbar (blind) und erscheinen erst nach der Lösung (open)
    const veil = s.blind ? 0 : s.open && !this.calm ? ease(Math.min(1, (now - s.open) / 800)) : 1; if (s.open && veil < 1) busy = true;
    if (veil < 1 && !s.states) { // nur die Kontinente, keine Ländergrenzen
      x.fillStyle = c.land; x.strokeStyle = c.edge; x.lineWidth = Math.min(1.1, .45 + this.k * .1);
      for (const f of this.mass(set === this.hi ? 'hi' : 'lo')) { if (d3.geoDistance(f.mid, mid) > f.r + this.vis + .02) continue; x.beginPath(); path(f.geometry); x.fill(); x.stroke(); }
    }
    const paint = (list, active, states) => {
      const hide = states || !s.states ? veil : 1;
      for (const f of list) {
        if (hide === 0 && !s.fill?.has(f.id)) continue;
        if (f.flat || d3.geoDistance(f.mid, mid) > f.r + this.vis + .02) continue;
        const own = s.fill?.get(f.id);
        x.globalAlpha = this.landA * (s.fill?.has(f.id) ? 1 : hide);
        x.beginPath(); path(f);
        const base = !active || active.has(f.id) ? c.land : c.dim, a = own ? age(f.id, own) : 1;
        if (a < 1 || !own) { x.fillStyle = base; x.fill(); }
        if (own) { x.globalAlpha = a * this.landA; x.fillStyle = own; x.fill(); x.globalAlpha = this.landA; }
        x.lineWidth = states ? 1.4 : Math.min(1.1, .45 + this.k * .1); x.strokeStyle = c.edge; x.stroke();
      }
    };
    const nature = kind => {
      if (!s.nat) return;
      for (const id of s.nat.ids) {
        const f = this.nat.get(id); if (f.kind !== kind || d3.geoDistance(f.mid, mid) > f.r + this.vis + .02) continue;
        const own = s.fill?.get(id), a = own ? age(id, own) : 1; x.beginPath(); path(f);
        if (f.line) { x.lineCap = 'round'; const w = Math.min(5, 1.5 + this.k * .35); if (own) { x.lineWidth = w + 5; x.strokeStyle = c.bg; x.globalAlpha = a; x.stroke(); } x.lineWidth = own ? w + 2 : w; x.strokeStyle = own || c.river; x.stroke(); }
        else if (kind === 'b') { x.globalAlpha = own ? .5 + .4 * a : .5; x.fillStyle = own || c.rock; x.fill(); x.globalAlpha = 1; x.lineWidth = 1.5; x.strokeStyle = own || c.rock; x.stroke(); }
        else { if (own) { x.globalAlpha = .8 * a; x.fillStyle = own; x.fill(); } if (s.nat.lines || own) { x.globalAlpha = .45; x.lineWidth = 1.2; x.strokeStyle = '#fff'; x.stroke(); } }
        x.globalAlpha = 1;
      }
    };
    nature('s'); // Meere liegen unter dem Land, so bleiben die Küsten sauber
    paint(set, s.active, false);
    if (s.states) paint(this.states, null, true);
    x.globalAlpha = 1; nature('b'); nature('r');
    // Kleine Länder bekommen einen Ring, damit man sie sieht und trifft
    for (const id of new Set([...(s.marks || []), ...(!s.plain && s.fill?.keys() || [])])) {
      const f = this.by.get(id); if (!f || f.kind || Math.sqrt(f.area) * S > 9) continue;
      const q = this.spot(f, p); if (!q) continue;
      const own = s.fill?.get(id);
      x.beginPath(); x.arc(q[0], q[1], own ? 8 : 6, 0, 7); x.lineWidth = own ? 3 : 1.8; x.strokeStyle = own || c.land;
      if (own) { x.fillStyle = own; x.globalAlpha = .35; x.fill(); x.globalAlpha = 1; } x.stroke();
    }
    x.globalAlpha = 1;
    // Licht von links oben, dunkler Rand: macht die Scheibe zur Kugel
    const B = this.lens ? this.R : S;
    if (B < Math.hypot(this.w, this.h) * 1.2) {
      const g = x.createRadialGradient(X - B * .35, Y - B * .4, B * .1, X, Y, B);
      g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(.78, 'rgba(4,40,66,.03)'); g.addColorStop(1, 'rgba(4,40,66,.3)');
      x.beginPath(); x.arc(X, Y, B, 0, 7); x.fillStyle = g; x.fill();
    }
    this.pings = this.pings.filter(o => now - o.t0 < 1300);
    for (const o of this.pings) {
      const q = this.spot(this.by.get(o.id), p); busy = true; if (!q) continue;
      for (const lag of [0, 260]) { const u = (now - o.t0 - lag) / 1000; if (u <= 0 || u >= 1) continue; x.beginPath(); x.arc(q[0], q[1], 10 + 70 * ease(u), 0, 7); x.globalAlpha = 1 - u; x.lineWidth = 5 * (1 - u) + 1; x.strokeStyle = o.color; x.stroke(); }
      x.globalAlpha = 1;
    }
    x.restore(); this.around(X, Y, S, true);
    for (const id of this.seen.keys()) if (!s.fill?.has(id)) this.seen.delete(id);
    if (busy) this.ask();
    for (const [id, text] of s.label || []) {
      const f = this.by.get(id), q = f && this.spot(f, p); if (!q) continue;
      x.font = '800 15px Nunito, system-ui, sans-serif'; const w = x.measureText(text).width + 26;
      const lx = Math.max(w / 2 + 6, Math.min(this.w - w / 2 - 6, q[0])), ly = Math.max(20, q[1] - 26);
      x.beginPath(); x.roundRect(lx - w / 2, ly - 16, w, 32, 16); x.fillStyle = c.ink; x.fill();
      x.fillStyle = c.bg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, lx, ly + 1);
    }
  }
  // Oberfläche des Planeten unter dem Land
  surface(X, Y, S, path) {
    const e = this.ex, x = this.cx; if (!e.fit) return;
    for (const b of e.bands || []) { x.beginPath(); path(b.shape); x.fillStyle = b.col; x.fill(); }
    if (e.storm) { x.beginPath(); path(e.storm); x.fillStyle = '#0b2a8c80'; x.fill(); }
    e.craters?.forEach((s, i) => {
      if (d3.geoDistance(s.at, [this.lon, this.lat]) > this.vis + .2) return; x.beginPath(); path(s.shape);
      if (e.glow) { x.globalAlpha = .75; x.fillStyle = e.glow[i % 3]; x.fill(); x.globalAlpha = 1; } else { x.fillStyle = '#0000001f'; x.fill(); x.lineWidth = Math.max(.8, S * .004); x.strokeStyle = '#ffffff30'; x.stroke(); }
    });
    for (const h of e.hearts || []) { x.beginPath(); path(h); x.fillStyle = '#ecd2b8'; x.fill(); }
  }
  // Lufthülle, Ringe und Monde: erst die hintere Hälfte, nach der Kugel die vordere
  around(X, Y, S, front) {
    const e = this.ex, x = this.cx, B = this.lens ? this.R : S; if (!e.fit) return;
    if (!front && e.air && B < Math.hypot(this.w, this.h)) {
      const w = B * (this.show3() && e.moons ? 1.16 : 1.075), g = x.createRadialGradient(X, Y, B * .97, X, Y, w); g.addColorStop(0, (e.air2 || e.air) + 'aa'); g.addColorStop(.4, e.air + '55'); g.addColorStop(1, e.air + '00');
      x.beginPath(); x.arc(X, Y, w, 0, 7); x.fillStyle = g; x.fill();
    }
    if (!this.show3()) return; const now = performance.now(), from = front ? 0 : Math.PI;
    if (e.ring) { x.save(); x.translate(X, Y); x.rotate(-.3); for (const [r, w, col] of [[1.17, .05, '#b58a55b0'], [1.25, .085, '#d9b47ce0'], [1.325, .035, '#a87a45c0']]) { x.beginPath(); x.ellipse(0, 0, r * B, r * B * .26, 0, from, from + Math.PI); x.lineWidth = w * B; x.strokeStyle = col; x.stroke(); } x.restore(); }
    if (e.moons) {
      if (!front) { this.orb = (this.orb || 0) + Math.min(60, now - (this.orbT || now)) / 4200; this.orbT = now; }
      for (const [r, s, v, col, tilt] of e.moons) {
        const a = this.orb * v, z = Math.sin(a); if (z > 0 !== front) continue; const u = Math.cos(a) * r * B, h = z * r * B * .24, q = [X + u * Math.cos(tilt) - h * Math.sin(tilt), Y + u * Math.sin(tilt) + h * Math.cos(tilt)];
        x.beginPath(); x.arc(q[0], q[1], s * B * (1 + z * .15), 0, 7); const g = x.createRadialGradient(q[0] - s * B * .4, q[1] - s * B * .4, 0, q[0], q[1], s * B * 1.2); g.addColorStop(0, '#fff'); g.addColorStop(.5, col); g.addColorStop(1, '#3a1a60'); x.fillStyle = g; x.fill();
      }
    }
  }
  spot(f, p) { return d3.geoDistance(f.mid, [this.lon, this.lat]) < Math.min(1.55, this.vis + .02) ? p(f.mid) : null; }
  hit(px, py) {
    const p = this.proj(), S = this.R * this.k, s = this.scene; let near = null, best = 24;
    for (const id of s.marks || []) {
      const f = this.by.get(id); if (Math.sqrt(f.area) * S > 30) continue;
      const q = this.spot(f, p); if (!q) continue;
      const d = Math.hypot(q[0] - px, q[1] - py); if (d < best) { best = d; near = id; }
    }
    if (Math.hypot(px - this.w / 2, py - this.h / 2) > S) return near;
    const g = p.invert([px, py]);
    const over = (s.states ? this.states : this.hi).find(f => d3.geoDistance(f.mid, g) <= f.r + .01 && d3.geoContains(f, g));
    return near && (best < 12 || !over || !s.marks.has(over.id)) ? near : over ? over.id : near;
  }
  bind() {
    const cv = this.cv, P = this.ptr = new Map(); let moved = 0, multi = false, last = [0, 0, 0];
    const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const turn = this.turn = (dx, dy) => { const w = this.roll / 57.29578, cw = Math.cos(w), sw = Math.sin(w); [dx, dy] = [dx * cw - dy * sw, dy * cw + dx * sw]; const g = 57.3 / (this.R * this.k); this.lon -= dx * g / Math.max(.35, Math.cos(this.lat / 57.3)); this.lat = Math.max(-85, Math.min(85, this.lat + dy * g)); };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); this.fly = this.v = null; clearTimeout(this.back); this.pace = 0; last = [e.timeStamp, 0, 0]; if (P.size === 1) { moved = 0; multi = false; } else multi = true; });
    cv.addEventListener('pointermove', e => {
      const a = P.get(e.pointerId); if (!a) return; const b = at(e), dx = b[0] - a[0], dy = b[1] - a[1];
      if (P.size === 1) { moved += Math.hypot(dx, dy); if (moved > 7 || multi) turn(dx, dy);
        const dt = Math.max(1, e.timeStamp - last[0]); last = [e.timeStamp, last[1] * .6 + dx / dt * .4, last[2] * .6 + dy / dt * .4]; }
      else { const o = [...P].find(([i]) => i !== e.pointerId)[1], d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]); if (d0 > 5) this.k = Math.min(60, Math.max(.9, this.k * d1 / d0)); if (d0 > 30) { let q = (Math.atan2(b[1] - o[1], b[0] - o[0]) - Math.atan2(a[1] - o[1], a[0] - o[0])) * 57.29578; q = (q + 540) % 360 - 180; this.roll = ((this.roll - q + 540) % 360) - 180; } turn(dx / 2, dy / 2); }
      P.set(e.pointerId, b); this.ask();
    });
    const up = e => {
      if (!P.delete(e.pointerId)) return; if (!P.size) this.settle();
      if (!P.size && !multi && moved > 7 && !this.calm && e.timeStamp - last[0] < 60) this.v = [last[1], last[2]]; this.lt = performance.now(); this.ask();
      if (e.type === 'pointerup' && !P.size && !multi && moved <= 7 && this.scene.tap) { const [a, b] = at(e); this.scene.nat ? this.scene.tap(this.hitNat(a, b)) : this.scene.tap(this.hit(a, b)); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.fly = null; this.k = Math.min(60, Math.max(.9, this.k * Math.exp(-e.deltaY * .0016))); this.settle(); this.ask(); }, { passive: false });
  }
  // Kürzeste Entfernung zwischen zwei Gebieten in km (Nachbarn: 0)
  dist(a, b) {
    const get = id => {
      const f = id.startsWith('de-') ? this.by.get(id) : this.lo.find(x => x.id === id);
      return f.vec ??= f.polys.flatMap(c => c[0]).map(([l, t]) => { l /= 57.29578; t /= 57.29578; return [Math.cos(t) * Math.cos(l), Math.cos(t) * Math.sin(l), Math.sin(t)]; });
    };
    let m = -1; for (const u of get(a)) for (const v of get(b)) { const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; if (d > m) m = d; }
    const km = Math.acos(Math.min(1, m)) * 6371; return km < 1.5 ? 0 : Math.round(km);
  }
  bearing(a, b) {
    const [l1, t1] = this.by.get(a).mid.map(v => v / 57.29578), [l2, t2] = this.by.get(b).mid.map(v => v / 57.29578);
    return Math.atan2(Math.sin(l2 - l1) * Math.cos(t2), Math.cos(t1) * Math.sin(t2) - Math.sin(t1) * Math.cos(t2) * Math.cos(l2 - l1)) * 57.29578;
  }
  // Umriss als SVG, ohne weit entfernte Außengebiete
  outline(id) {
    const f = this.by.get(id), a = f.areas, m = a[f.main], island = m < f.area * .6;
    const keep = f.polys.filter((c, i) => {
      if (i === f.main) return true; const d = d3.geoDistance(d3.geoCentroid({ type: 'Polygon', coordinates: c }), f.mid);
      return island ? d < .7 && a[i] > m * .01 : d < f.mainR * 1.25 + .026 && (d < f.mainR || a[i] > m * .003);
    });
    const g = { type: 'MultiPolygon', coordinates: keep }, c = d3.geoCentroid(g);
    const p = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).precision(0).fitExtent([[6, 6], [394, 294]], g);
    const [[x0, y0], [x1, y1]] = d3.geoPath(p).bounds(g);
    const thin = d3.geoPath(p).area(g) < (x1 - x0) * (y1 - y0) * .02; // Streuinseln als sichtbare Punkte
    return `<svg ${thin ? 'style="stroke-width:9"' : ''} viewBox="${x0 - 4} ${y0 - 4} ${x1 - x0 + 8} ${y1 - y0 + 8}" role="img" aria-label="Umriss"><path d="${d3.geoPath(p).digits(1)(g)}"/></svg>`;
  }
}
