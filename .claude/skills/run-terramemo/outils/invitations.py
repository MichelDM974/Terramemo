#!/usr/bin/env python3
"""Les invitations à une partie en direct (#9, lot 5) entre deux chromium, sur
les émulateurs : deux comptes qui ne sont pas amis ; invitation par pseudo reçue
sans connexion ouverte (relue chaque minute), ignorée, annulée, suivie ; « amis
seulement » et blocage muets ; retenue pendant une partie. ~2 min.

    npx firebase emulators:start --only auth,firestore,database --project terramemo-geo
    npx vite --port 8070 --strictPort --host 127.0.0.1
    python3 .claude/skills/run-terramemo/outils/invitations.py [--url http://127.0.0.1:8070] [--sortie DOSSIER]
"""
import argparse
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import amis as m  # noqa: E402

d, verifier, base, jusqua = m.d, m.verifier, m.base, m.jusqua
BANDEAU = "#bandeau-invitation"


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--url", default="http://127.0.0.1:8070")
    a.add_argument("--sortie", default="/tmp/terramemo-invitations")
    a = a.parse_args()
    sortie = pathlib.Path(a.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    url = f"{a.url}/?emulateurs&mesures=0"
    suffixe = str(int(time.time()) % 100000)
    ANA, BOB = f"Ana{suffixe}", f"Bob{suffixe}"
    with d.Session("local") as sa, d.Session("local") as sb:
        ana, bob = sa.page, sb.page
        ana.emuler(d.PC, False)
        bob.emuler(d.TELEPHONE, True)
        for s, nom in ((sa, ANA), (sb, BOB)):
            s.passer_accueil(a.url)
            m.compte(s.page, url, nom)
            m.choisir_pseudo(s.page, nom)

        def ouvrir(p, ancre):
            """Une vraie ouverture : la relecture des invitations part tout de suite."""
            p.goto("about:blank")
            p.goto(url + ancre)

        def salle():
            ana.js('location.hash = "#direct"')
            d.attendre_visible(ana, "#direct-creer", 20)
            d.cliquer(ana, "#direct-creer")
            d.attendre_visible(ana, "#inviter-pseudo", 30)
            return ana.js("location.hash").split("/")[1]

        def inviter():
            ana.js(f"document.getElementById('inviter-pseudo').value = {json.dumps(BOB.upper())}")
            d.cliquer(ana, "#inviter-ok")
            jusqua([ana], lambda: f"Invitation envoyée à {BOB}" in d.texte(ana, "#inviter-avis"), "invitation envoyée")

        def recue(uid):
            return bool((base("invitations") or {}).get(uid))

        code = salle()
        ouvrir(bob, "#carte")
        bob.attendre_carte()
        bob.pause(3000)
        uid = {n: u for u, n in base("noms").items()}
        inviter()
        # Bob n'a jamais posé son nom dans la base des amis : son uid, par ce qu'Ana lui a envoyé.
        uid[ANA] = uid.get(ANA) or {n: u for u, n in base("noms").items()}[ANA]
        uid[BOB] = next(iter(base("invitees")[uid[ANA]]))
        ana.capture(sortie / "1-salon-pc.png")
        t = time.monotonic()
        jusqua([bob], lambda: d.visible(bob, BANDEAU), "le bandeau sans connexion ouverte", 75)
        verifier("bandeau reçu en une minute au plus, sans recharger", ANA in d.texte(bob, BANDEAU), f"{time.monotonic() - t:.0f} s")
        verifier("sans ami, aucune présence, donc aucune connexion", uid[BOB] not in (base("presence") or {}))
        bob.capture(sortie / "2-bandeau-tel.png")
        verifier("rien ne déborde", bob.js("document.documentElement.scrollWidth - innerWidth") <= 0)
        d.cliquer(bob, "#invitation-ignorer")
        jusqua([bob], lambda: not recue(uid[BOB]), "ignorée : retirée de la base")
        verifier("ignorée : l'expéditeur la voit toujours envoyée", "invitation envoyée" in d.texte(ana, "#inviter-liste"))

        # Annulée, puis renvoyée ; l'écran « Amis » la montre, sans bandeau par-dessus.
        d.cliquer(ana, "#inviter-liste [data-geste=annuler]")
        jusqua([ana], lambda: "invitation envoyée" not in d.texte(ana, "#inviter-liste"), "annulée")
        inviter()
        bob.js('location.hash = "#amis"')
        jusqua([bob], lambda: d.visible(bob, "#amis-invitations"), "l'invitation dans l'écran Amis")
        verifier("pas de bandeau sur l'écran « Amis »", not d.visible(bob, BANDEAU))
        bob.capture(sortie / "3-amis-tel.png")

        # « Amis seulement » : ce qui était là part, rien n'arrive plus, et l'expéditeur n'en sait rien.
        d.cliquer(bob, "#amis-seulement")
        jusqua([bob], lambda: not recue(uid[BOB]), "« amis seulement » retire l'invitation d'un inconnu")
        inviter()
        verifier("« amis seulement » : dite envoyée, jamais arrivée", not recue(uid[BOB]))
        bob.capture(sortie / "4-seulement-tel.png")
        d.cliquer(bob, "#amis-seulement")
        jusqua([bob], lambda: uid[BOB] not in (base("reglages") or {}), "réglage retiré")

        # Suivie depuis l'écran « Amis ».
        inviter()
        jusqua([bob], lambda: d.visible(bob, "[data-geste=rejoindre]"), "l'invitation revient")
        d.cliquer(bob, "[data-geste=rejoindre]")
        jusqua([ana, bob], lambda: BOB in d.texte(ana, ".direct-joueurs"), "Bob dans la salle", 40)
        verifier("rejointe : l'invitation est partie", not recue(uid[BOB]) and code in bob.js("location.hash"))
        verifier("un joueur entré n'est plus dans « invitation envoyée »", "invitation envoyée" not in d.texte(ana, "#inviter-liste"))
        d.cliquer(bob, "#direct-panneau .croix")

        # Pendant une partie, retenue ; montrée à sa fin.
        inviter()
        ouvrir(bob, "#carte")
        jusqua([bob], lambda: d.visible(bob, BANDEAU), "le bandeau à l'ouverture", 30)
        bob.js("document.getElementById('barre-quiz').hidden = false")
        jusqua([bob], lambda: not d.visible(bob, BANDEAU), "retenu pendant une partie")
        bob.js("document.getElementById('barre-quiz').hidden = true")
        jusqua([bob], lambda: d.visible(bob, BANDEAU), "montré à la fin de la partie")
        d.cliquer(bob, "#invitation-rejoindre")
        jusqua([ana, bob], lambda: BOB in d.texte(ana, ".direct-joueurs"), "Bob entre par le bandeau", 40)
        verifier("suivie par le bandeau", not d.visible(bob, BANDEAU))
        d.cliquer(bob, "#direct-panneau .croix")

        # Quitter la salle retire ce qu'on a envoyé.
        inviter()
        verifier("arrivée", recue(uid[BOB]))
        d.cliquer(ana, "#direct-panneau .croix")
        jusqua([ana], lambda: not recue(uid[BOB]) and not (base("invitees") or {}).get(uid[ANA]), "salle quittée : invitations retirées")
        verifier("salle quittée : invitations retirées des deux côtés", True)

        # Bloqué : muet.
        base(f"blocages/{uid[BOB]}", {uid[ANA]: ANA})
        salle()
        inviter()
        verifier("bloqué : dite envoyée, jamais arrivée", not recue(uid[BOB]))
        for nom, p in (("PC", ana), ("téléphone", bob)):
            verifier(f"aucune exception ({nom})", not p.erreurs, str(p.erreurs[:2]))
    print("invitations :", "OK" if not m.defauts else "KO : " + ", ".join(m.defauts))
    return 1 if m.defauts else 0


if __name__ == "__main__":
    sys.exit(main())
