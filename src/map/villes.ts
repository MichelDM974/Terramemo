// Villes du monde (J4, lot 4b ; étude 2026-11-25-j4-conception.md § 4) : public/geo/villes.json (geodata/villes.mjs) et
// son fichier de langue, lus une fois à la demande (le sujet choisi dans Jouer, la première frappe de la recherche, une
// séance ou un quiz qui en pose), jamais au premier affichage.
//
// Une ville est un point : sur la carte, une zone sans tracé (FORME_VILLE), d'aire nulle (l'anneau des zones minuscules
// l'entoure toujours). La carte la reçoit par prendreVilles (index commun, lieux.ts) ; noterPoint (pick.ts) la note.
import { unionEmprises, type Emprise } from './geo';
import type { Forme, Ville } from './types';

export type { Ville } from './types';

/**
 * Les 200 villes jouables par continent (D608 : la liste relue, sans Taipei ni Pristina, du paquet optionnel éteint,
 * D622), de la plus connue à la moins connue, les Qid sans leur Q. Écrites ici, comme IDS_MERS : Jouer, les séries et
 * les épreuves les comptent sans rien lire ; un id de fiche écrit au journal ne s'efface plus. tests/villes.test.ts les
 * confronte aux données.
 */
const PAR_CONTINENT = {
  Africa: '3838 85 3561 3551 5465 3718 8673 3703 87 3844 3624 1515 3915 7903 3777 3870 3572 3808 34647 3659 3733 3897 3894 3926 3768 101625 3832 3825 3787',
  'North America': '60 65 61 1297 1489 340 172 1345 62 1930 24639 2145 9022 226',
  'South America': '8678 174 1486 2841 2844 2887 2868 1533 1335 2900 1491',
  Asia: '334 8646 1490 1218 406 612 956 3616 14773 8686 1854 1861 5806 8684 3630 34600 1530 1156 3820 9248 1865 994 3766 35765 987 1858 1520 1519 3692 3640 1953 33935 1461 23430 269 16572 3037 11725 1362 1354 8660 1348 34664 35997 3856 5838 3861 18808 5753 43387 1850',
  Europe: '90 235 84 220 2807 64 1085 1741 727 656 1492 1781 649 1524 597 239 490 456 641 1410 1748 1726 1479 23482 1754 2044 585 71 270 6602 1761 1055 2634 7880 1794 1899 23436 1757 11194 70 8717 1770 1780 472 72 495 1764 365 19660 3711 437 8818 216 31487 2256 24826 19689 1773 36600 12892 1842 1731 4093 18125 1829 2280 914 1874 8851 36036 17151 23800 1435 3646 10305 1792 384 78 1863 1296 34370 900 21197 34713 807',
  Oceania: '3130 3141 3114 34932 23661 3183 37100 5112 130800 36526',
} as const;

/** Les ids (Qid) des villes jouables de chaque continent. */
export const VILLES_CONTINENT: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  Object.entries(PAR_CONTINENT).map(([c, l]) => [c, l.split(' ').map((n) => `Q${n}`)]),
);
/** Les ids (Qid) des 200 villes jouables. */
export const IDS_VILLES: readonly string[] = Object.values(VILLES_CONTINENT).flat();

const CONTINENT_DE = new Map(Object.entries(VILLES_CONTINENT).flatMap(([c, ids]) => ids.map((id) => [id, c] as const)));

/** L'id est-il celui d'une ville jouable ? */
export const estIdVille = (id: string): boolean => CONTINENT_DE.has(id);

/** Une ligne de villes.json, telle que servie. */
interface VilleBrute {
  q: string;
  lon: number;
  lat: number;
  /** L'entité dont le tracé de fait la contient. */
  pays: string;
  /** Du plus connu (1) au moins connu. */
  rang: number;
  /** 1 : ville en zone contestée ou dans une entité non jouable (table de D622). */
  x?: 1;
}

interface NomsVilles {
  noms: Readonly<Record<string, string>>;
  alias: Readonly<Record<string, readonly string[]>>;
  /** Le rattachement écrit d'une ville de la table (« Israël et Palestine, statut contesté »). */
  rattachements: Readonly<Record<string, string>>;
}

/**
 * Les villes dont un autre pays que celui du tracé compte aussi quand le pays suffit (paysDeVille) : le souverain d'un
 * territoire, les deux parties d'une ville disputée. Tenue à la main, une ligne par ville à rattachement (tests).
 */
const AUSSI_DANS: Readonly<Record<string, readonly string[]>> = {
  Q8646: ['CHN'], // Hong Kong
  Q14773: ['CHN'], // Macao
  Q1218: ['PSE'], // Jérusalem
  Q1410: ['GBR'], // Gibraltar
  Q3856: ['CYP'], // Nicosie
  Q226: ['DNK'], // Nuuk
  Q130800: ['FRA'], // Papeete
};

/** Les pays qui contiennent cette ville, pour une question où toucher le pays suffit (Question.auPays) : celui du tracé d'abord. */
export const paysDeVille = (v: Pick<Ville, 'id' | 'pays'>): readonly string[] => [v.pays, ...(AUSSI_DANS[v.id] ?? [])];

/** La forme d'une ville sur la carte : aucune. */
export const FORME_VILLE: Forme = { type: 'Feature', properties: { id: '' }, geometry: { type: 'MultiPolygon', coordinates: [] } };

/** Le côté (km) qu'une ville occupe pour les cadrages de la carte (montrer, montrerZone), sinon au zoom maximal sur un point : sa région autour. */
export const COTE_VILLE_KM = 600;

/** Une marge (degrés) autour de villes cadrées : elles sont des points, la plus à l'ouest serait sinon au bord de l'écran. */
const MARGE_EMPRISE = 2;

/** L'emprise de ces villes, l'antiméridien franchi s'il le faut (une série d'Océanie) ; null sans ville. */
export const empriseVilles = (villes: readonly Pick<Ville, 'point'>[]): Emprise | null =>
  unionEmprises(villes.map(({ point: [lon, lat] }) => [lon - MARGE_EMPRISE, Math.max(-90, lat - MARGE_EMPRISE), lon + MARGE_EMPRISE, Math.min(90, lat + MARGE_EMPRISE)]));

/** Les deux fichiers assemblés : les villes jouables, par rang ; lève sur une ville sans nom (le Qid ne s'affiche jamais) ou absente. */
export function lireVilles(lignes: readonly VilleBrute[], fr: NomsVilles): Ville[] {
  const jouables = lignes.filter((l) => estIdVille(l.q));
  if (jouables.length !== IDS_VILLES.length) throw new Error(`villes : ${jouables.length} lignes sur ${IDS_VILLES.length}`);
  return jouables
    .map((l): Ville => {
      const nom = fr.noms[l.q];
      if (!nom) throw new Error(`villes : ${l.q} sans nom`);
      const compatriotes = l.x ? [] : jouables.filter((v) => v !== l && !v.x && v.pays === l.pays);
      return {
        id: l.q,
        statut: 'jouable',
        superficie_km2: 0,
        partie_max_km2: 0,
        point: [l.lon, l.lat],
        bbox: [l.lon, l.lat, l.lon, l.lat],
        micro: false,
        voisins: compatriotes.map((v) => v.q),
        sorte: 'ville',
        nom,
        alias: fr.alias[l.q] ?? [],
        continent: CONTINENT_DE.get(l.q)!,
        pays: l.pays,
        rang: l.rang,
        rattachement: l.x ? (fr.rattachements[l.q] ?? null) : null,
      };
    })
    .sort((a, b) => a.rang - b.rang);
}

/**
 * Les villes dessinées en points (couche du dessus des trois rendus) : toutes pour la carte de la mémoire « Villes »
 * (`toutes`, CarteAffichee.montrerVilles), sinon les seules marquées (la cible, la ville désignée). Dans l'ordre du
 * dessin : jamais vues, teintées, marquées, si bien qu'un point qui dit quelque chose n'est jamais couvert.
 */
export function villesVues(villes: readonly Ville[], toutes: boolean, teintees: { has(id: string): boolean } | null, marques: { has(id: string): boolean; readonly size: number }): Ville[] {
  if (!toutes && !marques.size) return [];
  const rang = (v: Ville) => (marques.has(v.id) ? 2 : teintees?.has(v.id) ? 1 : 0);
  const parRang: [Ville[], Ville[], Ville[]] = [[], [], []];
  for (const v of villes) {
    const r = rang(v);
    if (r === 2 || toutes) parRang[r].push(v);
  }
  return parRang.flat();
}

/** Lit un fichier JSON servi ; « <fichier> : HTTP xxx » levé comme les autres chargements. */
type Lecteur = (chemin: string) => Promise<unknown>;

const lireHttp: Lecteur = async (chemin) => {
  const r = await fetch(chemin);
  if (!r.ok) throw new Error(`${chemin.split('/').pop()} : HTTP ${r.status}`);
  return r.json();
};

let chargees: Ville[] | null = null;
let enCours: Promise<Ville[]> | null = null;

/** Les villes, lues une fois ; un échec (hors ligne) ne reste pas en cache. `lire` : les tests. */
export function chargerVilles(lire: Lecteur = lireHttp, base = '/geo/'): Promise<Ville[]> {
  if (chargees) return Promise.resolve(chargees);
  if (!enCours) {
    const p = Promise.all([lire(`${base}villes.json`), lire(`${base}villes.fr.json`)]).then(([l, fr]) => (chargees = lireVilles(l as VilleBrute[], fr as NomsVilles)));
    enCours = p;
    const fini = () => void (enCours = null);
    p.then(fini, fini);
  }
  return enCours;
}

/** Les villes si elles sont déjà lues (sans réseau), null sinon. */
export const villesChargees = (): readonly Ville[] | null => chargees;

/** Tests : oublie ce qui a été lu. */
export function oublierVilles(): void {
  chargees = null;
  enCours = null;
}
