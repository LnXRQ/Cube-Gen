// Turnier im Schweizer System: Paarungen, Punkte und Tabelle. Reine Rechnung, ohne Bildschirm.
// T = {runden: [{paare: [{a, b, ga, gb}]}], raus: []}. b = -1 heißt spielfrei, ga/gb = gewonnene Spiele (null = noch offen).
const misch = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const rundenZahl = n => n < 3 ? 1 : Math.min(n % 2 ? n : n - 1, Math.max(3, Math.ceil(Math.log2(n))));
export const fertig = p => p.b < 0 || p.ga !== null && p.gb !== null && p.ga + p.gb < 4;
export const rundeFertig = r => r.paare.every(fertig);

// Tabelle: Sieg 3, Unentschieden 1, spielfrei zählt als 2:0. Bei Gleichstand: Stärke der Gegner, eigene Spiele, Spiele der Gegner
export function tabelle(T, n) {
  const S = Array.from({length: n}, (_, i) => ({i, punkte: 0, s: 0, u: 0, v: 0, partien: 0, spielpunkte: 0, spiele: 0, gegner: [], raus: T.raus.includes(i)}));
  for (const r of T.runden) for (const p of r.paare) {
    if (!fertig(p)) continue;
    if (p.b < 0) { const x = S[p.a]; x.punkte += 3; x.s++; x.partien++; x.spielpunkte += 6; x.spiele += 2; x.frei = true; continue; }
    for (const [ich, er, g, w] of [[p.a, p.b, p.ga, p.gb], [p.b, p.a, p.gb, p.ga]]) {
      const x = S[ich]; x.gegner.push(er); x.partien++; x.spiele += g + w; x.spielpunkte += 3 * g;
      if (g > w) { x.punkte += 3; x.s++; } else if (g === w) { x.punkte++; x.u++; } else x.v++;
    }
  }
  const mw = x => Math.max(1 / 3, x.partien ? x.punkte / (3 * x.partien) : 0), gw = x => Math.max(1 / 3, x.spiele ? x.spielpunkte / (3 * x.spiele) : 0), schnitt = (l, f) => l.length ? l.reduce((a, g) => a + f(S[g]), 0) / l.length : 0;
  for (const x of S) { x.omw = schnitt(x.gegner, mw); x.gw = gw(x); x.ogw = schnitt(x.gegner, gw); }
  const gleich = (a, b) => b.punkte - a.punkte || b.omw - a.omw || b.gw - a.gw || b.ogw - a.ogw;
  const l = [...S].sort((a, b) => { const d = gleich(a, b); return Math.abs(d) > 1e-9 ? d : a.i - b.i; });
  l.forEach((x, k) => { x.platz = k && Math.abs(gleich(l[k - 1], x)) < 1e-9 ? l[k - 1].platz : k + 1; }); return l;
}

// Nächste Runde: möglichst gleich viele Punkte gegeneinander, niemand zweimal gegen denselben, spielfrei jeder höchstens einmal und von unten
export function paaren(T, n) {
  const S = tabelle(T, n), P = Object.fromEntries(S.map(x => [x.i, x])), alt = new Set(); for (const r of T.runden) for (const p of r.paare) if (p.b >= 0) alt.add(p.a + "-" + p.b).add(p.b + "-" + p.a);
  const da = misch(S.filter(x => !x.raus).map(x => x.i)).sort((a, b) => P[b].punkte - P[a].punkte); if (da.length % 2) da.push(-1);
  const preis = (a, b) => b < 0 ? (P[a].frei ? 1e6 : 0) + P[a].punkte * 40 : (alt.has(a + "-" + b) ? 1e6 : 0) + (P[a].punkte - P[b].punkte) ** 2 * 10;
  let best = null, wert = Infinity;
  const suche = (l, k, w) => {
    if (w >= wert) return; if (!l.length) { best = k; wert = w; return; }
    const [a, ...rest] = l; for (const b of rest) suche(rest.filter(x => x !== b), [...k, [a, b]], w + preis(a, b));
  };
  suche(da, [], 0);
  return {paare: (best || []).map(([a, b]) => b >= 0 && Math.random() < .5 ? [b, a] : [a, b]).map(([a, b]) => ({a, b, ga: b < 0 ? 2 : null, gb: b < 0 ? 0 : null}))
    .sort((x, y) => (x.b < 0) - (y.b < 0) || P[y.a].punkte + (P[y.b]?.punkte || 0) - P[x.a].punkte - (P[x.b]?.punkte || 0))};
}
