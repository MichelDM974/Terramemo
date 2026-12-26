// La graine d'une épreuve classée (#9, défi par lien ; étude
// docs/etudes/2026-11-25-multijoueur-conception.md, § 3) : chaque partie du
// Chrono, de Sans faute et du quiz tire d'abord un entier de 32 bits, d'où
// vient tout son tirage. Elle reste au hasard, mais une partie finie peut
// devenir un défi : l'autre appareil refait la même depuis la graine. Seul
// module du défi dans le morceau principal, avec le bouton (vues/defier.ts).
import { graine } from '../quiz/hasard';
import { melanger } from '../vues/cibles';
import type { ScoreEpreuve } from './bareme';

/** Une graine neuve, au hasard (entier de 32 bits sans signe). */
export const tirerGraine = (): number => Math.floor(Math.random() * 2 ** 32);

/**
 * L'ordre d'une partie du Chrono ou de Sans faute. Les ids triés d'abord :
 * l'ordre ne dépend plus de celui de pays.json, qu'un nouveau relevé des
 * données peut changer.
 */
export const ordonner = (ids: readonly string[], n: number): string[] => melanger([...ids].sort(), graine(n));

/**
 * Une partie jouée pour un défi reçu (vues/defi.ts la fait, chrono.ts et
 * quiz.ts la jouent) : ni record ni publication, un abandon va au bilan avec
 * le score acquis.
 */
export interface PartieDefi {
  graine: number;
  /** Le score acquis, dès la première question montrée puis à chaque réponse : l'essai compte même si la page se ferme. */
  noter(s: ScoreEpreuve): void;
  /** Ce que le bilan montre à la place des records et du classement : les scores comparés, le renvoi du lien. */
  bilan(s: ScoreEpreuve): HTMLElement;
  /** Abandonnée avant sa première question (le chargement des images) : retour au défi, l'essai reste à faire. */
  revenir(): void;
}
