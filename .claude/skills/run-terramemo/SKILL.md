---
name: run-terramemo
description: Lancer, piloter, photographier et MESURER Terramemo (site TypeScript + Vite et APK Capacitor, carte du monde en Canvas 2D par défaut, en WebGL ou en SVG). À utiliser pour servir le site, vérifier qu'un changement marche dans un vrai navigateur, prendre des captures des vues, rejouer gestes et touchers et mesurer chargement, saccades et latence (chromium du PC, Chrome du téléphone ou APK par adb), construire et installer l'APK, déployer sur Firebase Hosting.
---

# Lancer, piloter et mesurer Terramemo

Site statique TypeScript + Vite sans framework (`src/`, carte d3-geo : la
carte qui tourne en Canvas 2D (rendu `canvas`, **celui par défaut**,
décision « Rendu par défaut » du 06/11) ou en WebGL2 (rendu `webgl`) ; SVG
en rendus `g` et `css` ; tous au choix dans ⚙ avec `?outils` ; l'île toujours en SVG),
emballé en APK par Capacitor (`android/`). **Pas de serveur à soi** : le
stockage est dans le navigateur (profil jetable du chromium du driver ;
sur le téléphone, `mesurer` vide les caches de l'origine mesurée, jamais
le journal ni le compte, cf. « Première visite »), sauf les **classements du Chrono** : Firestore et
Auth anonyme de Firebase (`src/epreuve/classement.ts`, règles
`firestore.rules`), chargés seulement à l'ouverture d'un classement. Le
driver (`ui`) y lit les vrais classements sans publier ni créer de
compte ; pour publier, les émulateurs (ci-dessous). Tout passe par
`.claude/skills/run-terramemo/driver.py` (Python stdlib seule) ; chemins
relatifs à `Terramemo/`. Contrat de la page avec le pilote :
`window.terramemo` (`src/main.ts`, `src/mesure/rapport.ts`).

## Prérequis

- `node_modules/` (`npm ci`), Node de `.nvmrc`.
- Le navigateur de `~/.cache/ms-playwright` : le plus récent
  `chromium_headless_shell-*` (chrome-headless-shell, celui qui mesure
  juste), à défaut `chromium-*` ; tri sur le numéro du dossier.
  `--binaire chromium|shell|<chemin>` sur smoke, ui et mesurer. Pas besoin
  d'installer playwright.
- Téléphone et APK : `~/Android/Sdk` (adb dans `platform-tools/`), JDK 21
  (`/usr/lib/jvm/java-21-openjdk-amd64`).

## Chemin agent

```bash
python3 .claude/skills/run-terramemo/driver.py serve              # vite (dev) sur 8060, au premier plan
python3 .claude/skills/run-terramemo/driver.py serve --preview    # build hors de dist/ puis vite preview sur 8060
python3 .claude/skills/run-terramemo/driver.py serve --lan        # aussi sur le réseau local (0.0.0.0)
python3 .claude/skills/run-terramemo/driver.py smoke              # page, /geo/*.json, carte peinte (canvas, SVG), shaders webgl compilés ; code ≠ 0 au moindre échec
python3 .claude/skills/run-terramemo/driver.py ui                 # captures téléphone (384×832, DPR 2.8125, toucher émulé)
python3 .claude/skills/run-terramemo/driver.py ui --width 1280    # captures PC (souris)
python3 .claude/skills/run-terramemo/driver.py ui --rendu webgl   # carte du monde en webgl (logiciel=1), ou g, css (défaut : canvas, celui de la page)
python3 .claude/skills/run-terramemo/driver.py seance             # la séance du J1a seule (ui_seance), sur un journal vide
python3 .claude/skills/run-terramemo/driver.py accueil            # l'écran de connexion de la première ouverture seul (ui_accueil), la carte d'abord
python3 .claude/skills/run-terramemo/driver.py drapeaux           # le sujet Drapeaux seul (ui_drapeaux, aussi dans ui), profil neuf, l'écran de connexion passé en invité
python3 .claude/skills/run-terramemo/driver.py silhouettes        # le sujet Silhouettes (J4, lot 1) seul, ouvert le 26/12/2026 ; Jouer à 360 px, puis --width (384 par défaut, 1280 : PC)
python3 .claude/skills/run-terramemo/driver.py villes             # le sujet Villes (J4, lot 4b) seul, profil neuf ; --width (384 par défaut, 1280 : PC), --rendu
python3 .claude/skills/run-terramemo/driver.py voisins            # le sujet Voisins (J4, lot 2) seul, profil neuf : Jouer à 360 px (grille des sujets ; neuf tuiles avec ?silhouettes au serveur de développement), puis --width (384 par défaut, 1280 : PC)
python3 .claude/skills/run-terramemo/driver.py grandeurs          # Habitants et Superficies (J4, lot 3) seuls, profil neuf : Jouer et le curseur à 360 px, puis --width (384 par défaut, 1280 : PC) : Trouver, Reconnaître, Chypre, un Chrono, Apprendre, le journal
python3 .claude/skills/run-terramemo/driver.py mers               # le sujet Océans et mers seul (ui_mers puis ses épreuves, ui_epreuves_mers, aussi dans ui), profil neuf, l'écran de connexion passé en invité
python3 .claude/skills/run-terramemo/driver.py quiz               # le quiz général seul (ui_quiz, aussi dans ui, #26), profil neuf, l'écran de connexion passé en invité
python3 .claude/skills/run-terramemo/driver.py fiche              # la fiche d'un lieu seule (ui_fiche, aussi dans ui, #34) ; --width 1280 en PC ; --cible chrome|webview : le scénario de mesure seul (10 fiches, 10 voisins, chaque gel ≥ 46 ms avec sa cause), sur le téléphone
python3 .claude/skills/run-terramemo/driver.py lignes             # les lignes de repère seules (ui_lignes, aussi dans ui, #11), profil neuf ; --rendu webgl|g|css pour les autres rendus
```

- `serve` en arrière-plan, puis les autres. `--preview` construit dans
  `/tmp/terramemo-preview` (`--sortie`), jamais dans `dist/` (celui de
  l'APK et de Firebase). **Pour mesurer, toujours `--preview`** : le
  serveur de dev sert des modules non groupés, son chargement ne dit rien
  du site (smoke et mesurer le signalent).
- `smoke` : `[ok ]`/`[KO ]` par vérification (HTTP 200 et JSON valide des
  cinq fichiers de `/geo/`, des quatre de `/geo/reunion/`, des deux des
  capitales, `capitales.json` et `capitales.fr.json`, et du manifeste des
  drapeaux `drapeaux.json` (197 lignes au moins, chacune avec son drapeau
  montré `d[0]`), des deux du quiz, `notoriete.json` (version 1, ses
  quatre sections) et `drapeaux-proches.json` ; un drapeau servi, celui de la France
  (`/geo/drapeaux/<sha8>.svg`, un SVG sans `flag-icons`, son
  `Cache-Control` affiché : immuable une fois hébergé),
  `body[data-pret="1"]`, **rendu par défaut `canvas`** (`#carte[data-rendu]`)
  et son dessin complet (plus de 150 parties tracées, `terramemo.carte.dessin()`),
  **rien de `/geo/reunion/`, de `/geo/capitales*`, de `/geo/drapeaux*`, de
  `/geo/mers*` ni des données du quiz (`notoriete.json`,
  `drapeaux-proches.json`) chargé au premier affichage** (après `pret` et `repos`, décision
  « Hébergement »), nombre de `path.pays` en
  `?rendu=css` (les rendus SVG), rendu webgl, aucune exception JS ni requête
  en échec, puis le **service worker** (« Service worker » plus bas) :
  enregistré, actif, maître de la page, un seul cache `terramemo-*` d'au
  moins 8 fichiers, puis le site **rechargé réseau coupé** (page et service
  worker, `Network.emulateNetworkConditions` ; une sonde avec paramètres doit
  échouer) jusqu'à la carte complète, sans exception JS ; en développement,
  aucun service worker), puis `smoke : OK`.
  Le rendu webgl (`?rendu=webgl&logiciel=1`) doit finir en `data-relais="webgl"` :
  **seule vérification où le vrai compilateur voit les shaders** (`npm test`
  les traduit en JS, un shader refusé par le pilote y passerait) ; un refus
  y sort en `[KO ]` avec le journal du compilateur (sinon la carte retombe
  sans bruit sur le Canvas 2D). Smoke après tout changement de shader.
- `ui` écrit `1-carte`, `1b-zoom` (`ui_zoom`, #23 : sur PC, +, +, − à la
  vraie souris puis les touches + et −, zoom attendu 1 → 2 → 4 → 2 → 4 → 2,
  « toute la carte » ramène à 1 ; cachés dans Jouer ; sur le téléphone,
  seulement « cachés »), `2-pays-touche` (Suisse), `3-toucher-faux` et
  `4-toucher-juste` (l'Essai J0, lancé depuis ⚙ : `#reglage-essai
  [data-mode=localiser]`), `5-saisie` (« sai » dans le champ réglé),
  `6-reglages` (⚙ avec `?outils` : le rendu, les mesures, l'essai des claviers et
  l'Essai J0, cachés sans ce paramètre), `6b-credits`, `6c-credits-bas` et
  `6d-credits-licences` (#20 : textes des licences dépliés, lus en entier)
  (`ui_credits` : l'écran Crédits par « Crédits et licences » de ⚙, en
  haut puis en bas ; `DÉFAUT` s'il manque une donnée, une bibliothèque,
  la police ou la date de l'IGN, ou si « Retour » ne ramène pas à la
  carte), `7-classe-ams-epreuves` (Jouer ›
  Classé › Pays › Amérique du Sud : les deux épreuves, sans record sur le
  profil neuf), `8-chrono-faux` et `9-chrono-bilan` (l'Amérique du Sud
  jouée jusqu'au bilan, ~25 s, la première réponse fausse : « 11/12 ·
  91 % », le pourcentage tronqué, et « Temps total », sans points) dans `--out`
  (`/tmp/terramemo-captures`), et affiche les textes lus (barre,
  rétroaction, liste de la Saisie, bilan du Chrono). Puis La Réunion et
  Nommer (#15) : `10-reunion` (Toucher → La Réunion : l'île entière, barre
  en bas, mention de l'IGN), `10b-zoom-ile` (`ui_zoom` sur l'île, en SVG), `11-reunion-faux` (Saint-Paul touché pour
  Saint-Denis : « Passer » jusqu'à Saint-Denis, l'ordre étant tiré au
  hasard), `12-nommer-monde` (Nommer, Europe : zone en accent, 4 boutons,
  prise une fois le vol fini : `attendre_fin_vol`, transformation stable ;
  sur le monde, le zoom lent sur la zone, 0,5 + 1,5 s, réglé par `ZONE_MONTREE` de `nommer.ts`),
  `13-nommer-reunion-retro` (mauvais choix rouge, bon vert),
  `14-chrono-reunion` (première question, jauge) ; il vérifie le monde au
  retour (la Carte, `pick` sur la Suisse = CHE).
  Chaque partie se lance par l'arbre de Jouer (décision « Écran Jouer »,
  `jouer_partie(page, mode, serie)` : `#jouer`, puis dans `#jouer-panneau`
  `[data-branche=entrainement|classe]`, `[data-sujet=pays|capitales|drapeaux|mers|communes]`
  (dans cet ordre, D53 b, `SUJETS_ENTRAINEMENT` du pilote ; sous Classé,
  les sujets de `EPREUVES_SUJETS` de `src/epreuve/chrono.ts`, ouverts dès
  leur livraison, sans date, décision « Ouverture des épreuves d'un
  sujet » du 12/11 : `SUJETS_CLASSE` du pilote, les mers comprises depuis
  le lot 3b partie B), `[data-serie=<id>]` (sauf l'île et les mers,
  série unique `mers` : niveau sauté), et `[data-mode=apprendre|localiser|nommer|chrono|sansfaute]`,
  qui lance la partie (plus de `minute` : retiré le 12/11, décision
  « Barème et classements », #30) ; `jouer_jusqua(page, mode, serie, sujet)`
  s'arrête aux exercices, le sujet déduit de la série à défaut). Une
  partie de capitales, de drapeaux ou de mers attend leurs données (capitales, le
  seul manifeste des drapeaux, ou la couche marine lue puis posée sur la
  carte : `avecSujet` : « Chargement… »
  au statut `.jouer-statut`, puis la barre). Plus de départ dans Toucher ni dans les épreuves :
  `#toucher` ou `#chrono` sans partie renvoie à Jouer. Puis l'en-tête
  (décision « En-tête ») : `16-recherche` (« sain » : pays et communes mêlés),
  `17-recherche-pays` (le Vatican à Entrée : vol, anneau),
  `18-recherche-commune` (Saint-Denis au doigt : la carte de l'île, puis
  « Monde » ramène au monde), `19-classement` (🏆 : mes places par épreuve,
  rangées par mode puis par sujet, `.classements-sujet[data-sujet]` et son
  `h4` ; « Retour » à la carte). Lectures du 🏆 (D52 b) : le général et les
  épreuves où l'appareil a un record, plus les places déjà vues
  (`terramemo.classements.vues`, par pseudo) ; le reste par « Chercher mes
  places » (`.classements-chercher[data-sujet]`), sujet par sujet.
  Puis Sans faute (#14) sur l'Amérique du Sud : `20-sansfaute-faux` (deux
  justes, puis une erreur), `21-sansfaute-bilan` (« 2 d'affilée sur N ·
  P % », P tronqué). Plus de captures 22 et 23 : Minute est retiré
  (12/11), ses ids `minute:…` réservés, jamais réutilisés.
  Enfin l'arbre de Jouer (#18), après les épreuves pour en avoir les
  records : `15-jouer` (Entraînement et Classé ; plus de « Rejouer » ici,
  il ne vit qu'au bilan ; `DÉFAUT` si Entraînement n'a pas Pays, Capitales,
  Drapeaux, Océans et mers, Communes dans cet ordre), `15b-classe-sujets` (Pays,
  Capitales, Drapeaux, Communes : pas les mers avant leurs épreuves),
  `15c-classe-pays-series` (Tous les pays puis les six continents),
  `15d-classe-pays-ams-epreuves` (Chrono et Sans faute, jamais Minute,
  leurs records en « justes/total · P % », P tronqué ; les règles ouvertes
  par `#jouer-aide`, sans Minute), `15e-entrainement-communes`
  (Trouver et Reconnaître sur La Réunion, le niveau des séries sauté) ; il
  y vérifie aussi le retour arrière et `#jouer-haut` (« ‹ ») d'un niveau,
  une adresse invalide (`#jouer/classe/pays/Atlantide` → `#jouer/classe/pays`)
  et « × » (`#jouer-fermer`) qui ramène à la carte.
  Puis les « × » (#18, `ui_croix`) : `60-croix-reglages` à
  `65-croix-reconnaitre-bilan` ; chaque écran qui couvre la carte (⚙,
  Saisie, Crédits, Confidentialité, Compte, 🏆 liste et épreuve, bilans de
  Trouver, Reconnaître et des épreuves) a une `.croix` visible de 44 px,
  sous le doigt, sans chevaucher titre ni bouton, et la toucher mène à
  `#carte` (⚙ : la popup se ferme) ; bilans des séances : la « × » seule ;
  Crédits défilés en bas (`61b`) : la « × », collée en haut, reste à portée.
  Hors émulateurs, leur bloc de classement lit la base en ligne : sans
  ses index (`firestore.indexes.json`), « Classement indisponible ».
  Faites après l'île : le premier usage de la recherche demande
  `/geo/reunion/noms.fr.json`, que `10-reunion` veut absent avant son choix.
  `DÉFAUT : …` et code 1 si les boutons de zoom manquent sur PC, se montrent
  sur le téléphone ou dans Jouer, sont couverts ou ne zooment pas comme
  attendu (monde et île), si l'en-tête du téléphone dépasse une ligne (64 px),
  si le champ de recherche fait moins de 140 px ou coupe son texte d'aide,
  si Jouer n'est pas ▶ seul à 360 px et moins (#19 : nom masqué mais lu ;
  `ui --width 320` pour l'exercer) ou perd son nom au-delà,
  s'il reste visible pendant
  une partie ou ne revient pas après, si la recherche ne montre pas le
  Vatican ou Saint-Denis, si l'île sort de l'écran ou passe sous la barre,
  si la mention manque, couvre l'île ou fait deux lignes à 384 px, si la
  zone de Nommer n'est pas au-dessus de sa barre (monde et île), si l'île
  a bougé du zoom 1 ou passe sous la barre de Nommer, si les
  boutons de Nommer n'ont pas un rouge et un vert, si un code INSEE
  (`974xx`) s'affiche, si le monde a changé, si Sans faute n'a
  pas son titre ou son bilan attendu, si le bilan du Chrono n'a pas son
  pourcentage, si ⚙ n'a pas l'Essai J0, si Jouer
  n'a pas ses deux branches, Classé › Pays ses 7 séries dans l'ordre ou la
  série ses 2 épreuves (et leurs records en pourcentage), si Minute s'y
  montre encore, si Communes ne saute pas la série,
  si une série « essai » s'y montre, si le retour arrière, « ‹ », une
  adresse invalide ou « × » mènent ailleurs, si un écran de la liste de
  `ui_croix` n'a pas sa « × » ou si elle ne mène pas à la carte, si `#chrono` ou `#toucher`
  tapés ne mènent pas à Jouer, si « Abandonner » ne ramène pas aux
  exercices de la série avec « Partie abandonnée », si « Autre série » ne
  mène pas aux séries (sur l'île : à ses exercices), si « × » ne ferme pas
  Jouer après l'un d'eux (`ui_jouer_parties`), et si le panneau de Jouer
  déborde (320 px compris), passe 1 100 px ou ne couvre pas la carte
  (12 px de marge, 8 sur le téléphone), a un bouton sans vignette (carte
  ou icône, `vignettes.ts`), un « Rejouer », un bouton sous 48 px (« ‹ » et
  « × » sous 44), un bouton en bleu plein ou un nom coupé au milieu d'un
  mot (`panneau_jouer` ; « Entraînemen / t » à 320 px ne déborde pas : seul
  ce contrôle le voit, `ui --width 320` pour l'exercer). **Regarder les captures.** Les records des épreuves vivent dans
  le `localStorage` : le profil neuf du driver repart sans record.
- Séance du J1a (#2), en dernier dans `ui` (`ui_seance`) ou seule :
  `driver.py seance [--width 384] [--out …]` (profil neuf, journal vide).
  `30-revision-du-jour` (Entraînement : `#jouer-revision`, « 5 nouveaux »),
  `31-apprendre-qcm` (Apprendre sur l'Europe : QCM, `#nommer-connu`),
  `32-apprendre-rappel-cadre` (rappel cadré sur la grappe, zoom ≥ 1,5),
  `33-apprendre-rappel-faux`, `34-apprendre-bilan` ; puis
  `?horloge=1` (le lendemain : **serveur de développement seulement**,
  sauté en `--preview`) : `35-lendemain-revision` (« 11 à revoir · 9
  nouveaux » : 5 pays, 6 communes), `36-carte-retournee` (« Révéler » touché), `37-revision-bilan`
  (arrêtée par « Terminer » au QCM de la grappe suivante). « Je connais
  déjà » au premier QCM, un QCM raté exprès (il revient), le premier rappel
  touché faux (sa reprise en fin de séance), réponses par position
  (`position_visible` : pastille, point d'étiquette, sinon le premier point
  de la partie visible où `pick` le désigne : la Russie cadrée avec
  l'Europe de l'Est), 0,4 s avant chaque toucher, la fin du vol de
  cadrage attendue avant chaque Trouver (`attendre_fin_vol`). Le journal se lit dans
  la page (`COMPTER_JOURNAL` : `count` du magasin `evenements` de
  `terramemo-journal`). `DÉFAUT` si la ligne manque ou n'a pas ses
  comptes, si Apprendre n'est pas en tête des exercices, si le rappel
  n'est pas cadré, si un pays touché à sa position n'est pas juste, s'il
  manque la ligne « Revient dans… » / « À revoir aujourd'hui », si le
  journal n'a pas un événement par réponse (QCM, rappel, reprise, carte
  retournée ; « Je connais déjà » n'en écrit pas), si le bilan n'a pas
  son titre et « Nouveaux » / « Révisions : n/m du premier coup » ou parle
  de points, si le bilan d'Apprendre n'a pas « Autre série », si « Carte » ne mène pas à l'accueil, si la ligne ne dit pas
  « À jour » après la grappe du jour, si la révision ne s'ouvre pas en `#toucher` ou si le retour
  arrière ne revient pas à Entraînement, et si une requête part vers
  Firebase (Firestore, Auth) pendant une séance.
- **Écran de connexion de la première ouverture** (#3, décision « Écran de
  connexion », `src/vues/accueil.ts`) : un panneau par-dessus la carte,
  dès que les comptes se montrent (serveur de dev, `?comptes`, puis
  l'ouverture), tant qu'aucun choix n'est gardé dans la clé
  **`terramemo.accueil`** (`invite` ou `compte`) et que la session ne
  connaît aucun compte. Pendant qu'il est ouvert, l'en-tête et `#app` sont
  `inert`, `body[data-accueil="ouvert"]`, et toute adresse rend la carte
  dessous (`#jouer`, `#compte`, `#toucher`…), sauf `#confidentialite`.
  **Le pilote le passe sans drapeau de plus** : `ui`, `seance`, `synchro`
  et `mesurer` (PC) posent `terramemo.accueil=invite` sur le profil neuf
  avant le premier chargement (`Session.passer_accueil`), comme un joueur
  qui a déjà choisi, **sans pseudo**. Un invité sans pseudo reçoit
  Guest-N au premier score publié (décision « Pseudo d'invité ») ; la
  synchro coupée (`couper_synchro`, posé avant par ces commandes) l'en
  empêche : le pilote ne publie toujours rien au classement. Sur le téléphone (chrome, webview), rien n'est posé (le
  choix est celui de l'utilisateur) et `mesurer` s'arrête si le panneau est
  ouvert (« choisir d'abord sur l'appareil »), de même si la carte de la
  mémoire y est gardée sous « Mers » (pastilles cachées, touchers des
  micro-États sans cible : choisir Pays dans sa légende). Un autre script : la même
  clé avant de charger la page, ou au doigt `#accueil-invite` (le panneau
  se ferme, rien à saisir). Les entrées des comptes sont
  les écrans de la vue Compte, id préfixés : `#accueil-compte-google`,
  `#accueil-compte-vers-connecter`, `#accueil-compte-vers-creer`, puis
  `#accueil-compte-adresse`, `#accueil-compte-mdp`,
  `#accueil-compte-form-connecter`… ; `formulaire_compte` passe toujours
  par `#compte` (choix posé). Une session perdue rouvre le même panneau,
  hors d'une partie (Toucher, épreuves, quiz : par-dessus son bilan, ou à la vue suivante) : accroche
  « Session expirée : reconnecte-toi. », `#accueil-compte-reconnecter`,
  `#accueil-compte-google`, `#accueil-compte-sans-compte` (puis `-ok`),
  `#accueil-compte-effacer` (lien) ; `ui_accueil` ne le passe pas. `ui_accueil`, en fin de `ui` ou seul
  (`driver.py accueil [--width 360]`, avec `69-carte-avant` : la carte, le
  choix posé, pour comparer) retire la clé et le pseudo, recharge (une
  adresse neuve à chaque fois : la même, au fragment près, ne recharge
  pas), et écrit `70-accueil`, `72-accueil-carte` (la Suisse touchée après
  « Continuer en invité »),
  `73-accueil-email` (« Se connecter par e-mail »). `DÉFAUT` si le
  panneau manque, n'est pas `role=dialog`/`aria-modal`, n'a pas le focus,
  laisse l'en-tête ou la carte utilisables (`elementFromPoint` sur Jouer et
  un coin de la carte), déborde, colle au bord ou passe 440 px, a un
  bouton sous 44 px, n'a pas Google au serveur de dev, si `#jouer`,
  `#compte` ou `#classement` le contournent, si la touche + zoome dessous,
  si Confidentialité ne s'ouvre pas par-dessus ou si son « Retour » ne
  ramène pas au panneau, si le choix, l'en-tête rendu ou la carte touchable
  manquent après « Continuer en invité », ou si un pseudo y est posé, si une requête part vers Firebase (Auth, Firestore) pendant
  le chemin de l'invité ou si le SDK y a été demandé ou chargé
  (`terramemo.sdkDemande()`, morceaux `node_modules/…firebase` en dev,
  `assets/index.esm-*` au build : charger() sans utilisateur ne fait aucune
  requête), si le panneau revient au rechargement, si le formulaire
  e-mail n'a pas `email` / `current-password`, ou si le focus n'y va pas au
  champ Adresse puis, après « Annuler », à « Se connecter par e-mail ». À la fin, le choix
  « invite » reposé et le pseudo retiré.
- Le sujet Capitales (lot 1 du J2, #4, `ui_capitales`, avant `ui_seance`,
  sur une page rechargée) : `80-capitales-sujets` (Entraînement : Pays,
  Capitales, Drapeaux, Océans et mers, Communes ; la vignette des capitales en points,
  `.vignette-points`, rangée dans le code), `81-capitales-series` (les 7
  séries des pays, « 54 capitales »), `82-capitales-oceanie-exercices`
  (Apprendre, Trouver, Reconnaître ; toujours rien de `/geo/capitales*`
  chargé), `83-capitales-trouver` (« Pays dont la capitale est : » puis la
  ville, sur deux lignes), `84-capitales-trouver-juste` (« Juste : ville
  (pays) · … » et l'anneau à la ville : `terramemo.carte.anneaux()` ≥ 1),
  l'Océanie jouée jusqu'au bilan ; `85-capitales-reconnaitre` (« Quelle
  est sa capitale ? », quatre capitales), `86-capitales-reconnaitre-faux`
  (une faute, « bonne réponse : ville (pays) »), puis « Terminer » et son
  bilan ; Apprendre sur l'Océanie : `87-capitales-apprendre-conseil` (D39
  b : « Les pays de cette région ne sont pas encore appris : Pays › Océanie
  › Apprendre » avant la première question, `#seance-commencer`),
  `88-capitales-apprendre-qcm`, `89-capitales-apprendre-bilan` (le journal
  ne gagne que des fiches `capitales:`, lues par `FICHES_JOURNAL`) ;
  `90-capitales-recherche` (« La Paz » : « siège du gouvernement
  (Bolivie) ») et `91-capitales-recherche-la-paz` (la Bolivie montrée,
  l'anneau à la ville). `DÉFAUT` si un Qid (`Q\d+`) s'affiche, si
  `capitales*` est chargé au premier affichage ou à l'ouverture de Jouer,
  si une rétroaction juste ne nomme pas le pays, s'il manque l'anneau, le
  conseil ou un bilan, ou si une fiche hors `capitales:` est écrite.
  Comme la Révision du jour d'après n'ouvre que la grappe de pays, sa
  grappe de capitales finie la laisse « À jour » pour `ui_seance`.
- Le sujet Silhouettes (lot 1 du J4, #6, `ui_silhouettes`, pas dans `ui` :
  `driver.py silhouettes`, profil neuf), ouvert le 26/12/2026
  (`src/visibles.ts`, `docs/relectures/silhouettes.md`), au build aussi. `140` à `142` à 360 px (Jouer : les six
  sujets, « 166 silhouettes », « 49 silhouettes », le « ? »), puis à
  `--width` : `143` à `145` Reconnaître (le dessin, aucun zoom avant la
  réponse, une faute : les deux silhouettes nommées), `146` à `148`
  Trouver, `149` à `152` Apprendre (Océanie, journal en `silhouettes:`
  seulement), `153` Chrono ; enfin les durées des dessins (S605,
  `performance.measure` « silhouette:… »). Captures du PC :
  `--width 1280 --out …-pc`.
- Le sujet Villes (lot 4b du J4, #6, `ui_villes`, pas dans `ui` :
  `driver.py villes`, profil neuf ; `--rendu css` et `webgl` : ses points
  dans les trois rendus). Rien de `villes*` au premier affichage. `200` à
  `202` à 360 px (Jouer : « 200 villes », « 29 villes » en Afrique), puis à
  `--width` : `203` à `205` Trouver (Europe cadrée ; juste, « …, à … km » ;
  une faute : la ville la plus proche du doigt, la distance, l'anneau),
  `206` et `207` Reconnaître, `208` à `210` Apprendre (Océanie, journal en
  `villes:` seulement), `211` Chrono, `212` à `214` la carte de la mémoire
  (un point par ville, sans pastilles) et le coût de ses points par image
  de zoom (`dessin().dessus_ms`, 0,2 ms mesurés le 26/12/2026, 4 au plus),
  `215` la recherche « mumb » (Bombay). `DÉFAUT` si un Qid s'affiche.
- Le sujet Voisins (lot 2 du J4, #6, `ui_voisins`, pas dans `ui` :
  `driver.py voisins`, profil neuf). `160` à `164` à 360 px : Jouer, les
  sujets en grille à deux colonnes (décision « Écran Jouer » du 28/11),
  Voisins après Drapeaux, « 156 pays », ses séries sans l'Océanie
  (« 48 pays » en Afrique), le « ? » (ce qui ne compte pas ; sous Classé,
  « 4 s plus 2 s par voisin ») ; `164` : avec `?silhouettes` (serveur de
  développement seul), neuf tuiles, Communes sur toute la largeur. Puis à
  `--width` : `165` la grille à cette largeur, `166` à `170` Trouver
  (« Touche les N voisins de : … », un voisin juste et compté, le pays
  lui-même qui ne compte pas, une faute qui montre les manqués cernés,
  « Voir », le bilan « n sur N, puis … »), `171` et `172` Reconnaître (la
  liste écrite, aucun QCM), `173` à `175` Apprendre (Europe, journal en
  `voisins:` seulement), `176` Chrono (la question, ses voisins touchés).
  Captures du PC : `--width 1280 --out …-pc`.
- Les Habitants et les Superficies (lot 3 du J4, #6, `ui_grandeurs`, pas
  dans `ui` : `driver.py grandeurs`, profil neuf ; rien de curseur*,
  grandeurs* ni fiches-monde.json au premier affichage). `180` à `183` à
  360 px : Jouer (huit tuiles, Habitants et Superficies après Voisins, leur
  icône, « 195 pays » ; `183` avec `?silhouettes`, serveur de développement
  seul : neuf tuiles, Communes sur toute la largeur), le « ? » (le curseur,
  ×1,5 ; le tracé pour les superficies ; sous Classé, « au curseur »), le
  curseur dans la barre (rien ne déborde, − et + et « Valider » de 44 px).
  Puis à `--width` : `184` la grille, `185` à `189` Trouver (« Combien
  d'habitants : … », « Voir » caché, départ à 450 000 habitants, un glissé
  du doigt ou de la souris, → du clavier, + et − à ×1,1, une réponse juste
  puis une fausse, « … fois trop : faux », le bilan qui dit la valeur
  répondue), `190` et `191` Reconnaître (« Lequel compte environ », la
  valeur dans la barre, aucun zoom avant la réponse), `192` et `193`
  Superficies › Asie sur Chypre (« Passer » jusqu'à elle ; juste à
  6 000 km² « pour le tracé », puis à 10 000 par Wikidata, les deux valeurs
  citées, D616 a), `194` à `196` Classé › Habitants › Amérique du Sud ›
  Chrono joué en entier (la deuxième question fausse : « 11/12 »), `197` à
  `199` Apprendre (le QCM, puis le curseur, jusqu'au bilan) ; enfin le
  journal (`estime` à 2 chiffres sur les fiches localiser seules, rien d'un
  toucher, une valeur fausse jamais écrite « Passer »). Captures du PC :
  `--width 1280 --out /tmp/terramemo-captures-grandeurs-pc`.
- Le sujet Drapeaux (lot 2 du J2, partie B, #4, `ui_drapeaux`, après
  `ui_capitales` et avant `ui_seance`, sur une page rechargée ; seul :
  `driver.py drapeaux`, profil neuf, l'écran de connexion passé en invité
  par `Session.passer_accueil`) : `100-drapeaux-sujets` (Entraînement :
  Pays, Capitales, Drapeaux, Océans et mers, Communes ; l'icône du sujet,
  `.vignette-icone`, D53 a), `101-drapeaux-series` (les 7 séries des pays,
  « 54 drapeaux »), `102-drapeaux-afrique-exercices` (Apprendre, Trouver,
  Reconnaître ; le « ? », `#jouer-aide`, dit les exercices visuels ;
  toujours rien de `/geo/drapeaux*` chargé ; Drapeaux sous Classé
  aussi) ; Trouver sur l'Amérique du Sud jusqu'au
  bilan : `103-drapeaux-trouver` (« Pays de ce drapeau : » et l'image
  `img.drapeau`, alt « Drapeau à reconnaître », sans `title`,
  `draggable="false"`, adresse `/geo/drapeaux/<sha8>.svg`), le pays
  jamais nommé dans la barre avant la réponse (noms de
  `/geo/noms.fr.json`), `104-drapeaux-trouver-juste` (« Juste : pays ») ;
  Reconnaître sur l'Afrique, **émulé à 375 px de large** sur le
  téléphone (`ETAT_GRILLE_DRAPEAUX`) : `105-drapeaux-reconnaitre-375`
  (« Quel est son drapeau ? », grille 2 × 2 `.nommer-grille-images`,
  boutons `aria-label` « Choix 1 » à « Choix 4 » sans `title` ni texte,
  `img` à alt vide, chargés (`.charge`), de 87 × 66 px liseré compris
  (130 × 98 au-delà de 600 px), dans leur bouton, la barre dans l'écran
  sans défilement horizontal, jamais deux jumeaux, et la zone allumée
  visible au-dessus de la barre, `verifier_cadrage`),
  `106-drapeaux-reconnaitre-faux` (« Faux · bonne réponse : pays · tu
  avais choisi : pays », contour de 3 px en `box-shadow`, fond
  transparent), puis « Terminer » et son bilan ; Apprendre sur l'Amérique
  du Sud : `107-drapeaux-apprendre-conseil` (D39 b, « Pays › Amérique du
  Sud › Apprendre »), `108-drapeaux-apprendre-qcm`,
  `109-drapeaux-apprendre-bilan` (le journal ne gagne que des fiches
  `drapeaux:`) ; `110-drapeaux-memoire` (carte de la mémoire :
  `#legende-sujet` Pays, Capitales, Drapeaux, Mers (`SUJETS_MEMOIRE`) ; Drapeaux choisi, un pays de
  la grappe touché, « Drapeau : vu N fois · revient… » ; Pays remis
  ensuite pour `ui_seance`). `DÉFAUT` à tout écart (pays nommé avant la
  réponse par un texte, un alt, un title ou un aria-label, drapeau non
  chargé ou débordant, fond vert ou rouge, conseil, bilan, fiche hors
  `drapeaux:`). Sa grappe finie laisse la Révision du jour « À jour ».
- Le sujet Océans et mers (lot 3b du J2, partie A, #27, `ui_mers`, après
  `ui_drapeaux` et avant `ui_seance`, sur une page rechargée ; seul :
  `driver.py mers`, profil neuf, l'écran de connexion passé en invité,
  suivi de ses épreuves, `ui_epreuves_mers`) :
  `120-mers-sujets` (Entraînement : Pays, Capitales, Drapeaux, Océans et
  mers, Communes ; « 50 océans et mers » ; la vignette des mers éclairées,
  `.vignette-eaux`, rangée dans le code), `121-mers-exercices` (la série
  unique sautée : Apprendre, Trouver, Reconnaître ; toujours rien de
  `/geo/mers*` chargé ; Classé : `SUJETS_CLASSE`, mers comprises, sans
  rien charger) ;
  l'accueil : le Brésil touché ne charge rien de marin, puis
  `122-mers-accueil-eau` (l'eau touchée au milieu de la carte : le nom de
  la mer, par la couche légère d'abord, `mers-leger.topo.json`,
  `mers.json`, `mers.fr.json`, puis la mer **allumée en bleu**, la couche
  fine `mers.topo.json` posée, choix du 14/11/2026 ; aucune zone teintée) ; `123-mers-recherche` (« Manche » : « bras de mer ») et
  `124-mers-recherche-manche` (la Manche nommée, cadrée par son emprise,
  allumée ; la couche fine chargée) ; Trouver sur les 50 zones
  (`toucher_mer` : le point où `terramemo.carte.noter(id, x, y)` est juste,
  la carte cadrée sur la zone, `zoomerSur`, si elle n'est pas à l'écran ;
  les autres questions passées) : `125-mers-trouver-egee` (« Touche : mer
  Égée », trouvée), `126-mers-trouver-partie` (une partie touchée, la mer
  des Caraïbes pour l'Atlantique… : « Juste : mer des Caraïbes, dans
  l'Atlantique »), `127-mers-trouver-faux` (la mer Noire touchée :
  « Faux : mer Noire, à … du bord »), `128-mers-trouver-bilan` (par les
  noms, jamais un id) ; Reconnaître : `129-mers-reconnaitre` (« Quelle est
  cette mer ? » ou « Quel est cet océan ? », quatre noms de
  `mers.fr.json`, la zone cadrée au-dessus de la barre),
  `130-mers-reconnaitre-faux` (« Faux · bonne réponse : … »), puis
  « Terminer » et son bilan ; Apprendre (la grappe « Océans », sans
  conseil de prérequis) : `131-mers-apprendre-qcm`, `132-mers-apprendre-bilan`
  (« Apprendre · Océans et mers » ; le journal ne gagne que des fiches
  `mers:`) ; `133-mers-memoire` (carte de la mémoire « Mers » : ses zones
  teintées, « n/50 maîtrisées », le carré « Jamais vu » de la légende
  couleur d'eau, `.legende-jamais-mer`, son fond calculé égal à `--mer`,
  le Pacifique touché : « océan Pacifique · Vu N fois · revient… » ; aucune
  pastille, `#carte` `data-disques` et `data-pastilles` à 0 ; Pays remis
  ensuite, le carré de la terre et les disques de nouveau). `DÉFAUT` à tout écart
  (id brut affiché, consigne, rétroaction, bilan, `mers*` chargé au
  premier affichage, à l'ouverture de Jouer ou au toucher d'un pays,
  `mers.topo.json` lu à l'accueil, fiche hors `mers:`). Sa grappe finie
  laisse la Révision du jour « À jour ».
- Les épreuves classées des capitales (lot 1 du J2, partie C,
  `ui_epreuves_capitales`, après `ui_seance`) : sur une page rechargée
  (sans le `?horloge=1` de la séance), au serveur de développement
  comme sur le site construit.
  `92-classe-capitales` (Classé : Pays, Capitales, Drapeaux, Océans et
  mers, Communes),
  `93-classe-capitales-oceanie` (les 7 séries des pays, D37 c ; Océanie :
  Chrono, Sans faute ; fil « Classé › Capitales › Océanie »),
  `94-capitales-chrono` (« Pays dont la capitale est : », une ville, jamais
  un Qid), le Chrono des capitales d'Océanie joué en entier, chaque toucher
  sur le pays demandé (`position_visible(p, cible, "#barre-chrono")`),
  `95-capitales-chrono-bilan` (titre « Chrono · Capitales · Océanie »,
  « 14/14 · 100 % »), le record « 14/14 · 100 % » sous Classé ›
  Capitales › Océanie, puis
  `96-classements-capitales` (🏆 : Pays, Capitales, Drapeaux, Océans et
  mers, Communes en `h4`, `H4_CLASSEMENTS` du pilote, la
  ligne `[data-epreuve="chrono:capitales:Oceania"]` « Océanie », la série
  seule sous son sujet). Invité sans pseudo : rien n'est publié. `DÉFAUT` à tout
  écart.
- Les épreuves classées des drapeaux (lot 2 du J2, partie C,
  `ui_epreuves_drapeaux`, juste après `ui_epreuves_capitales`) : sur une page
  rechargée, `111-classe-drapeaux` (Classé : Pays, Capitales, Drapeaux,
  Océans et mers, Communes), `112-classe-drapeaux-oceanie` (les 7 séries des pays ;
  Océanie : Chrono, Sans faute ; fil « Classé › Drapeaux › Océanie » ; le
  « ? » dit les règles et les exercices visuels, jamais Minute),
  `113-drapeaux-chrono` (« Pays de ce drapeau : » et l'image, alt
  « Drapeau à reconnaître », sans `title`, le drapeau montré `d[0]` du
  manifeste, le même pour tous ; le pays jamais nommé dans la barre ni ses
  attributs avant la réponse), le Chrono des drapeaux d'Océanie joué en
  entier (14 questions), chaque toucher sur le pays demandé une fois le
  drapeau décodé (le temps d'une question attend son drapeau, 3 s au
  plus : `ATTENTE_IMAGE_MS` de `src/vues/chrono.ts`), à partir de la 2e
  question chaque drapeau déjà chargé à sa pose (la partie est préchargée
  au départ, `prechargerPartieSujet`), « Juste … · pays » ;
  `114-drapeaux-chrono-bilan` (titre « Chrono · Drapeaux · Océanie »,
  « 14/14 · 100 % », le classement `chrono:drapeaux:Oceania`), le record
  « 14/14 · 100 % » sous Classé › Drapeaux › Océanie, puis `115-classements-drapeaux` (🏆 :
  Pays, Capitales, Drapeaux, Océans et mers, Communes en `h4`, la ligne
  `[data-epreuve="chrono:drapeaux:Oceania"]` « Océanie »).
  Invité sans pseudo : rien n'est publié. `DÉFAUT` à tout écart.
- Les épreuves classées des mers (lot 3b du J2, partie B, #27,
  `ui_epreuves_mers`, juste après `ui_epreuves_drapeaux` ; aussi dans
  `driver.py mers`, après `ui_mers`) : sur une page rechargée,
  `134-classe-mers` (Classé : Pays, Capitales, Drapeaux, Océans et mers,
  Communes ; « 50 océans et mers »), `135-classe-mers-exercices` (la
  série unique sautée, `#jouer/classe/mers/mers` ; Chrono, Sans faute ;
  fil « Classé › Océans et mers › Océans et mers » ; le « ? » dit les
  règles, sans Minute ni exercices visuels ; rien de `/geo/mers*` avant
  le choix d'une épreuve) ; un **Sans faute des mers joué jusqu'à sa
  fin** : la couche fine chargée et posée avant le départ (`avecSujet`),
  « Touche : » et le nom, jamais l'id ; à chaque question posée, la vue
  (`transfo()`) est celle du dernier toucher du pilote (l'appli ne cadre
  jamais la mer demandée, ce serait donner la réponse ; seul
  `toucher_mer(p, id, "#barre-chrono")` zoome pour toucher) ; quatre
  justes, dont une partie si elle vient (`136-mers-sansfaute-partie` :
  « Juste : mer des Caraïbes, dans l'Atlantique »…), puis la mer Noire
  touchée pour une autre mer (la carte cadrée sur elle, `zoomerSur`, pour
  qu'une petite voisine n'ait pas son halo de 12 px ; jamais pour la mer
  Noire, l'Azov, la Méditerranée, l'Atlantique ou l'Égée) : « Faux : mer
  Noire, à … du bord », la partie finie ; `137-mers-sansfaute-bilan`
  (titre « Sans faute · Océans et mers », « 4 d'affilée sur 50 », le raté
  « … → mer Noire », le classement `sansfaute:mers:mers`), le record
  « 4/50 » sous Classé › Océans et mers, puis `138-classements-mers` (🏆 :
  `H4_CLASSEMENTS` en `h4`, les lignes `chrono:mers:mers` et
  `[data-epreuve="sansfaute:mers:mers"]` « Océans et mers », la série au
  nom de son sujet, jamais « Océans et mers · … »). Invité sans pseudo :
  rien n'est publié. `DÉFAUT` à tout écart.
- La fiche d'un lieu (#34, lot F1, `ui_fiche`, avant `ui_accueil` ;
  aussi seule, `driver.py fiche`) : sur une page rechargée, rien de
  `fiches-monde*.json`, de `/photos/` ni du morceau de la fiche au premier
  affichage (le `smoke` aussi) ; le Japon touché : « Tokyo » et le chevron,
  les deux fichiers lus à ce toucher, la hauteur de la barre inchangée à
  leur arrivée, la barre la plus haute des 258 noms dite
  (`150-fiche-barre`) ; la barre touchée : la fiche (titre, focus au titre,
  une entrée d'historique sur `#carte`, barre inerte en place, voile, zoom
  caché, capitale et drapeau ; `151-fiche-japon`) ; `history.back()` la
  ferme sans quitter la carte ; au doigt, la barre glissée vers le haut
  l'ouvre, la tête glissée vers le bas la ferme ; l'Espagne, ses voisins
  (jouables par ordre alphabétique, puis Gibraltar), la France
  (`152-fiche-voisin`, « ‹ », rang 2), « ‹ », le Portugal, « × » (une
  seule remontée) ; ⚙ puis le voile (la popup seule), le voile ; ⚙ puis
  Échap (la popup seule), Échap ; 🏆 ouvert depuis une fiche, puis sa
  « × » (la carte seule, sans fiche ni entrée de fiche) ; le Groenland (`153-fiche-territoire`) et l'Antarctique ; une mer
  (lot F4 : `158-fiche-mer`, `159-fiche-ocean`) ; lot F5 : Saint-Denis par la
  recherche (`reunion/fiches*.json` lus à ce moment seulement, « 156 000
  hab. » et le chevron, `154-fiche-ile`), Saint-Pierre touché sur l'île et
  sa fiche (habitants de 2023, superficie, CIVIS, cinq voisines, sous la
  mention de l'IGN, `160-fiche-commune`), Le Tampon touché dans la fiche
  (l'île gardée, « ‹ », `161-fiche-commune-voisine`), « ‹ », « × » ; la recherche
  qui ferme la fiche ; lot F8 : la carte de situation de chaque fiche
  (`verifier_situation` : posée dans la tête, 96 × 64 ou 120 × 80 au-delà
  de 700 px, sans chevaucher « × », « ‹ », le drapeau ni le titre, la tête
  qui ne saute pas, sa région et son anneau ; l'état `data-etat` attendu,
  jamais une durée), le Japon (`177-situation-japon`), le titre le plus
  long (Saint-Vincent-et-les-Grenadines, son anneau, `178-…-titre-long`),
  la Russie dans le monde (`179-situation-russie`) ; puis, sur une page
  rechargée (la carte de situation sans rien de gardé), le scénario de
  mesure de l'étude (§ 6.4 : 10 fiches ouvertes et fermées, 10 voisins qui
  font voler la carte, de l'Espagne à la France, au Brésil, en Amérique du
  Sud puis au Nicaragua, les images de la page par
  `requestAnimationFrame` : à-coups ≥ 25 ms, gels ≥ 46 ms ; le nombre de
  gels et la cause de chacun : les tranches `situation:…` de la carte de
  situation qui le recouvrent, sinon le script le plus long des Long
  Animation Frames, sinon le rendu ; un gel dû à la carte de situation est
  un `DÉFAUT` même sur le PC), indicatif sur
  le PC : le verdict est celui de l'A37 (`driver.py fiche --cible
  chrome|webview --serie <n°>`, puis `touchers_reels.py` pour le toucher) ;
  enfin, lot F6 (`ui_fiche_bilan`) : une partie de Trouver (Amérique du Sud)
  avec une erreur, « Terminer » ; au bilan, l'erreur est un bouton de 44 px
  au moins, dans le bilan, chevron à droite, nommé « Fiche : … »
  (`162-bilan-lignes`) ; touchée : la carte, le lieu, sa fiche, « ‹ » nommé
  « Retour au bilan » (`163-bilan-fiche`) ; un voisin (`164-bilan-voisin`),
  « ‹ », puis « ‹ Retour au bilan » : le bilan, le focus à la ligne
  (`165-bilan-retour`) ; « × » : la carte, puis le retour du navigateur rend
  le bilan ; l'île de même (`166-bilan-ile`, `167-bilan-ile-fiche`) ;
  lot F7 (`ui_fiche_apprendre`, sur le journal du profil : neuf avec
  `driver.py fiche`) : la fiche de Maurice par la recherche, « Apprendre ce
  lieu » et « avec N pays voisins » (`170-apprendre-maurice`), la séance sur
  sa grappe (`171-…-qcm`), « Apprendre · Afrique » au bilan et des fiches
  `pays:` d'Afrique seules (`172-…-bilan`), le retour rouvre sa fiche sans
  bouton (`173-…-apprise`) ; le Nigeria, grappe du jour prise : « Retenir ce
  lieu » (`174-apprendre-retenir`), « Noté » et « Annuler »
  (`175-apprendre-retenu`, rien au journal) ; le lendemain
  (`?horloge=1` : **serveur de développement seulement**, sauté sinon) le
  bouton revient avec « Noté » (`176-apprendre-lendemain`), Maurice sans
  bouton ; « Annuler » efface la clé. Avec `ui` (journal pas neuf), la
  séance est sautée et Maurice sert au lieu retenu.
  `DÉFAUT` à tout écart. Sur le téléphone, le scénario juge (critère de
  saccade : un `DÉFAUT` par gel ≥ 46 ms, et au-delà de 3 à-coups/s) et date
  chaque gel par le geste qui le précède (« gel de 50 ms : voisin FRA
  touché +535 ms ») ; il s'arrête si l'écran de connexion couvre la carte
  (le choix est à l'utilisateur, à passer à la main : le Chrome de l'A37 ne
  l'avait jamais passé le 16/11). Relevé du 17/11 : `docs/mesures/fiche/`.
- Le quiz général (lot 4b du J2, #26, `ui_quiz`, juste après
  `ui_epreuves_mers` ; aussi seul, `driver.py quiz`) : sur une page
  rechargée, rien de `notoriete.json` ni de `drapeaux-proches.json` au
  premier affichage ni à l'ouverture de Jouer ; `16-quiz-racine` (trois
  tuiles : `[data-racine="quiz"]` pleine largeur, `jouer-large`, puis
  `[data-branche]` Entraînement et Classé), `16-quiz-difficultes`
  (`#jouer/quiz`, `[data-difficulte]` facile, moyen, difficile, expert,
  fil « Quiz général », le « ? » des règles) ; Facile : ses données lues
  au choix (les deux fichiers, une fois), la barre `#barre-quiz`, « 1 /
  20 » (`16-quiz-question`) ; 20 QCM joués par le pilote (le bouton
  `.nommer-choix` dont `data-id` est la cible, `.essai-consigne
  [data-cible]`), la troisième fausse (`16-quiz-faux` : sa correction
  attend le toucher, `DÉFAUT` si la question change seule en 1,6 s ou
  sans « Continuer ») ; `16-quiz-bilan`
  (`#quiz-bilan` : « Quiz général · Facile », « 19/20 · 95 % », « Temps
  total », « Premier record pour cette difficulté. », un raté, l'adresse
  `#quiz`) ; `#quiz-rejouer` puis `#quiz-abandonner` dès la première
  question (D55 a : elle compte ; `16-quiz-abandon` : « Partie abandonnée
  à la question 1 », « 0/20 · 0 % », « Record à battre : 19/20 · 95 % ») ;
  `#quiz-autre` : `#jouer/quiz`, le record « 19/20 · 95 % » sur Facile,
  marqué (`16-quiz-record`) ; le retour arrière ramène à la racine de
  Jouer, « × » à la carte. Invité sans pseudo : rien n'est publié.
  `DÉFAUT` à tout écart. Le moyen et au-delà (touchers, drapeaux à
  attendre) : `tests/quiz-vue.test.ts`, et l'A37 pour les délais (S31).
  Piège : dès sa première question montrée, la partie en cours est
  gardée (`terramemo.quiz.en_cours` du `localStorage`) et compte au
  démarrage suivant si la page se recharge avant son bilan (D55 a :
  `reprendrePartieInterrompue`), et l'accueil le dit sous « Touche un
  pays » (« La partie du quiz laissée en cours (Moyen) a compté :
  1/20 · 5 %. »). Un passage qui recharge la page en pleine partie y
  trouve donc un record de plus, et cet avis dans `#barre-carte`.
- `ui_jouer` (captures 15) passe aussi par Classé › Océans et mers : la
  série sautée (`#jouer/classe/mers/mers`, Chrono et Sans faute), le
  retour arrière ramène aux sujets (aucune entrée pour le niveau sauté).
- Carte de la mémoire et communes (#2, `ui_memoire`, `ui_apprendre_reunion`,
  dans `ui_seance`) : `38-accueil-memoire` (l'accueil après Apprendre :
  légende `#legende-memoire` « Jamais vu · faible → maîtrisé · N/195
  maîtrisés », pays appris teintés), `39-accueil-pays-vu` (un pays de la
  grappe touché : « Vu N fois · revient dans N j » ; à deux sujets jouables
  sur le monde, depuis le lot 1, « Pays : vu N fois · revient dans N j ·
  Capitale : jamais vue », et le choix du sujet `#legende-sujet` en tête de
  la légende), le réglage de ⚙
  (`#reglage-memoire`) coupé puis remis, `40-partie-sans-teinte` (Trouver
  sur l'Europe) ; le même jour (les communes ont leur propre budget, une
  grappe de pays et une de communes possibles le même jour) :
  `41-reunion-qcm`, `42-reunion-rappel`, `43-reunion-bilan` (Apprendre
  sous La Réunion jusqu'au bilan), `44-ile-memoire` (l'île par la recherche, teintée,
  « N/24 maîtrisés »). Zones teintées lues par
  `terramemo.carte.teintes()` / `terramemo.ile.teintes()` (`TEINTES_POSEES`,
  aussi à chaque question de séance). `DÉFAUT` si la légende manque, si
  rien n'est teinté après Apprendre, si un pays appris touché n'a pas
  « Vu N fois », si le réglage coupé laisse une teinte, si une teinte
  reste pendant une partie ou une séance, si Apprendre sous La Réunion ne
  va pas au bilan le jour d'une grappe de pays, si son bilan ou son
  journal manque, si l'île n'est pas teintée à l'accueil, ou si la
  Révision du jour n'est pas « À jour » après les deux grappes (elle ne
  finit qu'une grappe de communes commencée, sans en ouvrir une).
- `--rendu` (ui) : rendu de la carte du monde (sans : celui de la page,
  canvas) ; l'île est toujours en SVG, au-dessus du monde en canvas.
  `--url` ne peut pas porter `?rendu=` (le pilote y ajoute `?mesures=0`).
- Carte de la mémoire (#2) : `?teintes=demo` teinte chaque pays jouable
  du monde d'un seau 0 à 4 tiré de son id (`teintesDemo`,
  `src/map/teintes.ts` : le même à chaque chargement), dans tout rendu,
  pour les captures et les mesures de la carte teintée (couleurs
  `--memoire-0` à `4` de `src/carte.css`). Crochet d'essai : les teintes
  restent pendant les parties. Au pilote, `terramemo.carte.teinter({FRA: 3})`
  (ou `null`) et `terramemo.carte.teintesDemo()` ; le dessin qui suit
  (`dessin()` : `carte: true`, `ms`) est le coût d'un changement de
  teintes. Mesure : `mesurer --url "http://localhost:8060/?teintes=demo"`
  (le driver y ajoute `&rendu=…`), avec `--out` à part pour ne pas
  écraser le rapport du jour sans teintes.
- Océans et mers (#27, lot 3a) : la couche marine n'est jamais chargée au
  premier affichage (`smoke` : « rien des mers au premier affichage »), ni
  à l'ouverture de Jouer, ni pour un toucher sur un pays (lot 3b, `ui_mers`).
  `?mers=demo` la charge juste après, la pose et teinte chaque zone d'un
  seau tiré de son id (le calque marin tracé par la couche de base : la
  carte de la mémoire des mers) ; `?mer=pacif` la charge et allume une zone
  (« choisi ») sans rien teinter : la couche du dessus la peint puis
  l'efface sous les terres de son emprise à chaque image (le coût d'une mer
  allumée). Attendre `terramemo.carte.teintes() >= 40` (`?mers=demo`) avant
  de capturer. Au pilote, `terramemo.carte.noter(cible, x, y)` (un pays, ou
  une mer une fois la couche posée), `montrer(id)` (une mer cadrée par son
  emprise), `marquer(id, classe)` et `effacerMarques()`, coordonnées de la
  fenêtre comme `pick`. Captures : par `driver.Session("local")` dans un
  script (`s.couper_synchro(url)`, `s.passer_accueil(url)`, puis
  `p = s.page`, `p.goto(…)`, `p.attendre_carte()`, `p.js(…)`,
  `attendre_fin_vol(p)` après `montrer`, `p.capture(chemin)`) ; chromium en
  `--screenshot` direct ne rend jamais la main.
- Lignes de repère (#11, décision « Lignes de repère ») : cinq cases dans ⚙
  (`#reglage-lignes input[data-ligne=equateur|greenwich|tropiques|polaires|grille]`,
  ids `#reglage-ligne-<choix>`), toutes décochées par défaut, le choix gardé
  dans `terramemo.lignes` (« equateur,grille », vide : aucune).
  `?lignes=tout`, une liste (`?lignes=equateur,grille`) ou `?lignes=0` les
  coche **pour la page seule** (le choix gardé ne change pas, même si l'on
  coche ou décoche une case de ⚙ sur cette page), comme
  `?mers=demo`. `?lignes=tout` : 21 lignes (6 nommées, 12 méridiens et 5
  parallèles de la grille, 0° non redoublé). Au pilote,
  `terramemo.carte.lignes()` (lignes posées sur le monde ; `terramemo.ile.lignes()`
  : 0, aucune ne croise La Réunion), `#carte[data-lignes]`, et les noms
  posés à l'arrêt dans `#carte .lignes-noms` (caché pendant un geste ou un
  vol, `[data-noms]`), un `.ligne-nom[data-ligne=<id>]` par nom (ids :
  `equateur`, `cancer`, `capricorne`, `arctique`, `antarctique`,
  `greenwich`, `p30`, `p-60`, `m-150`, `m180`…). Ni `pick` ni `noter` ne
  voient les lignes. `ui_lignes` (captures 50 à 55, aussi dans `ui`, après
  les épreuves des mers) : aucune par défaut, l'équateur et les tropiques
  cochés dans ⚙ (`50-lignes-reglages`, `51-lignes-accueil`), relus après
  rechargement, `?lignes=tout` (`52-lignes-tout` ; la grille décochée puis
  recochée dans ⚙ sans toucher au choix gardé), zoomée sur l’Indonésie (≈ 120° E, tournée en canvas et webgl)
  (`53-lignes-tournee`), Trouver sur l'Europe (`54-lignes-partie`, le pays
  demandé touché, `pick` juste), l'île sans ligne (`55-lignes-ile`) ;
  `DÉFAUT` si une ligne manque ou reste, si un nom sort de la carte, passe
  sur l'en-tête, sous une barre des parties, la légende ou les boutons de
  zoom, ou en chevauche un autre, si le choix n'est pas gardé. Il
  retire `terramemo.lignes` à la fin. Mesure avec et sans (critère du
  ticket : « sans perte de fluidité mesurable ») : `mesurer --url
  "http://localhost:8060/?lignes=tout" --out <dossier à part>` (le driver y
  ajoute `&rendu=…`), à comparer au rapport du jour sans lignes, en canvas
  et en webgl.
- Contrat de l'île avec le pilote : `window.terramemo.carte` reste **le
  monde** (mesures, captures 1 à 9) ; `terramemo.terrain()` dit le terrain
  affiché, `terramemo.ile` (`null` avant le premier choix de l'île) donne
  `pick`, `ecran(id)` (point d'étiquette d'une commune), `rect`, `transfo`,
  `zoomer`. Ids des communes : codes INSEE (`97411` Saint-Denis, `97415`
  Saint-Paul).
- Option `--url` partout (ex. `https://terramemo-geo.web.app/`) : smoke
  et ui marchent aussi sur le site déployé.

### Mesurer (critères du J0)

```bash
python3 .claude/skills/run-terramemo/driver.py mesurer --cible local --rendu canvas            # PC, vitesse réelle
python3 .claude/skills/run-terramemo/driver.py mesurer --cible local --rendu canvas --ralenti 4  # processeur ralenti 4×
python3 .claude/skills/run-terramemo/driver.py mesurer --cible chrome --rendu canvas           # Chrome du téléphone (adb)
python3 .claude/skills/run-terramemo/driver.py mesurer --cible webview --rendu canvas          # l'APK (adb)
```

Options : `--rendu canvas|webgl|g|css` (défaut canvas, celui de la page ;
`g` et `css` : carte SVG, `canvas` et `webgl` : la carte qui tourne,
Canvas 2D ou WebGL2 ; sur
le PC, le WebGL de chrome-headless-shell est SwiftShader, logiciel : ses
images perdues ne disent rien du GPU du téléphone ; `--gpu` prend le vrai
GPU du PC, rapport suffixé `-gpu`), `--projection monde|pacifique` (en
canvas : le méridien central au chargement, « Départ » dans ⚙),
`--repetitions N` (défaut 3 : chaque répétition recharge la page et rejoue
tout), `--url` (avec `?logiciel=1` : WebGL logiciel accepté, rapport
suffixé `-logiciel`), `--cache` (garde le cache HTTP, désactivé par
défaut), `--garder-stockage` (voir ci-dessous), `--ws` (local par HTTP +
WebSocket, le chemin du téléphone), `--serie` (adb), `--out`, `--binaire`.

**Première visite, puis visites suivantes.** Avant la répétition 1, le
driver vide les caches du chargement pour l'origine mesurée
(`vider_premiere_visite`) : `Storage.clearDataForOrigin` types
`cache_storage,service_workers,shader_cache` (le service worker du site
et le cache de sa version, #22 : vérifiés partis ensuite, sinon erreur dans
`stockage` ; les shaders compilés gardés sur disque), puis la seule
base IndexedDB `terramemo` (maillage du webgl, `BASES_VIDEES`) par
`IndexedDB.deleteDatabase`, qui ferme de force ses connexions et demande
un document de l'origine : le driver charge d'abord `geo/LICENSE-CLDR.txt`
(page du site sans script). La connexion à l'origine reste alors ouverte :
la répétition 1 n'a ni DNS, ni TCP, ni TLS, et son chargement est un peu
optimiste (négligeable en local, ~100-300 ms de TLS sur le site en ligne
depuis le téléphone) ; `stockage.connexion_chaude` le note. **Jamais** le type `indexeddb` ni `all` ni le
`localStorage` : la base `terramemo-journal` (journal des réponses),
`firebaseLocalStorageDb` (compte anonyme), toute autre base et les clés
`terramemo.*` (appareil, records, pseudo, réglages) restent ; leur
disparition, ou la base du maillage restée, met une erreur dans
`stockage` (répétition 1 alors « visite inconnue » sur le téléphone).
`tests/mesure-driver.test.ts` le vérifie. Sur le téléphone, Chrome et
l'APK gardent sinon leurs données d'une séance à l'autre et après `adb
install -r` : la répétition 1 lirait le maillage du cache. La répétition 1
est donc une **première visite** (cache HTTP coupé, rien de gardé, le
service worker s'y installe ; les suivantes sortent de son cache comme
pour un visiteur qui revient : `Network.setCacheDisabled` ne le contourne
pas, `transfert` presque 0, la coquille seule revalidée au réseau ; avec
`--cache` sur le téléphone, le cache HTTP des séances d'avant reste : la
répétition 1 y est « visite inconnue »), les
suivantes des **visites suivantes** (en webgl : maillage lu dans le cache
écrit à la première). Sur le PC, le profil du chromium est neuf à chaque
lancement : la répétition 1 y est toujours une première visite.
`--garder-stockage` ne vide rien du tout (sur le téléphone, la répétition 1
devient « visite inconnue » ; sur le PC, profil neuf, elle reste une
première visite). Un nouveau cache qui change le chargement entre dans
`STOCKAGE_VIDE` ou `BASES_VIDEES` ; une donnée de l'utilisateur, jamais.
Le cache des shaders en
mémoire du processus GPU, lui, survit tant que le navigateur tourne : pour
un premier lancement à froid, fermer Chrome ou l'APK avant (`adb shell am
force-stop com.android.chrome`, ou `io.github.micheldm974.terramemo`).

**Rendu webgl** : la carte s'affiche d'abord en Canvas 2D, le WebGL prend
le relais quand le maillage est prêt (`src/map/relais-webgl.ts`). Le
résumé y ajoute une ligne `[ — ] relais WebGL` (sans verdict), première
visite et suivantes à part : source du maillage
(`rapports[].webgl.maillage` : `calcul/absent` à la première visite,
`cache/lu` ensuite), durées du Worker (`maillage.worker.total_ms`,
`maillage_ms`), `temps.apres_affichage_ms` (du premier affichage au
relais), les étapes du fil principal à surveiller (`temps.etapes` :
« contexte », « nom du GPU », « premiere image ») et la plus longue.
**À `--ralenti 4`, ces durées sont trop optimistes** : le ralenti ne touche
pas le Worker (`maillage_ms` 208 à 224 ms à ×4 contre 241 à 259 à ×1),
la ligne le dit ; sur un téléphone lent, le maillage de la première visite
durerait jusqu'à ~4 fois plus. Si le WebGL est refusé (WebGL2 absent ou
logiciel, shader refusé, contexte perdu : `rapport.rendu` `canvas` et
`webgl.etape` `repli`), le driver dit « REPLI du webgl » avec
`webgl.raison` et le GPU, et écrit quand même le JSON, suffixé `-repli`
(champ `repli`) : son résumé est celui du Canvas 2D de repli. Sur le PC,
`--rendu webgl` sans `--gpu` se replie toujours (SwiftShader, logiciel
refusé), sauf avec `?logiciel=1`.

Chaque répétition : chargement de `?rendu=…&projection=…&mesures=0` (sans
panneau : sa mise à jour présenterait une image et fausserait les fins, cf.
`rapport.ts`), attente de `window.terramemo.repos` (période de l'écran
mesurée), puis 14 gestes par `Input.dispatchTouchEvent` (un `touchMove` par
période d'écran au repos — sur le téléphone au plus 8,33 ms, la cadence
d'un écran 120 Hz, car il peut tenir 60 Hz au repos et 120 Hz pendant un
geste) :
- 6 pincements à deux doigts et 5 glissés à un doigt, zooms de 1 à ~36,
  `zoomerSur("DEU")` au milieu ;
- le **tour du monde** (`tourner` dans le résumé) : au zoom 2, trois longs
  glissés horizontaux de 300 px en 960 ms. En canvas ils font tourner le
  globe d'un peu plus d'un tour (`scenario.transfo_apres_tour` : `r`, le
  méridien central à la fin) ; en SVG la carte plane va jusqu'à son bord.

Puis des touchers sur des pays et des pastilles (micro-États, Caraïbes au
zoom 1, Italie zoomée, Caraïbes au zoom 8 ; coordonnées lues dans le DOM :
`circle.pastille[data-id]`, sinon `terramemo.carte.ecran(id)`, seul
chemin en canvas). En canvas, la carte reste tournée par le tour du monde :
les touchers au zoom 1 éprouvent `ecran` et `pick` sur un globe tourné
(`touchers_vises[].rotation`). Enfin `terramemo.rapport()` (v6).

Sortie : un résumé `[OK ]`/`[NON]`/`[ ? ]` (à juger) par critère et le JSON
complet (v6 : rapports v6 bruts, touchers visés, scénario et pas de rejeu,
navigateur et binaire, `code` : commit, arbre modifié ou non, et pour la
WebView les dates de l'APK installé et du fichier ; `stockage` : vidé ou
non, origine, types, bases supprimées et gardées, nombre de clés du
`localStorage` gardées, `connexion_chaude` (connexion ouverte par la page
sans appli avant la répétition 1), erreur ; `visites` : par répétition, `premiere`,
`suivante` ou `inconnue`, le maillage du webgl (`calcul/absent`,
`cache/lu`), le rendu et la raison d'un repli ; `logiciel_accepte` :
l'adresse porte `logiciel=1`, à ne pas confondre avec `webgl.logiciel` des
rapports, WebGL refusé parce que logiciel ; `repli`) dans
`docs/mesures/j0/AAAA-MM-JJ-<cible>-<rendu>-<projection>[-x<ralenti>][-gpu][-logiciel][-repli].json`
(`-gpu` : vrai GPU du PC ; `-logiciel` : l'adresse porte `logiciel=1`,
WebGL SwiftShader accepté ; `-repli` : le webgl demandé a fini en Canvas
2D ; réécrit si relancé le même jour). **Les commiter** : ce sont les preuves
du J0. Critère changé dans le driver : `driver.py resumer FICHIER.json…
[--pourquoi …] [--sec] [--json]` recalcule le résumé sur les rapports bruts
(v3 à v6) sans refaire les mesures, réécrit le fichier (rapports intacts) et
le note dans `resume_recalcule` ; `--sec` affiche sans écrire, `--json` donne
les résumés en JSON (`tests/mesure-driver.test.ts` s'en sert pour confronter
le critère recopié dans le driver à `src/mesure/stats.ts` : changer l'un
sans l'autre casse `npm test`). Champs du rapport : `src/mesure/rapport.ts` (le contrat, qui fait
foi). Lignes du résumé, par type de geste (pincer, glisser, tourner) :

- **rendu < 1 s** : `chargement.total_ms`, première visite et suivantes à
  part (`resume.chargement_ms.par_visite`) ; le critère vaut pour le premier
  affichage, donc aussi à la première visite (verdict sur toutes). `resumer`
  relit `visites` ; dans un JSON plus ancien, la répétition 1 du PC est une
  première visite (profil neuf), celle du téléphone « inconnue ».
- **pas de saccade** (décision de l'utilisateur, 04/11/2026, registre) : un
  à-coup est une image qui tarde 25 ms ou plus (trois rafraîchissements à
  120 Hz, un et demi à 60 i/s), compté dès 21 ms (`SEUIL_ACOUP_MS` : loin de
  16,67 et 25 ms, les valeurs exactes d'un écran à 60 ou 120 Hz, l'arrondi
  et la gigue ne le font pas compter au hasard), quelle que soit la fréquence de l'écran
  (`stats.acoups`, recalculé par le driver sur les intervalles bruts). Un
  gel est une image qui tarde 50 ms (trois images à 60 Hz), compté dès
  46 ms (`SEUIL_GEL_MS`, loin de 41,67 et 50 ms ; `stats.gels`). `[NON]`,
  par type de geste et quel que soit le rendu, si :
  - plus de 3 à-coups par seconde de geste en moyenne sur toutes les
    répétitions (à-coups × 1000 / somme des intervalles) ;
  - ou un seul geste saccade (`stats.saccade`, colonne « geste(s) qui
    saccadent seuls », le pire taux entre parenthèses) : un gel (visible
    seul, que la moyenne laisserait passer), ou plus de 3 à-coups par
    seconde de ce geste avec au moins 2 (un geste qui saccade franchement,
    que les gestes propres dilueraient ; un à-coup isolé dans un geste
    court, 1 en 0,3 s, ne compte pas).

  Sinon `[OK ]`, jamais `[ ? ]`. Le plus long (`max_ms`) est affiché, hors
  verdict. Un type d'un seul geste court se juge aussi sur sa moyenne : un
  à-coup en 0,3 s, seul de son type, y fait NON (3,3/s). Compté par seconde, pas par intervalle, pour ne pas avantager le
  rendu le plus rapide (3/s, ce sont les 5 % des intervalles à 60 i/s) ;
  monotone : à durée fixe, plus d'images à 120 i/s ne change rien. **Pas à
  90 Hz** : 22,2 ms (deux images) et 44,4 ms (quatre) tombent près des
  seuils (sous ± 2 ms de gigue, à-coup ~77 fois sur 100, gel ~19 fois sur
  100) et la règle n'y est plus monotone (`src/mesure/stats.ts`,
  `SEUIL_ACOUP_MS`). Ne compte que si le Galaxy A37 a un mode 90 Hz
  (question posée à l'utilisateur) ; seuils inchangés.
- **tenue des 120 i/s** (`[ — ]`, sans verdict, pour comparer les rendus) :
  images/s de chaque type de geste et part des intervalles ≤ 12,5 ms
  (1,5 × 8,33, seuil fixe, `stats.tenue_120` : elle suit exactement la part
  d'images à 120 i/s, même sous ± 2 ms de gigue ; 0 % sur un écran à 60 Hz).
  **La lire avec la cadence affichée à côté** (images/s) : un écran à 90 Hz
  donne aussi 100 % (11,1 ms ≤ 12,5), à 90 i/s et non 120 ; seul un écran à
  60 ou 120 Hz se lit sur la part seule.
  La ligne donne la fréquence de l'écran au repos (`ecran.periode_ms`) et,
  par type, la médiane de `stats.periode_geste_ms` (estimée : médiane de la
  grappe basse, calée sur 144, 120, 90, 60 Hz ou 30 images/s), l'écart
  au-delà de 25 % selon `stats.ecart_sens`
  (`plus_rapide` : l'écran monte à 120 Hz pendant le geste ; `plus_lent` :
  l'appli tient une cadence sous celle de l'écran au repos, ex. 60 i/s sur
  120 Hz), `stats.bascule_images` (intervalles de tête encore à la
  fréquence du repos, quand l'écran accélère) et, en indicatif, les images
  perdues sur la période du geste et sur celle du repos.
- **dessin des images < période de l'écran** (canvas seulement, `[ — ]`
  sans objet en SVG) : `gestes[].dessin_ms` (script de chaque image
  dessinée pendant le geste), le 95e centile de chaque geste face à sa
  période ; `[NON]` dès qu'un geste le dépasse (leur nombre est affiché).
  Ni rastérisation ni présentation : un dessin court ne prouve pas l'image
  à l'heure, les images perdues le disent.
- **fin de geste < 100 ms** (seuil proposé, celui du toucher) :
  `gestes[].fin.event_timing_ms`, Event Timing du touchend qui finit le
  geste jusqu'à la présentation (en css : transformation posée, nouvelle
  peinture et rastérisation de toute la carte ; en canvas : la carte
  complète redessinée à la place de l'allégée), médiane et max ;
  `fin.image_ms` (fil principal seul) en indicatif. Selon
  `fin.event_timing_etat` : `sous_seuil` (une entrée postérieure est
  arrivée, l'image de la fin a pris moins de 16 ms) compté 16 ;
  `en_attente` (rien de postérieur : image peut-être pas encore présentée,
  durée inconnue) jamais compté, il met la ligne à `[ ? ]`, comme une fin
  sans entrée ; leur total est en tête de ligne (« N/M fins en attente »,
  « la MAJORITÉ, critère muet » au-delà de la moitié). Ça n'arrive pas sur
  le PC (toutes `mesure`), mais sur le téléphone à 120 Hz les fins et ce
  qui les suit peuvent tous passer sous les 16 ms de l'API, sans entrée
  postérieure pour le prouver. **S'ils dominent** : ne rien conclure de la
  ligne, ni OK ni NON ; regarder `fin.image_ms` (fil principal, indicatif)
  et juger la fin à l'œil (point 1, le lever du doigt) ; puis noter au
  ticket qu'il faut une preuve de présentation de la fin (piste : un
  toucher en mer du driver juste après chaque geste, rapporté à part). **Écartée du verdict** (montrée à part) seulement l'artefact
  prouvé du rendu g : `rendu` g ET `fin.close_par_entree_suivante` ET
  `image_ms` < 100 ET aucune longue image (la fin ne change aucun pixel,
  son entrée attend la première image présentée ensuite ; en css la fin
  repeint toujours, jamais écartée). Aucune fin comptée : `[ ? ]`.
- **toucher < 100 ms** : Event Timing du pointerup partout
  (`event_timing_etat` 'mesure') ; 'sous_seuil' (aucune entrée, donc sous
  16 ms) compté 16 ; 'non_pris_en_charge' : repli sur
  `fin_fil_principal_ms`, signalé `REPLI` (il sous-estime : ni
  rastérisation ni présentation). `fin_fil_principal_ms` reste affiché en
  indicatif. Verdict sur le maximum, **indicatif sur le téléphone** (décision
  « Critère du toucher », 06/11) : un toucher injecté par DevTools est
  horodaté à sa réception, puis le navigateur attend ~17 à 20 ms (réponse
  mojo) avant `ForwardEmulatedTouchEvent`, attente qu'un doigt n'a pas. Le
  critère du J0 est la médiane < 100 ms par le vrai chemin d'Android :
  `outils/touchers_reels.py` (APK 72 ms, Chrome 80 le 06/11, canvas, 60 Hz).
- **pays touchés justes** : `pick` de la page = pays visé.

## Service worker (site seulement, #22)

`src/sw/` : `logique.ts` (pure, `tests/service-worker.test.ts`), `sw.ts`
(servi en `/sw.js`), `enregistrer.ts` (la page), `construction.ts` (le
manifeste, au build : plugin de `vite.config.ts`).

- **Où** : build de production sur le site (preview, Hosting), contexte sûr
  (`localhost`, https). Jamais dans l'APK (`dansApk()`), ni en
  développement : `vite` sert à `/sw.js` un service worker qui se retire
  (efface les caches `terramemo-*`, se désinscrit, recharge), pour le cas
  d'un `serve --preview` puis `serve` à la même adresse (Chrome du
  téléphone par `adb reverse`) : sinon l'ancien build répondrait à la
  place de Vite.
- **Quoi** : un cache par version, `terramemo-<empreinte du build>`.
  Pré-chargés à l'installation : `index.html`, ce qu'il référence, la
  carte du premier affichage (`/geo/monde*.topo.json`, `pays`,
  `contestees`, `noms.fr`) ; tout le reste du build à l'usage (drapeaux,
  capitales, île, mers, morceaux à la demande). Chaque fichier rangé est
  vérifié contre son empreinte du manifeste (jamais un `/geo/` d'une autre
  version avec cette coquille). Hors du service worker : autre origine
  (Firestore, Auth, googleapis), non GET, `/__/`, adresses avec paramètres
  (sauf la navigation vers `/`). Pages statiques (`confidentialite.html`,
  `suppression.html`, `documents.css`) : réseau d'abord.
- **La coquille** (`/`) : réseau d'abord (un 304), la copie de la version
  hors ligne. Si le réseau sert une autre coquille (un déploiement depuis),
  la version est **dépassée** : ses fichiers passent au réseau d'abord (la
  copie si coupé ou en erreur), donc la première visite après un
  déploiement tourne en entier sur le nouveau build, sans 404 de morceaux à
  la demande ni carte de l'ancien cache. Servie du cache d'abord, elle
  tournait en entier sur l'ancienne coquille (constat de relecture).
- **Mise à jour** : la nouvelle version s'installe en fond (reprend de
  l'ancienne ce qui n'a pas changé, sans réseau), puis prend la relève au
  **chargement suivant** si c'est le seul onglet ouvert et que la page la
  demande dans ses 5 premières secondes : ce qui n'a pas changé est repris
  une seconde fois (rangé depuis l'installation), caches d'avant effacés,
  la page se recharge une fois au démarrage (sous 15 s). Pas de
  `skipWaiting` à l'installation : une partie en cours garderait sinon sa
  coquille sans son cache. En ligne, le nouveau build s'affiche dès le
  premier rechargement (servi par l'ancienne version, dépassée) ; il ne
  passe sous la nouvelle, et dans son cache, qu'au second.
- `firebase.json` : `/sw.js` en `no-cache`. Le voir dans Chrome :
  DevTools › Application › Service workers ; à la main sur le téléphone,
  « Effacer les données » du site le retire (mais efface aussi le journal).

## Chemin humain

« Lance Terramemo » = ouvrir https://terramemo-geo.web.app (une fois
déployé) ou l'appli Terramemo sur le téléphone : **rien à démarrer**,
pas de serveur. Pour essayer le code non déployé sur le PC : `serve`, puis
http://localhost:8060.

## Journal de l'appareil : sauver, restaurer

```bash
python3 .claude/skills/run-terramemo/driver.py sauver_journal                 # APK (WebView) par adb : ~/Sauvegardes/terramemo/journal-{date}.json
python3 .claude/skills/run-terramemo/driver.py sauver_journal --cible chrome  # le site (terramemo-geo.web.app) dans Chrome du téléphone
python3 .claude/skills/run-terramemo/driver.py restaurer_journal [FICHIER]    # ajoute les événements valides (défaut : la sauvegarde la plus récente)
```

(`sauver-journal` et `restaurer-journal` marchent aussi.) Étude du J1b, § 8 :
**avant toute installation d'APK sur l'A37**, et `apk --installer` le fait
de lui-même pour une appli déjà installée (pas d'installation si la
sauvegarde échoue ; `--sans-sauvegarde` seulement si l'appli en place ne
démarre plus). De jour, l'utilisateur présent : l'A37 est verrouillé par
code la nuit (`-s <numéro de série, voir adb devices>` s'il y a plusieurs appareils).

- **Lecture brute** de la base `terramemo-journal` de l'origine
  (`Runtime.evaluate`, `getAll` sans filtre) : l'APK de debug a la WebView
  inspectable ; Chrome lit depuis `geo/LICENSE-CLDR.txt` de l'origine, où
  rien de l'appli ne tourne. La base est ouverte **sans version**, et
  jamais créée si elle manque (`onupgradeneeded` annulé) : une base vide
  sans magasin casserait l'appli. Texte transféré en morceaux de 400 000
  caractères, en JSON ASCII (rien ne se coupe au milieu d'un caractère).
- **Invalides comptés** par la vraie règle de l'appli, `probleme()` de
  `src/srs/journal.ts`, appliquée sur le PC
  (`outils/valider_journal.mjs`, empaquetée à la volée par rolldown, celui
  de Vite) : l'APK d'avant le lot 0 ne l'expose pas. Ils restent dans la
  sauvegarde.
- Fichier : `journal-{date}.json`, puis `-2`, `-3`… le même jour, **jamais
  écrasé**, droits 600, relu après écriture. Il garde aussi l'origine, la
  version de l'appli et de la base, les noms des bases et le localStorage
  de l'origine (pseudo, records, id de l'appareil), pour mémoire : la
  restauration ne remet que les événements.
- **Restauration** : chaque événement valide dans sa propre transaction
  (un échec n'emporte pas les autres), `add` seul (un id déjà gardé n'est
  pas réécrit) ; elle liste les écartés et leur raison, puis recharge
  l'appli (WebView), qui rejoue son journal. Base absente (appli jamais
  ouverte depuis l'installation) : l'ouvrir une fois, puis relancer.
- « aucun téléphone prêt » juste après une installation : le débogage USB
  décroche parfois ; le rallumer sur le téléphone.

### Mesure des pastilles (Q3 du J1a, #2)

```bash
python3 .claude/skills/run-terramemo/outils/pastilles.py --sauver                 # APK : sauver_journal, puis la mesure
python3 .claude/skills/run-terramemo/outils/pastilles.py --sauver --cible chrome  # le site dans Chrome du téléphone
python3 .claude/skills/run-terramemo/outils/pastilles.py                          # sans téléphone : la dernière sauvegarde de chaque origine
python3 .claude/skills/run-terramemo/outils/pastilles.py FICHIER... --depuis 07/11 --json
```

Q3 (`docs/questions-j1a.md`, « A, mesurer d'abord ») : après la semaine
d'usage (13/11), la part des réponses justes « par pastille » des
micro-États au zoom faible dit s'il faut B (disque plus petit quand il est
posé sur un voisin) ou C (zoom minimal en séance). L'outil lit les
sauvegardes de `sauver_journal` (une de plus à chaque `--sauver`, jamais
écrasée ; sans fichier nommé, la plus récente de chaque origine par
`sauve_le`, APK et site fusionnés sans doublon d'id, celles du PC, cible
`local`, écartées) et compte les réponses « où est » au toucher, en trois
groupes : notées par FSRS (rappel, révision), reprises (note null, la fiche
revenue en fin de séance), parties libres ; ni QCM ni carte retournée
(fiches `:nommer`), communes à part, invalides de la sauvegarde écartés.
Par tranche de zoom (`--tranches 1.5,3,6,12` ; 1 = le monde entier à
l'écran, plus de pixels en paysage, d'où le compte par appareil) :
réponses, % de justes, part de chaque `via` parmi les justes. La ligne
« => Q3 » compte ensemble les Trouver de pays, de capitales et de drapeaux
(même pays, même disque ; étude du J2, § 6.5), jamais les mers, et ne
compte que les micro-États (`micro` de `public/geo/pays.json`)
sous `--faible` (3), en deux groupes : disque posé sur un pays (micro-État
à voisins terrestres : Vatican, Saint-Marin, Monaco, Liechtenstein…), le
biais que vise B, et disque en mer (îles, où « par pastille » est la règle ;
Malte y est rangée) ; tous les pays en repère. Puis chaque micro-État
répondu, sa part par pastille au zoom faible et son zoom médian. Le seuil
qui ferait choisir B ou C reste à l'utilisateur. `--depuis JJ/MM` : jour
local de chaque réponse (ts + tz). Essayé sur l'A37 le 07/11 (APK : 10
événements ; site dans Chrome : vide).
Testé par `tests/pastilles-outil.test.ts` (journal fabriqué).

### Justesse des prévisions de FSRS (#4)

```bash
node .claude/skills/run-terramemo/outils/justesse.mjs                       # la dernière sauvegarde de chaque origine
node .claude/skills/run-terramemo/outils/justesse.mjs FICHIER... [--json] [--tranches 0.5,0.7,0.8,0.85,0.9,0.95]
```

Critère de fin de #4 (« écart prévu/réel mesurable dès 300 réponses ») :
le journal sauvé (`sauver_journal` d'abord pour du frais ; mêmes
sauvegardes et même choix sans fichier que `pastilles.py`) est rejoué par
le **code de l'appli** (`ordonner()` et `appliquer()` de
`src/srs/rejeu.ts`, ts-fsrs aux `PARAMS_FSRS`), empaqueté à la volée par
rolldown (`outils/justesse_calcul.ts` : ni tsx ni vite-node dans le dépôt,
FSRS jamais recopié). Pour chaque révision comptée, la probabilité de
rappel prévue (`get_retrievability` de l'état d'avant la note, au jour
local de la note) face au résultat (réussi = note ≠ Again).
- **Compté** : une réponse à note FSRS (rappel, révision, carte retournée)
  que le rejeu applique, sur une fiche qui avait déjà un état.
- **Hors compte** : la première note d'une fiche (grappe nouvelle,
  introduction en carte retournée, après une réinitialisation), les notes
  null (QCM d'Apprendre, reprises, seconde réponse du jour, Jouer : parties
  libres, épreuves, quiz), les notes que le rejeu ignore (même jour).
- **Sortie** (agrégats seuls, ni fiche ni date) : tranches de prévu (n,
  prévu moyen, observé, écart, IC de Wilson à 95 %), biais (observé −
  prévu : < 0, FSRS optimiste), ECE (écart absolu par tranche, pondéré),
  Brier et log-loss avec leur référence (prévision constante au taux
  observé) ; par sujet, par sens, par mode, à l'échéance ou en avance,
  après un échec ou une réussite, par jours écoulés. Avertissement sous
  300 révisions comptées.
Testé par `tests/justesse-outil.test.ts` (journaux fabriqués à calibration
connue). Relevés : `docs/mesures/justesse/`.

**Drapeau `terramemo.sans-synchro`** (`src/sync/drapeaux.ts`) : chaque
commande qui ouvre une page (smoke, ui, seance, mesurer, sauver_journal,
restaurer_journal) le pose sur l'origine qu'elle pilote, avant toute
action (`Session.couper_synchro`), et le retire à la fin, même après une
erreur, un Ctrl-C ou un `kill` (SIGTERM). Il coupe envois et lectures de
`joueurs/` (J1b : le profil dès le lot 2, les lots des séances au lot 3). S'il n'a pas pu être retiré (USB
débranché en cours), le driver écrit « ATTENTION : … RESTÉ POSÉ » : relancer
une commande sur l'appareil (`sauver_journal` suffit), ou, dans Chrome,
ouvrir l'adresse avec `?sans-synchro=0`. `?sans-synchro` dans l'adresse
coupe la page seule, sans rien garder. Comptes **ouverts à tous depuis le
11/11** (`COMPTES_OUVERTS` vrai, `essai()` vrai) : `?comptes` ne sert plus en
production. Urgence (abus, défaut grave) : `COMPTES_OUVERTS = false` et
`essai()` → `return false;`, puis `npx firebase deploy --only firestore`
et Hosting ; les appareils gardent tout, et `?comptes` remontre alors les
comptes pour les essais.

## Téléphone (Galaxy A37, Chrome et APK)

Préparer, une fois :
1. Options de développement (Paramètres → À propos du téléphone →
   Informations sur le logiciel → toucher 7 fois « Numéro de version »),
   puis **Débogage USB** activé.
2. Brancher en USB, accepter l'empreinte du PC sur le téléphone ;
   `~/Android/Sdk/platform-tools/adb devices` doit dire `device` (pas
   `unauthorized`).
3. Écran allumé et déverrouillé pendant les mesures (sinon plus d'images,
   tout se fige) : `adb shell svc power stayon usb` (remettre `false` après).

Déroulé d'une séance avec le téléphone (l'ordre compte : les mesures
d'abord, téléphone au calme, puis l'œil, panneau affiché) :
1. préparer (ci-dessus), `serve --preview` sur le PC, arbre propre
   (`git status`) : le JSON note le commit mesuré ; **d'abord, avec
   l'utilisateur** : l'A37 a-t-il un mode 90 Hz (Paramètres → Affichage →
   Fluidité des mouvements, ou un mode adaptatif qui y passe) ? Si oui,
   s'arrêter avant de mesurer : à 90 Hz les seuils de 21 et 46 ms comptent
   au hasard (« pas de saccade » ci-dessus), à revoir avec lui (décision
   « Critère de saccade ») ; le noter au registre dans tous les cas ;
2. mesurer Chrome dans les quatre rendus (css, g, canvas, webgl), puis
   `apk --installer` et mesurer l'APK dans les quatre (commandes
   ci-dessous) ; lire les résumés, regarder les `[ ? ]`, et en webgl la
   ligne du relais (première visite et suivantes) et un éventuel REPLI
   (« Rendu webgl sur le téléphone » ci-dessous) ;
3. « À l'œil », point 0 d'abord (le doigt monte-t-il l'écran à 120 Hz
   quand le driver ne le fait pas ?), puis les autres, dont la rotation
   (point 2) et le relais du webgl (point 8) ;
4. commiter les JSON de `docs/mesures/j0/` (les `-repli` aussi) et noter
   au registre ce que l'œil a vu, rendu par rendu ; le verdict des mesures cite chaque ligne
   (pincer, glisser, tourner = le tour du monde) de chaque critère, pas
   seulement le pincement (une fin lente peut n'être que sur le tour du
   monde) ; `adb shell svc power stayon false`.

Mesurer (même code, autre transport : `adb forward tcp:8061` vers le
socket DevTools, client WebSocket du driver) :

```bash
python3 .claude/skills/run-terramemo/driver.py serve --preview        # en arrière-plan, sur le PC
for r in css g canvas webgl; do python3 .claude/skills/run-terramemo/driver.py mesurer --cible chrome --rendu $r; done
python3 .claude/skills/run-terramemo/driver.py apk --installer        # APK de debug sur le téléphone
for r in css g canvas webgl; do python3 .claude/skills/run-terramemo/driver.py mesurer --cible webview --rendu $r; done
python3 .claude/skills/run-terramemo/driver.py mesurer --cible webview --rendu canvas --projection pacifique
```

- `chrome` : `adb forward tcp:8061 localabstract:chrome_devtools_remote`
  (Chrome lancé par `am start` si le socket manque), onglet neuf par
  `PUT /json/new`, à défaut `Target.createTarget` sur le WebSocket du
  navigateur (Chrome 156 de l'A37 répond 500 « Could not create new
  page » au PUT), page servie par le PC via `adb reverse tcp:8060
  tcp:8060` (`http://localhost:8060` est un contexte sûr sur le
  téléphone). `--url https://terramemo-geo.web.app/` mesure le site
  déployé (sans reverse). L'onglet est fermé et les redirections adb
  retirées à la fin.
- `webview` : `am start -n io.github.micheldm974.terramemo/.MainActivity`,
  pid par `pidof`, `adb forward` vers `webview_devtools_remote_<pid>` ; la
  page est `https://localhost/` (fichiers de l'APK, pas le PC). Seul
  l'**APK de debug** ouvre DevTools.
- Aucun ralenti sur le téléphone (`--ralenti` refusé). L'écran est à
  120 Hz mais peut tenir 60 Hz au repos : `ecran.periode_ms` (repos) et la
  période des gestes sont affichées côte à côte dans la ligne de tenue
  (sans verdict ; les à-coups, ≥ 21 ms, n'en dépendent pas). Les touchers injectés par DevTools ne
  passent pas par l'écran tactile : ils ne font peut-être pas monter
  l'écran à 120 Hz (point 0 de « À l'œil »).
- **À l'œil en plus des chiffres** : déplacer et pincer soi-même la carte
  (saccades du compositeur, tuiles non peintes : invisibles aux
  intervalles rAF), toucher les micro-États et les Caraïbes au doigt.
- DevTools à la main : `chrome://inspect` sur le Chrome du PC (le
  forward du driver doit être retiré : `adb forward --remove-all`).

#### Rendu webgl sur le téléphone

Chaque mesure vide d'abord les caches de l'origine (« Première visite »
plus haut) : répétition 1 = première visite (maillage calculé par le
Worker), les suivantes lisent le maillage gardé en IndexedDB. Le résumé
en donne la ligne `[ — ] relais WebGL` ; le détail est dans
`rapports[].webgl` (`EtatRelais`, `src/map/relais-webgl.ts`) :
- `etape` : `webgl` (le WebGL a pris le relais), `repli` (Canvas 2D pour
  de bon) ; `raison` : pourquoi le repli ; `gpu` : le processeur graphique
  (`UNMASKED_RENDERER_WEBGL`) ; `logiciel` : WebGL refusé parce que
  logiciel ;
- `maillage.source` / `maillage.cache` : `calcul` / `absent` à la
  première visite, `cache` / `lu` ensuite (`perime`, `erreur : …` : à
  creuser) ; `maillage.ecrit` (« gardé (… ms) » ou l'erreur) ;
  `maillage.worker` : `cle_ms`, `lecture_ms`, `analyse_ms`, `maillage_ms`,
  `total_ms` ;
- `temps.apres_affichage_ms` (du premier affichage en Canvas 2D au
  relais), `temps.contexte_ms`, `compilation_ms`, `televersement_ms`, et
  `temps.etapes[]` (`nom`, `a_ms`, `ms` : chaque tâche du fil principal,
  « contexte », « nom du GPU », « deballage », « televersement N »,
  « premiere image », « diagnostic » en repli).

À surveiller (relecture de l'assemblage, sur le PC) : **« nom du GPU »**
(une fois 110 ms au tout premier lancement du PC ; si elle est longue au
premier lancement de l'APK, piste : ne lire le nom qu'après le relais,
`lireGpu` de `src/map/relais-webgl.ts`) ;
**« contexte »** (131 à 181 ms à froid sur le PC, avant le premier
affichage) ; **« premiere image »** (47 ms à ×4 quand les triangles
viennent d'être calculés : à découper seulement si elle dépasse 46 ms sur
le téléphone, un gel). Toute étape ≥ 46 ms après le premier affichage
fige la carte une image (gel) ; la ligne du relais donne la plus longue.

**WebGL refusé** (REPLI au résumé : WebGL2 absent ou logiciel, shader
refusé, contexte perdu) : le JSON est écrit quand même, suffixé `-repli`
(champ `repli`, `webgl.raison`, `webgl.gpu`) ; son résumé est celui du
Canvas 2D de repli : au repli, la page télécharge la carte allégée (51 Ko,
décision « Chargement du rendu WebGL »), servie aux gestes dès qu'elle
arrive, comme en rendu canvas. Noter la raison et le GPU au registre : sur
ce téléphone, le webgl ne peut pas être jugé, seulement son repli.

#### Réglages de l'A37 qui changent les mesures (séance du 06/11)

- **Économie d'énergie** (`settings get global low_power` = 1, celle de
  l'utilisateur) : écran bloqué à 60 Hz (« Fluidité des mouvements » grisée)
  et processeur bridé (dessin canvas p95 9 ms contre 5 ms sans). La couper
  pour mesurer (`settings put global low_power 0`), la remettre après (`1`).
- **Fluidité des mouvements** (`settings get secure refresh_rate_mode` :
  0 Standard 60 Hz, 1 Adaptative jusqu'à 120 Hz ; l'utilisateur est en
  Standard) : à changer par l'interface (Paramètres → Écran → Fluidité des
  mouvements → Appliquer), puis la remettre.
- À 120 Hz, les gestes injectés par DevTools restent à 60 Hz dans Chrome ;
  dans l'APK ils passent à 120 Hz mais le driver y compte des à-coups (≈ 2/s,
  un gel) que le doigt n'a pas (canvas : 0 à-coup, 100 % à 120 Hz) : à
  120 Hz, juger au doigt ou par l'écran tactile, pas au driver.
- Noter les réglages d'avant et tout remettre à la fin (veille
  `screen_off_timeout`, `svc power stayon`, thème `cmd uimode night`). Le
  téléphone peut couper le débogage USB : il faut alors le réactiver à la
  main (Options de développement).

#### Au doigt, sans recopier le panneau (`outils/`)

Les gestes de l'utilisateur sont lus par DevTools pendant qu'il les fait
(page avec `?mesures=1` ; Chrome : `adb forward tcp:8061
localabstract:chrome_devtools_remote` ; APK : `…webview_devtools_remote_<pid>`) :
- `outils/lire_apk.py <sortie.json> [rendu]` : rapport de l'APK résumé par
  type de geste (période, à-coups, gels, tenue des 120 i/s), puis recharge
  la page dans `rendu` pour l'essai suivant ;
- `outils/glisses_apk.py <rendu> <sortie.json>` : glissés par l'écran
  tactile (`adb shell input swipe`, le vrai chemin du toucher : il fait
  monter l'écran à 120 Hz, DevTools non ; pas de pincement) dans l'APK ;
- `outils/iles_px.py [--url …] [--ks 1,1.5,2,3,4,8] [-v]` (sur le PC, pas
  le téléphone ; numpy, scipy et Pillow) : en canvas, captures pendant un
  glissé et au repos de 16 vues d'archipels par zoom, et les petites taches
  du geste absentes au repos, du repos absentes du geste, et du geste
  renforcées (un îlot qui s'allume pendant le geste) ; à 0 partout depuis le
  06/11 sauf une côte de l'allégée au bord de la carte au zoom 4
  (src/map/dessin.ts) ;
- `outils/touchers_reels.py <chrome|webview> <sortie.json> [--url …]` :
  les touchers du pilote (vue Carte, zoom 1) par `adb shell input tap`, le
  vrai chemin d'un doigt, et leur Event Timing lu dans la page ; verdict
  « Critère du toucher » (médiane < 100 ms). Mesures du 06/11 :
  `docs/mesures/j0/toucher/` (avant et après la couche du dessus) ;
- `outils/images_video.py <video.mp4> [dossier]` : luminance de chaque image
  d'un `adb shell screenrecord` (H.264, lu par le chromium de playwright ;
  le ffmpeg de playwright ne lit pas le H.264), pour l'éclair blanc au
  lancement (point 4) sans l'œil de l'utilisateur.
Rapports du 06/11 : `docs/mesures/j0/doigt/` (`doigt-` : doigt de
l'utilisateur, `tactile-` : `input swipe`) et `docs/mesures/j0/adaptative/`
(driver à 120 Hz, sans économie d'énergie).

### À l'œil, avec le téléphone (après les mesures)

Noter chaque point (OK, ou ce qui est vu) dans le registre. Chrome
(`http://localhost:8060` après `adb reverse tcp:8060 tcp:8060`, que le
driver retire en fin de mesure, ou le site déployé) **puis** l'APK ; rendu
changé dans ⚙ → Rendu (la page se recharge), les quatre : `css`, `g`,
`canvas`, `webgl`.

0. **Le doigt et le driver voient-ils le même écran ?** ⚙ → « Afficher
   les mesures ». Pincer au doigt de l'Europe à la Suisse, puis glisser :
   le panneau donne `Écran … Hz (… ms)` (repos) et, par geste, « N
   à-coup(s) ≥ 21 ms (x/s)[, G gel(s) ≥ 46 ms][ : NON, saccade] · période
   P ms » (P : la période du geste ; « NON » si ce geste seul saccade, et
   sur plusieurs gestes « saccade : glisser OK, pincer NON… », le verdict
   par type ; la page ne sait pas reconnaître un tour du monde fait au
   doigt et le range dans glisser, quand le driver juge `tourner` à part :
   leurs verdicts par type peuvent donc différer, **celui du driver fait
   foi pour le J0**),
   « tenue 120 i/s T %, C i/s » et « ⚠ geste plus rapide que le repos : X Hz
   contre Y Hz » si elle change. Le faire dans Chrome
   puis dans l'APK, et comparer P à `stats.periode_geste_ms` des JSON du
   driver (même cible, même rendu). Si le doigt donne 8,3 ms (120 Hz) et le
   driver 16,7 ms, les gestes injectés ne font pas monter l'écran : ne
   retenir du driver que les fins, les touchers et `dessin_ms`, et juger la
   fluidité au doigt (panneau affiché). Panneau affiché, une fin en g peut
   valoir ~270 ms (sa mise à jour clôt l'entrée) : ne pas la lire comme
   une vraie fin lente. Au doigt, le geste ralentit à la fin et l'écran
   peut redescendre à 60 Hz : des intervalles de 16,7 ms en fin de geste
   baissent la tenue des 120 i/s (et comptent en « perdues » sur la période
   du geste, indicatif), mais ce ne sont pas des saccades de l'appli, et le
   compte d'à-coups (≥ 21 ms) ne les voit pas.
1. **g / css / canvas / webgl pendant un pincement** : pincer de l'Europe entière
   jusqu'à la Suisse, doigts posés, puis lever. En css la couche entière
   est agrandie par le compositeur jusqu'au lever du doigt : carte floue,
   disques des pastilles et traits des frontières grossis avec le zoom,
   puis net d'un coup au lever (coût lu dans `fin.event_timing_ms`). En g :
   net tout du long, mais saccades possibles. En canvas : net tout du long
   (redessinée à chaque image), carte allégée pendant le geste. En webgl :
   net et complet tout du long (aucune carte allégée). Dire lequel gêne le
   plus (`RENDU_DEFAUT`, src/main.ts : canvas depuis la séance du 06/11,
   décision « Rendu par défaut »).
2. **La carte qui tourne (canvas, webgl)** : au zoom 1 puis zoomé (Europe),
   glisser horizontalement, long et vite, plusieurs fois dans le même sens
   (le tour du monde), puis lentement. Le globe tourne-t-il sans à-coup,
   le point sous le doigt reste-t-il sous le doigt ? La **carte allégée**
   se voit-elle pendant le mouvement (canvas : côtes simplifiées ; les
   petites îles y sont tracées comme au repos depuis le 06/11 : un îlot qui
   s'allume pendant le geste est un défaut, `outils/iles_px.py`), et le
   passage à la carte complète au lever (saut, flou,
   éclair) ? Les frontières (un pixel physique, `--frontiere-fine`) :
   trop marquées, trop fines ? Les hachures (Sahara occidental…) glissent
   sous la carte pendant le geste : gênant ? « Voir » dans la vue Toucher
   (le globe tourne et zoome jusqu'au pays) : fluide ? Enfin toucher des
   micro-États sur le globe tourné (la carte rend le bon pays).
3. **Clavier et hauteur de page dans l'APK** : vue Saisie, toucher un
   champ ; le clavier rétrécit-il la page (fond qui remonte, carte
   retracée au retour dans la vue Carte, centre gardé) ou passe-t-il
   par-dessus ? Revenir à la Carte clavier ouvert puis fermé : même vue.
4. **Écran de lancement** : fermer l'appli (balayer dans les récentes),
   la rouvrir : icône sur fond sombre, puis la carte, **sans éclair
   blanc** entre les deux (`backgroundColor` de capacitor.config.ts).
5. **Bord à bord** : rien sous l'encoche ni sous la barre de navigation ;
   dans `chrome://inspect` → la WebView → console :
   `getComputedStyle(document.body).padding` doit donner des valeurs
   **non nulles** en haut et en bas (env(safe-area-inset-*) reçues).
6. **Icônes des barres du téléphone** : passer le téléphone en **thème
   clair** (Paramètres → Affichage → Clair) et rouvrir l'APK : heure,
   batterie et boutons de navigation doivent rester **clairs** sur le fond
   sombre (`style: 'DARK'` du plugin SystemBars), pas sombres sur sombre.
   Remettre le thème d'avant.
7. **Touchers au doigt** (les quatre rendus) : micro-États (Vatican,
   Saint-Marin, Monaco) et Caraïbes au zoom 1 puis zoomés, dans la vue
   Toucher ; un glissé léger du doigt (moins de 10 px) doit compter comme
   toucher au point visé.
8. **Le relais du webgl** (Chrome puis l'APK) : à l'ouverture, la carte
   s'affiche en Canvas 2D puis le WebGL prend le relais. **Le passage se
   voit-il** (saut, éclair, traits ou couleurs qui changent, image figée) ?
   D'abord en **première visite**, sans perdre de données pendant l'usage
   réel : dans Chrome, ouvrir avec `?rendu=webgl&maillage=0` (maillage
   recalculé sans lire le cache) ; dans l'APK, pas de chemin au doigt sans
   perte : sa première visite se juge par la répétition 1 de `driver.py
   mesurer --rendu webgl`, qui ne vide que la base `terramemo` (cache du
   maillage). Hors usage réel seulement, « Effacer les données » (Chrome :
   paramètres du site, depuis l'icône à gauche de l'adresse ; APK :
   Paramètres → Applications → Terramemo → Stockage) donne aussi une
   première visite, mais efface le journal des réponses et le compte
   anonyme. Puis ouvrir en webgl : le maillage se calcule,
   le relais tarde (~0,5 s sur le PC, plus sur le téléphone) ; glisser
   pendant ce temps : la carte suit-elle, le relais casse-t-il le geste ?
   Puis les **visites suivantes** (recharger) : relais plus rapide. Si le
   driver a dit REPLI, faire un pincement et un tour du monde dans le
   rendu de repli (Canvas 2D, carte allégée pendant les gestes) : fluide ?

### Essai de saisie (clavier Samsung puis Gboard)

1. Gboard : Play Store → « Gboard » → installer ; puis Paramètres →
   Gestion globale → Liste des claviers et clavier par défaut → Clavier
   par défaut : basculer entre « Clavier Samsung » et « Gboard ».
2. Pour chaque clavier, dans Chrome **et** dans l'APK, vue **Saisie** :
   taper « fra » puis « sai » dans les trois champs. Attendu : rien au-dessus
   des touches dans « Champ réglé » (et la variante `type=url`), des
   suggestions dans « Champ témoin » (le témoin prouve que le clavier en
   fait). Majuscule automatique et correction en tapant aussi à surveiller.
3. Noter le résultat (clavier × navigateur × champ) dans le registre ; si
   le champ réglé souffle encore : décision (variante url, ou clavier de
   lettres dans l'appli, plan « Technique »).

## APK

```bash
python3 .claude/skills/run-terramemo/driver.py apk                # npm run build, npx cap sync android, relevé Android vérifié, gradlew assembleDebug
python3 .claude/skills/run-terramemo/driver.py apk --installer    # puis sauver_journal de l'appli en place, et adb install -r
```

**Aucune installation sur l'A37 avant le 13/11/2026** (semaine d'usage du
J1a, ticket #2 ; étude du J1b, § 8).

APK : `android/app/build/outputs/apk/debug/app-debug.apk` (10,06 Mo depuis
le greffon Google du lot 7, 6,07 Mo avant : étude du J1b, « Précisions du
lot 7 »). Le driver met
`JAVA_HOME` sur le JDK 21 et `ANDROID_HOME` sur `~/Android/Sdk` (ou
`android/local.properties`, ignoré par git, avec
`sdk.dir=$HOME/Android/Sdk`, chemin absolu). En CI : `.github/workflows/android.yml`
(à la demande ou sur tag `v*`, APK en artefact).

**Signature** (décision « Signature de l'APK », 06/11) : une seule clé signe
tous les APK, le « debug » compris (WebView inspectable, signé par elle). Elle
n'est jamais dans le dépôt : `~/Sauvegardes/terramemo/cle-apk/` (`terramemo.jks`,
`cle.properties`, droits 600). Le driver passe ce fichier à Gradle par
`TERRAMEMO_SIGNATURE` (`android/app/build.gradle`, `signingConfigs.stable`),
puis vérifie le certificat de l'APK (`apksigner`, `EMPREINTE_APK` du driver,
SHA-256 `4F9CD6CE…98B8CB`) et **refuse `--installer`** si ce n'est pas la clé
stable : un APK signé autrement ne remplace l'appli qu'après une
désinstallation, qui efface le journal (IndexedDB) et le compte anonyme. La CI
lit les secrets `TERRAMEMO_KEYSTORE_B64` (le `.jks` en base64) et
`TERRAMEMO_KEYSTORE_PASSWORD` (magasin et clé, alias `terramemo`), échoue s'ils
manquent et vérifie le même certificat. Les poser (depuis `Terramemo/`) :
`base64 -w0 ~/Sauvegardes/terramemo/cle-apk/terramemo.jks | gh secret set
TERRAMEMO_KEYSTORE_B64` puis `grep ^storePassword= ~/Sauvegardes/terramemo/cle-apk/cle.properties
| cut -d= -f2 | tr -d '\n' | gh secret set TERRAMEMO_KEYSTORE_PASSWORD`. Clé
perdue = plus de mise à jour sans désinstaller : garder la copie de
`~/Sauvegardes` ailleurs que sur ce PC.

## Données de La Réunion

`npm run geodata:reunion` (`geodata/reunion.mjs`, à part de `build.mjs`)
télécharge l'archive de l'IGN (ADMIN EXPRESS COG CARTO, GeoPackage du
territoire REU, `.7z`) dans `geodata/raw/ign/` (ignoré par git, absent d'un
worktree neuf : le script la retélécharge), la vérifie contre
`geodata/reunion.lock.json` et régénère `public/geo/reunion/` (octet pour
octet). Demande `7z` et Node 24 (`node:sqlite`) ; pas la CI, qui ne lit que
les sorties versionnées (`tests/donnees-reunion.test.ts`).

## Photos des fiches (#34, lot P2)

Tout est dans `geodata/photos/LISEZMOI.md` (commandes, fichiers, liste « avant le
premier déploiement »). À retenir ici :

- Les WebP sont **hors de git** (`public/photos/`, ignoré ; D59) : un **worktree neuf
  n'en a aucun**. Avant un build qui sera déployé : `npm run photos:restaurer` (copie
  de `~/Sauvegardes/terramemo/photos/`, empreintes vérifiées). Le `predeploy` de
  `firebase.json` lance `verifier.mjs --dist` et refuse un `dist/` où une photo de
  `licences.json` manque (sinon `deploy` la retirerait du site).
- Les listes `photos/l/<id>.json` (une par lieu, vide sans photo) et
  `photos/credits.json` sont écrites par le build et servies par `serve` depuis
  `choix.json` et `licences.json` : rien à faire.
- Lieux d'essai sans réseau : `TERRAMEMO_PHOTOS_DONNEES=<dossier> driver.py serve`
  (préparation dans le LISEZMOI) ; le serveur sert alors les WebP de
  `<dossier>/photos/`, sans rien écrire dans `public/`.
- Le service worker range les photos dans `photos-terramemo-1`, hors du préfixe
  `terramemo-` : `smoke` compte toujours un seul cache `terramemo-*`.

## Classements et comptes : émulateurs et règles

```bash
npm run test:regles                                                           # règles Firestore sur l'émulateur (aussi en CI)
npm run test:comptes                                                          # comptes e-mail et Google, profil, envoi et suppression (J1b) sur les émulateurs Auth et Firestore (aussi en CI)
npx firebase emulators:start --only firestore,auth --project terramemo-geo  # Firestore 8062, Auth 8063, en arrière-plan
```

Puis le site de dev avec `?emulateurs` (`http://localhost:8060/?emulateurs#jouer/classe`) :
comptes et classements y vont aux émulateurs (serveur de dev seulement ;
le site construit parle toujours au vrai projet). Les deux ne tournent
pas ensemble : `test:regles` lance son propre émulateur sur 8062. Base
d'émulateur vidée par `curl -X DELETE
"http://127.0.0.1:8062/emulator/v1/projects/terramemo-geo/databases/(default)/documents"`.
Java 21+ requis (celui du PC suffit). L'émulateur écrit
`firestore-debug.log` dans le dossier courant (ignoré par git).

**Partie en direct (#9)** : `src/direct/` (choix, état de la salle en
fonctions pures, réseau) et `src/vues/direct.ts`, à la demande (`#direct`,
`#direct/CODE` = le lien de partie, sans écran de connexion). Base :
Realtime Database (`database.rules.json`, `URL_BASE` dans `reseau.ts`),
pas de serveur : l'hôte tire les questions et fait avancer ; parti en
pleine partie, le plus ancien présent prend la relève.

```bash
npm run test:direct        # règles et réseau, sur l'émulateur Realtime Database (8064 libre), aussi en CI
npx firebase emulators:start --only auth,database --project terramemo-geo   # Auth 8063, base 8064, en arrière-plan
python3 .claude/skills/run-terramemo/outils/direct.py     # deux chromium jouent une partie entière (~70 s) ; options dans sa docstring
```

Règles en ligne : `npx firebase deploy --only database`, **avant** le site
quand la vue en dépend.

**Amis (#9, lot 4)** : `src/amis/` (`reseau.ts` les gestes, l'écoute et le
bilan ; `suivi.ts` la présence ; `rest.ts` sans SDK : ouverture, suppression,
export ; `service.ts` le compte), vue `src/vues/amis.ts` (`#amis`, 👥). Tout est
sur Realtime Database, dont les règles ne savent pas lire Firestore : le pseudo
d'une demande est confronté à `pseudos/` par l'appli (`verifie`). Une connexion
par compte **qui a un ami** et au premier plan (100 sur Spark, parties
comprises) ; les autres lisent demandes et invitations par REST, chaque minute
au premier plan (`RELEVE_MS`). `tenir()` (`src/direct/reseau.ts`) partage la
connexion avec la partie en direct : le dernier qui lâche la coupe.

```bash
npx firebase emulators:start --only auth,firestore,database --project terramemo-geo   # en arrière-plan, avec vite sur 8070
python3 .claude/skills/run-terramemo/outils/amis.py   # deux comptes : demande, présence, bilan, suppression (~15 s)
```

**Invitations (#9, lot 5)** : `src/amis/invitations.ts` (envoi, 10 min,
« amis seulement »), bandeau `src/vues/bandeau-invitation.ts` (retenu tant
qu'une barre de partie est visible), bloc du salon `src/vues/inviter.ts`.
`invitations/{à qui}/{de qui}` porte le pseudo de qui invite, confronté à
`pseudos/` par l'appli ; `invitees/{de qui}/{à qui}` est la copie de
l'expéditeur, de quoi annuler et tout effacer. Un refus de la base (blocage,
réglage) se dit « envoyée » : pour savoir si une invitation est arrivée, lire la
base, pas l'écran de l'expéditeur. Règles déployées avant le site. Pilote :
`outils/invitations.py`, mêmes émulateurs que `amis.py` (~2 min, dont l'attente
de la relecture chaque minute).

**Défi par lien (#9)** : `src/epreuve/graine.ts` (chaque épreuve classée tire
une graine ; le seul module du défi au morceau principal, avec le bouton
`src/vues/defier.ts`), `src/epreuve/defi.ts` (lien, empreinte, essais gardés
dans `terramemo.defis`), vue `src/vues/defi.ts` (`#defi/…`). La partie se joue
dans `chrono.ts` et `quiz.ts` avec un `PartieDefi` : ni record ni classement, et
l'essai compte dès la première question, même abandonné. Rien ne va en ligne.
Changer un tirage (données, `tirage.ts`, `generateurs.ts`) change l'empreinte :
les liens déjà envoyés sont refusés, « une autre version ». Dans l'APK
seulement, « Coller un lien de défi » (bas de Jouer) ouvre `#defi` : un champ qui
prend le lien ou tout le message. « Envoyer » (défi, salle en direct) passe par
`src/partage.ts` : Web Share sur le site, `@capacitor/share` dans l'APK.

```bash
python3 .claude/skills/run-terramemo/outils/defi.py   # deux chromium, vite sur 8070, sans émulateur (~25 s)
```

Au tout premier passage, Vite recharge la page en préparant `firebase/database` :
un échec à ce moment-là se relance.

**Comptes (J1b, lot 1)** : `src/sync/comptes.ts` (création, lien de
l'anonyme, connexion, oubli, mot de passe, session perdue), vue
`src/vues/compte.ts` chargée à la demande (⚙ › Compte, `#compte`), visible
au serveur de dev ou avec `?comptes` (`src/sync/drapeaux.ts`). Au site de
dev avec `?emulateurs` et l'émulateur Auth lancé, tout passe à
l'émulateur ; e-mails « envoyés » lisibles par `curl
http://127.0.0.1:8063/emulator/v1/projects/terramemo-geo/oobCodes` (le
projet passé à `emulators:start`, pas celui de la config du site).
`npm run test:comptes` lance ses propres émulateurs Auth et Firestore
(projet `demo-terramemo`) : 8062 et 8063 doivent être libres (donc jamais
en même temps que `test:regles`), et il vide comptes et base à chaque
test ; ses fichiers (comptes, profil, envoi, suppression) passent l'un après l'autre
(`--no-file-parallelism`), car chacun vide les comptes de l'émulateur.
`window.terramemo.comptes()` rend l'état, les claims du dernier jeton
(`identities`, `sign_in_provider`, S16) et les dix dernières erreurs brutes
(le message anglais ne s'affiche jamais) ; `null` tant qu'un invité n'a pas
ouvert `#compte` (Firebase pas chargé). Un mot de passe changé ne révoque
que les jetons émis avant sa seconde : dans un essai, attendre 1 s entre la
connexion et le changement, sinon l'autre appareil ne passe pas en session
perdue.

**Profil (J1b, lot 2)** : `joueurs/{uid}` (pseudo et records du compte,
`src/sync/profil.ts`), lu et fusionné à chaque connexion et à chaque
ouverture de l'appli d'un compte, écrit par transaction quand l'appareil a
mieux, et à chaque record ou pseudo nouveau (pont `src/sync/pont.ts` :
rien pour un invité, anonyme compris). Les règles du dépôt gardent
`joueurs/` **fermé** (`essai()` rend faux jusqu'au lot 6) : sur le vrai
site comme à l'émulateur lancé par `emulators:start`, la synchro répond
« refuse » et garde `profil_a_ecrire` dans la session, sans rien perdre sur
l'appareil. Pour l'essayer au site de dev, charger dans l'émulateur
Firestore lancé les règles avec `essai()` ouvert (à refaire après chaque
redémarrage de l'émulateur ; jamais sur le vrai projet) :

```bash
node -e "const r=require('fs').readFileSync('firestore.rules','utf8').replace(/function essai\(\) \{\n\s*return false;\n\s*\}/,'function essai() { return true; }');fetch('http://127.0.0.1:8062/emulator/v1/projects/terramemo-geo:securityRules',{method:'PUT',body:JSON.stringify({rules:{files:[{content:r}]}})}).then(x=>console.log(x.status))"
```

`window.terramemo.comptes()` rend aussi `profil` (dernière synchro :
`etat` a_jour, cree, ecrit, refuse, echec, coupee, sans_compte, supprime ou
trop_gros ; pseudo retenu, ancien pseudo remplacé, records reçus et
envoyés) et `profil_a_ecrire` (drapeau de la session). Le pseudo se fusionne
à trois : `terramemo.pseudo.compte` (localStorage) garde le pseudo du compte
au dernier envoi ; un pseudo de l'appareil qui en diffère l'emporte, sinon
celui du compte. `terramemo.pseudo.remplace` garde l'ancien pseudo remplacé
par celui du compte, dit une fois (vue Compte ou zone du pseudo). `?sans-synchro` coupe aussi
le profil (aucune lecture de `joueurs/`).

**Envoi des séances (J1b, lot 3)** : les événements du journal qu'aucun lot
du compte ne contient partent en lots `joueurs/{uid}/lots/{lotId}`
(`src/sync/envoi.ts`, `src/sync/lots.ts`), en création seule, pour un
compte seulement (un invité ne charge rien). Une séance close (bilan,
« Terminer », vue Toucher quittée, autre partie) part aussitôt ; la séance
en cours seulement au passage en arrière-plan. Aussi à l'ouverture, au
retour du réseau, au premier plan (5 min au plus), après une connexion et
au « Réessayer » de la vue Compte. L'état de chaque lot est dans
`terramemo-synchro` (magasin `lots`). Avec les règles du dépôt (`essai()`
fermé), chaque lot est « refusé par les règles » et reste sur l'appareil ;
au site de dev, charger les règles d'essai ouvertes (commande ci-dessus).
`window.terramemo.synchro()` (sans Firebase) rend l'uid de la session,
`coupee`, le nombre d'événements, l'empreinte de l'état FSRS, les comptes
des lots (`horsLots`, séances en attente, refusées, fiches par état) et le
rapport de l'envoi de la page (dernière passe, erreurs brutes, `horsLigne`,
`quota`). Vérifié le 07/11 au site de dev avec `?emulateurs` : compte créé
dans la vue Compte, une séance Apprendre jouée par le pilote, un lot de 10
réponses en ligne au bilan, « Synchro : à jour ». `window.terramemo.version`
est le commit du build (`src/version.ts`, « +modifie » si l'arbre de
travail diffère) : les lots refusés se relancent à chaque nouvelle version.

**Lecture et union (J1b, lot 4)** : dans la même passe, sous le même
verrou et avant de composer, l'envoi lit les lots du compte
(`orderBy('fin')`, pages de 100) : depuis la marque moins 5 min
(`session.marque`) à l'ouverture et au premier plan, tout à la connexion
d'un autre compte, à la reconnexion après une déconnexion, ou quand un id
en ligne manque au journal (contrôle à l'ouverture). Les événements vont
au journal par `Memoire.fusionner` (fiches `en_ligne` et marque seulement
après) ; l'état se rejoue au repos, jamais pendant une séance active. Un
lot que la version ne sait pas lire va brut dans `a_relire`
(`terramemo-synchro`) et se relit à la version suivante, sans réseau.
`window.terramemo.synchro()` rend aussi `a_relire` (lots), `lecture`
(dernière lecture : mode, lots, événements, illisibles, relus, arrêt) et
`session` (marque, `deconnexion`, `effacement`, `connexion`,
`profil_a_ecrire`). Connexion à un compte existant avec des progrès sur
l'appareil : la question D22 (`#compte-fusion-ajouter`,
`#compte-fusion-ne-pas` puis `#compte-fusion-effacer`,
`#compte-fusion-annuler`) avant que rien ne parte ; déconnexion reprenable
(`#compte-deconnecter`, puis `#compte-deconnexion-reessayer` ou
`#compte-deconnexion-quand-meme` s'il reste quelque chose) ; session
perdue : `#compte-effacer`. Les onglets se préviennent par
`BroadcastChannel('terramemo')` : une déconnexion recharge les autres.

**Suppression, export, confidentialité (J1b, lot 5)** : vue Compte,
`#compte-vers-supprimer` (en bas), puis `#compte-supprimer-mot`
(« supprimer », casse ignorée), `#compte-supprimer-mdp` (compte
`password`) et `#compte-supprimer-ok` ; une suppression coupée laisse
`session.suppression` (`window.terramemo.synchro().session.suppression`)
et l'état `suppression` (`window.terramemo.comptes().etat`, `connecte`) :
« Suppression inachevée : reprendre ? », même formulaire. Rien ne part
pendant ce temps (ni lots, ni profil). Avec les règles du dépôt
(`joueurs/` fermé), la suppression s'arrête à la lecture du profil
(« Action non autorisée. ») : à essayer avec les règles d'essai ouvertes
(commande ci-dessus). Export : `#compte-exporter` (invité, compte, session
perdue) et `#compte-exporter-dabord` (seconde confirmation de « Ne pas les
ajouter », déconnexion qui n'a pas tout envoyé, « Effacer cet appareil ») ;
le fichier part par un Blob et un `<a download>` (`src/sync/export.ts`) ;
dans l'APK, un renvoi au site à la place (D26 a). Politique et page de suppression :
`public/confidentialite.html` et `public/suppression.html`, statiques
(`public/documents.css`), servies à la racine ; la vue `#confidentialite`
(⚙, Crédits, création de compte) insère le `<main>` de la première.
Vérifier une page construite : `npm run build && npx vite preview --port
8065 --strictPort`, puis `curl` sur `/confidentialite.html` **et son
contenu** (vite preview rend `index.html`, en 200, à toute adresse
inconnue). L'adresse de contact est celle du groupe Google de D20,
`terramemo-contact@googlegroups.com` (pages, `textes.fr.json`, « Répondre
à » des e-mails de Firebase). Le `predeploy` de Hosting (`firebase.json`)
fait échouer `npx firebase deploy --only hosting` si le marqueur
`CONTACT_A_REMPLIR` revient dans `dist/` : il a gardé la politique hors
ligne jusqu'à la création du groupe.

Supprimer un compte à l'émulateur Auth (invité anonyme que Firebase
supprimerait au bout de 30 jours, compte d'essai) : `curl -X POST -H
'Authorization: Bearer owner' -H 'Content-Type: application/json' -d
'{"localId":"<uid>"}'
http://127.0.0.1:8063/identitytoolkit.googleapis.com/v1/projects/<projet>/accounts:delete`.
Piège : le jeton d'un compte supprimé s'y rafraîchit en
INVALID_REFRESH_TOKEN, et le SDK **reste connecté** ; en production
(USER_NOT_FOUND → `auth/user-token-expired`) il se déconnecte. Le code
traite les deux (`compteDisparu`, `src/sync/firebase.ts`).

**Google sur le site (J1b, lot 6)** : `src/sync/google.ts` met Google
derrière une interface :
- `googlePopup` : la fenêtre de Google du site ;
- `googleParJeton` : un idToken, celui du plugin de l'APK (lot 7,
  ci-dessous), et celui des tests.

Le parcours :
- vue Compte, `#compte-google` (« Continuer avec Google », invité ; « Se
  reconnecter avec Google », session perdue d'un compte Google) ;
- puis la question D22, avec les mêmes boutons qu'à l'e-mail ;
- `#compte-google-aide` : seulement dans un APK sans le jeton du plugin,
  « Google arrive bientôt » (plus aucun depuis le lot 7).

**Google dans l'APK (J1b, lot 7)** : `@capawesome/capacitor-google-sign-in`
0.1.4, version figée (Credential Manager d'Android). Branché :
- `src/sync/google-apk.ts` : `registerPlugin('GoogleSignIn')` de
  `@capacitor/core` (le paquet n'est importé qu'en types : rien de lui
  dans `dist/`), `initialize({clientId: ID_CLIENT_WEB})` une fois, puis un
  `signIn()` par appel, donc un idToken neuf ; ses erreurs deviennent des
  codes `terramemo/google-…` (annule, silencieux ; sans-compte ; services ;
  reglage ; reseau ; echec) ;
- `main.ts` passe ce jeton aux comptes **dans l'APK seulement** :
  « Continuer avec Google » à l'écran de la première ouverture, dans
  ⚙ › Compte et à la reconnexion ; la suppression d'un compte Google se
  fait dans l'appli (`reauthenticateWithCredential`). L'export reste au
  site ;
- natif : `npx cap sync android` (que fait `driver.py apk`) l'inscrit dans
  `capacitor.settings.gradle` ; `capacitor.plugins.json` (ignoré par git)
  doit lister `GoogleSignInPlugin`. Jamais de `google-services.json`.

Relever l'état dans la WebView de l'APK (debug, inspectable), câble USB
de préférence (DevTools décroche sans fil) : `adb forward --remove-all`
si un driver en a laissé, puis `chrome://inspect` dans le Chrome du PC →
la WebView `io.github.micheldm974.terramemo` → *inspect* → Console, et le
relevé de l'« Essai réel de Google » (lot 6) plus bas. `erreurs` y donne
le code de l'appli, et entre parenthèses le code et le message bruts du
plugin (`terramemo/google-annule (SIGN_IN_CANCELED: activity is cancelled
by the user.)`). Le client OAuth Android (paquet + SHA-1 de la clé unique)
est dans Firebase depuis le 15/11 : `terramemo/google-reglage` (« vérifie
le réseau… ») sur un téléphone qui a un compte = le réseau d'abord (hors
ligne, Play rend le même « [16] Account reauth failed. » : A37, 15/11),
sinon ce client, ou un APK signé par une autre clé (le driver le refuse).

`window.terramemo.comptes()` rend `etat.fournisseurs` et les claims du
jeton (`identities` : `google.com` et `email`). Ses `erreurs` gardent
`auth/credential-already-in-use` ou `auth/email-already-in-use` quand un
lien a été refusé, puis rattrapé par la connexion.

Aux tests, la fenêtre ne s'ouvre pas dans node. L'émulateur Auth accepte
pour idToken les claims en JSON strict :
`GoogleAuthProvider.credential('{"sub":"s1","email":"a@gmail.com","email_verified":true}')`
(S9). Il ne regarde pas le domaine de l'adresse : `email_verified` seul
fait Google « de confiance » face à un compte à mot de passe à la même
adresse.

Au site de dev avec `?emulateurs`, la fenêtre de Google est celle de
l'émulateur. Ses comptes sont inventés : « Add new account », une adresse
et un nom.

`test:synchro` (k) montre qu'un compte Google à l'adresse Gmail d'essai
passe les règles d'essai du dépôt, et qu'une autre adresse y est refusée.

```bash
npm run test:synchro    # critère de #3 : deux appareils aux émulateurs (ports 8062 et 8063 libres), aussi en CI
python3 .claude/skills/run-terramemo/driver.py synchro --out /tmp/terramemo-synchro   # pilote ui_synchro
python3 .claude/skills/run-terramemo/driver.py suppression --out /tmp/terramemo-suppression   # pilote ui_suppression
python3 .claude/skills/run-terramemo/driver.py export --out /tmp/terramemo-export             # pilote ui_export
```

`synchro` (pilote `ui_synchro`, critère de #3 au navigateur) demande le
serveur de dev (`driver.py serve`) et les émulateurs lancés à part
(`npx firebase emulators:start --only firestore,auth --project
terramemo-geo`) ; il charge lui-même dans l'émulateur les règles du
dépôt (`essai()` ouvert s'il est encore fermé) et vide base et comptes de l'émulateur (jamais le vrai
projet), sans poser `sans-synchro`. Deux chromium sans stockage partagé :
l'appareil 1 crée un compte et joue la Révision du jour ; l'appareil 2
joue Apprendre sous La Réunion en invité, se connecte, répond « Ajouter »
à la question ; le lendemain (`?horloge=1`) il passe hors ligne
(`Network.emulateNetworkConditions`), joue une Révision, revient ;
l'appareil 1 rouvert relit. Verdict : `synchro()` égal des deux côtés
(empreinte, événements, lots en attente et refusés, `a_relire`, uid,
drapeaux), puis la déconnexion de l'appareil 2 le vide. Captures 50 à 52.
Vérifié le 07/11 : 27 événements et la même empreinte des deux côtés.
Piège : `goto` vers l'adresse de la page au fragment près ne recharge pas
(navigation dans le document) ; changer un paramètre pour rouvrir.

`suppression` et `export` (pilotes `ui_suppression`, `ui_export`, lot 5)
demandent la même chose que `synchro` et vident aussi l'émulateur ; un
seul chromium. `suppression` : compte e-mail, pseudo, une Révision partie,
⚙ › Compte › « Supprimer mon compte » ; un mot de passe faux (refusé, rien
commencé), puis deleteUser coupé (`Network.setBlockedURLs`
`*accounts:delete*`) : « Suppression inachevée », pierre tombale et
demande posées, lots partis, compte encore dans Auth ; rouverte,
« Annuler la suppression » refusé, la reprise jusqu'à « Compte
supprimé. ». État en ligne lu par les API REST des émulateurs en
`Bearer owner` (`en_ligne(uid)`). Captures 56 à 59, 62, 63. `export` :
l'invité, puis son compte, puis un appareil neuf connecté exportent
(`#compte-exporter`) ; chaque fichier reçu (`Browser.setDownloadBehavior`,
dans `--out`) a les événements du journal de la page, mêmes ids, aucun
refusé par `probleme()` (`valider_journal.mjs`). Captures 65 à 67.
Vérifiés le 16/11 (10 réponses, suppression reprise, trois exports égaux).

Chrono de l'île jusqu'au classement, par le pilote (vérifié le 06/11) : le
choix `#jouer/classe/communes/reunion` puis `#jouer-panneau [data-mode="chrono"]`
(`jouer_partie(p, "chrono", "reunion")`), chaque réponse
juste par `terramemo.ile.ecran(<cible>)` (cible :
`#barre-chrono .essai-consigne` `data-cible`), puis le pseudo dans
`#chrono-bilan .chrono-pseudo-form input` et son bouton ; le classement de
l'épreuve et le général (`#classement-btn` de l'en-tête, vue `#classement`,
part des justes de toutes les questions du Chrono, « 7,3 % » et « 91 justes
sur 1 244 » au détail) montrent le score. **Attendre ≥ 0,4 s avant chaque toucher** : les
règles refusent moins de 0,2 s par question (`temps_ms >= questions ×
200`), et un tel score n'est même pas envoyé (`vraisemblable()`,
`src/epreuve/chrono.ts`, mêmes bornes que `firestore.rules`) ; il reste
le record de l'appareil, mais le général et un nouveau pseudo prennent
pour sa série le meilleur score publiable (`recordPubliable`), et l'avis
`.chrono-classement-avis` (sous le pseudo) dit « Score refusé par le
classement… ». Chaque score part seul : un refus n'emporte ni les autres
séries ni le général ; un envoi échoué (hors ligne) a son propre avis,
« Score non publié (hors ligne ?)… », et attend dans la file
`terramemo.chrono.attente` du `localStorage` ([épreuve, période], sans le
score : `relancerAttente` renvoie le meilleur record publiable du moment).
Elle repart 3 s après le démarrage, à l'événement `online`, au retour au
premier plan (`visibilitychange`), à l'ouverture d'un classement (bloc ou
🏆), un onglet à la fois (Web Locks) ; une semaine passée en sort sans
envoi. Elle ne bouge que sur la réponse du serveur : un score refusé
d'avance (trop rapide) n'efface pas l'envoi qui attendait. Un 403 sur `documents:commit` pour
un score qui ne bat pas la place n'est pas un refus : la place est celle
du **pseudo** (en minuscules), partagée par tous ses appareils, et
`publier()` relit la place pour s'en assurer.

Publier sans jouer (serveur de dev seulement) : les modules s'importent
depuis la page, `await import('/src/vues/classement.ts')` (et
`/src/epreuve/chrono.ts`, `/src/epreuve/classement.ts`) ; un record posé
par `enregistrerPartie(localStorage, …)` part par `publierTout(pseudo)`.
Chaque `driver.Session('local')` a un profil neuf, donc un autre compte
anonyme : deux sessions sous le même pseudo = deux appareils, une place.

### Essai réel de Google (lot 6), avec l'utilisateur

Sur le vrai site, avec les adresses d'essai de l'utilisateur. Il vérifie :
- le lien d'un invité ;
- la synchro entre deux navigateurs ;
- S3, S5, S15 et S16 (étude, § 12) ;
- la suppression d'un compte Google (réauthentification par la fenêtre) ;
- ce que seul le vrai Google montre : fenêtre fermée, « Annuler » au
  consentement, autre compte choisi, autres navigateurs, jeton d'invité
  périmé, `isNewUser` en S5.

Il se fait **avec l'utilisateur, de jour**, jamais par un agent : la
fenêtre de Google demande ses comptes, et le pilote ne la passe pas
(Google refuse les navigateurs automatisés).

**Avant** :
- le lot 6 est fusionné et déployé sur Hosting par la session qui fusionne
  (`npx firebase deploy --only hosting`, § « Déploiement ») ;
  `terramemo.version` (console F12) en donne le commit ;
- comptes ouverts à tous en ligne (`essai()` de firestore.rules rend
  `true` depuis le 11/11) ;
- console Firebase › Authentication :
  - Sign-in method : Google et E-mail/Mot de passe activés ;
  - Settings › Authorized domains : `terramemo-geo.web.app` présent ;
- Google Auth Platform › Audience : **En production** (fait du 10/11,
  choix de l'utilisateur), sans liste de testeurs. Tout compte Google
  passe la fenêtre et enregistre (comptes ouverts le 11/11). L'adresse
  Gmail d'essai sert à Google, l'adresse Yahoo d'essai à l'e-mail (S15).

**Navigateurs** : Chrome sur le PC, dans **deux profils à part**, « Essai
A » et « Essai B » (menu du profil › Ajouter). Ainsi, rien ne touche aux
vrais progrès de l'utilisateur ni à son pseudo. Une fenêtre de navigation
privée sert de repli. Une fenêtre de Google qui n'y revient pas, ou
`auth/web-storage-unsupported`, est en soi un constat à noter.

Toujours ouvrir `https://terramemo-geo.web.app/?comptes`. Sur un profil
neuf, l'écran de connexion de la première ouverture vient d'abord : pour
le lien d'un invité (étape 1), « Continuer en invité » avec le pseudo
« Essai6 ». Ses entrées Google et e-mail sont le même code que ⚙ ›
Compte ; y noter en plus, au tout premier toucher de « Continuer avec
Google » sur un profil neuf (SDK pas encore en cache, préchauffé au
survol ou à l'appui), si la fenêtre s'ouvre ou si « Fenêtre de Google
bloquée : touche encore le bouton » vient.

**Pseudo d'essai : jamais « Michel ».** Supprimer le compte d'essai
demande le retrait des places de son pseudo (D27 b). Prendre « Essai6 »,
dont les places seront retirées à la fin par l'outil du propriétaire.

Relevé en console (F12, puis taper `allow pasting` si Chrome le demande) :

```js
(async () => { const c = await terramemo.comptes(), s = await terramemo.synchro(); console.table({ etat: c?.etat?.etat, uid: c?.jeton?.uid ?? s.uid, fournisseurs: String(c?.etat?.fournisseurs ?? ''), sign_in_provider: c?.jeton?.sign_in_provider, identites: Object.keys(c?.jeton?.identities ?? {}).join(','), evenements: s.evenements, empreinte: s.empreinte, attente: s.lots?.attente, refusees: s.lots?.refusees, erreurs: (c?.erreurs ?? []).map((e) => e.code).join(','), google: JSON.stringify(c?.google ?? null) }); })()
```

`google` : la dernière fenêtre de Google rendue (`isNewUser` tel que le
service le dit, `neuf` jugé par l'appli, `lie`, `rattrape` : le code du
lien refusé puis rattrapé, `mdpRetire`).

L'uid d'un invité anonyme se lit dans l'onglet Application › IndexedDB ›
`firebaseLocalStorageDb` › `firebaseLocalStorage` (champ `uid`) : le
noter avant un lien.

1. **Lien d'un invité, par Google (S16)** — profil A :
   1. Jouer › Entraînement : quelques réponses (Trouver, une série).
   2. Puis Jouer › Classé › Communes › La Réunion › Chrono, pseudo
      « Essai6 », jusqu'au bilan : la publication crée l'invité anonyme.
      Noter son uid.
   3. ⚙ › Compte. On doit voir « Continuer avec Google » en premier, au
      style de Google (pilule sombre, « G » dans un rond blanc, comme
      Light ; plus de ligne sur le domaine de Firebase depuis le 12/11).
   4. Toucher le bouton. **Noter ce que dit la fenêtre** (domaine ou
      « Terramemo »). **Fermer la fenêtre sans rien
      choisir**, et chronométrer : attendu, rien d'affiché, les boutons
      reviennent en 10 s environ ; relevé, `erreurs` finit par
      `auth/popup-closed-by-user`.
   5. Rouvrir. Choisir `<adresse Gmail d'essai>` ; **rester plus de 10 s**
      sur le choix du compte (aucun « fenêtre fermée » ne doit venir). À
      l'écran de première connexion (« Continuer » / « Annuler »), s'il
      vient, toucher **Annuler** : attendu, rien d'affiché, et noter le
      code de `erreurs` (`auth/user-cancelled` attendu). Puis rouvrir,
      même compte, « Continuer ».
   6. Attendu : « Connexion… » dès la fenêtre fermée, puis « Connecté avec
      Google : <adresse Gmail d'essai>. Tes progrès vont dans ton
      compte. », puis « Compte Google (…) » et, peu après, « Synchro : à
      jour ».
   7. Relevé :
      - `uid` = l'uid noté ;
      - `fournisseurs` = `google.com` ;
      - `identites` contient `google.com` ;
      - noter `sign_in_provider` (S16) ;
      - `google` : `lie` vrai ;
      - `attente` 0, `refusees` 0.
   8. Console Firebase :
      - Authentication : un compte Google à cet uid ;
      - Firestore : `joueurs/{uid}` (`v`, `pseudo` « Essai6 », `records`,
        `maj`) et ses `lots`, un document par séance close.
2. **Synchro entre deux navigateurs** — profil B :
   1. Jouer quelques réponses en invité.
   2. ⚙ › Compte › « Continuer avec Google », le même compte. Attendu :
      « Ajouter les progrès de cet appareil (n réponses) à ton compte ? ».
   3. **Ajouter**. Attendu : « Connecté : … Ton compte a reçu les progrès
      de cet appareil (n réponses). »
   4. Attendre « Synchro : à jour » sur B, puis recharger A (F5).
   5. Relevé des deux côtés : même `uid`, même `evenements`, même
      `empreinte`, `attente` et `refusees` à 0 ; même « Révision du jour ».
3. **S3, la fenêtre dans Chrome sur l'A37** (facultatif) :
   - un onglet de navigation privée de Chrome, **pas l'APK**, dont le
     journal ne doit pas bouger avant le 13/11 ;
   - ⚙ › Compte › « Continuer avec Google », le compte Gmail. Attendu :
     la fenêtre s'ouvre en onglet, revient, puis « Connecté : … » ;
   - Se déconnecter, puis fermer l'onglet ;
   - noter tout écart (fenêtre bloquée, retour qui n'aboutit pas).
4. **Suppression d'un compte Google** — profil A :
   1. ⚙ › Compte › Supprimer mon compte. L'avertissement nomme « Essai6 »
      (jamais « Michel »).
   2. Écrire « supprimer », puis « Supprimer définitivement ». **Noter si
      la fenêtre de Google s'ouvre** : un `reload()` passe sur le réseau
      avant elle.
   3. La fenêtre doit proposer `<adresse Gmail d'essai>` (`login_hint`).
      Si l'utilisateur a un second compte Google : le choisir d'abord
      (« Utiliser un autre compte »). Attendu : « Ce n'est pas le compte
      connecté : choisis <adresse Gmail d'essai>… », rien de supprimé. Puis
      **Authentication : aucun compte ne doit être apparu** à l'adresse de
      ce second compte (le SDK ne pose pas `autoCreate: false` sur ce
      chemin). S'il est apparu : le noter au registre et à l'étude, et le
      supprimer à la main dans Authentication.
   4. Choisir le même compte. Attendu : « Compte supprimé. », puis l'écran
      de l'invité.
   5. Console Firebase :
      - Authentication : le compte n'y est plus ;
      - Firestore : `joueurs/{uid}` réduit à la pierre tombale (`v`,
        `maj`, `supprime`) ;
      - `demandes/{uid}` = `{pseudo: "Essai6"}`.
   6. Profil B, rouvert : « Ce compte est en cours de suppression », ou
      tout de suite la session perdue (le compte n'est plus dans Auth).
      « Se reconnecter avec Google », le même compte : attendu, « Le
      compte … n'existe plus », et rien de recréé dans Authentication.
      Puis « Effacer cet appareil » le vide.
5. **S5, même adresse qu'un compte à mot de passe** — profil A, vidé par
   la suppression :
   1. ⚙ › Compte › Créer un compte avec `<adresse Gmail d'essai>` et un mot
      de passe de 8 caractères ou plus. **Ne pas** cliquer le lien de
      vérification. Noter l'uid (relevé).
   2. Se déconnecter (« quand même » s'il le demande).
   3. Un Chrono « Essai6 » : un invité anonyme.
   4. « Continuer avec Google », le compte Gmail. Attendu : pas d'erreur,
      « Connecté : <adresse Gmail d'essai>. », à la question près si
      l'appareil a des progrès ; si Google a remplacé le mot de passe,
      « Google a remplacé le mot de passe de ce compte… » (question et
      message).
   5. Relevé :
      - `uid` = celui du compte à mot de passe ;
      - `erreurs` contient `auth/email-already-in-use` (le lien refusé,
        puis rattrapé par le credential de l'erreur : ce chemin n'est
        prouvé qu'ici, l'émulateur passe par le repli) ;
      - `fournisseurs` : `google.com` seul (Google l'a emporté, comme à
        l'émulateur) ou `password,google.com` ; le noter avec
        Authentication ;
      - **`google`** : noter `isNewUser` (s'il est vrai ici, l'appli ne
        juge pas le compte neuf grâce à la date de création : `neuf`
        faux attendu), `rattrape`, `mdpRetire`.
   6. Supprimer ce compte, comme à l'étape 4.
6. **S15, lien e-mail d'un invité** — profil B :
   1. Un Chrono « Essai6 » (invité anonyme), noter son uid.
   2. ⚙ › Compte › Créer un compte avec `<adresse Yahoo d'essai>`.
   3. Attendu : « Compte créé. Un e-mail de vérification est parti… ».
   4. Relevé : `uid` = l'uid noté, `identites` contient `email` (S15,
      S16 pour l'e-mail). « Adresse non vérifiée » ; les lots sont
      refusés tant qu'elle ne l'est pas (`essai()`).
   5. Cliquer le lien de l'e-mail (boîte Yahoo), revenir, ⚙ › Compte :
      plus de ligne « non vérifiée ». « Réessayer » s'il le faut, puis
      « Synchro : à jour ».
   6. Supprimer ce compte (mot de passe).
7. **Autres navigateurs, jeton d'invité périmé** :
   1. Firefox, profil neuf (`about:profiles` › Créer) : un Chrono
      « Essai6 », puis « Continuer avec Google » (lien de l'invité).
      Attendu comme à l'étape 1 ; noter tout écart (fenêtre bloquée,
      retour qui n'aboutit pas). Supprimer le compte à la fin.
   2. Un invité dont l'onglet est resté ouvert **plus d'une heure**
      (jeton périmé, donc du réseau avant la fenêtre), puis « Continuer
      avec Google » : noter si la fenêtre s'ouvre au premier geste ou
      seulement au second (« Fenêtre de Google bloquée : touche encore le
      bouton… »).
8. **Google « pas de confiance »** (`account-exists-with-different-credential`) :
   seulement avec un compte Google à une adresse **non Gmail**. Si
   `<adresse Yahoo d'essai>` en est un : créer un compte à mot de passe à
   cette adresse (étape 6), se déconnecter, puis « Continuer avec
   Google » avec ce compte Google. Attendu : « Se connecter », l'adresse
   pré-remplie, et « connecte-toi avec ton adresse ». Sinon, écrire au
   registre que la bascule n'est prouvée qu'à l'émulateur.

**Après** :
- les places « Essai6 » du classement partent par l'outil du
  propriétaire : `npm run admin -- demandes` à blanc, lire, puis
  `--appliquer --attendu <empreinte>` (§ « Outil du propriétaire ») ;
- supprimer les profils de Chrome « Essai A » et « Essai B » ;
- noter les constats au mon registre de suivi : S3, S5 (avec `isNewUser`), S15,
  S16, ce que dit la fenêtre de Google, la fenêtre de la suppression (et
  le compte choisi par erreur), les codes de la fenêtre fermée et
  d'« Annuler », Firefox, le jeton périmé, la bascule de l'étape 8.

### Essai réel de Google dans l'APK (lot 7), avec l'utilisateur, sur l'A37

Sur le vrai APK de l'A37, son vrai journal (D30 : même `applicationId`,
même clé, l'APK d'essai **met à jour** l'appli en place). Pas d'AVD (le PC
n'a pas `/dev/kvm`). Il vérifie :
- S11 (le plugin tourne sur l'A37, Android 16), S18 (ce que nomme la
  feuille de Google), S4 (session gardée par `getAuth()`), S23 (le même
  idToken après un lien refusé) ;
- le lien Google de l'invité de l'APK, ou la connexion au compte du site,
  et la synchro avec le site ;
- la réauthentification (suppression) sans rien supprimer ;
- les textes d'erreur et les messages bruts du plugin (annulation,
  réseau), qui ont servi à écrire `src/sync/google-apk.ts`.

S19 ne s'essaie pas (le client Android existe, pas d'AVD) : elle repose sur
les messages bruts relevés aux étapes 2 et 3. S20 est déjà mesurée (6,07 →
10,06 Mo, plafond à fixer par l'utilisateur). Pour S18, la ligne du § 3.2
de l'étude sous le bouton (« Google affichera le nom du projet… ») n'est
pas codée : ce que nomme la feuille décide, avec l'utilisateur, de la
coder ou de l'abandonner.

**Avec l'utilisateur, de jour**, jamais par un agent : la feuille de Google
demande ses comptes. L'agent lance les commandes et lit la console ;
l'utilisateur touche le téléphone.

**Avant** :
- PC : rien de lourd en parallèle (pas d'émulateur Firebase, pas de
  chromium) ; A37 branché au câble, déverrouillé,
  `adb shell svc power stayon usb` ;
- **sauvegarde d'abord** : `python3 .claude/skills/run-terramemo/driver.py
  apk --installer` (depuis le dossier de la branche du lot 7). Il fait
  `sauver_journal` de l'appli en place (fichier `~/Sauvegardes/terramemo/
  journal-{date}.json`, à vérifier : nombre d'événements affiché), vérifie
  la clé stable, puis `adb install -r`. Pas d'installation si la
  sauvegarde échoue ;
- l'A37 a un compte Google (Paramètres › Comptes) et les services Google
  Play à jour ;
- noter le compte du site (s'il existe) : son adresse, pour l'étape 3.

Ne pas toucher à « Se déconnecter » ni à « Effacer cet appareil » dans
l'APK pendant l'essai : la déconnexion vide l'appareil (journal, pseudo,
records), une fois tout envoyé. Seul le compte garde alors les progrès.

1. **Ouverture** — l'utilisateur ouvre l'appli. Deux cas :
   - aucun choix gardé : l'écran de connexion vient. Attendu : « Continuer
     avec Google » en premier (pilule sombre, « G » dans un rond blanc),
     **plus de ligne « Google arrive bientôt »** ;
   - choix déjà fait (invité) : ⚙ › Compte, même attendu.

   L'agent : relevé en console (avant tout, l'uid de l'invité anonyme s'il
   y en a un, dans Application › IndexedDB › `firebaseLocalStorageDb`).
2. **Feuille refermée (annulation, S18)** — toucher « Continuer avec
   Google ». Attendu : « Google s'ouvre : choisis ton compte… », puis la
   feuille de Google en bas de l'écran. **L'utilisateur lit à voix haute
   ce qu'elle nomme** (« Terramemo », `terramemo-geo`, le domaine
   `firebaseapp.com` ?) : c'est S18. Puis il la referme par le retour
   d'Android, sans choisir. Attendu : aucun message, les boutons
   reviennent **tout de suite**. Relevé : `erreurs` finit par
   `terramemo/google-annule`, noter le message brut entre parenthèses.
   - Un texte « Connexion Google impossible : vérifie le réseau… » ici,
     sans avoir rien choisi : noter le message brut (`erreurs`) ; c'est
     peut-être une annulation que `google-apk.ts` prend à tort pour un
     réglage.
   - **Hors ligne**, encore invité : mode avion, retoucher Google (choisir
     le compte si la feuille vient). Attendu : « Réseau injoignable :
     touche encore le bouton de Google une fois en ligne. » ; noter le
     message brut (`TYPE_INTERRUPTED` attendu). Un autre texte : lire le
     code dans `erreurs`. `terramemo/google-echec` avec un message qui dit
     le réseau : corriger `RESEAU` de `google-apk.ts`. Code `auth/…` ou
     `terramemo/sdk-indisponible` (« Réseau injoignable » tout court) :
     la feuille a rendu un idToken (compte en cache) et c'est Firebase qui
     échoue ensuite, normal hors ligne, rien à corriger. Puis couper le
     mode avion.
3. **Connexion (S11, S23)** — retoucher, choisir le compte :
   - **invité sans compte en ligne** : lien de l'invité, l'uid noté
     gardé. Attendu : « Connexion… », puis « Connecté avec Google :
     … Tes progrès vont dans ton compte. » ;
   - **compte du site déjà créé** (même compte Google) : la question
     « Ajouter les progrès de cet appareil (n réponses) à ton compte ? »
     → **Ajouter**. Attendu : « Connecté : … Ton compte a reçu les progrès
     de cet appareil (n réponses). ». Relevé : `erreurs` contient
     `auth/credential-already-in-use` (le lien refusé, rattrapé par le
     **même** idToken : S23 vraie si la connexion aboutit) ;
   - puis, dans les deux cas, « Compte Google (…) » et « Synchro : à
     jour ». Relevé : `fournisseurs` = `google.com`, `identites` contient
     `google.com`, `attente` 0, `refusees` 0 ; noter `sign_in_provider`.

   Échec : noter le texte affiché et `erreurs` (code de l'appli et message
   du plugin). « Aucun compte Google utilisable » ou « réglage de
   l'appli » alors que l'A37 a un compte : client OAuth Android (paquet,
   SHA-1 `F3:97:0D:57:…:94:FA`), console Firebase › Paramètres du projet ›
   l'appli Android. Pour « Aucun compte Google utilisable »
   (`NO_CREDENTIAL_AVAILABLE`), le plugin 0.1.4 jette le message
   d'origine : `erreurs` ne montre que « No Google account is available
   on this device. », même pour un DEVELOPER_ERROR 10 ou 28444. La cause
   n'est que dans `adb logcat` des services Play, relevé au moment du
   toucher et **sans filtre** sur `GoogleSignInPlugin` (qui ne journalise
   que le texte fixe) : chercher `DEVELOPER_ERROR`, `28444`, `[10]`,
   « During get sign-in intent ». Échec du plugin lui-même (S11) : le repli est le petit
   plugin Kotlin sur Credential Manager (décision « Google dans l'APK »),
   à proposer à l'utilisateur, pas à faire d'office.
4. **Synchro avec le site** — sur le PC, `https://terramemo-geo.web.app`,
   connecté au même compte Google : même « Révision du jour », mêmes
   records ; relevé `synchro()` des deux côtés : même `empreinte`, même
   `evenements` (une fois les deux « à jour »).
5. **Session gardée (S4)** — balayer l'appli dans les récentes, la
   rouvrir : toujours connectée, sans écran de connexion, « Synchro : à
   jour ». Puis Paramètres › Applications › Terramemo › **Forcer l'arrêt**,
   rouvrir : pareil. Relevé : même `uid`.
6. **Réauthentification, sans rien supprimer** — ⚙ › Compte › Supprimer
   mon compte. Attendu : la ligne « Google te demandera de confirmer ton
   compte. », **aucun renvoi au site**. Écrire « supprimer », toucher
   « Supprimer définitivement » :
   1. **refermer la feuille** sans choisir. Attendu : aucun message, rien
      de commencé (pas de « Suppression inachevée »), relevé
      `terramemo/google-annule` ;
   2. si l'A37 a un **second** compte Google : recommencer et le choisir.
      Attendu : « Ce n'est pas le compte connecté : choisis … dans la
      fenêtre de Google. », rien de supprimé ; console Firebase ›
      Authentication : **aucun compte apparu** à l'adresse de ce second
      compte (`reauthenticateWithCredential` pose `autoCreate: false`) ;
   3. ne **jamais** choisir le bon compte ici : la suppression partirait
      (vrai compte, vrais progrès). Une suppression complète ne s'essaie
      qu'avec un compte Google d'essai ajouté exprès au téléphone, si
      l'utilisateur le veut (protocole du lot 6, étape 4, transposé).

**Après** :
- rien à restaurer si tout s'est bien passé ; journal abîmé :
  `restaurer_journal` (la sauvegarde de l'étape « Avant ») ;
- noter au mon registre de suivi : S11, S18 (texte exact de la feuille), S4,
  S23, les messages bruts relevés (annulation, réseau), le compte choisi
  par erreur à l'étape 6, et l'écran de connexion vu ou non ;
- puis la ligne « quand la connexion Google sera ouverte » de la
  politique de confidentialité (`public/confidentialite.html`) est à
  mettre à jour, nouvelle version datée.

## Outil du propriétaire (`scripts/admin/`, J1b lot 5b)

Purge, demandes de retrait et abus, sur le SDK Admin (étude § 7.5, D33 a).
**Sur le PC, à la main** : jamais sur le Pi, jamais en CI (refusé), jamais
par un agent de workflow sur le vrai projet. À blanc par défaut : il
affiche le plan et son **empreinte** (12 caractères, et la commande qui
l'exécute). `--appliquer --attendu <empreinte>` recalcule le plan et ne
l'exécute que s'il a cette empreinte, donc exactement le plan relu : une
demande, une pierre tombale, un compte inactif de plus, ou une place
réécrite entre-temps, et rien n'est fait (relire le nouveau plan, avec sa
nouvelle empreinte). `--appliquer` sans `--attendu` est refusé.
L'empreinte porte sur ce qui serait supprimé (chemins, comptes, heure lue
de chaque document), pas sur les rangs affichés. Pendant l'exécution, un
document réécrit arrête tout (`lastUpdateTime`). Sa première ligne dit sur
quoi il travaille.

```bash
npm run admin -- --aide
npm run admin -- tournee                    # à blanc : demandes, tombes, orphelins, pseudos, reperes, effectifs, salles, amis, relevé
npm run admin -- tournee --trimestrielle    # … et les comptes inactifs
npm run admin -- demandes                   # puis, après lecture : demandes --appliquer --attendu <empreinte>
npm run admin -- reperes                    # places complétées de cle et periode (sinon invisibles au 🏆)
npm run admin -- effectifs                  # joueurs classés recomptés (après demandes appliquée)
npm run admin -- pseudos                    # doublons de pseudo entre comptes, réservations (#9)
npm run admin -- salles                     # parties en direct de plus d'un jour, laissées par une appli fermée
npm run admin -- amis                       # amis, blocages, bilans, présence laissés par un compte parti
npm run admin -- bareme                     # une fois (12/11), après les règles du barème 2 : voir « Commandes »
npm run test:admin                          # tests aux émulateurs (8062, 8063 et 8064 libres), aussi en CI
```

**Cible** : avec `FIRESTORE_EMULATOR_HOST` et `FIREBASE_AUTH_EMULATOR_HOST`
posés (tous les deux), les émulateurs, sans clé (projet `GCLOUD_PROJECT`,
sinon `demo-terramemo`) ; un seul des deux est refusé. Sinon le vrai projet
`terramemo-geo`, par la clé du compte de service : le seul `.json` de
`~/Sauvegardes/terramemo/admin/`, ou le chemin de `TERRAMEMO_CLE_ADMIN` ;
une clé dans un dépôt git (celui-ci, un autre clone ou worktree, ou
atteinte par un lien, suivi) ou d'un autre projet est refusée, et
`.gitignore` ignore les noms des clés de Google. Le SDK ne s'ouvre que si
`process.env` vise la même cible. Aux émulateurs lancés à part
(`npx firebase emulators:start --only firestore,auth --project
terramemo-geo`) : `FIRESTORE_EMULATOR_HOST=127.0.0.1:8062
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:8063 GCLOUD_PROJECT=terramemo-geo npm
run admin -- …`. `TERRAMEMO_MAINTENANT` (une date ISO) déplace l'heure de
référence, aux émulateurs seulement (tests). `--json` : la sortie d'un
programme (plan, notes, actions faites).

**Commandes** (aucune ne touche aux invités anonymes, sans fournisseur :
Firebase les supprime 30 jours après leur création) :
- `inactifs` : comptes sans activité depuis 2 ans, d'après
  `metadata.lastRefreshTime` (dernier jeton rafraîchi ; à défaut la dernière
  connexion, puis la création), jamais `lastSignInTime` seul ; leurs lots
  et leur profil, puis `deleteUsers` par 1 000. Un compte bloqué pour abus
  y passe aussi, au bout de 2 ans ;
- `tombes [--finir]` : pierres tombales de plus d'un jour. Compte parti et
  lots vides : effacée si l'outil l'a déjà vue sans compte il y a plus de
  2 h (`vu_sans_compte`, écrit par l'outil seul), sinon **marquée** :
  `maj` date la pierre tombale, pas le départ du compte, qui peut n'avoir
  que quelques minutes après une suppression reprise des jours plus tard,
  et un jeton vaut encore une heure. Compte parti, lots restants : les
  lots, puis la pierre tombale marquée. Compte encore dans Auth :
  « suppression restée en route », signalée ; `--finir` la finit (lots,
  puis le compte), pierre tombale marquée. Marquée, elle est effacée par
  `tombes` relancée 2 h après au plus tôt, quand plus aucun jeton du
  compte ne vaut ;
- `orphelins` : lots et profil d'un uid absent de Auth (une pierre tombale
  est laissée à `tombes`) ;
- `demandes [--uid U] [--avec-a-juger | --garder-a-juger]` (D27 b) : pour
  chaque pseudo demandé, ses places dans chaque épreuve et chaque période
  (toujours, chaque semaine passée), **à la clé exacte**
  `pseudo.toLowerCase()` (`clePseudo`), avec rang, points et date, puis la
  demande. « Élodie » ne retire ni `elodie`, ni `ölodie` (que le masque des
  règles laisse écrire sous « Élodie »), « Michel » ni `michél` ni
  `MICHEL`. Les demandes d'un même pseudo vont ensemble. Une place écrite
  plus d'une heure après la demande n'est pas du compte supprimé : « à
  juger », gardée avec sa demande, jusqu'à `--uid U --avec-a-juger` (la
  retirer aussi) ou `--garder-a-juger` (la garder, retirer la demande).
  **Lire le plan avant `--appliquer --attendu`** : un compte d'une appli d'avant la
  réservation (#9) a pu porter le pseudo d'un autre avant de se supprimer ;
- `abus <uid>` : ses lots et son profil, puis `updateUser(uid, {disabled:
  true})`. Le jeton déjà donné vaut encore une heure : relancer une heure
  après (il ne refait que ce qui reste) ;
- `releve [--n N] [--uid U] [--taille [--max-lectures M]]` : par uid, le
  nombre de lots, **compté sans les lire** (agrégation `count()`, une
  lecture par tranche de 1 000), les plus gros d'abord, compte actif,
  bloqué ou absent ; c'est ce que fait la tournée. `--taille` lit chaque
  lot (une lecture chacun) pour ses événements et ses octets (calcul de
  taille de Firestore) : refusé avant toute lecture au-delà de M lots
  (5 000 par défaut) ; `--uid U` pour un seul compte (`n` n'est pas
  indexé : pas de somme par agrégation). Le relevé affiche ses lectures ;
- `reperes` (ticket #38) : chaque place de **toujours** et de la **semaine
  en cours** sans `cle` ou `periode` égaux à son chemin les reçoit. Le 🏆
  trouve toutes les places d'un pseudo d'une requête de groupe de
  collections sur ces deux champs (`toutesMesPlaces`) : une place écrite
  par une appli d'avant (APK, onglet pas rechargé) y est invisible tant
  qu'elle n'est pas complétée. Une place réécrite entre la lecture et
  l'exécution arrête tout (`lastUpdateTime`) : relancer.
- `effectifs` (15/12/2026) : les joueurs classés de chaque épreuve de
  **toujours** et de la **semaine en cours** recomptés (un compte par
  classement), comparés à `effectifs/{période}`, le compteur que l'appli
  tient (+1 à chaque place créée, `publier`) et que le 🏆 lit d'une lecture
  pour les épreuves où l'on n'est pas classé ; réécrit en entier s'il
  s'écarte, créé s'il manque. Il s'écarte après `demandes` appliquée (places
  retirées), et pour les places d'une appli d'avant le compteur (APK, onglet
  pas rechargé) : la tournée le montre. Un +1 de l'appli entre la lecture et
  l'exécution arrête tout (`lastUpdateTime`) : relancer.
- `pseudos` (#9) : les pseudos des profils qui se répètent d'un compte à
  l'autre (majuscules ignorées). Le garde le compte qui l'a réservé, sinon
  le plus ancien (création dans Auth) ; l'autre en choisit un nouveau à sa
  prochaine ouverture. Le plan crée `pseudos/{clé}` et `reservations/{uid}`
  de chaque compte qui n'en tient pas, et libère ceux des comptes partis
  (absents d'Auth, pierre tombale, bloqués sans profil). À relancer après
  `inactifs` et `abus` appliqués. Une réservation faite entre-temps par
  l'appli arrête tout : relancer ;
- `salles` (#9) : les parties en direct (Realtime Database, `salles/{code}`)
  créées il y a plus d'un jour, effacées avec les noms et réponses qu'elles
  portent (la politique promet 30 jours). Aux émulateurs, demande aussi
  `FIREBASE_DATABASE_EMULATOR_HOST` (sinon elle le dit et ne lit rien) ;
- `amis` (#9) : ce que laisse dans Realtime Database un compte absent
  d'Auth, à pierre tombale, ou bloqué sans profil : son pseudo chez qui l'a
  bloqué ou refusé (l'appli ne peut pas l'effacer, la politique promet
  30 jours), tout le reste si l'appli d'avant les amis l'a supprimé. Après
  `tombes`, `inactifs` et `abus` ; mêmes émulateurs que `salles` ;
- `bareme` (une fois, décision « Barème et classements » du 12/11/2026,
  #30 ; pas dans la tournée) : chaque place du barème 1 (`bareme` 1 ou
  absent : ~1 000 points par juste) des classements de **toujours** et de
  la **semaine en cours** réécrite `{points: justes, bareme: 2}`, le reste
  du document intact, jamais effacée ; celles des semaines passées (plus
  affichées) comptées, laissées ; une place déjà au barème 2, d'un barème
  inconnu ou aux justes illisibles, laissée (dite au plan). **Quand** :
  juste après `npx firebase deploy --only firestore` des règles du barème 2
  (sans quoi une place v1, ~1 000 × justes, ne serait jamais battue :
  `progresse()` la compare d'ici là par ses justes, son filet), **avant**
  le site ; `bareme` à blanc, lire, puis `bareme --appliquer --attendu
  <empreinte>` (l'empreinte porte aussi les points écrits). Une place
  rejouée entre-temps arrête tout (`lastUpdateTime`) : relancer. Relancée
  après coup, elle n'a plus rien à faire (« 0 place à convertir »).

**Tournée** :
- **mensuelle** (la politique promet 30 jours au plus pour les demandes) :
  `tournee` à blanc, lire, puis `demandes`, `tombes`, `orphelins`, `pseudos`,
  `reperes`, `effectifs` (après `demandes`, qui retire des places), `salles` et `amis`, chacune
  `--appliquer --attendu <son empreinte>` (la tournée donne celle de chaque
  tâche, la même que la commande seule) ; **2 h après au moins, le même
  jour**, `tombes` encore (à blanc, puis `--appliquer --attendu`) : il
  efface les pierres tombales marquées le matin (sinon elles attendraient
  un mois, au-delà des 30 jours promis) ; trancher les places « à juger » et
  les suppressions restées en route (`tombes --finir --appliquer`) ;
  regarder le relevé (un uid qui grossit hors de proportion : `abus`) ;
- **trimestrielle** (2 ans et 3 mois d'inactivité au plus) : `tournee
  --trimestrielle`, puis `inactifs --appliquer --attendu <empreinte>`.

Coût : des appels ordinaires de Spark, sur le quota de 50 000 lectures
par jour **partagé avec l'appli** (dépassé, la synchro et les classements
de tous les joueurs échouent jusqu'à 11 h, heure de La Réunion). `tombes`
lit tout `joueurs/` (`supprime` n'est pas indexé), `releve` un profil et
un comptage par uid (`--taille` : chaque lot), `demandes` une place
par épreuve et par période (les semaines s'accumulent) et deux ou trois
comptes par place trouvée.

## Déploiement (Firebase Hosting, projet `terramemo-geo`)

```bash
npm run build && npx firebase deploy --only hosting
python3 .claude/skills/run-terramemo/driver.py smoke --url https://terramemo-geo.web.app/
npx firebase deploy --only firestore    # après un changement de firestore.rules ou des index
```

Depuis le PC, juste après le commit. **`deploy` publie `dist/` tel qu'il
est sur le disque, pas le dernier commit** : rebâtir juste avant, sur un
arbre propre (`git status`).
Dans un worktree, `npm run photos:restaurer` avant le build (les WebP des
photos sont hors de git ; le `predeploy` refuse sans eux : « Photos des
fiches »).

**Règles d'abord** quand un sujet ouvre ses épreuves classées (étude J2
§ 8.2) : `npx firebase deploy --only firestore` (après `npm run
test:regles`), puis Hosting. Sinon chaque publication des nouvelles
épreuves, et le général qui les compte, est refusée (« Score refusé par le
classement »). Les épreuves d'un sujet s'ouvrent dès qu'il entre dans
`EPREUVES_SUJETS` (`src/epreuve/chrono.ts`), sans date de bascule
(décision « Ouverture des épreuves d'un sujet », 12/11) : les règles
partent d'abord, puis le site. Un APK bâti avec ce code les a toutes,
mers comprises (lot 3b, partie B : `chrono:mers:mers`,
`sansfaute:mers:mers`, ouvertes avec ce code, sans date) ; un APK bâti
entre le lot 2 et le 12/11 ouvre seul capitales et drapeaux le 16/11
(l'ancienne bascule datée) ; un plus ancien ignore les capitales et les
drapeaux (un APK d'avant le lot 1 les deux, un APK du lot 1 les
drapeaux), et tout APK d'avant ce code ignore les mers : il publie un
général plus bas, refusé sans bruit (étude J2 § 3.2), et son 🏆 montre
un autre total que le site : rebâtir l'APK de l'utilisateur, de jour,
après `sauver_journal` (pas sur l'A37 avant la fin de la semaine d'usage
du J1a, le 13/11). Le général des règles monte à chaque sujet ouvert :
**1244** avec les mers (390 + 24 + 390 + 390 + 50 : `BORNE_GENERAL`, que
`tests/chrono.test.ts` compare aux règles ; 1194 avant, avec les
capitales et les drapeaux) ; des règles d'avant ce code (1194, sans la
clé `mers`) refuseraient les épreuves des mers et le général de qui y a
joué : **règles d'abord** (`npm run test:regles`, puis `npx firebase
deploy --only firestore`), puis Hosting.

Le compteur des joueurs classés (`effectifs/{période}`, 15/12/2026) de
même : **règles d'abord** (sans elles, la transaction de `publier` est
refusée et le score part seul, sans compteur), puis Hosting, puis
`npm run admin -- effectifs` (à blanc, puis `--appliquer --attendu`) pour
remplir le compteur des places d'avant.

Le pseudo unique par compte (#9, 26/12/2026) : **règles d'abord**, puis
`npm run admin -- pseudos` (à blanc, puis `--appliquer --attendu`), qui
réserve aux comptes existants dans l'ordre de leur création, **puis**
Hosting : sinon un doublon va à qui ouvre le nouveau site le premier. Des
règles d'avant refuseraient la transaction du profil (le pseudo et les
records d'un compte ne partiraient plus).

La recherche des places par pseudo (ticket #38) : `npx firebase deploy
--only firestore` d'abord (règles et index `scores` (cle, periode) de
groupe de collections), **attendre l'index construit** (« Ready » dans la
console Firebase, Firestore → Index ; une requête refusée « requires an
index » d'ici là), puis `npm run admin -- reperes` (à blanc, puis
`--appliquer --attendu`), **puis** Hosting : sans index ou sans places
complétées, le 🏆 du site ne trouverait pas les places.

Le quiz général (lot 4b, #26) de même : ses classements
`quiz:general:facile` à `expert` (`quizValide`, `tempsQuiz` : 200, 250,
260 et 168 s au plus) s'ouvrent avec ce code (D50 c : les quatre sujets
du J2 livrés), hors du général. Des règles d'avant le refusent (« Score
refusé par le classement ») : **règles d'abord**, puis Hosting. Un APK
d'avant ce code n'a pas de quiz.

## Pièges

- **Après une erreur, rien ne vient seul** (décision « Correction gardée
  jusqu'au toucher », 15/12 ; `src/vues/suite.ts`) : au quiz, au Chrono, à
  Sans faute et à Reconnaître (QCM d'une séance compris), la correction
  reste jusqu'au toucher. Un scénario qui répond faux appelle
  `continuer(p)` (le « Continuer » montré, `.essai-continuer` ; sans
  attente, rien) avant d'attendre la question suivante ou le bilan, sinon
  il attend pour rien. Un toucher de la carte passe aussi, mais pas dans
  la demi-seconde qui suit l'erreur (`GARDE_SUITE_MS`).
- **Serveur de dev qui sert des modules périmés** : si sa sortie dit
  `ENOSPC: System limit for number of file watchers reached`, la limite
  d'inotify du PC (`fs.inotify.max_user_watches`, 65 536, partagée avec
  VS Code et les autres sessions) est atteinte, et Vite ne voit plus les
  changements (vu le 07/11 : un `main.ts` d'avant servi sans erreur).
  `android/` et `dist/` ne sont plus surveillés (`vite.config.ts`) ; si ça
  revient, relancer `serve` après chaque modification.

- **Event Timing est faussé par `chromium-*` en nouveau headless**, pas
  par le headless en général : sur nos touchers (Caraïbes au zoom 1), la
  présentation n'y est signalée qu'au prochain événement, d'où des
  secondes en escalier décroissant (JAM 5304, GRD 4768 … TTO 1024 ms).
  chrome-headless-shell, sur la même suite, donne 16 à 40 ms partout :
  c'est le binaire par défaut du driver (`--binaire`). Un escalier pareil
  sur le téléphone serait donc un vrai défaut à creuser, pas cet artefact.
- Headless tourne à 60 Hz et `--ralenti` ne ralentit que le fil principal
  du moteur de rendu (ni compositeur, ni rastérisation, ni GPU, **ni les Web
  Workers**) : le PC avantage le rendu `css`. En webgl, le maillage se fait
  dans un Worker : à ×4, `maillage.worker.maillage_ms` vaut 208 à 224 ms
  contre 241 à 259 à ×1 (relecture de l'assemblage). Toutes les durées du
  relais à ×4 (`apres_affichage_ms` de la première visite surtout) sont
  donc trop optimistes : sur un téléphone lent, le maillage de la
  première visite durerait jusqu'à ~4 fois plus. Seul le téléphone le dit. En canvas, à l'inverse, le PC sans GPU
  rastérise le canvas au processeur : ses images perdues à ×4 ne disent
  rien du téléphone, `dessin_ms` (le script) se compare mieux. Seul le
  téléphone tranche.
- Les mesures du PC sont faussées si la machine est chargée (autre build,
  autre session) : relancer au calme avant d'en conclure quoi que ce soit.
- `dist/` est partagé : `apk` et `npm run build` le réécrivent ; `serve
  --preview` construit ailleurs exprès.
- `vite preview` renvoie `index.html` à toute adresse inconnue : un
  fichier de `/geo/` absent y répond 200… en HTML (smoke le voit au JSON
  invalide). Firebase répond 404 (pas de rewrites dans `firebase.json`).
- Changer le rendu ou la projection dans ⚙ recharge la page (mesures d'un
  chargement propre) ; `?rendu=`, `?projection=`, `?mesures=1` font de
  même par l'adresse.
- `http://<ip du PC>:8060` (`serve --lan`) n'est pas un contexte sûr sur le
  téléphone (service worker refusé : le site n'y marche pas hors ligne) :
  préférer `adb reverse`.
- **Service worker et build changé** : un onglet resté ouvert sur `serve
  --preview` garde l'ancien build jusqu'au rechargement suivant ; hors
  ligne, jusqu'à deux rechargements (« Service worker »). Les
  commandes du driver partent d'un profil neuf, `mesurer` sur le téléphone
  vide d'abord le service worker : seul l'œil sur un Chrome gardé est
  concerné.
- Arrêter un serveur : `fuser -k -n tcp 8060`, jamais `pkill -f` (la tâche
  de fond de `serve` finit alors en code 137 : attendu). Émulateurs :
  `fuser -k -n tcp 8062 8063`.
- Jouer garde la dernière partie lancée dans le `localStorage`
  (`terramemo.jouer.derniere` : branche, sujet, série, exercice, ou
  `{"quiz": "moyen"}` pour le quiz ; ses choix marqués à chaque niveau,
  ignorée si elle n'est plus dans l'arbre). Le profil neuf
  du pilote part sans elle ; `terramemo.toucher.mode` et
  `terramemo.toucher.serie` ne servent plus (restes sans effet).
- Ids de l'arbre de Jouer : à la racine, `quiz` (`data-racine`, le niveau
  `#jouer/quiz` et ses `data-difficulte` : `facile`, `moyen`, `difficile`,
  `expert` ; sa partie est la vue `#quiz`, ses classements
  `quiz:general:<difficulté>`, hors du général), puis les branches
  `entrainement`, `classe` ; sujets
  `pays`, `communes` ; séries `tous`, les continents en anglais (`South
  America`, `%20` dans l'adresse), `reunion` ; exercices `localiser`,
  `nommer`, `chrono`, `sansfaute` (`minute`, retiré le 12/11, est
  réservé : jamais réutilisé). L'Essai J0 (série `essai`)
  n'est que dans ⚙ (`#reglage-essai`).
- L'historique de Jouer et des parties vit dans `src/navigation.ts`, testé
  avec un historique factice (`tests/navigation.test.ts`) : chaque entrée
  garde la pile des adresses d'avant (`history.state`), « ‹ », « × » et
  les retours des parties remontent l'historique (`history.go`, différé)
  au lieu d'empiler. Une traversée donne popstate PUIS hashchange (Chromium
  aussi pour un lien) : le second, qui lit encore l'ancienne ancre, est
  ignoré quand la navigation vient de demander un `go` (sinon double
  remontée). « × » ne rouvre une vue de partie que si elle a encore
  quelque chose à montrer (`aMontrer()`), sinon la carte ou la Saisie.
- Le retour d'Android dans l'APK remonte l'historique de la WebView, donc
  Jouer d'un niveau à la fois, comme le retour du navigateur ; à la racine
  (la carte), l'appli passe en arrière-plan (`src/retour-android.ts`,
  plugin `@capacitor/app` : sans écouteur, il ne ferait rien à la racine,
  et sans plugin le retour fermait l'appli à tout niveau). Le pilote ne le
  joue pas : à essayer au doigt sur l'A37 après un `apk --installer`.
- Petits écrans (320 × 560) : la mention de l'IGN passe sur deux lignes
  (sous ~370 px) et la barre de Nommer couvre le bas de l'île, d'où un vol
  vers la commune demandée (`doitCadrer`) ; à 384 px (Galaxy A37), l'île
  tient entière au-dessus de chaque barre.

## Dépannage

| Symptôme | Cause et correctif |
|---|---|
| `ECHEC : rien ne répond sur http://localhost:8060/` | `serve` non lancé. |
| `Port 8060 is already in use` | Un `serve` traîne : `fuser -k -n tcp 8060`. |
| `carte pas prête en 60 s` | Erreur de chargement (voir `erreur de la page`), ou `/geo/` absent : `npm run geodata`. |
| `aucun chromium dans ~/.cache/ms-playwright` | `npx playwright install chromium chromium-headless-shell` dans un dossier jetable. |
| `aucun téléphone prêt pour adb (… unauthorized)` | Accepter l'empreinte du PC sur le téléphone ; sinon `adb kill-server`. |
| `port 8061 déjà pris` (`--ws`) ou `/json/version` muet | Un `adb forward` est resté : `adb forward --remove-all`. |
| `aucune page dans la WebView` | APK de release (pas de DevTools) ou appli fermée : `apk --installer`. |
| Mesure du téléphone figée, `pas de réponse du navigateur` | Écran éteint ou verrouillé : `adb shell svc power stayon usb`, déverrouiller. |
| Gradle : `JAVA_COMPILER` ou SDK introuvable | Passer par `driver.py apk` (JDK 21, `ANDROID_HOME`). |
| `licences/android.json périmé` (`apk`, CI Android) | Capacitor ou AndroidX a changé ses bibliothèques : `npm run licences:android`, puis `npm test` (un nouveau groupe Maven va sous une ligne de `credits.android`, sa licence vérifiée ; les avis des AAR de Google, `licences/android-avis.json`, refaits par le même script). |
| `… sans avis de tiers (licences/android-avis.json)` (build) ou `AAR absent du cache de Gradle` | Un artefact Google de `android.json` a changé sans relevé de ses avis : construire l'APK (`cd android && ./gradlew assembleDebug`, AAR au cache), puis `node licences/android.mjs --avis` et `npm test`. |
| Build : `… n'est sous aucune ligne de textes.credits.android` | Même cause : ranger le groupe sous une ligne de `credits.android` (`textes.fr.json`), après avoir vérifié sa licence. |
| APK : « Connexion Google impossible : vérifie le réseau… » (`terramemo/google-reglage`) | Le plus souvent le réseau : hors ligne, Play rend « [16] Account reauth failed. », comme pour un client manquant (A37, 15/11), et `navigator.onLine` reste vrai sous un VPN toujours actif (Tailscale de l'A37). Sinon : client OAuth Android absent ou SHA-1 d'une autre clé (S19, piège 28444 de Light) ; ou `GoogleSignInPlugin` absent de `capacitor.plugins.json` (APK construit sans `cap sync`) : `driver.py apk`. Message brut dans `terramemo.comptes().erreurs`. |
