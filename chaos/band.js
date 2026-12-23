// Das Booster-Band: fährt schnell los, wird langsamer und hält mit dem Ziel-Booster in der Mitte. Für App und Buzzer-Programm.
export function bandFahren(ziel, sorten, treffer, {pfad = "chaos/", breite = 150, abstand = 18, dauer = 5200, laenge = 46, tick = null} = {}) {
  // sorten: Kürzel der Booster, die noch auf dem Band sein können (mehrfach = öfter); treffer: Kürzel, auf dem es hält
  const misch = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const reihe = [];
  while (reihe.length < laenge + 8) reihe.push(...misch(sorten));
  reihe.length = laenge + 8;
  const halt = laenge;                                  // an dieser Stelle liegt der gezogene Booster
  reihe[halt] = treffer;
  // Zwei gleiche nebeneinander sehen nach Fehler aus
  const arten = new Set(sorten);
  if (arten.size > 3) for (let i = 1; i < reihe.length; i++) if (i !== halt && (reihe[i] === reihe[i - 1] || (i + 1 === halt && reihe[i] === treffer))) {
    const frei = [...arten].filter(x => x !== reihe[i - 1] && x !== reihe[i + 1]); reihe[i] = frei[Math.floor(Math.random() * frei.length)];
  }
  ziel.innerHTML = `<div class="band-reihe" style="gap:${abstand}px">${reihe.map(b => `<img src="${pfad}${b}.jpg" alt="" style="width:${breite}px" draggable="false">`).join("")}</div>`;
  const el = ziel.firstElementChild, schritt = breite + abstand;
  const mitte = i => ziel.clientWidth / 2 - (i * schritt + breite / 2);
  const von = mitte(2), bis = mitte(halt);
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return new Promise(fertig => {
    let ende = false, letzte = 2;
    const schluss = () => { if (ende) return; ende = true; el.style.transform = `translate3d(${mitte(halt)}px,0,0)`; el.children[halt].classList.add("treffer"); fertig(); };
    ziel.bandSchluss = schluss;                          // zum Überspringen
    if (ruhig) return schluss();
    const start = performance.now();
    const bild = jetzt => {
      if (ende) return;
      const t = Math.min(1, (jetzt - start) / dauer);
      const an = 0.07, k = 3.4;                          // kurz anfahren, dann lange auslaufen
      const g = x => 1 - Math.pow(1 - x, k);
      const w = t < an ? g(an) * (t / an) * (t / an) * 0.6 : g(an) * 0.6 + (1 - g(an) * 0.6) * g((t - an) / (1 - an));
      const x = von + (bis - von) * w;
      el.style.transform = `translate3d(${x}px,0,0)`;
      const vorn = Math.round((ziel.clientWidth / 2 - x - breite / 2) / schritt);
      if (vorn !== letzte) { letzte = vorn; if (tick) tick(t); }
      t < 1 ? requestAnimationFrame(bild) : schluss();
    };
    requestAnimationFrame(bild);
  });
}
