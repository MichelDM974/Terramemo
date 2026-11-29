# Villes du J4 : la liste à relire avant les épreuves

*Écrit par `npm run geodata -- --seulement villes` (`geodata/villes.mjs`) avec `public/geo/villes.json` et `villes.fr.json` : ne pas éditer ce fichier, il est refait à chaque passage. Ticket #6, lot 4a ; étude `docs/etudes/2026-11-25-j4-conception.md`, § 4.1 et § 4.6 (D608, D622 a ; S604). Extrait de Wikidata du 2026-11-29, vues de la Wikipédia en français du 2025-11-01 au 2026-10-31.*

Rien n'est visible dans l'appli : les deux fichiers ne sont lus par aucun écran avant le lot 4b (exercices, carte de la mémoire, recherche). Ce qu'on te demande : **relire la liste** (D608 : « liste montrée avant les épreuves ») et trancher les questions ci-dessous ; un échange se fait dans `geodata/villes-main.json` (ajouts, retraits, une raison par ligne), puis le build refait la liste et cette fiche.

**La règle (D608 a, que tu as retenue).** Le vivier : les lieux habités de Wikidata d'au moins 100 000 habitants et 90 Wikipédias, plus toutes les capitales des pays et des territoires (888 villes rattachées). Chacune a un **rang combiné**, celui du quiz (D48 b) : la moyenne de son rang par nombre de Wikipédias et de son rang par vues de la Wikipédia en français sur 12 mois. On prend les 200 premières, **au plus 6 par pays**, puis chaque continent est porté à **10 villes au moins** (la suivante du continent entre, la moins connue d'un continent qui en a plus sort). Le pays et le continent sont ceux du **rattachement calculé** (D622 a) : l'entité de la carte dont le tracé de fait contient le point (ou à moins de 25 km de sa côte) ; le pays de Wikidata (P17) ne sert qu'à vérifier.

**Le résultat.** 200 villes (et 2 du paquet optionnel), dont 116 capitales de pays et 3 capitales de territoires : Europe 83, Amérique du Nord 15, Amérique du Sud 11, Afrique 30, Asie 51, Océanie 10. 7 pays ont leurs 6 villes (Allemagne, Australie, États-Unis, France, Italie, Royaume-Uni, Russie). Le plancher a fait entrer Auckland, Adélaïde, Papeete, Port Moresby, et sortir Curitiba, Port-au-Prince, Médine, Almaty.

## Ce que tu as à trancher

1. **La liste (D608).** 202 villes au tableau 1, et les 10 suivantes de chaque continent au tableau 2. Faut-il en échanger (une ville du tableau 2 pour une du tableau 1, du même continent) ? Recommandation : **la garder telle quelle** pour la première version, sauf une ville qui te paraît inconnue d'un Français moyen ; le niveau facile du quiz (lot 4b) prendra de toute façon les plus connues.
2. **Les plafonds et les planchers.** 7 pays sont au plafond de 6 (Allemagne, Australie, États-Unis, France, Italie, Royaume-Uni, Russie) ; 10 par continent. Recommandation : **les garder** (D608) ; ils évitent une liste faite de villes chinoises, américaines et indiennes que personne ne place.
3. **Les villes des territoires (5 : Hong Kong, Macao, Gibraltar, Nuuk, Papeete).** Elles sont dans la table des contestées, comme le demande D622 a pour toute ville hors d'un pays jouable : hors du plafond de leur souverain (Hong Kong ne compte pas dans les 6 de la Chine), affichées avec le statut de la fiche du lieu. Recommandation : **d'accord**, c'est la règle de la fiche d'un lieu.
4. **Les villes contestées (2 : Jérusalem, Nicosie ; paquet optionnel : Taipei, Pristina).** Leur texte affiché est au tableau 4. Te va-t-il, ville par ville ? Recommandation : **les textes proposés**, calqués sur ceux des fiches des zones (qui tient, qui revendique), sans rien de plus.
5. **Les villes très proches (3 paires à moins de 25 km : Kinshasa et Brazzaville, 7 km ; Monaco et Nice, 13 km ; La Haye et Rotterdam, 21 km).** Au lot 4b, toucher l'une près de l'autre serait faux (D610). Recommandation : **garder les deux** quand elles sont connues toutes deux (on apprend justement à les distinguer), et retirer la moins connue sinon ; à toi de dire lesquelles.
6. **Les capitales hors de la liste (84, tableau 6).** La règle prend les capitales au vivier, pas d'office dans la liste ; les plus connues de celles qui restent dehors : Port-au-Prince (place 244), Vaduz (place 246), Nouakchott (place 247), Khartoum (place 250), Podgorica (place 252), Accra (place 253), Saint-Domingue (place 254), Amman (place 266). Recommandation : **ne pas forcer les capitales** (l'exercice des capitales existe déjà) ; un ajout à la main pour une capitale que tu veux voir.
7. **Les villes-États et les items qui sont un pays ou un territoire** (Singapour, Monaco, Hong Kong, Macao, Gibraltar). Leur rang est celui de l'article du pays ou du territoire, très lu : Monaco est 2e, Singapour 3e. La Cité du Vatican est retirée (tableau 3 : son point est dans Rome). Recommandation : **les garder** : ce sont des villes qu'on place, et leur rang au quiz facile est juste.
8. **Les noms.** Une capitale garde son nom de l'exercice des capitales ; les autres prennent le libellé français de Wikidata, sauf une ligne de `noms`. Les alias (tableau 3) sont ceux de la recherche (Mumbai pour Bombay). En vois-tu un faux ou un manquant ? Recommandation : **ceux proposés**.
9. **La part de l'Europe (83 villes sur 200).** Les vues de la Wikipédia en français tirent vers l'Europe, la France et l'Afrique francophone (vues sur 12 mois : Bamako 83 978, Lagos 71 246 ; Ouagadougou 61 154, Nairobi 37 593). C'est le public de l'appli ; un plancher plus haut (15 par continent) donnerait plus d'Amérique du Sud et d'Océanie. Recommandation : **garder 10** : les villes que l'Océanie ou l'Amérique du Sud gagneraient (tableau 2) sont peu connues d'un Français.

## Comment corriger

- Une ville en plus ou en moins : `geodata/villes-main.json`, `ajouts` ou `retraits` (Qid, nom, raison), puis `npm run wikidata -- --villes` pour un ajout hors du vivier, et `npm run geodata -- --seulement villes`. Un ajout prend la place de la moins connue ; il compte dans les 6 de son pays.
- Un nom ou un alias : `noms`, `alias` de la même table (une capitale garde le nom de `public/geo/capitales.fr.json`, qu'on corrige dans `geodata/capitales-main.json`).
- Le texte d'une ville contestée : `geodata/villes-contestees.json` (`affiche`, `raison`).
- Les nombres de la règle : `CIBLE`, `PLAFOND_PAYS`, `PLANCHER_CONTINENT` de `geodata/villes.mjs` ; la liste figée de `tests/donnees-villes.test.ts` est à refaire avec (elle fait échouer la CI tant que la nouvelle liste n'est pas relue).

Colonnes : **combiné**, le rang combiné (moyenne des deux rangs ; plus petit = plus connu) ; **place**, la place dans le vivier par ce rang ; **Wikipédias**, le nombre d'articles ; **vues**, celles de l'article de la Wikipédia en français sur 12 mois. **Rattachement** : le nom du pays de la carte ; un * marque le texte d'une ville de la table des contestées (tableau 4), affiché à la place. **Habitants** : la déclaration la plus récente du meilleur rang de Wikidata, et son année (la ville, ou la commune, ou la municipalité selon l'item : Chongqing compte toute sa municipalité).

## 1. Les 202 villes, par continent

### Europe (84)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 1 | Paris | France | 2 103 778 (2023) | capitale | 1 | 1 | 291 | 1 160 417 |
| 2 | Monaco | Monaco | 38 857 (2025) | capitale | 6 | 2 | 269 | 402 271 |
| 5 | Londres | Royaume-Uni | 8 799 728 (2021) | capitale | 10 | 5 | 285 | 260 620 |
| 7 | Rome | Italie | 2 743 851 (2026) | capitale | 19 | 7 | 274 | 202 130 |
| 9 | Madrid | Espagne | 3 506 730 (2025) | capitale | 27 | 9 | 258 | 177 819 |
| 10 | Berlin | Allemagne | 3 700 577 (2025) | capitale | 32,5 | 10 | 272 | 134 864 |
| 15 | Prague | Tchéquie | 1 397 880 (2025) | capitale | 39,5 | 15 | 224 | 182 168 |
| 16 | Vienne | Autriche | 2 028 289 (2025) | capitale | 40,5 | 16 | 244 | 137 337 |
| 18 | Amsterdam | Pays-Bas | 921 468 (2023) | capitale | 44 | 18 | 243 | 129 279 |
| 19 | Saint-Pétersbourg | Russie | 5 652 922 (2025) |  | 44,5 | 19 | 227 | 147 886 |
| 20 | Barcelone | Espagne | 1 731 649 (2025) |  | 45,5 | 20 | 203 | 217 117 |
| 21 | Budapest | Hongrie | 1 675 777 (2026) | capitale | 46 | 21 | 217 | 165 413 |
| 22 | Moscou | Russie | 13 274 285 (2025) | capitale | 50,5 | 22 | 283 | 99 397 |
| 24 | Athènes | Grèce | 643 452 (2021) | capitale | 51 | 24 | 239 | 114 148 |
| 26 | Lisbonne | Portugal | 545 796 (2021) | capitale | 57 | 26 | 224 | 115 925 |
| 33 | Bruxelles | Belgique | 195 546 (2024) | capitale | 66,5 | 33 | 197 | 147 357 |
| 35 | Milan | Italie | 1 363 093 (2026) |  | 67 | 35 | 190 | 164 970 |
| 38 | Venise | Italie | 249 881 (2026) |  | 71,5 | 38 | 188 | 153 938 |
| 39 | Copenhague | Danemark | 667 099 (2025) | capitale | 72 | 39 | 207 | 107 527 |
| 40 | Gibraltar | Gibraltar, territoire du Royaume-Uni revendiqué par l'Espagne * | 34 003 (2020) | capitale du territoire | 72 | 40 | 185 | 158 577 |
| 41 | Lyon | France | 519 127 (2023) |  | 73,5 | 41 | 166 | 454 243 |
| 42 | Munich | Allemagne | 1 505 036 (2025) |  | 74,5 | 42 | 200 | 112 022 |
| 43 | Stockholm | Suède | 984 748 (2022) | capitale | 77 | 43 | 240 | 79 355 |
| 47 | Bordeaux | France | 267 991 (2023) |  | 80 | 47 | 164 | 373 689 |
| 50 | Florence | Italie | 360 603 (2026) |  | 81,5 | 50 | 182 | 137 543 |
| 51 | Varsovie | Pologne | 1 862 402 (2024) | capitale | 84,5 | 51 | 246 | 71 470 |
| 52 | Oslo | Norvège | 717 710 (2024) | capitale | 84,5 | 52 | 213 | 83 968 |
| 53 | Dublin | Irlande | 592 713 (2022) | capitale | 87 | 53 | 206 | 84 311 |
| 56 | Hambourg | Allemagne | 1 869 473 (2025) |  | 88,5 | 56 | 195 | 100 321 |
| 57 | Genève | Suisse | 211 152 (2025) |  | 89 | 57 | 169 | 176 353 |
| 60 | Naples | Italie | 901 747 (2026) |  | 90,5 | 60 | 173 | 140 974 |
| 61 | Strasbourg | France | 293 771 (2023) |  | 90,5 | 61 | 157 | 338 449 |
| 66 | Francfort-sur-le-Main | Allemagne | 760 656 (2025) |  | 96,5 | 67 | 180 | 109 694 |
| 67 | Toulouse | France | 514 819 (2023) |  | 98,5 | 68 | 152 | 451 078 |
| 70 | Kiev | Ukraine | 2 952 301 (2022) | capitale | 104 | 71 | 234 | 59 999 |
| 72 | Helsinki | Finlande | 694 392 (2025) | capitale | 110 | 73 | 254 | 54 189 |
| 73 | Édimbourg | Royaume-Uni | 488 050 (2016) |  | 113 | 74 | 166 | 109 746 |
| 76 | Tallinn | Estonie | 457 572 (2024) | capitale | 119,5 | 78 | 206 | 59 442 |
| 77 | Sarajevo | Bosnie-Herzégovine | 275 524 (2013) | capitale | 119,5 | 79 | 183 | 74 828 |
| 78 | Berne | Suisse | 136 988 (2023) | capitale | 120 | 80 | 178 | 80 340 |
| 79 | Bratislava | Slovaquie | 480 902 (2025) | capitale | 121,5 | 81 | 195 | 66 835 |
| 80 | Nice | France | 357 737 (2023) |  | 122 | 82 | 146 | 291 867 |
| 81 | Sofia | Bulgarie | 1 213 134 (2025) | capitale | 124,5 | 83 | 201 | 58 578 |
| 82 | Reykjavik | Islande | 138 772 (2025) | capitale | 127 | 85 | 192 | 63 334 |
| 84 | Zurich | Suisse | 440 935 (2025) |  | 128 | 87 | 167 | 87 215 |
| 86 | Turin | Italie | 856 087 (2026) |  | 130 | 89 | 155 | 110 805 |
| 89 | Bucarest | Roumanie | 1 716 961 (2021) | capitale | 134 | 95 | 201 | 54 638 |
| 92 | Cologne | Allemagne | 1 025 523 (2025) |  | 135,5 | 98 | 159 | 95 822 |
| 93 | Belgrade | Serbie | 1 197 714 (2022) | capitale | 136,5 | 99 | 198 | 55 112 |
| 103 | Ljubljana | Slovénie | 284 293 (2022) | capitale | 144 | 110 | 179 | 60 535 |
| 105 | Vilnius | Lituanie | 619 405 (2026) | capitale | 149,5 | 113 | 201 | 47 815 |
| 111 | Tirana | Albanie | 389 323 (2023) | capitale | 157,5 | 119 | 258 | 38 315 |
| 112 | Cracovie | Pologne | 804 237 (2023) |  | 159 | 121 | 154 | 76 404 |
| 114 | Liverpool | Royaume-Uni | 513 441 (2016) |  | 161,5 | 123 | 154 | 74 775 |
| 115 | Birmingham | Royaume-Uni | 1 137 100 (2017) |  | 162,5 | 124 | 145 | 109 375 |
| 119 | Riga | Lettonie | 588 911 (2026) | capitale | 167,5 | 129 | 199 | 43 714 |
| 123 | La Haye | Pays-Bas | 548 320 (2021) | capitale | 176 | 136 | 150 | 72 107 |
| 124 | Luxembourg | Luxembourg | 137 678 (2026) | capitale | 177 | 138 | 157 | 59 436 |
| 125 | Dresde | Allemagne | 562 764 (2025) |  | 177,5 | 139 | 154 | 62 339 |
| 127 | Anvers | Belgique | 529 247 (2020) |  | 179 | 141 | 141 | 107 640 |
| 133 | Glasgow | Royaume-Uni | 626 410 (2018) |  | 189,5 | 150 | 150 | 62 003 |
| 134 | Manchester | Royaume-Uni | 547 627 (2018) |  | 190 | 151 | 149 | 65 622 |
| 135 | Minsk | Biélorussie | 1 995 091 (2026) | capitale | 191,5 | 152 | 200 | 37 423 |
| 138 | Kaliningrad | Russie | 488 690 (2025) |  | 196 | 155 | 134 | 118 003 |
| 142 | Volgograd | Russie | 1 012 219 (2025) |  | 200 | 159 | 140 | 81 674 |
| 143 | Odesa | Ukraine | 1 010 537 (2022) |  | 201 | 160 | 151 | 54 362 |
| 151 | Malaga | Espagne | 599 063 (2025) |  | 207 | 172 | 128 | 138 233 |
| 154 | Lviv | Ukraine | 717 273 (2022) |  | 207,5 | 175 | 153 | 49 632 |
| 155 | Krasnodar | Russie | 1 154 885 (2025) |  | 208 | 176 | 216 | 31 270 |
| 156 | Zagreb | Croatie | 767 131 (2021) | capitale | 208 | 177 | 190 | 35 990 |
| 157 | La Valette | Malte | 5 197 (2021) | capitale | 208 | 178 | 164 | 43 616 |
| 159 | Thessalonique | Grèce | 309 617 (2021) |  | 211,5 | 180 | 135 | 86 303 |
| 164 | Gdańsk | Pologne | 487 834 (2024) |  | 220,5 | 186 | 144 | 56 026 |
| 172 | Skopje | Macédoine du Nord | 422 540 (2021) | capitale | 229 | 198 | 174 | 34 686 |
| 177 | Bâle | Suisse | 176 329 (2024) |  | 236 | 206 | 127 | 95 278 |
| 179 | Andorre-la-Vieille | Andorre | 24 042 (2023) | capitale | 238 | 208 | 176 | 32 078 |
| 181 | Gand | Belgique | 272 657 (2025) |  | 244 | 212 | 125 | 98 434 |
| 182 | Chișinău | Moldavie | 567 038 (2024) | capitale | 246 | 213 | 171 | 31 562 |
| 186 | Rotterdam | Pays-Bas | 664 311 (2023) |  | 248 | 217 | 144 | 45 037 |
| 187 | Kazan | Russie | 1 329 825 (2025) |  | 248,5 | 218 | 145 | 44 353 |
| 189 | Salzbourg | Autriche | 155 021 (2020) |  | 252,5 | 221 | 138 | 50 594 |
| 193 | Lausanne | Suisse | 144 873 (2024) |  | 257 | 227 | 118 | 118 798 |
| 195 | Wrocław | Pologne | 673 531 (2024) |  | 261 | 233 | 132 | 56 046 |
| 200 | Pristina (paquet optionnel) | Kosovo, paquet optionnel * | 227 466 (2024) | capitale | 320,5 | 306 | 138 | 32 943 |

### Amérique du Nord (15)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 4 | New York | États-Unis | 8 804 190 (2020) |  | 7 | 4 | 266 | 407 519 |
| 11 | Los Angeles | États-Unis | 3 898 747 (2020) |  | 33 | 11 | 234 | 191 437 |
| 12 | Washington | États-Unis | 689 545 (2020) | capitale | 33,5 | 12 | 251 | 155 058 |
| 17 | Chicago | États-Unis | 2 746 388 (2020) |  | 43,5 | 17 | 239 | 131 488 |
| 25 | Mexico | Mexique | 9 209 944 (2020) | capitale | 53 | 25 | 226 | 121 422 |
| 46 | Montréal | Canada | 1 895 211 (2024) |  | 79 | 46 | 166 | 291 812 |
| 54 | Toronto | Canada | 2 794 356 (2021) |  | 87 | 54 | 189 | 108 828 |
| 59 | San Francisco | États-Unis | 873 965 (2020) |  | 90,5 | 59 | 198 | 93 595 |
| 62 | Philadelphie | États-Unis | 1 603 797 (2020) |  | 91 | 62 | 182 | 112 213 |
| 64 | Ottawa | Canada | 1 017 449 (2021) | capitale | 92,5 | 64 | 204 | 80 589 |
| 101 | Vancouver | Canada | 662 248 (2021) |  | 142,5 | 108 | 156 | 88 513 |
| 146 | Québec | Canada | 574 482 (2024) |  | 205 | 164 | 130 | 126 417 |
| 153 | Guadalajara | Mexique | 1 385 621 (2020) |  | 207,5 | 174 | 170 | 40 425 |
| 169 | Nuuk | Groenland, partie autonome du royaume du Danemark * | 18 326 (2020) | capitale du territoire | 226,5 | 193 | 132 | 80 741 |
| 196 | La Havane | Cuba | 2 492 618 (2022) | capitale | 264 | 237 | 167 | 29 964 |

### Amérique du Sud (11)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 23 | Rio de Janeiro | Brésil | 6 211 223 (2022) |  | 51 | 23 | 263 | 106 100 |
| 45 | São Paulo | Brésil | 11 451 999 (2022) |  | 79 | 45 | 225 | 81 116 |
| 48 | Buenos Aires | Argentine | 3 121 707 (2022) | capitale | 80,5 | 48 | 231 | 79 457 |
| 63 | Bogota | Colombie | 8 034 649 (2024) | capitale | 92 | 63 | 256 | 62 781 |
| 87 | Brasilia | Brésil | 2 996 899 (2025) | capitale | 131 | 90 | 203 | 54 751 |
| 95 | Santiago | Chili | 6 257 516 (2017) | capitale | 139 | 101 | 251 | 43 798 |
| 104 | Lima | Pérou | 9 943 800 (2022) | capitale | 146,5 | 111 | 194 | 52 214 |
| 109 | Caracas | Venezuela | 2 245 744 (2017) | capitale | 154 | 117 | 186 | 51 913 |
| 139 | Montevideo | Uruguay | 1 302 954 (2023) | capitale | 196,5 | 156 | 182 | 39 711 |
| 192 | Quito | Équateur | 1 763 275 (2022) | capitale | 255 | 225 | 158 | 34 001 |
| 194 | La Paz | Bolivie | 755 732 (2024) | capitale | 259,5 | 230 | 141 | 45 168 |

### Afrique (30)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 29 | Kinshasa | Congo-Kinshasa | 14 565 700 (2020) | capitale | 63 | 29 | 184 | 220 753 |
| 34 | Le Caire | Égypte | 9 801 536 (2023) | capitale | 67 | 34 | 231 | 96 896 |
| 44 | Alger | Algérie | 2 364 230 (2008) | capitale | 78 | 44 | 190 | 121 529 |
| 69 | Rabat | Maroc | 515 619 (2024) | capitale | 102 | 70 | 170 | 119 216 |
| 85 | Le Cap | Afrique du Sud | 3 776 313 (2021) | capitale | 128,5 | 88 | 195 | 60 448 |
| 96 | Lagos | Nigeria | 15 070 000 (2022) |  | 139 | 102 | 171 | 71 246 |
| 98 | Dakar | Sénégal | 1 438 725 (2021) | capitale | 140 | 104 | 156 | 94 727 |
| 99 | Bamako | Mali | 4 227 569 (2023) | capitale | 141 | 106 | 161 | 83 978 |
| 116 | Alexandrie | Égypte | 5 362 517 (2023) |  | 163 | 125 | 154 | 73 473 |
| 117 | Brazzaville | Congo-Brazzaville | 2 145 783 (2023) | capitale | 163,5 | 126 | 157 | 69 718 |
| 122 | Addis-Abeba | Éthiopie | 5 704 000 (2024) | capitale | 173,5 | 135 | 173 | 49 801 |
| 126 | Antananarivo | Madagascar | 1 275 207 (2018) | capitale | 179 | 140 | 149 | 73 372 |
| 128 | Abidjan | Côte d’Ivoire | 5 616 633 (2021) | capitale | 179,5 | 143 | 142 | 103 594 |
| 129 | Nairobi | Kenya | 5 545 000 (2016) | capitale | 182 | 145 | 211 | 37 593 |
| 130 | Ouagadougou | Burkina Faso | 2 453 496 (2019) | capitale | 182 | 146 | 153 | 61 154 |
| 131 | Casablanca | Maroc | 3 215 935 (2024) |  | 184,5 | 148 | 133 | 170 974 |
| 132 | Tunis | Tunisie | 602 560 (2022) | capitale | 188,5 | 149 | 160 | 52 601 |
| 145 | Yaoundé | Cameroun | 2 440 462 (2012) | capitale | 205 | 163 | 152 | 51 473 |
| 148 | Johannesbourg | Afrique du Sud | 4 803 262 (2022) |  | 206 | 168 | 162 | 44 976 |
| 162 | N'Djaména | Tchad | 1 092 066 (2012) | capitale | 217 | 183 | 150 | 49 264 |
| 170 | Conakry | Guinée | 1 667 864 (2014) | capitale | 227 | 194 | 149 | 47 199 |
| 173 | Luanda | Angola | 2 487 444 (2018) | capitale | 229 | 199 | 166 | 37 169 |
| 174 | Kampala | Ouganda | 1 680 600 (2019) | capitale | 230,5 | 200 | 163 | 38 174 |
| 175 | Pretoria | Afrique du Sud | 741 651 (2011) | capitale | 233 | 201 | 170 | 35 038 |
| 178 | Yamoussoukro | Côte d’Ivoire | 340 234 (2021) | capitale | 237 | 207 | 146 | 45 760 |
| 180 | Marrakech | Maroc | 1 002 697 (2024) |  | 241 | 210 | 121 | 131 299 |
| 184 | Libreville | Gabon | 899 000 (2025) | capitale | 247,5 | 215 | 150 | 39 664 |
| 185 | Bangui | République centrafricaine | 889 231 (2020) | capitale | 248 | 216 | 146 | 43 522 |
| 190 | Abuja | Nigeria | 1 693 400 (2022) | capitale | 254 | 223 | 185 | 28 111 |
| 197 | Windhoek | Namibie | 486 169 (2023) | capitale | 264 | 238 | 155 | 33 405 |

### Asie (52)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 3 | Singapour | Singapour | 5 866 139 (2021) | capitale | 7 | 3 | 271 | 361 400 |
| 6 | Hong Kong | Hong Kong, région administrative spéciale de la Chine * | 7 413 070 (2021) |  | 11,5 | 6 | 251 | 393 630 |
| 8 | Tokyo | Japon | 14 264 798 (2022) | capitale | 19,5 | 8 | 269 | 205 446 |
| 13 | Jérusalem | Israël et Palestine, statut contesté * | 1 050 151 (2024) | capitale | 34,5 | 13 | 247 | 157 746 |
| 14 | Istanbul | Turquie | 15 655 924 (2023) |  | 36,5 | 14 | 235 | 168 567 |
| 27 | Pékin | Chine | 21 893 095 (2020) | capitale | 60 | 27 | 261 | 89 946 |
| 28 | Dubaï | Émirats arabes unis | 3 944 751 (2025) |  | 61 | 28 | 184 | 234 512 |
| 30 | Téhéran | Iran | 8 693 706 (2016) | capitale | 64,5 | 30 | 210 | 116 726 |
| 31 | Macao | Macao, région administrative spéciale de la Chine * | 682 100 (2021) |  | 65 | 31 | 201 | 130 714 |
| 32 | Shanghaï | Chine | 24 870 895 (2020) |  | 65,5 | 32 | 212 | 111 121 |
| 36 | Hô Chi Minh-Ville | Viêt Nam | 14 002 598 (2024) |  | 67,5 | 36 | 235 | 91 497 |
| 37 | Bangkok | Thaïlande | 5 676 648 (2018) | capitale | 69,5 | 37 | 224 | 97 373 |
| 49 | La Mecque | Arabie saoudite | 2 427 924 (2022) |  | 81 | 49 | 199 | 106 852 |
| 55 | Séoul | Corée du Sud | 9 668 465 (2020) | capitale | 88 | 55 | 223 | 76 973 |
| 58 | Jakarta | Indonésie | 11 135 191 (2024) | capitale | 89,5 | 58 | 224 | 74 753 |
| 68 | Kyoto | Japon | 1 463 723 (2020) |  | 102 | 69 | 232 | 62 057 |
| 71 | Bagdad | Irak | 8 126 755 (2018) | capitale | 105 | 72 | 212 | 68 434 |
| 74 | Bombay | Inde | 15 414 288 (2018) |  | 115 | 75 | 201 | 66 217 |
| 75 | Beyrouth | Liban | 2 421 354 (2023) | capitale | 118 | 76 | 183 | 75 899 |
| 83 | Bakou | Azerbaïdjan | 2 300 500 (2021) | capitale | 128 | 86 | 220 | 52 083 |
| 88 | Kuala Lumpur | Malaisie | 9 000 280 (2025) | capitale | 133,5 | 94 | 188 | 60 815 |
| 90 | Damas | Syrie | 2 685 360 (2024) | capitale | 135 | 96 | 208 | 51 898 |
| 91 | Tbilissi | Géorgie | 1 331 485 (2024) | capitale | 135 | 97 | 203 | 52 975 |
| 100 | Osaka | Japon | 2 751 862 (2021) |  | 142,5 | 107 | 176 | 63 909 |
| 102 | New Delhi | Inde | 249 998 (2011) | capitale | 143,5 | 109 | 198 | 51 945 |
| 106 | Astana | Kazakhstan | 1 078 362 (2019) | capitale | 150 | 114 | 196 | 50 038 |
| 107 | Hanoï | Viêt Nam | 8 717 600 (2024) | capitale | 151 | 115 | 179 | 56 621 |
| 108 | Abou Dabi | Émirats arabes unis | 1 570 000 (2023) | capitale | 152,5 | 116 | 166 | 68 294 |
| 110 | Riyad | Arabie saoudite | 7 009 100 (2022) | capitale | 157 | 118 | 171 | 58 214 |
| 113 | Ankara | Turquie | 5 803 482 (2023) | capitale | 160 | 122 | 216 | 41 951 |
| 118 | Erevan | Arménie | 1 106 300 (2024) | capitale | 167 | 127 | 194 | 44 636 |
| 120 | Tel Aviv | Israël | 467 875 (2021) |  | 172,5 | 133 | 161 | 59 549 |
| 121 | Manille | Philippines | 1 902 590 (2024) | capitale | 173 | 134 | 189 | 44 292 |
| 136 | Tachkent | Ouzbékistan | 2 956 384 (2023) | capitale | 194,5 | 153 | 175 | 42 443 |
| 137 | Oulan-Bator | Mongolie | 1 396 288 (2015) | capitale | 195 | 154 | 169 | 44 391 |
| 140 | Katmandou | Népal | 845 767 (2021) | capitale | 198 | 157 | 175 | 41 466 |
| 141 | Taipei (paquet optionnel) | Taïwan, paquet optionnel * | 2 429 429 (2026) | capitale | 198 | 158 | 174 | 41 476 |
| 144 | Canton | Chine | 18 676 605 (2020) |  | 201 | 161 | 146 | 62 681 |
| 147 | Dacca | Bangladesh | 16 800 000 (2017) | capitale | 206 | 167 | 202 | 33 481 |
| 149 | Chongqing | Chine | 32 054 159 (2020) |  | 206,5 | 169 | 134 | 103 494 |
| 150 | Islamabad | Pakistan | 1 014 825 (2017) | capitale | 207 | 170 | 178 | 38 484 |
| 152 | Karachi | Pakistan | 14 910 352 (2017) |  | 207,5 | 173 | 183 | 37 059 |
| 158 | Calcutta | Inde | 4 496 694 (2011) |  | 210 | 179 | 181 | 37 559 |
| 161 | Hiroshima | Japon | 1 198 021 (2021) |  | 216 | 182 | 139 | 71 793 |
| 163 | Nicosie | Chypre, coupée par la zone tampon de l'ONU, le nord tenu par Chypre du Nord * | 56 848 (2021) | capitale (CYP) | 219,5 | 185 | 181 | 35 916 |
| 165 | Kaboul | Afghanistan | 5 333 284 (2025) | capitale | 222,5 | 187 | 193 | 31 825 |
| 166 | Izmir | Turquie | 4 493 242 (2024) |  | 224 | 189 | 143 | 56 419 |
| 167 | Doha | Qatar | 1 186 023 (2020) | capitale | 226 | 190 | 169 | 36 919 |
| 171 | Pyongyang | Corée du Nord | 2 863 000 (2015) | capitale | 229 | 197 | 177 | 33 976 |
| 183 | Edirne | Turquie | 180 327 (2018) |  | 247 | 214 | 268 | 22 970 |
| 188 | Samarcande | Ouzbékistan | 546 303 (2020) |  | 250,5 | 220 | 128 | 72 432 |
| 191 | Phnom Penh | Cambodge | 2 129 371 (2019) | capitale | 255 | 224 | 161 | 33 633 |

### Océanie (10)

| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |
|---|---|---|---|---|---|---|---|---|
| 65 | Sydney | Australie | 5 450 496 (2023) |  | 94,5 | 66 | 225 | 70 797 |
| 94 | Melbourne | Australie | 5 350 705 (2024) |  | 136,5 | 100 | 178 | 68 316 |
| 97 | Canberra | Australie | 381 488 (2014) | capitale | 140 | 103 | 188 | 57 336 |
| 160 | Brisbane | Australie | 2 706 966 (2023) |  | 214,5 | 181 | 150 | 49 788 |
| 168 | Wellington | Nouvelle-Zélande | 216 200 (2023) | capitale | 226,5 | 191 | 166 | 37 766 |
| 176 | Perth | Australie | 2 141 834 (2021) |  | 234 | 204 | 154 | 40 034 |
| 198 | Auckland (plancher) | Nouvelle-Zélande | 1 470 100 (2020) |  | 301,5 | 283 | 135 | 39 288 |
| 199 | Adélaïde (plancher) | Australie | 1 387 290 (2021) |  | 309 | 288 | 142 | 33 012 |
| 201 | Papeete (plancher) | Polynésie française, territoire de la France * | 26 654 (2022) | capitale du territoire | 476,5 | 491 | 93 | 55 965 |
| 202 | Port Moresby (plancher) | Papouasie-Nouvelle-Guinée | 317 374 (2012) | capitale | 484,5 | 503 | 136 | 12 668 |

## 2. Juste sous la coupe (10 par continent, pour échanger)

Les suivantes du rang combiné dans chaque continent, avec ce qui les laisse dehors : « rang » (la coupe), le plafond de leur pays, ou le plancher d'un autre continent.

### Europe

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Lille | France | 238 246 (2023) |  | 132 | 92 | 144 | 269 999 | FRA a ses 6 villes |
| Rouen | France | 117 662 (2023) |  | 140 | 105 | 143 | 234 597 | FRA a ses 6 villes |
| Gênes | Italie | 567 362 (2026) |  | 147 | 112 | 151 | 103 215 | ITA a ses 6 villes |
| Palerme | Italie | 624 618 (2026) |  | 167,5 | 130 | 151 | 75 829 | ITA a ses 6 villes |
| Montpellier | France | 310 240 (2023) |  | 176,5 | 137 | 130 | 316 748 | FRA a ses 6 villes |
| Grenoble | France | 156 140 (2023) |  | 181,5 | 144 | 130 | 250 654 | FRA a ses 6 villes |
| Stuttgart | Allemagne | 609 365 (2025) |  | 183 | 147 | 155 | 57 919 | DEU a ses 6 villes |
| Leipzig | Allemagne | 615 932 (2025) |  | 205,5 | 166 | 146 | 59 982 | DEU a ses 6 villes |
| Besançon | France | 118 489 (2023) |  | 219 | 184 | 123 | 214 645 | FRA a ses 6 villes |
| Düsseldorf | Allemagne | 619 444 (2025) |  | 226,5 | 192 | 148 | 49 512 | DEU a ses 6 villes |

### Amérique du Nord

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Boston | États-Unis | 675 647 (2020) |  | 94 | 65 | 184 | 106 449 | USA a ses 6 villes |
| Atlanta | États-Unis | 498 715 (2020) |  | 118 | 77 | 182 | 77 972 | USA a ses 6 villes |
| Miami | États-Unis | 442 241 (2020) |  | 126 | 84 | 174 | 78 349 | USA a ses 6 villes |
| Las Vegas | États-Unis | 641 903 (2020) |  | 131,5 | 91 | 169 | 80 263 | USA a ses 6 villes |
| Seattle | États-Unis | 737 015 (2020) |  | 132,5 | 93 | 162 | 95 609 | USA a ses 6 villes |
| Détroit | États-Unis | 639 111 (2020) |  | 158 | 120 | 152 | 81 109 | USA a ses 6 villes |
| Houston | États-Unis | 2 304 580 (2020) |  | 167 | 128 | 166 | 56 867 | USA a ses 6 villes |
| Dallas | États-Unis | 1 304 379 (2020) |  | 168,5 | 131 | 155 | 68 571 | USA a ses 6 villes |
| La Nouvelle-Orléans | États-Unis | 383 997 (2020) |  | 171,5 | 132 | 146 | 87 497 | USA a ses 6 villes |
| Denver | États-Unis | 715 522 (2020) |  | 179,5 | 142 | 163 | 54 658 | USA a ses 6 villes |

### Amérique du Sud

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Curitiba | Brésil | 1 773 718 (2022) |  | 269 | 239 | 242 | 21 332 | sortie pour le plancher (Océanie) |
| Valparaíso | Chili | 296 655 (2017) |  | 294 | 265 | 222 | 18 773 | rang |
| Medellín | Colombie | 2 529 403 (2018) |  | 313 | 293 | 136 | 36 250 | rang |
| Asuncion | Paraguay | 462 241 (2022) | capitale | 319 | 304 | 158 | 24 151 | rang |
| Sucre | Bolivie | 360 544 (2021) | capitale | 408 | 396 | 137 | 20 857 | rang |
| Salvador | Brésil | 2 417 678 (2022) |  | 417 | 411 | 121 | 27 907 | rang |
| Concepción | Chili | 217 537 (2017) |  | 432,5 | 430 | 214 | 5 685 | rang |
| Paramaribo | Suriname | 223 757 (2019) | capitale | 436 | 433 | 144 | 14 449 | rang |
| Belo Horizonte | Brésil | 2 315 560 (2022) |  | 439,5 | 436 | 122 | 24 171 | rang |
| Cuzco | Pérou | 428 450 (2017) |  | 442 | 440 | 101 | 44 636 | rang |

### Afrique

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Nouakchott | Mauritanie | 1 446 761 (2023) | capitale | 277 | 247 | 144 | 37 908 | rang |
| Khartoum | Soudan | 5 345 000 (2018) | capitale | 279 | 250 | 164 | 28 547 | rang |
| Accra | Ghana | 1 782 150 (2021) | capitale | 280,5 | 253 | 183 | 24 483 | rang |
| Mogadiscio | Somalie | 2 330 708 (2019) | capitale | 294 | 267 | 151 | 29 701 | rang |
| Niamey | Niger | 1 496 260 (2024) | capitale | 294,5 | 269 | 149 | 30 940 | rang |
| Kigali | Rwanda | 1 745 555 (2022) | capitale | 298 | 277 | 152 | 28 720 | rang |
| Fès | Maroc | 1 167 842 (2024) |  | 315 | 298 | 110 | 88 621 | rang |
| Lomé | Togo | 2 188 376 (2023) | capitale | 321 | 307 | 149 | 26 864 | rang |
| Tanger | Maroc | 1 275 428 (2024) |  | 326 | 311 | 107 | 101 683 | rang |
| Oran | Algérie | 803 329 (2008) |  | 336,5 | 322 | 105 | 104 605 | rang |

### Asie

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Médine | Arabie saoudite | 1 411 599 (2022) |  | 269 | 240 | 146 | 38 043 | sortie pour le plancher (Océanie) |
| Almaty | Kazakhstan | 2 228 675 (2024) |  | 269,5 | 241 | 136 | 47 355 | sortie pour le plancher (Océanie) |
| Wuhan | Chine | 12 326 518 (2020) |  | 282 | 255 | 164 | 28 165 | rang |
| Gaza | Palestine | 590 481 (2017) |  | 283 | 258 | 120 | 75 086 | rang |
| Amman | Jordanie | 4 007 526 (2015) | capitale | 294 | 266 | 172 | 24 456 | rang |
| Mascate | Oman | 1 421 409 (2019) | capitale | 295,5 | 271 | 144 | 33 803 | rang |
| Djeddah | Arabie saoudite | 4 697 000 (2021) |  | 295,5 | 272 | 143 | 35 012 | rang |
| Sanaa | Yémen | 2 957 000 (2015) | capitale | 296,5 | 274 | 151 | 29 152 | rang |
| Bichkek | Kirghizstan | 1 191 000 (2025) | capitale | 300,5 | 281 | 169 | 24 352 | rang |
| Yokohama | Japon | 3 757 630 (2020) |  | 301 | 282 | 149 | 29 771 | rang |

### Océanie

| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |
|---|---|---|---|---|---|---|---|---|
| Darwin | Australie | 139 902 (2021) |  | 512 | 537 | 119 | 16 264 | AUS a ses 6 villes |
| Hobart | Australie | 197 451 (2021) |  | 519 | 545 | 121 | 14 655 | AUS a ses 6 villes |
| Nouméa | Nouvelle-Calédonie | 96 082 (2019) | capitale du territoire | 520 | 547 | 90 | 53 274 | rang |
| Suva | Fidji | 88 271 (2009) | capitale | 526,5 | 554 | 126 | 12 287 | rang |
| Christchurch | Nouvelle-Zélande | 383 200 (2020) |  | 534 | 564 | 110 | 18 655 | rang |
| Apia | Samoa | 37 708 (2006) | capitale | 536 | 566 | 129 | 9 945 | rang |
| Port-Vila | Vanuatu | 49 034 (2020) | capitale | 538 | 568 | 124 | 11 427 | rang |
| Majuro | Îles Marshall | 30 000 (2008) | capitale | 589 | 625 | 116 | 10 012 | rang |
| Funafuti | Tuvalu | 6 025 (2012) | capitale | 595,5 | 634 | 116 | 9 447 | rang |
| Honiara | Îles Salomon | 84 520 (2017) | capitale | 608,5 | 642 | 118 | 7 547 | rang |

## 3. Les lignes de `geodata/villes-main.json`

| Ville | Qid | Ligne | Raison |
|---|---|---|---|
| Cité du Vatican | Q237 | retrait | l'item est le pays (son rang est celui de l'article « Vatican ») et son point de Wikidata tombe dans Rome, à 3 km de la ville de Rome de la liste : placer l'un serait placer l'autre (D610 : le juste est la ville la plus proche du doigt) ; l'État reste un pays de la carte |
| Babylone | Q5684 | retrait | site antique (Irak), pas une ville habitée : ses 150 000 habitants de Wikidata, sans date, sont ceux d'une province ancienne ; on le connaît par l'histoire, pas sur une carte d'aujourd'hui |
| Delhi | Q1353 | retrait | doublon de New Delhi (capitale, retenue) : le territoire de Delhi contient New Delhi, leurs points sont à 5 km ; garder les deux rendrait l'une ou l'autre fausse au doigt (D610) |

| Ville | Qid | Nom ou alias | Raison |
|---|---|---|---|
| Bombay | Q1156 | alias : Mumbai | nom officiel depuis 1995, d'usage en anglais et de plus en plus en français (étude J4, § 4.1) |
| Canton | Q16572 | alias : Guangzhou | nom en pinyin, celui des cartes et de l'anglais (étude J4, § 4.1) |
| Calcutta | Q1348 | alias : Kolkata | nom officiel depuis 2001, d'usage en anglais |
| Hô Chi Minh-Ville | Q1854 | alias : Saïgon | ancien nom, toujours courant en français (Wikipédia en français, « Hô Chi Minh-Ville ») |
| Odesa | Q1874 | alias : Odessa | graphie française usuelle jusqu'en 2022 ; « Odesa », la translittération de l'ukrainien, est le libellé de Wikidata |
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
| Monaco (Monaco) | Nice (France) | 13 km |
| La Haye (Pays-Bas) | Rotterdam (Pays-Bas) | 21 km |
| Bruxelles (Belgique) | Anvers (Belgique) | 42 km |
| Kyoto (Japon) | Osaka (Japon) | 43 km |
| Bruxelles (Belgique) | Gand (Belgique) | 50 km |

## 6. Les 84 capitales de pays jouables hors de la liste

Pour information : la règle ne prend pas toutes les capitales (D608 les comprend dans le vivier, pas dans la liste).

Accra (Ghana), Achgabat (Turkménistan), Amman (Jordanie), Apia (Samoa), Asmara (Érythrée), Asuncion (Paraguay), Bandar Seri Begawan (Brunei), Banjul (Gambie), Basseterre (Saint-Christophe-et-Niévès), Belmopan (Belize), Bichkek (Kirghizstan), Bissau (Guinée-Bissau), Bridgetown (Barbade), Castries (Sainte-Lucie), Cité du Vatican (État de la Cité du Vatican), Ciudad de la Paz (Guinée équatoriale), Dili (Timor oriental), Djibouti (Djibouti), Djouba (Soudan du Sud), Dodoma (Tanzanie), Douchanbé (Tadjikistan), Freetown (Sierra Leone), Funafuti (Tuvalu), Gaborone (Botswana), Georgetown (Guyana), Gitega (Burundi), Guatemala (Guatemala), Harare (Zimbabwe), Honiara (Îles Salomon), Jérusalem-Est (Palestine), Khartoum (Soudan), Kigali (Rwanda), Kingston (Jamaïque), Kingstown (Saint-Vincent-et-les Grenadines), Koweït (Koweït), Lilongwe (Malawi), Lomé (Togo), Lusaka (Zambie), Majuro (Îles Marshall), Malé (Maldives), Managua (Nicaragua), Manama (Bahreïn), Maputo (Mozambique), Mascate (Oman), Maseru (Lesotho), Mbabane (Eswatini), Mogadiscio (Somalie), Monrovia (Liberia), Moroni (Comores), Nassau (Bahamas), Naypyidaw (Myanmar (Birmanie)), Ngerulmud (Palaos), Niamey (Niger), Nouakchott (Mauritanie), Nukuʻalofa (Tonga), Palikir (Micronésie), Panama (Panama), Paramaribo (Suriname), Podgorica (Monténégro), Port-au-Prince (Haïti), Port-d'Espagne (Trinité-et-Tobago), Port-Louis (Maurice), Port-Vila (Vanuatu), Porto-Novo (Bénin), Praia (Cap-Vert), Roseau (Dominique), Saint John's (Antigua-et-Barbuda), Saint-Domingue (République dominicaine), Saint-Georges (Grenade), Saint-Marin (Saint-Marin), San José (Costa Rica), San Salvador (Salvador), Sanaa (Yémen), São Tomé (Sao Tomé-et-Principe), Sri Jayawardenapura Kotte (Sri Lanka), Suva (Fidji), Tarawa-Sud (Kiribati), Tegucigalpa (Honduras), Thimphou (Bhoutan), Tripoli (Libye), Vaduz (Liechtenstein), Victoria (Seychelles), Vientiane (Laos), Yaren (Nauru).
