// Les sujets codés mais cachés (#6) : un id de fiche écrit au journal ne
// s'efface plus, si bien qu'une entité retirée d'un sujet après coup y
// laisserait des fiches orphelines. Un sujet dont la liste attend la
// relecture de l'utilisateur est donc livré caché : ni dans Jouer
// (SUJETS), ni dans la mémoire (DOMAINES_JOUABLES), ni dans les épreuves
// (EPREUVES_SUJETS, BORNE_GENERAL), ni au quiz (generateurs). Rien ne
// l'écrit au journal. Le rendre visible : sa constante « …_RELUES » à true,
// seule ; les règles Firestore le connaissent d'avance (décision
// « Ouverture des épreuves d'un sujet » : les règles d'abord). Les tests
// l'exercent en remplaçant ce module (vi.mock('../src/visibles')).

/**
 * Silhouettes (lot 1 du J4, D618 à D621) : la liste des 166 pays, des 29
 * sans silhouette, des parties lointaines retirées et des formes proches
 * est validée par l'utilisateur le 26/12/2026 (docs/relectures/silhouettes.md).
 */
const SILHOUETTES_RELUES = true;

/**
 * Les silhouettes se montrent-elles dans cette version ? Relues ; ou, en
 * développement seulement (le serveur de Vite : le pilote du skill
 * run-terramemo, sur ses données jetables), `?silhouettes` dans l'adresse,
 * pour les voir avant leur relecture. Jamais au build : import.meta.env.DEV y
 * vaut false, l'expression s'y réduit à SILHOUETTES_RELUES (sans appel au
 * chargement du module : un appel y faisait sortir les textes dans un
 * morceau partagé préchargé, mesuré au build).
 */
export const SILHOUETTES_VISIBLES: boolean =
  SILHOUETTES_RELUES || (import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('silhouettes'));

/** Villes (lot 4b du J4) : leur liste validée par l'utilisateur le 29/11/2026 (D608), ouvertes le 26/12/2026, le lot complet. */
const VILLES_PRETES = true;

/** Les villes se montrent-elles ? Prêtes ; ou `?villes` au serveur de développement, comme les silhouettes. */
export const VILLES_VISIBLES: boolean = VILLES_PRETES || (import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('villes'));
