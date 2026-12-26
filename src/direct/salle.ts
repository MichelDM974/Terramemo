// L'état d'une salle en direct (#9), pur : ni réseau ni DOM. Il n'y a pas de
// serveur (offre Spark) : la salle est un nœud de Realtime Database que tous
// lisent, et l'hôte fait avancer la partie. Chacun en déduit ce qu'il montre.
//
// Une question : `tour.debut` (heure du serveur, un peu dans le futur : tous
// ouvrent ensemble), les réponses, puis `tour.fin` que l'hôte pose quand tous
// ont répondu ou au bout du délai. La bonne réponse ne se montre qu'à `fin` :
// sinon le premier à répondre la soufflerait aux autres dans la même pièce.
//
// Hôte parti : le plus ancien joueur présent prend sa place (hoteAttendu), et
// la partie continue. Joueur déconnecté : on ne l'attend plus, et il retrouve
// sa place et ses points en revenant (même uid).
import type { Question } from '../quiz/types';
import type { Choix } from './choix';

export const VERSION_SALLE = 1;
export const JOUEURS_MAX = 8;
/** Compte à rebours avant la première question. */
export const DEPART_MS = 3500;
/** Entre deux questions : le temps que la carte revienne au monde (DUREE_TOUT_MS, 900 ms au plus) et une marge de réseau. */
export const ENTRE_MS = 1100;
/** La correction reste ce temps à l'écran avant la question suivante. */
export const CORRECTION_MS = 4000;
/** Après le délai d'une question, le temps laissé à une réponse encore en route. */
export const GRACE_MS = 1500;

export interface Joueur {
  nom: string;
  /** Heure d'arrivée (serveur) : l'ordre de la liste et la relève de l'hôte. */
  arrive: number;
  /** Connecté ? Mis à false par le serveur à la coupure (onDisconnect). */
  la: boolean;
}

export interface Reponse {
  /** Le lieu choisi ou touché ; null (absent une fois en base) : rien, délai écoulé ou touché à côté de tout. */
  choisi?: string | null;
  juste: boolean;
  temps_ms: number;
}

export interface Tour {
  i: number;
  debut: number;
  fin?: number;
}

export interface Salle {
  v: number;
  hote: string;
  etat: 'salon' | 'partie' | 'fini';
  choix: Choix;
  joueurs: Record<string, Joueur>;
  /** Ceux qui étaient là au départ de la partie : un arrivant en cours attend la suivante. */
  partants?: Record<string, true>;
  tour?: Tour;
  /** Les questions tirées par l'hôte (JSON, lireQuestions). */
  questions?: string;
  /** Par question (`q0`, `q1`… : des clés 0, 1 deviendraient un tableau), puis par joueur. */
  reponses?: Record<string, Record<string, Reponse>>;
}

export const cleQuestion = (i: number): string => `q${i}`;

const parArrivee = ([a, x]: [string, Joueur], [b, y]: [string, Joueur]): number => x.arrive - y.arrive || (a < b ? -1 : 1);

/** Les joueurs de la salle, du plus ancien au dernier arrivé. */
export const joueursTries = (s: Pick<Salle, 'joueurs'>): { uid: string; joueur: Joueur }[] =>
  Object.entries(s.joueurs ?? {})
    .sort(parArrivee)
    .map(([uid, joueur]) => ({ uid, joueur }));

export const presents = (s: Pick<Salle, 'joueurs'>): string[] => joueursTries(s).flatMap(({ uid, joueur }) => (joueur.la ? [uid] : []));

/** Celui qui doit mener : l'hôte s'il est là, sinon le plus ancien présent ; null dans une salle vide. */
export const hoteAttendu = (s: Pick<Salle, 'joueurs' | 'hote'>): string | null => (s.joueurs?.[s.hote]?.la ? s.hote : (presents(s)[0] ?? null));

export const joue = (s: Pick<Salle, 'partants'>, uid: string): boolean => s.partants?.[uid] === true;

export const reponseDe = (s: Pick<Salle, 'reponses'>, i: number, uid: string): Reponse | undefined => s.reponses?.[cleQuestion(i)]?.[uid];

/** Tous les joueurs de la partie encore connectés ont-ils répondu à la question en cours ? */
export function tousOntRepondu(s: Salle): boolean {
  if (!s.tour) return false;
  const attendus = presents(s).filter((u) => joue(s, u));
  return attendus.length > 0 && attendus.every((u) => reponseDe(s, s.tour!.i, u) !== undefined);
}

export type Phase = 'salon' | 'decompte' | 'question' | 'correction' | 'fini';

/** Ce qui se montre à l'heure du serveur `maintenant`. */
export function phase(s: Salle, maintenant: number): Phase {
  if (s.etat !== 'partie' || !s.tour) return s.etat === 'fini' ? 'fini' : 'salon';
  if (s.tour.fin !== undefined) return 'correction';
  return maintenant < s.tour.debut ? 'decompte' : 'question';
}

export type Geste = { type: 'corriger' } | { type: 'suivante'; i: number } | { type: 'finir' };

/**
 * Le prochain geste de l'hôte et dans combien de ms (0 : tout de suite) ; null
 * hors d'une partie. Recalculé à chaque changement de la salle : un hôte de
 * relève reprend où l'autre s'est arrêté, sans rien savoir de plus.
 */
export function prochainGeste(s: Salle, questions: readonly Pick<Question, 'delai_ms'>[], maintenant: number): { geste: Geste; dans: number } | null {
  const t = s.tour;
  if (s.etat !== 'partie' || !t) return null;
  const q = questions[t.i];
  if (!q) return { geste: { type: 'finir' }, dans: 0 };
  if (t.fin === undefined) {
    const dans = tousOntRepondu(s) ? 0 : Math.max(0, t.debut + q.delai_ms + GRACE_MS - maintenant);
    return { geste: { type: 'corriger' }, dans };
  }
  const geste: Geste = t.i + 1 < questions.length ? { type: 'suivante', i: t.i + 1 } : { type: 'finir' };
  return { geste, dans: Math.max(0, t.fin + CORRECTION_MS - maintenant) };
}

export interface Ligne {
  uid: string;
  nom: string;
  la: boolean;
  justes: number;
  temps_ms: number;
  /** 1 pour le premier ; deux joueurs à égalité parfaite ont le même. */
  rang: number;
}

/**
 * Le classement de la partie sur ses `n` premières questions : les justes, puis
 * le temps total (décision « Barème et classements »). Une question sans
 * réponse est fausse et compte tout son délai.
 */
export function classement(s: Salle, questions: readonly Pick<Question, 'delai_ms'>[], n = questions.length): Ligne[] {
  const lignes = joueursTries(s)
    .filter(({ uid }) => joue(s, uid))
    .map(({ uid, joueur }): Ligne => {
      let justes = 0;
      let temps_ms = 0;
      questions.slice(0, n).forEach((q, i) => {
        const r = reponseDe(s, i, uid);
        if (r?.juste) justes++;
        temps_ms += r ? Math.min(Math.max(0, r.temps_ms), q.delai_ms) : q.delai_ms;
      });
      return { uid, nom: joueur.nom, la: joueur.la, justes, temps_ms, rang: 0 };
    })
    .sort((a, b) => b.justes - a.justes || a.temps_ms - b.temps_ms);
  lignes.forEach((l, k) => {
    const d = lignes[k - 1];
    l.rang = d && d.justes === l.justes && d.temps_ms === l.temps_ms ? d.rang : k + 1;
  });
  return lignes;
}

/** Pourquoi l'on ne peut pas entrer dans cette salle ; null : on peut. Un joueur déjà inscrit revient toujours. */
export function refusEntree(s: Salle | null, uid: string): 'introuvable' | 'version' | 'pleine' | null {
  if (!s || !s.joueurs) return 'introuvable';
  if (s.v !== VERSION_SALLE) return 'version';
  if (s.joueurs[uid]) return null;
  return Object.keys(s.joueurs).length >= JOUEURS_MAX ? 'pleine' : null;
}

/** Sans I, L, O, U ni 0, 1 : un code se dicte au téléphone sans confusion. 30 signes. */
export const ALPHABET_CODE = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const LONGUEUR_CODE = 8;

/** Un code de salle (30^8 ≈ 6,6 × 10^11) : le seul secret de la salle, d'où le générateur cryptographique. */
export function nouveauCode(octets: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  let c = '';
  // 240 = 8 × 30 : au-delà, le reste favoriserait les premiers signes.
  while (c.length < LONGUEUR_CODE) for (const o of octets(16)) if (o < 240 && c.length < LONGUEUR_CODE) c += ALPHABET_CODE[o % ALPHABET_CODE.length];
  return c;
}

/** Un code tapé ou lu dans un lien, remis en forme ; null s'il n'en est pas un. */
export function lireCode(x: string | undefined): string | null {
  const c = (x ?? '').toUpperCase().replace(/[\s-]/g, '');
  return c.length === LONGUEUR_CODE && [...c].every((l) => ALPHABET_CODE.includes(l)) ? c : null;
}
