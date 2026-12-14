// La correction d'une erreur gardée jusqu'au toucher (décision « Correction
// gardée jusqu'au toucher » du 15/12/2026) : au quiz général, au Chrono, à
// Sans faute et à Reconnaître (partie libre ou question d'une séance), une
// réponse fausse ou un délai écoulé ne lancent plus de minuterie. « Continuer »
// apparaît dans la barre de la partie, et la suite vient à son toucher, à
// celui de la carte ou du reste de la barre, ou par Entrée ou Espace. Une
// réponse juste garde sa pause courte. Rien de cette attente ne compte : le
// temps d'une question s'arrête à sa réponse.
import { creer } from './commun';
import { textes } from './textes';

/**
 * Un toucher de la carte ou de la barre plus tôt que cela après l'erreur (ms)
 * ne passe pas à la suite : le second toucher d'un doigt qui tapote, ou celui
 * d'un voisin de plus, parti avant d'avoir vu la faute. « Continuer » et le
 * clavier passent sans attendre.
 */
export const GARDE_SUITE_MS = 500;

export interface Suite {
  /** « Continuer », à poser dans les actions de la barre : caché hors de l'attente. */
  readonly bouton: HTMLButtonElement;
  /** La correction d'une erreur attend son toucher. */
  readonly enAttente: boolean;
  /** Une erreur vient d'être montrée : `f` (la question suivante, le bilan) au toucher, une fois. */
  attendre(f: () => void): void;
  /**
   * Un toucher de la carte : passe à la suite s'il vient après GARDE_SUITE_MS.
   * Rend vrai si la correction attendait (le toucher était pour elle, pas
   * pour une question).
   */
  toucher(): boolean;
  /** Plus d'attente, sans rien lancer (partie arrêtée, vue quittée, autre question posée). */
  annuler(): void;
}

/** Ce qui a son propre geste dans une barre : un toucher dessus n'est pas « continuer ». */
const ACTIFS = 'button, a, input, select, textarea';

/** L'attente d'un toucher après une erreur, pour cette barre de partie ; `id` : celui de son bouton « Continuer ». */
export function creerSuite(barre: HTMLElement, id: string): Suite {
  const bouton = creer('button', { type: 'button', class: 'essai-continuer', id }, textes.epreuves.continuer);
  bouton.hidden = true;
  let suite: (() => void) | null = null;
  let depuis = 0;

  function passer(): void {
    const f = suite;
    if (!f) return;
    suite = null;
    bouton.hidden = true;
    f();
  }

  function toucher(): boolean {
    if (!suite) return false;
    if (performance.now() - depuis >= GARDE_SUITE_MS) passer();
    return true;
  }

  /** L'élément actif (un bouton, un champ) qui reçoit cet événement, s'il peut encore agir : un choix désactivé ne compte pas. */
  function actif(ev: Event): boolean {
    const el = (ev.target as Element | null)?.closest?.(ACTIFS) as HTMLButtonElement | null | undefined;
    return !!el && !el.disabled;
  }

  bouton.addEventListener('click', passer);
  // Le reste de la barre (l'énoncé, la correction, les choix désactivés : carte.css leur retire les événements du
  // pointeur) : le pouce y est déjà après un QCM. Ses boutons gardent leur geste (« Abandonner », « Terminer »).
  barre.addEventListener('click', (ev) => {
    if (!actif(ev)) toucher();
  });
  document.addEventListener('keydown', (e) => {
    const ev = e as KeyboardEvent;
    if (!suite || barre.hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    // Le focus sur un bouton ou un champ : la touche est pour lui (« Continuer » compris : son clic passe).
    if (actif(ev)) return;
    ev.preventDefault?.();
    passer();
  });

  return {
    bouton,
    get enAttente() {
      return suite !== null;
    },
    attendre(f) {
      suite = f;
      depuis = performance.now();
      bouton.hidden = false;
    },
    toucher,
    annuler() {
      suite = null;
      bouton.hidden = true;
    },
  };
}
