// Verlauf wie bei „Pack It Up“ (dort 7 bis 8 Sekunden vom Buzzern bis zum Halt): kurz anfahren, gut ein Drittel der
// Zeit volles Tempo, dann lange auslaufen. Für den letzten Booster braucht das Band rund zwei Sekunden.
const AN = .04, VOLL = .42, AUS = 2.4, FLAECHE = AN / 2 + (VOLL - AN) + (1 - VOLL) / (AUS + 1);
function weg(t) {
  if (t < AN) return t * t / (2 * AN) / FLAECHE;
  if (t < VOLL) return (AN / 2 + t - AN) / FLAECHE;
  const s = (t - VOLL) / (1 - VOLL);
  return (VOLL - AN / 2 + (1 - VOLL) * (1 - Math.pow(1 - s, AUS + 1)) / (AUS + 1)) / FLAECHE;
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
export function bandFahren(ziel, sorten, treffer, {pfad = "chaos/", breite = 150, abstand = 18, dauer = 7600, laenge = 44, tick = null} = {}) {
  // sorten: Kürzel der Booster, die noch auf dem Band sein können (mehrfach = öfter); treffer: Kürzel, auf dem es hält
  const misch = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const reihe = [];
  while (reihe.length < laenge + 16) reihe.push(...misch(sorten));
  reihe.length = laenge + 16;
  const halt = 8;                                       // hier liegt der gezogene Booster; das Band läuft wie in der Show nach rechts
  reihe[halt] = treffer;
  // Zwei gleiche nebeneinander sehen nach Fehler aus
  const arten = new Set(sorten);
  if (arten.size > 3) for (let i = 1; i < reihe.length; i++) if (i !== halt && (reihe[i] === reihe[i - 1] || (i + 1 === halt && reihe[i] === treffer))) {
    const frei = [...arten].filter(x => x !== reihe[i - 1] && x !== reihe[i + 1]); reihe[i] = frei[Math.floor(Math.random() * frei.length)];
  }
  ziel.innerHTML = `<div class="band-reihe" style="gap:${abstand}px">${reihe.map(b => `<img src="${pfad}${b}.jpg" alt="" style="width:${breite}px" draggable="false">`).join("")}</div>`;
  const el = ziel.firstElementChild, schritt = breite + abstand;
  const mitte = i => ziel.clientWidth / 2 - (i * schritt + breite / 2);
  const von = mitte(halt + laenge), bis = mitte(halt);
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise(fertig => {
    let ende = false, letzte = (halt + laenge) * 2;
    const schluss = () => { if (ende) return; ende = true; el.style.transform = `translate3d(${mitte(halt)}px,0,0)`; el.children[halt].classList.add("treffer"); fertig(); };
    ziel.bandSchluss = schluss;                          // zum Überspringen
    if (ruhig) return schluss();
    const start = performance.now();
    const bild = jetzt => {
      if (ende) return;
      const t = Math.min(1, (jetzt - start) / dauer);
      const w = weg(t);
      const x = von + (bis - von) * w;
      el.style.transform = `translate3d(${x}px,0,0)`;
      // Ticken bei jedem Booster, beim langsamen Auslaufen auch bei jedem halben
      const vorn = Math.round((ziel.clientWidth / 2 - x - breite / 2) / schritt * 2);
      if (vorn !== letzte) { letzte = vorn; if (tick && (vorn % 2 === 0 || t > .62)) tick(t); }
      t < 1 ? requestAnimationFrame(bild) : schluss();
    };
    requestAnimationFrame(bild);
  });
}
