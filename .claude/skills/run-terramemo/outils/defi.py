#!/usr/bin/env python3
"""Un défi par lien entre deux chromium (#9), sans émulateur ni réseau en ligne :
un téléphone finit un Chrono et le lance en défi ; un PC au profil neuf ouvre le
lien (l'écran de connexion dit qui défie), joue la même partie, abandonne en
route et renvoie le lien ; le téléphone y voit les deux scores. Puis un quiz dont
la page se ferme en pleine partie (l'essai compte), et deux séries à charger
(l'île, les drapeaux). ~1 min.

    npx vite --port 8070 --strictPort --host 127.0.0.1
    python3 .claude/skills/run-terramemo/outils/defi.py [--url http://127.0.0.1:8070] [--sortie DOSSIER]
"""
import argparse
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import driver as d  # noqa: E402

defauts = []
# Le presse-papiers du chromium sans écran refuse : le lien copié se lit ici.
PRESSE = "Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x) => { window.__lien = x; } } })"
QUESTION = """((b) => { const e = document.querySelector(b); if (!e || e.hidden) return null; const c = e.querySelector('.essai-consigne');
  return { cible: c.dataset.cible, forme: c.dataset.forme, texte: c.innerText, compte: e.querySelector('.essai-compte').textContent,
    choix: [...e.querySelectorAll('.nommer-choix')].map((x) => x.dataset.id), ouverte: !e.querySelector('.essai-retro').textContent }; })(%s)"""


def verifier(nom, ok, detail=""):
    print(f"[{'ok ' if ok else 'KO '}] {nom}{f' : {detail}' if detail else ''}", flush=True)
    if not ok:
        defauts.append(nom)


def jusqua(p, condition, quoi, delai=20):
    fin = time.monotonic() + delai
    while not (v := condition()):
        if time.monotonic() > fin:
            raise RuntimeError(f"{quoi} : pas en {delai} s ; {d.texte(p, '#defi-panneau')[:300]!r} ; erreurs {p.erreurs}")
        p.pause(30)
    return v


def question(p, barre, n):
    """La question `n` ouverte (son compte affiché, la rétroaction vide)."""
    def lue():
        q = p.js(QUESTION % json.dumps(barre))
        return q if q and q["ouverte"] and q.get("cible") and q["compte"].startswith(f"{n} / ") else None
    return jusqua(p, lue, f"question {n}")


def repondre(p, barre, q, juste):
    if q.get("forme") == "qcm":
        p.js(f"[...document.querySelectorAll('{barre} .nommer-choix')].find((b) => (b.dataset.id === {json.dumps(q['cible'])}) === {json.dumps(juste)}).click()")
    elif juste:
        o = d.position_visible(p, q["cible"], barre)
        p.toucher(o["x"], o["y"])
    else:
        r = p.js("(window.terramemo.terrain() === 'reunion' ? window.terramemo.ile : window.terramemo.carte).rect()")
        p.toucher(r["x"] + 4, r["y"] + r["hauteur"] * 0.3)
    if not juste:
        jusqua(p, lambda: p.js(f"!!document.querySelector('{barre} .essai-retro').textContent"), "la correction")
        d.continuer(p)


def copier(p, nom, ou):
    p.js(PRESSE)
    d.attendre_visible(p, f"{ou} .defi-nom")
    p.js(f"document.querySelector('{ou} .defi-nom').value = {json.dumps(nom)}; window.__lien = null")
    d.cliquer(p, f"{ou} .defi-copier")
    return jusqua(p, lambda: p.js("window.__lien"), "le lien copié")


def defier(p, nom, bilan):
    d.attendre_visible(p, bilan)
    d.cliquer(p, f"{bilan} .defier")
    jusqua(p, lambda: d.visible(p, f"{bilan} .defi-nom"), "le bloc du défi")
    return copier(p, nom, bilan)


def relever(p, lien):
    p.goto("about:blank")
    p.goto(lien)
    d.attendre_visible(p, "#defi-panneau", 30)
    jusqua(p, lambda: p.js("(() => { const b = document.querySelector('#defi-relever'); return !!b && !b.disabled; })()"), "le défi prêt")
    d.cliquer(p, "#defi-relever")


def lignes(p, ou):
    return [d.sans_insecables(x) for x in p.js(f"[...document.querySelectorAll('{ou} .direct-podium li')].map((x) => x.innerText.replace(/\\s+/g, ' '))")]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--url", default="http://127.0.0.1:8070")
    a.add_argument("--sortie", default="/tmp/terramemo-defi")
    a = a.parse_args()
    sortie = pathlib.Path(a.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    # ?emulateurs sans émulateur : les classements des bilans échouent, rien n'atteint le vrai projet.
    base = f"{a.url}/?emulateurs"
    CH, QZ = "#barre-chrono", "#barre-quiz"
    with d.Session("local") as sa, d.Session("local") as sb:
        ana, bob = sa.page, sb.page
        ana.emuler(d.TELEPHONE, True)
        bob.emuler(d.PC, False)
        sa.passer_accueil(a.url)
        ana.goto(base)
        jusqua(ana, lambda: ana.js("document.body.dataset.pret === '1'"), "la carte", 30)

        # 1. Un Chrono fini, une erreur ; le lien.
        d.jouer_partie(ana, "chrono", "South America")
        ordre = []
        for n in range(1, 13):
            q = question(ana, CH, n)
            ordre.append(q["cible"])
            repondre(ana, CH, q, n != 3)
        d.attendre_visible(ana, "#chrono-bilan")
        ana.capture(sortie / "1-bilan.png")
        lien = defier(ana, "Ana", "#chrono-bilan")
        ana.capture(sortie / "2-defier.png")
        verifier("le lien porte l'épreuve", "#defi/1.chrono.localiser.South-America." in lien, f"{len(lien)} caractères")
        score = d.sans_insecables(d.texte(ana, "#chrono-bilan .chrono-score"))
        verifier("rien ne déborde à 384 px", ana.js("document.documentElement.scrollWidth - innerWidth") <= 0)

        # 2. Un appareil neuf : l'écran de connexion dit le défi, puis le défi.
        bob.goto(lien)
        d.attendre_visible(bob, "#accueil-annonce", 30)
        annonce = d.sans_insecables(d.texte(bob, "#accueil-annonce"))
        verifier("l'écran de connexion dit le défi", "Ana te défie : Chrono · Amérique du Sud" in annonce and score in annonce, annonce)
        bob.capture(sortie / "3-accueil-neuf.png")
        d.cliquer(bob, "#accueil-invite")
        d.attendre_visible(bob, "#defi-panneau", 30)
        jusqua(bob, lambda: bob.js("!document.querySelector('#defi-relever').disabled"), "le défi prêt")
        bob.capture(sortie / "4-defi-recu.png")
        d.cliquer(bob, "#defi-relever")
        vus = []
        for n in range(1, 6):
            q = question(bob, CH, n)
            vus.append(q["cible"])
            if n == 5:
                break
            repondre(bob, CH, q, True)
        verifier("les mêmes pays, dans le même ordre", vus == ordre[:5], f"{vus} / {ordre[:5]}")
        d.cliquer(bob, "#chrono-abandonner")
        d.attendre_visible(bob, "#chrono-bilan .defi-bilan")
        l = lignes(bob, "#chrono-bilan")
        verifier("abandonné : au bilan comparé, 4 justes sur 12", len(l) == 2 and "Ana" in l[0] and "Toi" in l[1] and "4/12" in l[1], str(l))
        verifier("ni record ni classement", not bob.js("localStorage.getItem('terramemo.chrono.records')") and not d.visible(bob, "#chrono-bilan .classement"))
        bob.capture(sortie / "5-bilan-compare.png")
        retour = copier(bob, "Bob", "#chrono-bilan")
        verifier("aucun SDK Firebase chargé chez l'invité", not bob.js("window.terramemo.sdkDemande()"))

        # 3. Le lien revient ; il ne se rejoue plus que sans compter.
        ana.goto("about:blank")
        ana.goto(retour)
        d.attendre_visible(ana, "#defi-panneau .direct-podium", 30)
        l = lignes(ana, "#defi-panneau")
        verifier("le lanceur voit les deux scores", len(l) == 2 and "Ana (toi)" in l[0] and "Bob" in l[1], str(l))
        ana.capture(sortie / "6-retour.png")
        bob.goto("about:blank")
        bob.goto(lien)
        d.attendre_visible(bob, "#defi-panneau .defi-rejouer", 30)
        verifier("déjà relevé : plus de « Relever »", not d.visible(bob, "#defi-relever"))
        jusqua(bob, lambda: bob.js("!document.querySelector('.defi-rejouer').disabled"), "rejouer prêt")
        d.cliquer(bob, "#defi-panneau .defi-rejouer")
        repondre(bob, CH, question(bob, CH, 1), True)
        question(bob, CH, 2)
        d.cliquer(bob, "#chrono-abandonner")
        d.attendre_visible(bob, "#chrono-bilan .defi-libre")
        l = lignes(bob, "#chrono-bilan")
        verifier("la partie libre ne change pas l'essai", any("Bob" in x and "4/12" in x for x in l), str(l))

        # 4. Le quiz : la même partie, et la page fermée en route compte.
        ana.goto(f"{base}#jouer/quiz")
        d.attendre_visible(ana, "#jouer-panneau", 30)
        d.cliquer(ana, "[data-difficulte=moyen]")
        qa = []
        for n in (1, 2):
            qa.append(question(ana, QZ, n))
            repondre(ana, QZ, qa[-1], n == 1)
        question(ana, QZ, 3)
        d.cliquer(ana, "#quiz-abandonner")
        lien = defier(ana, "Ana", "#quiz-bilan")
        relever(bob, lien)
        qb = [question(bob, QZ, 1)]
        repondre(bob, QZ, qb[0], True)
        qb.append(question(bob, QZ, 2))
        cles = ("cible", "forme", "texte", "choix")
        verifier("le même quiz, choix compris", [[q.get(k) for k in cles] for q in qa] == [[q.get(k) for k in cles] for q in qb])
        bob.goto("about:blank")
        bob.goto(lien)
        d.attendre_visible(bob, "#defi-panneau .defi-bilan", 30)
        l = lignes(bob, "#defi-panneau")
        verifier("page fermée en pleine partie : l'essai compte", any("Bob" in x or "Toi" in x for x in l) and all("1/20" in x for x in l), str(l))

        # 5. Des données à charger avant de comparer les questions : l'île, les drapeaux.
        for serie, sujet in (("reunion", "communes"), ("Europe", "drapeaux")):
            d.jouer_partie(ana, "sansfaute", serie, sujet)
            q = question(ana, CH, 1)
            repondre(ana, CH, q, False)
            relever(bob, defier(ana, "Ana", "#chrono-bilan"))
            verifier(f"{sujet} : la même première question", question(bob, CH, 1)["cible"] == q["cible"], q["cible"])

        bob.goto("about:blank")
        bob.goto(lien[: lien.index("#") + 20])
        d.attendre_visible(bob, "#defi-refus", 30)
        verifier("un lien coupé se dit", "incomplet" in d.texte(bob, "#defi-refus"))
        for nom, p in (("téléphone", ana), ("PC", bob)):
            verifier(f"aucune exception ({nom})", not p.erreurs, str(p.erreurs[:2]))
    print("défi :", "OK" if not defauts else "KO : " + ", ".join(defauts))
    return 1 if defauts else 0


if __name__ == "__main__":
    sys.exit(main())
