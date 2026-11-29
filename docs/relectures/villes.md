# Villes du J4 : la liste à relire avant les épreuves

*Écrit par `npm run geodata -- --seulement villes` (`geodata/villes.mjs`) avec `public/geo/villes.json` et `villes.fr.json` : ne pas éditer ce fichier, il est refait à chaque passage. Ticket #6, lot 4a ; étude `docs/etudes/2026-11-25-j4-conception.md`, § 4.1 et § 4.6 (D608, D622 a ; S604). Extrait de Wikidata du 2026-11-29, vues de la Wikipédia en français du 2025-11-01 au 2026-10-31.*

Rien n'est visible dans l'appli : les deux fichiers ne sont lus par aucun écran avant le lot 4b (exercices, carte de la mémoire, recherche). Ce qu'on te demande : **relire la liste** (D608 : « liste montrée avant les épreuves ») et trancher les questions ci-dessous ; un échange se fait dans `geodata/villes-main.json` (ajouts, retraits, une raison par ligne), puis le build refait la liste et cette fiche.

**La règle (D608 a, que tu as retenue).** Le vivier : les lieux habités de Wikidata d'au moins 100 000 habitants et 90 Wikipédias, plus toutes les capitales des pays et des territoires (931 villes rattachées). Chacune a un **rang combiné**, celui du quiz (D48 b) : la moyenne de son rang par nombre de Wikipédias et de son rang par vues de la Wikipédia en français sur 12 mois. On prend les 200 premières, **au plus 6 par pays**, puis chaque continent est porté à **10 villes au moins** (la suivante du continent entre, la moins connue d'un continent qui en a plus sort). Le pays et le continent sont ceux du **rattachement calculé** (D622 a) : l'entité de la carte dont le tracé de fait contient le point (ou à moins de 25 km de sa côte) ; le pays de Wikidata (P17) ne sert qu'à vérifier. Les villes de Taïwan et du Kosovo suivent le paquet optionnel, en plus des 200 : leur capitale toujours (D622 a nomme Taipei et Pristina), une autre si son rang passe la coupe du rang (place 250, la moins connue des villes prises par le rang, avant les planchers).

**Le résultat.** 200 villes (et 2 du paquet optionnel), dont 114 capitales de pays et 3 capitales de territoires : Europe 85, Amérique du Nord 14, Amérique du Sud 11, Afrique 29, Asie 51, Océanie 10. 8 pays ont leurs 6 villes (Allemagne, Australie, Espagne, États-Unis, France, Italie, Royaume-Uni, Russie). Le plancher a fait entrer Auckland, Adélaïde, Papeete, Port Moresby, et sortir La Havane, Wrocław, Windhoek, Almaty.

## Ce que tu as à trancher

1. **La liste (D608).** 202 villes au tableau 1, et les 10 suivantes de chaque continent au tableau 2. Faut-il en échanger (une ville du tableau 2 pour une du tableau 1, du même continent) ? Recommandation : **la garder telle quelle** pour la première version, sauf une ville qui te paraît inconnue d'un Français moyen ; le niveau facile du quiz (lot 4b) prendra de toute façon les plus connues.
2. **Les plafonds et les planchers.** 8 pays sont au plafond de 6 (Allemagne, Australie, Espagne, États-Unis, France, Italie, Royaume-Uni, Russie) ; 10 par continent. Recommandation : **les garder** (D608) ; ils évitent une liste faite de villes chinoises, américaines et indiennes que personne ne place.
3. **Les villes des territoires (5 : Hong Kong, Macao, Gibraltar, Nuuk, Papeete).** Elles sont dans la table des contestées, comme le demande D622 a pour toute ville hors d'un pays jouable : hors du plafond de leur souverain (Hong Kong ne compte pas dans les 6 de la Chine), affichées avec le statut de la fiche du lieu. Recommandation : **d'accord**, c'est la règle de la fiche d'un lieu.
4. **Les villes contestées (2 : Jérusalem, Nicosie ; paquet optionnel : Taipei, Pristina).** Leur texte affiché est au tableau 4. Te va-t-il, ville par ville ? Recommandation : **les textes proposés**, calqués sur ceux des fiches des zones (qui tient, qui revendique), sans rien de plus.
5. **Les villes très proches (2 paires à moins de 25 km : Kinshasa et Brazzaville, 7 km ; La Haye et Rotterdam, 21 km).** Au lot 4b, toucher l'une près de l'autre serait faux (D610). Recommandation : **garder les deux** quand elles sont connues toutes deux (on apprend justement à les distinguer), et retirer la moins connue sinon ; à toi de dire lesquelles.
6. **Les capitales hors de la liste (86, tableau 6).** La règle prend les capitales au vivier, pas d'office dans la liste ; les plus connues de celles qui restent dehors : La Havane (place 247), Windhoek (place 248), Port-au-Prince (place 254), Nouakchott (place 260), Vaduz (place 262), Saint-Domingue (place 263), Khartoum (place 267), Podgorica (place 268). Recommandation : **ne pas forcer les capitales** (l'exercice des capitales existe déjà) ; un ajout à la main pour une capitale que tu veux voir.
7. **Les villes-États et les items qui sont un pays ou un territoire** (Singapour, Monaco, Hong Kong, Macao, Gibraltar). Leur rang est celui de l'article du pays ou du territoire, très lu : Monaco est 2e, Singapour 3e. La Cité du Vatican est retirée (tableau 3 : son point est dans Rome). Recommandation : **les garder** : ce sont des villes qu'on place, et leur rang au quiz facile est juste.
8. **Les noms.** Une capitale garde son nom de l'exercice des capitales ; les autres prennent le libellé français de Wikidata, sauf une ligne de `noms`. Les alias (tableau 3) sont ceux de la recherche (Mumbai pour Bombay). En vois-tu un faux ou un manquant ? Recommandation : **ceux proposés**.
9. **La part de l'Europe (85 villes sur 200).** Les vues de la Wikipédia en français tirent vers l'Europe, la France et l'Afrique francophone (vues sur 12 mois : Bamako 83 978, Lagos 71 246 ; Ouagadougou 61 154, Nairobi 37 593). C'est le public de l'appli ; un plancher plus haut (15 par continent) donnerait plus d'Amérique du Sud et d'Océanie. Recommandation : **garder 10** : les villes que l'Océanie ou l'Amérique du Sud gagneraient (tableau 2) sont peu connues d'un Français.
10. **Les villes contestées restées dehors (12, tableau 7 ; les mieux classées : Sébastopol (place 278), Donetsk (place 441), Diego Garcia (place 512), Laâyoune (place 549), Tiraspol (place 656)).** Le § 4.6 proposait Sébastopol et Laâyoune ; le rang les laisse dehors. En faire entrer une, avec son texte affiché ? Recommandation : **non pour la première version** ; Sébastopol seulement si tu le veux, avec le texte du § 4.6 (« Crimée, tenue par la Russie, revendiquée par l'Ukraine »).

## Comment corriger

- Une ville en plus ou en moins : `geodata/villes-main.json`, `ajouts` ou `retraits` (Qid, nom, raison), puis `npm run wikidata -- --villes` pour un ajout hors du vivier, et `npm run geodata -- --seulement villes`. Un ajout prend la place de la moins connue ; il compte dans les 6 de son pays.
- Un nom ou un alias : `noms`, `alias` de la même table (une capitale garde le nom de `public/geo/capitales.fr.json`, qu'on corrige dans `geodata/capitales-main.json`).
- Le texte d'une ville contestée : `geodata/villes-contestees.json` (`affiche`, `raison`).
- Un nouvel extrait (des vues plus récentes) : `npm run wikidata -- --villes --frais`, qui vide le cache `geodata/raw/wikidata-villes/` (≈ 70 min de vues) ; sans `--frais`, l'extrait est refait depuis le cache, à la même date.
- Les nombres de la règle : `CIBLE`, `PLAFOND_PAYS`, `PLANCHER_CONTINENT` de `geodata/villes.mjs` ; la liste figée de `tests/donnees-villes.test.ts` est à refaire avec (elle fait échouer la CI tant que la nouvelle liste n'est pas relue).

Colonnes : **combiné**, le rang combiné (moyenne des deux rangs ; plus petit = plus connu) ; **place**, la place dans le vivier par ce rang ; **Wikipédias**, le nombre d'articles ; **vues**, celles de l'article de la Wikipédia en français sur 12 mois. **Rattachement** : le nom du pays de la carte ; un * marque le texte d'une ville de la table des contestées (tableau 4), affiché à la place. **Habitants** : la déclaration la plus récente du meilleur rang de Wikidata, et son année (la ville, ou la commune, ou la municipalité selon l'item : Chongqing compte toute sa municipalité).

## 1. Les 202 villes, par continent

### Europe (86)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 1 | Paris | France | 2 103 778 (2023) | capitale | 1 | 1 | 291 | 1 160 417 |
| 2 | Monaco | Monaco | 38 857 (2025) | capitale | 6,5 | 2 | 269 | 402 271 |
| 5 | Londres | Royaume-Uni | 8 799 728 (2021) | capitale | 12 | 5 | 285 | 260 620 |
| 7 | Rome | Italie | 2 743 851 (2026) | capitale | 21 | 7 | 274 | 202 130 |
| 9 | Madrid | Espagne | 3 506 730 (2025) | capitale | 29,5 | 9 | 258 | 177 819 |
| 11 | Berlin | Allemagne | 3 700 577 (2025) | capitale | 36 | 11 | 272 | 134 864 |
| 15 | Prague | Tchéquie | 1 397 880 (2025) | capitale | 42 | 15 | 224 | 182 168 |
| 16 | Vienne | Autriche | 2 028 289 (2025) | capitale | 44 | 16 | 244 | 137 337 |
| 18 | Amsterdam | Pays-Bas | 921 468 (2023) | capitale | 47,5 | 18 | 243 | 129 279 |
| 19 | Saint-Pétersbourg | Russie | 5 652 922 (2025) |  | 47,5 | 19 | 227 | 147 886 |
| 20 | Barcelone | Espagne | 1 731 649 (2025) |  | 47,5 | 20 | 203 | 217 117 |
| 21 | Budapest | Hongrie | 1 675 777 (2026) | capitale | 49 | 21 | 217 | 165 413 |
| 22 | Moscou | Russie | 13 274 285 (2025) | capitale | 55 | 22 | 283 | 99 397 |
| 24 | Athènes | Grèce | 643 452 (2021) | capitale | 55 | 24 | 239 | 114 148 |
| 26 | Lisbonne | Portugal | 545 796 (2021) | capitale | 61 | 26 | 224 | 115 925 |
| 33 | Bruxelles | Belgique | 195 546 (2024) | capitale | 69,5 | 33 | 197 | 147 357 |
| 34 | Milan | Italie | 1 363 093 (2026) |  | 70 | 34 | 190 | 164 970 |
| 37 | Lyon | France | 519 127 (2023) |  | 73,5 | 37 | 166 | 454 243 |
| 39 | Venise | Italie | 249 881 (2026) |  | 74,5 | 39 | 188 | 153 938 |
| 40 | Gibraltar | Gibraltar, territoire du Royaume-Uni revendiqué par l'Espagne * | 34 003 (2020) | capitale du territoire | 75 | 40 | 185 | 158 577 |
| 41 | Copenhague | Danemark | 667 099 (2025) | capitale | 76 | 41 | 207 | 107 527 |
| 42 | Munich | Allemagne | 1 505 036 (2025) |  | 78,5 | 42 | 200 | 112 022 |
| 44 | Bordeaux | France | 267 991 (2023) |  | 81 | 44 | 164 | 373 689 |
| 45 | Marseille | France | 886 040 (2023) |  | 81 | 45 | 163 | 409 662 |
| 47 | Stockholm | Suède | 984 748 (2022) | capitale | 83 | 47 | 240 | 79 355 |
| 50 | Florence | Italie | 360 603 (2026) |  | 85 | 50 | 182 | 137 543 |
| 52 | Oslo | Norvège | 717 710 (2024) | capitale | 90 | 52 | 213 | 83 968 |
| 54 | Genève | Suisse | 211 152 (2025) |  | 91,5 | 54 | 169 | 176 353 |
| 55 | Varsovie | Pologne | 1 862 402 (2024) | capitale | 92 | 55 | 246 | 71 470 |
| 56 | Strasbourg | France | 293 771 (2023) |  | 92 | 56 | 157 | 338 449 |
| 57 | Dublin | Irlande | 592 713 (2022) | capitale | 92,5 | 57 | 206 | 84 311 |
| 58 | Hambourg | Allemagne | 1 869 473 (2025) |  | 93 | 58 | 195 | 100 321 |
| 59 | Naples | Italie | 901 747 (2026) |  | 93,5 | 59 | 173 | 140 974 |
| 65 | Toulouse | France | 514 819 (2023) |  | 99,5 | 66 | 152 | 451 078 |
| 67 | Francfort-sur-le-Main | Allemagne | 760 656 (2025) |  | 100,5 | 68 | 180 | 109 694 |
| 71 | Kiev | Ukraine | 2 952 301 (2022) | capitale | 112,5 | 72 | 234 | 59 999 |
| 73 | Édimbourg | Royaume-Uni | 488 050 (2016) |  | 117 | 74 | 166 | 109 746 |
| 74 | Helsinki | Finlande | 694 392 (2025) | capitale | 119 | 75 | 254 | 54 189 |
| 77 | Sarajevo | Bosnie-Herzégovine | 275 524 (2013) | capitale | 126 | 80 | 183 | 74 828 |
| 78 | Berne | Suisse | 136 988 (2023) | capitale | 126 | 81 | 178 | 80 340 |
| 79 | Séville | Espagne | 689 423 (2025) |  | 127,5 | 82 | 155 | 127 407 |
| 80 | Tallinn | Estonie | 457 572 (2024) | capitale | 128 | 83 | 206 | 59 442 |
| 81 | Bratislava | Slovaquie | 480 902 (2025) | capitale | 130 | 84 | 195 | 66 835 |
| 82 | Sofia | Bulgarie | 1 213 134 (2025) | capitale | 133 | 86 | 201 | 58 578 |
| 83 | Zurich | Suisse | 440 935 (2025) |  | 133 | 87 | 167 | 87 215 |
| 84 | Turin | Italie | 856 087 (2026) |  | 134,5 | 88 | 155 | 110 805 |
| 85 | Reykjavik | Islande | 138 772 (2025) | capitale | 135,5 | 90 | 192 | 63 334 |
| 89 | Cologne | Allemagne | 1 025 523 (2025) |  | 141 | 96 | 159 | 95 822 |
| 91 | Bucarest | Roumanie | 1 716 961 (2021) | capitale | 143 | 98 | 201 | 54 638 |
| 93 | Belgrade | Serbie | 1 197 714 (2022) | capitale | 145 | 101 | 198 | 55 112 |
| 103 | Ljubljana | Slovénie | 284 293 (2022) | capitale | 152,5 | 112 | 179 | 60 535 |
| 105 | Valence | Espagne | 840 792 (2025) |  | 156,5 | 115 | 144 | 138 088 |
| 108 | Vilnius | Lituanie | 619 405 (2026) | capitale | 160,5 | 118 | 201 | 47 815 |
| 113 | Cracovie | Pologne | 804 237 (2023) |  | 166,5 | 124 | 154 | 76 404 |
| 114 | Birmingham | Royaume-Uni | 1 137 100 (2017) |  | 167,5 | 125 | 145 | 109 375 |
| 115 | Liverpool | Royaume-Uni | 513 441 (2016) |  | 169 | 126 | 154 | 74 775 |
| 117 | Tirana | Albanie | 389 323 (2023) | capitale | 172 | 128 | 258 | 38 315 |
| 121 | Riga | Lettonie | 588 911 (2026) | capitale | 180,5 | 136 | 199 | 43 714 |
| 124 | La Haye | Pays-Bas | 548 320 (2021) | capitale | 184,5 | 140 | 150 | 72 107 |
| 125 | Anvers | Belgique | 529 247 (2020) |  | 184,5 | 141 | 141 | 107 640 |
| 128 | Luxembourg | Luxembourg | 137 678 (2026) | capitale | 186 | 145 | 157 | 59 436 |
| 129 | Dresde | Allemagne | 562 764 (2025) |  | 187 | 146 | 154 | 62 339 |
| 135 | Glasgow | Royaume-Uni | 626 410 (2018) |  | 199 | 156 | 150 | 62 003 |
| 136 | Manchester | Royaume-Uni | 547 627 (2018) |  | 199,5 | 157 | 149 | 65 622 |
| 137 | Kaliningrad | Russie | 488 690 (2025) |  | 203 | 158 | 134 | 118 003 |
| 138 | Minsk | Biélorussie | 1 995 091 (2026) | capitale | 206,5 | 159 | 200 | 37 423 |
| 141 | Volgograd | Russie | 1 012 219 (2025) |  | 207,5 | 162 | 140 | 81 674 |
| 144 | Odessa | Ukraine | 1 010 537 (2022) |  | 211 | 165 | 151 | 54 362 |
| 149 | Malaga | Espagne | 599 063 (2025) |  | 215 | 172 | 128 | 138 233 |
| 152 | Lviv | Ukraine | 717 273 (2022) |  | 219 | 177 | 153 | 49 632 |
| 153 | Thessalonique | Grèce | 309 617 (2021) |  | 219,5 | 178 | 135 | 86 303 |
| 155 | La Valette | Malte | 5 197 (2021) | capitale | 221 | 180 | 164 | 43 616 |
| 159 | Zagreb | Croatie | 767 131 (2021) | capitale | 224 | 184 | 190 | 35 990 |
| 160 | Krasnodar | Russie | 1 154 885 (2025) |  | 224,5 | 185 | 216 | 31 270 |
| 165 | Saragosse | Espagne | 693 091 (2025) |  | 229 | 191 | 135 | 77 282 |
| 166 | Gdańsk | Pologne | 487 834 (2024) |  | 230 | 192 | 144 | 56 026 |
| 175 | Skopje | Macédoine du Nord | 422 540 (2021) | capitale | 245 | 210 | 174 | 34 686 |
| 178 | Bâle | Suisse | 176 329 (2024) |  | 246 | 214 | 127 | 95 278 |
| 183 | Andorre-la-Vieille | Andorre | 24 042 (2023) | capitale | 254,5 | 221 | 176 | 32 078 |
| 184 | Gand | Belgique | 272 657 (2025) |  | 254,5 | 222 | 125 | 98 434 |
| 185 | Rotterdam | Pays-Bas | 664 311 (2023) |  | 261 | 223 | 144 | 45 037 |
| 186 | Kazan | Russie | 1 329 825 (2025) |  | 261,5 | 225 | 145 | 44 353 |
| 188 | Chișinău | Moldavie | 567 038 (2024) | capitale | 262,5 | 228 | 171 | 31 562 |
| 192 | Salzbourg | Autriche | 155 021 (2020) |  | 265,5 | 233 | 138 | 50 594 |
| 193 | Lausanne | Suisse | 144 873 (2024) |  | 267,5 | 236 | 118 | 118 798 |
| 200 | Pristina (paquet optionnel) | Kosovo, paquet optionnel * | 227 466 (2024) | capitale | 339,5 | 322 | 138 | 32 943 |

### Amérique du Nord (14)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 3 | New York | États-Unis | 8 804 190 (2020) |  | 7,5 | 3 | 266 | 407 519 |
| 10 | Los Angeles | États-Unis | 3 898 747 (2020) |  | 35,5 | 10 | 234 | 191 437 |
| 12 | Washington | États-Unis | 689 545 (2020) | capitale | 36,5 | 12 | 251 | 155 058 |
| 17 | Chicago | États-Unis | 2 746 388 (2020) |  | 47 | 17 | 239 | 131 488 |
| 25 | Mexico | Mexique | 9 209 944 (2020) | capitale | 57 | 25 | 226 | 121 422 |
| 43 | Montréal | Canada | 1 895 211 (2024) |  | 80,5 | 43 | 166 | 291 812 |
| 53 | Toronto | Canada | 2 794 356 (2021) |  | 91 | 53 | 189 | 108 828 |
| 61 | Philadelphie | États-Unis | 1 603 797 (2020) |  | 95 | 61 | 182 | 112 213 |
| 62 | San Francisco | États-Unis | 873 965 (2020) |  | 95,5 | 62 | 198 | 93 595 |
| 64 | Ottawa | Canada | 1 017 449 (2021) | capitale | 98,5 | 65 | 204 | 80 589 |
| 99 | Vancouver | Canada | 662 248 (2021) |  | 148 | 107 | 156 | 88 513 |
| 147 | Québec | Canada | 574 482 (2024) |  | 212,5 | 168 | 130 | 126 417 |
| 154 | Guadalajara | Mexique | 1 385 621 (2020) |  | 221 | 179 | 170 | 40 425 |
| 169 | Nuuk | Groenland, partie autonome du royaume du Danemark * | 18 326 (2020) | capitale du territoire | 236 | 195 | 132 | 80 741 |

### Amérique du Sud (11)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 23 | Rio de Janeiro | Brésil | 6 211 223 (2022) |  | 55 | 23 | 263 | 106 100 |
| 48 | São Paulo | Brésil | 11 451 999 (2022) |  | 85 | 48 | 225 | 81 116 |
| 51 | Buenos Aires | Argentine | 3 121 707 (2022) | capitale | 86,5 | 51 | 231 | 79 457 |
| 66 | Bogota | Colombie | 8 034 649 (2024) | capitale | 100,5 | 67 | 256 | 62 781 |
| 88 | Brasilia | Brésil | 2 996 899 (2025) | capitale | 139,5 | 95 | 203 | 54 751 |
| 102 | Santiago | Chili | 6 257 516 (2017) | capitale | 152 | 111 | 251 | 43 798 |
| 106 | Lima | Pérou | 9 943 800 (2022) | capitale | 157 | 116 | 194 | 52 214 |
| 111 | Caracas | Venezuela | 2 245 744 (2017) | capitale | 164,5 | 121 | 186 | 51 913 |
| 142 | Montevideo | Uruguay | 1 302 954 (2023) | capitale | 210,5 | 163 | 182 | 39 711 |
| 196 | Quito | Équateur | 1 763 275 (2022) | capitale | 272 | 242 | 158 | 34 001 |
| 197 | La Paz | Bolivie | 755 732 (2024) | capitale | 272,5 | 243 | 141 | 45 168 |

### Afrique (29)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 29 | Kinshasa | Congo-Kinshasa | 14 565 700 (2020) | capitale | 65 | 29 | 184 | 220 753 |
| 35 | Le Caire | Égypte | 9 801 536 (2023) | capitale | 71,5 | 35 | 231 | 96 896 |
| 46 | Alger | Algérie | 2 364 230 (2008) | capitale | 82 | 46 | 190 | 121 529 |
| 69 | Rabat | Maroc | 515 619 (2024) | capitale | 106 | 70 | 170 | 119 216 |
| 86 | Le Cap | Afrique du Sud | 3 776 313 (2021) | capitale | 137 | 91 | 195 | 60 448 |
| 96 | Dakar | Sénégal | 1 438 725 (2021) | capitale | 145,5 | 104 | 156 | 94 727 |
| 97 | Lagos | Nigeria | 15 070 000 (2022) |  | 146,5 | 105 | 171 | 71 246 |
| 98 | Bamako | Mali | 4 227 569 (2023) | capitale | 147 | 106 | 161 | 83 978 |
| 116 | Alexandrie | Égypte | 5 362 517 (2023) |  | 171 | 127 | 154 | 73 473 |
| 118 | Brazzaville | Congo-Brazzaville | 2 145 783 (2023) | capitale | 172 | 129 | 157 | 69 718 |
| 123 | Addis-Abeba | Éthiopie | 5 704 000 (2024) | capitale | 184 | 139 | 173 | 49 801 |
| 127 | Abidjan | Côte d’Ivoire | 5 616 633 (2021) | capitale | 185,5 | 144 | 142 | 103 594 |
| 130 | Antananarivo | Madagascar | 1 275 207 (2018) | capitale | 187 | 147 | 149 | 73 372 |
| 131 | Casablanca | Maroc | 3 215 935 (2024) |  | 190,5 | 150 | 133 | 170 974 |
| 132 | Ouagadougou | Burkina Faso | 2 453 496 (2019) | capitale | 191,5 | 151 | 153 | 61 154 |
| 133 | Nairobi | Kenya | 5 545 000 (2016) | capitale | 197 | 153 | 211 | 37 593 |
| 134 | Tunis | Tunisie | 602 560 (2022) | capitale | 199 | 155 | 160 | 52 601 |
| 150 | Yaoundé | Cameroun | 2 440 462 (2012) | capitale | 216,5 | 173 | 152 | 51 473 |
| 151 | Johannesbourg | Afrique du Sud | 4 803 262 (2022) |  | 218,5 | 176 | 162 | 44 976 |
| 164 | N'Djaména | Tchad | 1 092 066 (2012) | capitale | 229 | 190 | 150 | 49 264 |
| 171 | Conakry | Guinée | 1 667 864 (2014) | capitale | 239 | 201 | 149 | 47 199 |
| 174 | Luanda | Angola | 2 487 444 (2018) | capitale | 244 | 209 | 166 | 37 169 |
| 176 | Kampala | Ouganda | 1 680 600 (2019) | capitale | 245 | 211 | 163 | 38 174 |
| 180 | Pretoria | Afrique du Sud | 741 651 (2011) | capitale | 249 | 216 | 170 | 35 038 |
| 181 | Yamoussoukro | Côte d’Ivoire | 340 234 (2021) | capitale | 249,5 | 217 | 146 | 45 760 |
| 182 | Marrakech | Maroc | 1 002 697 (2024) |  | 250,5 | 218 | 121 | 131 299 |
| 187 | Bangui | République centrafricaine | 889 231 (2020) | capitale | 262 | 227 | 146 | 43 522 |
| 189 | Libreville | Gabon | 899 000 (2025) | capitale | 262,5 | 229 | 150 | 39 664 |
| 194 | Abuja | Nigeria | 1 693 400 (2022) | capitale | 271,5 | 240 | 185 | 28 111 |

### Asie (52)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 4 | Singapour | Singapour | 5 866 139 (2021) | capitale | 8 | 4 | 271 | 361 400 |
| 6 | Hong Kong | Hong Kong, région administrative spéciale de la Chine * | 7 413 070 (2021) |  | 12,5 | 6 | 251 | 393 630 |
| 8 | Tokyo | Japon | 14 264 798 (2022) | capitale | 21,5 | 8 | 269 | 205 446 |
| 13 | Jérusalem | Israël et Palestine, statut contesté * | 1 050 151 (2024) | capitale | 37,5 | 13 | 247 | 157 746 |
| 14 | Istanbul | Turquie | 15 655 924 (2023) |  | 39 | 14 | 235 | 168 567 |
| 27 | Dubaï | Émirats arabes unis | 3 944 751 (2025) |  | 63 | 27 | 184 | 234 512 |
| 28 | Pékin | Chine | 21 893 095 (2020) | capitale | 65 | 28 | 261 | 89 946 |
| 30 | Téhéran | Iran | 8 693 706 (2016) | capitale | 68,5 | 30 | 210 | 116 726 |
| 31 | Macao | Macao, région administrative spéciale de la Chine * | 682 100 (2021) |  | 68,5 | 31 | 201 | 130 714 |
| 32 | Shanghaï | Chine | 24 870 895 (2020) |  | 69,5 | 32 | 212 | 111 121 |
| 36 | Hô Chi Minh-Ville | Viêt Nam | 14 002 598 (2024) |  | 72,5 | 36 | 235 | 91 497 |
| 38 | Bangkok | Thaïlande | 5 676 648 (2018) | capitale | 74 | 38 | 224 | 97 373 |
| 49 | La Mecque | Arabie saoudite | 2 427 924 (2022) |  | 85 | 49 | 199 | 106 852 |
| 60 | Séoul | Corée du Sud | 9 668 465 (2020) | capitale | 94,5 | 60 | 223 | 76 973 |
| 63 | Jakarta | Indonésie | 11 135 191 (2024) | capitale | 96 | 63 | 224 | 74 753 |
| 70 | Kyoto | Japon | 1 463 723 (2020) |  | 110,5 | 71 | 232 | 62 057 |
| 72 | Bagdad | Irak | 8 126 755 (2018) | capitale | 113,5 | 73 | 212 | 68 434 |
| 75 | Bombay | Inde | 15 414 288 (2018) |  | 123,5 | 76 | 201 | 66 217 |
| 76 | Beyrouth | Liban | 2 421 354 (2023) | capitale | 124,5 | 78 | 183 | 75 899 |
| 87 | Bakou | Azerbaïdjan | 2 300 500 (2021) | capitale | 138,5 | 94 | 220 | 52 083 |
| 90 | Kuala Lumpur | Malaisie | 9 000 280 (2025) | capitale | 142 | 97 | 188 | 60 815 |
| 92 | Tbilissi | Géorgie | 1 331 485 (2024) | capitale | 145 | 100 | 203 | 52 975 |
| 95 | Damas | Syrie | 2 685 360 (2024) | capitale | 145,5 | 103 | 208 | 51 898 |
| 101 | Osaka | Japon | 2 751 862 (2021) |  | 151 | 110 | 176 | 63 909 |
| 104 | New Delhi | Inde | 249 998 (2011) | capitale | 154 | 114 | 198 | 51 945 |
| 107 | Hanoï | Viêt Nam | 8 717 600 (2024) | capitale | 159,5 | 117 | 179 | 56 621 |
| 109 | Astana | Kazakhstan | 1 078 362 (2019) | capitale | 160,5 | 119 | 196 | 50 038 |
| 110 | Abou Dabi | Émirats arabes unis | 1 570 000 (2023) | capitale | 161 | 120 | 166 | 68 294 |
| 112 | Riyad | Arabie saoudite | 7 009 100 (2022) | capitale | 165,5 | 123 | 171 | 58 214 |
| 119 | Ankara | Turquie | 5 803 482 (2023) | capitale | 173 | 130 | 216 | 41 951 |
| 120 | Erevan | Arménie | 1 106 300 (2024) | capitale | 179 | 135 | 194 | 44 636 |
| 122 | Tel Aviv | Israël | 467 875 (2021) |  | 181,5 | 138 | 161 | 59 549 |
| 126 | Manille | Philippines | 1 902 590 (2024) | capitale | 185 | 143 | 189 | 44 292 |
| 139 | Oulan-Bator | Mongolie | 1 396 288 (2015) | capitale | 207 | 160 | 169 | 44 391 |
| 140 | Tachkent | Ouzbékistan | 2 956 384 (2023) | capitale | 207,5 | 161 | 175 | 42 443 |
| 143 | Canton | Chine | 18 676 605 (2020) |  | 210,5 | 164 | 146 | 62 681 |
| 145 | Katmandou | Népal | 845 767 (2021) | capitale | 211,5 | 166 | 175 | 41 466 |
| 146 | Taipei (paquet optionnel) | Taïwan, paquet optionnel * | 2 429 429 (2026) | capitale | 211,5 | 167 | 174 | 41 476 |
| 148 | Chongqing | Chine | 32 054 159 (2020) |  | 214 | 169 | 134 | 103 494 |
| 156 | Islamabad | Pakistan | 1 014 825 (2017) | capitale | 221,5 | 181 | 178 | 38 484 |
| 157 | Dacca | Bangladesh | 16 800 000 (2017) | capitale | 222,5 | 182 | 202 | 33 481 |
| 158 | Karachi | Pakistan | 14 910 352 (2017) |  | 222,5 | 183 | 183 | 37 059 |
| 161 | Calcutta | Inde | 4 496 694 (2011) |  | 225 | 186 | 181 | 37 559 |
| 162 | Hiroshima | Japon | 1 198 021 (2021) |  | 225,5 | 187 | 139 | 71 793 |
| 167 | Izmir | Turquie | 4 493 242 (2024) |  | 234 | 193 | 143 | 56 419 |
| 168 | Nicosie | Chypre, coupée par la zone tampon de l'ONU, le nord tenu par Chypre du Nord * | 56 848 (2021) | capitale (CYP) | 235,5 | 194 | 181 | 35 916 |
| 170 | Kaboul | Afghanistan | 5 333 284 (2025) | capitale | 239 | 200 | 193 | 31 825 |
| 172 | Doha | Qatar | 1 186 023 (2020) | capitale | 241,5 | 205 | 169 | 36 919 |
| 177 | Pyongyang | Corée du Nord | 2 863 000 (2015) | capitale | 245,5 | 212 | 177 | 33 976 |
| 190 | Samarcande | Ouzbékistan | 546 303 (2020) |  | 263 | 231 | 128 | 72 432 |
| 191 | Edirne | Turquie | 180 327 (2018) |  | 265,5 | 232 | 268 | 22 970 |
| 195 | Phnom Penh | Cambodge | 2 129 371 (2019) | capitale | 272 | 241 | 161 | 33 633 |

### Océanie (10)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 68 | Sydney | Australie | 5 450 496 (2023) |  | 102 | 69 | 225 | 70 797 |
| 94 | Melbourne | Australie | 5 350 705 (2024) |  | 145 | 102 | 178 | 68 316 |
| 100 | Canberra | Australie | 381 488 (2014) | capitale | 148,5 | 109 | 188 | 57 336 |
| 163 | Brisbane | Australie | 2 706 966 (2023) |  | 226 | 188 | 150 | 49 788 |
| 173 | Wellington | Nouvelle-Zélande | 216 200 (2023) | capitale | 241,5 | 206 | 166 | 37 766 |
| 179 | Perth | Australie | 2 141 834 (2021) |  | 248,5 | 215 | 154 | 40 034 |
| 198 | Auckland (plancher) | Nouvelle-Zélande | 1 470 100 (2020) |  | 318 | 295 | 135 | 39 288 |
| 199 | Adélaïde (plancher) | Australie | 1 387 290 (2021) |  | 327 | 304 | 142 | 33 012 |
| 201 | Papeete (plancher) | Polynésie française, territoire de la France * | 26 654 (2022) | capitale du territoire | 505 | 527 | 93 | 55 965 |
| 202 | Port Moresby (plancher) | Papouasie-Nouvelle-Guinée | 317 374 (2012) | capitale | 508 | 531 | 136 | 12 668 |

## 2. Juste sous la coupe (10 par continent, pour échanger)

Les suivantes du rang combiné dans chaque continent, avec ce qui les laisse dehors : « rang » (la coupe), le plafond de leur pays, ou le plancher d'un autre continent.

### Europe

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Nice | France | 357 737 (2023) |  | 124,5 | 79 | 146 | 291 867 | FRA a ses 6 villes |
| Lille | France | 238 246 (2023) |  | 135 | 89 | 144 | 269 999 | FRA a ses 6 villes |
| Rouen | France | 117 662 (2023) |  | 143,5 | 99 | 143 | 234 597 | FRA a ses 6 villes |
| Nantes | France | 327 734 (2023) |  | 148 | 108 | 139 | 399 818 | FRA a ses 6 villes |
| Gênes | Italie | 567 362 (2026) |  | 152,5 | 113 | 151 | 103 215 | ITA a ses 6 villes |
| Palerme | Italie | 624 618 (2026) |  | 175 | 131 | 151 | 75 829 | ITA a ses 6 villes |
| Montpellier | France | 310 240 (2023) |  | 181 | 137 | 130 | 316 748 | FRA a ses 6 villes |
| Rennes | France | 230 890 (2023) |  | 184,5 | 142 | 130 | 277 140 | FRA a ses 6 villes |
| Grenoble | France | 156 140 (2023) |  | 187 | 148 | 130 | 250 654 | FRA a ses 6 villes |
| Stuttgart | Allemagne | 609 365 (2025) |  | 192 | 152 | 155 | 57 919 | DEU a ses 6 villes |

### Amérique du Nord

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Boston | États-Unis | 675 647 (2020) |  | 98 | 64 | 184 | 106 449 | USA a ses 6 villes |
| Atlanta | États-Unis | 498 715 (2020) |  | 124 | 77 | 182 | 77 972 | USA a ses 6 villes |
| Miami | États-Unis | 442 241 (2020) |  | 132 | 85 | 174 | 78 349 | USA a ses 6 villes |
| Las Vegas | États-Unis | 641 903 (2020) |  | 137,5 | 92 | 169 | 80 263 | USA a ses 6 villes |
| Seattle | États-Unis | 737 015 (2020) |  | 138 | 93 | 162 | 95 609 | USA a ses 6 villes |
| Détroit | États-Unis | 639 111 (2020) |  | 165 | 122 | 152 | 81 109 | USA a ses 6 villes |
| Houston | États-Unis | 2 304 580 (2020) |  | 175,5 | 132 | 166 | 56 867 | USA a ses 6 villes |
| Dallas | États-Unis | 1 304 379 (2020) |  | 177,5 | 133 | 155 | 68 571 | USA a ses 6 villes |
| La Nouvelle-Orléans | États-Unis | 383 997 (2020) |  | 177,5 | 134 | 146 | 87 497 | USA a ses 6 villes |
| Denver | États-Unis | 715 522 (2020) |  | 188,5 | 149 | 163 | 54 658 | USA a ses 6 villes |

### Amérique du Sud

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Curitiba | Brésil | 1 773 718 (2022) |  | 288,5 | 256 | 242 | 21 332 | rang |
| Valparaíso | Chili | 296 655 (2017) |  | 314,5 | 291 | 222 | 18 773 | rang |
| Medellín | Colombie | 2 529 403 (2018) |  | 331 | 310 | 136 | 36 250 | rang |
| Asuncion | Paraguay | 462 241 (2022) | capitale | 337,5 | 318 | 158 | 24 151 | rang |
| Sucre | Bolivie | 360 544 (2021) | capitale | 430 | 420 | 137 | 20 857 | rang |
| Salvador | Brésil | 2 417 678 (2022) |  | 440,5 | 434 | 121 | 27 907 | rang |
| Concepción | Chili | 217 537 (2017) |  | 454 | 451 | 214 | 5 685 | rang |
| Paramaribo | Suriname | 223 757 (2019) | capitale | 457,5 | 456 | 144 | 14 449 | rang |
| Belo Horizonte | Brésil | 2 315 560 (2022) |  | 463,5 | 460 | 122 | 24 171 | rang |
| Cuzco | Pérou | 428 450 (2017) |  | 467,5 | 467 | 101 | 44 636 | rang |

### Afrique

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Windhoek | Namibie | 486 169 (2023) | capitale | 281 | 248 | 155 | 33 405 | sortie pour le plancher (Océanie) |
| Nouakchott | Mauritanie | 1 446 761 (2023) | capitale | 293 | 260 | 144 | 37 908 | rang |
| Khartoum | Soudan | 5 345 000 (2018) | capitale | 296,5 | 267 | 164 | 28 547 | rang |
| Accra | Ghana | 1 782 150 (2021) | capitale | 298,5 | 270 | 183 | 24 483 | rang |
| Mogadiscio | Somalie | 2 330 708 (2019) | capitale | 311,5 | 281 | 151 | 29 701 | rang |
| Niamey | Niger | 1 496 260 (2024) | capitale | 312 | 285 | 149 | 30 940 | rang |
| Kigali | Rwanda | 1 745 555 (2022) | capitale | 316,5 | 294 | 152 | 28 720 | rang |
| Fès | Maroc | 1 167 842 (2024) |  | 328,5 | 306 | 110 | 88 621 | rang |
| Lomé | Togo | 2 188 376 (2023) | capitale | 339,5 | 321 | 149 | 26 864 | rang |
| Tanger | Maroc | 1 275 428 (2024) |  | 340 | 323 | 107 | 101 683 | rang |

### Asie

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Almaty | Kazakhstan | 2 228 675 (2024) |  | 283 | 250 | 136 | 47 355 | sortie pour le plancher (Océanie) |
| Médine | Arabie saoudite | 1 411 599 (2022) |  | 285 | 251 | 146 | 38 043 | rang |
| Gaza | Palestine | 590 481 (2017) |  | 295,5 | 264 | 120 | 75 086 | rang |
| Wuhan | Chine | 12 326 518 (2020) |  | 299,5 | 271 | 164 | 28 165 | rang |
| Amman | Jordanie | 4 007 526 (2015) | capitale | 312 | 284 | 172 | 24 456 | rang |
| Mascate | Oman | 1 421 409 (2019) | capitale | 313 | 286 | 144 | 33 803 | rang |
| Djeddah | Arabie saoudite | 4 697 000 (2021) |  | 313 | 287 | 143 | 35 012 | rang |
| Sanaa | Yémen | 2 957 000 (2015) | capitale | 314,5 | 292 | 151 | 29 152 | rang |
| Bichkek | Kirghizstan | 1 191 000 (2025) | capitale | 318,5 | 296 | 169 | 24 352 | rang |
| Yokohama | Japon | 3 757 630 (2020) |  | 318,5 | 297 | 149 | 29 771 | rang |

### Océanie

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Darwin | Australie | 139 902 (2021) |  | 539 | 568 | 119 | 16 264 | AUS a ses 6 villes |
| Hobart | Australie | 197 451 (2021) |  | 545,5 | 579 | 121 | 14 655 | AUS a ses 6 villes |
| Nouméa | Nouvelle-Calédonie | 96 082 (2019) | capitale du territoire | 551,5 | 584 | 90 | 53 274 | rang |
| Suva | Fidji | 88 271 (2009) | capitale | 553 | 587 | 126 | 12 287 | rang |
| Apia | Samoa | 37 708 (2006) | capitale | 562,5 | 600 | 129 | 9 945 | rang |
| Christchurch | Nouvelle-Zélande | 383 200 (2020) |  | 563 | 602 | 110 | 18 655 | rang |
| Port-Vila | Vanuatu | 49 034 (2020) | capitale | 565,5 | 604 | 124 | 11 427 | rang |
| Majuro | Îles Marshall | 30 000 (2008) | capitale | 617 | 663 | 116 | 10 012 | rang |
| Funafuti | Tuvalu | 6 025 (2012) | capitale | 623,5 | 668 | 116 | 9 447 | rang |
| Honiara | Îles Salomon | 84 520 (2017) | capitale | 636,5 | 680 | 118 | 7 547 | rang |

## 3. Les lignes de `geodata/villes-main.json`

| Ville | Qid | Ligne | Raison |
|---|---|---|---|
| Cité du Vatican | Q237 | retrait | l'item est le pays (son rang est celui de l'article « Vatican ») et son point de Wikidata tombe dans Rome, à 3 km de la ville de Rome de la liste : placer l'un serait placer l'autre (D610 : le juste est la ville la plus proche du doigt) ; l'État reste un pays de la carte |
| Babylone | Q5684 | retrait | site antique (Irak), pas une ville habitée : ses 150 000 habitants de Wikidata, sans date, sont ceux d'une province ancienne ; on le connaît par l'histoire, pas sur une carte d'aujourd'hui |
| Delhi | Q1353 | retrait | doublon de New Delhi (capitale, retenue) : le territoire de Delhi contient New Delhi, leurs points sont à 5 km ; garder les deux rendrait l'une ou l'autre fausse au doigt (D610) |

| Ville | Qid | Nom ou alias | Raison |
|---|---|---|---|
| Odesa | Q1874 | nom : Odessa | graphie française usuelle, titre de l'article de la Wikipédia en français ; « Odesa », la translittération de l'ukrainien, est le libellé de Wikidata (gardé en alias) |
| Bombay | Q1156 | alias : Mumbai | nom officiel depuis 1995, d'usage en anglais et de plus en plus en français (étude J4, § 4.1) |
| Canton | Q16572 | alias : Guangzhou | nom en pinyin, celui des cartes et de l'anglais (étude J4, § 4.1) |
| Calcutta | Q1348 | alias : Kolkata | nom officiel depuis 2001, d'usage en anglais |
| Hô Chi Minh-Ville | Q1854 | alias : Saïgon | ancien nom, toujours courant en français (Wikipédia en français, « Hô Chi Minh-Ville ») |
| Odessa | Q1874 | alias : Odesa | translittération de l'ukrainien, libellé de Wikidata, de plus en plus courante depuis 2022 ; le nom affiché reste « Odessa » (noms) |
| Lviv | Q36036 | alias : Lvov, Lemberg | noms russe et allemand, courants dans les textes d'histoire en français |
| Thessalonique | Q17151 | alias : Salonique | nom français traditionnel (Wikipédia en français, « Thessalonique ») |
| Francfort-sur-le-Main | Q1794 | alias : Francfort | forme courte usuelle en français |
| Cracovie | Q31487 | alias : Kraków | nom polonais, celui des cartes locales et de l'anglais |
| Macao | Q14773 | alias : Macau | graphie portugaise et anglaise |

## 4. La table des villes contestées (`geodata/villes-contestees.json`, D622 a)

Toute ville dont le point tombe dans une entité qui n'est pas un pays jouable (territoire, entité contestée, paquet optionnel) ou dans une zone hachurée y est, avec le texte affiché à la place du pays. Elle ne compte dans le plafond d'aucun pays, n'est leurre « du même pays » de personne, et forme ses grappes par voisinage seul. Les villes de Taïwan et du Kosovo suivent le paquet optionnel : hors de la liste tant qu'il est éteint.

| Ville | Tracé de fait | Zone hachurée | P17 (Wikidata) | Texte affiché | Raison |
|---|---|---|---|---|---|
| Hong Kong | Hong Kong (HKG) | — | République populaire de Chine | « Hong Kong, région administrative spéciale de la Chine » | territoire (HKG) ; statut de sa fiche (« Région administrative spéciale de la Chine », docs/relectures/fiches-territoires.md) ; P17 de Wikidata : la Chine |
| Jérusalem | Israël (ISR) | Jérusalem Est (NE_B98) | Israël, État de Palestine | « Israël et Palestine, statut contesté » | le point de Wikidata tombe dans le tracé de fait d'Israël, dans la zone hachurée de Jérusalem-Est (NE_B98, tenue par Israël, revendiquée par la Palestine) ; capitale que déclarent Israël et la Palestine (Jérusalem-Est), décision « Capitales et drapeaux » ; texte de l'étude J4, § 4.6 ; P17 de Wikidata : Israël et l'État de Palestine |
| Macao | Macao (MAC) | — | République populaire de Chine | « Macao, région administrative spéciale de la Chine » | territoire (MAC) ; statut de sa fiche (« Région administrative spéciale de la Chine ») ; P17 de Wikidata : la Chine |
| Gibraltar | Gibraltar (GIB) | Gibraltar (revendiqué par l’Espagne) (NE_B55) | Royaume-Uni | « Gibraltar, territoire du Royaume-Uni revendiqué par l'Espagne » | territoire (GIB) ; son point de Wikidata tombe dans la zone hachurée de l'isthme (NE_B55, tenue par le Royaume-Uni, revendiquée par l'Espagne) ; statut de sa fiche (« Territoire du Royaume-Uni, revendiqué par l'Espagne ») ; P17 de Wikidata : le Royaume-Uni |
| Taipei (paquet optionnel) | Taïwan (TWN) | — | Taïwan | « Taïwan, paquet optionnel » | Taïwan (TWN) est du paquet optionnel, revendiqué par la Chine : sa ville suit le paquet, hors de la liste tant qu'il est éteint (D622 a ; décision du 06/11 sur le Kosovo) ; texte de l'étude J4, § 4.6 |
| Nicosie | Zone tampon des Nations unies à Chypre (NE_CNM) | — | Chypre | « Chypre, coupée par la zone tampon de l'ONU, le nord tenu par Chypre du Nord » | le point de Wikidata (33,365 ; 35,173) tombe dans la zone tampon des Nations unies (NE_CNM, entité contestée revendiquée par Chypre), qui traverse la ville ; le sud est tenu par Chypre, le nord par la République turque de Chypre du Nord (fiches des zones, docs/relectures/fiches-territoires.md) ; P17 de Wikidata : Chypre |
| Nuuk | Groenland (GRL) | — | Groenland | « Groenland, partie autonome du royaume du Danemark » | capitale du Groenland, territoire (GRL) ; statut de sa fiche (« Partie autonome du royaume du Danemark ») ; P17 de Wikidata : le Danemark |
| Pristina (paquet optionnel) | Kosovo (XKX) | — | Kosovo | « Kosovo, paquet optionnel » | le Kosovo (XKX) est du paquet optionnel, revendiqué par la Serbie : sa ville suit le paquet, hors de la liste tant qu'il est éteint (D622 a ; décision du 06/11 sur le Kosovo) ; texte de l'étude J4, § 4.6 |
| Papeete | Polynésie française (PYF) | — | France | « Polynésie française, territoire de la France » | capitale de la Polynésie française, territoire (PYF) ; statut de sa fiche (« Territoire de la France ») ; P17 de Wikidata : la France |

## 5. Les villes retenues à moins de 50 km l'une de l'autre

Au lot 4b, Trouver est juste si la ville demandée est à 100 km au plus du doigt **et** la plus proche du doigt parmi celles de la liste (D610) : entre deux villes si proches, il faut toucher du bon côté du milieu.

| Ville | Ville | Distance |
|---|---|---|
| Kinshasa (Congo-Kinshasa) | Brazzaville (Congo-Brazzaville) | 7 km |
| La Haye (Pays-Bas) | Rotterdam (Pays-Bas) | 21 km |
| Bruxelles (Belgique) | Anvers (Belgique) | 42 km |
| Kyoto (Japon) | Osaka (Japon) | 43 km |
| Bruxelles (Belgique) | Gand (Belgique) | 50 km |

## 6. Les 86 capitales de pays jouables hors de la liste

Pour information : la règle ne prend pas toutes les capitales (D608 les comprend dans le vivier, pas dans la liste).

Accra (Ghana), Achgabat (Turkménistan), Amman (Jordanie), Apia (Samoa), Asmara (Érythrée), Asuncion (Paraguay), Bandar Seri Begawan (Brunei), Banjul (Gambie), Basseterre (Saint-Christophe-et-Niévès), Belmopan (Belize), Bichkek (Kirghizstan), Bissau (Guinée-Bissau), Bridgetown (Barbade), Castries (Sainte-Lucie), Cité du Vatican (État de la Cité du Vatican), Ciudad de la Paz (Guinée équatoriale), Dili (Timor oriental), Djibouti (Djibouti), Djouba (Soudan du Sud), Dodoma (Tanzanie), Douchanbé (Tadjikistan), Freetown (Sierra Leone), Funafuti (Tuvalu), Gaborone (Botswana), Georgetown (Guyana), Gitega (Burundi), Guatemala (Guatemala), Harare (Zimbabwe), Honiara (Îles Salomon), Jérusalem-Est (Palestine), Khartoum (Soudan), Kigali (Rwanda), Kingston (Jamaïque), Kingstown (Saint-Vincent-et-les Grenadines), Koweït (Koweït), La Havane (Cuba), Lilongwe (Malawi), Lomé (Togo), Lusaka (Zambie), Majuro (Îles Marshall), Malé (Maldives), Managua (Nicaragua), Manama (Bahreïn), Maputo (Mozambique), Mascate (Oman), Maseru (Lesotho), Mbabane (Eswatini), Mogadiscio (Somalie), Monrovia (Liberia), Moroni (Comores), Nassau (Bahamas), Naypyidaw (Myanmar (Birmanie)), Ngerulmud (Palaos), Niamey (Niger), Nouakchott (Mauritanie), Nukuʻalofa (Tonga), Palikir (Micronésie), Panama (Panama), Paramaribo (Suriname), Podgorica (Monténégro), Port-au-Prince (Haïti), Port-d'Espagne (Trinité-et-Tobago), Port-Louis (Maurice), Port-Vila (Vanuatu), Porto-Novo (Bénin), Praia (Cap-Vert), Roseau (Dominique), Saint John's (Antigua-et-Barbuda), Saint-Domingue (République dominicaine), Saint-Georges (Grenade), Saint-Marin (Saint-Marin), San José (Costa Rica), San Salvador (Salvador), Sanaa (Yémen), São Tomé (Sao Tomé-et-Principe), Sri Jayawardenapura Kotte (Sri Lanka), Suva (Fidji), Tarawa-Sud (Kiribati), Tegucigalpa (Honduras), Thimphou (Bhoutan), Tripoli (Libye), Vaduz (Liechtenstein), Victoria (Seychelles), Vientiane (Laos), Windhoek (Namibie), Yaren (Nauru).

## 7. Les villes du vivier en zone contestée, restées dehors

Les candidates du § 4.6 de l'étude (« à confirmer sur la liste du lot 4a ») et les autres villes du vivier dont le point tombe dans une zone hachurée ou une entité contestée, que le rang laisse dehors (les capitales des territoires n'y sont pas : question 3). En faire entrer une demande un ajout (`geodata/villes-main.json`) **et** une ligne de la table des contestées, avec son texte affiché. Famagouste, Nicosie-Nord ne sont pas au vivier (sous ses seuils).

| Ville | Tracé de fait | Zone hachurée | P17 (Wikidata) | Texte du § 4.6 | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| Sébastopol | Russie (RUS, jouable) | Crimée (NE_B89) | Ukraine | « Crimée, tenue par la Russie, revendiquée par l'Ukraine » | 310 | 278 | 128 | 48 068 |
| Donetsk | Ukraine (UKR, jouable) | République populaire de Donetsk (NE_C02) | Ukraine | — | 445 | 441 | 131 | 21 610 |
| Diego Garcia | Territoire britannique de l’océan Indien (IOT, territoire) | Base de Diego Garcia (NE_B44) | Royaume-Uni | — | 494,5 | 512 | 69 | 131 215 |
| Laâyoune | Maroc (MAR, jouable) | Sahara occidental (administré par le Maroc) (NE_B19) | Maroc, Q40362 | « Sahara occidental, statut contesté » | 525 | 549 | 100 | 33 242 |
| Tiraspol | Moldavie (MDA, jouable) | Transnistrie (NE_B36) | Moldavie, Q907112 | — | 611 | 656 | 98 | 22 954 |
| Louhansk | Ukraine (UKR, jouable) | République populaire de Louhansk (NE_C03) | Russie, Ukraine | — | 652 | 691 | 113 | 8 121 |
| Simferopol | Russie (RUS, jouable) | Crimée (NE_B89) | Ukraine | — | 705,5 | 744 | 106 | 7 504 |
| Hargeisa | Somaliland (NE_SOL, conteste) | — | Somaliland | — | 731 | 771 | 92 | 16 131 |
| Jérusalem-Est | Israël (ISR, jouable) | Jérusalem Est (NE_B98) | État de Palestine | — | 744,5 | 782 | 74 | 19 133 |
| Port Stanley | Îles Malouines (FLK, territoire) | Malouines (zone revendiquée par l’Argentine) (NE_B12) | îles Malouines | — | 755 | 796 | 86 | 17 785 |
| Grytviken | Géorgie du Sud-et-les Îles Sandwich du Sud (SGS, territoire) | Île de Géorgie du Sud (NE_B32) | Royaume-Uni, Argentine | — | 887 | 916 | 56 | 6 156 |
| King Edward Point | Géorgie du Sud-et-les Îles Sandwich du Sud (SGS, territoire) | Île de Géorgie du Sud (NE_B32) | Royaume-Uni | — | 922 | 929 | 51 | 2 208 |
