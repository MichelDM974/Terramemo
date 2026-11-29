# Photos des fiches (#34)

Conception : `docs/etudes/2026-11-16-fiche-lieu-conception.md`, § 3 et lots P1 à P3 ;
écarts du code au lot P2 : § 22 de la même étude.

## Où on en est (29/11/2026)

Le lot P2 est sur `main` (fusion a8499c0) et **en ligne depuis le 29/11/2026**.

1. **Relecture** : les 332 lieux sont relus. Des agents ont choisi les photos, chacun
   sur la planche de contact des candidats d'un lieu, d'après la règle de la page de
   relecture. L'utilisateur a validé leurs choix sur http://localhost:8064/planche
   (décision « Photos choisies par des agents, validées sur une planche »). Résultat :
   1 227 photos gardées (1 213 fichiers, dont 13 servent à deux fiches), 16 lieux sans
   photo (raison dans `aucune`) et 53 notes de doute. La relecture à la main du 28/11
   au soir n'était arrivée dans aucun `choix.json`, cause non trouvée. Depuis, la
   planche confirme chaque enregistrement (« … enregistré dans choix.json »).
   **Corriger plus tard** : `npm run photos:relecture` **depuis `main`** (la branche
   `photos-p2` est close), puis `/planche` ou la page de relecture, `photos:traiter`,
   commit de `choix.json` et `licences.json`, build et déploiement.
2. **Versions gardées de Hosting bornées à 10** (28/11/2026), par l'API de Hosting
   plutôt que la console : `PATCH
   https://firebasehosting.googleapis.com/v1beta1/sites/terramemo-geo/config?updateMask=maxVersions`
   avec `{"maxVersions": "10"}` (jeton de firebase-tools, `getAccessToken` de
   `node_modules/firebase-tools/lib/auth.js`). Un `GET` de la même adresse rend
   `"maxVersions": "10"` (avant : 999999). Dans la console : Hosting, historique des
   versions, « Release storage settings ».
3. **Traitement** : `--max 50`, puis les 1 213 photos (S50 : aucun échec, une requête
   à la fois). Copie sous `~/Sauvegardes/terramemo/photos/` (2 426 WebP, 139 Mo).
4. **Rendu** : pilote sur les vraies photos (le Japon, Cilaos, les îles Marshall, les
   Crédits), au téléphone et sur PC, en local puis sur le site en ligne. Aucun défaut ;
   les vignettes se chargent une à une, au défilé. **S52 reste à voir sur l'A37** : une
   vignette de 480 × 320 est-elle nette dans la fiche du téléphone ?
5. **Déploiement d'essai** (29/11/2026) : 3 062 fichiers dans `dist/` (147 Mo), 2 758
   envoyés en 42 s.
   - **S48 tenue** : Hosting a accepté une version de 3 064 fichiers (142,8 Mo), sans
     limite de fichiers.
   - **S49 fausse**. À l'envoi, un fichier inchangé ne part qu'une fois : le second
     déploiement n'a envoyé aucun des 3 062 fichiers. Mais au stockage, chaque version
     compte entière : la métrique `firebasehosting.googleapis.com/storage/total_bytes`
     de Cloud Monitoring, mesurée toutes les 8 h, est passée de 103,9 Mo à 20,1 Mo
     (10 versions de 2,0 Mo) quand la borne de 10 est entrée, puis à 301,8 Mo après
     les deux déploiements d'essai (8 × 2,0 + 2 × 142,8 Mo). Avec les photos, le
     plafond est d'environ 1,43 Go (10 × 143 Mo), sous les 10 Go de l'offre gratuite
     (`storage/limit` : 10 737 Mo). D'où la borne à 10 : sans elle, chaque déploiement
     ajouterait 143 Mo.
   - `curl -sI` d'une photo : `cache-control: public, max-age=31536000, immutable`.
     Une liste `photos/l/<id>.json` répond `no-cache`.
6. **S54 tenue** (lecture des licences) : 1 213 photos, toutes en CC BY, CC BY-SA, CC0
   ou domaine public, aucune en GFDL seule. Une photo recadrée et réduite est une
   adaptation : sous CC BY-SA, elle garde sa licence, ce que disent « Photo recadrée :
   {auteur} · {licence} · Commons » et la phrase des Crédits (« Photos recadrées et
   réduites ; chacune garde la licence de son auteur. »). Le site autour (code, cartes,
   autres données) ne devient pas une adaptation d'une photo posée à côté (une
   collection, au sens des CC), donc il ne change pas de licence.

Le lot P3 (l'APK : vignettes embarquées, plein écran en ligne ; D59 d : l'archive des WebP
jointe à une release GitHub ; `verifier.mjs --reseau`) vient après.

## Fichiers

| Fichier | Rôle | Versionné |
|---|---|---|
| `candidats.json` | 10 candidats par lieu (`npm run photos:candidats`, lot P1) | oui |
| `choix.json` | la relecture de l'utilisateur (`npm run photos:relecture`) | oui |
| `licences.json` | par photo traitée : auteur, licence, titre, page, point, noms et SHA-256 des deux WebP, versions de Pillow et de libwebp (`npm run photos:traiter`) | oui |
| `public/photos/v/<nom>.webp` | vignette 480 × 320, WebP qualité 60 | non (D59) |
| `public/photos/p/<nom>.webp` | plein écran 1 080 × 720 | non (D59) |
| `photos/l/<id>.json`, `photos/credits.json` | écrits par le build (`listes.mjs`, plugin de `vite.config.ts`) : une liste par lieu (vide sans photo), les crédits | non (build) |

Le nom d'un WebP : les 10 premiers caractères hexadécimaux de son SHA-256 ; la vignette
et le plein écran ont chacun le leur.

## Commandes

```bash
npm run photos:relecture                 # relire (lot P1)
npm run photos:traiter                   # télécharger, recadrer, WebP, licences.json (Pillow)
npm run photos:traiter -- --max 50       # les 50 premières seulement
npm run photos:traiter -- --elaguer      # retirer de public/photos/ les WebP cités par rien
npm run photos:restaurer                 # un arbre de travail neuf : les WebP depuis ~/Sauvegardes
npm run photos:verifier                  # public/photos/ contre licences.json
node geodata/photos/verifier.mjs --dist  # dist/ (le predeploy de firebase.json)
```

**Arbre de travail neuf** (un `git worktree`, la CI) : il n'a aucun WebP. Les listes
s'écrivent quand même (les tests tournent partout), mais un build à déployer demande
d'abord `npm run photos:restaurer`, sinon le predeploy refuse.

**Photo gardée pas traitée** : une photo gardée d'un lieu relu sans ligne dans
`licences.json` (`photos:traiter` oublié, ou arrêté par `--max`) manquerait au site
sans un mot (les listes l'omettent) : `verifier.mjs`, `--dist` comme `--public`, refuse
(code 1) et la nomme, comme une ligne sans licence, une page hors de Commons ou un lien
de licence qui n'est pas en https. Un traitement partiel ne se déploie donc pas.

## Lieux d'essai (pilote, sans réseau)

`tests/photos-essai/choix.json` (le Japon, Cilaos, Salazie ; un lieu en cours, le golfe
d'Aden sans photo) et `tests/photos-essai/sources.py` (des images fabriquées, marquées
« ESSAI ») :

```bash
D=/chemin/hors/du/depot
mkdir -p $D/donnees && cp tests/photos-essai/choix.json $D/donnees/
python3 tests/photos-essai/sources.py tests/photos-essai/choix.json $D/src
python3 geodata/photos/traiter.py --donnees $D/donnees --vers $D/donnees/photos --sans-sauvegarde --sources $D/src
TERRAMEMO_PHOTOS_DONNEES=$D/donnees python3 .claude/skills/run-terramemo/driver.py serve
```

Le serveur (et `vite build`) lit alors `choix.json` et `licences.json` dans `$D/donnees`,
et sert les WebP de `$D/donnees/photos/` : rien n'est écrit dans `public/`.
