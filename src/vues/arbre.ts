// L'arbre de l'écran « Jouer » (pur ; décision « Écran Jouer », ticket #18) :
// un choix par écran, d'abord la branche (Entraînement ou Classé), puis le
// sujet (Pays, Capitales, Drapeaux, Voisins, Habitants, Superficies, Océans et mers, Communes), la série (Tous
// les pays puis les continents ; La Réunion ; la série unique des mers, sautée), et l'exercice en
// dernier. Déclaratif : un sujet de plus est une entrée de SUJETS (ses séries,
// ses exercices par branche), son nom (textes.jouer.sujets) et son rendu
// (src/vues/sujets.ts, textes.sujets), pas du code de vue. Un niveau de choix à une seule option est sauté (Communes mène
// directement à La Réunion), règle générale ; chaque niveau a son adresse
// (#jouer, #jouer/classe, #jouer/classe/pays, #jouer/classe/pays/Africa) :
// le retour du navigateur et celui d'Android remontent l'historique d'un
// niveau à la fois (src/main.ts), un niveau sauté n'y laissant pas d'entrée.
// Le quiz général (étude J2 § 7.1, décision « Quiz général ») est la
// première tuile de la racine, devant les deux branches : il n'est pas une
// branche (ni sujets ni séries, rien pour la Révision du jour), mais un
// niveau à part, `#jouer/quiz`, qui propose ses quatre difficultés.
import { MODES_EPREUVE, sujetOuvert, type ModeEpreuve } from '../epreuve/chrono';
import { DIFFICULTES, type Difficulte } from '../quiz/types';
import { aSilhouette, aVoisins, estDomaine } from '../srs/fiches';
import { SILHOUETTES_VISIBLES, VILLES_VISIBLES } from '../visibles';
import type { NomTerrain } from '../map/types';
import { IDS_VILLES, VILLES_CONTINENT } from '../map/villes';
import { nomSerie, SERIE_TOUS, serieMers, type Serie } from './cibles';
import { nomMode } from './scores';
import { compteSerie, estSujetRendu } from './sujets';
import { textes } from './textes';

/**
 * Exercice d'une partie : Apprendre (une séance sur la grappe suivante de la
 * série, J1a), Trouver (localiser), Reconnaître (nommer) ou une épreuve
 * classée. Ids des records et du classement, inchangés.
 */
export type ModeJeu = 'apprendre' | 'localiser' | 'nommer' | ModeEpreuve;

/** Le mode est une épreuve classée (la vue des épreuves, chrono.ts) ; sinon un exercice de Toucher. */
export const estEpreuve = (m: ModeJeu): m is ModeEpreuve => (MODES_EPREUVE as readonly string[]).includes(m);

/** Nom affiché d'un exercice : « Apprendre », « Trouver », « Reconnaître », « Chrono », « Sans faute ». */
export const nomExercice = (m: ModeJeu): string => (estEpreuve(m) ? nomMode(m) : textes.toucher[m]);

/** Les deux branches du premier écran (décision « Noms des modes ») : sans points, ou notée au classement. */
export type Branche = 'entrainement' | 'classe';
export const BRANCHES: readonly Branche[] = ['entrainement', 'classe'];

/**
 * Un sujet : une sorte de lieu, ses séries (prises dans le catalogue, dans son
 * ordre) et ses exercices permis par branche. Un sujet sans exercice dans une
 * branche, ou sans série, n'y est pas proposé.
 */
export interface DefSujet {
  id: string;
  series(catalogue: readonly Serie[]): Serie[];
  modes: Readonly<Record<Branche, readonly ModeJeu[]>>;
}

/** Les exercices qui se jouent en touchant la carte : ceux des pays et des communes. */
const SUR_LA_CARTE: DefSujet['modes'] = { entrainement: ['localiser', 'nommer'], classe: MODES_EPREUVE };
/**
 * Pays et communes apprennent en plus (décision « Apprendre et Révision du
 * jour » : Apprendre, exercice de chaque série, sa grappe suivante ; défaut
 * D6 : sous La Réunion, ses 4 grappes de 6 communes, leur propre budget).
 */
const AVEC_APPRENDRE: DefSujet['modes'] = { entrainement: ['apprendre', ...SUR_LA_CARTE.entrainement], classe: MODES_EPREUVE };
const duTerrain = (t: NomTerrain) => (c: readonly Serie[]) => c.filter((s) => s.terrain === t);

/**
 * Silhouettes (étude J4 § 6 et § 7.2, lot 1 ; D601 a) : les séries des pays
 * sans les 29 pays sans silhouette (D618 a : 166, « 49 silhouettes » en
 * Afrique) ; Apprendre, Trouver (la silhouette montrée, on touche le pays,
 * D619 a), Reconnaître (la silhouette, quatre noms), Chrono et Sans faute.
 * Dans SUJETS quand leur liste est relue (SILHOUETTES_VISIBLES).
 */
export const SUJET_SILHOUETTES: DefSujet = {
  id: 'silhouettes',
  series: (c) =>
    duTerrain('monde')(c).map((s) => {
      const ids = s.ids.filter(aSilhouette);
      return { ...s, ids, n: ids.length };
    }),
  modes: AVEC_APPRENDRE,
};

/**
 * Voisins (étude J4 § 3 et § 7.2, lot 2 ; D605 à D607) : les séries des pays
 * sans les 39 qui n'ont aucun voisin jouable (156, « 48 pays » en Afrique), et
 * sans série de moins de deux questions (l'Océanie : la Papouasie-Nouvelle-
 * Guinée seule, qui reste dans « Tous les pays ») ; Apprendre, Trouver (on
 * touche chaque voisin), Reconnaître (la liste des voisins, on touche le
 * pays), Chrono et Sans faute (4 s plus 2 s par voisin, D607 a).
 */
export const SUJET_VOISINS: DefSujet = {
  id: 'voisins',
  series: (c) =>
    duTerrain('monde')(c)
      .map((s) => {
        const ids = s.ids.filter(aVoisins);
        return { ...s, ids, n: ids.length };
      })
      .filter((s) => s.n > 1),
  modes: AVEC_APPRENDRE,
};

/**
 * Villes (étude J4 § 4 et § 7.2, lot 4b ; D608 à D612) : 200 villes, « Toutes les villes » et les six continents, comptées
 * sans rien lire (VILLES_CONTINENT) ; Apprendre, Trouver (juste à 100 km près), Reconnaître, Chrono et Sans faute.
 */
export const SUJET_VILLES: DefSujet = {
  id: 'villes',
  series: (c) =>
    duTerrain('monde')(c).flatMap((s) => {
      const ids = s.id === SERIE_TOUS ? IDS_VILLES : VILLES_CONTINENT[s.id];
      return ids ? [{ ...s, ids: [...ids], n: ids.length }] : [];
    }),
  modes: AVEC_APPRENDRE,
};

/**
 * Les sujets, dans l'ordre affiché (D53 b, décision « Ordre des sujets ») :
 * les sujets du monde ensemble, Communes en dernier. Aucun sujet « à venir »
 * factice : un sujet existe quand il se joue.
 */
export const SUJETS: readonly DefSujet[] = [
  { id: 'pays', series: duTerrain('monde'), modes: AVEC_APPRENDRE },
  // Capitales (étude J2 § 7.2, lot 1) : les séries des pays, tailles comprises (D37 c : les 9 pays au nom de leur
  // capitale restent en Trouver et en épreuve) ; ses épreuves classées ouvertes (creerArbre, sujetOuvert).
  { id: 'capitales', series: duTerrain('monde'), modes: AVEC_APPRENDRE },
  // Drapeaux (étude J2 § 7.2, lot 2) : les séries des pays (195 jouables, « 54 drapeaux » en Afrique) ; ses épreuves
  // classées ouvertes comme celles des capitales (creerArbre, sujetOuvert).
  { id: 'drapeaux', series: duTerrain('monde'), modes: AVEC_APPRENDRE },
  // Silhouettes (J4, lot 1), près des drapeaux (des images de pays, D601 a) : cachées tant que leur liste attend
  // la relecture de l'utilisateur (src/visibles.ts).
  ...(SILHOUETTES_VISIBLES ? [SUJET_SILHOUETTES] : []),
  // Voisins (J4, lot 2), après les silhouettes (décision « Ordre des sujets ») ; ses épreuves ouvertes (EPREUVES_SUJETS).
  SUJET_VOISINS,
  // Villes (J4, lot 4b), après les voisins (src/visibles.ts).
  ...(VILLES_VISIBLES ? [SUJET_VILLES] : []),
  // Habitants et Superficies (J4, lot 3 ; D601, D613 à D617), après les villes : les
  // séries des pays (195) ; Apprendre, Trouver (le curseur), Reconnaître (un QCM sur le nombre), Chrono et Sans faute
  // (15 s par question, au curseur) ; leurs épreuves ouvertes (EPREUVES_SUJETS).
  { id: 'habitants', series: duTerrain('monde'), modes: AVEC_APPRENDRE },
  { id: 'superficies', series: duTerrain('monde'), modes: AVEC_APPRENDRE },
  // Océans et mers (étude J2 § 7.2, lot 3b) : une série unique de 50 (D44 a), son niveau sauté comme celui de
  // Communes ; Apprendre (ses grappes, grappesMers), Trouver, Reconnaître ; sous Classé, Chrono et Sans faute,
  // ses épreuves ouvertes comme les autres (EPREUVES_SUJETS ; creerArbre, sujetOuvert).
  { id: 'mers', series: () => [serieMers()], modes: AVEC_APPRENDRE },
  { id: 'communes', series: duTerrain('reunion'), modes: AVEC_APPRENDRE },
];

/** Un écran de Jouer : la racine (le quiz, les branches), les difficultés du quiz, les sujets, les séries ou les exercices d'une série. */
export type Niveau =
  | { type: 'racine' }
  | { type: 'quiz' }
  | { type: 'sujets'; branche: Branche }
  | { type: 'series'; branche: Branche; sujet: string }
  | { type: 'exercices'; branche: Branche; sujet: string; serie: string };

/** Une partie lancée depuis Jouer : de quoi la relancer (Rejouer) et la retrouver dans l'arbre. */
export interface Lancement {
  branche: Branche;
  sujet: string;
  serie: string;
  mode: ModeJeu;
  /** Apprendre lancé par « Apprendre ce lieu » de la fiche (#34, lot F7) : le lieu dont la grappe passe en tête ; jamais gardé (garderDerniere). */
  lieu?: string;
}

/**
 * Une partie du quiz général lancée depuis Jouer : sa difficulté. Lancement
 * reste la forme d'une série (Toucher et les épreuves la lisent) ; la
 * dernière partie gardée est l'une ou l'autre (PartieJouer).
 */
export interface LancementQuiz {
  quiz: Difficulte;
}

/** Ce que Jouer lance et garde (la dernière partie, marquée à chaque niveau) : une série, ou le quiz. */
export type PartieJouer = Lancement | LancementQuiz;

/** La partie est-elle un quiz ? */
export const estQuiz = (l: PartieJouer): l is LancementQuiz => 'quiz' in l;

/** Le premier choix de la racine (étude J2 § 7.1 : `data-racine="quiz"`), devant les branches. */
export const QUIZ = 'quiz';

/** Le niveau du quiz : ses quatre difficultés. */
export const NIVEAU_QUIZ: Niveau = { type: 'quiz' };

const RACINE: Niveau = { type: 'racine' };

const estDifficulte = (d: unknown): d is Difficulte => typeof d === 'string' && (DIFFICULTES as readonly string[]).includes(d);

/** Les segments de l'adresse d'un niveau, après « jouer ». */
export function segments(n: Niveau): string[] {
  if (n.type === 'racine') return [];
  if (n.type === 'quiz') return [QUIZ];
  if (n.type === 'sujets') return [n.branche];
  if (n.type === 'series') return [n.branche, n.sujet];
  return [n.branche, n.sujet, n.serie];
}

/** L'adresse d'un niveau (sans « # ») : « jouer/classe/pays/Africa ». */
export const adresse = (n: Niveau): string => ['jouer', ...segments(n)].join('/');

/** L'ancre d'une adresse : chaque segment encodé (« North America » → « North%20America »). */
export const versAncre = (a: string): string => `#${a.split('/').map(encodeURIComponent).join('/')}`;

/** Les segments d'une ancre (« #jouer/classe/pays/North%20America »), décodés ; un segment mal encodé est gardé tel quel. */
export function depuisAncre(ancre: string): string[] {
  return ancre
    .replace(/^#/, '')
    .split('/')
    .map((x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    });
}

/** Les exercices de la série d'une partie (niveau = 'exercices'), ou ses séries ('series'). */
export function niveauDe(l: Pick<Lancement, 'branche' | 'sujet' | 'serie'>, niveau: 'exercices' | 'series'): Niveau {
  return niveau === 'series' ? { type: 'series', branche: l.branche, sujet: l.sujet } : { type: 'exercices', ...l };
}

export interface Arbre {
  /** Les sujets proposés dans cette branche. */
  sujets(b: Branche): readonly DefSujet[];
  /** Les séries d'un sujet, dans l'ordre du catalogue ([] pour un sujet inconnu). */
  series(sujet: string): readonly Serie[];
  serie(sujet: string, id: string): Serie | undefined;
  /** Les exercices permis pour ce sujet dans cette branche. */
  modes(b: Branche, sujet: string): readonly ModeJeu[];
  /** Les ids des choix d'un niveau (le quiz et les branches, les difficultés, sujets, séries, exercices). */
  choix(n: Niveau): readonly string[];
  /** Niveau de choix (sujets, séries) à une seule option : on passe directement à elle. */
  saute(n: Niveau): boolean;
  /**
   * Le niveau d'une adresse (segments après « jouer ») : le niveau valide le
   * plus profond qu'elle désigne (un segment inconnu arrête la descente), puis
   * au-delà des niveaux sautés.
   */
  resoudre(segs: readonly string[]): Niveau;
  /** Le niveau atteint en faisant ce choix (branche, sujet ou série) au niveau n, sauts compris. */
  enfant(n: Niveau, id: string): Niveau;
  /** Le niveau au-dessus, en remontant au-delà des niveaux sautés ; null à la racine. */
  parent(n: Niveau): Niveau | null;
  /** Les choix faits jusqu'à ce niveau (fil d'Ariane), chacun avec le niveau où il mène ; un niveau sauté y reste. */
  fil(n: Niveau): readonly { id: string; nom: string; niveau: Niveau }[];
  /** La partie se trouve dans l'arbre (branche, sujet, série et exercice existants et permis ; une difficulté du quiz). */
  valide(l: PartieJouer): boolean;
}

/** Nom affiché du quiz général (« Quiz général ») et d'une difficulté (« Facile »). */
export const nomQuiz = (): string => textes.quiz.nom;
export const nomDifficulte = (d: Difficulte): string => textes.quiz.difficultes[d].nom;

/** Nom affiché d'une branche ou d'un sujet (textes.jouer). */
export const nomBranche = (b: Branche): string => textes.jouer.branches[b].nom;
export const nomSujet = (id: string): string => (textes.jouer.sujets as Record<string, { nom: string } | undefined>)[id]?.nom ?? id;

/**
 * Nombre d'un sujet affiché sous son nom : celui de sa plus grande série
 * (« 195 pays », « 24 communes »), dit comme le compte d'une série du sujet
 * (sujets.ts) ; '' pour un sujet sans rendu.
 */
export function nombreSujet(id: string, series: readonly Serie[]): string {
  return estSujetRendu(id) ? compteSerie(id, Math.max(0, ...series.map((s) => s.n))) : '';
}

/**
 * L'arbre de ce catalogue de séries (src/vues/cibles.ts, catalogue()) et de
 * ces sujets. Sous Classé, un sujet n'a ses épreuves que si elles sont
 * ouvertes (sujetOuvert, src/epreuve/chrono.ts : le sujet est dans
 * EPREUVES_SUJETS, décision « Ouverture des épreuves d'un sujet », 12/11) :
 * sinon, il n'y est pas. Un sujet qui n'est pas un domaine (essais) n'attend rien.
 */
export function creerArbre(catalogue: readonly Serie[], sujets: readonly DefSujet[] = SUJETS): Arbre {
  const seriesDe = new Map(sujets.map((s) => [s.id, s.series(catalogue)]));
  const modesDe = (s: DefSujet, b: Branche) => (b === 'classe' && estDomaine(s.id) && !sujetOuvert(s.id) ? [] : s.modes[b]);
  const proposes = (b: Branche) => sujets.filter((s) => modesDe(s, b).length > 0 && (seriesDe.get(s.id)?.length ?? 0) > 0);
  const estBranche = (b: string): b is Branche => (BRANCHES as readonly string[]).includes(b);

  const arbre: Arbre = {
    sujets: proposes,
    series: (sujet) => seriesDe.get(sujet) ?? [],
    serie: (sujet, id) => seriesDe.get(sujet)?.find((s) => s.id === id),
    modes: (b, sujet) => {
      const s = proposes(b).find((x) => x.id === sujet);
      return s ? modesDe(s, b) : [];
    },
    choix(n) {
      if (n.type === 'racine') return [QUIZ, ...BRANCHES];
      if (n.type === 'quiz') return DIFFICULTES;
      if (n.type === 'sujets') return proposes(n.branche).map((s) => s.id);
      if (n.type === 'series') return arbre.series(n.sujet).map((s) => s.id);
      return arbre.modes(n.branche, n.sujet);
    },
    // La racine (le quiz, les deux branches), les difficultés du quiz et les
    // exercices (qui lancent la partie, avec leurs records et leurs règles) ne
    // sont jamais sautés.
    saute: (n) => (n.type === 'sujets' || n.type === 'series') && arbre.choix(n).length === 1,
    resoudre(segs) {
      const [b, s, se] = segs;
      let n: Niveau = RACINE;
      // Le quiz : un seul niveau, ses difficultés (un segment de plus, « #jouer/quiz/xyz », y retombe).
      if (b === QUIZ) return NIVEAU_QUIZ;
      if (b !== undefined && estBranche(b)) {
        n = { type: 'sujets', branche: b };
        if (s !== undefined && arbre.choix(n).includes(s)) {
          n = { type: 'series', branche: b, sujet: s };
          if (se !== undefined && arbre.choix(n).includes(se)) n = { type: 'exercices', branche: b, sujet: s, serie: se };
        }
      }
      return descendre(n);
    },
    enfant(n, id) {
      if (n.type === 'racine') return arbre.resoudre([id]);
      if (n.type === 'quiz') return n;
      if (n.type === 'sujets') return arbre.resoudre([n.branche, id]);
      if (n.type === 'series') return arbre.resoudre([n.branche, n.sujet, id]);
      return n;
    },
    parent(n) {
      let p = parentBrut(n);
      while (p && arbre.saute(p)) p = parentBrut(p);
      return p;
    },
    fil(n) {
      const f: { id: string; nom: string; niveau: Niveau }[] = [];
      if (n.type === 'racine') return f;
      if (n.type === 'quiz') return [{ id: QUIZ, nom: nomQuiz(), niveau: NIVEAU_QUIZ }];
      f.push({ id: n.branche, nom: nomBranche(n.branche), niveau: arbre.resoudre([n.branche]) });
      if (n.type === 'sujets') return f;
      f.push({ id: n.sujet, nom: nomSujet(n.sujet), niveau: arbre.resoudre([n.branche, n.sujet]) });
      if (n.type === 'series') return f;
      f.push({ id: n.serie, nom: nomSerie(n.serie, n.sujet), niveau: n });
      return f;
    },
    valide: (l) => (estQuiz(l) ? estDifficulte(l.quiz) : estBranche(l.branche) && !!arbre.serie(l.sujet, l.serie) && arbre.modes(l.branche, l.sujet).includes(l.mode)),
  };

  /** Au-delà des niveaux sautés : le seul choix est fait d'office. */
  function descendre(n: Niveau): Niveau {
    while (arbre.saute(n)) {
      const seul = arbre.choix(n)[0] as string;
      if (n.type === 'sujets') n = { type: 'series', branche: n.branche, sujet: seul };
      else if (n.type === 'series') n = { type: 'exercices', branche: n.branche, sujet: n.sujet, serie: seul };
      else break;
    }
    return n;
  }

  function parentBrut(n: Niveau): Niveau | null {
    if (n.type === 'racine') return null;
    if (n.type === 'quiz' || n.type === 'sujets') return RACINE;
    if (n.type === 'series') return { type: 'sujets', branche: n.branche };
    return { type: 'series', branche: n.branche, sujet: n.sujet };
  }

  return arbre;
}

// --- Rejouer : la dernière partie lancée, gardée sur l'appareil ------------

/** Une commodité de cet appareil (rien ne la relit ailleurs) ; sans stockage, pas de « Rejouer ». */
export const CLE_DERNIERE = 'terramemo.jouer.derniere';

type Stockage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * La dernière partie lancée depuis Jouer, si elle est encore dans l'arbre :
 * une valeur illisible, d'une autre forme, ou dont la série ou l'exercice a
 * disparu est ignorée (pas de « Rejouer ») : une partie de Minute, retiré le
 * 12/11/2026 (décision « Barème et classements »), aussi. Une partie du quiz
 * (`{ quiz: 'moyen' }`) se relit de même ; une ancienne valeur d'une série
 * reste lisible.
 */
export function lireDerniere(stockage: Stockage | null, a: Arbre): PartieJouer | null {
  try {
    const v = JSON.parse(stockage?.getItem(CLE_DERNIERE) ?? 'null') as Partial<Record<keyof Lancement | keyof LancementQuiz, unknown>> | null;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    if ('quiz' in v) return estDifficulte(v.quiz) ? { quiz: v.quiz } : null;
    const { branche, sujet, serie, mode } = v;
    if (typeof branche !== 'string' || typeof sujet !== 'string' || typeof serie !== 'string' || typeof mode !== 'string') return null;
    const l = { branche, sujet, serie, mode } as Lancement;
    return a.valide(l) ? l : null;
  } catch {
    return null;
  }
}

export function garderDerniere(stockage: Stockage | null, l: PartieJouer): void {
  try {
    stockage?.setItem(CLE_DERNIERE, JSON.stringify(estQuiz(l) ? { quiz: l.quiz } : { branche: l.branche, sujet: l.sujet, serie: l.serie, mode: l.mode }));
  } catch {
    // Stockage refusé : « Rejouer » vaut pour cette visite seulement.
  }
}

// --- Historique ------------------------------------------------------------

/**
 * Combien d'entrées d'historique remonter pour retrouver `cible` dans `pile`
 * (les adresses des entrées d'avant, la plus récente en dernier) ; 0 si elle
 * n'y est pas. « ‹ », « × », « Autre série » et le retour d'une partie
 * remontent ainsi l'historique au lieu d'y empiler une entrée : le retour
 * d'Android ne redescend jamais dans l'arbre.
 */
export function pasVers(pile: readonly string[], cible: string): number {
  const i = pile.lastIndexOf(cible);
  return i < 0 ? 0 : pile.length - i;
}
