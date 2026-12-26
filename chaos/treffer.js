// Episches Pack: Wenn das Band auf einem der seltenen starken Packs hält, übernimmt eine Animation den ganzen Bildschirm.
// Fünf Fassungen zur Auswahl, alles live gezeichnet. Für App und Buzzer-Programm.
export const TREFFER = [["splitter", "Zersplittert"], ["blitz", "Blitzeinschlag"], ["meteor", "Meteor"], ["loch", "Schwarzes Loch"], ["gold", "Goldregen"]];
const SCHLUESSEL = "chaos-treffer";
export function trefferArt() { let a = ""; try { a = localStorage.getItem(SCHLUESSEL); } catch (e) {} return a === "wechsel" || TREFFER.some(x => x[0] === a) ? a : "splitter"; }
export function trefferSetzen(a) { try { localStorage.setItem(SCHLUESSEL, a); } catch (e) {} }
// "Jedes Mal anders": alle fünf kommen einmal dran, erst dann wird neu gemischt. Nie zweimal dieselbe hintereinander
export const trefferLos = () => {
  const a = trefferArt(); if (a !== "wechsel") return a;
  let l = []; try { l = JSON.parse(localStorage.getItem(SCHLUESSEL + "-stapel") || "[]"); } catch (e) {}
  let {rest = [], letzte = ""} = Array.isArray(l) ? {} : l; rest = rest.filter(x => TREFFER.some(t => t[0] === x));
  if (!rest.length) { rest = TREFFER.map(x => x[0]); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } if (rest[0] === letzte) rest.push(rest.shift()); }
  letzte = rest.shift(); try { localStorage.setItem(SCHLUESSEL + "-stapel", JSON.stringify({rest, letzte})); } catch (e) { return TREFFER[Math.floor(Math.random() * TREFFER.length)][0]; }
  return letzte;
};
// Wann der große Schlag kommt (Sekunden). Der Klang richtet sich danach.
export const SCHLAG = {splitter: 1.05, blitz: 1.5, meteor: 1.35, loch: 1.95, gold: 1.25};

const TAU = Math.PI * 2, kl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), st = (t, a, b) => kl((t - a) / (b - a)), aus3 = p => 1 - (1 - p) ** 3, ein3 = p => p ** 3, zw = (a, b, p) => a + (b - a) * p;
const feder = p => p >= 1 ? 1 : 1 + 3.2 * (p - 1) ** 3 + 2.2 * (p - 1) ** 2, zuf = (a, b) => a + Math.random() * (b - a), GLUT = {};
function glut(f) {                                       // weicher Lichtpunkt als fertiges Bild, viel schneller als Schatten
  if (GLUT[f]) return GLUT[f];
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff"); g.addColorStop(.18, f); g.addColorStop(.5, f + "55"); g.addColorStop(1, f + "00"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return GLUT[f] = c;
}
const FARBEN = {splitter: ["#ff6b86", "#85e0f0", "#ffd54a"], blitz: ["#8fd0ff", "#c9b6ff", "#ffffff"], meteor: ["#ff7a1f", "#ffc24a", "#ff3b1f"], loch: ["#b98cff", "#ff7ad1", "#7fd4ff"], gold: ["#ffd54a", "#fff0b0", "#ffa51f"]};
const GRUND = {splitter: "10,12,44", blitz: "7,10,34", meteor: "26,8,10", loch: "8,4,24", gold: "38,20,6"};

function schrift(text, gr, familie, farben) {            // Schriftzug einmal fertig zeichnen
  const c = document.createElement("canvas"), x = c.getContext("2d"), f = `800 ${gr}px ${familie}`; x.font = f;
  const r = gr * .16, b = Math.ceil(x.measureText(text).width + 2 * r + gr * .14), h = Math.ceil(gr * 1.06 + 2 * r); c.width = b; c.height = h; x.font = f; x.textBaseline = "alphabetic"; x.lineJoin = "round";
  const y = r + gr * .82, g = x.createLinearGradient(0, y - gr * .75, 0, y); farben.forEach((q, i) => g.addColorStop(i / (farben.length - 1), q));
  x.fillStyle = "#070920"; x.fillText(text, r + gr * .05, y + gr * .07); x.lineWidth = gr * .16; x.strokeStyle = "#070920"; x.strokeText(text, r, y); x.fillStyle = g; x.fillText(text, r, y);
  return c;
}
function zacken(x0, y0, x1, y1, streu, tiefe = 5) {      // gezackte Linie für Risse und Blitze
  let l = [[x0, y0], [x1, y1]];
  for (let n = 0; n < tiefe; n++) { const m = [l[0]]; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], q = zuf(-streu, streu), len = Math.hypot(c - a, d - b) || 1; m.push([(a + c) / 2 - (d - b) / len * q, (b + d) / 2 + (c - a) / len * q], l[i]); } l = m; streu *= .52; }
  return l;
}
function linie(c, l, bis = 1) { const n = Math.max(2, Math.ceil(l.length * bis)); c.beginPath(); c.moveTo(...l[0]); for (let i = 1; i < n; i++) c.lineTo(...l[i]); c.stroke(); }

export async function trefferZeigen({bild, rect, art = trefferLos(), klang = () => {}, bereit = null, still = () => {}, familie = "Barlow, system-ui, sans-serif", ziel = document.body} = {}) {
  const img = new Image(); img.src = bild; await new Promise(f => { img.onload = img.onerror = f; if (img.complete) f(); setTimeout(f, 1200); });
  if (bereit) await Promise.race([bereit(art), new Promise(f => setTimeout(f, 1500))]);
  try { await Promise.race([document.fonts.load(`800 60px ${familie}`), new Promise(f => setTimeout(f, 500))]); } catch (e) {}
  const W = innerWidth, H = innerHeight, q = Math.min(2, devicePixelRatio || 1, Math.sqrt(2600000 / (W * H))), lw = document.createElement("canvas"); lw.className = "treffer-buehne"; lw.dataset.art = art;
  lw.width = W * q; lw.height = H * q; lw.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:auto;touch-action:none"; lw.setAttribute("role", "img"); lw.setAttribute("aria-label", "Episches Pack! Eins der seltenen starken Packs.");
  const c = lw.getContext("2d"), F = FARBEN[art], G = GRUND[art], B = SCHLAG[art], DAUER = B + 2.75;
  const ph = Math.min(H * .45, W * .6 * 760 / 480), pw = ph * 480 / 760, cx = W / 2, cy = H * .37, R0 = rect && rect.width ? {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, s: rect.width / pw} : {x: cx, y: cy, s: .6};
  const gr = Math.min(W * .165, H * .088), T1 = schrift("EPISCHES", gr, familie, ["#fff", "#e9f4ff", "#9fc4f2"]), T2 = schrift("PACK!", gr * 1.95, familie, ["#fffbe0", "#ffd54a", "#ff9a1f"]);
  const ty1 = cy + ph * .5 + gr * .12, ty2 = ty1 + gr * 1.42, gross = Math.hypot(W, H), eck = Math.min(W, H);
  // Teilchen: x, y, Tempo, Leben, Größe, Farbe, Schwere
  const T = [], neu = (n, f) => { for (let i = 0; i < n; i++) T.push(f(i)); }, spritz = (n, v, s = 1, g = 0) => neu(n, () => { const w = zuf(0, TAU), k = zuf(.15, 1) * v; return {x: cx, y: cy, vx: Math.cos(w) * k, vy: Math.sin(w) * k, l: 0, m: zuf(.6, 1.9), s: zuf(5, 18) * s, f: F[Math.floor(zuf(0, 3))], g}; });
  const M = eck / 400, daten = {};
  if (art === "splitter") {
    daten.risse = Array.from({length: 15}, (_, i) => { const w = i / 15 * TAU + zuf(-.16, .16); return {l: zacken(cx, cy, cx + Math.cos(w) * gross * .8, cy + Math.sin(w) * gross * .8, 26 * M), d: zuf(0, .16)}; });
    daten.ringe = [.16, .34, .6].map(r => Array.from({length: 15}, (_, i) => { const w = i / 15 * TAU + zuf(-.1, .1), k = eck * r * 1.35 * zuf(.85, 1.15); return [cx + Math.cos(w) * k, cy + Math.sin(w) * k]; }));
    const eb = [Array(15).fill([cx, cy]), ...daten.ringe, Array.from({length: 15}, (_, i) => [cx + Math.cos(i / 15 * TAU) * gross, cy + Math.sin(i / 15 * TAU) * gross])];
    daten.scherben = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 15; i++) { const j = (i + 1) % 15, P = [eb[r][i], eb[r][j], eb[r + 1][j], eb[r + 1][i]], mx = P.reduce((a, p) => a + p[0], 0) / 4, my = P.reduce((a, p) => a + p[1], 0) / 4, w = Math.atan2(my - cy, mx - cx);
      daten.scherben.push({p: P.map(([a, b]) => [a - mx, b - my]), x: mx, y: my, vx: Math.cos(w) * zuf(300, 900) * M, vy: Math.sin(w) * zuf(300, 900) * M - 120 * M, d: zuf(-4, 4), z: zuf(.5, 2.2), f: F[(i + r) % 3], h: zuf(.12, .42)}); }
  }
  if (art === "blitz") daten.blitze = [.35, .85, B].map((t, n) => ({t, l: Array.from({length: n === 2 ? 4 : 1}, () => { const h = zacken(cx + zuf(-.45, .45) * W, -20, cx + zuf(-.1, .1) * pw, cy - ph * .3, 74 * M, 6); return {h, z: Array.from({length: 4}, () => { const p = h[Math.floor(zuf(.2, .8) * h.length)]; return zacken(p[0], p[1], p[0] + zuf(-150, 150) * M, p[1] + zuf(60, 190) * M, 30 * M, 4); })}; })}));
  if (art === "loch") daten.scheibe = Array.from({length: 420}, () => ({w: zuf(0, TAU), r: zuf(.3, 2.6), v: zuf(2.2, 4.4), s: zuf(3, 11), f: F[Math.floor(zuf(0, 3))]}));
  if (art === "gold") daten.muenzen = [];

  const licht = (x, y, r, f, a = 1) => { c.globalAlpha = a; c.drawImage(glut(f), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
  const pack = (x, y, s, dreh = 0, breit = 1, a = 1) => { if (s <= 0 || a <= 0) return; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(dreh); c.scale(s * breit, s); c.beginPath(); c.roundRect ? c.roundRect(-pw / 2, -ph / 2, pw, ph, pw * .06) : c.rect(-pw / 2, -ph / 2, pw, ph); c.save(); c.clip(); if (img.naturalWidth) c.drawImage(img, -pw / 2, -ph / 2, pw, ph); c.restore(); c.lineWidth = pw * .026; c.strokeStyle = "#ffd54a"; c.stroke(); c.restore(); };
  const strahlen = (t, a) => {                           // Lichtstrahlen hinter dem Pack
    if (a <= 0) return; c.save(); c.translate(cx, cy); c.rotate(t * .22); const g = c.createRadialGradient(0, 0, ph * .1, 0, 0, gross * .62); g.addColorStop(0, F[0]); g.addColorStop(.35, F[0] + "77"); g.addColorStop(1, F[0] + "00"); c.fillStyle = g; c.globalAlpha = a; c.beginPath();
    for (let i = 0; i < 13; i++) { const w = i / 13 * TAU, d = .075 + .05 * ((i * 7) % 5) / 5 + .015 * Math.sin(t * 3 + i); c.moveTo(0, 0); c.lineTo(Math.cos(w - d) * gross, Math.sin(w - d) * gross); c.lineTo(Math.cos(w + d) * gross, Math.sin(w + d) * gross); } c.fill(); c.restore();
  };
  const ring = (t, von, f, tempo = 1, dick = 26) => { const p = st(t, von, von + .85 / tempo); if (p <= 0 || p >= 1) return; c.save(); c.globalAlpha = (1 - p) ** 1.4; c.lineWidth = dick * M * (1 - p) + 1; c.strokeStyle = f; c.beginPath(); c.arc(cx, cy, aus3(p) * gross * .7, 0, TAU); c.stroke(); c.restore(); };
  const teilchen = dt => { for (let i = T.length - 1; i >= 0; i--) { const p = T[i]; p.l += dt; if (p.l > p.m) { T.splice(i, 1); continue; } const b = Math.exp(-1.7 * dt); p.vx *= b; p.vy = p.vy * b + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; licht(p.x, p.y, p.s * M * (1 - .5 * p.l / p.m), p.f, 1 - (p.l / p.m) ** 2); } };
  const titel = t => {                                   // EPISCHES fährt herein, PACK! knallt darunter
    const a = st(t, B + .22, B + .5), b = st(t, B + .5, B + .78); if (!a) return;
    c.save(); c.translate(cx, 0); c.transform(1, -.07, 0, 1, 0, 0);
    c.globalAlpha = Math.min(1, a * 2); c.drawImage(T1, -T1.width / 2 + (1 - aus3(a)) * -W * .7, ty1);
    if (b > 0) {
      const s = zw(3.2, 1, b * b) * (1 + .025 * Math.sin((t - B) * 7) * st(t, B + .8, B + 1)), x0 = -T2.width / 2, y0 = -T2.height / 2; c.globalAlpha = Math.min(1, b * 3); c.translate(0, ty2 + T2.height / 2 - gr * .3); c.scale(s, s); c.drawImage(T2, x0, y0);
      const g = st(t, B + 1, B + 1.55); if (g > 0 && g < 1) { c.globalCompositeOperation = "lighter"; for (let i = -2; i < 3; i++) { const br = T2.height * .1, sx = zw(-br * 3, T2.width + br * 3, g) + i * br; c.globalAlpha = .28 * (1 - Math.abs(i) / 3); const l = kl(sx, 0, T2.width - 1), w = Math.min(br, T2.width - l); if (sx >= 0) c.drawImage(T2, l, T2.height * .16, w, T2.height * .68, x0 + l, y0 + T2.height * .16, w, T2.height * .68); } c.globalCompositeOperation = "source-over"; }
    }
    c.restore();
  };
  const FASSUNG = {
    splitter(t, dt) {                                    // Der Bildschirm bekommt Risse und zerspringt, dahinter steht das Pack
      const vor = st(t, 0, B);
      if (t < B) {
        const z = ein3(vor) * 7 * M; pack(zw(R0.x, cx, aus3(vor)) + zuf(-z, z), zw(R0.y, cy, aus3(vor)) + zuf(-z, z), zw(R0.s, .8, aus3(vor)));
        c.lineCap = "round"; for (const [b, f, a] of [[9, F[1], .3], [2.6, "#fff", .95]]) { c.lineWidth = b * M; c.strokeStyle = f; c.globalAlpha = a; for (const r of daten.risse) { const p = st(t, .22 + r.d, .42 + r.d) * .35 + st(t, .62 + r.d * .8, .85 + r.d * .8) * .65; if (p > 0) linie(c, r.l, p); } if (t > .62) for (const [i, r] of daten.ringe.entries()) if (t > .62 + i * .1) { c.beginPath(); r.forEach((p, j) => j ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.stroke(); } } c.globalAlpha = 1;
      } else {
        const n = t - B; pack(cx, cy, zw(.55, 1, feder(st(n, 0, .45)))); teilchen(dt);
        for (const s of daten.scherben) { const a = 1 - st(n, .35, 1.35); if (a <= 0) continue; c.save(); c.translate(s.x + s.vx * n, s.y + s.vy * n + 700 * M * n * n); c.rotate(s.d * n); const k = 1 + s.z * n; c.scale(k * Math.cos(s.d * n * 1.6), k); c.beginPath(); s.p.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.globalAlpha = a * s.h; c.fillStyle = s.f; c.fill(); c.globalAlpha = a * .9; c.lineWidth = 1.6 * M; c.strokeStyle = "#fff"; c.stroke(); c.restore(); }
      }
    },
    blitz(t, dt) {                                       // Drei Blitze, der dritte trifft das Pack
      const p = aus3(st(t, 0, .4)), auf = st(t, B, B + .4); let hell = 0; for (const b of daten.blitze) hell = Math.max(hell, 1 - st(t, b.t, b.t + .3)) * (t >= b.t ? 1 : 0) || hell;
      if (t >= B) for (let i = 0; i < 3; i++) if (Math.random() < .5) { const w = zuf(0, TAU), e = zacken(cx + Math.cos(w) * pw * .52, cy + Math.sin(w) * ph * .5, cx + Math.cos(w + .9) * pw * .75, cy + Math.sin(w + .9) * ph * .62, 22 * M, 4); c.globalCompositeOperation = "lighter"; c.strokeStyle = F[0]; c.lineWidth = 6 * M; c.globalAlpha = .35; linie(c, e); c.strokeStyle = "#fff"; c.lineWidth = 2 * M; c.globalAlpha = 1; linie(c, e); c.globalCompositeOperation = "source-over"; }
      pack(zw(R0.x, cx, p), zw(R0.y, cy, p), t < B ? zw(R0.s, .82, p) : zw(1.22, 1, feder(auf)), t < B ? 0 : Math.sin((t - B) * 40) * .05 * (1 - auf)); teilchen(dt);
      c.globalCompositeOperation = "lighter"; c.lineCap = c.lineJoin = "round";
      for (const b of daten.blitze) { const a = t < b.t ? 0 : 1 - st(t, b.t + .08, b.t + .42); if (a <= 0) continue; for (const s of b.l) for (const [l, d] of [[s.h, 1], ...s.z.map(z => [z, .45])]) for (const [br, f, al] of [[26, F[1], .16], [11, F[0], .4], [3.6, "#fff", 1]]) { c.lineWidth = br * d * M; c.strokeStyle = f; c.globalAlpha = a * al; linie(c, l); } }
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    },
    meteor(t, dt) {                                      // Das Pack schießt nach oben weg und kommt brennend zurück
      const hoch = st(t, .1, .5), fall = st(t, .8, B);
      if (t < .8) { pack(zw(R0.x, cx + W * .2, ein3(hoch)), zw(R0.y, -ph, ein3(hoch)), R0.s * (1 - .1 * Math.sin(st(t, 0, .1) * Math.PI))); }
      else if (t < B) {
        const x = zw(cx + W * .62, cx, fall), y = zw(-ph * .9, cy, fall), w = Math.atan2(cy + ph * .9, -W * .62); c.globalCompositeOperation = "lighter";
        for (let i = 26; i >= 0; i--) { const u = i / 26; licht(x - Math.cos(w) * u * ph * 1.7 + zuf(-9, 9) * M * u, y - Math.sin(w) * u * ph * 1.7 + zuf(-9, 9) * M * u, ph * .62 * (1 - u * .75), F[u < .3 ? 1 : i % 3 ? 0 : 2], .5 * (1 - u)); } c.globalCompositeOperation = "source-over";
        pack(x, y, .8, .5 * (1 - fall)); neu(6, () => ({x, y, vx: zuf(-60, 260) * M, vy: zuf(-420, 20) * M, l: 0, m: zuf(.4, 1.1), s: zuf(5, 16), f: F[Math.floor(zuf(0, 3))], g: 200 * M})); teilchen(dt);
      } else {
        const n = t - B; c.globalCompositeOperation = "lighter"; licht(cx, cy + ph * .3, ph * (1 + .06 * Math.sin(t * 13)), F[0], .75 * (1 - st(n, 1.4, 2.6) * .5)); c.globalCompositeOperation = "source-over";
        pack(cx, cy, zw(1.3, 1, feder(st(n, 0, .4))), Math.sin(n * 30) * .04 * (1 - st(n, 0, .5))); c.globalCompositeOperation = "lighter"; if (n < 2.2) neu(3, () => ({x: cx + zuf(-.6, .6) * W, y: H + 10, vx: zuf(-20, 20) * M, vy: zuf(-420, -160) * M, l: 0, m: zuf(1, 2.2), s: zuf(3, 9), f: F[Math.floor(zuf(0, 3))], g: -130 * M})); teilchen(dt); c.globalCompositeOperation = "source-over";
      }
    },
    loch(t, dt) {                                        // Alles wird eingesaugt, kurz ist es still, dann der Urknall
      const auf = st(t, 0, .5), zu = st(t, 1.15, 1.72), n = t - B;
      if (t < B) {
        const r = eck * .2 * aus3(auf) * (1 - ein3(zu)); c.globalCompositeOperation = "lighter"; licht(cx, cy, r * 3.4, F[0], .55 * auf);
        for (const s of daten.scheibe) { s.w += s.v * dt * (1 + 3 * zu); const k = r * (.9 + s.r * (1 - .3 * auf)), x = Math.cos(s.w) * k, y = Math.sin(s.w) * k * .42; const x1 = x * .94 - y * .34, y1 = x * .34 + y * .94; licht(cx + x1, cy + y1, s.s * M * (1 - .7 * zu), s.f, .85 * auf); } c.globalCompositeOperation = "source-over";
        if (r > 1) { c.fillStyle = "#000"; c.beginPath(); c.arc(cx, cy, r * .72, 0, TAU); c.fill(); c.lineWidth = 3 * M; c.strokeStyle = "#ffe9ff"; c.stroke(); }
        const s = st(t, .15, 1.1), w = s * s * 9, d = 1 - ein3(s), dx = R0.x - cx, dy = R0.y - cy || 1; const ab = Math.hypot(dx, dy) * d + eck * .1 * Math.sin(s * Math.PI) * d; const w0 = Math.atan2(dy, dx) + w; pack(cx + Math.cos(w0) * ab, cy + Math.sin(w0) * ab, R0.s * (1 - s) ** .8, w * .8);
        if (t > 1.72) licht(cx, cy, (6 + 10 * Math.sin(t * 40)) * M, F[2]);
      } else { c.globalCompositeOperation = "lighter"; for (const s of daten.scheibe) { s.w += s.v * dt * .35; const k = aus3(st(n, 0, .8)) * eck * (.42 + s.r * .3), x = Math.cos(s.w) * k, y = Math.sin(s.w) * k * .42; licht(cx + x * .94 - y * .34, cy + x * .34 + y * .94, s.s * M * 1.1, s.f, .8); } c.globalCompositeOperation = "source-over"; pack(cx, cy, zw(0, 1, feder(st(n, 0, .5))), (1 - aus3(st(n, 0, .5))) * -5); teilchen(dt); }
    },
    gold(t, dt) {                                        // Das Pack dreht sich immer schneller, dann regnet es Gold
      const p = aus3(st(t, 0, .5)), n = t - B, w = ein3(st(t, .15, B)) * TAU * 5;
      if (n >= 0 && daten.muenzen.length < 170 && n < 1.6) for (let i = 0; i < 5; i++) { const seite = Math.random() < .5 ? -1 : 1, brunnen = n < .35; daten.muenzen.push(brunnen ? {x: cx, y: cy, vx: zuf(-560, 560) * M, vy: zuf(-900, -250) * M, d: zuf(0, TAU), v: zuf(6, 15), s: zuf(8, 17)} : {x: cx + seite * zuf(0, .55) * W, y: -20, vx: zuf(-40, 40) * M, vy: zuf(60, 260) * M, d: zuf(0, TAU), v: zuf(6, 15), s: zuf(8, 17)}); }
      const mz = vorn => { for (const m of daten.muenzen) if ((m.s > 13) === vorn) { const b = Math.cos(m.d); c.save(); c.translate(m.x, m.y); c.scale(Math.max(.12, Math.abs(b)), 1); c.beginPath(); c.arc(0, 0, m.s * M, 0, TAU); c.fillStyle = b > 0 ? "#ffcf3d" : "#d98f12"; c.fill(); c.beginPath(); c.arc(0, 0, m.s * M * .68, 0, TAU); c.lineWidth = 1.8 * M; c.strokeStyle = b > .82 ? "#fffbe0" : "#a8650a"; c.stroke(); c.restore(); } };
      for (const m of daten.muenzen) { m.vy += 900 * M * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.d += m.v * dt; }
      mz(false); if (t < B) { c.globalCompositeOperation = "lighter"; licht(cx, zw(R0.y, cy, p), ph * (.5 + .7 * st(t, .3, B)), F[0], .7 * st(t, .1, B)); c.globalCompositeOperation = "source-over"; const br = Math.cos(w); pack(zw(R0.x, cx, p), zw(R0.y, cy, p) - ein3(st(t, .3, B)) * ph * .06, zw(R0.s, .9, p), 0, Math.abs(br) < .04 ? .04 : Math.abs(br)); }
      else pack(cx, cy, zw(1.28, 1, feder(st(n, 0, .4)))); teilchen(dt); mz(true);
    }
  };
  ziel.appendChild(lw);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {      // ruhige Fassung: ein stehendes Bild
    c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = `rgb(${G})`; c.fillRect(0, 0, W, H); strahlen(0, .5); pack(cx, cy, 1); titel(B + 1); klang(art); await new Promise(f => setTimeout(f, 2200)); lw.remove(); return art;
  }
  klang(art);
  let ende = false, vorher = 0, geknallt = false, beginn = 0; lw.onclick = ev => { ev.stopPropagation(); if (beginn && performance.now() - beginn > (B + 1) * 1000 && performance.now() - beginn < (DAUER - .4) * 1000) still(); if (beginn && performance.now() - beginn > (B + 1) * 1000) beginn = Math.min(beginn, performance.now() - (DAUER - .4) * 1000); };
  await new Promise(fertig => {
    const zeichne = jetzt => {
      if (ende) return; if (!beginn) beginn = vorher = jetzt; const t = lw.halt ?? (jetzt - beginn) / 1000, dt = lw.halt === undefined ? Math.min(.05, Math.max(0, (jetzt - vorher) / 1000)) : .016; vorher = jetzt;
      if (t >= B && !geknallt) { geknallt = true; spritz(art === "meteor" ? 150 : 110, (art === "loch" ? 1500 : 1150) * M, 1.1, art === "meteor" ? 500 * M : 60 * M); }
      const weg = st(t, DAUER - .42, DAUER), n = t - B; c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = 1;
      const dunkel = art === "splitter" && t < B ? .25 * st(t, .2, B) : aus3(st(t, 0, .35)); c.fillStyle = `rgba(${G},${dunkel * (1 - weg)})`; c.fillRect(0, 0, W, H);
      if (n > 0 && n < .75) { const k = (1 - n / .75) ** 2 * 20 * M; c.translate(Math.sin(n * 71) * k, Math.cos(n * 83) * k); }
      if (weg > 0) {                                     // zurück an den Platz auf dem Band
        const p = weg * weg * (3 - 2 * weg); strahlen(t, .5 * (1 - weg)); pack(zw(cx, R0.x, p), zw(cy, R0.y, p), zw(1, R0.s, p)); c.save(); c.translate(0, weg * 60 * M); if (weg < .5) { titel(t); } c.restore();
      } else {
        if (n >= 0) { c.globalCompositeOperation = "lighter"; strahlen(t, .62 * aus3(st(n, 0, .5))); licht(cx, cy, ph * 1.05, F[0], .6); ring(t, B, "#ffffff"); ring(t, B + .1, F[1], .8, 40); ring(t, B + .24, F[0], .7, 18); c.globalCompositeOperation = "source-over"; }
        if (n > .4 && art !== "meteor" && Math.random() < dt * 34) { const l = Math.random() < .5 ? -1 : 1; T.push({x: cx + l * pw * zuf(.5, .75), y: cy + zuf(-.1, .5) * ph, vx: l * zuf(5, 50) * M, vy: zuf(-190, -50) * M, l: 0, m: zuf(.7, 1.5), s: zuf(4, 10), f: F[Math.floor(zuf(0, 3))], g: -40 * M}); }
        FASSUNG[art](t, dt); titel(t);
        const blitz = n >= 0 ? (1 - st(n, 0, .3)) * .8 : 0; if (blitz > 0) { c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = `rgba(255,255,255,${blitz})`; c.fillRect(0, 0, W, H); }
      }
      if (t >= DAUER) { ende = true; return fertig(); }
      requestAnimationFrame(zeichne);
    };
    requestAnimationFrame(zeichne); setTimeout(() => { if (lw.halt === undefined) { ende = true; fertig(); } }, DAUER * 1000 + 4000);      // Notbremse, falls der Tab im Hintergrund liegt
  });
  lw.remove(); return art;
}
