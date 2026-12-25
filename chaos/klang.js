// Klänge für das Booster-Band. Die großen Momente (Buzzer, Halt, episches Pack, Öffnen) sind fertig gemischte Dateien in sound/,
// Ticken und Kleinkram entstehen live. Ist eine Datei noch nicht geladen, springt die live erzeugte Fassung ein.
let K = null;
export function anlage(ctx) {
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.attack.value = .003; press.release.value = .16;
  const aus = ctx.createGain(); aus.gain.value = .72; press.connect(aus).connect(ctx.destination);
  const n = Math.floor(ctx.sampleRate * 1.5), hb = ctx.createBuffer(2, n, ctx.sampleRate), rb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = hb.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
  const r = rb.getChannelData(0); for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
  const hall = ctx.createConvolver(); hall.buffer = hb; const hg = ctx.createGain(); hg.gain.value = .32; hall.connect(hg).connect(press);
  const fest = ctx.createGain(); fest.gain.value = .92; fest.connect(ctx.destination);      // fertig gemischte Dateien, ohne weitere Verdichtung
  return {ctx, press, hall, rb, fest, letzter: false, dron: null, spielt: []};
}
function an() { try { return localStorage.getItem("chaos-ton") !== "0"; } catch (e) { return true; } }
export const tonAn = an;
export function tonSetzen(x) { try { localStorage.setItem("chaos-ton", x ? "1" : "0"); } catch (e) {} if (!x) stille(); }
// iPhone: Ohne „playback“ schweigt der Ton, sobald der Stummschalter an ist. Und nach einem Ausflug in den Hintergrund bleibt
// eine alte Tonausgabe oft stumm, obwohl sie „läuft“ – deshalb danach immer eine neue.
let alt = false, ruhe = 0;
function sitzung(art) { try { if (navigator.audioSession) navigator.audioSession.type = art; } catch (e) {} }
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") alt = true; });
// Muss beim Tippen oder Tastendruck aufgerufen werden, sonst bleibt der Ton auf dem iPhone gesperrt
export function wecken() {
  clearTimeout(ruhe);
  if (!an()) return null;
  try {
    sitzung("playback");
    if (K && (alt || !["running", "suspended"].includes(K.ctx.state))) { K.ctx.close().catch(() => {}); K = null; }
    alt = false;
    if (!K) K = anlage(new (window.AudioContext || window.webkitAudioContext)());
    if (K.ctx.state !== "running") K.ctx.resume().catch(() => {});
    ["buzzer", "halt", "dunkel", "offen"].forEach(laden);
    const s = K.ctx.createBufferSource(); s.buffer = K.ctx.createBuffer(1, 1, K.ctx.sampleRate); s.connect(K.ctx.destination); s.start();
  } catch (e) { K = null; }
  return K;
}
export const tonLaeuft = () => !an() || !!K && K.ctx.state === "running";
// Nach dem Buzzern: Ton-Ausgabe freigeben, damit Musik aus anderen Apps weiterlaufen kann
export function schlafen(nach = 2500) { clearTimeout(ruhe); ruhe = setTimeout(() => { try { if (K) K.ctx.suspend().catch(() => {}); } catch (e) {} sitzung("auto"); }, nach); }
// ---- Fertige Sounds
export const STILE = [["magie", "Legendär"], ["kino", "Kinotrailer"], ["chor", "Chor und Orchester"], ["bass", "Bass-Drop"], ["arena", "Arena"]];
export function stilArt() { let a = ""; try { a = localStorage.getItem("chaos-klang"); } catch (e) {} return a === "wechsel" || STILE.some(x => x[0] === a) ? a : "magie"; }
export function stilSetzen(a) { try { localStorage.setItem("chaos-klang", a); } catch (e) {} }
const DATEI = {}, HOLT = {}; let stil = "magie";
export function laden(name) {
  return HOLT[name] ??= fetch(new URL(`sound/${name}.mp3`, import.meta.url)).then(a => { if (!a.ok) throw 0; return a.arrayBuffer(); })
    .then(b => new Promise((ja, nein) => { const c = K ? K.ctx : new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100); const p = c.decodeAudioData(b, ja, nein); if (p && p.catch) p.catch(nein); }))
    .then(b => DATEI[name] = b).catch(() => { delete HOLT[name]; });
}
// Vor der Animation: Stil festlegen und die passende Datei holen
export function trefferLaden(art) { const a = stilArt(); stil = a === "wechsel" ? STILE[Math.floor(Math.random() * STILE.length)][0] : a; return laden(`${art}-${stil}`); }
function datei(k, t, name) {
  if (!DATEI[name]) { laden(name); return false; }
  dateiAus(k, t); const s = k.ctx.createBufferSource(), g = k.ctx.createGain(); s.buffer = DATEI[name]; s.connect(g).connect(k.fest); s.start(t); const x = {s, g}; k.spielt.push(x); s.onended = () => { k.spielt = k.spielt.filter(y => y !== x); }; return true;
}
function dateiAus(k, t, d = .09) { for (const {s, g} of k.spielt) try { g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(.0001, t + d); s.stop(t + d + .02); } catch (e) {} k.spielt = []; }
const los = f => (...a) => { if (!an() || !K) return; try { f(K, K.ctx.currentTime + .005, ...a); } catch (e) {} };
function ton(k, t, f, dauer, vol, {art = "sine", f2 = 0, an = .003, hall = 0, tief = 0} = {}) {
  const o = k.ctx.createOscillator(), g = k.ctx.createGain(); o.type = art; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dauer * .6);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + an); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  let z = g; o.connect(g); if (tief) { z = k.ctx.createBiquadFilter(); z.type = "lowpass"; z.frequency.value = tief; g.connect(z); }
  z.connect(k.press); if (hall) { const h = k.ctx.createGain(); h.gain.value = hall; z.connect(h).connect(k.hall); }
  o.start(t); o.stop(t + dauer + .05);
}
function rausch(k, t, dauer, vol, {art = "bandpass", f = 1000, f2 = 0, q = 1, an = .004, hall = 0} = {}) {
  const s = k.ctx.createBufferSource(), b = k.ctx.createBiquadFilter(), g = k.ctx.createGain(); s.buffer = k.rb; b.type = art; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dauer);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + an); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  s.connect(b).connect(g).connect(k.press); if (hall) { const h = k.ctx.createGain(); h.gain.value = hall; g.connect(h).connect(k.hall); }
  s.start(t, Math.random()); s.stop(t + dauer + .05);
}
export const spiele = {
  // Drücken: Klack, Bass-Schlag, das Band zieht an. dauer = Laufzeit in Sekunden, für den Spannungston am Ende
  buzzer(k, t, dauer = 7.6) {
    if (datei(k, t, "buzzer")) return spannung(k, t + dauer * .42, dauer * .58);
    rausch(k, t, .05, .7, {f: 2600, q: .8}); ton(k, t, 170, .09, .5, {art: "square", tief: 900});
    ton(k, t + .02, 128, 1.7, 1, {f2: 43, hall: .25}); ton(k, t + .02, 86, 1.2, .5, {art: "triangle", f2: 43}); rausch(k, t + .02, .35, .5, {art: "lowpass", f: 420, f2: 90});
    rausch(k, t + .05, .8, .2, {f: 350, f2: 4200, q: .9, an: .5});
    spannung(k, t + dauer * .42, dauer * .58);
  },
  // Ein Booster läuft durch die Mitte, p = Fortschritt 0 bis 1. Zwei Tonhöhen im Wechsel, zum Schluss lauter und trockener
  tick(k, t, p = 0) {
    k.letzter = !k.letzter; const f = k.letzter ? 587 : 330, v = .28 + .42 * p * p;
    ton(k, t, f, .13, v, {f2: f * .97, hall: .12 + .25 * p}); ton(k, t, f * 3.93, .035, v * .45); rausch(k, t, .018, v * .8, {f: 3400, q: 1.4});
  },
  // Halt auf dem Booster: Schlag und heller Akkord. Bei einem epischen Pack geht stattdessen das Licht aus: tiefer Schlag und Herzklopfen
  halt(k, t, stark = false) {
    spannungAus(k, t); if (datei(k, t, stark ? "dunkel" : "halt")) return; rausch(k, t, .06, .55, {art: "highpass", f: 3500}); ton(k, t, 110, .9, .9, {f2: 55}); rausch(k, t, .3, .35, {art: "lowpass", f: 700, f2: 120});
    [294, 440, 587, 740, 880, 1175].forEach((f, i) => { ton(k, t + i * .035, f, 1.7 - i * .1, .17, {art: "triangle", hall: .7}); ton(k, t + i * .035, f * 2.003, .8, .05, {hall: .7}); });
    [2349, 2960, 3520, 4699].forEach((f, i) => ton(k, t + .28 + i * .07, f, .5, .05, {hall: 1})); rausch(k, t + .05, 1.1, .07, {art: "highpass", f: 6500, an: .15, hall: .5});
  },
  // Auftritt einer Sorte: fertig gemischte Datei, sonst der normale Halt
  auftritt(k, t, b) { spannungAus(k, t); if (!datei(k, t, "auftritt-" + b)) spiele.halt(k, t); },
  // Der Booster fährt nach unten und setzt auf
  runter(k, t, dauer = .8) {
    rausch(k, t, dauer, .75, {f: 2600, f2: 260, q: 1.1, an: dauer * .4, hall: .2}); ton(k, t, 520, dauer, .16, {f2: 120, an: .1});
    ton(k, t + dauer, 105, .35, .85, {f2: 48}); rausch(k, t + dauer, .09, .4, {art: "lowpass", f: 900, f2: 200, hall: .2});
  },
  // Beispielkarte klappt auf, i = 0 bis 3
  karte(k, t, i = 0) { rausch(k, t, .08, .6, {f: 1800, f2: 4200, q: .9}); ton(k, t + .03, [587, 740, 880, 1175][i % 4], .5, .24, {art: "triangle", hall: .5}); },
  // Episches Pack: Anlauf, großer Schlag bei b Sekunden, Fanfare und zwei Schläge für den Schriftzug. Je Fassung anders gefärbt.
  treffer(k, t, art = "splitter", b = 1.2) {
    spannungAus(k, t); if (datei(k, t, `${art}-${stil}`)) return;
    const s = t + b;
    const anlauf = (f, f2, v = .3) => { rausch(k, t, b, v, {f, f2, q: 1.2, an: b * .85}); [55, 55.4, 82.4].forEach(x => ton(k, t, x, b * 1.05, .2, {art: "sawtooth", f2: x * 2, an: b * .8, tief: 700})); };
    const donner = (z, v = 1) => { rausch(k, z, .12, .9 * v, {art: "highpass", f: 2400, hall: .4}); rausch(k, z, 1.6, .9 * v, {art: "lowpass", f: 900, f2: 60, hall: .5}); ton(k, z, 90, .9, .8 * v, {f2: 34}); };
    if (art === "splitter") { anlauf(300, 3000, .2); [.22, .3, .62, .7, .78, .86].forEach((x, i) => { rausch(k, t + x, .05, .8, {f: 3200 + i * 500, q: 2.2, hall: .3}); rausch(k, t + x + .02, .03, .6, {art: "highpass", f: 5200}); }); }
    if (art === "blitz") { rausch(k, t, b, .3, {art: "lowpass", f: 160, f2: 300, an: .3}); donner(t + .35, .45); donner(t + .85, .7); }
    if (art === "meteor") { rausch(k, t + .1, .5, .5, {f: 500, f2: 4200, an: .3}); ton(k, t + .78, 1500, b - .76, .22, {art: "sawtooth", f2: 160, an: .1, tief: 2200}); rausch(k, t + .7, b - .68, .9, {f: 3200, f2: 260, q: .7, an: (b - .7) * .9}); }
    if (art === "loch") { rausch(k, t, 1.7, .6, {f: 180, f2: 5200, q: 1.6, an: 1.6}); [110, 164.8, 220].forEach(x => ton(k, t, x, 1.75, .16, {art: "sawtooth", f2: x * 4, an: 1.5, tief: 1600})); }
    if (art === "gold") { for (let i = 0; i < 16; i++) { const p = i / 16, z = t + b * (1 - (1 - p) ** 1.9); rausch(k, z, .05, .2 + .45 * p, {f: 900 + 2200 * p, q: 1.6}); ton(k, z, 440 * 2 ** (p * 2), .09, .1 + .1 * p, {art: "triangle"}); } }
    // der große Schlag
    donner(s, 1); ton(k, s, 150, 1.8, 1, {f2: 30, hall: .3}); ton(k, s, 58, 1.5, .8, {art: "triangle", f2: 29});
    if (art === "splitter") for (let i = 0; i < 26; i++) ton(k, s + .02 + Math.random() ** 1.6 * 1.1, 2200 + Math.random() * 5200, .16 + Math.random() * .3, .07, {hall: .8});
    if (art === "gold") for (let i = 0; i < 30; i++) { const z = s + .1 + Math.random() * 1.7, f = 2600 + Math.random() * 2400; ton(k, z, f, .22, .07, {hall: .4}); ton(k, z, f * 1.51, .16, .045, {hall: .4}); }
    if (art === "meteor") rausch(k, s + .1, 2.2, .3, {art: "lowpass", f: 500, f2: 120, an: .2});
    // Fanfare: Bläser in D-Dur, dann der volle Akkord mit dem Schriftzug
    [[.22, [294, 440]], [.36, [370, 587]], [.5, [294, 440, 587, 740, 880]]].forEach(([d, l], i) => l.forEach(f => [1, 1.006].forEach(v => ton(k, s + d, f * v, i === 2 ? 1.9 : .17, i === 2 ? .12 : .16, {art: "sawtooth", an: .02, hall: .6, tief: 2600}))));
    ton(k, s + .5, 98, .7, .8, {f2: 49}); rausch(k, s + .5, .2, .5, {art: "lowpass", f: 1600, f2: 200, hall: .3});
    [2349, 2960, 3520, 4699].forEach((f, i) => ton(k, s + 1 + i * .07, f, .6, .05, {hall: 1}));
  },
  // Folie reißt, p = wie weit schon auf
  riss(k, t, p = 0) { for (let i = 0; i < 3; i++) rausch(k, t + i * .012 + Math.random() * .01, .035, .4 + .5 * Math.random(), {f: 1500 + p * 2600 + Math.random() * 1200, q: 1.8}); rausch(k, t, .06, .25, {art: "highpass", f: 3200}); },
  // Pack ist offen: Karten steigen heraus
  offen(k, t) {
    if (datei(k, t, "offen")) return;
    rausch(k, t, .5, .5, {f: 700, f2: 5200, q: .8, an: .18, hall: .3}); ton(k, t, 98, .5, .5, {f2: 49});
    [587, 880, 1175, 1480, 1760, 2349].forEach((f, i) => ton(k, t + .08 + i * .06, f, .9, .16, {art: "triangle", hall: .9}));
  }
};
function spannung(k, t, dauer) {
  const g = k.ctx.createGain(), b = k.ctx.createBiquadFilter(); b.type = "lowpass"; b.frequency.setValueAtTime(130, t); b.frequency.exponentialRampToValueAtTime(900, t + dauer);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + dauer); b.connect(g).connect(k.press);
  const os = [73.4, 73.9, 110].map(f => { const o = k.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.26, t + dauer); o.connect(b); o.start(t); o.stop(t + dauer + 1); return o; });
  k.dron = {g, os};
}
function spannungAus(k, t) { if (!k.dron) return; const {g, os} = k.dron; k.dron = null; try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(.0001, t, .03); os.forEach(o => o.stop(t + .3)); } catch (e) {} }
export function stille() { if (K) { spannungAus(K, K.ctx.currentTime); dateiAus(K, K.ctx.currentTime, .25); } }
export const klang = Object.fromEntries(Object.entries(spiele).map(([n, f]) => [n, los(f)]));
