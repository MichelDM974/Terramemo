// Le tirage d'une partie (étude J2 § 9.2 ; D49 a) :
//   1. les sujets prêts se partagent les 20 questions à parts égales (5 chacun à
//      4 sujets ; à 3, 7, 7 et 6), le reste au hasard ;
//   2. les formes de la difficulté sont mélangées et réparties sur les questions ;
//   3. pour chaque question, un lieu au hasard parmi ceux du sujet et du niveau,
//      jamais deux fois la même entité, tous sujets confondus ;
//   4. l'ordre final est mélangé.
// Pourquoi des formes fixes : un QCM pris au hasard est juste une fois sur 4, un
// toucher presque jamais ; tirées, elles feraient peser la chance du tirage plus
// que le joueur. Pourquoi des parts égales : au prorata, les 50 mers
// disparaîtraient sous 195 pays × 3.
import { QUESTIONS_QUIZ } from '../epreuve/chrono';
import { melanger } from '../vues/cibles';
import { auHasard } from './hasard';
import { REGLES } from './regles';
import type { Difficulte, Forme, Generateur, Question } from './types';

/** Les parts de chaque générateur sur `n` questions : égales, le reste à des sujets tirés au hasard. */
export function parts(nGenerateurs: number, hasard: () => number, n = QUESTIONS_QUIZ): number[] {
  if (nGenerateurs < 1) throw new Error('quiz : aucun sujet prêt');
  const base = Math.floor(n / nGenerateurs);
  const p = Array.from({ length: nGenerateurs }, () => base);
  for (const i of melanger([...p.keys()], hasard).slice(0, n - base * nGenerateurs)) p[i]!++;
  return p;
}

/** Une question à tirer : son sujet et la forme que la difficulté lui donne. */
interface Place {
  g: Generateur;
  forme: Forme;
}

/** `n` places : les sujets à parts égales, les formes dans la proportion de la difficulté, l'ordre tiré. */
function tirerPlaces(gens: readonly Generateur[], d: Difficulte, n: number, hasard: () => number): Place[] {
  const p = parts(gens.length, hasard, n);
  const sujets = gens.flatMap((g, i) => Array.from({ length: p[i]! }, () => g));
  const qcm = Math.round((REGLES[d].qcm * n) / QUESTIONS_QUIZ);
  const formes = melanger(
    Array.from({ length: n }, (_, i): Forme => (i < qcm ? 'qcm' : 'toucher')),
    hasard,
  );
  // Les questions dans un ordre tiré, pour qu'aucun sujet ne prenne d'office les entités des autres.
  return melanger(
    sujets.map((g, i) => ({ g, forme: formes[i]! })),
    hasard,
  );
}

/** Un lieu libre pour cette place : du niveau de la difficulté, sinon de tous ; undefined s'il n'en reste aucun. */
function tirerLieu({ g, forme }: Place, d: Difficulte, prises: ReadonlySet<string>, hasard: () => number): string | undefined {
  const libre = (id: string) => g.posable(id, forme) && g.entites(id).every((e) => !prises.has(e));
  return auHasard(g.lieux(REGLES[d].niveauMax, forme).filter(libre), hasard) ?? auHasard(g.lieux(3).filter(libre), hasard);
}

/**
 * Les 20 questions d'une partie de cette difficulté, sur les générateurs des
 * sujets prêts. Un sujet dont le niveau n'a plus de lieu libre (toutes ses
 * entités déjà prises) puise dans tous ses lieux ; lève s'il n'en reste aucun.
 */
export function tirerPartie(gens: readonly Generateur[], d: Difficulte, hasard: () => number = Math.random): Question[] {
  const prises = new Set<string>();
  const questions: Question[] = [];
  for (const place of tirerPlaces(gens, d, QUESTIONS_QUIZ, hasard)) {
    const id = tirerLieu(place, d, prises, hasard);
    if (id === undefined) throw new Error(`quiz : plus de lieu libre pour ${place.g.sujet} (${place.forme})`);
    for (const e of place.g.entites(id)) prises.add(e);
    questions.push(place.g.question(id, place.forme, d, hasard));
  }
  return melanger(questions, hasard);
}

/**
 * Au plus `n` questions pour une partie en direct (#9) : le sujet et la zone
 * sont ceux que l'hôte a choisis, `gens` déjà réduits à eux. Une petite zone
 * (l'Océanie a 14 pays) donne moins de questions au lieu de lever, et une
 * place dont la forme n'a plus de lieu prend l'autre forme.
 */
export function tirerDirect(gens: readonly Generateur[], d: Difficulte, n: number, hasard: () => number = Math.random): Question[] {
  if (!gens.length) return [];
  const prises = new Set<string>();
  const questions: Question[] = [];
  for (const { g, forme } of tirerPlaces(gens, d, n, hasard)) {
    for (const f of [forme, forme === 'qcm' ? 'toucher' : 'qcm'] as const) {
      const id = tirerLieu({ g, forme: f }, d, prises, hasard);
      if (id === undefined) continue;
      for (const e of g.entites(id)) prises.add(e);
      questions.push(g.question(id, f, d, hasard));
      break;
    }
  }
  return melanger(questions, hasard);
}
