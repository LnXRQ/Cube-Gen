// Cube Draft fürs iPhone: Cubes offline aufs Handy laden, gegen Bots draften, Deck bauen,
// Drafts als Datei zurück an den PC (Ordner „handy“ im Cube-Gen-Ordner, über OneDrive).
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const pause = ms => new Promise(r => setTimeout(r, ms));
import {bandFahren, bandRuhe, bandAblegen} from "./chaos/band.js";
import {HIGHLIGHTS} from "./chaos/highlights.js";
import {packBauen} from "./chaos/aufreissen.js";
import {logoZeigen} from "./chaos/logo.js";
import {klang, STILE, stilArt, stilSetzen, laden, trefferLaden, wecken, schlafen, stille, tonAn, tonSetzen, tonLaeuft} from "./chaos/klang.js";
import {auftrittLaden, auftrittVorbereiten, auftrittZeigen, auftrittAn, auftrittSetzen} from "./chaos/auftritt.js";
import {TREFFER, SCHLAG, trefferArt, trefferSetzen, trefferLos, trefferZeigen} from "./chaos/treffer.js";
const SCRYFALL = "https://api.scryfall.com";
const BILDER = "karten-bilder-v1";
const FARBEN = {W: "var(--W)", U: "var(--U)", B: "var(--B)", R: "var(--R)", G: "var(--G)"};
const BASIS = {W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest"};
const ICON = {
  commander: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/></svg>`,
  vintage: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3h2v2L10.5 15.5l-2-2z"/><path d="M6 12l6 6M7.5 16.5L4 20"/><circle cx="3.6" cy="20.4" r="1"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  laden: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>`,
  datei: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>`,
  paket: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/></svg>`,
  weg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  offline: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2l20 20"/><path d="M7 18a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 1.7-3.1M11 6.2A6 6 0 0 1 18 8.5a4 4 0 0 1 2 7.2"/></svg>`,
  mehr: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>`,
  stern: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.9L22 12l-7.4 3.1L12 22l-2.6-6.9L2 12l7.4-3.1z"/></svg>`,
  wischen: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="14" rx="1.6" transform="rotate(12 12 10)"/><path d="M3 20h6M15 20h6M18 17.5l3 2.5-3 2.5M6 17.5L3 20l3 2.5"/></svg>`,
  bild: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 15.5l3-3.2 2.2 2.2L16 11.5"/><circle cx="9.5" cy="7.5" r="1.3"/></svg>`,
  liste: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>`
};

// ================================================================ Speicher auf dem iPhone (IndexedDB)
const DB = await new Promise((ok, nein) => {
  const r = indexedDB.open("cubegen-handy", 2);
  r.onupgradeneeded = () => {
    const namen = r.result.objectStoreNames;
    if (!namen.contains("cubes")) r.result.createObjectStore("cubes", {keyPath: "id"});
    if (!namen.contains("drafts")) r.result.createObjectStore("drafts", {keyPath: "id"});
    if (!namen.contains("karten")) r.result.createObjectStore("karten", {keyPath: "key"});     // alle Karten
    if (!namen.contains("meta")) r.result.createObjectStore("meta", {keyPath: "id"});
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => nein(r.error);
});
function speicher(store, modus, fn) {
  return new Promise((ok, nein) => {
    const t = DB.transaction(store, modus), s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = () => nein(t.error);
  });
}
const alle = store => speicher(store, "readonly", s => s.getAll());
const hole = (store, id) => speicher(store, "readonly", s => s.get(id));
const lege = (store, obj) => speicher(store, "readwrite", s => s.put(obj));
const loesche = (store, id) => speicher(store, "readwrite", s => s.delete(id));
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

// ================================================================ Draft-Motor (draft.py per Pyodide im Hintergrund)
const motor = new Worker("motor.js");
let auftrag = 0;
const wartet = new Map();
motor.onmessage = ev => {
  const {n, ok, r, fehler} = ev.data, w = wartet.get(n);
  wartet.delete(n);
  if (w) ok ? w.ok(JSON.parse(r)) : w.nein(new Error(fehler));
};
motor.onerror = ev => { for (const w of wartet.values()) w.nein(new Error(ev.message || "Der Draft-Motor ist abgestürzt.")); wartet.clear(); };
const rufe = (op, daten) => new Promise((ok, nein) => { const n = ++auftrag; wartet.set(n, {ok, nein}); motor.postMessage({n, op, daten}); });
let motorBereit = false;
rufe("bereit").then(() => { motorBereit = true; }).catch(e => hinweis("Draft-Motor startet nicht: " + e.message, 6000));

// ================================================================ Zustand und kleine Helfer
const CHAOS_ROTATION = "2026-12-26";
const S = {cubes: [], drafts: [], wahl: null, z: null, a: null, draftId: null, auswahl: [], laedt: new Map(), D: null, ansicht: "start",
  db: null, dbLaedt: null};
const zahl = n => Number(n || 0).toLocaleString("de-DE");
const norm = n => String(n || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").toLowerCase().trim();
const vorne = n => String(n || "").split(" // ")[0];
let hinweisUhr = null;
function hinweis(text, ms = 2600) {
  const h = $("#hinweis");
  h.textContent = text; h.hidden = false;
  clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => { h.hidden = true; }, ms);
}
function zeige(name) {
  S.ansicht = name;
  for (const v of ["start", "draft", "deck", "bots", "wahl"]) $("#" + v).hidden = v !== name;
}
function blatt(html) {
  $("#blatt_inhalt").innerHTML = html;
  $("#blatt").hidden = $("#schleier").hidden = false;
  return $("#blatt_inhalt");
}
function blattZu() { $("#blatt").hidden = $("#schleier").hidden = true; $("#blatt_inhalt").innerHTML = ""; }
$("#schleier").onclick = blattZu;
$("#blatt_zu").onclick = blattZu;
const pipsHtml = farben => `<span class="pips">${[...(farben || "")].filter(c => FARBEN[c]).map(c => `<i style="background:${FARBEN[c]}"></i>`).join("")}</span>`;

function karteHtml(k, klasse = "", extra = "") {
  const bild = k.bild ? `<img src="${esc(k.bild)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "";
  const holo = k.holo ? `<i class="foil"></i><span class="stern" aria-hidden="true">${ICON.stern}</span>` : "";
  return `<button type="button" class="karte ${klasse}" data-id="${esc(k.id)}" aria-label="${esc(k.name)}${k.holo ? ", Holo" : ""}">
    <span class="ersatz"><b>${esc(vorne(k.name))}</b><small>${esc(k.mana || "")}</small><small>${esc(k.typ || "")}</small></span>${bild}${holo}${extra}</button>`;
}

// Lange drücken zeigt die Karte groß
let druckUhr = null, gezoomt = false;
function lupe(wurzel, finde) {
  wurzel.addEventListener("touchstart", ev => {
    const el = ev.target.closest(".karte"); if (!el) return;
    gezoomt = false;
    druckUhr = setTimeout(() => { const k = finde(el.dataset.id); if (k) { gezoomt = true; zoom(k); } }, 430);
  }, {passive: true});
  for (const t of ["touchend", "touchmove", "touchcancel"]) wurzel.addEventListener(t, () => clearTimeout(druckUhr), {passive: true});
  wurzel.addEventListener("contextmenu", ev => ev.preventDefault());
}
function zoom(k) {
  if (!k) return;
  const text = `<div class="ersatz-gross"><b>${esc(k.name)}</b><span>${esc(k.mana || "")} · ${esc(k.typ || "")}</span><span>${esc(k.text || "").replace(/\n/g, "<br>")}</span></div>`;
  const seite = u => `<div class="zoom-karte">${text}${u ? `<img src="${esc(u)}" alt="${esc(k.name)}" onerror="this.remove()">` : ""}</div>`;
  $("#zoom").innerHTML = seite(k.bild) + (k.bild_rueck ? seite(k.bild_rueck) : "") + (k.ausgabe ? `<p class="zoom-ausgabe">${esc(k.ausgabe)}</p>` : "");
  $("#zoom").classList.toggle("zwei", !!k.bild_rueck);
  $("#zoom").hidden = false;
}
$("#zoom").onclick = () => { $("#zoom").hidden = true; };

// ================================================================ Start
async function ladeAlles() {
  try { S.db = (await hole("meta", "karten")) || null; } catch (e) { S.db = null; }
  S.cubes = (await alle("cubes")).sort((a, b) => (b.zeit_geladen || 0) - (a.zeit_geladen || 0));
  // Nach der kompletten Rotation der Event-Packs gilt einmalig wieder die voreingestellte Auswahl
  try {
    if (localStorage.getItem("chaos-rotation") !== CHAOS_ROTATION) {
      for (const c of S.cubes.filter(x => x.packs && Object.keys(x.auswahl || {}).length)) { c.auswahl = {}; await lege("cubes", c); }
      localStorage.setItem("chaos-rotation", CHAOS_ROTATION);
    }
  } catch (e) {}
  S.drafts = (await alle("drafts")).sort((a, b) => b.aktualisiert - a.aktualisiert);
  if (!S.cubes.some(c => c.id === S.wahl)) S.wahl = (S.cubes[0] || {}).id || null;
}
function cubeInfo(c) {
  const fmt = c.packs ? `${chaosPacks(c).length} von ${c.packs.length} Packs gewählt` : c.format === "commander" ? "Commander" : "Vintage";
  const l = S.laedt.get(c.id);
  if (l) return `${esc(l.text)}<span class="balken"><i style="width:${Math.round(100 * l.wert / Math.max(1, l.gesamt))}%"></i></span>`;
  const b = c.bilder || {};
  return `${fmt}${c.packs ? "" : " · " + c.karten.length}${b.gesamt && b.da < b.gesamt ? ` · Bilder ${b.da}/${b.gesamt}` : ""}`;
}
function zeichneStart() {
  zeige("start");
  $("#cubes").innerHTML = S.cubes.length ? S.cubes.map(c => {
    const b = c.bilder || {}, komplett = b.gesamt && b.da >= b.gesamt;
    return `<div class="cube" data-cube="${esc(c.id)}" role="button" tabindex="0" aria-pressed="${c.id === S.wahl}">
      <span class="cube-icon">${c.format === "commander" ? ICON.commander : ICON.vintage}</span>
      <span class="cube-text"><b>${esc(c.name)}</b><span>${cubeInfo(c)}</span></span>
      <span class="cube-status ${komplett ? "ok" : ""}" title="${komplett ? "offline bereit" : "Bilder fehlen noch"}">${S.laedt.has(c.id) ? "" : komplett ? ICON.ok : ICON.laden}</span>
      <button type="button" class="cube-mehr" data-menue="${esc(c.id)}" aria-label="Mehr zu ${esc(c.name)}">${ICON.mehr}</button></div>`;
  }).join("") : `<p class="klein-text">Noch kein Cube auf dem iPhone – bau einen oder lade einen.</p>`;
  // Frühere Drafts als Liste zum Aufklappen, damit sie die Cubes nicht verdrängen
  const offen = S.drafts.slice(0, 30), auf = draftsAuf();
  $("#laufend").innerHTML = offen.length ? `<button type="button" class="drafts-kopf" id="drafts_kopf" aria-expanded="${auf}">
      <span>Deine Drafts</span><small>${S.drafts.length}</small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    ${auf ? `<div class="drafts">${offen.map(d => `
    <div class="draft-zeile" data-draft="${esc(d.id)}" role="button" tabindex="0">
      <span><b>${esc(d.name)}</b><small>${esc(d.stand || "")} · ${new Date(d.zeit).toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit"})}</small></span>
      ${d.aktualisiert > (d.exportiert || 0) ? `<em>neu</em>` : ""}
      <button type="button" class="weg" data-weg="${esc(d.id)}" aria-label="Draft löschen">${ICON.weg}</button></div>`).join("")}</div>` : ""}` : "";
  const neu = S.drafts.filter(d => d.aktualisiert > (d.exportiert || 0)).length;
  $("#sync_zahl").hidden = !neu; $("#sync_zahl").textContent = neu;
  const c = S.cubes.find(x => x.id === S.wahl);
  // Nur solange die Kartendaten kommen, geht kein Draft. Fehlen nur Bilder, zeigt der Draft sie aus dem Netz.
  $("#los").disabled = !c || (S.laedt.get(c.id) || {}).art === "daten";
  zeichneDbChip();
  zeichneNetz();
}
function zeichneDbChip() {
  const ch = $("#db_chip"), l = S.dbLaedt;
  ch.classList.toggle("fehlt", !S.db && !l);
  ch.innerHTML = l ? `${ICON.laden}<span>${esc(l.text)}</span>`
    : S.db ? `${ICON.paket}<span><b>${zahl(S.db.anzahl)}</b> Karten · ${S.db.quelle === "pc" ? "vom PC" : "Scryfall"} · ${new Date(S.db.stand * 1000).toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit"})}</span>`
    : `${ICON.laden}<span>Alle Karten aufs iPhone laden</span>`;
}
let offlineBereit = false;
function zeichneNetz() {
  $("#netz").innerHTML = !navigator.onLine ? `${ICON.offline}<span>offline</span>`
    : !offlineBereit && "serviceWorker" in navigator ? `<span>App wird fürs Offline-Spielen gespeichert …</span>` : "";
}
if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then(() => { offlineBereit = true; zeichneNetz(); });
addEventListener("online", zeichneNetz); addEventListener("offline", zeichneNetz);

// Karten wischen: für den Cube, der gerade gewählt ist (orange umrandet)
$("#cube_wischen").onclick = () => {
  const c = S.cubes.find(x => x.id === S.wahl);
  if (!c) return hinweis("Lade zuerst einen Cube – dann kannst du Karten für ihn wischen.", 4000);
  if (c.packs) return hinweis("Beim Chaos Draft liegen die Karten fest in ihren Packs. Wischen geht nur bei den anderen Cubes.", 4500);
  if ((S.laedt.get(c.id) || {}).art === "daten") return hinweis("Der Cube lädt noch – gleich geht's.");
  oeffneWahl(c);
};
$("#cubes").addEventListener("click", ev => {
  const m = ev.target.closest("[data-menue]");
  if (m) return cubeMenue(S.cubes.find(c => c.id === m.dataset.menue));
  const b = ev.target.closest("[data-cube]"); if (!b) return;
  S.wahl = b.dataset.cube; zeichneStart();
});
function draftsAuf() { try { return localStorage.getItem("drafts-auf") === "1"; } catch (e) { return false; } }
let loeschenId = null;
$("#laufend").addEventListener("click", async ev => {
  if (ev.target.closest("#drafts_kopf")) {
    try { localStorage.setItem("drafts-auf", draftsAuf() ? "0" : "1"); } catch (e) {}
    return zeichneStart();
  }
  const w = ev.target.closest("[data-weg]");
  if (w) {
    ev.stopPropagation();
    if (loeschenId !== w.dataset.weg) { loeschenId = w.dataset.weg; hinweis("Nochmal tippen zum Löschen"); setTimeout(() => { loeschenId = null; }, 3000); return; }
    await loesche("drafts", w.dataset.weg); loeschenId = null; await ladeAlles(); zeichneStart(); return;
  }
  const d = ev.target.closest("[data-draft]");
  if (d) oeffneDraft(d.dataset.draft);
});

function cubeMenue(c) {
  if (!c) return;
  const b = c.bilder || {};
  const box = blatt(`<h2>${esc(c.name)}</h2>
    <p class="klein-text">${c.format === "commander" ? "Commander" : "Vintage"} · ${c.karten.length} Karten · Bilder ${b.da || 0} von ${b.gesamt || "?"}${c.quelle ? ` · ${esc(c.quelle)}` : ""}</p>
    <button type="button" class="quelle" id="m_liste">${ICON.liste}<span><b>Liste und Booster</b><small>alle Karten nach Farben wie in der Kiste, so packst du die Booster</small></span></button>
    <button type="button" class="quelle" id="m_druck">${ICON.datei}<span><b>Druck- und Sortierliste</b><small>was du drucken musst und was aus der Kiste rausgeht</small></span></button>
    <button type="button" class="quelle" id="m_bilder">${ICON.laden}<span><b>${S.laedt.has(c.id) ? "Laden neu starten" : "Bilder laden"}</b><small>${S.laedt.has(c.id) ? "falls es hängt – fertige Bilder bleiben" : "im WLAN, danach offline"}</small></span></button>
    <button type="button" class="quelle" id="m_weg">${ICON.weg}<span><b>Vom iPhone löschen</b><small>deine Drafts bleiben</small></span></button>`);
  box.querySelector("#m_liste").onclick = () => c.packs ? chaosBlatt(c) : listeBlatt(c);
  if (c.packs) box.querySelector("#m_liste small").textContent = "je Sorte 4 Vorschläge ansehen und 2 auswählen";
  if (c.packs) { box.querySelector("#m_liste b").textContent = "Packs aussuchen"; box.querySelector("#m_druck b").textContent = "Druckliste"; box.querySelector("#m_druck small").textContent = "alle Karten deiner gewählten Packs, mit passender Ausgabe"; }
  box.querySelector("#m_druck").onclick = () => c.packs ? chaosDruck(c) : druckBlatt(c);
  box.querySelector("#m_bilder").onclick = () => { blattZu(); bilderLaden(c); };
  let sicher = false;
  box.querySelector("#m_weg").onclick = async ev => {
    if (!sicher) { sicher = true; ev.currentTarget.querySelector("b").textContent = "Wirklich löschen?"; return; }
    neuerLauf(c.id); S.laedt.delete(c.id);          // ein laufendes Laden hört auf und legt den Cube nicht wieder an
    await loesche("cubes", c.id); blattZu(); await ladeAlles(); zeichneStart();
  };
}

const geaendert = id => { const c = S.cubes.find(x => x.id === id); return !!(c && (c.getauscht || []).length); };

// ================================================================ Cube laden: mitgeliefert, aus Dateien oder als Liste
$("#cube_laden").onclick = async () => {
  const box = blatt(`<h2>Cube laden</h2>
    <button type="button" class="quelle" id="q_datei">${ICON.datei}<span><b>Aus Dateien</b><small>Cube oder alle Karten vom PC (Ordner „handy“), oder eine Kartenliste</small></span></button>
    <p class="abschnitt">Mitgeliefert</p><div id="q_liste"><div class="lade"><i></i></div></div>`);
  box.querySelector("#q_datei").onclick = () => $("#datei").click();
  let liste = [];
  try { liste = (await (await fetch("cubes/index.json", {cache: "no-cache"})).json()).filter(x => x.art !== "karten"); } catch (e) {}
  const ziel = box.querySelector("#q_liste");
  if (!ziel) return;
  // Schon geladene Cubes bleiben antippbar: Tippen lädt sie neu (z. B. nach einem abgebrochenen Laden), deine Drafts bleiben
  ziel.innerHTML = liste.length ? liste.map((x, i) => `<button type="button" class="quelle" data-mit="${i}">
      ${x.format === "commander" ? ICON.commander : ICON.vintage}<span><b>${esc(x.name)}</b><small>${x.format === "commander" ? "Commander" : "Vintage"} · ${x.karten} Karten${x.info ? " · " + esc(x.info) : ""}${geaendert(x.id) ? " · von dir geändert" : S.cubes.some(c => c.id === x.id) ? " · schon da, tippen lädt neu" : ""}</small></span></button>`).join("")
    : `<p class="klein-text">${navigator.onLine ? "Keine mitgelieferten Cubes." : "Offline – mitgelieferte Cubes gibt es im WLAN."}</p>`;
  ziel.querySelectorAll("[data-mit]").forEach(b => b.onclick = async () => {
    const x = liste[+b.dataset.mit];
    // Hast du den Cube per Wischen geändert, holt Neuladen das Original zurück – erst nach zweitem Tippen
    if (geaendert(x.id) && b.dataset.sicher !== "1") {
      b.dataset.sicher = "1"; b.querySelector("small").textContent = "Nochmal tippen: lädt das Original, deine Tausche gehen verloren";
      return;
    }
    blattZu();
    try { aufnehmen(await (await fetch("cubes/" + x.datei)).json()); }
    catch (e) { hinweis("Laden fehlgeschlagen: " + e.message, 5000); }
  });
};
$("#datei").onchange = async ev => {
  const f = ev.target.files[0]; ev.target.value = "";
  if (!f) return;
  blattZu();
  const text = await f.text();
  if (/\.json$/i.test(f.name)) {
    let p;
    try { p = JSON.parse(text); } catch (e) { return hinweis("Die Datei ist kein gültiges JSON.", 5000); }
    if (p.art === "cubegen-karten") return dbVomPc(p);
    if (p.art !== "cubegen-cube") return hinweis("Das ist keine Datei vom Generator.", 5000);
    return aufnehmen(p);
  }
  listeAufnehmen(f.name.replace(/\.(txt|csv)$/i, ""), text);
};
// Kartenliste: eine Karte pro Zeile („1 Name“ oder „Name“) oder eine CubeCobra-CSV
function namenAus(text) {
  const zeilen = text.replace(/\r/g, "").split("\n").map(z => z.trim()).filter(z => z && !z.startsWith("#") && !/^\/\//.test(z));
  if (zeilen.length && /^"?name"?,/i.test(zeilen[0])) {
    return zeilen.slice(1).map(z => { const m = z.match(/^"((?:[^"]|"")*)"|^([^,]*)/); return (m[1] ?? m[2] ?? "").replace(/""/g, '"'); }).filter(Boolean);
  }
  const out = [];
  for (const z of zeilen) {
    const m = z.match(/^(\d+)x?\s+(.+)$/i);
    const n = m ? Math.min(4, +m[1]) : 1, name = (m ? m[2] : z).replace(/\s+\([A-Z0-9]+\)\s*\d*\s*$/, "").trim();
    for (let i = 0; i < n; i++) out.push(name);
  }
  return out;
}
function listeAufnehmen(name, text) {
  const namen = namenAus(text);
  if (!namen.length) return hinweis("In der Datei steht keine Karte.", 4000);
  let fmt = namen.length >= 600 || /commander|edh/i.test(name) ? "commander" : "vintage";
  const box = blatt(`<h2>Kartenliste</h2><p class="klein-text">${namen.length} Karten. Die Kartendaten holt die App von Scryfall.</p>
    <div class="feld"><label for="l_name">Name</label><input id="l_name" value="${esc(name)}"></div>
    <div class="feld"><label>Format</label><div class="segmente" id="l_fmt"><button type="button" data-f="commander">Commander</button><button type="button" data-f="vintage">Vintage</button></div></div>
    <button type="button" class="gross" id="l_los">Laden</button>`);
  const fmtZeigen = () => box.querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.f === fmt)));
  fmtZeigen();
  box.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { fmt = b.dataset.f; fmtZeigen(); });
  box.querySelector("#l_los").onclick = () => {
    const n = box.querySelector("#l_name").value.trim() || name;
    blattZu();
    aufnehmen({art: "cubegen-cube", v: 1, id: n.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + fmt, name: n, format: fmt, namen,
      spieler: 8, runden: 3, groesse: fmt === "commander" ? 20 : 15, mono: true, themen: [], staemme: [], archetypen: {}, quelle: "Liste"});
  };
}

// Jeder Ladevorgang bekommt eine Nummer. Startet ein neuer, hört der alte still auf – so lässt sich ein
// abgebrochenes oder hängendes Laden jederzeit neu starten.
const LAUF = new Map();
function neuerLauf(id) { const n = (LAUF.get(id) || 0) + 1; LAUF.set(id, n); return () => LAUF.get(id) === n; }

// Neue Fassung mit anderen Bildern: die alten löschen, wenn kein anderer Cube sie braucht
async function alteBilderWeg(alt) {
  try {
    const bilder = c => [...(c.karten || []), ...(c.extra || [])].flatMap(k => [k.bild, k.bild_rueck]).filter(Boolean);
    const gebraucht = new Set(S.cubes.flatMap(bilder)), cache = await caches.open(BILDER);
    for (const u of new Set(bilder(alt))) if (!gebraucht.has(u)) await cache.delete(u);
  } catch (e) {}
}
// Gibt es vom Chaos Draft eine neuere Fassung als die auf dem iPhone? Dann einmal beim Öffnen anbieten.
async function chaosNeu() {
  const c = S.cubes.find(x => x.packs); if (!c || !navigator.onLine) return;
  try {
    const x = (await (await fetch("cubes/index.json", {cache: "no-cache"})).json()).find(e => e.id === c.id);
    if (!x || !x.zeit || x.zeit <= (c.zeit || 0) + 1 || S.ansicht !== "start" || S.laedt.has(c.id)) return;
    const box = blatt(`<h2>Chaos Draft ist neu</h2><p class="klein-text">${esc(x.neu || "Es gibt eine neue Fassung. Deine Drafts bleiben.")}</p><button type="button" class="gross" id="cn_los">Jetzt laden</button>`);
    box.querySelector("#cn_los").onclick = async () => { blattZu(); try { aufnehmen(await (await fetch("cubes/" + x.datei)).json()); } catch (e) { hinweis("Laden fehlgeschlagen: " + e.message, 5000); } };
  } catch (e) {}
}

async function aufnehmen(p) {
  const id = p.id || (p.name || "cube").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const aktiv = neuerLauf(id);
  const status = (text, wert = 0, gesamt = 1) => { if (!aktiv()) return; S.laedt.set(id, {art: "daten", text, wert, gesamt, zuletzt: Date.now()}); if (S.ansicht === "start") zeichneStart(); };
  status("Lade den Cube …", 0, 1);
  const platzhalter = {id, name: p.name, format: p.format, karten: p.karten || [], zeit_geladen: Date.now()};
  if (!S.cubes.some(c => c.id === id)) S.cubes.unshift(platzhalter);
  S.wahl = id;
  try {
    let karten = p.karten || [];
    if (p.namen && p.namen.length && S.db) {
      status("Suche die Karten …", 1, 2);
      await dbImMotor();
      const r = await rufe("aus_liste", {namen: p.namen, format: p.format});
      const bekannt = Object.fromEntries((p.karten || []).map(k => [k.name, k]));
      karten = r.karten.map(k => bekannt[k.name] ? {...bekannt[k.name], id: k.id} : k);
      if (r.unbekannt.length) hinweis(`${r.unbekannt.length} Karten nicht gefunden: ${r.unbekannt.slice(0, 4).join(", ")}${r.unbekannt.length > 4 ? " …" : ""}`, 6000);
    } else if (p.namen && p.namen.length) {
      status("Kartendaten von Scryfall …", 0, p.namen.length);
      karten = await ausScryfall(p, (w, g) => status("Kartendaten von Scryfall …", w, g));
    }
    if (!aktiv()) return;                 // inzwischen neu gestartet
    if (!karten.length) throw new Error("Der Cube enthält keine Karten.");
    const vorher = await hole("cubes", id).catch(() => null);
    const c = {id, name: p.name, format: p.format, karten, syn: p.syn || {}, themen: p.themen || [], staemme: p.staemme || [],
      archetypen: p.archetypen || {}, mono: p.mono !== false, spieler: p.spieler || 8, runden: p.runden || 3,
      groesse: p.groesse || (p.format === "commander" ? 20 : 15), packs: p.packs || null, extra: p.packs ? p.extra || [] : undefined, toepfe: p.packs ? p.toepfe || [] : undefined, auswahl: p.packs ? (vorher && vorher.auswahl) || {} : undefined, quelle: p.quelle || "", zeit: p.zeit || Date.now() / 1000,
      zeit_geladen: Date.now(), bilder: {da: 0, gesamt: 0}};
    await lege("cubes", c);
    if (!aktiv()) return;
    S.laedt.delete(id);
    await ladeAlles();
    zeichneStart();
    if (p.packs && vorher) alteBilderWeg(vorher);
    await bilderLaden(c);
  } catch (e) {
    if (!aktiv()) return;
    S.laedt.delete(id);
    await ladeAlles();
    zeichneStart();
    hinweis(`„${p.name}“: ${e.message}`, 6000);
  }
}

// Karten nur als Namen: Daten (Text, Bild, EDHREC-Rang) von Scryfall, die Werte rechnet draft.py
async function ausScryfall(p, fortschritt) {
  const bekannt = Object.fromEntries((p.karten || []).map(k => [k.name, k]));
  const eindeutig = [...new Set(p.namen.map(vorne))];
  const gefunden = new Map();
  for (let i = 0; i < eindeutig.length; i += 75) {
    const teil = eindeutig.slice(i, i + 75);
    const r = await fetch(SCRYFALL + "/cards/collection", {method: "POST", headers: {"Content-Type": "application/json", "Accept": "application/json"},
      body: JSON.stringify({identifiers: teil.map(name => ({name}))})});
    if (!r.ok) throw new Error(`Scryfall antwortet nicht (${r.status}). Bist du online?`);
    const j = await r.json();
    for (const c of j.data || []) { gefunden.set(norm(c.name), c); gefunden.set(norm(vorne(c.name)), c); }
    fortschritt(Math.min(eindeutig.length, i + 75), eindeutig.length);
    await pause(120);
  }
  const sf = [], fehlen = [];
  for (const n of p.namen) { const c = gefunden.get(norm(n)) || gefunden.get(norm(vorne(n))); c ? sf.push(c) : fehlen.push(n); }
  if (fehlen.length) hinweis(`${fehlen.length} Karten kennt Scryfall nicht: ${fehlen.slice(0, 4).join(", ")}${fehlen.length > 4 ? " …" : ""}`, 6000);
  return rufe("aus_scryfall", {karten: sf, format: p.format, bekannt});
}

// Bilder einmal laden (im WLAN), danach liegen sie im Speicher der App und gehen offline
// Ein Bild holen und speichern – mit Zeitlimit, damit ein hängender Download (iPhone im Hintergrund,
// Funkloch) nicht das ganze Laden blockiert
async function bildSpeichern(cache, u, mode, ms = 20000) {
  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), ms);
  try {
    const r = await fetch(u, {mode, signal: ab.signal});
    if (mode === "cors" && !r.ok) throw new Error(r.status);
    await cache.put(u, r);
  } finally { clearTimeout(uhr); }
}

// Startet immer neu: ein laufendes oder hängendes Laden für denselben Cube hört dann auf.
// Schon gespeicherte Bilder werden übersprungen, es geht also dort weiter, wo es aufgehört hat.
async function bilderLaden(c) {
  const aktiv = neuerLauf(c.id);
  const urls = [...new Set(c.karten.flatMap(k => [k.bild, k.bild_rueck]).filter(Boolean))];
  let cache;
  try { cache = await caches.open(BILDER); } catch (e) { S.laedt.delete(c.id); return hinweis("Bilder können hier nicht gespeichert werden.", 4000); }
  const fehlen = [];
  let da = 0;
  for (const u of urls) (await cache.match(u)) ? da++ : fehlen.push(u);
  if (!aktiv()) return;
  // Stand laufend sichern: wird die App zugemacht, weiß sie beim nächsten Öffnen, dass Bilder fehlen, und lädt weiter
  // Nur den Bilder-Stand schreiben, nicht den ganzen (vielleicht veralteten) Cube – sonst gingen Tausche verloren,
  // und ein gelöschter Cube käme nicht wieder
  const sichern = async () => {
    if (!aktiv()) return;
    c.bilder = {da, gesamt: urls.length};
    try { const akt = await hole("cubes", c.id); if (akt && aktiv()) { akt.bilder = c.bilder; await lege("cubes", akt); } } catch (e) {}
  };
  const melden = () => {
    if (!aktiv()) return;
    S.laedt.set(c.id, {art: "bilder", text: `Bilder ${da} von ${urls.length} …`, wert: da, gesamt: urls.length, zuletzt: Date.now()});
    if (S.ansicht === "start") zeichneStart();
  };
  await sichern();
  if (fehlen.length) {
    if (!navigator.onLine) { hinweis("Für die Bilder brauchst du Internet (am besten WLAN).", 4000); }
    else {
      melden();
      let fehler = 0, inFolge = 0, stopp = false;
      const weiter = () => aktiv() && !stopp;
      const hol = async u => {
        if (!weiter()) return;
        try { await bildSpeichern(cache, u, "cors"); inFolge = 0; }
        catch (e) {
          try {
            if (e.name === "AbortError") throw e;          // Zeitlimit: kein zweiter Versuch, das Netz hängt
            await bildSpeichern(cache, u, "no-cors"); inFolge = 0;
          } catch (e2) {
            fehler++; da--;
            if (++inFolge >= 12) stopp = true;               // Netz weg: aufhören statt ewig weiterzuversuchen
          }
        }
        da++;
        if (da % 8 === 0 || da === urls.length) melden();
        if (da % 40 === 0) sichern();
      };
      const cdn = fehlen.filter(u => !u.startsWith(SCRYFALL)), api = fehlen.filter(u => u.startsWith(SCRYFALL));
      let i = 0;
      await Promise.all(Array.from({length: 6}, async () => { while (weiter() && i < cdn.length) await hol(cdn[i++]); }));
      for (const u of api) { if (!weiter()) break; await hol(u); await pause(110); }       // Scryfall-API: höchstens 10 pro Sekunde
      if (!aktiv()) return;
      if (stopp) hinweis(`Die Bilder kommen gerade nicht an (${da} von ${urls.length} sind da). Sobald du wieder Netz hast, geht es von selbst weiter, oder tippe beim Cube auf „…“ → „Bilder laden“.`, 7000);
      else if (fehler) hinweis(`${fehler} Bilder kamen nicht an – später nochmal „Bilder laden“.`, 5000);
    }
  }
  if (!aktiv()) return;
  await sichern();
  S.laedt.delete(c.id);
  await ladeAlles();
  if (S.ansicht === "start") zeichneStart();
  if (fehlen.length && da >= urls.length) hinweis(`„${c.name}“ ist offline bereit.`);
}

// ================================================================ Alle Karten: von Scryfall oder vom PC
const DB_SUCHE = "game:paper -is:funny -t:basic -t:token";
let motorDb = null;                       // Promise: der Motor kennt alle Karten
function dbImMotor(neu) {
  if (neu) motorDb = null;
  if (!motorDb) motorDb = (async () => {
    const zeilen = await alle("karten");
    if (!zeilen.length) throw new Error("Erst alle Karten laden.");
    await rufe("db_setzen", {zeilen, listen: (S.db && S.db.listen) || {}});
    return zeilen.length;
  })().catch(e => { motorDb = null; throw e; });
  return motorDb;
}
async function dbSpeichern(zeilen, meta) {
  await speicher("karten", "readwrite", s => { s.clear(); for (const z of zeilen) s.put(z); });
  await lege("meta", {id: "karten", anzahl: zeilen.length, ...meta});
  S.db = await hole("meta", "karten");
  motorDb = rufe("db_setzen", {zeilen, listen: meta.listen || {}}).then(() => zeilen.length).catch(e => { motorDb = null; throw e; });
}
function dbStatus(text, wert = 0, gesamt = 0) {
  S.dbLaedt = text ? {text, wert, gesamt} : null;
  if (S.ansicht === "start") zeichneDbChip();
  const b = $("#db_balken");
  if (b) { b.hidden = !text; b.firstElementChild.style.width = `${gesamt ? Math.round(100 * wert / gesamt) : 8}%`; $("#db_text").textContent = text || ""; }
}
async function dbVonScryfall() {
  if (S.dbLaedt) return;
  if (!navigator.onLine) return hinweis("Dafür brauchst du Internet, am besten WLAN.", 4000);
  let url = SCRYFALL + "/cards/search?" + new URLSearchParams({q: DB_SUCHE, unique: "cards", order: "name"});
  const zeilen = [];
  let gesamt = 0, geladen = 0;
  try {
    dbStatus("Alle Karten von Scryfall …");
    while (url) {
      let r;
      for (let versuch = 0; versuch < 3; versuch++) {
        r = await fetch(url, {headers: {"Accept": "application/json"}}).catch(() => null);
        if (r && r.ok) break;
        await pause(1500 * (versuch + 1));
      }
      if (!r || !r.ok) throw new Error("Scryfall antwortet nicht – später nochmal versuchen.");
      const j = await r.json();
      gesamt = j.total_cards || gesamt;
      zeilen.push(...await rufe("db_scryfall", {karten: j.data || []}));
      geladen += (j.data || []).length;
      dbStatus(`Alle Karten: ${zahl(geladen)} von ${zahl(gesamt)} …`, geladen, gesamt);
      url = j.has_more ? j.next_page : null;
      await pause(110);                            // Scryfall: höchstens 10 Anfragen pro Sekunde
    }
    dbStatus("Game Changer …", 1, 1);
    const gc = await gameChanger();
    for (const z of zeilen) if (gc.has(z.name)) z.game_changer = 1;
    dbStatus("Speichere …", 1, 1);
    await dbSpeichern(zeilen, {quelle: "scryfall", stand: Date.now() / 1000, listen: {}, gc: Date.now()});
    dbStatus(null);
    zeichneStart();
    hinweis(`${zahl(zeilen.length)} Karten auf dem iPhone.`);
  } catch (e) { dbStatus(null); hinweis(e.message, 6000); }
}
// Die offizielle Game-Changer-Liste – die einzige Stärke-Grenze, die es ohne Daten vom PC gibt
async function gameChanger() {
  const namen = new Set();
  let url = SCRYFALL + "/cards/search?" + new URLSearchParams({q: "is:gamechanger", unique: "cards"});
  while (url) {
    const r = await fetch(url, {headers: {"Accept": "application/json"}});
    if (!r.ok) throw new Error("Game-Changer-Liste nicht erreichbar.");
    const j = await r.json();
    for (const c of j.data || []) namen.add(c.name);
    url = j.has_more ? j.next_page : null;
    await pause(110);
  }
  return namen;
}
// Ältere Scryfall-Datenbank auf dem iPhone: Game Changer einmal nachtragen, ohne alles neu zu laden
async function gcNachtragen() {
  if (!navigator.onLine || !S.db || S.db.quelle !== "scryfall" || S.db.gc) return;
  try {
    const gc = await gameChanger();
    const zeilen = await alle("karten");
    const neu = zeilen.filter(z => gc.has(z.name) && !z.game_changer);
    await speicher("karten", "readwrite", s => { for (const z of neu) { z.game_changer = 1; s.put(z); } });
    await lege("meta", {...S.db, gc: Date.now()});
    S.db = await hole("meta", "karten");
    motorDb = null;
  } catch (e) {}
}

async function dbVomPc(d) {
  if (!Array.isArray(d.zeilen) || !d.zeilen.length) return hinweis("Die Datei enthält keine Karten.", 4000);
  dbStatus("Übernehme die Karten vom PC …", 1, 2);
  try {
    await dbSpeichern(d.zeilen, {quelle: "pc", stand: d.stand || Date.now() / 1000, listen: d.listen || {}});
    dbStatus(null); zeichneStart();
    hinweis(`${zahl(d.zeilen.length)} Karten vom PC übernommen.`);
  } catch (e) { dbStatus(null); hinweis(e.message, 6000); }
}
function dbMenue() {
  const d = S.db;
  const box = blatt(`<h2>Alle Karten</h2>
    <p class="klein-text">${d ? `${zahl(d.anzahl)} Karten ${d.quelle === "pc" ? "vom PC – mit Elo, Vorbild-Cubes und deinen Picks" : "von Scryfall – Werte aus dem EDHREC-Rang"}, Stand ${new Date(d.stand * 1000).toLocaleDateString("de-DE")}.`
      : "Damit kannst du auf dem iPhone jeden Cube bauen und draften – auch ohne PC und ohne Netz."}</p>
    <div class="balken-gross" id="db_balken" ${S.dbLaedt ? "" : "hidden"}><i style="width:8%"></i></div><p class="klein-text" id="db_text">${esc((S.dbLaedt || {}).text || "")}</p>
    <div id="db_online"></div>
    <button type="button" class="quelle" id="db_pc">${ICON.datei}<span><b>Vom PC als Datei</b><small>Generator › Draften › „Alle Karten aufs iPhone“, dann hier die Datei aus OneDrive › Cube Gen › handy wählen.</small></span></button>
    <button type="button" class="quelle" id="db_sf" ${S.dbLaedt ? "disabled" : ""}>${ICON.laden}<span><b>Von Scryfall laden</b><small>ohne PC, im WLAN: etwa 150 MB, ein paar Minuten</small></span></button>`);
  box.querySelector("#db_pc").onclick = () => $("#datei").click();
  // Stand vom PC, den Claude mit der App veröffentlicht hat
  fetch("cubes/index.json", {cache: "no-cache"}).then(r => r.json()).then(liste => {
    const x = liste.find(e => e.art === "karten"), ziel = box.querySelector("#db_online");
    if (!x || !ziel) return;
    const aktuell = S.db && S.db.quelle === "pc" && S.db.stand >= x.stand;
    ziel.innerHTML = `<button type="button" class="quelle" id="db_web" ${aktuell || S.dbLaedt ? "disabled" : ""}>${ICON.laden}<span><b>Vom PC laden</b><small>${zahl(x.karten)} Karten mit Elo, Vorbild-Cubes und deiner Liste „Zu stark“, Stand ${new Date(x.stand * 1000).toLocaleDateString("de-DE")}${aktuell ? " – schon da" : ` · etwa ${x.mb} MB`}</small></span></button>`;
    ziel.querySelector("#db_web").onclick = async ev => {
      ev.currentTarget.disabled = true;
      dbStatus("Lade die Karten vom PC …", 0, 1);
      try { const d = await (await fetch("cubes/" + x.datei)).json(); await dbVomPc(d); }
      catch (e) { dbStatus(null); hinweis("Laden fehlgeschlagen: " + e.message, 5000); }
    };
  }).catch(() => {});
  box.querySelector("#db_sf").onclick = ev => { ev.currentTarget.disabled = true; dbVonScryfall(); };
  if (S.dbLaedt) dbStatus(S.dbLaedt.text, S.dbLaedt.wert, S.dbLaedt.gesamt);
}
$("#db_chip").onclick = dbMenue;

// ================================================================ Cube bauen – derselbe Generator wie am PC
const B = {name: "", format: "commander", stufe: "mittel", spieler: 8};
const STUFEN = [["gemuetlich", "Gemütlich", 1], ["mittel", "Mittel", 2], ["hoch", "Hoch", 3], ["vintage", "Vintage", 4]];
const FLAMME = `<svg viewBox="0 0 14 20" aria-hidden="true"><path d="M7 0c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z"/></svg>`;
$("#cube_bauen").onclick = () => {
  if (!S.db) return dbMenue();
  zeichneBauen();
};
function zeichneBauen() {
  const box = blatt(`<h2>Cube bauen</h2>
    <div class="feld"><label for="b_name">Name</label><input id="b_name" value="${esc(B.name)}" placeholder="Neuer Cube"></div>
    <div class="feld"><label>Format</label><div class="segmente">${[["commander", "Commander"], ["vintage", "Vintage"]].map(([v, t]) => `<button type="button" data-fmt="${v}" aria-pressed="${B.format === v}">${t}</button>`).join("")}</div></div>
    <div class="feld"><label>Stärke</label><div class="stufen">${STUFEN.map(([v, t, n]) => `<button type="button" data-stufe="${v}" aria-pressed="${B.stufe === v}"><span class="flammen">${[1, 2, 3, 4].map(i => FLAMME.replace("<svg", `<svg class="${i <= n ? "an" : ""}"`)).join("")}</span>${t}</button>`).join("")}</div></div>
    ${S.db && S.db.quelle !== "pc" && B.stufe !== "vintage" ? `<p class="klein-text">Ohne die Karten vom PC grenzt die Stärke nur Game Changer aus. Draft-Elo und deine Liste „Zu stark“ wirken erst mit „Alle Karten vom PC“.</p>` : ""}
    <div class="zeile"><span>Spieler</span><span class="stepper"><button type="button" data-sp="-1" aria-label="weniger">−</button><output>${B.spieler} · ${B.spieler * 3 * (B.format === "commander" ? 20 : 15)} Karten</output><button type="button" data-sp="1" aria-label="mehr">+</button></span></div>
    <button type="button" class="gross" id="b_los">Cube bauen</button>
    <p class="klein-text" id="b_info">Dauert auf dem iPhone bis zu einer Minute.</p>`);
  const name = () => { B.name = box.querySelector("#b_name").value.trim(); };
  box.querySelectorAll("[data-fmt]").forEach(b => b.onclick = () => { name(); B.format = b.dataset.fmt; if (B.format === "vintage") B.stufe = "vintage"; else if (B.stufe === "vintage") B.stufe = "mittel"; zeichneBauen(); });
  box.querySelectorAll("[data-stufe]").forEach(b => b.onclick = () => { name(); B.stufe = b.dataset.stufe; zeichneBauen(); });
  box.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => { name(); B.spieler = Math.max(2, Math.min(12, B.spieler + +b.dataset.sp)); zeichneBauen(); });
  box.querySelector("#b_los").onclick = async ev => {
    name();
    const knopf = ev.currentTarget; knopf.disabled = true;
    try {
      knopf.textContent = "Lade alle Karten …";
      await dbImMotor();
      knopf.textContent = "Generator rechnet …";
      const o = {name: B.name || "Neuer Cube", format: B.format, powerstufe: B.stufe, spieler: B.spieler, booster_pro_spieler: 3,
        booster_groesse: B.format === "commander" ? 20 : 15, seed: 1 + Math.floor(Math.random() * 99999)};
      const p = await rufe("cube_bauen", {optionen: o});
      blattZu();
      hinweis(`„${p.name}“ gebaut: ${p.karten.length} Karten${p.statistik && p.statistik.themen && p.statistik.themen.length ? ", Themen " + p.statistik.themen.join(", ") : ""}.`, 4000);
      B.name = "";
      aufnehmen(p);
    } catch (e) { knopf.disabled = false; knopf.textContent = "Cube bauen"; const i = $("#b_info"); if (i) { i.className = "fehler-text"; i.textContent = e.message; } }
  };
}

// ================================================================ Karten wischen: wie bei einer Dating-App
// Zwei Arten: Neue Sets (oder „Beste“) durchwischen – rechts = kommt in den Cube, links = nicht. Für jede neue Karte
// geht die schwächste Karte derselben Farbe raus (antippen wählt eine andere), Kartenzahl und Farben bleiben gleich.
// „Deine Neuen“ prüfen – die Karten im Cube, die nicht in deiner Kiste liegen, die schwächsten zuerst: rechts = bleibt,
// links = fliegt raus. Dafür kommt die stärkste Karte derselben Farbe aus deiner Kiste zurück, die musst du nicht drucken.
const W = {cube: null, karten: [], punkte: {}, rein: [], nein: new Set(), weg: [], bleibt: new Set(), zurueck: [], kiste: null,
  verlauf: [], modus: "", sets: [], setNamen: {}, farbe: "", rausWahl: 0, laedt: false, fehler: ""};
const SELTEN = {mythic: "Mythic", rare: "Rare", uncommon: "Uncommon", common: "Common", special: "Special", bonus: "Bonus"};
const pruefen = () => W.modus === "pruefen";
// Set-Namen von Scryfall, einmal pro Woche aufgefrischt (offline gilt der letzte Stand, sonst das Kürzel)
async function setNamen() {
  let m = await hole("meta", "sets").catch(() => null);
  if ((!m || Date.now() - m.zeit > 7 * 864e5) && navigator.onLine) {
    try {
      const j = await (await fetch(SCRYFALL + "/sets", {headers: {"Accept": "application/json"}})).json();
      m = {id: "sets", zeit: Date.now(), sets: Object.fromEntries((j.data || []).map(x => [x.code, {name: x.name, typ: x.set_type}]))};
      await lege("meta", m);
    } catch (e) {}
  }
  return (m && m.sets) || {};
}
// Name einer Erscheinung: das Hauptset, nicht die Commander-Decks vom selben Tag
function setName(s) {
  const info = s.codes.map(([code]) => ({code, ...(W.setNamen[code] || {})}));
  const haupt = info.find(x => x.typ === "expansion" || x.typ === "core") || info.find(x => x.name && !/commander/i.test(x.name)) || info[0];
  return haupt.name || haupt.code.toUpperCase();
}
const setMonat = d => new Date(d + "T12:00:00").toLocaleDateString("de-DE", {month: "short", year: "numeric"});
const W_FARBEN = [["W", "var(--W)"], ["U", "var(--U)"], ["B", "var(--B)"], ["R", "var(--R)"], ["G", "var(--G)"], ["Multi", "var(--M)"], ["Farblos", "var(--C)"], ["Land", "var(--L)"]];
const wEntwurfId = c => "wahl:" + c.id;
async function wSichern() {
  if (!W.cube) return;
  try {
    await lege("meta", {id: wEntwurfId(W.cube), rein: W.rein.map(p => ({k: p.k, raus: p.raus ? p.raus.id : null})), nein: [...W.nein],
      weg: W.weg.map(p => ({k: p.k, zurueck: p.zurueck})), bleibt: [...W.bleibt]});
  } catch (e) {}
}
async function oeffneWahl(c) {
  if (!S.db) { hinweis("Dafür braucht die App alle Karten auf dem iPhone.", 4000); return dbMenue(); }
  const alt = await hole("meta", wEntwurfId(c)).catch(() => null) || {};
  Object.assign(W, {cube: c, karten: [], punkte: {}, verlauf: [], farbe: "", rausWahl: 0, fehler: "", sets: [], zurueck: [], kiste: null,
    nein: new Set(alt.nein || []), bleibt: new Set(alt.bleibt || []),
    weg: (alt.weg || []).filter(p => c.karten.some(k => k.key === p.k.key)),
    rein: (alt.rein || []).map(p => ({k: p.k, raus: c.karten.find(x => x.id === p.raus) || null}))});
  W.laedt = true;
  zeige("wahl"); wZeichnen();
  try {
    await dbImMotor();
    const [sets, namen] = await Promise.all([rufe("neue_sets", {format: c.format}), setNamen()]);
    if (W.cube !== c) return;
    W.sets = sets; W.setNamen = namen;
    if (!["beste", "pruefen"].includes(W.modus) && !W.sets.some(s => s.datum === W.modus)) W.modus = W.sets.length ? W.sets[0].datum : "beste";   // Start: das neueste Set
  } catch (e) { W.fehler = e.message; W.laedt = false; return wZeichnen(); }
  await wLaden();
}
async function wLaden() {
  const c = W.cube;
  W.laedt = true; W.fehler = ""; wZeichnen();
  try {
    await dbImMotor();
    const basis = {namen: c.karten.map(k => k.name), format: c.format, ohne: [...W.nein].slice(-1500)};
    if (pruefen()) {
      const r = await rufe("pruefliste", {namen: basis.namen, format: c.format});
      if (W.cube !== c) return;
      W.karten = r.neue; W.zurueck = r.zurueck; W.kiste = r.kiste;
      const p = await rufe("vorschlaege", {...basis, anzahl: 1});         // Punkte der Cube-Karten (schon zwischengespeichert, geht schnell)
      W.punkte = p.cube;
    } else {
      const r = W.modus === "beste" ? await rufe("vorschlaege", {...basis, anzahl: 300})
        : await rufe("set_karten", {...basis, datum: W.modus});
      if (W.cube !== c) return;
      W.karten = r.karten; W.punkte = r.cube;
    }
  } catch (e) { W.fehler = e.message; }
  W.laedt = false; W.rausWahl = 0; wZeichnen();
}
// Karten im Stapel: noch nicht entschieden und passend zum Farbfilter
function wStapel() {
  const imCube = new Set(W.cube.karten.map(k => k.key)), farbe = k => !W.farbe || k.fach === W.farbe;
  if (pruefen()) {
    const raus = new Set(W.weg.map(p => p.k.key));
    return W.karten.filter(k => imCube.has(k.key) && !raus.has(k.key) && !W.bleibt.has(k.name) && farbe(k));
  }
  const drin = new Set([...W.rein.map(p => p.k.key), ...imCube]);
  return W.karten.filter(k => !W.nein.has(k.name) && !drin.has(k.key) && farbe(k));
}
// Wer für eine neue Karte rausgeht: die schwächsten Cube-Karten derselben Farbe, die noch nicht vergeben sind
function wRausListe(fach) {
  const vergeben = new Set([...W.rein.map(p => p.raus && p.raus.id), ...W.weg.map(p => p.k.key)]);
  return W.cube.karten.filter(k => k.fach === fach && !vergeben.has(k.id) && !vergeben.has(k.key))
    .sort((a, b) => (W.punkte[a.key] ?? 0) - (W.punkte[b.key] ?? 0)).slice(0, 6);
}
// Was für eine rausgeworfene Karte zurückkommt: die stärksten Karten derselben Farbe aus deiner Kiste
function wZurueckListe(fach) {
  const vergeben = new Set(W.weg.map(p => p.zurueck && p.zurueck.key)), imCube = new Set(W.cube.karten.map(k => k.key));
  return W.zurueck.filter(k => k.fach === fach && !vergeben.has(k.key) && !imCube.has(k.key)).slice(0, 6);
}
function wDaten(k) {
  const teile = [W.modus === "beste" || pruefen() ? k.jahr : SELTEN[k.seltenheit] || "", k.vorbild ? `in ${k.vorbild} % der ${W.cube.format === "commander" ? "Commander" : "Vintage"}-Cubes` : "",
    k.turnier ? `Turniere ${k.turnier} %` : "", k.elo ? `Elo ${k.elo}` : ""].filter(Boolean);
  return esc(teile.join(" · ")) + (k.gedruckt ? ` <em class="w-marke">${pruefen() ? "liegt in einer anderen Kiste" : "schon gedruckt"}</em>` : "");
}
function wKarte(k, klasse) {
  return `<div class="w-karte ${klasse}" data-key="${esc(k.key)}">
    <span class="ersatz"><b>${esc(vorne(k.name))}</b><small>${esc(k.mana || "")}</small><small>${esc(k.typ || "")}</small><small>${esc(k.text || "")}</small></span>
    ${k.bild ? `<img src="${esc(k.bild)}" alt="${esc(k.name)}" draggable="false" onerror="this.remove()">` : ""}
    <i class="w-stempel ja">${pruefen() ? "Bleibt" : "Rein"}</i><i class="w-stempel nein">${pruefen() ? "Raus" : "Nein"}</i></div>`;
}
const wAnzahl = () => W.rein.length + W.weg.length;
function wZeichnen() {
  if (S.ansicht !== "wahl") return;
  const c = W.cube, stapel = wStapel();
  $("#w_rein").textContent = wAnzahl();
  $("#w_ziel").textContent = `für ${c.name}`;
  $("#w_zahl").textContent = W.laedt || W.fehler || !stapel.length ? "" : pruefen() ? `${stapel.length} neue Karten zu prüfen – die schwächsten zuerst` : `${stapel.length} Karten übrig`;
  const leiste = $("#w_filter .w-sets"), links = leiste ? leiste.scrollLeft : null;
  $("#w_filter").innerHTML = `<div class="w-sets">
      <button type="button" class="w-pruefen" data-modus="pruefen" aria-pressed="${pruefen()}"><b>Deine Neuen</b><small>prüfen</small></button>
      ${W.sets.map(s => `<button type="button" data-modus="${esc(s.datum)}" aria-pressed="${W.modus === s.datum}"><b>${esc(setName(s))}</b><small>${esc(setMonat(s.datum))}</small></button>`).join("")}
      <button type="button" data-modus="beste" aria-pressed="${W.modus === "beste"}"><b>Beste</b><small>aus allen Sets</small></button></div>
    <div class="w-farben">${W_FARBEN.map(([f, farbe]) => `<button type="button" data-farbe="${f}" aria-pressed="${W.farbe === f}" aria-label="${f}" style="--f:${farbe}"><i></i></button>`).join("")}</div>`;
  const buehne = $("#w_buehne"), info = $("#w_info");
  $("#w_ja").disabled = $("#w_nein").disabled = W.laedt || !stapel.length;
  $("#w_ja").setAttribute("aria-label", pruefen() ? "Bleibt im Cube" : "In den Cube");
  $("#w_nein").setAttribute("aria-label", pruefen() ? "Fliegt raus" : "Nicht nehmen");
  $("#w_undo").disabled = !W.verlauf.length;
  const neu = $("#w_filter .w-sets");
  if (links !== null) neu.scrollLeft = links;
  else { const an = neu.querySelector('[aria-pressed="true"]'); if (an) neu.scrollLeft = Math.max(0, an.offsetLeft - 16); }
  if (W.laedt) { buehne.innerHTML = `<div class="lade"><i></i><span>${pruefen() ? "Vergleiche mit deiner Kiste …" : W.sets.length ? "Hole die Karten …" : "Suche die neuesten Sets …"}</span></div>`; info.innerHTML = ""; return; }
  if (W.fehler) { buehne.innerHTML = `<p class="fehler-text">${esc(W.fehler)}</p>`; info.innerHTML = ""; return; }
  if (pruefen() && !W.kiste) {
    buehne.innerHTML = `<div class="w-leer"><b>Keine Kiste gefunden</b><span>Dieser Cube stammt nicht aus einer deiner gedruckten Kisten. Prüfen geht nur bei Cubes wie dem Vintage Chaos Clash.</span></div>`;
    info.innerHTML = ""; return;
  }
  if (!stapel.length) {
    buehne.innerHTML = pruefen()
      ? `<div class="w-leer"><b>Alles geprüft</b><span>Oben rechts siehst du, was rausfliegt. Danach kannst du in den Sets neue Karten für die freien Plätze wischen.</span></div>`
      : `<div class="w-leer"><b>${W.modus === "beste" ? "Keine Karten mehr" : "Set durchgewischt"}</b><span>${W.farbe ? "Nimm den Farbfilter raus, such dir oben ein anderes Set aus oder schau dir deine Auswahl an." : "Such dir oben ein anderes Set aus oder schau dir deine Auswahl an."}</span></div>`;
    info.innerHTML = ""; return;
  }
  const k = stapel[0], weiter = stapel[1];
  buehne.innerHTML = `<div class="w-stapel">${weiter ? wKarte(weiter, "hinten") : ""}${wKarte(k, "oben")}</div>`;
  for (const n of stapel.slice(1, 4)) if (n.bild) { const i = new Image(); i.src = n.bild; }      // die nächsten Bilder vorladen
  const liste = pruefen() ? wZurueckListe(k.fach) : wRausListe(k.fach), r = liste[W.rausWahl % Math.max(1, liste.length)];
  info.innerHTML = `<p class="w-daten">${wDaten(k)}</p>
    ${r ? `<button type="button" class="w-raus ${pruefen() ? "zurueck" : ""}" id="w_raus"><span>${pruefen() ? "Wenn raus, kommt zurück" : "Dafür raus"}</span><b>${esc(vorne(r.name))}</b>${liste.length > 1 ? `<small>ändern</small>` : ""}</button>`
      : `<p class="klein-text">${pruefen() ? "Fliegt sie raus, wird der Cube eine Karte kleiner." : "Kommt zusätzlich in den Cube."}</p>`}`;
  const rb = $("#w_raus");
  if (rb) rb.onclick = () => { W.rausWahl = (W.rausWahl + 1) % liste.length; wZeichnen(); };
  wischbar(buehne.querySelector(".w-karte.oben"), k);
}
function wischbar(el, k) {
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, dy = 0, aktiv = false;
  const setze = () => {
    el.style.transform = `translate(${dx}px, ${dy * 0.35}px) rotate(${dx / 18}deg)`;
    el.style.setProperty("--ja", Math.max(0, Math.min(1, dx / 90)));
    el.style.setProperty("--nein", Math.max(0, Math.min(1, -dx / 90)));
  };
  el.addEventListener("pointerdown", ev => {
    aktiv = true; x0 = ev.clientX; y0 = ev.clientY; t0 = performance.now(); dx = dy = 0;
    el.setPointerCapture(ev.pointerId); el.classList.add("zieht");
  });
  el.addEventListener("pointermove", ev => { if (!aktiv) return; dx = ev.clientX - x0; dy = ev.clientY - y0; setze(); });
  const ende = ev => {
    if (!aktiv) return;
    aktiv = false; el.classList.remove("zieht");
    const dt = performance.now() - t0, v = dx / Math.max(1, dt);
    if (ev.type === "pointerup" && Math.abs(dx) < 8 && Math.abs(dy) < 8 && dt < 400) { el.style.transform = ""; return zoom(k); }
    if (dx > 100 || (v > 0.55 && dx > 30)) return wEntscheide(true, el, dy);
    if (dx < -100 || (v < -0.55 && dx < -30)) return wEntscheide(false, el, dy);
    dx = dy = 0; setze();
  };
  el.addEventListener("pointerup", ende);
  el.addEventListener("pointercancel", ende);
}
let wBusy = false;
async function wEntscheide(ja, el, dy = 0) {
  if (wBusy) return;
  const stapel = wStapel(), k = stapel[0];
  if (!k) return;
  wBusy = true;
  el = el || $("#w_buehne .w-karte.oben");
  if (el) {
    el.classList.add("fliegt");
    el.style.setProperty(ja ? "--ja" : "--nein", 1);
    el.style.transform = `translate(${ja ? 130 : -130}vw, ${dy * 0.35}px) rotate(${ja ? 28 : -28}deg)`;
    await pause(260);
  }
  const vorher = wAnzahl();
  if (pruefen()) {
    if (ja) { W.bleibt.add(k.name); W.verlauf.push({art: "bleibt", name: k.name}); }
    else {
      const z = wZurueckListe(k.fach);
      W.weg.push({k, zurueck: z.length ? z[W.rausWahl % z.length] : null});
      W.verlauf.push({art: "weg"});
    }
  } else if (ja) {
    const raus = wRausListe(k.fach);
    W.rein.push({k, raus: raus.length ? raus[W.rausWahl % raus.length] : null});
    W.verlauf.push({art: "rein"});
  } else {
    W.nein.add(k.name);
    W.verlauf.push({art: "nein", name: k.name});
  }
  W.rausWahl = 0; wBusy = false;
  wZeichnen(); wSichern();
  if (!vorher && wAnzahl() === 1) hinweis(pruefen() ? "Raus! Oben rechts siehst du deine Änderungen." : "Rein! Oben rechts siehst du deine Auswahl.");
}
function wRueckgaengig() {
  const v = W.verlauf.pop(); if (!v) return;
  if (v.art === "rein") W.rein.pop();
  else if (v.art === "nein") W.nein.delete(v.name);
  else if (v.art === "weg") W.weg.pop();
  else if (v.art === "bleibt") W.bleibt.delete(v.name);
  W.rausWahl = 0; wZeichnen(); wSichern();
}
$("#w_ja").onclick = () => wEntscheide(true);
$("#w_nein").onclick = () => wEntscheide(false);
$("#w_undo").onclick = wRueckgaengig;
$("#w_zurueck").onclick = async () => { await wSichern(); W.cube = null; await ladeAlles(); zeichneStart(); };
$("#w_filter").addEventListener("click", ev => {
  const m = ev.target.closest("[data-modus]");
  if (m) { if (m.dataset.modus !== W.modus && !W.laedt) { W.modus = m.dataset.modus; W.farbe = ""; wLaden(); } return; }
  const f = ev.target.closest("[data-farbe]");
  if (f) { W.farbe = W.farbe === f.dataset.farbe ? "" : f.dataset.farbe; W.rausWahl = 0; wZeichnen(); }
});
addEventListener("keydown", ev => {
  if (S.ansicht !== "wahl" || !$("#blatt").hidden || !$("#zoom").hidden) return;
  if (ev.key === "ArrowRight") wEntscheide(true);
  else if (ev.key === "ArrowLeft") wEntscheide(false);
  else if (ev.key === "Backspace") wRueckgaengig();
});
$("#w_fertig").onclick = wAuswahl;
function wAuswahl() {
  const c = W.cube; if (!c) return;
  const paar = (plus, minus, i, art, klein = "") => `<div class="w-paar"><span><b class="plus">+ ${esc(vorne(plus))}</b><small class="minus">− ${esc(vorne(minus))}${klein}</small></span>
    <button type="button" class="weg" data-${art}="${i}" aria-label="Rückgängig">${ICON.weg}</button></div>`;
  const box = blatt(`<h2>Deine Änderungen</h2>
    ${wAnzahl() ? `<p class="klein-text">Für „${esc(c.name)}“. Die Kartenzahl bleibt gleich.</p>` : `<p class="klein-text">Noch nichts geändert. Wisch in einem Set eine Karte nach rechts, oder prüf unter „Deine Neuen“, was rausfliegen soll.</p>`}
    ${W.weg.length ? `<p class="abschnitt">Fliegen raus · ${W.weg.length}</p><div class="w-liste">${W.weg.map((p, i) => `<div class="w-paar">
        <span><b class="minus-gross">− ${esc(vorne(p.k.name))}</b><small class="zurueck-text">${p.zurueck ? `↩ ${esc(vorne(p.zurueck.name))} kommt aus deiner Kiste zurück` : "ohne Ersatz"}</small></span>
        <button type="button" class="weg" data-wegw="${i}" aria-label="Rückgängig">${ICON.weg}</button></div>`).join("")}</div>` : ""}
    ${W.rein.length ? `<p class="abschnitt">Kommen rein · ${W.rein.length}</p><div class="w-liste">${W.rein.map((p, i) => p.raus ? paar(p.k.name, p.raus.name, i, "reinw")
        : `<div class="w-paar"><span><b class="plus">+ ${esc(vorne(p.k.name))}</b><small>zusätzlich</small></span><button type="button" class="weg" data-reinw="${i}" aria-label="Rückgängig">${ICON.weg}</button></div>`).join("")}</div>` : ""}
    ${wAnzahl() ? `<button type="button" class="gross" id="w_ueber">In den Cube übernehmen</button>` : ""}
    ${W.nein.size ? `<button type="button" class="quelle" id="w_nein_zurueck">${ICON.weg}<span><b>${W.nein.size} abgelehnte wieder zeigen</b><small>sie kommen zurück in die Sets</small></span></button>` : ""}
    ${W.bleibt.size ? `<button type="button" class="quelle" id="w_bleibt_zurueck">${ICON.ok}<span><b>${W.bleibt.size} geprüfte nochmal prüfen</b><small>sie kommen zurück unter „Deine Neuen“</small></span></button>` : ""}`);
  box.querySelectorAll("[data-reinw]").forEach(b => b.onclick = () => {
    W.rein.splice(+b.dataset.reinw, 1); W.verlauf = W.verlauf.filter(v => v.art !== "rein"); wSichern(); wZeichnen(); wAuswahl();
  });
  box.querySelectorAll("[data-wegw]").forEach(b => b.onclick = () => {
    W.weg.splice(+b.dataset.wegw, 1); W.verlauf = W.verlauf.filter(v => v.art !== "weg"); wSichern(); wZeichnen(); wAuswahl();
  });
  const u = box.querySelector("#w_ueber"); if (u) u.onclick = wUebernehmen;
  const nz = box.querySelector("#w_nein_zurueck");
  if (nz) nz.onclick = () => { W.nein.clear(); W.verlauf = W.verlauf.filter(v => v.art !== "nein"); blattZu(); wSichern(); if (!pruefen()) wLaden(); };
  const bz = box.querySelector("#w_bleibt_zurueck");
  if (bz) bz.onclick = () => { W.bleibt.clear(); W.verlauf = W.verlauf.filter(v => v.art !== "bleibt"); blattZu(); wSichern(); wZeichnen(); };
}
async function wUebernehmen() {
  const c = W.cube; if (!c || !wAnzahl()) return;
  neuerLauf(c.id); S.laedt.delete(c.id);                  // laufendes Bilder-Laden stoppen, sonst schreibt es den alten Cube zurück
  const felder = ["punkte", "jahr", "elo", "turnier", "gedruckt"];
  const sauber = k => { const x = {...k}; for (const f of felder) delete x[f]; return x; };
  const werte = Object.values(W.punkte).filter(v => v > -50).sort((a, b) => a - b), mitte = werte.length ? werte[werte.length >> 1] : 0;
  for (const p of W.rein) W.punkte[p.k.key] = p.k.punkte ?? mitte;   // neue Karten gelten nicht als schwach, wenn du weiter wischst
  for (const p of W.weg) if (p.zurueck) W.punkte[p.zurueck.key] = p.zurueck.punkte ?? mitte;
  const rausIds = new Set(W.rein.map(p => p.raus && p.raus.id).filter(Boolean));
  const wegKeys = new Set(W.weg.map(p => p.k.key));
  c.karten = c.karten.filter(k => !rausIds.has(k.id) && !wegKeys.has(k.key))
    .concat(W.weg.filter(p => p.zurueck).map(p => sauber(p.zurueck)), W.rein.map(p => sauber(p.k)));
  c.karten.forEach((k, i) => { k.id = "k" + i; });
  const jetzt = Date.now();
  c.getauscht = [...(c.getauscht || []),
    ...W.weg.map(p => ({rein: p.zurueck ? p.zurueck.name : null, raus: p.k.name, zeit: jetzt, geprueft: true})),
    ...W.rein.map(p => ({rein: p.k.name, raus: p.raus ? p.raus.name : null, zeit: jetzt}))];
  c.bilder = {da: 0, gesamt: 0};
  const n = wAnzahl();
  await lege("cubes", c);
  W.rein = []; W.weg = []; W.verlauf = []; await wSichern();
  blattZu();
  await ladeAlles();
  const frisch = S.cubes.find(x => x.id === c.id);
  W.cube = frisch || c;
  if (pruefen()) await wLaden(); else wZeichnen();
  druckBlatt(W.cube, `${n} ${n === 1 ? "Änderung ist" : "Änderungen sind"} jetzt im Cube.`);
  if (frisch) bilderLaden(frisch);
}
// Druck- und Sortierliste: verglichen mit deinen gedruckten Kisten (Vorrat vom PC) – was neu gedruckt werden muss,
// was in einer anderen Kiste liegt und was aus der Kiste raus kann. Ganz gleich, ob die Karten per Wischen oder von Claude kamen.
async function druckBlatt(c, oben = "") {
  if (!S.db) { hinweis("Dafür braucht die App alle Karten vom PC.", 4000); return dbMenue(); }
  let box = blatt(`<h2>Druck- und Sortierliste</h2><div class="lade"><i></i><span>Vergleiche mit deinen Kisten …</span></div>`);
  const erl = c.erledigt || {gedruckt: [], raus: []};
  let r;
  try {
    await dbImMotor();
    r = await rufe("druckliste", {namen: c.karten.map(k => k.name), schon: erl.gedruckt || [], weg: erl.raus || []});
  } catch (e) { box.innerHTML = `<h2>Druck- und Sortierliste</h2><p class="fehler-text">${esc(e.message)}</p>`; return; }
  let mit = false;                                       // Karten aus anderen Kisten mitdrucken?
  const liste = () => [...r.drucken, ...(mit ? r.andere.map(a => a.name) : [])];
  const text = () => liste().map(n => "1 " + n).join("\n");
  const zeilen = l => `<ul class="d-liste">${l.join("")}</ul>`;
  const kiste = r.kiste ? `„${esc(r.kiste)}“` : "deinen Kisten";
  box = blatt(`<h2>Druck- und Sortierliste</h2>
    ${oben ? `<p class="klein-text">${esc(oben)}</p>` : ""}
    <p class="klein-text">Verglichen mit ${kiste}, so wie ${r.kiste ? "sie" : "sie"} am PC eingetragen ${r.kiste ? "ist" : "sind"}.</p>
    <p class="abschnitt">Neu drucken · <span id="d_zahl">${liste().length}</span></p>
    ${r.drucken.length || r.andere.length ? `<textarea class="w-druck" id="d_text" readonly rows="${Math.min(9, liste().length + 1)}">${esc(text())}</textarea>
      ${r.andere.length ? `<label class="d-schalter"><input type="checkbox" id="d_mit"><span>Auch die ${r.andere.length} aus anderen Kisten mitdrucken</span></label>` : ""}
      <button type="button" class="gross" id="d_kopieren">Kopieren</button>`
      : `<p class="klein-text">Nichts zu drucken – alle Karten liegen schon in ${kiste}.</p>`}
    ${r.andere.length ? `<p class="abschnitt">Liegen in einer anderen Kiste · ${r.andere.length}</p>
      ${zeilen(r.andere.map(a => `<li>${esc(vorne(a.name))}<small>${esc(a.kisten.join(", "))}</small></li>`))}` : ""}
    ${r.raus.length ? `<p class="abschnitt">Aus ${kiste} rausnehmen · ${r.raus.length}</p>
      ${zeilen(r.raus.map(n => `<li>${esc(vorne(n))}</li>`))}` : ""}
    ${liste().length || r.raus.length ? `<button type="button" class="quelle" id="d_erledigt">${ICON.ok}<span><b>Alles erledigt</b><small>gedruckt und umsortiert – die Listen werden leer</small></span></button>` : ""}`);
  const t = box.querySelector("#d_text");
  const mitBox = box.querySelector("#d_mit");
  if (mitBox) mitBox.onchange = () => { mit = mitBox.checked; t.value = text(); t.rows = Math.min(9, liste().length + 1); box.querySelector("#d_zahl").textContent = liste().length; };
  const kop = box.querySelector("#d_kopieren");
  if (kop) kop.onclick = async () => {
    try { await navigator.clipboard.writeText(text()); hinweis("Kopiert – jetzt in proxxied einfügen."); }
    catch (e) { t.focus(); t.select(); hinweis("Markiert – jetzt kopieren."); }
  };
  const fertig = box.querySelector("#d_erledigt");
  if (fertig) fertig.onclick = async () => {
    if (!fertig.dataset.sicher) { fertig.dataset.sicher = "1"; fertig.querySelector("b").textContent = "Wirklich? Nochmal tippen"; return; }
    c.erledigt = {gedruckt: [...new Set([...(erl.gedruckt || []), ...liste()])], raus: [...new Set([...(erl.raus || []), ...r.raus])]};
    c.druck = [];
    await lege("cubes", c); blattZu(); await ladeAlles(); if (S.ansicht === "start") zeichneStart();
    hinweis("Abgehakt.");
  };
}

// ================================================================ Liste und Booster
// Alle Karten nach Farben, so wie sie in der Kiste liegen, und wie viele Karten jeder Farbe in die Booster kommen.
const FACH_NAME = [["W", "Weiß"], ["U", "Blau"], ["B", "Schwarz"], ["R", "Rot"], ["G", "Grün"], ["Multi", "Mehrfarbig"], ["Farblos", "Farblos"], ["Land", "Land"]];
// Commander sortiert nach Farbidentität (so zählt sie dort), Vintage nach der echten Kartenfarbe: Moxe, Talismane und
// andere farblose Artefakte sind farblos, auch wenn sie farbiges Mana machen. Entscheidend sind die Farben in den Kosten
// (Devoid-Karten wie Sowing Mycospawn bleiben so in ihrer Farbe).
function fachVon(k, format) {
  if (format === "commander" && k.fach) return k.fach;
  if (k.land) return "Land";
  const kosten = String(k.mana || "").split(" // ")[0];
  let f = "WUBRG".split("").filter(x => new RegExp(`\\{[^}]*${x}[^}]*\\}`).test(kosten)).join("");
  if (!f && !kosten) f = k.farben || "";               // ohne Kosten (z. B. Suspend): Farbe der Karte
  return !f ? "Farblos" : f.length > 1 ? "Multi" : f;
}

// Feste Zahl je Farbe pro Booster. Vintage mit 15er-Boostern: 2 je Farbe, 1 mehrfarbig, 2 farblos, 2 Länder (reicht es nicht, anteilig). Sonst anteilig zur Kiste, auf ganze Karten gerundet.
function standardProBooster(hat, booster, groesse, format) {
  if (format !== "commander" && groesse === 15) {
    const p = {W: 2, U: 2, B: 2, R: 2, G: 2, Multi: 1, Farblos: 2, Land: 2};
    if (FACH_NAME.every(([f]) => p[f] * booster <= (hat[f] || 0))) return p;
  }
  const summe = FACH_NAME.reduce((a, [f]) => a + (hat[f] || 0), 0);
  const roh = FACH_NAME.map(([f]) => (summe ? groesse * (hat[f] || 0) / summe : 0));
  const n = roh.map(Math.floor);
  let rest = groesse - n.reduce((a, b) => a + b, 0);
  for (const [, i] of roh.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0])) { if (rest <= 0) break; n[i]++; rest--; }
  return Object.fromEntries(FACH_NAME.map(([f], i) => [f, n[i]]));
}

// Chaos Draft: je Sorte vier Vorschläge, zwei davon kommen in den Draft (die Rotation steht oben in CHAOS_ROTATION). Ohne eigene Auswahl gelten die voreingestellten (std in der Cube-Datei).
const chaosStandard = (c, t) => { const l = c.packs.filter(p => p.t === t && p.std).map(p => p.n); return l.length ? l : [1, 2]; };
const chaosWahl = (c, t) => (c.auswahl || {})[t] || chaosStandard(c, t);
// Beim Block steht dabei, welche Blöcke vorkommen können: deine gewählten Packs oder beim Üben alle
const sorteText = (p, packs) => {
  const l = p.t === "Block" ? [...new Set((packs || []).filter(x => x.t === "Block" && x.u).map(x => x.u === "Khans" ? "Khans of Tarkir" : x.u))] : [];
  return l.length ? `${p.i.replace(/\.$/, "")}: ${l.length > 1 ? l.slice(0, -1).join(", ") + " oder " + l.at(-1) : l[0]}.` : p.i;
};
const chaosPacks = c => c.packs.filter(p => chaosWahl(c, p.t).includes(p.n));
const packName = p => `Pack ${p.n}${p.u ? " · " + p.u : ""}`;
function chaosBlatt(c) {
  const byId = Object.fromEntries(c.karten.map(k => [k.id, k])), sorten = [...new Set(c.packs.map(p => p.t))];
  const reihe = Object.keys(Object.fromEntries(W_FARBEN)), fach = k => fachVon(k, c.format);
  let akt = 0, nr = chaosWahl(c, sorten[0])[0] || 1;
  const box = blatt(`<h2>Packs aussuchen</h2><p class="klein-text">Jede Sorte hat vier Vorschläge. Zwei davon kommen in den Draft.</p>
    <div class="ch-sorten">${sorten.map((t, i) => { const p = c.packs.find(x => x.t === t); return `<button type="button" data-s="${i}" aria-label="${esc(t)}"><img src="chaos/${esc(p.b)}.jpg" alt="" loading="lazy"><i></i></button>`; }).join("")}</div>
    <div id="ch_inhalt"></div><button type="button" class="quelle" id="ch_wahl_kopie">${ICON.liste}<span><b>Meine Auswahl kopieren</b><small>nur die Pack-Nummern, zum Einfügen im Chat mit Claude</small></span></button>
    <button type="button" class="quelle" id="ch_druck">${ICON.datei}<span><b>Druckliste</b><small>alle Karten deiner gewählten Packs, mit passender Ausgabe</small></span></button>
    <button type="button" class="quelle" id="ch_kopie">${ICON.liste}<span><b>Packliste kopieren</b><small>welche Karten in welches Pack kommen</small></span></button>`);
  const zeichne = () => {
    box.querySelectorAll("[data-s]").forEach((b, i) => {
      const n = chaosWahl(c, sorten[i]).length;
      b.setAttribute("aria-pressed", i === akt); b.querySelector("i").textContent = n === 2 ? "" : `${n}/2`;
    });
    const t = sorten[akt], alle4 = c.packs.filter(x => x.t === t), w = chaosWahl(c, t), p = alle4.find(x => x.n === nr) || alle4[0], drin = w.includes(p.n);
    box.querySelector("#ch_inhalt").innerHTML = `<h3 style="color:${esc(p.c)}">${esc(t)}</h3><p class="klein-text">${esc(sorteText(p, alle4))}</p>
      <div class="segmente ch-wahl">${alle4.map(x => `<button type="button" data-p="${x.n}" aria-pressed="${x === p}">Pack ${x.n}${w.includes(x.n) ? `<b aria-label="gewählt">✓</b>` : ""}</button>`).join("")}</div>
      ${p.u ? `<p class="abschnitt">${esc(p.u)}</p>` : ""}
      <button type="button" class="gross${drin ? " ch-drin" : ""}" id="ch_nimm">${drin ? "✓ Ist dabei – rausnehmen" : "Dieses Pack nehmen"}</button>
      <div class="raster">${p.k.map(i => byId[i]).filter(Boolean).sort((a, b) => reihe.indexOf(fach(a)) - reihe.indexOf(fach(b))).map(k => karteHtml(k)).join("")}</div>`;
  };
  box.querySelector(".ch-sorten").onclick = ev => { const b = ev.target.closest("[data-s]"); if (b) { akt = +b.dataset.s; nr = chaosWahl(c, sorten[akt])[0] || 1; zeichne(); } };
  box.querySelector("#ch_inhalt").onclick = async ev => {
    const e = ev.target.closest(".karte"); if (e) return zoom(byId[e.dataset.id]);
    const p = ev.target.closest("[data-p]"); if (p) { nr = +p.dataset.p; return zeichne(); }
    if (!ev.target.closest("#ch_nimm")) return;
    const t = sorten[akt], w = chaosWahl(c, t);
    if (!w.includes(nr) && w.length >= 2) return hinweis(`Bei ${t} sind schon Pack ${w.join(" und ")} gewählt. Nimm erst eins davon raus.`, 4500);
    c.auswahl = {...(c.auswahl || {}), [t]: w.includes(nr) ? w.filter(n => n !== nr) : [...w, nr].sort()};
    zeichne();
    try { const da = await hole("cubes", c.id); if (da) { da.auswahl = c.auswahl; await lege("cubes", da); } }
    catch (e) { hinweis("Die Auswahl konnte nicht gespeichert werden.", 4000); }
    const live = S.cubes.find(x => x.id === c.id); if (live) live.auswahl = c.auswahl;
    if (S.ansicht === "start") zeichneStart();
  };
  box.querySelector("#ch_druck").onclick = () => chaosDruck(c);
  box.querySelector("#ch_wahl_kopie").onclick = async () => {
    const text = "Meine Packs für den Chaos Draft:\n" + sorten.map(t => `${t}: ${chaosWahl(c, t).join(" + ") || "keins"}${(c.auswahl || {})[t] ? "" : " (nicht geändert)"}`).join("\n");
    try { await navigator.clipboard.writeText(text); hinweis("Kopiert – jetzt im Chat einfügen."); } catch (e) { hinweis("Kopieren geht hier nicht.", 4000); }
  };
  box.querySelector("#ch_kopie").onclick = async () => {
    const text = chaosPacks(c).map(p => `${p.t} · ${packName(p)}\n` + p.k.map(i => "1 " + vorne((byId[i] || {}).name || "?")).join("\n")).join("\n\n");
    try { await navigator.clipboard.writeText(text); hinweis("Packliste kopiert."); } catch (e) { hinweis("Kopieren geht hier nicht.", 4000); }
  };
  zeichne();
}
// Druckliste mit Set und Nummer, damit genau die passende Ausgabe gedruckt wird
function chaosDruck(c) {
  const byId = Object.fromEntries(c.karten.map(k => [k.id, k])), packs = chaosPacks(c);
  const text = packs.flatMap(p => p.k.map(i => byId[i])).filter(Boolean).map(k => `1 ${vorne(k.name)}${k.nr ? ` (${k.set}) ${k.nr}` : ""}`).join("\n");
  const box = blatt(`<h2>Druckliste</h2><p class="klein-text">${packs.length} Packs, ${text ? text.split("\n").length : 0} Karten. Hinter jeder Karte stehen Set und Nummer der passenden Ausgabe.</p>
    <textarea class="w-druck" id="cd_text" readonly rows="9">${esc(text)}</textarea><button type="button" class="gross" id="cd_kopieren">Kopieren</button>`);
  box.querySelector("#cd_kopieren").onclick = async () => {
    const t = box.querySelector("#cd_text");
    try { await navigator.clipboard.writeText(text); hinweis("Kopiert – jetzt in proxxied einfügen."); } catch (e) { t.focus(); t.select(); hinweis("Markiert – jetzt kopieren."); }
  };
}
function listeBlatt(c) {
  const gruppen = {};
  for (const k of c.karten) { const f = fachVon(k, c.format); (gruppen[f] = gruppen[f] || []).push(k); }
  for (const l of Object.values(gruppen)) l.sort((a, b) => vorne(a.name).localeCompare(vorne(b.name), "de"));
  const farbe = Object.fromEntries(W_FARBEN);
  const runden = c.runden || 3, groesse = c.groesse || 15;
  let spieler = Math.min(12, Math.max(2, c.spieler || 8));
  let neu = new Set();                                   // Karten, die nicht aus der Kiste stammen (neu gedruckt)
  const istNeu = k => neu.has(norm(vorne(k.name)));
  const box = blatt(`<h2>Liste und Booster</h2>
    <p class="klein-text">${esc(c.name)} · ${c.karten.length} Karten, nach Farben sortiert wie in deiner Kiste. Tipp auf eine Farbe in der Tabelle, dann springst du zu ihren Karten. Tipp auf eine Karte, dann siehst du sie groß.</p>
    <p class="abschnitt">Booster packen</p>
    <div class="zeile"><span>Spieler</span><span class="stepper"><button type="button" data-r="-1" aria-label="weniger">−</button><output id="l_spieler"></output><button type="button" data-r="1" aria-label="mehr">+</button></span></div>
    <div id="l_plan" class="l-plan"></div>
    <div id="l_karten" class="l-karten"></div>
    <button type="button" class="gross" id="l_kopieren">Liste kopieren</button>`);
  const planZiel = box.querySelector("#l_plan"), kartenZiel = box.querySelector("#l_karten");
  const hat = Object.fromEntries(FACH_NAME.map(([f]) => [f, (gruppen[f] || []).length]));
  const standard = () => standardProBooster(hat, (Math.min(12, Math.max(2, c.spieler || 8))) * runden, groesse, c.format);
  let pro = c.booster_pro && FACH_NAME.every(([f]) => Number.isInteger(c.booster_pro[f])) ? {...c.booster_pro} : standard();
  const proText = () => FACH_NAME.filter(([f]) => pro[f]).map(([f, name]) => `${pro[f]} ${name}`).join(", ");
  // Wechsel: jeder zweite Booster (1, 3, 5 …) bekommt 1 Mehrfarbige mehr, dafür 1 Karte einer Farbe weniger – reihum Weiß, Blau, Schwarz, Rot, Grün
  const standardWechsel = () => c.format !== "commander" && groesse === 15;
  let wechsel = typeof c.booster_wechsel === "boolean" ? c.booster_wechsel : standardWechsel();
  const MONO = ["W", "U", "B", "R", "G"];
  const wechselPlan = booster => {
    const farben = MONO.filter(f => (pro[f] || 0) >= 1), abzug = Object.fromEntries(MONO.map(f => [f, []]));
    let k = 0;
    if (wechsel && farben.length) for (let n = 1; n <= booster; n += 2) abzug[farben[k++ % farben.length]].push(n);
    return {abzug, extra: k};
  };
  const braucht = (f, booster, w) => (pro[f] || 0) * booster - (w.abzug[f] ? w.abzug[f].length : 0) + (f === "Multi" ? w.extra : 0);
  const name = f => FACH_NAME.find(([x]) => x === f)[1];
  const wechselText = w => MONO.filter(f => w.abzug[f].length).map(f => `${name(f)} bei ${w.abzug[f].join(", ")}`).join(" · ");
  const zeichnePlan = () => {
    const booster = spieler * runden;
    const w = wechselPlan(booster);
    const zeilen = FACH_NAME.filter(([f]) => hat[f] || pro[f]).map(([f, name]) => ({f, name, pro: pro[f] || 0, brauch: braucht(f, booster, w), hat: hat[f] || 0}));
    const proSumme = zeilen.reduce((a, z) => a + z.pro, 0), brauch = proSumme * booster, alle = c.karten.length;
    const fehlt = zeilen.filter(z => z.brauch > z.hat);
    const std = standard(), istStandard = wechsel === standardWechsel() && FACH_NAME.every(([f]) => (std[f] || 0) === (pro[f] || 0));
    box.querySelector("#l_spieler").textContent = `${spieler}`;
    planZiel.innerHTML = `<p class="klein-text">${spieler} Spieler × ${runden} Booster = <b>${booster} Booster</b> à ${proSumme} Karten. Mit − und + stellst du ein, wie viele Karten jeder Farbe in einen Booster kommen.</p>
      <div class="l-tab-rahmen"><table class="l-tab"><thead><tr><th>Farbe</th><th class="l-mitte">pro Booster</th><th>brauchst du</th><th>hast du</th></tr></thead><tbody>
      ${zeilen.map(z => `<tr data-fach="${z.f}"><td><i class="l-punkt" style="background:${farbe[z.f]}"></i>${z.name}</td>
        <td class="l-mitte"><span class="l-step"><button type="button" data-f="${z.f}" data-r="-1" aria-label="${z.name} weniger">−</button><b>${z.pro}</b><button type="button" data-f="${z.f}" data-r="1" aria-label="${z.name} mehr">+</button></span>${w.extra && (z.f === "Multi" || w.abzug[z.f]?.length) ? `<small class="l-wechsel">${z.f === "Multi" ? `${z.pro + 1} in ${w.extra} Boostern` : `nur ${z.pro - 1} in ${w.abzug[z.f].length} Boostern`}</small>` : ""}</td>
        <td${z.brauch > z.hat ? ' class="l-fehlt"' : ""}><b>${z.brauch}</b></td><td>${z.hat}</td></tr>`).join("")}
      <tr class="summe"><td>Gesamt</td><td class="l-mitte${proSumme !== groesse ? " l-fehlt" : ""}">${proSumme}</td><td>${brauch}</td><td>${alle}</td></tr></tbody></table></div>
      <label class="d-schalter"><input type="checkbox" id="l_wechsel"${wechsel ? " checked" : ""}><span><b>Mehr Mehrfarbige im Wechsel</b><br><small class="klein-text">Jeder zweite Booster bekommt 1 Mehrfarbige mehr, dafür 1 Karte einer Farbe weniger, reihum.</small></span></label>
      ${proSumme !== groesse ? `<p class="fehler-text">Zusammen ${proSumme} statt ${groesse} Karten pro Booster.</p>` : ""}
      ${fehlt.map(z => `<p class="fehler-text">${z.name}: dir fehlen ${z.brauch - z.hat} Karten.</p>`).join("")}
      ${istStandard ? "" : `<button type="button" class="quelle" id="l_standard">${ICON.laden}<span><b>Zurück auf den Standard</b><small>${esc(FACH_NAME.filter(([f]) => std[f]).map(([f, name]) => `${std[f]} ${name}`).join(", "))}</small></span></button>`}
      <ol class="l-schritte">
        <li>Leg ${booster} Stapel aus, am besten ${runden} Reihen à ${spieler}: eine Reihe pro Booster-Runde.${w.extra ? ` Zähl sie Reihe für Reihe von links nach rechts durch (${Array.from({length: runden}, (_, r) => `${r * spieler + 1}–${(r + 1) * spieler}`).join(", ")}).` : ""}</li>
        <li>Misch jede Farbe für sich.</li>
        <li>Leg auf jeden Stapel genau ${esc(proText())}.</li>
        ${w.extra ? `<li>Auf die ungeraden Stapel (1, 3, 5 …) legst du 1 Mehrfarbige mehr und nimmst dafür 1 Karte einer Farbe wieder weg: ${esc(wechselText(w))}.</li>` : ""}
        <li>Dann hat jeder Booster ${proSumme} Karten.${alle > brauch ? ` ${alle - brauch} Karten bleiben in der Kiste.` : ""}</li>
      </ol>`;
  };
  const zeichneKarten = () => {
    kartenZiel.innerHTML = FACH_NAME.filter(([f]) => (gruppen[f] || []).length).map(([f, name]) => {
      const l = gruppen[f], n = l.filter(istNeu).length;
      return `<p class="abschnitt" data-sprung="${f}"><i class="l-punkt" style="background:${farbe[f]}"></i>${name} · ${l.length}${n ? ` · ${n} neu` : ""}</p>
        <ul class="d-liste">${l.map(k => `<li><button type="button" class="l-karte" data-id="${esc(k.id)}"><span>${esc(vorne(k.name))}</span><span class="l-rechts">${istNeu(k) ? `<small class="neu">neu</small>` : ""}${ICON.bild}</span></button></li>`).join("")}</ul>`;
    }).join("");
  };
  const text = () => {
    const booster = spieler * runden, proSumme = FACH_NAME.reduce((a, [f]) => a + (pro[f] || 0), 0);
    const z = [`${c.name} · ${c.karten.length} Karten`, "",
      `Booster: ${spieler} Spieler × ${runden} = ${booster} Booster à ${proSumme} Karten`,
      `Pro Booster: ${proText()}`];
    const w = wechselPlan(booster);
    if (w.extra) z.push(`Ungerade Booster (1, 3, 5 …): 1 Mehrfarbige mehr, dafür 1 Karte weniger von ${wechselText(w)}`);
    for (const [f, nm] of FACH_NAME) if (hat[f] || pro[f]) z.push(`${nm}: ${braucht(f, booster, w)} von ${hat[f] || 0}`);
    for (const [f, name] of FACH_NAME) {
      const l = gruppen[f] || [];
      if (!l.length) continue;
      z.push("", `${name} · ${l.length}`);
      for (const k of l) z.push(vorne(k.name) + (istNeu(k) ? " (neu)" : ""));
    }
    return z.join("\n");
  };
  box.querySelectorAll(".stepper button").forEach(b => b.onclick = () => {
    spieler = Math.min(12, Math.max(2, spieler + Number(b.dataset.r))); zeichnePlan();
  });
  box.querySelector("#l_kopieren").onclick = async ev => {
    try { await navigator.clipboard.writeText(text()); hinweis("Kopiert."); }
    catch (e) {
      let t = box.querySelector("#l_text");
      if (!t) { ev.currentTarget.insertAdjacentHTML("afterend", `<textarea class="w-druck" id="l_text" readonly rows="8"></textarea>`); t = box.querySelector("#l_text"); }
      t.value = text(); t.focus(); t.select(); hinweis("Markiert – jetzt kopieren.");
    }
  };
  // Tippen auf eine Farbe in der Tabelle springt zu ihren Karten
  planZiel.addEventListener("click", ev => {
    const knopf = ev.target.closest("button[data-f]");
    if (knopf) {
      const f = knopf.dataset.f;
      pro[f] = Math.max(0, Math.min(groesse, (pro[f] || 0) + Number(knopf.dataset.r)));
      c.booster_pro = {...pro}; lege("cubes", c).catch(() => {});
      return zeichnePlan();
    }
    if (ev.target.closest("#l_standard")) {
      pro = standard(); wechsel = standardWechsel(); delete c.booster_pro; delete c.booster_wechsel; lege("cubes", c).catch(() => {});
      return zeichnePlan();
    }
    if (ev.target.closest("#l_wechsel, .d-schalter")) return;
    const tr = ev.target.closest("tr[data-fach]");
    const ziel = tr && kartenZiel.querySelector(`[data-sprung="${tr.dataset.fach}"]`);
    if (ziel) ziel.scrollIntoView({behavior: "smooth", block: "start"});
  });
  planZiel.addEventListener("change", ev => {
    if (ev.target.id !== "l_wechsel") return;
    wechsel = ev.target.checked; c.booster_wechsel = wechsel; lege("cubes", c).catch(() => {});
    zeichnePlan();
  });
  // Tippen auf eine Karte zeigt sie groß (Bild aus dem Speicher, sonst der Kartentext)
  kartenZiel.addEventListener("click", ev => {
    const el = ev.target.closest(".l-karte");
    if (el) zoom(c.karten.find(k => k.id === el.dataset.id));
  });
  zeichnePlan(); zeichneKarten();
  // Welche Karten neu gedruckt sind, weiß nur der Vergleich mit der Kiste am PC – kommt nach, wenn die Kartendaten da sind
  if (S.db) (async () => {
    try {
      await dbImMotor();
      const r = await rufe("druckliste", {namen: c.karten.map(k => k.name), schon: [], weg: []});
      neu = new Set([...r.drucken, ...r.andere.map(a => a.name)].map(n => norm(vorne(n))));
      if (kartenZiel.isConnected && neu.size) zeichneKarten();
    } catch (e) {}
  })();
}

// ================================================================ Draft starten: der Tisch
const T = {spieler: 8, runden: 3, groesse: 15, picks: 1, bots: "normal", packs: "bunt"};
try { if (localStorage.getItem("chaos-packs") === "event") T.packs = "event"; } catch (e) {}
try { if (localStorage.getItem("chaos-picks") === "2") T.chaosPicks = 2; } catch (e) {}
// Karten der letzten acht Chaos Drafts: Die Auslosung nimmt zuerst, was länger nicht dran war. Mit einer neuen Fassung des Cubes fängt es neu an (andere IDs).
const chaosZuletzt = c => { try { const d = JSON.parse(localStorage.getItem("chaos-zuletzt")); return d && d.zeit === c.zeit ? d.l : []; } catch (e) { return []; } };
// Bilder der zusätzlichen Karten kommen erst, wenn sie in einem Draft vorkommen: im Hintergrund speichern, damit sie beim Picken schon da sind
async function zugBilder(c, ids) {
  if (!navigator.onLine || !(c.extra || []).length) return;
  try {
    const dabei = new Map(c.extra.map(k => [k.id, k])), cache = await caches.open(BILDER);
    const urls = ids.map(i => dabei.get(i)).filter(Boolean).flatMap(k => [k.bild, k.bild_rueck]).filter(Boolean);
    let i = 0, fehler = 0;
    await Promise.all(Array.from({length: 4}, async () => {
      while (i < urls.length && fehler < 10) {
        const u = urls[i++];
        if (await cache.match(u)) continue;
        try { await bildSpeichern(cache, u, "cors"); } catch (e) { try { await bildSpeichern(cache, u, "no-cors"); } catch (e2) { fehler++; } }
      }
    }));
  } catch (e) {}
}
$("#los").onclick = () => {
  const c = S.cubes.find(x => x.id === S.wahl); if (!c) return;
  Object.assign(T, {spieler: Math.min(12, c.spieler || 8), runden: c.runden || 3, groesse: c.groesse || 15,
    picks: c.packs ? T.chaosPicks || 1 : c.format === "commander" && (c.groesse || 15) >= 18 ? 2 : 1, bots: T.bots});
  zeichneTisch(c);
};
const BOTS = [["leicht", "Leicht"], ["normal", "Normal"], ["stark", "Stark"], ["gemischt", "Gemischt"]];
function zeichneTisch(c) {
  if (c.packs) { T.groesse = 15; const da = T.packs === "bunt" ? c.packs.length / 2 : chaosPacks(c).length; while (T.spieler * T.runden > da && T.spieler * T.runden > 2) T.spieler > 8 || T.runden === 1 ? T.spieler-- : T.runden--; }
  const benoetigt = T.spieler * T.runden * T.groesse;
  const box = blatt(`<h2>${esc(c.name)}</h2>
    ${[["spieler", "Spieler", v => `${v} (du + ${v - 1})`], ["runden", "Booster", v => `${v} je Spieler`], ["groesse", "Karten", v => `${v} je Booster`]].filter(([f]) => !(c.packs && f === "groesse")).map(([f, l, t]) =>
      `<div class="zeile"><span>${l}</span><span class="stepper"><button type="button" data-f="${f}" data-r="-1" aria-label="weniger">−</button><output>${t(T[f])}</output><button type="button" data-f="${f}" data-r="1" aria-label="mehr">+</button></span></div>`).join("")}
    <div class="feld"><label>Karten pro Pick</label><div class="segmente">${[[1, "Pick 1"], [2, "Pick 2"]].map(([v, t]) => `<button type="button" data-picks="${v}" aria-pressed="${T.picks === v}">${t}</button>`).join("")}</div></div>
    ${T.picks === 2 ? `<p class="klein-text">Du nimmst jedes Mal zwei Karten und gibst dann weiter. Der Draft ist etwa doppelt so schnell.</p>` : ""}
    <div class="feld"><label>Bots</label><div class="segmente">${BOTS.map(([v, t]) => `<button type="button" data-bots="${v}" aria-pressed="${T.bots === v}">${t}</button>`).join("")}</div></div>
    ${benoetigt > c.karten.length ? `<p class="klein-text">Der Cube hat ${c.karten.length} Karten – die Booster werden etwas kleiner.</p>` : ""}
    ${c.packs ? `<div class="feld"><label>Packs</label><div class="segmente">${[["bunt", "Bunt gemischt"], ["event", "Wie am Event"]].map(([v, t]) => `<button type="button" data-packs="${v}" aria-pressed="${T.packs === v}">${t}</button>`).join("")}</div></div>
    <p class="klein-text">${T.packs === "bunt" ? `Zum Üben: Jeder Draft bekommt ganz neue Packs aus einem Topf mit ${(c.karten.length + (c.extra || []).length).toLocaleString("de-DE")} Karten. Was zuletzt dran war, kommt erst später wieder. Neue Bilder lädt die App dabei nach, am besten im WLAN.` : `Genau deine ${chaosPacks(c).length} gewählten Packs, so wie du sie druckst. ${T.spieler * T.runden} davon werden gelost, darum siehst du vieles wieder.`}</p>
    <button type="button" class="quelle" id="t_auftritt">${ICON.karten || ICON.liste}<span><b>Auftritt der Sorten</b><small>Beim Buzzern füllt das Gemälde kurz den Bildschirm. Hier kannst du alle ansehen</small></span></button>
    <button type="button" class="quelle" id="t_treffer">${ICON.karten || ICON.liste}<span><b>Episches Pack</b><small>Animation und Sound für die seltenen starken Packs aussuchen</small></span></button>` : ""}
    <button type="button" class="gross" id="t_los">${motorBereit ? "Los" : "Los (Motor startet …)"}</button>`);
  const grenzen = {spieler: [2, 12], runden: [1, 5], groesse: [8, 20]};
  box.querySelectorAll("[data-f]").forEach(b => b.onclick = () => {
    const [lo, hi] = grenzen[b.dataset.f];
    T[b.dataset.f] = Math.max(lo, Math.min(hi, T[b.dataset.f] + +b.dataset.r));
    zeichneTisch(c);
  });
  box.querySelectorAll("[data-picks]").forEach(b => b.onclick = () => {
    T.picks = +b.dataset.picks;
    if (c.packs) { T.chaosPicks = T.picks; try { localStorage.setItem("chaos-picks", T.picks); } catch (e) {} }
    zeichneTisch(c);
  });
  box.querySelectorAll("[data-bots]").forEach(b => b.onclick = () => { T.bots = b.dataset.bots; zeichneTisch(c); });
  box.querySelectorAll("[data-packs]").forEach(b => b.onclick = () => { T.packs = b.dataset.packs; try { localStorage.setItem("chaos-packs", T.packs); } catch (e) {} zeichneTisch(c); });
  if (c.packs) { box.querySelector("#t_treffer").onclick = () => trefferBlatt(c); box.querySelector("#t_auftritt").onclick = () => auftrittBlatt(c); }
  box.querySelector("#t_los").onclick = async ev => {
    if (c.packs) wecken();
    const b = ev.currentTarget; b.disabled = true; b.textContent = "Booster werden gepackt …";
    try {
      const r = await rufe("neu", {paket: c, tisch: {...T, zuletzt: c.packs ? chaosZuletzt(c) : [], seed: 1 + Math.floor(Math.random() * 1e9)}});
      if (r.gezogen) { try { localStorage.setItem("chaos-zuletzt", JSON.stringify({zeit: c.zeit, l: [r.gezogen, ...chaosZuletzt(c)].slice(0, 8)})); } catch (e) {} zugBilder(c, r.gezogen); }
      blattZu();
      S.draftId = r.a.id; S.z = r.z; S.a = r.a; S.auswahl = [];
      await sichern(c.id, c.packs ? 0 : undefined);
      c.packs ? chaosBuzzern(0) : zeichneDraft(true);
    } catch (e) { b.disabled = false; b.textContent = "Los"; hinweis(e.message, 6000); }
  };
}

// Jeder Stand wird sofort gespeichert – ein Draft geht nie verloren
async function sichern(cubeId, gebuzzert) {
  const a = S.a, alt = S.drafts.find(d => d.id === a.id) || {};
  const stand = a.fertig ? (a.mein_deck ? "fertig · Deck gebaut" : "fertig · Deck bauen") : `Paket ${a.runde + 1} · Pick ${a.pick_nr}`;
  const rec = {id: a.id, name: a.name, format: a.format, cube: cubeId || alt.cube, zeit: alt.zeit || Date.now(), aktualisiert: Date.now(),
    exportiert: alt.exportiert || 0, fertig: a.fertig, stand, z: S.z, gebuzzert: gebuzzert ?? alt.gebuzzert};
  await lege("drafts", rec);
  const i = S.drafts.findIndex(d => d.id === rec.id);
  if (i >= 0) S.drafts[i] = rec; else S.drafts.unshift(rec);
}
async function oeffneDraft(id) {
  const d = S.drafts.find(x => x.id === id); if (!d) return;
  try {
    const r = await rufe("ansicht", {z: d.z});
    S.draftId = id; S.z = r.z; S.a = r.a; S.auswahl = []; S.D = null;
    // Beim Buzzern unterbrochen? Dann geht es beim nächsten Pack weiter
    if (!r.a.fertig && r.a.booster && d.gebuzzert < r.a.runden) return chaosBuzzern(d.gebuzzert);
    r.a.fertig ? zeigeDeck() : zeichneDraft(false);
  } catch (e) { hinweis(e.message, 5000); }
}

// ================================================================ Draft
function zeichneDraft(neu) {
  const a = S.a;
  zeige("draft");
  $("#d_pakete").innerHTML = Array.from({length: a.runden}, (_, i) => `<span class="${i < a.runde ? "durch" : i === a.runde ? "an" : ""}"></span>`).join("");
  $("#d_pick").textContent = `Pick ${a.picks > 1 ? `${a.pick_nr}–${a.pick_nr + a.picks - 1}` : a.pick_nr}`;
  $("#d_richtung").textContent = a.richtung === "links" ? "→" : "←";
  $("#d_richtung").title = "Weitergabe nach " + a.richtung;
  $("#d_pool_zahl").textContent = a.pool.length;
  $("#d_paket").innerHTML = a.paket.map(k => karteHtml(k, S.auswahl.includes(k.id) ? "an" : "")).join("");
  if (neu) $("#d_paket").scrollTop = 0;
  const b = a.booster, zeile = $("#d_booster");
  zeile.hidden = !b;
  if (b) { zeile.style.color = b.c; zeile.textContent = b.t + (b.u ? " · " + b.u : ""); }
  zeichneWahl();
  if (b && b.eigen && neu) chaosAuf(b);
}
function zeichneWahl() {
  const a = S.a;
  $$("#d_paket .karte").forEach(el => {
    const i = S.auswahl.indexOf(el.dataset.id);
    el.classList.toggle("an", i >= 0);
    let nr = el.querySelector(".nr");
    if (a.picks > 1 && i >= 0) { if (!nr) { nr = document.createElement("span"); nr.className = "nr"; el.appendChild(nr); } nr.textContent = i + 1; }
    else if (nr) nr.remove();
  });
  const b = $("#d_nehmen"), fehlt = a.picks - S.auswahl.length;
  b.disabled = fehlt > 0;
  const k = a.paket.find(x => x.id === S.auswahl[0]);
  b.textContent = fehlt > 0 ? (a.picks > 1 ? `${fehlt === a.picks ? a.picks + " Karten" : "Noch eine"} wählen` : "Karte wählen")
    : a.picks > 1 ? "Beide nehmen" : `${vorne(k ? k.name : "")} nehmen`;
}
$("#d_paket").addEventListener("click", ev => {
  if (gezoomt) { gezoomt = false; return; }
  const el = ev.target.closest(".karte"); if (!el || sperre) return;
  const id = el.dataset.id, a = S.a;
  if (a.picks === 1) {
    if (S.auswahl[0] === id) return nimm();
    S.auswahl = [id];
  } else {
    const i = S.auswahl.indexOf(id);
    if (i >= 0) S.auswahl.splice(i, 1); else { S.auswahl.push(id); while (S.auswahl.length > a.picks) S.auswahl.shift(); }
  }
  zeichneWahl();
});
lupe($("#d_paket"), id => S.a.paket.find(k => k.id === id));
$("#d_nehmen").onclick = () => nimm();
$("#d_auto").onclick = () => nimm(true);
// Chaos Draft wie am Event: erst buzzerst du alle deine Packs, dann wird gedraftet
function chaosTisch() { try { return JSON.parse(S.z).chaos || []; } catch (e) { return []; } }
const TON_AN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;
const TON_AUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m16.5 9.5 5 5m0-5-5 5"/></svg>`;
// Schriftzug und Ton-Knopf oben auf dem Buzzer-Bildschirm
function bandKopf(box) {
  box.insertAdjacentHTML("afterbegin", `<div class="band-logo"></div><button type="button" class="band-ton" aria-label="Ton"></button>`);
  logoZeigen(box.querySelector(".band-logo"));
  const t = box.querySelector(".band-ton"), male = () => { t.innerHTML = tonAn() ? TON_AN : TON_AUS; t.setAttribute("aria-pressed", tonAn()); };
  t.onclick = ev => { ev.stopPropagation(); tonSetzen(!tonAn()); male(); if (tonAn()) { wecken(); klang.karte(2); } };
  male();
}
function chaosZu() { stille(); schlafen(); $("#auftritt")?.remove(); const box = $("#band"); box.hidden = true; box.className = "band"; box.onclick = null; box.innerHTML = ""; }
// Beispielkarten der Sorte aus allen gewählten Packs – welches davon du hast, bleibt bis zum Öffnen offen.
// Jedes Mal andere: aus den coolsten Karten der Sorte gelost, was zuletzt zu sehen war, kommt erst wieder, wenn alle dran waren.
function chaosBeispiele(t, n = 4) {
  const c = S.cubes.find(x => x.id === (S.drafts.find(d => d.id === S.draftId) || {}).cube && x.packs);
  if (!c) return [];
  let bunt = false; try { bunt = JSON.parse(S.z).bunt; } catch (e) {}
  const packs = (bunt ? (c.toepfe || []) : chaosPacks(c)).filter(p => p.t === t), ids = new Set(packs.flatMap(p => p.k)), stars = new Set(packs.flatMap(p => HIGHLIGHTS[`${t}|${p.n}`] || []));
  const cool = k => (k.wert || 0) + ({mythic: .35, special: .35, bonus: .35, rare: .18}[k.seltenheit] || 0) + (k.kreatur ? .05 : 0) + (stars.has(vorne(k.name)) ? .4 : 0) - (k.land ? .8 : 0) - (/Signet|Talisman/.test(k.name) ? .4 : 0);
  const topf = (bunt ? [...c.karten, ...(c.extra || [])] : c.karten).filter(k => ids.has(k.id)).sort((a, b) => cool(b) - cool(a)).slice(0, bunt ? 48 : 16);
  let alle = {}; try { alle = JSON.parse(localStorage.getItem("chaos-gezeigt") || "{}"); } catch (e) {}
  let war = (alle[t] || []).filter(i => topf.some(k => k.id === i)), frei = topf.filter(k => !war.includes(k.id));
  if (frei.length < n) { const letzte = war.slice(-n); frei = topf.filter(k => !letzte.includes(k.id)); war = letzte; }
  const wahl = frei.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  alle[t] = [...war, ...wahl.map(k => k.id)]; try { localStorage.setItem("chaos-gezeigt", JSON.stringify(alle)); } catch (e) {}
  return wahl;
}
function chaosBuzzern(nr) {
  const cube = S.cubes.find(x => x.id === (S.drafts.find(d => d.id === S.draftId) || {}).cube && x.packs); let bunt = false; try { bunt = JSON.parse(S.z).bunt; } catch (e) {}
  const moeglich = cube ? (bunt ? cube.toepfe || [] : chaosPacks(cube)) : [];
  zeichneDraft(false);
  const packs = chaosTisch().map(r => r[0]), box = $("#band");
  if (!packs.length) return;
  if (nr >= packs.length) return chaosUebersicht();
  const p = packs[nr], alle = S.a.booster.alle;
  box.className = "band";
  box.innerHTML = `<p class="band-titel">Dein Pack ${nr + 1} von ${packs.length}</p><div class="band-bahn"><div class="band-fenster"></div><i class="band-rahmen"></i></div>
    <div class="band-text"><p>Drück den Buzzer!</p></div><button type="button" class="buzzer" id="band_los">Buzzer</button>`;
  bandKopf(box); box.style.setProperty("--typ", p.c);
  box.hidden = false;
  const fenster = box.querySelector(".band-fenster"), breite = Math.round(Math.min(170, innerWidth * .42, innerHeight * .19));
  box.style.setProperty("--pack", breite + "px");
  bandRuhe(fenster, alle, {breite});
  const zeigen = auftrittAn() && !p.stark; if (zeigen) auftrittVorbereiten([p.b]);
  box.querySelector("#band_los").onclick = ev => {
    ev.stopPropagation(); ev.currentTarget.removeAttribute("id"); ev.currentTarget.disabled = true;      // bleibt als Platzhalter, sonst springt alles
    const dauer = 6600 + Math.random() * 700;
    wecken(); klang.buzzer(dauer / 1000);
    if (zeigen) { laden("auftritt-" + p.b); setTimeout(() => auftrittLaden(p.b), 350); }
    setTimeout(() => { if (!tonLaeuft() && !box.hidden) hinweis("Der Ton ist noch gesperrt. Tipp zweimal auf das Lautsprecher-Symbol.", 4000); }, 1500);
    box.classList.add("faehrt"); box.querySelector(".band-text").style.visibility = "hidden";
    // Überspringen erst nach ein paar Sekunden, sonst beendet ein doppeltes Tippen auf den Buzzer das Band sofort
    const start = Date.now();
    box.onclick = () => Date.now() - start > 2500 && fenster.bandSchluss && fenster.bandSchluss();
    bandFahren(fenster, alle, p.b, {breite, dauer, tick: klang.tick}).then(async () => {
      box.onclick = null; box.classList.remove("faehrt"); box.classList.add("steht");
      const karten = chaosBeispiele(p.t), letzte = nr + 1 >= packs.length;
      sichern(undefined, nr + 1);
      const aufbauen = () => {
        box.classList.add("abgelegt"); box.querySelector(".band-text").remove(); box.querySelector(".buzzer").remove();
        box.insertAdjacentHTML("beforeend", `<div class="band-ergebnis"><img src="chaos/${esc(p.b)}.jpg" alt=""><div class="band-text"><b style="color:${esc(p.c)}">${esc(p.t)}</b><p>${esc(sorteText(p, moeglich))}</p></div></div>
          ${karten.length ? `<div class="band-karten"><p>Das könnte drin sein</p><div>${karten.map(k => karteHtml(k)).join("")}</div></div>` : ""}
          <button type="button" class="gross" id="band_weiter">${letzte ? "Alle deine Packs" : `Weiter zu Pack ${nr + 2}`}</button>`);
        return box.querySelector(".band-ergebnis img");
      };
      // Normales Pack: Das Gemälde füllt den Bildschirm, darunter wird schon umgebaut. Klappt das nicht, fährt der Booster wie früher nach unten
      let liegt = false;
      if (zeigen) {
        await pause(170); if (box.hidden) return; const bild = box.querySelector(".treffer");
        liegt = await auftrittSpielen(p, bild, () => { if (box.hidden) return null; const z = aufbauen(); bild.style.visibility = "hidden"; return z.getBoundingClientRect(); });
        if (box.hidden) return;
      }
      if (!liegt) {
        klang.halt(!!p.stark);
        if (p.stark) { await pause(650); if (box.hidden) return; await trefferSpielen(trefferLos(), p.b, box.querySelector(".treffer")); }
        else await pause(1100);                              // kurz stehen lassen, dann fährt der Booster nach unten
        if (box.hidden) return;
        klang.runter(.78);
        await bandAblegen(box.querySelector(".band-bahn"), aufbauen);
      }
      if (box.hidden) return;
      box.classList.add("gelandet");
      karten.forEach((_, i) => setTimeout(() => !box.hidden && box.classList.contains("gelandet") && klang.karte(i), 450 + i * 150));
      const reihe = box.querySelector(".band-karten");
      if (reihe) reihe.onclick = e => { const k = e.target.closest(".karte"); if (k) zoom(karten.find(x => x.id === k.dataset.id)); };
      box.querySelector("#band_weiter").onclick = () => { wecken(); chaosBuzzern(nr + 1); };
    });
  };
}
const auftrittSpielen = (p, bild, voll) => auftrittZeigen({b: p.b, name: p.t, farbe: p.c, rect: bild && bild.getBoundingClientRect(), voll, klang: klang.auftritt});
// Alle Auftritte ansehen, einzeln oder nacheinander, und an- oder ausschalten
function auftrittBlatt(c) {
  const arten = [...new Map(c.packs.map(p => [p.b, p])).values()];
  const box = blatt(`<h2>Auftritt der Sorten</h2><p class="klein-text">Bleibt das Band auf einem normalen Pack stehen, füllt sein Gemälde kurz den ganzen Bildschirm. Tipp eine Sorte an, um sie anzusehen. Epische Packs behalten ihre eigene Animation.</p>
    <div class="wahl-reihe"><button type="button" class="wahl-knopf" id="au_an"></button><button type="button" class="wahl-knopf" id="au_alle">Alle nacheinander</button></div>
    <div class="auftritt-liste">${arten.map((p, i) => `<button type="button" data-i="${i}"><img src="chaos/${esc(p.b)}.jpg" alt="">${esc(p.t)}</button>`).join("")}</div><button type="button" class="gross" id="au_zu">Zurück zum Draft</button>`);
  box.scrollTop = $("#blatt").scrollTop = 0;
  const an = box.querySelector("#au_an"), male = () => { an.textContent = auftrittAn() ? "Auftritte: an" : "Auftritte: aus"; an.setAttribute("aria-pressed", auftrittAn()); };
  an.onclick = () => { auftrittSetzen(!auftrittAn()); male(); }; male();
  let laeuft = false;
  const zeig = async l => {
    if (laeuft) return; laeuft = true; wecken();
    for (const p of l) { const bild = box.querySelector(`.auftritt-liste [data-i="${arten.indexOf(p)}"] img`); if (!bild) break; bild.scrollIntoView({block: "nearest"}); await Promise.all([auftrittLaden(p.b), laden("auftritt-" + p.b)]);
      if (!await auftrittSpielen(p, bild)) { hinweis(matchMedia("(prefers-reduced-motion: reduce)").matches ? "Auf deinem Gerät ist „Bewegung reduzieren“ an, deshalb läuft keine Animation." : "Der Auftritt konnte nicht geladen werden. Bist du online?", 4500); break; } if (l.length > 1) await pause(300); }
    laeuft = false; schlafen();
  };
  box.querySelector(".auftritt-liste").onclick = ev => { const k = ev.target.closest("[data-i]"); if (k) zeig([arten[+k.dataset.i]]); };
  box.querySelector("#au_alle").onclick = () => zeig(arten); box.querySelector("#au_zu").onclick = () => zeichneTisch(c);
}
// Starkes Pack gezogen: Animation über den ganzen Bildschirm
const trefferSpielen = (art, b, bild) => trefferZeigen({bild: `chaos/${b}.jpg`, rect: bild && bild.getBoundingClientRect(), art, bereit: trefferLaden, still: stille, klang: a => klang.treffer(a, SCHLAG[a])});
function trefferBlatt(c) {
  const knopf = (feld, liste, jetzt) => [...liste, ["wechsel", "Jedes Mal anders"]].map(([a, n]) => `<button type="button" class="wahl-knopf" data-${feld}="${a}" aria-pressed="${jetzt === a}">${n}</button>`).join("");
  const box = blatt(`<h2>Episches Pack</h2><p class="klein-text">Power, Collector, Old School und das Forbidden-Pack mit Time Walk kommen seltener. Buzzerst du eins davon, läuft diese Animation. Tipp etwas an, um es anzusehen und zu nehmen.</p><h3>Animation</h3><div class="wahl-reihe" id="tr_wahl"></div><h3>Sound</h3><div class="wahl-reihe" id="tr_klang"></div><button type="button" class="gross" id="tr_zu">Zurück zum Draft</button>`);
  const male = () => { box.querySelector("#tr_wahl").innerHTML = knopf("a", TREFFER, trefferArt()); box.querySelector("#tr_klang").innerHTML = knopf("s", STILE, stilArt()); };
  let laeuft = false; male(); box.querySelector("#tr_zu").onclick = () => zeichneTisch(c);
  box.querySelector("#tr_wahl").onclick = box.querySelector("#tr_klang").onclick = async ev => { const k = ev.target.closest("[data-a],[data-s]"); if (!k || laeuft) return; laeuft = true; if (k.dataset.a) trefferSetzen(k.dataset.a); else stilSetzen(k.dataset.s); male(); wecken(); await trefferSpielen(trefferLos(), "power"); laeuft = false; schlafen(); };
}
// Alle Packs sind gezogen: deine drei, dazu die der anderen
function chaosUebersicht() {
  const tisch = chaosTisch(), box = $("#band"), bild = p => `<img src="chaos/${esc(p.b)}.jpg" alt="${esc(p.t)}">`;
  const andere = Array.from({length: S.a.spieler || (tisch[0] || []).length}, (_, s) => s).slice(1);
  box.className = "band uebersicht";
  box.innerHTML = `<p class="band-titel">Deine Packs</p>
    <div class="band-meine">${tisch.map((r, i) => `<figure>${bild(r[0])}<figcaption>${i + 1}. ${esc(r[0].t)}</figcaption></figure>`).join("")}</div>
    <p class="band-titel klein">Am Tisch</p>
    <div class="band-andere">${andere.map(s => `<div><span>Bot ${s}</span>${tisch.map(r => bild(r[s])).join("")}</div>`).join("")}</div>
    <button type="button" class="gross" id="band_weiter">Draft starten</button>`;
  box.hidden = false; box.scrollTop = 0;
  box.querySelector("#band_weiter").onclick = () => chaosAuf(S.a.booster);
}
// Zu Beginn jeder Runde: das nächste deiner gezogenen Packs öffnen
function chaosAuf(b) {
  const box = $("#band");
  box.className = "band";
  box.innerHTML = `<p class="band-titel">Pack ${S.a.runde + 1} von ${S.a.runden}</p><div class="riss"></div>
    <div class="band-text"><b style="color:${esc(b.c)}">${esc(b.t)}</b>${b.u ? `<span>${esc(b.u)}</span>` : ""}<p>Zieh mit dem Finger nach rechts und reiß das Pack auf.</p></div><button type="button" class="gross" id="band_auf">Pack öffnen</button>`;
  box.hidden = false;
  const karten = S.a.paket.filter(k => k.bild && !k.land).sort((x, y) => (y.wert || 0) - (x.wert || 0)).slice(0, 5).map(k => esc(k.bild));
  const pack = box.querySelector(".riss"), knopf = box.querySelector("#band_auf");
  pack.addEventListener("pointerdown", wecken); pack.addEventListener("pointerup", wecken);      // das iPhone gibt den Ton erst beim Loslassen frei
  const bau = packBauen(pack, {bild: `chaos/${b.b}.jpg`, farbe: b.c, karten, riss: klang.riss, offen: () => { klang.offen(); box.classList.add("auf"); }});
  knopf.onclick = () => { wecken(); knopf.disabled = true; bau.then(x => x.oeffnen()); };
  bau.then(x => x.ende).then(() => { if (box.contains(pack)) chaosZu(); });
}
// Der USB-Buzzer drückt Enter
addEventListener("keydown", ev => {
  if ($("#band").hidden || ev.repeat || !$("#zoom").hidden || (ev.key !== "Enter" && ev.key !== " ")) return;
  const k = $("#band_los") || $("#band_weiter") || $("#band_auf"); if (k) { ev.preventDefault(); k.click(); }
});
let sperre = false;
async function nimm(auto = false) {
  if (sperre || !S.a || S.a.fertig) return;
  if (!auto && S.auswahl.length !== S.a.picks) return;
  sperre = true;
  const ids = auto ? [] : [...S.auswahl];
  ids.forEach(id => { const el = $(`#d_paket .karte[data-id="${CSS.escape(id)}"]`); if (el) el.classList.add("weg"); });
  try {
    const [r] = await Promise.all([rufe("pick", auto ? {z: S.z, auto: true} : {z: S.z, karten: ids}), pause(ids.length ? 220 : 0)]);
    S.z = r.z; S.a = r.a; S.auswahl = [];
    await sichern();
    if (S.a.fertig) { S.D = null; zeigeDeck(); hinweis("Draft fertig – jetzt dein Deck."); }
    else zeichneDraft(true);
  } catch (e) { hinweis(e.message, 5000); zeichneDraft(false); }
  sperre = false;
}
$("#d_pool").onclick = () => {
  const p = S.a.pool, farben = {};
  p.forEach(k => { if (!k.land) [...(k.farben || "")].forEach(c => farben[c] = (farben[c] || 0) + 1); });
  const box = blatt(`<h2>Deine Picks</h2>
    <div class="pool-kopf"><span>${p.length} Karten</span><span>${p.filter(k => k.kreatur).length} Kreaturen</span>
      ${Object.entries(farben).sort((x, y) => y[1] - x[1]).map(([c, n]) => `<span>${pipsHtml(c)} ${n}</span>`).join("")}</div>
    <div class="raster" id="p_raster">${sortiert(p).map(k => karteHtml(k)).join("") || `<p class="klein-text">Noch leer.</p>`}</div>`);
  const r = box.querySelector("#p_raster");
  lupe(r, id => p.find(k => k.id === id));
  r.addEventListener("click", ev => { if (gezoomt) { gezoomt = false; return; } const el = ev.target.closest(".karte"); if (el) zoom(p.find(k => k.id === el.dataset.id)); });
};
const FARBREIHE = k => k.land ? 9 : !k.farben ? 7 : k.farben.length > 1 ? 6 : "WUBRG".indexOf(k.farben);
const sortiert = l => [...l].sort((a, b) => FARBREIHE(a) - FARBREIHE(b) || a.cmc - b.cmc || a.name.localeCompare(b.name));

// ================================================================ Deck bauen
function zeigeDeck() {
  const a = S.a;
  if (!S.D) {
    const d = a.mein_deck || a.vorschlag || {main: [], basics: {}};
    S.D = {main: [...(d.main || [])], commander: d.commander || null, partner: d.partner || null, basics: {...(d.basics || {})},
      groesse: d.groesse || (a.format === "commander" ? 60 : 40), name: d.name || a.name + " – Draft"};
  }
  zeige("deck");
  zeichneDeck();
}
const kannZweiten = k => (k.gespann || []).some(x => ["partner", "cab", "begleiter", "doctor", "mono"].includes(x) || x.startsWith("mit:") || x.startsWith("gruppe:"));
function passenZusammen(x, y) {
  if (!x || !y || x.id === y.id) return false;
  const A = new Set(x.gespann || []), B = new Set(y.gespann || []);
  if ((A.has("cab") && B.has("background")) || (B.has("cab") && A.has("background"))) return true;
  if (A.has("background") || B.has("background")) return false;
  const mono = S.a.mono_partner !== false;
  if ((A.has("partner") || (mono && A.has("mono"))) && (B.has("partner") || (mono && B.has("mono")))) return true;
  if ([...A].some(t => t.startsWith("gruppe:") && B.has(t))) return true;
  if (A.has("mit:" + norm(vorne(y.name))) || B.has("mit:" + norm(vorne(x.name)))) return true;
  return (A.has("begleiter") && B.has("doctor")) || (B.has("begleiter") && A.has("doctor"));
}
function zeichneDeck() {
  const a = S.a, D = S.D, byId = Object.fromEntries(a.pool.map(k => [k.id, k]));
  const cmdFormat = a.format === "commander";
  const cmds = [D.commander, D.partner].filter(Boolean).map(i => byId[i]).filter(Boolean);
  const imDeck = D.main.map(i => byId[i]).filter(Boolean);
  const rest = a.pool.filter(k => !D.main.includes(k.id) && k.id !== D.commander && k.id !== D.partner);
  const basics = Object.values(D.basics).reduce((x, y) => x + y, 0);
  const anzahl = imDeck.length + basics + cmds.length;
  const kurve = ["0–1", "2", "3", "4", "5", "6+"].map((t, i) => [t, imDeck.filter(k => !k.land && (i === 0 ? k.cmc <= 1 : i === 5 ? k.cmc >= 6 : k.cmc === i + 1)).length]);
  const kmax = Math.max(1, ...kurve.map(x => x[1]));
  const krone = k => cmdFormat && (k.legendaer || k.background) ? `<span class="krone ${k.id === D.commander || k.id === D.partner ? "an" : ""}" data-krone="${esc(k.id)}" role="button" aria-label="als Commander">♛</span>` : "";
  $("#k_zahl").textContent = `${anzahl} / ${D.groesse}`;
  $("#k_inhalt").innerHTML = `
    ${cmdFormat ? `<div><p class="abschnitt">Commander</p>${cmds.length ? `<div class="raster" id="k_cmd">${cmds.map(k => karteHtml(k, "", krone(k))).join("")}</div>`
      : `<p class="klein-text">Tippe im Pool auf ♛ bei einer legendären Kreatur.</p>`}</div>` : ""}
    <div><p class="abschnitt">Im Deck · ${imDeck.length + cmds.length} + ${basics} Länder</p><div class="raster" id="k_deck">${sortiert(imDeck).map(k => karteHtml(k)).join("")}</div></div>
    <div><p class="abschnitt">Manakurve</p><div class="kurve">${kurve.map(([t, n]) => `<div><span>${n}</span><i style="height:${Math.round(n / kmax * 40)}px"></i><b>${t}</b></div>`).join("")}</div></div>
    <div><p class="abschnitt">Standardländer</p><div class="basics">${"WUBRG".split("").map(c => `<div class="basic"><i style="background:${FARBEN[c]}"></i><b>${D.basics[c] || 0}</b>
      <div><button type="button" data-land="${c}" data-r="-1" aria-label="${BASIS[c]} weniger">−</button><button type="button" data-land="${c}" data-r="1" aria-label="${BASIS[c]} mehr">+</button></div></div>`).join("")}</div>
      <button type="button" class="neu-cube" id="k_auto" style="margin-top:10px">Länder automatisch</button></div>
    <div><p class="abschnitt">Pool · tippen nimmt ins Deck</p><div class="raster" id="k_pool">${sortiert(rest).map(k => karteHtml(k, "", krone(k))).join("")}</div></div>
    <div class="segmente">${[40, 60, 100].map(g => `<button type="button" data-groesse="${g}" aria-pressed="${D.groesse === g}">${g} Karten</button>`).join("")}</div>`;
}
lupe($("#k_inhalt"), id => S.a && S.a.pool.find(k => k.id === id));
$("#k_inhalt").addEventListener("click", ev => {
  if (gezoomt) { gezoomt = false; return; }
  const D = S.D, a = S.a, byId = Object.fromEntries(a.pool.map(k => [k.id, k]));
  const kr = ev.target.closest("[data-krone]");
  if (kr) {
    const k = byId[kr.dataset.krone], cmd = byId[D.commander];
    if (k.id === D.commander) { D.commander = D.partner; D.partner = null; }
    else if (k.id === D.partner) D.partner = null;
    else if (!cmd) D.commander = k.id;
    else if (!D.partner && passenZusammen(cmd, k)) D.partner = k.id;
    else { D.commander = k.id; if (D.partner && !passenZusammen(k, byId[D.partner])) D.partner = null; }
    if (k.background && D.commander === k.id && !D.partner) { D.commander = cmd ? cmd.id : null; hinweis("Ein Background braucht einen Commander mit „Choose a Background“."); }
    D.main = D.main.filter(i => i !== D.commander && i !== D.partner);
    return zeichneDeck();
  }
  const l = ev.target.closest("[data-land]");
  if (l) { D.basics[l.dataset.land] = Math.max(0, (D.basics[l.dataset.land] || 0) + +l.dataset.r); return zeichneDeck(); }
  const g = ev.target.closest("[data-groesse]");
  if (g) { D.groesse = +g.dataset.groesse; return zeichneDeck(); }
  if (ev.target.closest("#k_auto")) { autoLaender(); return zeichneDeck(); }
  const el = ev.target.closest(".karte"); if (!el) return;
  const id = el.dataset.id;
  if (el.closest("#k_deck")) D.main = D.main.filter(i => i !== id);
  else if (el.closest("#k_pool")) D.main.push(id);
  else if (el.closest("#k_cmd")) zoom(byId[id]);
  zeichneDeck();
});
function autoLaender() {
  const D = S.D, byId = Object.fromEntries(S.a.pool.map(k => [k.id, k]));
  const karten = D.main.concat([D.commander, D.partner].filter(Boolean)).map(i => byId[i]).filter(Boolean);
  const ziel = D.groesse >= 100 ? 37 : D.groesse >= 60 ? 24 : 17;
  const rest = Math.max(0, Math.min(ziel - karten.filter(k => k.land).length, D.groesse - karten.length));
  const sym = {}; karten.forEach(k => { for (const c of "WUBRG") sym[c] = (sym[c] || 0) + ((k.mana || "").split(c).length - 1); });
  const summe = Object.values(sym).reduce((x, y) => x + y, 0);
  D.basics = {};
  if (!summe) return;
  let verteilt = 0;
  const anteile = Object.entries(sym).filter(([, n]) => n).map(([c, n]) => [c, rest * n / summe]);
  anteile.forEach(([c, x]) => { D.basics[c] = Math.floor(x); verteilt += Math.floor(x); });
  anteile.sort((x, y) => (y[1] % 1) - (x[1] % 1)).slice(0, rest - verteilt).forEach(([c]) => D.basics[c]++);
}
$("#k_vorschlag").onclick = () => {
  const v = S.a.vorschlag; if (!v) return;
  S.D = {...S.D, main: [...v.main], commander: v.commander || null, partner: v.partner || null, basics: {...(v.basics || {})}};
  zeichneDeck();
};
$("#k_fertig").onclick = async ev => {
  const b = ev.currentTarget; b.disabled = true;
  try {
    const r = await rufe("deck", {z: S.z, deck: S.D});
    S.z = r.z; S.a = r.a;
    await sichern();
    hinweis("Deck gespeichert.");
    await ladeAlles(); zeichneStart();
  } catch (e) { hinweis(e.message, 5000); }
  b.disabled = false;
};
$("#k_bots").onclick = async () => {
  zeige("bots");
  $("#b_inhalt").innerHTML = `<div class="lade"><i></i></div>`;
  try {
    const r = await rufe("auswertung", {z: S.z});
    $("#b_inhalt").innerHTML = r.decks.map(d => `<div class="bot"><h3>${esc(d.name)} ${pipsHtml(d.farben)}</h3><p>${esc(d.stil || "")}${d.commander ? ` · ♛ ${esc(vorne(d.commander.name))}${d.partner ? " + " + esc(vorne(d.partner.name)) : ""}` : ""}</p>
      <ul>${d.main.filter(k => !k.land).sort((x, y) => x.cmc - y.cmc).map(k => `<li>${esc(vorne(k.name))}</li>`).join("")}</ul></div>`).join("");
  } catch (e) { $("#b_inhalt").innerHTML = `<p class="fehler-text">${esc(e.message)}</p>`; }
};

// ================================================================ Zurück
document.addEventListener("click", ev => {
  if (!ev.target.closest("[data-zurueck]")) return;
  if (S.ansicht === "bots") return zeigeDeck();
  ladeAlles().then(zeichneStart);
});

// ================================================================ Drafts an den PC: als Datei in den Ordner „handy“
$("#sync").onclick = async () => {
  const neu = S.drafts.filter(d => d.aktualisiert > (d.exportiert || 0));
  const liste = neu.length ? neu : S.drafts;
  if (!liste.length) return hinweis("Noch keine Drafts.");
  const jetzt = new Date();
  const zwei = n => String(n).padStart(2, "0");
  const stempel = `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())} ${zwei(jetzt.getHours())}-${zwei(jetzt.getMinutes())}`;
  const inhalt = JSON.stringify({art: "cubegen-drafts", v: 1, zeit: jetzt.getTime() / 1000, drafts: liste.map(d => JSON.parse(d.z))});
  const datei = new File([inhalt], `Drafts ${stempel}.drafts.json`, {type: "application/json"});
  const box = blatt(`<h2>Drafts zum PC</h2>
    <p class="klein-text">${liste.length} Draft${liste.length === 1 ? "" : "s"}. Sichere die Datei in OneDrive unter <b>Desktop › Cube Gen › handy</b>
      – meist schlägt iOS den Ordner vom letzten Mal schon vor.</p>
    <p class="klein-text">Läuft der Generator am PC, übernimmt er die Drafts von selbst, sobald OneDrive die Datei dort hat (meist unter einer Minute).
      Sonst beim nächsten Start. Deine Picks fließen dann in die Kartenbewertung.</p>
    <button type="button" class="gross" id="s_teilen">In Dateien sichern</button>`);
  box.querySelector("#s_teilen").onclick = async () => {
    let ok = false;
    try {
      if (navigator.canShare && navigator.canShare({files: [datei]})) { await navigator.share({files: [datei], title: datei.name}); ok = true; }
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(datei); a.download = datei.name; document.body.appendChild(a); a.click(); a.remove();
        ok = true;
      }
    } catch (e) { if (e.name !== "AbortError") hinweis(e.message, 5000); }
    if (!ok) return;
    const zeit = Date.now();
    for (const d of liste) { d.exportiert = zeit; await lege("drafts", d); }
    blattZu(); zeichneStart(); hinweis("Gesichert.");
  };
};

// ================================================================ Start der App
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  let neuGeladen = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (neuGeladen || S.ansicht !== "start") return;
    neuGeladen = true; location.reload();
  });
}
await ladeAlles();
zeichneStart();
gcNachtragen();
chaosNeu();
// Cubes, deren Bilder noch fehlen, im WLAN still weiterladen – auch wenn das erste Laden abgebrochen wurde
// (dann steht noch keine Gesamtzahl drin)
for (const c of S.cubes) if (navigator.onLine && (!c.bilder || !c.bilder.gesamt || c.bilder.da < c.bilder.gesamt)) bilderLaden(c);
// Zurück in der App: Ein Laden, das im Hintergrund stehen geblieben ist oder aufgegeben hat, startet neu und macht weiter
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !navigator.onLine) return;
  for (const c of S.cubes) {
    const l = S.laedt.get(c.id), b = c.bilder || {};
    if (l ? l.art === "bilder" && Date.now() - (l.zuletzt || 0) > 10000 : b.gesamt && b.da < b.gesamt) bilderLaden(c);
  }
});
addEventListener("online", () => { for (const c of S.cubes) if (c.bilder && c.bilder.gesamt && c.bilder.da < c.bilder.gesamt && !S.laedt.has(c.id)) bilderLaden(c); });
