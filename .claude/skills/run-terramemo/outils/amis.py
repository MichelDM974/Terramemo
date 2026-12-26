#!/usr/bin/env python3
"""Les amis entre deux chromium (#9, lot 4), sur les émulateurs : deux comptes
créés par l'écran, demande par pseudo, pastille, acceptation, présence des deux
côtés puis coupée, une partie en direct finie (poussée à sa fin par l'émulateur)
et son bilan, puis un compte supprimé dont il ne reste rien. ~1 min.

    npx firebase emulators:start --only auth,firestore,database --project terramemo-geo
    npx vite --port 8070 --strictPort --host 127.0.0.1
    python3 .claude/skills/run-terramemo/outils/amis.py [--url http://127.0.0.1:8070] [--sortie DOSSIER]
"""
import argparse
import json
import pathlib
import sys
import time
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import driver as d  # noqa: E402

BASE = "http://127.0.0.1:8064"
NS = "terramemo-geo-default-rtdb"
defauts = []


def verifier(nom, ok, detail=""):
    print(f"[{'ok ' if ok else 'KO '}] {nom}{f' : {detail}' if detail else ''}", flush=True)
    if not ok:
        defauts.append(nom)


def base(chemin="", corps=None):
    """La base de l'émulateur, hors des règles."""
    r = urllib.request.Request(f"{BASE}/{chemin}.json?ns={NS}", headers={"Authorization": "Bearer owner"},
                               **({} if corps is None else {"method": "PATCH", "data": json.dumps(corps).encode()}))
    return json.load(urllib.request.urlopen(r, timeout=10))


def jusqua(pages, condition, quoi, delai=20):
    fin = time.monotonic() + delai
    while not (v := condition()):
        if time.monotonic() > fin:
            for p in pages:
                print("   page :", p.js("location.hash"), d.texte(p, "#app")[:400].replace("\n", " | "), "\n   erreurs :", p.erreurs, p.echecs[-3:])
            raise RuntimeError(f"{quoi} : pas en {delai} s")
        for p in pages:
            p.pause(50)
    return v


def compte(page, url, pseudo):
    page.goto(url + "#carte")
    page.attendre_carte()
    d.formulaire_compte(page, "creer", f"{pseudo.lower()}@exemple.fr", "motdepasse-pilote")
    d.attendre_visible(page, "#compte-adresse-connectee", 30)


def choisir_pseudo(page, pseudo):
    page.js('location.hash = "#compte"')
    d.attendre_visible(page, "#compte-vers-pseudo", 20)
    d.cliquer_apres_pause(page, "#compte-vers-pseudo")
    d.attendre_visible(page, "#compte-pseudo")
    page.js(f"document.getElementById('compte-pseudo').value = {json.dumps(pseudo)}")
    d.cliquer_apres_pause(page, "#compte-pseudo-ok")
    d.attendre_visible(page, "#compte-adresse-connectee", 30)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--url", default="http://127.0.0.1:8070")
    a.add_argument("--sortie", default="/tmp/terramemo-amis")
    a = a.parse_args()
    sortie = pathlib.Path(a.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    url = f"{a.url}/?emulateurs&mesures=0"
    suffixe = str(int(time.time()) % 100000)
    ANA, BOB = f"Ana{suffixe}", f"Bob{suffixe}"
    with d.Session("local") as sa, d.Session("local") as sb:
        ana, bob = sa.page, sb.page
        ana.emuler(d.TELEPHONE, True)
        bob.emuler(d.PC, False)
        sa.passer_accueil(a.url)
        sb.passer_accueil(a.url)

        ana.goto(url + "#amis")
        d.attendre_visible(ana, "#amis-compte", 30)
        verifier("un invité est renvoyé au compte", "compte" in d.texte(ana, "#vue-amis"))
        ana.capture(sortie / "1-invite.png")
        compte(ana, url, ANA)
        ana.js('location.hash = "#amis"')
        d.attendre_visible(ana, "#amis-compte", 20)
        verifier("un compte sans pseudo est renvoyé au choix du pseudo", "pseudo" in d.texte(ana, "#vue-amis"))
        choisir_pseudo(ana, ANA)
        compte(bob, url, BOB)
        choisir_pseudo(bob, BOB)

        ana.js('location.hash = "#amis"')
        d.attendre_visible(ana, "#amis-demander", 20)
        ana.capture(sortie / "2-vide.png")
        demander = lambda p, x: (p.js(f"document.getElementById('amis-pseudo').value = {json.dumps(x)}"), d.cliquer(p, "#amis-demander"))
        demander(ana, "Personne" + suffixe)
        jusqua([ana], lambda: "Personne ne s'appelle" in d.texte(ana, "#amis-avis"), "pseudo inconnu dit")
        demander(ana, BOB.upper())
        jusqua([ana], lambda: f"Demande envoyée à {BOB}" in d.texte(ana, "#amis-avis"), "demande envoyée")

        # La pastille à l'ouverture, sans que Bob ait encore d'ami.
        # Une vraie ouverture : la même adresse à l'ancre près ne rechargerait pas la page.
        bob.goto("about:blank")
        bob.goto(url + "#carte")
        bob.attendre_carte()
        jusqua([bob], lambda: d.visible(bob, "#amis-pastille") and d.texte(bob, "#amis-pastille") == "1", "pastille de la demande", 30)
        bob.capture(sortie / "3-pastille-pc.png")
        d.cliquer(bob, "#amis-btn")
        d.attendre_visible(bob, "[data-geste=accepter]", 20)
        bob.capture(sortie / "4-demande-pc.png")
        d.cliquer(bob, "[data-geste=accepter]")
        en_ligne = lambda p: bool(p.js("!!document.querySelector('#amis-liste .ami-point.la')"))
        jusqua([ana, bob], lambda: en_ligne(ana) and en_ligne(bob), "chacun voit l'autre en ligne")
        verifier("amis, en ligne des deux côtés, pastille partie", not d.visible(bob, "#amis-pastille"))
        ana.capture(sortie / "5-amis-tel.png")
        d.cliquer(ana, ".ami-gerer")
        ana.capture(sortie / "6-gerer-tel.png")
        debordement = ana.js("document.documentElement.scrollWidth - innerWidth")
        verifier("rien ne déborde à 384 px", debordement <= 0, str(debordement))

        bob.goto("about:blank")
        jusqua([ana], lambda: not en_ligne(ana), "hors ligne à la fermeture")
        verifier("page fermée : hors ligne", True)

        # Une partie : la salle, le départ, puis sa fin écrite d'office (dix questions prendraient une minute).
        ana.js('location.hash = "#direct"')
        d.attendre_visible(ana, "#direct-creer", 20)
        d.cliquer(ana, "#direct-creer")
        d.attendre_visible(ana, "#direct-commencer", 30)
        code = ana.js("location.hash").split("/")[1]
        bob.goto(f"{url}#direct/{code}")
        jusqua([ana, bob], lambda: not ana.js("document.querySelector('#direct-commencer').disabled"), "le second joueur", 40)
        d.cliquer(ana, "#direct-commencer")
        jusqua([ana, bob], lambda: d.visible(bob, "#barre-direct"), "la partie commence")
        uid = {n: u for u, n in base("noms").items()}
        fin = int(time.time() * 1000)
        base(f"salles/{code}", {"etat": "fini", "tour": {"i": 9, "debut": fin - 5000, "fin": fin},
                                "reponses": {f"q{i}": {uid[ANA]: {"juste": True, "temps_ms": 1000}, uid[BOB]: {"juste": i > 2, "temps_ms": 900}} for i in range(10)}})
        jusqua([ana, bob], lambda: d.visible(ana, ".direct-bilan") and d.visible(bob, ".direct-bilan"), "le bilan au podium")
        verifier("bilan au podium, vu de chacun", "1 – 0" in d.texte(ana, ".direct-bilan") and "0 – 1" in d.texte(bob, ".direct-bilan"), d.texte(ana, ".direct-bilan"))
        ana.capture(sortie / "7-podium-tel.png")
        d.cliquer(ana, "#direct-quitter")
        ana.js('location.hash = "#amis"')
        jusqua([ana], lambda: d.visible(ana, ".ami-bilan") and d.texte(ana, ".ami-bilan") == "1 – 0", "le bilan dans la liste")
        ana.capture(sortie / "8-bilan-tel.png")
        ana.emuler({"largeur": 320, "hauteur": 640, "dpr": 2}, True)
        ana.js('location.hash = "#carte"')
        ana.pause(600)
        ana.capture(sortie / "9-entete-320.png")
        verifier("rien ne déborde à 320 px", ana.js("document.documentElement.scrollWidth - innerWidth") <= 0, f"recherche : {ana.js('document.querySelector(chr).offsetWidth'.replace('chr', repr('.recherche')))} px")

        # Le compte supprimé : plus rien de lui, et la liste de l'autre se vide.
        ana.emuler(d.TELEPHONE, True)
        bob.js('location.hash = "#amis"')
        jusqua([bob], lambda: d.visible(bob, ".ami-bilan"), "la liste de l'autre")
        ana.js('location.hash = "#compte"')
        d.attendre_visible(ana, "#compte-vers-supprimer", 30)
        d.cliquer_apres_pause(ana, "#compte-vers-supprimer")
        d.attendre_visible(ana, "#compte-supprimer-mdp")
        ana.js("document.getElementById('compte-supprimer-mdp').value = 'motdepasse-pilote'; document.getElementById('compte-supprimer-mot').value = 'supprimer'")
        d.cliquer_apres_pause(ana, "#compte-supprimer-ok")
        jusqua([bob, ana], lambda: d.visible(bob, "#amis-aucun"), "l'ami parti de la liste", 30)
        reste = {n: v for n, v in base().items() if n != "salles"}
        verifier("compte supprimé : rien de lui dans les amis", uid[ANA] not in json.dumps(reste), json.dumps(reste)[:200])
        for nom, p in (("téléphone", ana), ("PC", bob)):
            verifier(f"aucune exception ({nom})", not p.erreurs, str(p.erreurs[:2]))
    print("amis :", "OK" if not defauts else "KO : " + ", ".join(defauts))
    return 1 if defauts else 0


if __name__ == "__main__":
    sys.exit(main())
