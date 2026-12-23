// Pack aufreißen: Der obere Streifen löst sich mit dem Finger (oder von selbst) von links nach rechts und rollt sich ein,
// Licht kommt aus dem Riss, die Karten steigen heraus.
const N = 26, FALZ = .085, KANTE = FALZ + .004;           // FALZ: geriffelte Folienkante über dem Booster, darunter reißt es
// Booster mit Folienkante oben, wie bei echten Packs
function mitFalz(img, farbe) {
  const b = 480, f = Math.round(760 * FALZ / (1 - FALZ)), h = 760 + f, c = document.createElement("canvas"); c.width = b; c.height = h; const x = c.getContext("2d");
  x.drawImage(img, 0, f, b, 760);
  const fh = f + 26, v = x.createLinearGradient(0, 0, 0, fh); v.addColorStop(0, "#5a6fd6"); v.addColorStop(.5, "#33479f"); v.addColorStop(1, "#1a2566"); x.fillStyle = v; x.fillRect(0, 0, b, fh);
  for (let i = 0; i < b; i += 8) { x.fillStyle = "rgba(255,255,255,.2)"; x.fillRect(i, 0, 3, f - 4); x.fillStyle = "rgba(4,8,40,.35)"; x.fillRect(i + 4, 0, 3, f - 4); }
  x.fillStyle = farbe; x.globalAlpha = .9; x.fillRect(0, f - 2, b, 4); x.globalAlpha = 1;
  const g = x.createLinearGradient(0, f + 2, 0, fh); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, f + 2, b, fh - f);
  return c.toDataURL("image/jpeg", .9);
}
export async function packBauen(ziel, {bild, farbe = "#ffd54a", karten = [], riss = () => {}, offen = () => {}}) {
  const img = new Image(); img.src = bild; await new Promise(f => { img.onload = img.onerror = f; if (img.complete) f(); });
  try { bild = mitFalz(img, farbe); } catch (e) {}
  const zack = Array.from({length: N + 1}, (_, i) => KANTE + (i % 2 ? .007 : -.007) + (Math.random() - .5) * .008), pro = v => (v * 100).toFixed(2) + "%";
  ziel.innerHTML = `<div class="riss-karten">${karten.map((u, i) => `<img src="${u}" alt="" style="--i:${i - (karten.length - 1) / 2}">`).join("")}</div><div class="riss-licht"></div>
    <div class="riss-pack" style="background-image:url('${bild}');clip-path:polygon(${zack.map((y, i) => pro(i / N) + " " + pro(y)).join(",")},100% 100%,0 100%)"></div>
    <div class="riss-streifen">${Array.from({length: N}, (_, i) => `<i style="background-image:url('${bild}')"></i>`).join("")}</div>`;
  const W = ziel.clientWidth, H = ziel.clientHeight, w = W / N, licht = ziel.querySelector(".riss-licht"), hoch = H * (KANTE + .02), teile = [...ziel.querySelectorAll(".riss-streifen i")];
  teile.forEach((el, i) => {
    el.style.cssText += `;left:${i * w}px;width:${w + .6}px;height:${hoch}px;background-size:${W}px ${H}px;background-position:${-i * w}px 0;transform-origin:100% ${zack[i + 1] * H}px;clip-path:polygon(0 0,100% 0,100% ${zack[i + 1] * H}px,0 ${zack[i] * H}px)`;
  });
  let p = 0, fertig = false, laut = 0, los; const ende = new Promise(f => { los = f; });
  const male = neu => {
    p = Math.max(0, Math.min(1, neu));
    const bis = Math.floor(p * N + .001); let x = bis * w, y = 0, winkel = 0;
    teile.forEach((el, i) => { if (i >= bis) el.style.transform = ""; });
    for (let i = bis - 1; i >= 0; i--) {                 // vom Riss aus nach links: jedes Stück knickt etwas weiter ab, so rollt sich der Streifen auf
      winkel = Math.min(3.6, winkel + .03 + .012 * (bis - i));
      teile[i].style.transform = `translate(${(x - (i + 1) * w).toFixed(1)}px,${y.toFixed(1)}px) rotate(${winkel.toFixed(3)}rad)`;
      teile[i].style.filter = `brightness(${(1 - .35 * Math.min(1, winkel / 2)).toFixed(2)})`;
      x -= w * Math.cos(winkel); y -= w * Math.sin(winkel);
    }
    licht.style.width = p * 100 + "%"; licht.style.opacity = p ? 1 : 0;
    if (Math.floor(p * 18) > laut) { laut = Math.floor(p * 18); riss(p); }
  };
  const auf = async () => {
    if (fertig) return; fertig = true; male(1); offen();
    ziel.classList.add("offen"); setTimeout(los, 1500);
  };
  const vonSelbst = () => {                              // Knopf gedrückt: reißt in gut einer halben Sekunde auf
    if (fertig || ziel.dataset.zieht === "auto") return ende;
    ziel.dataset.zieht = "auto"; const von = p, start = performance.now(), dauer = 620 * (1 - von) + 60;
    const bild = jetzt => { const t = Math.min(1, (jetzt - start) / dauer); male(von + (1 - von) * (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t))); t < 1 ? requestAnimationFrame(bild) : auf(); };
    requestAnimationFrame(bild); return ende;
  };
  // Mit dem Finger: irgendwo auf dem Pack ansetzen und nach rechts ziehen
  let x0 = null, p0 = 0;
  ziel.onpointerdown = ev => { if (fertig || ziel.dataset.zieht === "auto") return; x0 = ev.clientX; p0 = p; try { ziel.setPointerCapture(ev.pointerId); } catch (e) {} };
  ziel.onpointermove = ev => { if (x0 === null || fertig || ziel.dataset.zieht === "auto") return; male(Math.max(p, p0 + (ev.clientX - x0) / (W * .85))); if (p >= .97) { x0 = null; auf(); } };
  ziel.onpointerup = ziel.onpointercancel = () => { if (x0 === null) return; x0 = null; if (p > .45) vonSelbst(); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return {ende, oeffnen: () => { if (!fertig) { fertig = true; offen(); los(); } return ende; }};
  return {ende, oeffnen: vonSelbst};
}
