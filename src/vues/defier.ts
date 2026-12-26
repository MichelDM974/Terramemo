// « Défier un proche », au bilan d'une épreuve classée (#9). Le bouton seul est
// dans le morceau principal : le lien et ses textes viennent au toucher
// (vues/defi.ts, blocDefier).
import type { ScoreEpreuve } from '../epreuve/bareme';
import type { Question } from '../quiz/types';
import { creer } from './commun';
import { textes } from './textes';

const T = textes.defi;

/** Une partie finie, de quoi la refaire ailleurs. */
export interface FinPartie {
  epreuve: string;
  graine: number;
  /** Les questions tirées, dans l'ordre : les ids d'une série, ou les questions du quiz. */
  questions: readonly (string | Question)[];
  score: ScoreEpreuve;
}

export function boutonDefier(fin: FinPartie): HTMLElement {
  const bouton = creer('button', { type: 'button', class: 'secondary defier' }, T.defier);
  const avis = creer('p', { class: 'hint', role: 'status' });
  const place = creer('div', { class: 'defi-place' }, bouton, avis);
  bouton.addEventListener('click', () => {
    bouton.disabled = true;
    import('./defi').then(
      ({ blocDefier }) => place.replaceChildren(blocDefier(fin)),
      (e: unknown) => {
        console.warn('Défi : morceau non chargé', e);
        bouton.disabled = false;
        avis.textContent = T.echec;
      },
    );
  });
  return place;
}
