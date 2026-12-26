#!/usr/bin/env python3
"""Une partie en direct entre deux chromium (#9), sur les émulateurs : l'un en
téléphone crée la salle, l'autre en PC ouvre son lien sur un profil neuf (sans
écran de connexion). Le téléphone répond juste, l'autre faux ; podium, puis une
nouvelle manche où le premier ferme la page : l'autre finit seul. ~1 min.

    npx firebase emulators:start --only auth,database --project terramemo-geo
    npx vite --port 8070 --strictPort --host 127.0.0.1
    python3 .claude/skills/run-terramemo/outils/direct.py [--url http://127.0.0.1:8070] [--sortie DOSSIER]
"""
import argparse
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import driver as d  # noqa: E402

defauts = []


def verifier(nom, ok, detail=""):
    print(f"[{'ok ' if ok else 'KO '}] {nom}{f' : {detail}' if detail else ''}", flush=True)
    if not ok:
        defauts.append(nom)


def jusqua(pages, condition, quoi, delai=20):
    fin = time.monotonic() + delai
    while not (v := condition()):
        if time.monotonic() > fin:
            for p in pages:
                print("   panneau :", d.texte(p, "#direct-panneau")[:300].replace("\n", " | "), "\n   barre :", d.texte(p, "#barre-direct")[:300].replace("\n", " | "), "\n   erreurs :", p.erreurs, p.echecs[-3:])
            raise RuntimeError(f"{quoi} : pas en {delai} s")
        for p in pages:
            p.pause(30)
    return v


QUESTION = """(() => { const b = document.querySelector('#barre-direct'); if (!b || b.hidden) return null;
  const c = b.querySelector('.essai-consigne');
  return { compte: b.querySelector('.essai-compte').textContent, cible: c.dataset.cible, forme: c.dataset.forme, texte: c.innerText,
    ouverte: c.dataset.forme === 'toucher' ? !b.querySelector('.essai-retro').textContent : [...b.querySelectorAll('.nommer-choix')].some(x => !x.disabled),
    retro: b.querySelector('.essai-retro').className, dit: b.querySelector('.essai-retro').textContent,
    pions: [...b.querySelectorAll('.direct-pion')].map(x => x.innerText.replace(/\\s+/g, ' ') + ' ' + x.className) }; })()"""


def repondre(page, q, juste):
    if q["forme"] == "qcm":
        page.js(f"[...document.querySelectorAll('#barre-direct .nommer-choix')].find(b => (b.dataset.id === {json.dumps(q['cible'])}) === {json.dumps(juste)}).click()")
    elif juste:
        # Sans attendre : la carte est déjà revenue au monde à l'ouverture (sinon le toucher est ignoré, ou pris pour le voisin).
        o = d.position(page, q["cible"])
        page.toucher(o["x"], o["y"])
    else:
        r = page.js("window.terramemo.carte.rect()")
        page.toucher(r["x"] + 4, r["y"] + r["hauteur"] * 0.3)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--url", default="http://127.0.0.1:8070")
    a.add_argument("--sortie", default="/tmp/terramemo-direct")
    a = a.parse_args()
    sortie = pathlib.Path(a.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    base = f"{a.url}/?emulateurs"
    with d.Session("local") as sa, d.Session("local") as sb:
        ana, bob = sa.page, sb.page
        ana.emuler(d.TELEPHONE, True)
        bob.emuler(d.PC, False)
        sa.passer_accueil(a.url)
        ana.goto(f"{base}#jouer")
        d.attendre_visible(ana, "[data-racine=direct]", 30)
        ana.capture(sortie / "1-jouer.png")
        d.cliquer(ana, "[data-racine=direct]")
        d.attendre_visible(ana, "#direct-creer")
        ana.js("(() => { const n = document.querySelector('#direct-nom'); n.value = 'Ana'; n.dispatchEvent(new Event('change')); })()")
        ana.capture(sortie / "2-accueil.png")
        d.cliquer(ana, "#direct-creer")
        d.attendre_visible(ana, "#direct-commencer", 30)
        verifier("seule, on ne peut pas commencer", ana.js("document.querySelector('#direct-commencer').disabled"))
        ana.js("(() => { const s = document.querySelector('#direct-difficulte'); s.value = 'moyen'; s.dispatchEvent(new Event('change')); })()")
        ancre = ana.js("location.hash")
        verifier("l'adresse est le lien de la salle", ancre.startswith("#direct/") and len(ancre) == 16, ancre)

        bob.goto(base + ancre)
        jusqua([bob, ana], lambda: "Ana" in d.texte(bob, "#direct-panneau"), "entrée par le lien", 40)
        verifier("profil neuf : entré sans écran de connexion", not bob.js("(() => { const x = document.querySelector('#accueil'); return !!x && !x.hidden; })()"))
        jusqua([ana], lambda: not ana.js("document.querySelector('#direct-commencer').disabled"), "le second joueur vu")
        jusqua([bob], lambda: "Moyen" in d.texte(bob, "#direct-panneau"), "le choix de l'hôte vu")
        ana.capture(sortie / "3-salon-hote.png")
        bob.capture(sortie / "4-salon-invite.png")
        debordement = ana.js("document.documentElement.scrollWidth - innerWidth")
        verifier("rien ne déborde à 384 px", debordement <= 0, str(debordement))

        d.cliquer(ana, "#direct-commencer")
        formes, ecarts = set(), []
        for i in range(1, 11):
            vus = {}

            def ouvertes():
                for nom, p in (("ana", ana), ("bob", bob)):
                    q = p.js(QUESTION)
                    if nom not in vus and q and q["compte"] == f"{i} / 10" and q["ouverte"] and q.get("cible"):
                        vus[nom] = (q, time.monotonic())
                return len(vus) == 2

            jusqua([ana, bob], ouvertes, f"question {i} ouverte aux deux")
            qa, qb = vus["ana"][0], vus["bob"][0]
            if (qa["cible"], qa["texte"]) != (qb["cible"], qb["texte"]):
                verifier(f"question {i} : la même", False, f"{qa} / {qb}")
            formes.add(qa["forme"])
            ecarts.append(abs(vus["ana"][1] - vus["bob"][1]) * 1000)
            if i in (3, 4):  # au rythme d'un humain : la zone allumée et son zoom ont le temps de se montrer
                ana.pause(1500)
                ana.capture(sortie / f"5-question-{i}-tel.png")
            repondre(ana, qa, True)
            if i == 2:
                ana.pause(300)
                q = ana.js(QUESTION)
                verifier("avant la correction, rien ne dit juste ou faux", q["retro"] == "essai-retro" and "On attend" in q["dit"], q["dit"])
                ana.capture(sortie / "5-attente.png")
            repondre(bob, qb, False)
            jusqua([ana, bob], lambda: all({"juste", "faux"} & set(p.js(QUESTION)["retro"].split()) for p in (ana, bob)), f"correction {i}")
            if "faux" in ana.js(QUESTION)["retro"].split():
                verifier(f"question {i} : la bonne réponse comptée juste", False, f"{qa['texte']} ({qa['cible']}) → {ana.js(QUESTION)['dit']}")
            if i in (3, 4):
                ana.pause(1200)
                ana.capture(sortie / f"6-correction-{i}-tel.png")
                bob.capture(sortie / f"6-correction-{i}-pc.png")
        verifier("les deux formes vues", formes == {"qcm", "toucher"}, str(formes))
        verifier("question ouverte ensemble (relevé du pilote)", max(ecarts) < 500, f"{max(ecarts):.0f} ms au pire")
        jusqua([ana, bob], lambda: d.visible(ana, ".direct-podium") and d.visible(bob, ".direct-podium"), "podium")
        verifier("podium", "gagné !" in d.texte(ana, "#direct-panneau") and "Ana a gagné" in d.texte(bob, "#direct-panneau"), d.texte(ana, ".direct-podium").replace("\n", " "))
        ana.capture(sortie / "7-podium-tel.png")
        bob.capture(sortie / "7-podium-pc.png")

        d.cliquer(ana, "#direct-encore")
        jusqua([ana], lambda: d.visible(ana, "#direct-commencer") and not ana.js("document.querySelector('#direct-commencer').disabled"), "retour au salon")
        d.cliquer(ana, "#direct-commencer")
        jusqua([bob], lambda: (q := bob.js(QUESTION) or {}).get("ouverte") and q.get("cible"), "seconde manche")
        ana.goto("about:blank")
        jusqua([bob], lambda: "absent" in " ".join(bob.js(QUESTION)["pions"]), "l'hôte vu parti")
        repondre(bob, bob.js(QUESTION), False)
        jusqua([bob], lambda: bob.js(QUESTION)["compte"] == "2 / 10", "l'autre mène la suite")
        verifier("hôte parti en pleine partie : elle continue", True)
        for nom, p in (("téléphone", ana), ("PC", bob)):
            verifier(f"aucune exception ({nom})", not p.erreurs, str(p.erreurs[:2]))
    print("direct :", "OK" if not defauts else "KO : " + ", ".join(defauts))
    return 1 if defauts else 0


if __name__ == "__main__":
    sys.exit(main())
