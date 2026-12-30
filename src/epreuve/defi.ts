// Le défi par lien (#9 ; étude docs/etudes/2026-11-25-multijoueur-conception.md,
// § 3 et § 4.1), partie pure : le lien porte tout, rien ne va en ligne.
//
//   #defi/1.chrono.localiser.Africa.k3f9a2.9c41e0b7/TWljaGVs.47.3xcw/QW5uZQ.49.4b3c
//
// version, épreuve, graine (base 36), empreinte des questions, puis une ligne
// par joueur : nom (base64url), justes, temps (ms, base 36). La première ligne
// est celle de qui a lancé le défi. Le lien vient de n'importe qui : tout y est
// vérifié avant d'être montré ou joué.
//
// L'appareil garde ses défis joués (CLE_DEFIS) : seul le premier essai compte,
// et un lien qui revient s'ajoute aux scores déjà connus. Morceau à la demande.
import type { Question } from '../quiz/types';
import { comparerScores, type ScoreEpreuve } from './bareme';
import { epreuvesClassees, formePseudo, modeEpreuve, QUESTIONS_QUIZ, tailleEpreuve } from './chrono';

const VERSION = '1';
export const LIGNES_MAX = 10;
export const NOM_MAX = 20;
/** Le temps d'une ligne au plus, par question : au-delà des délais de toutes les épreuves (32 s, la Chine aux Voisins). */
const TEMPS_MAX_QUESTION = 32_000;

export interface LigneDefi {
  nom: string;
  justes: number;
  temps_ms: number;
}
export interface Defi {
  epreuve: string;
  graine: number;
  empreinte: string;
  /** Qui a lancé le défi d'abord ; 1 à LIGNES_MAX. */
  lignes: LigneDefi[];
}

/** Un nom tapé ou lu dans un lien, remis en forme : 1 à 20 caractères, sans rien d'invisible (formePseudo) ; null sinon. */
export function lireNom(brut: string): string | null {
  const n = brut.normalize('NFC').trim().replace(/\s+/g, ' ');
  return n.length <= NOM_MAX && formePseudo(n) ? n : null;
}

/** Les questions qui font les 100 % de cette épreuve. */
export const totalDefi = (epreuve: string): number => (modeEpreuve(epreuve) === 'quiz' ? QUESTIONS_QUIZ : (tailleEpreuve(epreuve) ?? 0));

/** Une ligne en score, pour l'afficher et la ranger comme au classement. */
export const scoreDe = (epreuve: string, l: LigneDefi): ScoreEpreuve => ({ points: l.justes, justes: l.justes, questions: totalDefi(epreuve), temps_ms: l.temps_ms });

/** La règle d'une ville au toucher (Question.auPays ; sinon le seuil de SEUIL_VILLE_QUIZ_KM) : un défi noté autrement n'est plus le même. */
const regleVille = (q: Question): string[] => (q.auPays ? ['pays'] : q.sujet === 'villes' && q.forme === 'toucher' ? ['200 km'] : []);

/** FNV-1a sur 32 bits des questions tirées, 8 caractères : ids dans l'ordre ; au quiz, tout ce qui se voit et la règle des villes. */
export function empreinte(questions: readonly (string | Question)[]): string {
  const texte = JSON.stringify(questions.map((q) => (typeof q === 'string' ? q : [q.sujet, q.forme, q.cible, q.indice ?? '', q.choix ?? [], q.nomme ?? false, q.delai_ms, ...regleVille(q)])));
  let h = 0x811c9dc5;
  for (const o of new TextEncoder().encode(texte)) h = Math.imul(h ^ o, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

const versBase64 = (s: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
function depuisBase64(s: string): string | null {
  try {
    const octets = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(octets);
  } catch {
    return null;
  }
}

/** L'épreuve dans le lien : `chrono:localiser:North America` → `chrono.localiser.North-America`. */
const codeEpreuve = (e: string): string => e.replaceAll(':', '.').replaceAll(' ', '-');

/** L'adresse d'un défi, sans « # ». */
export const ecrireDefi = (d: Defi): string =>
  ['defi', `${VERSION}.${codeEpreuve(d.epreuve)}.${d.graine.toString(36)}.${d.empreinte}`, ...d.lignes.map((l) => `${versBase64(l.nom)}.${l.justes}.${l.temps_ms.toString(36)}`)].join('/');

function lireLigne(s: string, epreuve: string): LigneDefi | null {
  const m = /^([\w-]{1,120})\.(\d{1,3})\.([0-9a-z]{1,7})$/.exec(s);
  if (!m) return null;
  const nom = lireNom(depuisBase64(m[1]!) ?? '');
  const justes = Number(m[2]);
  const temps_ms = parseInt(m[3]!, 36);
  const n = totalDefi(epreuve);
  return nom && justes <= n && temps_ms <= n * TEMPS_MAX_QUESTION ? { nom, justes, temps_ms } : null;
}

/**
 * Le défi d'une ancre `#defi/…` ; 'version' : écrit par une version que
 * celle-ci ne sait pas lire (format ou épreuve inconnus) ; 'abime' : coupé ou
 * modifié. La ponctuation qu'une messagerie colle à la fin est ignorée.
 */
export function lireDefi(ancre: string): Defi | 'abime' | 'version' {
  const [vue, tete = '', ...reste] = ancre.replace(/^#/, '').replace(/[^\w-]+$/, '').split('/');
  if (vue !== 'defi' || !tete) return 'abime';
  if (/^\d+\./.test(tete) && !tete.startsWith(`${VERSION}.`)) return 'version';
  const m = /^1\.([\w-]+\.[\w-]+\.[\w-]+)\.([0-9a-z]{1,7})\.([0-9a-f]{8})$/.exec(tete);
  if (!m) return 'abime';
  const graine = parseInt(m[2]!, 36);
  if (graine >= 2 ** 32) return 'abime';
  const epreuve = epreuvesClassees().find((e) => codeEpreuve(e) === m[1]);
  if (!epreuve) return 'version';
  const lignes = reste.map((s) => lireLigne(s, epreuve));
  if (!lignes.length || lignes.length > LIGNES_MAX || lignes.includes(null)) return 'abime';
  return { epreuve, graine, empreinte: m[3]!, lignes: lignes as LigneDefi[] };
}

/**
 * `b` est la partie de la ligne connue `a` : même joueur sous deux noms compris
 * (le temps est à la milliseconde). À 0 ms (abandon sans réponse), le nom
 * tranche ; une ligne connue sans nom est toujours celle de l'appareil, qui en
 * prend un.
 */
const memeLigne = (a: LigneDefi, b: LigneDefi): boolean => a.justes === b.justes && a.temps_ms === b.temps_ms && (a.temps_ms > 0 || a.nom === b.nom || !a.nom);

/** Des lignes sans doublon, la première rencontrée gardée, à sa place. */
export const unir = (...listes: readonly (readonly LigneDefi[])[]): LigneDefi[] =>
  listes.flat().reduce<LigneDefi[]>((r, l) => (r.some((x) => memeLigne(x, l)) ? r : [...r, l]), []);

/** Les lignes rangées comme au classement (justes, puis temps), chacune à son rang ; à égalité parfaite, le même. */
export function classer(epreuve: string, lignes: readonly LigneDefi[]): (LigneDefi & { rang: number })[] {
  const cmp = (a: LigneDefi, b: LigneDefi) => comparerScores(scoreDe(epreuve, a), scoreDe(epreuve, b));
  const triees = [...lignes].sort(cmp);
  return triees.map((l) => ({ ...l, rang: triees.findIndex((x) => cmp(x, l) === 0) + 1 }));
}

/** Les lignes avec celle de `moi` : à sa place si elle y est (renommée, donc), sinon à la fin. */
export const placer = (lignes: readonly LigneDefi[], moi: LigneDefi): LigneDefi[] =>
  lignes.some((l) => memeLigne(l, moi)) ? lignes.map((l) => (memeLigne(l, moi) ? moi : l)) : [...lignes, moi];

/**
 * Les lignes d'un lien à envoyer : `moi` compris, au plus LIGNES_MAX. Au-delà,
 * qui a lancé le défi (la première) et `moi` restent toujours, puis les meilleurs.
 */
export function lignesAEnvoyer(epreuve: string, lignes: readonly LigneDefi[], moi: LigneDefi): LigneDefi[] {
  const toutes = placer(lignes, moi);
  if (toutes.length <= LIGNES_MAX) return toutes;
  const meilleurs = [...toutes].sort((a, b) => comparerScores(scoreDe(epreuve, a), scoreDe(epreuve, b)));
  const choisies = new Set([...new Set([toutes[0]!, moi, ...meilleurs])].slice(0, LIGNES_MAX));
  return toutes.filter((l) => choisies.has(l));
}

// --- Les défis de l'appareil ---

export const CLE_DEFIS = 'terramemo.defis';
/** Au-delà, les plus anciens s'oublient : les rejouer compterait de nouveau. */
const DEFIS_MAX = 100;

/** Un défi joué ou lancé ici ; `moi.nom` vide tant qu'aucun nom n'est choisi. */
export interface DefiGarde {
  cle: string;
  moi: LigneDefi;
  /** Les lignes connues, `moi` compris, qui a lancé le défi d'abord. */
  lignes: LigneDefi[];
}

const cleDefi = (d: Pick<Defi, 'epreuve' | 'graine' | 'empreinte'>): string => `${d.epreuve}.${d.graine}.${d.empreinte}`;

function lireGardes(s: Pick<Storage, 'getItem'> | null): DefiGarde[] {
  try {
    const l = JSON.parse(s?.getItem(CLE_DEFIS) ?? '[]') as DefiGarde[];
    return Array.isArray(l) ? l.filter((x) => typeof x?.cle === 'string' && !!x.moi && Array.isArray(x.lignes)) : [];
  } catch {
    return [];
  }
}

/** Ce que l'appareil sait de ce défi ; null : jamais joué ici. */
export const defiGarde = (s: Pick<Storage, 'getItem'> | null, d: Defi): DefiGarde | null => lireGardes(s).find((x) => x.cle === cleDefi(d)) ?? null;

/** Garde ce défi, son essai et ses lignes (sans stockage, ou plein : rien). */
export function garderDefi(s: Pick<Storage, 'getItem' | 'setItem'> | null, d: Defi, moi: LigneDefi): void {
  const cle = cleDefi(d);
  const garde: DefiGarde = { cle, moi, lignes: placer(d.lignes, moi) };
  try {
    s?.setItem(CLE_DEFIS, JSON.stringify([...lireGardes(s).filter((x) => x.cle !== cle), garde].slice(-DEFIS_MAX)));
  } catch {
    // Stockage plein ou refusé : l'essai vaut pour cette page.
  }
}
