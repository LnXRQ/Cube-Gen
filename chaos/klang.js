// Eigene Klänge für das Booster-Band, live erzeugt – keine Tondateien. Aufbau wie in einer Spielshow:
// Bass-Schlag beim Buzzern, zweistimmiges Ticken je Booster, Spannung beim Auslaufen, heller Akkord beim Halt.
let K = null;
export function anlage(ctx) {
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.attack.value = .003; press.release.value = .16;
  const aus = ctx.createGain(); aus.gain.value = .72; press.connect(aus).connect(ctx.destination);
  const n = Math.floor(ctx.sampleRate * 1.5), hb = ctx.createBuffer(2, n, ctx.sampleRate), rb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = hb.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
  const r = rb.getChannelData(0); for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
  const hall = ctx.createConvolver(); hall.buffer = hb; const hg = ctx.createGain(); hg.gain.value = .32; hall.connect(hg).connect(press);
  return {ctx, press, hall, rb, letzter: false, dron: null};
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
    const s = K.ctx.createBufferSource(); s.buffer = K.ctx.createBuffer(1, 1, K.ctx.sampleRate); s.connect(K.ctx.destination); s.start();
  } catch (e) { K = null; }
  return K;
}
export const tonLaeuft = () => !an() || !!K && K.ctx.state === "running";
// Nach dem Buzzern: Ton-Ausgabe freigeben, damit Musik aus anderen Apps weiterlaufen kann
export function schlafen(nach = 2500) { clearTimeout(ruhe); ruhe = setTimeout(() => { try { if (K) K.ctx.suspend().catch(() => {}); } catch (e) {} sitzung("auto"); }, nach); }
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
  // Halt auf dem Booster: Schlag, heller Akkord nacheinander angeschlagen, Glitzern
  halt(k, t) {
    spannungAus(k, t); rausch(k, t, .06, .55, {art: "highpass", f: 3500}); ton(k, t, 110, .9, .9, {f2: 55}); rausch(k, t, .3, .35, {art: "lowpass", f: 700, f2: 120});
    [294, 440, 587, 740, 880, 1175].forEach((f, i) => { ton(k, t + i * .035, f, 1.7 - i * .1, .17, {art: "triangle", hall: .7}); ton(k, t + i * .035, f * 2.003, .8, .05, {hall: .7}); });
    [2349, 2960, 3520, 4699].forEach((f, i) => ton(k, t + .28 + i * .07, f, .5, .05, {hall: 1})); rausch(k, t + .05, 1.1, .07, {art: "highpass", f: 6500, an: .15, hall: .5});
  },
  // Der Booster fährt nach unten und setzt auf
  runter(k, t, dauer = .8) {
    rausch(k, t, dauer, .75, {f: 2600, f2: 260, q: 1.1, an: dauer * .4, hall: .2}); ton(k, t, 520, dauer, .16, {f2: 120, an: .1});
    ton(k, t + dauer, 105, .35, .85, {f2: 48}); rausch(k, t + dauer, .09, .4, {art: "lowpass", f: 900, f2: 200, hall: .2});
  },
  // Beispielkarte klappt auf, i = 0 bis 3
  karte(k, t, i = 0) { rausch(k, t, .08, .6, {f: 1800, f2: 4200, q: .9}); ton(k, t + .03, [587, 740, 880, 1175][i % 4], .5, .24, {art: "triangle", hall: .5}); },
  // Folie reißt, p = wie weit schon auf
  riss(k, t, p = 0) { for (let i = 0; i < 3; i++) rausch(k, t + i * .012 + Math.random() * .01, .035, .4 + .5 * Math.random(), {f: 1500 + p * 2600 + Math.random() * 1200, q: 1.8}); rausch(k, t, .06, .25, {art: "highpass", f: 3200}); },
  // Pack ist offen: Karten steigen heraus
  offen(k, t) {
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
export function stille() { if (K) spannungAus(K, K.ctx.currentTime); }
export const klang = Object.fromEntries(Object.entries(spiele).map(([n, f]) => [n, los(f)]));
