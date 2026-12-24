// Der Draft-Motor: dieselbe draft.py wie am PC, im Browser per Pyodide (Python als WebAssembly).
// Läuft in einem eigenen Thread, damit die Oberfläche flüssig bleibt. Zustand hält die App, nicht der Motor.
importScripts("pyodide/pyodide.js");

const PYTHON = `
import sys, types, json, random
# Auf dem Handy gibt es keine Datenbank – draft.py braucht sie nur zum Laden am PC
s = types.ModuleType("sqlite3")
class _Fehler(Exception): pass
for n in ("Error", "OperationalError", "IntegrityError", "DatabaseError", "ProgrammingError"): setattr(s, n, _Fehler)
s.Row = object; s.Connection = object
def _keine(*a, **k): raise _Fehler("keine Datenbank auf dem Handy")
s.connect = _keine
sys.modules["sqlite3"] = s
sys.path.insert(0, "/app")
from cubegen import draft, handy

def _gewaehlt(p):
    """Die ausgewählten Packs. Ohne eigene Auswahl gelten die voreingestellten (std)."""
    w = p.get("auswahl") or {}
    return [x for x in p["packs"] if (x["n"] in w[x["t"]] if x["t"] in w else x.get("std", x["n"] < 3))]

P9 = {"Black Lotus", "Ancestral Recall", "Time Walk", "Timetwister", "Mox Pearl", "Mox Sapphire", "Mox Jet", "Mox Ruby", "Mox Emerald"}
GANZ = {"Themen", "Block", "Chain Reaction"}      # diese Packs haben einen inneren Zusammenhang und bleiben, wie sie sind

def _alter(p, zuletzt):
    """Wie abgenutzt ist eine Karte? Letzter Draft 2, der davor 1; im Zweierspiel schwache Karten 3."""
    alter = {k["id"]: 3 for k in p["karten"] if k.get("schwach")}
    for i, ids in enumerate(zuletzt[:2]):
        for k in ids:
            alter[k] = max(alter.get(k, 0), 2 - i)
    return alter

def _packs_mischen(p, alter, rnd):
    """Übungsmodus: Je Sorte werden die Karten aller vier Packs neu verteilt, Farbe für Farbe und Land für Land, damit
    jedes Pack so ausgewogen bleibt wie vorher. Lange nicht gesehene Karten kommen zusammen in die vorderen Packs.
    An ihrem Platz bleiben die Gegenstücke der Combos und die Power 9."""
    k_ = {k["id"]: k for k in p["karten"]}
    fest = {(g["t"], g["n"], g["name"]) for x in p["packs"] for g in x.get("g") or []}
    aus = []
    for t in dict.fromkeys(x["t"] for x in p["packs"]):
        packs = [{**x, "k": list(x["k"])} for x in p["packs"] if x["t"] == t]
        aus += packs
        if t in GANZ:
            continue
        folge = packs[:]
        rnd.shuffle(folge)
        plaetze = {}
        for x in folge:
            for j, i in enumerate(x["k"]):
                k = k_[i]
                if (t, x["n"], k["name"].split(" // ")[0]) in fest or k["name"] in P9:
                    continue
                plaetze.setdefault("L" if k["land"] else k["fach"], []).append((x, j))
        for liste in plaetze.values():
            ids = [x["k"][j] for x, j in liste]
            rnd.shuffle(ids)
            ids.sort(key=lambda i: alter.get(i, 0))
            for (x, j), i in zip(liste, ids):
                x["k"][j] = i
    return {**p, "packs": aus, "auswahl": {x["t"]: [1, 2, 3, 4] for x in aus}}

def _packs_ziehen(p, spieler, runden, rnd, alter=None):
    """Chaos Draft: feste Packs, nur die ausgewählten (je Sorte zwei). Zieht so viele wie nötig. Ist ein Chain-Reaction-Pack
    dabei, kommt auch ein Pack mit dem Gegenstück der Combo mit. Jeder Spieler bekommt möglichst verschiedene Sorten."""
    alle, n = _gewaehlt(p), spieler * runden
    if n > len(alle):
        raise ValueError(f"Es sind {len(alle)} Packs ausgewählt, für {spieler} Spieler mit je {runden} Packs braucht es {n}.")
    # Packs mit lange nicht gesehenen Karten zuerst, jede Sorte höchstens zweimal
    alter = alter or {}
    reihe = sorted(range(len(alle)), key=lambda i: (round(sum(alter.get(k, 0) for k in alle[i]["k"]) / 10), rnd.random()))
    wahl, je = [], {}
    for i in reihe:
        if len(wahl) < n and je.get(alle[i]["t"], 0) < 2:
            wahl.append(i); je[alle[i]["t"]] = je.get(alle[i]["t"], 0) + 1
    wahl += [i for i in reihe if i not in wahl][:n - len(wahl)]
    art = lambda i: (alle[i]["t"], alle[i]["n"])
    da_sind = {art(i) for i in range(len(alle))}
    gegen = {art(i): [(g["t"], g["n"]) for g in x.get("g") or [] if (g["t"], g["n"]) in da_sind] for i, x in enumerate(alle)}
    gegen = {k: v for k, v in gegen.items() if v}
    fest = set()
    for i in list(wahl):
        moeglich = gegen.get(art(i))
        if not moeglich:
            continue
        fest.add(i)
        da = [j for j in wahl if art(j) in moeglich]
        if da:
            fest.add(da[0]); continue
        neu = next(j for j in range(len(alle)) if art(j) in moeglich)
        raus = [j for j in wahl if j not in fest and art(j) not in gegen]
        gleich = [j for j in raus if alle[j]["t"] == alle[neu]["t"]]
        if sum(alle[j]["t"] == alle[neu]["t"] for j in wahl) >= 2 and gleich:
            raus = gleich
        if raus:
            wahl[wahl.index(rnd.choice(raus))] = neu; fest.add(neu)
    for _ in range(300):
        rnd.shuffle(wahl)
        if all(len({alle[wahl[r * spieler + s]]["t"] for r in range(runden)}) == runden for s in range(spieler)):
            break
    return [[alle[wahl[r * spieler + s]] for s in range(spieler)] for r in range(runden)]

def _booster(z):
    """Welches Pack hältst du gerade in der Hand? (Nach dem Weitergeben ist es das eines anderen.)"""
    packs = z.get("chaos")
    if not packs or z["fertig"]:
        return None
    n, i = z["spieler"], z["pick"]
    von = (-i if z["runde"] % 2 == 0 else i) % n
    b = packs[z["runde"]][von]
    return {**b, "eigen": i == 0, "alle": sorted({x["b"] for r in packs for x in r})}

def _aus(z, **extra):
    return json.dumps({"z": json.dumps(z, ensure_ascii=False), "a": {**draft.ansicht(z), "booster": _booster(z)}, **extra}, ensure_ascii=False)

BESTAND = None      # alle Karten der App, einmal je Sitzung geladen

def aufruf(op, roh):
    global BESTAND
    d = json.loads(roh)
    if op == "bereit":
        return json.dumps({"ok": True, "bestand": len(BESTAND.zeilen) if BESTAND else 0})
    if op == "db_setzen":
        BESTAND = handy.Bestand(d["zeilen"], d.get("listen"))
        return json.dumps({"anzahl": len(BESTAND.zeilen)})
    if op == "db_scryfall":
        return json.dumps(handy.zeilen_aus_scryfall(d["karten"]), ensure_ascii=False)
    if op == "cube_bauen":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.cube(d["optionen"]), ensure_ascii=False)
    if op == "aus_liste":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        karten, unbekannt = BESTAND.draft_karten(d["namen"], d["format"])
        return json.dumps({"karten": karten, "unbekannt": unbekannt}, ensure_ascii=False)
    if op == "vorschlaege":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.vorschlaege(d["namen"], d["format"], bool(d.get("nur_neu")), int(d.get("anzahl") or 300),
                                              d.get("ohne") or []), ensure_ascii=False)
    if op == "neue_sets":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.neue_sets(d["format"]), ensure_ascii=False)
    if op == "set_karten":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.set_karten(d["namen"], d["format"], d["datum"], d.get("ohne") or []), ensure_ascii=False)
    if op == "druckliste":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.druckliste(d["namen"], d.get("schon") or [], d.get("weg") or []), ensure_ascii=False)
    if op == "pruefliste":
        if not BESTAND:
            raise ValueError("Erst alle Karten laden.")
        return json.dumps(BESTAND.pruefliste(d["namen"], d["format"]), ensure_ascii=False)
    if op == "aus_scryfall":
        return json.dumps(handy.aus_scryfall(d["karten"], d["format"], d.get("bekannt")), ensure_ascii=False)
    if op == "neu":
        p, t = d["paket"], d["tisch"]
        karten = p["karten"]
        spieler = max(2, min(12, int(t.get("spieler") or p.get("spieler") or 8)))
        runden = max(1, min(6, int(t.get("runden") or p.get("runden") or 3)))
        groesse = max(5, min(30, int(t.get("groesse") or p.get("groesse") or 15)))
        if p.get("packs"):
            seed = int(t.get("seed") or random.randrange(1, 10 ** 9))
            zufall = random.Random(seed)
            alter = _alter(p, t.get("zuletzt") or [])
            if t.get("packs") == "bunt":
                p = _packs_mischen(p, alter, zufall)
            gezogen = _packs_ziehen(p, spieler, runden, zufall, alter)
            groesse = min(len(x["k"]) for r in gezogen for x in r)
            drin = {i for x in _gewaehlt(p) for i in x["k"]}
            karten = [k for k in karten if k["id"] in drin]
            normal = draft._pakete
            draft._pakete = lambda *a, **k: [[list(x["k"]) for x in r] for r in gezogen]
            try:
                z = draft._neu_zustand(karten, p["name"], p["format"], "handy:" + str(p.get("id") or ""), spieler, runden, groesse,
                                       seed, picks=max(1, min(3, int(t.get("picks") or 1))), bot_stufe=t.get("bots") or "normal")
            finally:
                draft._pakete = normal
            z["chaos"] = [[{f: x[f] for f in ("t", "n", "u", "b", "c", "i")} for x in r] for r in gezogen]
            z["handy"] = True
            z["bunt"] = t.get("packs") == "bunt"
            return _aus(z, gezogen=[i for r in gezogen for x in r for i in x["k"]])
        while spieler * runden * groesse > len(karten) and groesse > 8:
            groesse -= 1
        picks = max(1, min(3, int(t.get("picks") or draft.standard_picks(p["format"], groesse))))
        z = draft._neu_zustand(karten, p["name"], p["format"], "handy:" + str(p.get("id") or ""), spieler, runden, groesse,
                               int(t.get("seed") or random.randrange(1, 10 ** 9)), picks=picks, mono=p.get("mono", True),
                               bot_stufe=t.get("bots") or "normal", themen=p.get("themen"), staemme=p.get("staemme"),
                               archetypen=p.get("archetypen"))
        z["syn"] = p.get("syn") or {}
        z["handy"] = True
        return _aus(z)
    z = json.loads(d["z"])
    if op == "pick":
        draft.pick(z, d.get("karten") or None, auto=bool(d.get("auto")))
        return _aus(z)
    if op == "ansicht":
        return _aus(z)
    if op == "deck":
        deck = draft.deck_speichern(z, d.get("deck") or {})
        return _aus(z, deck=deck)
    if op == "auswertung":
        return json.dumps(draft.auswertung(z), ensure_ascii=False)
    raise ValueError("Unbekannter Auftrag: " + op)
`;

let aufruf = null;
const bereit = (async () => {
  const py = await loadPyodide({indexURL: new URL("pyodide/", self.location).href});
  const quellen = await (await fetch("py/cubegen.json")).json();
  py.FS.mkdirTree("/app/cubegen");
  for (const [name, text] of Object.entries(quellen)) py.FS.writeFile("/app/cubegen/" + name, text);
  py.runPython(PYTHON);
  aufruf = py.globals.get("aufruf");
})();

self.onmessage = async ev => {
  const {n, op, daten} = ev.data;
  try {
    await bereit;
    const r = aufruf(op, JSON.stringify(daten || {}));
    self.postMessage({n, ok: true, r});
  } catch (e) {
    let text = String((e && e.message) || e);
    const zeile = text.trim().split("\n").filter(Boolean).pop();      // bei Python-Fehlern zählt die letzte Zeile
    self.postMessage({n, ok: false, fehler: zeile || text});
  }
};
