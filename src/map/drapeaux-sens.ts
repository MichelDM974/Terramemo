// La signification des drapeaux (#40, par lots relus, les pays qui
// se confondent d'abord) : une à trois phrases courtes par drapeau, écrites à la main
// dans drapeaux-sens.fr.json d'après le World Factbook (« fb », miroir figé de
// geodata/fiches-sources.mjs) et Wikipédia (« wp:<langue>:<révision> », des
// faits repris, aucun extrait). Montrées sous le drapeau dans la fiche du pays,
// et après une erreur en Entraînement et en séance (RenduSujet.sens) ; jamais
// en épreuve ni au quiz. Un pays sans texte ne montre rien.
//
// Un morceau à part, lu avec le manifeste (drapeaux.ts chargerDrapeaux) : rien
// au premier affichage. Son échec (hors ligne) ne coûte que ces phrases.

/**
 * Les textes sont-ils relus par l'utilisateur ? Tous l'ont été, lot par lot
 * (30 puis 42, depuis le 01/01/2027). À false, ils ne sont ni chargés ni montrés (même règle que
 * LIGNES_RELUES, src/fiches/relues.ts) : un texte ajouté attend sa relecture
 * avant d'entrer dans le fichier.
 */
export const SENS_RELUS = true;

export interface SensDrapeau {
  texte: string;
  /** « fb » (World Factbook) ou « wp:<langue>:<révision> » (Wikipédia). */
  sources: readonly string[];
}

let charges: ReadonlyMap<string, SensDrapeau> | null = null;

/** Lit les textes une fois, s'ils sont relus ; ne lève jamais (un échec sera réessayé au prochain appel). `relus` : les tests. */
export async function chargerSens(relus: boolean = SENS_RELUS): Promise<void> {
  if (!relus || charges) return;
  try {
    charges = new Map(Object.entries((await import('./drapeaux-sens.fr.json')).default));
  } catch {
    // Hors ligne : le drapeau sans sa phrase.
  }
}

/** Ce que veut dire le drapeau de ce pays ; null sans texte, ou pas encore lu. */
export const sensDrapeau = (id: string): SensDrapeau | null => charges?.get(id) ?? null;

/** Tests : oublie ce qui a été lu. */
export const oublierSens = (): void => void (charges = null);
