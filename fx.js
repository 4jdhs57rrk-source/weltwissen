// Konfetti, Feuerwerk und Co. Alles läuft auf einer einzigen Zeichenfläche, damit es auch auf dem Handy flüssig bleibt.
const FX = (() => {
  let cv, x, W, H, D, list = [], raf = 0, last = 0, dark = false, lite = false, beat = 0, beats = 0, onRun = () => {};
  const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], TAU = Math.PI * 2;
  const add = p => list.push({ t: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, wait: 0, life: 2, ...p });
  // Formen und Leuchtpunkte werden einmal vorgezeichnet und dann nur noch kopiert
  const cache = new Map();
  const sprite = (key, w, h, paint) => { let s = cache.get(key); if (!s) { s = document.createElement('canvas'); s.width = w * 3; s.height = h * 3; const c = s.getContext('2d'); c.scale(3, 3); paint(c); cache.set(key, s); } return s; };
  const icon = (d, fill) => sprite(d + fill, 24, 24, c => { c.fillStyle = fill; c.fill(new Path2D(d)); });
  const glow = col => sprite('g' + col, 32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, col); g.addColorStop(.3, col + '88'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const put = (img, p, w, h = w, a = 1, sx = 1) => { x.globalAlpha = a; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); if (sx !== 1) x.scale(sx, 1); x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); };
  const out = (p, from = .75) => { const u = p.t / p.life; return u < from ? 1 : Math.max(0, (1 - u) / (1 - from)); };

  function frame(now) {
    raf = 0; const dt = Math.min(.034, Math.max(0, (now - last) / 1000)); last = now;
    // Kommt das Gerät nicht hinterher, wird gröber gezeichnet statt geruckelt
    if (!lite && dt > 0) { beat += dt; if (++beats === 14) { if (beat / beats > .021) { lite = true; D = 1; cv.width = W; cv.height = H; } beat = beats = 0; } }
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); x.lineCap = 'round';
    const cur = list; list = [];
    for (const p of cur) {
      if (p.wait > 0) { p.wait -= dt; list.push(p); continue; }
      p.t += dt; if (p.t >= p.life) { p.end?.(p); continue; }
      const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      p.step?.(p, dt); x.globalAlpha = 1; p.draw(p); list.push(p);
    }
    if (list.length) raf = requestAnimationFrame(frame); else { cv.remove(); cv = null; onRun(false); }
  }
  function open(isDark) {
    dark = isDark; list = [];
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); x = cv.getContext('2d'); }
    W = innerWidth; H = innerHeight; D = lite ? 1 : Math.min(devicePixelRatio || 1, 2); beat = beats = 0; cv.width = W * D; cv.height = H * D;
    last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); onRun(true);
  }

  // ---- Feuerwerk ----
  const FIRE = ['#ffb91f', '#ff4f7e', '#22c9a4', '#8b6cff', '#2ea8f5', '#ff7a30'];
  const streak = (p, w, len, a) => { x.globalAlpha = a; x.strokeStyle = p.col; x.lineWidth = w; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * len, p.y - p.vy * len); x.stroke(); };
  function spark(X, Y, vx, vy, col, life, o = {}) {
    add({ x: X, y: Y, vx, vy, col, life, drag: 1.9, g: 70, w: 3.6, ph: R(TAU), ...o, draw(p) {
      const u = p.t / p.life, a = u < .55 ? 1 : (1 - u) / .45 * (.65 + .35 * Math.sin(p.t * 26 + p.ph)); // am Ende glitzern
      const w = p.w * (1 - u * .5), len = p.len || .13; if (!lite) streak(p, w * .6, len * 1.9, a * .35); streak(p, w, len, a); // heller Kopf, langer Schweif if (u < .5 && !lite) { x.globalAlpha = (1 - u * 2) * .55; const s = p.w * 6; x.drawImage(glow(p.col), p.x - s / 2, p.y - s / 2, s, s); }
    } });
  }
  const flash = (X, Y, col, size, life = .5) => add({ x: X, y: Y, life, draw(p) { const u = p.t / life, s = size * (.4 + .6 * (1 - (1 - u) ** 3)); x.globalAlpha = (1 - u) ** 2 * .8; x.drawImage(glow(col), X - s / 2, Y - s / 2, s, s); } });
  function burst(X, Y, kind, col, col2, s = 1) {
    flash(X, Y, col, 340 * s, .6);
    if (kind === 'ring') { const tilt = R(.35, 1), turn = R(TAU); for (let i = 0; i < 52; i++) { const a = i / 52 * TAU, u = Math.cos(a) * 340 * s, v = Math.sin(a) * 340 * s * tilt; spark(X, Y, u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn), col, R(1.3, 1.6)); } for (let i = 0; i < 40; i++) { const a = R(TAU), v = R(40, 190) * s; spark(X, Y, Math.cos(a) * v, Math.sin(a) * v, col2, R(1, 1.4)); } }
    else if (kind === 'willow') for (let i = 0; i < 84; i++) { const a = R(TAU), v = Math.sqrt(R()) * 310 * s; spark(X, Y, Math.cos(a) * v, Math.sin(a) * v - 30, '#ffb91f', R(2, 2.7), { drag: 1.5, g: 95, len: .24, w: 2.6 }); }
    else for (let i = 0; i < 110; i++) { const z = R(-1, 1), a = R(TAU), r = Math.sqrt(1 - z * z), v = 360 * s * R(.86, 1.05); spark(X, Y, Math.cos(a) * r * v, Math.sin(a) * r * v, z > .25 ? col2 : col, R(1.3, 1.9)); } // Kugelschale
  }
  function rocket(wait, X, Y, kind, col, col2, s) {
    const T = R(.75, .95), dx = R(-40, 40), y0 = H + 10; // steigt auf und wird oben langsamer
    add({ x: X - dx, y: y0, life: T, wait, col, draw(p) {
      const u = p.t / T, e = 1 - (1 - u) ** 2, ox = p.x, oy = p.y; p.x = X - dx * (1 - e); p.y = y0 + (Y - y0) * e;
      x.globalAlpha = .9; x.strokeStyle = '#ffb91f'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - (p.x - ox) * 3, p.y + Math.min(60, (oy - p.y) * 3)); x.stroke();
      if (R() < .7) spark(p.x, p.y, R(-14, 14), R(10, 50), '#ffb91f', R(.25, .5), { w: 1.6, len: .03 });
    }, end: () => burst(X, Y, kind, col, col2, s) });
  }
  function fireworks(n, first = 0) {
    const kinds = ['ball', 'ring', 'willow', 'ball'], s = Math.min(1.25, Math.max(.8, W / 420)), shift = R(6) | 0;
    for (let i = 0; i < n; i++) rocket(first + i * .3 + R(.1), W * (.16 + .68 * ((i * .618 + .3) % 1)), H * R(.14, .42), kinds[i % 4], FIRE[(i + shift) % 6], FIRE[(i + shift + 2) % 6], s * R(.85, 1.1));
  }

  // ---- Alles andere ----
  // Fontäne aus der Mitte, danach fällt alles langsam herunter
  const fountain = (n, make) => { for (let i = 0; i < n; i++) { const a = R(-Math.PI * .95, -Math.PI * .05), v = R(280, 760); add({ x: W / 2, y: H * .3, vx: Math.cos(a) * v * Math.min(1.5, W / 420), vy: Math.sin(a) * v, g: 620, drag: 1.5, rot: R(TAU), vr: R(-5, 5), life: R(2.2, 3.2), ...make(i) }); } };
  const fall = (n, spread, make) => { for (let i = 0; i < n; i++) add({ x: R(W), y: -40, x0: R(TAU), wait: R(spread), rot: R(TAU), life: 6, step(p) { if (p.y > H + 60) p.life = 0; }, ...make(i) }); };
  const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.600L2.5 9.400l6.6-.9z', HEART = 'M12 21C5 16 2.5 12.5 2.5 8.500a5 5 0 0 1 9.5-2 5 5 0 0 1 9.5 2C21.5 12.5 19 16 12 21z', LEAF = 'M4 20C3 10 9 3 20 4c1 11-6 17-16 16z';
  const KIND = {
    punkte(c) { fountain(80, i => { const s = R(7, 14), col = c.cols[i % c.cols.length]; return { draw(p) { x.globalAlpha = out(p); x.fillStyle = col; x.beginPath(); x.arc(p.x, p.y, s / 2, 0, TAU); x.fill(); } }; }); },
    sterne() { fountain(64, i => { const s = R(14, 28), im = icon(STAR, ['#ffc933', '#ffd95e', '#f5a800'][i % 3]); return { draw: p => put(im, p, s, s, out(p)) }; }); },
    herzen() { fountain(60, i => { const s = R(14, 28), im = icon(HEART, ['#ff5c8a', '#ff9dbb', '#e8375f'][i % 3]); return { rot: R(-.5, .5), vr: R(-1, 1), draw: p => put(im, p, s, s, out(p)) }; }); },
    schnee() {
      const im = sprite('flake', 24, 24, c => { c.strokeStyle = '#5bb4e0'; c.lineWidth = 2; c.lineCap = 'round'; c.stroke(new Path2D('M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M12 6L9.5 3.500M12 6l2.5-2.500M12 18l-2.5 2.500M12 18l2.5 2.5')); });
      fall(70, 1.8, () => { const s = R(9, 26); return { vy: 90 + s * 6, vr: R(-1.2, 1.2), draw(p) { p.x += Math.sin(p.t * 1.6 + p.x0) * .5; put(im, p, s, s, Math.min(1, (H - p.y) / (H * .25))); } }; });
    },
    flaggen(c) { const ims = c.flags.map(u => { const im = new Image(), s = document.createElement('canvas'); s.width = 96; s.height = 64; im.onload = () => { const g = s.getContext('2d'); g.beginPath(); g.roundRect(0, 0, 96, 64, 12); g.clip(); g.drawImage(im, 0, 0, 96, 64); }; im.src = u; return s; }); // einmal rastern
      fountain(48, i => { const w = R(22, 38), im = ims[i % ims.length], f = R(3, 7); return { rot: R(-.6, .6), vr: R(-1.5, 1.5), draw: p => put(im, p, w, w * .67, out(p), .35 + .65 * Math.abs(Math.cos(p.t * f))) }; }); },
    feuerwerk() { fireworks(10); },
    blasen() { for (let i = 0; i < 34; i++) { const r = R(8, 30), top = H * R(.05, .45), hue = pick(['#5bb4e0', '#b48cff', '#ff8fc0', '#4fd1b8']);
      add({ x: R(W), y: H + r, vy: -R(150, 260), wait: R(1.6), life: 9, x0: R(TAU), draw(p) { p.x += Math.sin(p.t * 2 + p.x0) * .6; if (p.y < top) { p.life = 0; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; spark(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.cos(a) * 70, Math.sin(a) * 70, hue, .4, { w: 2, len: .02 }); } return; }
        x.fillStyle = hue; x.globalAlpha = .16; x.beginPath(); x.arc(p.x, p.y, r, 0, TAU); x.fill(); x.globalAlpha = .85; x.strokeStyle = hue; x.lineWidth = 1.8; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.4; x.beginPath(); x.arc(p.x, p.y, r * .68, 3.5, 4.5); x.stroke(); } }); } },
    laub() { fall(54, 2, i => { const s = R(16, 32), im = icon(LEAF, ['#e0702c', '#d94f2b', '#eab032', '#a8672f'][i % 4]), f = R(1.6, 2.6); return { vy: R(110, 210), draw(p) { p.x += Math.cos(p.t * f + p.x0) * 1.5; p.rot = Math.sin(p.t * f + p.x0) * 1.1 + p.x0; put(im, p, s, s, Math.min(1, (H - p.y) / (H * .15)), .5 + .5 * Math.abs(Math.cos(p.t * f * .8 + p.x0))); } }; }); },
    muenzen() {
      const im = sprite('coin', 24, 24, c => { c.fillStyle = '#e9a400'; c.beginPath(); c.arc(12, 12, 11.5, 0, TAU); c.fill(); c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(12, 11.4, 9.3, 0, TAU); c.fill(); c.strokeStyle = '#e9a400'; c.lineWidth = 1.5; c.beginPath(); c.arc(12, 11.4, 5.8, 0, TAU); c.stroke(); });
      fall(80, 1.7, () => { const s = R(20, 34), f = R(4, 9); let hops = 0; return { rot: R(-.3, .3), vy: R(60, 200), g: 900, step(p) { if (p.y > H - s / 2 && p.vy > 0) { if (hops++ > 1) { if (p.y > H + s) p.life = 0; } else { p.y = H - s / 2; p.vy *= -.42; p.vx = R(-90, 90); } } }, draw(p) { const k = Math.cos(p.t * f); put(im, p, s, s, 1, Math.abs(k) < .12 ? .12 : k); } }; });
    },
    ballons() { for (let i = 0; i < 20; i++) { const s = R(38, 62), col = FIRE[i % 6], im = sprite('b' + col, 24, 24, c => { c.fillStyle = col; c.fill(new Path2D('M12 1.500c5 0 8 3.5 8 8 0 4.8-4.2 9.5-8 9.500S4 14.3 4 9.500c0-4.5 3-8 8-8zM10 21.500h4L12 18.500z')); c.strokeStyle = '#ffffffa0'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.arc(12, 9.5, 5, 3.4, 4.4); c.stroke(); });
      add({ x: R(W), y: H + s, vy: -R(190, 330), wait: R(1.5), life: 9, x0: R(TAU), draw(p) { if (p.y < -s * 2) { p.life = 0; return; } p.x += Math.sin(p.t * 1.7 + p.x0) * .7; p.rot = Math.sin(p.t * 1.7 + p.x0 + 1) * .13; const a = p.y + s * .4; x.strokeStyle = dark ? '#ffffff70' : '#00000045'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(p.x, a); x.quadraticCurveTo(p.x + Math.sin(p.t * 3) * 9, a + s * .5, p.x - Math.sin(p.t * 3 + 1) * 5, a + s); x.stroke(); put(im, p, s); } }); } },
    kometen() { for (let i = 0; i < 34; i++) { const col = FIRE[i % 6], v = R(420, 640), a = R(.62, .82), len = R(140, 260), w = R(5, 10);
      add({ x: R(-.6, .85) * W, y: -30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, wait: i * .08, life: 4, draw(p) { if (p.x - len > W || p.y - len > H) { p.life = 0; return; }
        const c = Math.cos(a), s = Math.sin(a), g = x.createLinearGradient(p.x, p.y, p.x - c * len, p.y - s * len); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.fillStyle = g; x.beginPath(); x.moveTo(p.x - c * len, p.y - s * len); x.lineTo(p.x - s * w * .5, p.y + c * w * .5); x.arc(p.x, p.y, w * .5, a + 1.57, a - 1.57, true); x.fill();
        x.globalAlpha = .8; x.drawImage(glow(col), p.x - w * 2.5, p.y - w * 2.5, w * 5, w * 5); if (R() < .5) spark(p.x, p.y, R(-40, 40), R(-40, 40), col, R(.4, .8), { w: 2, len: .02 }); } }); } },
    // Sterne stürzen in die Mitte, dann explodiert alles
    supernova() {
      const X = W / 2, Y = H * .3, T = 1.15, M = Math.max(W, 420);
      for (let i = 0; i < 150; i++) { const a0 = R(TAU), r0 = R(.25, .75) * M, col = FIRE[i % 6], w = R(2, 4), d = R(.25); add({ x: X, y: Y, life: T, draw(p) { const u = Math.max(0, p.t / T - d) / (1 - d), r = r0 * (1 - u ** 2.2), a = a0 + u * u * 5, px = p.px ?? X + Math.cos(a) * r, py = p.py ?? Y + Math.sin(a) * r, nx = X + Math.cos(a) * r, ny = Y + Math.sin(a) * r; x.globalAlpha = Math.min(1, p.t * 4); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + (px - nx) * 2.5, ny + (py - ny) * 2.5); x.stroke(); p.px = nx; p.py = ny; } }); }
      add({ x: X, y: Y, life: T, draw(p) { const s = 40 + 150 * (p.t / T) ** 2; x.drawImage(glow('#ffb91f'), X - s / 2, Y - s / 2, s, s); }, end() {
        flash(X, Y, '#ffd75e', M * 2.2, .9); flash(X, Y, '#ff4f7e', M * 1.3, 1.3);
        FIRE.slice(0, 4).forEach((col, i) => add({ x: X, y: Y, wait: i * .12, life: 1.5, draw(p) { const u = p.t / 1.5, r = M * .85 * (1 - (1 - u) ** 3); x.globalAlpha = (1 - u) ** 1.5; x.strokeStyle = col; x.lineWidth = 16 * (1 - u) + 1; x.beginPath(); x.ellipse(X, Y, r, r * .42, -.35, 0, TAU); x.stroke(); } }));
        for (let i = 0; i < 230; i++) { const a = R(TAU), v = R(120, 900); spark(X, Y, Math.cos(a) * v, Math.sin(a) * v, FIRE[i % 6], R(1.5, 2.8), { drag: 1.7, g: 40, w: R(2, 4), len: .1 }); }
        fireworks(6, .5);
      } });
    } };
  return { run(kind, o) { open(o.dark); (KIND[kind] || KIND.punkte)(o); }, set onRun(f) { onRun = f; }, get size() { return list.length; } };
})();
