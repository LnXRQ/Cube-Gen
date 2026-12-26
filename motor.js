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

def _alter(p, zuletzt):
    """Wie frisch ist eine Karte? 0 = lange nicht dran, der letzte Draft zählt am meisten. Im Zweierspiel schwache Karten nur als Notnagel."""
    alter = {k["id"]: 50 for k in p["karten"] if k.get("schwach")}
    for i, ids in enumerate(zuletzt[:8]):
        for k in ids:
            alter[k] = max(alter.get(k, 0), 8 - i)
    return alter

def _macht(p, x):
    """Wie oft kommt ein Pack dran, verglichen mit einem normalen? Power halb so oft, Collector und andere Packs mit einer Power-9-Karte drei Viertel. Old School zählt erst mit zweien."""
    if x["t"] == "Power":
        return .5
    if x["t"] == "Collector":
        return .75
    neun = {k["id"] for k in p["karten"] + (p.get("extra") or []) if k["name"] in P9}
    return .75 if len(neun & set(x["k"])) >= (2 if x["t"] == "Old School" else 1) else 1

def _klasse(k):
    return "L" if k["land"] else k["fach"]

def _packs_bunt(p, alter, rnd, je=2):
    """Übungsmodus: Für jede Sorte werden aus dem großen Topf neue Packs gebaut. Jedes Pack hat dieselbe Aufteilung nach Farben,
    Artefakten und Ländern wie die festen, ist ähnlich stark, und Karten, die lange nicht dran waren, kommen zuerst.
    Zwei Karten, die zusammen eine Combo sind (feind), kommen nie in denselben Draft."""
    k_ = {k["id"]: k for k in p["karten"] + (p.get("extra") or [])}
    weg, sperre, aus = set(), set(), []
    muster = {x["t"]: x for x in reversed(p["packs"])}

    def bauen(topf):
        vorrat = {}
        for i in topf["k"]:
            if i not in weg and i not in sperre:
                vorrat.setdefault(_klasse(k_[i]), []).append(i)
        bestes, mit = None, rnd.random() < .5
        for versuch in range(10):
            soll, k = dict(rnd.choice(topf["sig"])), []
            tabu = set()
            neun = sorted((i for l in vorrat.values() for i in l if k_[i]["name"] in P9), key=lambda i: (alter.get(i, 0), rnd.random()))
            if neun and (topf["t"] in ("Power", "Old School") or mit):        # höchstens eine Karte der Power 9 je Pack, bei Old School ein Mox und ein Zauber
                mox = lambda i: k_[i]["name"].startswith("Mox")
                k += neun[:1]
                if topf["t"] == "Old School":
                    k += [i for i in neun if mox(i) != mox(neun[0])][:1]
                for i in k:
                    tabu.update(k_[i].get("feind") or [])
            fehlt = []
            for i in k:
                f = _klasse(k_[i])
                if soll.get(f, 0) > 0:
                    soll[f] -= 1
                else:
                    fehlt.append(i)
            for _ in fehlt:                 # schon belegte Plätze anderswo einsparen
                f = max(soll, key=lambda f: (soll[f], rnd.random())); soll[f] -= 1
            for f, n in list(soll.items()):
                da = sorted((i for i in vorrat.get(f, []) if i not in k and k_[i]["name"] not in P9), key=lambda i: (alter.get(i, 0), rnd.random()))
                for i in da:
                    if n <= 0:
                        break
                    if i not in tabu:
                        k.append(i); n -= 1; tabu.update(k_[i].get("feind") or [])
            if len(k) < 15:                 # eine Klasse ist leer (z. B. Mirrodin ohne Mehrfarbige)
                rest = sorted((i for f, l in vorrat.items() if f != "L" for i in l if i not in k and k_[i]["name"] not in P9), key=lambda i: (alter.get(i, 0), rnd.random()))
                for i in rest:
                    if len(k) >= 15:
                        break
                    if i not in tabu:
                        k.append(i); tabu.update(k_[i].get("feind") or [])
            wert = sum(k_[i]["wert"] for i in k) / max(1, len(k))
            kreaturen = sum(bool(k_[i].get("kreatur")) for i in k)
            strafe = abs(wert - topf["ziel"]) * 10 + max(0, 5 - kreaturen) + max(0, kreaturen - 10) * .5 + sum(alter.get(i, 0) for i in k) * .1 + (15 - len(k)) * 100
            if bestes is None or strafe < bestes[0]:
                bestes = (strafe, k)
        weg.update(bestes[1])
        for i in bestes[1]:
            sperre.update(k_[i].get("feind") or [])
        return bestes[1]

    for t in dict.fromkeys(x["t"] for x in p["toepfe"]):
        toepfe = [x for x in p["toepfe"] if x["t"] == t]
        if len(toepfe) > 1:                 # Themen und Blöcke: zwei verschiedene, am liebsten lange nicht gesehene
            toepfe.sort(key=lambda x: (round(sum(alter.get(i, 0) for i in x["k"]) / len(x["k"])), rnd.random()))
        for n in range(je):
            topf = toepfe[n % len(toepfe)]
            k = bauen(topf)
            m = muster[t]
            aus.append({**{f: m[f] for f in ("t", "b", "c", "i")}, "n": n + 1, "u": topf["u"], "k": k})
    return {**p, "packs": aus, "auswahl": {x["t"]: list(range(1, je + 1)) for x in aus}}

def _packs_ziehen(p, spieler, runden, rnd, alter=None):
    """Chaos Draft: feste Packs, nur die ausgewählten (je Sorte zwei). Zieht so viele wie nötig. Jeder Spieler bekommt möglichst verschiedene Sorten."""
    alle, n = _gewaehlt(p), spieler * runden
    if n > len(alle):
        raise ValueError(f"Es sind {len(alle)} Packs ausgewählt, für {spieler} Spieler mit je {runden} Packs braucht es {n}.")
    # Packs mit lange nicht gesehenen Karten zuerst, jede Sorte höchstens zweimal
    alter = alter or {}
    macht = [_macht(p, x) for x in alle]
    reihe = sorted(range(len(alle)), key=lambda i: (round(sum(alter.get(k, 0) for k in alle[i]["k"]) / 10), rnd.random()))
    # Starke Packs sind seltener: Sie werden zuerst einzeln ausgelost, den Rest füllen normale Packs auf
    stark = [i for i in reihe if macht[i] < 1]
    drin = [i for i in stark if rnd.random() < n / len(alle) * macht[i]]
    wahl, je = [], {}
    for i in drin + [i for i in reihe if macht[i] == 1]:
        if len(wahl) < n and je.get(alle[i]["t"], 0) < 2:
            wahl.append(i); je[alle[i]["t"]] = je.get(alle[i]["t"], 0) + 1
    wahl += [i for i in reihe if i not in wahl][:n - len(wahl)]
    for _ in range(300):
        rnd.shuffle(wahl)
        if all(len({alle[wahl[r * spieler + s]]["t"] for r in range(runden)}) == runden and (sum(macht[wahl[r * spieler + s]] < 1 for r in range(runden)) < 2 or len(drin) > spieler) for s in range(spieler)):
            break
    return [[{**alle[wahl[r * spieler + s]], "stark": macht[wahl[r * spieler + s]] < 1} for s in range(spieler)] for r in range(runden)]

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
            bunt = t.get("packs") == "bunt" and bool(p.get("toepfe"))
            if bunt:
                p = _packs_bunt(p, alter, zufall)
                karten = karten + p["extra"]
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
            z["chaos"] = [[{f: x[f] for f in ("t", "n", "u", "b", "c", "i", "stark") if f in x} for x in r] for r in gezogen]
            z["handy"] = True
            z["bunt"] = bunt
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
