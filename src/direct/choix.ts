// Ce que l'hôte d'une partie en direct choisit (#9, décision « Multijoueur ») :
// un sujet (ou tous : le quiz général), une zone, une difficulté, 10 ou 20
// questions. Il tire les questions et les écrit dans la salle : les autres les
// lisent, ils ne refont pas le tirage. Deux versions de l'appli n'ont donc pas
// à tirer pareil ; il suffit que chacune connaisse les lieux posés, ce que
// lireQuestions vérifie avant de jouer.
import { duQuizGeneral } from '../quiz/generateurs';
import { tirerDirect } from '../quiz/tirage';
import { DIFFICULTES, type Difficulte, type Generateur, type Question, type SujetQuiz } from '../quiz/types';
import { SERIE_TOUS } from '../vues/cibles';

export const TOUS_SUJETS = 'tout';
export const NOMBRES = [10, 20] as const;
/** Les sujets qu'un direct peut poser, dans l'ordre de Jouer : ceux du quiz général, et les silhouettes si l'hôte les choisit. */
export const SUJETS_DIRECT: readonly SujetQuiz[] = ['pays', 'capitales', 'drapeaux', 'silhouettes', 'villes', 'mers'];

export interface Choix {
  sujet: SujetQuiz | typeof TOUS_SUJETS;
  /** SERIE_TOUS (le monde) ou un continent (champ `continent` de pays.json). */
  zone: string;
  difficulte: Difficulte;
  n: (typeof NOMBRES)[number];
}

export const CHOIX_DEFAUT: Choix = { sujet: TOUS_SUJETS, zone: SERIE_TOUS, difficulte: 'facile', n: 10 };

/** Les océans et mers n'ont pas de continent : leur zone est toujours le monde. */
export const aZones = (sujet: Choix['sujet']): boolean => sujet !== 'mers';

/** Un choix venu du réseau ou du stockage, ou null s'il n'a pas la forme attendue. */
export function lireChoix(x: unknown): Choix | null {
  const c = x as Partial<Choix> | null;
  if (!c || typeof c !== 'object') return null;
  const sujet = c.sujet;
  if (sujet !== TOUS_SUJETS && !SUJETS_DIRECT.includes(sujet as SujetQuiz)) return null;
  if (typeof c.zone !== 'string' || !DIFFICULTES.includes(c.difficulte as Difficulte) || !NOMBRES.includes(c.n as 10)) return null;
  return { sujet: sujet!, zone: aZones(sujet!) ? c.zone : SERIE_TOUS, difficulte: c.difficulte!, n: c.n! };
}

/** Les générateurs réduits au choix ; `continentDe` rend le continent d'un pays ou d'une ville, undefined pour une mer. */
export function generateursDuChoix(gens: readonly Generateur[], c: Choix, continentDe: (id: string) => string | undefined): Generateur[] {
  const duSujet = c.sujet === TOUS_SUJETS ? duQuizGeneral(gens) : gens.filter((g) => g.sujet === c.sujet);
  if (c.zone === SERIE_TOUS) return duSujet;
  return duSujet
    .filter((g) => aZones(g.sujet))
    .map((g) => ({ ...g, lieux: (niveau, forme) => g.lieux(niveau, forme).filter((id) => continentDe(id) === c.zone) }));
}

export function tirerChoix(gens: readonly Generateur[], c: Choix, continentDe: (id: string) => string | undefined, hasard: () => number = Math.random): Question[] {
  return tirerDirect(generateursDuChoix(gens, c, continentDe), c.difficulte, c.n, hasard);
}

const DELAI_MAX = 60_000;
const texteCourt = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 40;

/**
 * Les questions d'une salle, écrites par un autre appareil : null si une seule
 * n'a pas la forme attendue ou vise un lieu que cette version ne connaît pas
 * (`connu`) ; la vue dit alors de mettre l'appli à jour, au lieu de planter en
 * pleine partie.
 */
export function lireQuestions(json: unknown, connu: (sujet: SujetQuiz, id: string) => boolean): Question[] | null {
  let l: unknown;
  try {
    l = typeof json === 'string' ? JSON.parse(json) : null;
  } catch {
    return null;
  }
  if (!Array.isArray(l) || !l.length || l.length > Math.max(...NOMBRES)) return null;
  const questions: Question[] = [];
  for (const x of l as Partial<Question>[]) {
    if (!x || typeof x !== 'object') return null;
    const { sujet, forme, cible, choix, indice, nomme, auPays, delai_ms } = x;
    if (!SUJETS_DIRECT.includes(sujet!) || (forme !== 'qcm' && forme !== 'toucher')) return null;
    if (!texteCourt(cible) || !connu(sujet!, cible)) return null;
    if (typeof delai_ms !== 'number' || !(delai_ms >= 1000 && delai_ms <= DELAI_MAX)) return null;
    if (indice !== undefined && !texteCourt(indice)) return null;
    const q: Question = { sujet: sujet!, forme, cible, entites: [cible], delai_ms };
    if (forme === 'qcm') {
      if (!Array.isArray(choix) || choix.length < 2 || choix.length > 4 || !choix.includes(cible)) return null;
      if (!choix.every((c) => texteCourt(c) && connu(sujet!, c))) return null;
      q.choix = [...choix];
    }
    if (indice !== undefined) q.indice = indice;
    if (nomme === true) q.nomme = true;
    if (auPays === true && sujet === 'villes' && forme === 'toucher') q.auPays = true;
    questions.push(q);
  }
  return questions;
}
