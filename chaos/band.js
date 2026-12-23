// Verlauf: sofort volles Tempo (rund 45 Booster pro Sekunde), dann immer flacher. Der letzte Booster braucht gut 1,5 Sekunden.
const AN = .03, KURVE = 3.2;
const zeit = t => (t < AN ? t * t / (2 * AN) : t - AN / 2) / (1 - AN / 2);
const weg = t => 1 - Math.pow(1 - zeit(t), KURVE);
const tempo = t => KURVE * Math.pow(1 - zeit(t), KURVE - 1) * Math.min(1, t / AN);      // Ableitung von weg
const misch = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const HALT = 8;                                         // so viele Booster liegen links und rechts neben dem in der Mitte
const LADE = new Map();
function lade(u) { if (!LADE.has(u)) { const i = new Image(); i.src = u; LADE.set(u, (i.decode ? i.decode() : new Promise(r => { i.onload = r; })).then(() => i, () => i)); } return LADE.get(u); }
function reiheAus(sorten, n) {
  const l = [], arten = new Set(sorten); while (l.length < n) l.push(...misch(sorten)); l.length = n;
  if (arten.size > 3) for (let i = 1; i < n; i++) if (l[i] === l[i - 1]) l[i] = misch([...arten].filter(x => x !== l[i - 1] && x !== l[i + 1]))[0];
  return l;
}
function stelle(ziel, reihe, {pfad, breite, abstand}) {   // stehende Reihe, Nummer HALT in der Mitte
  const x = ziel.clientWidth / 2 - HALT * (breite + abstand) - breite / 2;
  ziel.innerHTML = `<div class="band-reihe" style="gap:${abstand}px;transform:translate3d(${x}px,0,0)">${reihe.map(b => `<img src="${pfad}${b}.jpg" alt="" style="width:${breite}px" draggable="false">`).join("")}</div>`;
  return ziel.firstElementChild;
}
// Band vor dem Buzzern: steht still, die Fahrt beginnt mit genau diesen Boostern
export function bandRuhe(ziel, sorten, {pfad = "chaos/", breite = 150, abstand = 18} = {}) {
  ziel.ruhe = reiheAus(sorten, HALT * 2 + 1); stelle(ziel, ziel.ruhe, {pfad, breite, abstand}); new Set(sorten).forEach(b => lade(`${pfad}${b}.jpg`));
}
// Jeder Booster einmal scharf und zweimal waagerecht verwischt, damit schnelle Fahrt wie Tempo aussieht und nicht flackert
function vorlagen(bild, b, h, dpr) {
  const eine = (r, n, q) => {
    const c = document.createElement("canvas"); c.width = Math.ceil((b + 2 * r) * q); c.height = Math.ceil(h * q);
    const x = c.getContext("2d"); x.scale(q, q);
    for (let i = 0; i < n; i++) { x.globalAlpha = 1 / (i + 1); const d = n > 1 ? r * 2 * i / (n - 1) : 0; if (n === 1) { x.beginPath(); x.roundRect ? x.roundRect(0, 0, b, h, 10) : x.rect(0, 0, b, h); x.clip(); } x.drawImage(bild, d, 0, b, h); }
    return {c, r};
  };
  return [eine(0, 1, dpr), eine(b * .16, 9, 1), eine(b * .5, 21, .6)];
}
// Nach dem Halt: Das Band rückt klein nach oben, der gezogene Booster fährt aus dem Band nach unten auf seinen Platz.
// umbauen() stellt die Seite um und gibt das Zielbild zurück.
export async function bandAblegen(bahn, umbauen, {dauer = 1000} = {}) {
  const pack = bahn.querySelector(".treffer"), r0 = pack.getBoundingClientRect(), b0 = bahn.getBoundingClientRect();
  const ziel = umbauen(), b1 = bahn.getBoundingClientRect(), z = ziel.getBoundingClientRect();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !ziel.animate) return;
  const flug = pack.cloneNode(); flug.className = "band-flug";
  flug.style.cssText = `position:fixed;margin:0;left:${r0.left}px;top:${r0.top}px;width:${r0.width}px;height:${r0.height}px;z-index:50;transform-origin:0 0;border-radius:10px;pointer-events:none`;
  pack.style.visibility = "hidden"; ziel.style.visibility = "hidden"; document.body.appendChild(flug);
  bahn.animate([{transform: `translateY(${b0.top - b1.top}px) scale(1)`}, {transform: getComputedStyle(bahn).transform}], {duration: dauer * .7, easing: "ease-in-out"});
  const nach = (dy, f = 1) => `translate(${z.left - r0.left}px,${z.top - r0.top + dy}px) scale(${z.width / r0.width * f})`;
  try {
    await flug.animate([{transform: "none", easing: "cubic-bezier(.55,0,.6,1)"}, {transform: nach(12), offset: .78, easing: "ease-out"}, {transform: nach(-4), offset: .9, easing: "ease-in"}, {transform: nach(0)}],
      {duration: dauer, fill: "forwards"}).finished;
  } finally { flug.remove(); ziel.style.visibility = ""; }
}
// Das Booster-Band: fährt schnell los, wird langsamer und hält mit dem Ziel-Booster in der Mitte. Für App und Buzzer-Programm.
export async function bandFahren(ziel, sorten, treffer, {pfad = "chaos/", breite = 150, abstand = 18, dauer = 6900, laenge = 100, tick = null} = {}) {
  // sorten: Kürzel der Booster, die noch auf dem Band sein können (mehrfach = öfter); treffer: Kürzel, auf dem es hält
  const ruhe = ziel.ruhe || reiheAus(sorten, HALT * 2 + 1), reihe = [...reiheAus(sorten, laenge), ...ruhe];
  reihe[HALT] = treffer;                                // hier hält es; das Band läuft wie in der Show nach rechts
  const arten = [...new Set(sorten)];
  for (const i of [HALT - 1, HALT + 1]) if (arten.length > 3 && reihe[i] === treffer) reihe[i] = arten.find(x => x !== treffer && x !== reihe[i - 1] && x !== reihe[i + 1]);
  let ende = false, fertig; const vorbei = new Promise(f => { fertig = f; });
  const schluss = () => { if (ende) return; ende = true; stelle(ziel, reihe.slice(0, HALT * 2 + 1), {pfad, breite, abstand}).children[HALT].classList.add("treffer"); ziel.ruhe = null; fertig(); };
  ziel.bandSchluss = schluss;                            // zum Überspringen
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { schluss(); return vorbei; }
  const bilder = await Promise.race([Promise.all(arten.map(b => lade(`${pfad}${b}.jpg`))), new Promise(f => setTimeout(f, 1500))]);
  if (ende || !bilder) { schluss(); return vorbei; }
  const W = ziel.clientWidth, h = Math.round(breite * 760 / 480), dpr = Math.min(2, devicePixelRatio || 1), V = Object.fromEntries(arten.map((b, i) => [b, vorlagen(bilder[i], breite, h, dpr)]));
  if (!V[treffer]) V[treffer] = vorlagen(await lade(`${pfad}${treffer}.jpg`), breite, h, dpr);
  const lw = document.createElement("canvas"); lw.width = W * dpr; lw.height = h * dpr; lw.style.cssText = `display:block;width:${W}px;height:${h}px`;
  const x = lw.getContext("2d"), schritt = breite + abstand, grenze = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  let start = 0, letzte = laenge * 2, tickZeit = 0;
  const male = (ort, v) => {                            // ort: Nummer in der Mitte (mit Nachkomma), v: Booster pro Sekunde
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, h);
    const m = grenze(v, 5, 11), st = grenze(v, 14, 24), seite = Math.ceil(W / 2 / schritt) + 1;
    for (let i = Math.max(0, Math.floor(ort) - seite); i <= Math.min(reihe.length - 1, Math.ceil(ort) + seite); i++) {
      const X = W / 2 - breite / 2 + (i - ort) * schritt, t = V[reihe[i]]; if (!t) continue;
      const zeig = (k, al) => { if (al <= 0) return; x.globalAlpha = al; x.drawImage(t[k].c, X - t[k].r, 0, breite + 2 * t[k].r, h); };
      if (m < 1) zeig(0, 1); if (st < 1) zeig(1, m); zeig(2, st);
    }
  };
  male(laenge + HALT, 0); ziel.replaceChildren(lw);
  const bild = jetzt => {
    if (ende) return;
    if (!start) start = jetzt;
    const t = Math.min(1, (jetzt - start) / dauer), ort = HALT + laenge * (1 - weg(t)), v = laenge * tempo(t) / dauer * 1000;
    male(ort, v);
    // Ticken bei jedem Booster, beim langsamen Auslaufen auch bei jedem halben, bei vollem Tempo höchstens 18-mal pro Sekunde
    const vorn = Math.round((ort - HALT) * 2);
    if (vorn !== letzte) { letzte = vorn; if (tick && (vorn % 2 === 0 || v < 4) && jetzt - tickZeit > 55) { tickZeit = jetzt; tick(t); } }
    t < 1 ? requestAnimationFrame(bild) : schluss();
  };
  requestAnimationFrame(bild);
  return vorbei;
}
