// Bloc « Classement » d'une épreuve (#14) : de toujours ou de la semaine, les dix
// premiers, ma place et mon rang ; le pseudo public, choisi une fois (rien
// n'est publié sans lui) et qui nomme la place : le même pseudo sur deux
// appareils, c'est une seule place (décision « Une place par pseudo »).
// L'invité ne le choisit pas : au premier score publié, il reçoit le numéro
// suivant du compteur, Guest-1000, puis Guest-1001… (décision « Pseudo
// d'invité » du 20/11/2026), qu'il peut changer ensuite.
// Firebase n'est chargé qu'à l'ouverture du bloc, ou pour un envoi en attente.
import type { BilanPartie } from '../epreuve/chrono';
import { comparerScores, type ScoreEpreuve } from '../epreuve/bareme';
import { clePseudo, convertirStockage, epreuvesClassees, epreuvesDuGeneral, estPseudoInvite, garderPseudoDans, lirePseudoDe, lirePseudoPris, perdrePseudo, lireRecords, prendreAvisPseudo, modeEpreuve, periodeSemaine, pseudoValide, recordDe, recordPubliable, totalGeneral, vraisemblable } from '../epreuve/chrono';
import { GENERAL, lireTableau, numeroInvite, placesDuPseudo, pseudoDAutrui, publier, type Place } from '../epreuve/classement';
import { erreurReseau } from '../sync/firebase';
import { comptesVisibles, synchroCoupee } from '../sync/drapeaux';
import { etatCompteConnu, profilModifie } from '../sync/pont';
import { lireChoix } from './accueil';
import { creer } from './commun';
import { estGeneral, fmtJustesGeneral, fmtTemps, pourcentDe, scoreEntier } from './scores';
import { remplir, textes } from './textes';

const T = textes.chrono;
/** Les envois échoués (hors ligne), à refaire : [épreuve, période], sans le score (relu des records au renvoi). */
const CLE_ATTENTE = 'terramemo.chrono.attente';
/** Le verrou (Web Locks) du tirage d'un pseudo d'invité : un seul numéro pour tous les onglets. */
const VERROU_NUMERO = 'terramemo.invite.numero';

function stockage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function lirePseudo(): string | null {
  return lirePseudoDe(stockage());
}

/** Le pseudo que l'appareil a perdu, réservé par un autre compte (#9), tant qu'aucun autre n'est choisi ; null sinon. */
export function pseudoPris(): string | null {
  return lirePseudo() ? null : lirePseudoPris(stockage());
}

const textePris = () => (etatCompteConnu() === 'compte' ? T.pseudo_pris_compte : T.pseudo_pris);

/**
 * Le pseudo choisi sur l'appareil (formulaire du classement) : gardé, et
 * porté au profil s'il y a un compte (J1b, § 5.4 ; rien pour un invité).
 */
function garderPseudo(p: string): void {
  garderPseudoDans(stockage(), p);
  profilModifie('pseudo');
}

/**
 * Un invité sans pseudo (décision « Pseudo d'invité ») : « Continuer en
 * invité » choisi à l'écran de connexion, et aucun compte connu. Son pseudo
 * viendra du compteur au premier score publié. Le choix gardé dit aussi que
 * le stockage tient : sans lui, chaque publication tirerait un numéro neuf.
 * Les autres (comptes, appareil sans choix gardé) choisissent le leur. Synchro
 * coupée (drapeau que le pilote pose à chaque essai) : pas de tirage, le
 * pilote, invité sans pseudo, ne publie rien au vrai projet.
 */
export function inviteSansPseudo(): boolean {
  // Son pseudo est à un compte (#9) : il en choisit un autre, le compteur ne tranche pas pour lui.
  if (pseudoPris()) return false;
  return !lirePseudo() && etatCompteConnu() === 'invite' && lireChoix(stockage()) === 'invite' && !synchroCoupee();
}

let tirage: Promise<string | null> | null = null;

/**
 * Le pseudo d'un invité qui n'en a pas : Guest-N du compteur (numeroInvite),
 * gardé sur l'appareil. Un seul tirage à la fois, d'un onglet à l'autre
 * aussi (Web Locks, quand ils existent) : relu dans le verrou, un pseudo posé
 * entre-temps (l'autre onglet, ou choisi par le joueur) l'emporte, sans
 * numéro de plus. null si ce n'est plus un invité sans pseudo. Lève hors
 * ligne (rien n'est gardé : le prochain essai tire).
 */
function pseudoDInvite(): Promise<string | null> {
  if (tirage) return tirage;
  const tirer = async (): Promise<string | null> => {
    if (!inviteSansPseudo()) return lirePseudo();
    const p = await numeroInvite();
    if (!p) return null;
    // Choisi pendant le tirage : celui du joueur reste.
    const entre = lirePseudo();
    if (entre) return entre;
    garderPseudo(p);
    return p;
  };
  const verrous = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  tirage = (verrous ? verrous.request(VERROU_NUMERO, tirer) : tirer()).finally(() => {
    tirage = null;
  });
  return tirage;
}

/** Un record de l'appareil qu'un classement prendrait (une épreuve que cette version classe) ? */
function recordsAPublier(): boolean {
  const classees = epreuvesClassees();
  return [...lireRecords(stockage()).keys()].some((cle) => classees.includes(cle.split('@')[0] ?? ''));
}

/**
 * Un pseudo tapé (formulaire du classement, champ du pseudo des comptes) :
 * l'avis de son refus, ou null s'il est pris. Refusé s'il n'est pas valide
 * (pseudoValide), ou si c'est un pseudo d'invité (estPseudoInvite) autre que
 * celui de l'appareil : le compteur le donnera à un invité.
 */
function refusDuPseudo(p: string | null): string | null {
  if (!p) return T.pseudo_invalide;
  return estPseudoInvite(p) && clePseudo(p) !== clePseudo(lirePseudo() ?? '') ? T.pseudo_reserve : null;
}

/**
 * Ce qu'a donné un lot de publications : scores refusés (par les règles, ou
 * d'avance) ; envois échoués hors ligne, en file pour repartir d'eux-mêmes ;
 * envois échoués pour une autre raison (quota épuisé, connexion anonyme
 * refusée : erreurReseau), ou hors ligne sans file pour les garder
 * (stockage plein ou refusé), qui ne repartent pas d'eux-mêmes (#25).
 */
export interface Publication {
  refuses: number;
  echecs: number;
  locaux: number;
}

type Envoi = [epreuve: string, periode: string, score: ScoreEpreuve];
type EnAttente = [epreuve: string, periode: string];

/** Les envois en attente, sans doublon ; vide sans stockage ou s'il est illisible. */
export function lireAttente(): EnAttente[] {
  try {
    const brut = JSON.parse(stockage()?.getItem(CLE_ATTENTE) ?? '[]') as unknown;
    if (!Array.isArray(brut)) return [];
    const vus = new Set<string>();
    return brut.filter((x): x is EnAttente => {
      if (!Array.isArray(x) || x.length !== 2 || typeof x[0] !== 'string' || typeof x[1] !== 'string') return false;
      const k = `${x[0]}@${x[1]}`;
      return !vus.has(k) && !!vus.add(k);
    });
  } catch {
    return [];
  }
}

/** Écrit la file ; false sans stockage, ou s'il est refusé ou plein (la file d'avant reste alors telle quelle). */
function ecrireAttente(liste: readonly EnAttente[]): boolean {
  const s = stockage();
  if (!s) return false;
  try {
    if (liste.length) s.setItem(CLE_ATTENTE, JSON.stringify(liste));
    else s.removeItem(CLE_ATTENTE);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ajoute un envoi à la file (échec), ou l'en retire (publié, ou refusé par
 * les règles : inutile de le refaire), sauf si `aJour` dit que l'appareil a
 * mieux depuis : un envoi plus récent de la même place a pu échouer pendant
 * celui-ci, qui ne doit pas effacer son entrée. Pour un échec, rend si
 * l'envoi est dans la file : false quand elle n'a pas pu s'écrire (stockage
 * plein ou refusé) et ne l'avait pas déjà, l'envoi ne repartira alors pas
 * de lui-même (#25). Sinon true : rien n'est promis.
 */
function marquer(epreuve: string, periode: string, echec: boolean, aJour: () => boolean): boolean {
  if (!echec && !aJour()) return true;
  const ici = ([e, p]: EnAttente) => e === epreuve && p === periode;
  const reste = lireAttente().filter((x) => !ici(x));
  const ecrite = ecrireAttente(echec ? [...reste, [epreuve, periode]] : reste);
  return !echec || ecrite || lireAttente().some(ici);
}

/** Le meilleur score publiable du record de l'appareil pour cette place (null sans record publiable). */
function publiableDe(epreuve: string, periode: string): ScoreEpreuve | null {
  const r = recordDe(lireRecords(stockage()), epreuve, periode);
  return r && recordPubliable(r, epreuve);
}

const memeScore = (a: ScoreEpreuve | null, b: ScoreEpreuve | null) => (a === null ? b === null : b !== null && comparerScores(a, b) === 0);

/** Le sort d'un envoi, une fois la file mise à jour : publié ou refusé, en file (hors ligne), ou resté sur l'appareil (autre échec, ou file pas écrite). */
type Sort = 'repondu' | 'attente' | 'local';

/**
 * La file d'après la réponse du serveur, ou son absence : un envoi qui
 * échoue faute de réseau (erreurReseau) y entre, refait au retour du réseau
 * (relancerAttente) ; un envoi qui aboutit, que les règles refusent, ou qui
 * échoue pour une autre raison, en sort. Un quota épuisé, une connexion
 * anonyme refusée ne passeraient pas mieux au prochain retour au premier
 * plan : l'envoi n'est pas refait de lui-même, et l'avis ne le promet pas
 * (audit du 07/11, #25). Le record reste sur l'appareil, et repart avec la
 * partie qui le bat ou au changement du pseudo. De même pour un hors ligne
 * que la file n'a pas pu garder (stockage plein ou refusé).
 */
function suivre(epreuve: string, periode: string, r: PromiseSettledResult<boolean> | undefined, aJour: () => boolean): Sort {
  const reseau = r?.status === 'rejected' && erreurReseau(r.reason);
  const garde = marquer(epreuve, periode, reseau, aJour);
  return r?.status !== 'rejected' ? 'repondu' : reseau && garde ? 'attente' : 'local';
}

/**
 * Chaque score part seul : un refus ou un échec n'empêche pas les autres
 * (allSettled). Un score que les règles refuseraient (vraisemblable) n'est
 * pas écrit : il compte comme refusé, sans dépenser d'écriture. Puis le
 * général de chaque période de `generaux`, une fois les scores publiés : les
 * records de l'appareil et les places en ligne du pseudo (ses autres
 * appareils), le meilleur des deux par épreuve (totalGeneral). La file
 * d'attente ne bouge que sur la réponse du serveur, ou son absence
 * (suivre). Un score refusé d'avance laisse en place l'envoi qui attendait
 * (le meilleur score publiable de la série, que relancerAttente enverra).
 * Un pseudo réservé par un autre compte (#9 ; une lecture) : rien ne part,
 * l'appareil le perd (perdrePseudo) et le bloc du classement en demande un
 * autre, sous lequel tout partira (publierTout). Pas vérifiable (hors
 * ligne) : les envois suivent leur cours, les règles trancheront.
 */
async function envoyer(pseudo: string, envois: readonly Envoi[], generaux: readonly string[]): Promise<Publication> {
  if ((envois.length || generaux.length) && (await pseudoDAutrui(pseudo).catch(() => false))) {
    perdrePseudo(stockage(), pseudo);
    return { refuses: 0, echecs: 0, locaux: 0 };
  }
  const ecrits = envois.map(([e, , sc]) => vraisemblable(sc, e));
  const res = await Promise.allSettled(envois.map(([e, p, sc], i) => (ecrits[i] ? publier(e, p, pseudo, sc) : Promise.resolve(false))));
  const sorts: Sort[] = [];
  envois.forEach(([e, p, sc], i) => {
    const pub = publiableDe(e, p);
    if (ecrits[i]) sorts.push(suivre(e, p, res[i], () => !pub || comparerScores(pub, sc) >= 0));
  });
  const records = lireRecords(stockage());
  const deGeneraux = await Promise.allSettled(
    generaux.map(async (p) => {
      const t = totalGeneral(records, p, await placesDuPseudo(p, pseudo));
      return t ? (vraisemblable(t, GENERAL) ? publier(GENERAL, p, pseudo, t) : false) : true;
    }),
  );
  generaux.forEach((p, i) => {
    // Le total de l'appareil a changé pendant l'envoi (une partie de plus) : son entrée reste.
    const avant = totalGeneral(records, p);
    sorts.push(suivre(GENERAL, p, deGeneraux[i], () => memeScore(avant, totalGeneral(lireRecords(stockage()), p))));
  });
  res.push(...deGeneraux);
  return {
    refuses: res.filter((r) => r.status === 'fulfilled' && !r.value).length,
    echecs: sorts.filter((x) => x === 'attente').length,
    locaux: sorts.filter((x) => x === 'local').length,
  };
}

let relance: Promise<Publication | null> | null = null;

async function renvoyer(pseudo: string): Promise<Publication> {
  const periode = periodeSemaine(Date.now());
  const envois: Envoi[] = [];
  const generaux: string[] = [];
  for (const [e, p] of lireAttente()) {
    // Une semaine passée sort de la file, comme une épreuve d'un mode retiré (Minute, `minute:…` : décision
    // « Barème et classements ») ou inconnu : ni envoi, ni refus, ni échec.
    if (p !== 'toujours' && p !== periode) continue;
    if (e !== GENERAL && modeEpreuve(e) === null) continue;
    if (e === GENERAL) generaux.push(p);
    else {
      const pub = publiableDe(e, p);
      if (pub) envois.push([e, p, pub]);
    }
  }
  ecrireAttente([...envois.map(([e, p]): EnAttente => [e, p]), ...generaux.map((p): EnAttente => [GENERAL, p])]);
  return envoyer(pseudo, envois, generaux);
}

/**
 * Refait les envois en attente sous le pseudo de l'appareil : chaque record
 * repart à son meilleur score publiable du moment (il a pu progresser
 * depuis), et chaque général se recalcule. Une semaine passée sort de la
 * file sans envoi (les règles la refuseraient), comme un record disparu ou
 * sans score publiable. null : rien à refaire (file vide ou pas de pseudo),
 * ou un autre onglet s'en charge (verrou Web Locks, quand il existe). Un
 * seul renvoi à la fois : un appel pendant un renvoi rend celui-ci. Un
 * invité sans pseudo qui a des records (son premier score n'a pas pu partir,
 * hors ligne) : sa première publication (premierePublication).
 */
export function relancerAttente(): Promise<Publication | null> {
  if (relance) return relance;
  const pseudo = lirePseudo();
  if (!pseudo) {
    if (!inviteSansPseudo() || !recordsAPublier()) return Promise.resolve(null);
    relance = premierePublication().finally(() => {
      relance = null;
    });
    return relance;
  }
  if (!lireAttente().length) return Promise.resolve(null);
  const verrous = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  relance = (
    verrous ? verrous.request(CLE_ATTENTE, { ifAvailable: true }, (v) => (v ? renvoyer(pseudo) : null)) : renvoyer(pseudo)
  ).finally(() => {
    relance = null;
  });
  return relance;
}

/**
 * Barème 2 (décision « Barème et classements » du 12/11/2026, #30) : les
 * records du barème 1 de l'appareil, convertis et écrits (convertirStockage),
 * entrent dans la file, de toujours et de la semaine en cours, avec le
 * général des deux périodes. Entre les règles du barème 2 et la mise à jour
 * de l'appli (l'APK d'avant, un onglet de l'ancien site resté ouvert),
 * chaque score publié au barème 1 a été refusé, puis retiré de la file
 * (refusé : inutile de le refaire) ; sans ce renvoi, la place resterait en
 * dessous jusqu'à une partie qui bat le record. Ce qui ne progresse pas, les
 * règles le refusent sans rien changer, et publier() le compte comme « déjà
 * mieux » (une lecture de plus). Une fois : relus, les records sont au
 * barème 2. Sans pseudo, la file attend son choix (publierTout).
 */
function mettreEnFileLeBareme2(): void {
  const periode = periodeSemaine(Date.now());
  const classees = epreuvesClassees();
  const duGeneral = epreuvesDuGeneral();
  const ajouts: EnAttente[] = [];
  for (const cle of convertirStockage(stockage())) {
    const [epreuve, sem] = cle.split('@');
    if (!epreuve || !classees.includes(epreuve)) continue;
    // Le record de toujours a pu être élevé à celui de la semaine (lireRecords) : il repart aussi.
    ajouts.push([epreuve, 'toujours']);
    if (sem === periode) ajouts.push([epreuve, periode]);
  }
  for (const p of ['toujours', periode]) if (ajouts.some(([e, q]) => q === p && duGeneral.includes(e))) ajouts.push([GENERAL, p]);
  if (!ajouts.length) return;
  const vus = new Set<string>();
  ecrireAttente([...lireAttente(), ...ajouts].filter(([e, p]) => !vus.has(`${e}@${p}`) && !!vus.add(`${e}@${p}`)));
}

/**
 * Quelques secondes après le démarrage de l'appli, à chaque retour du réseau
 * (événement online) et quand l'appli revient au premier plan (APK sorti de
 * l'arrière-plan, onglet de nouveau visible) : les scores faits hors ligne
 * partent d'eux-mêmes. Rien n'est chargé tant que la file est vide. Au
 * démarrage d'abord, avant toute partie, les records du barème 1 se
 * convertissent et entrent dans la file (mettreEnFileLeBareme2).
 */
export function brancherRelance(cible: Pick<Window, 'addEventListener' | 'setTimeout'> = window, delai_ms = 3000): void {
  mettreEnFileLeBareme2();
  const relancer = () => void relancerAttente().catch(() => undefined);
  cible.addEventListener('online', relancer);
  cible.addEventListener('visibilitychange', () => {
    if ((globalThis as { document?: { visibilityState?: string } }).document?.visibilityState !== 'hidden') relancer();
  });
  cible.setTimeout(relancer, delai_ms);
}

/**
 * Publie tous les records de l'appareil (de toujours et de la semaine), des
 * épreuves que cette version classe elle-même (epreuvesClassees), pris à leur meilleur score publiable
 * (recordPubliable), et les deux totaux du Chrono : au choix ou au
 * changement du pseudo.
 */
export async function publierTout(pseudo: string): Promise<Publication> {
  // Un renvoi sous l'ancien pseudo finit d'abord : il effacerait sinon les échecs de celui-ci.
  await relance?.catch(() => null);
  return toutEnvoyer(pseudo);
}

/** publierTout, sans attendre le renvoi en cours (premierePublication en est un). */
function toutEnvoyer(pseudo: string): Promise<Publication> {
  const records = lireRecords(stockage());
  const periode = periodeSemaine(Date.now());
  const classees = epreuvesClassees();
  const duGeneral = epreuvesDuGeneral();
  // Tout repart : la file ne gardera que ce qui échoue cette fois.
  ecrireAttente([]);
  const envois: Envoi[] = [];
  for (const [cle, r] of records) {
    const [epreuve, sem] = cle.split('@');
    // Une épreuve que cette version ne classe pas, venue par le profil d'une plus récente : ni envoi, ni refus annoncé
    // (étude J2 § 3.2). Un mode inconnu, mais aussi les épreuves d'un sujet sans épreuves classées ici (hors de
    // EPREUVES_SUJETS) : rien ne les classe encore ; le quiz, ouvert au lot 4b (D50 c), en est. La version qui les classe
    // les republie elle-même sous le pseudo du profil (sync/comptes.ts, pseudoPris).
    if (!epreuve || !classees.includes(epreuve)) continue;
    const p = sem === undefined ? 'toujours' : sem === periode ? periode : null;
    if (p) envois.push([epreuve, p, recordPubliable(r, epreuve) ?? r]);
  }
  const generaux = ['toujours', periode].filter((p) => envois.some(([e, q]) => q === p && duGeneral.includes(e)));
  return envoyer(pseudo, envois, generaux);
}

/**
 * La première publication d'un invité sans pseudo (décision « Pseudo
 * d'invité ») : son numéro tiré (pseudoDInvite), puis tous ses records,
 * comme au choix d'un pseudo. Le tirage qui échoue faute de réseau compte
 * comme un envoi en attente : relancerAttente le refait au retour du réseau,
 * à l'ouverture d'un classement ou au démarrage, tant que l'appareil a des
 * records. Un autre échec (quota, connexion anonyme refusée) : les records
 * restent sur l'appareil, et le prochain score réessaie.
 */
async function premierePublication(): Promise<Publication> {
  let pseudo: string | null;
  try {
    pseudo = await pseudoDInvite();
  } catch (e) {
    return erreurReseau(e) ? { refuses: 0, echecs: 1, locaux: 0 } : { refuses: 0, echecs: 0, locaux: 1 };
  }
  return pseudo ? toutEnvoyer(pseudo) : { refuses: 0, echecs: 0, locaux: 0 };
}

/**
 * Après une partie : seulement ce qui a progressé sur l'appareil (jusqu'à 4
 * écritures, 2 hors des épreuves du général, epreuvesDuGeneral : Sans faute
 * n'y compte pas). Un nouveau record que les règles refuseraient est compté refusé
 * sans être écrit ; un score qui bat le meilleur publiable sans battre le
 * record de l'appareil part quand même.
 */
export async function publierPartie(pseudo: string, epreuve: string, b: BilanPartie): Promise<Publication> {
  const records = lireRecords(stockage());
  const envois: Envoi[] = [];
  const generaux: string[] = [];
  for (const [bilan, periode] of [
    [b.toujours, 'toujours'],
    [b.semaine, b.periode],
  ] as const) {
    if (!bilan.nouveau && !bilan.progresPubliable) continue;
    const r = recordDe(records, epreuve, periode);
    const pub = r && recordPubliable(r, epreuve);
    if (r && bilan.nouveau && !vraisemblable(r, epreuve)) envois.push([epreuve, periode, r]);
    if (pub && bilan.progresPubliable) envois.push([epreuve, periode, pub]);
    if (epreuvesDuGeneral().includes(epreuve)) generaux.push(periode);
  }
  return envoyer(pseudo, envois, generaux);
}

/** Ce que le bloc dit au joueur d'une publication ('' : tout est passé). */
export function avisPublication(p: Publication): string {
  return [p.refuses ? T.publication_refusee : '', p.echecs ? T.publication_echec : '', p.locaux ? T.publication_locale : ''].filter(Boolean).join(' ');
}

/**
 * Le bloc d'un classement (une épreuve, ou GENERAL). `apresPartie` publie la
 * partie qui vient de finir avant de lire le classement, si le pseudo existe ;
 * `periodeInitiale` : 'semaine' pour ouvrir sur la semaine.
 */
export function blocClassement(
  epreuve: string,
  titre: string,
  apresPartie?: (pseudo: string) => Promise<Publication>,
  periodeInitiale: 'toujours' | 'semaine' = 'toujours',
): HTMLElement {
  let periode: string = periodeInitiale;
  const boutons = (
    [
      ['toujours', T.toujours],
      ['semaine', T.semaine],
    ] as const
  ).map(([v, libelle]) => creer('button', { type: 'button', 'data-v': v }, libelle));
  const seg = creer('div', { class: 'seg', role: 'group', 'aria-label': T.periode }, ...boutons);
  const pseudoZone = creer('div', { class: 'chrono-pseudo' });
  const etat = creer('p', { class: 'hint chrono-classement-etat' });
  // Le sort de la dernière publication (refus, hors ligne), qui reste quand le classement se charge.
  const avis = creer('p', { class: 'hint chrono-classement-avis', 'aria-live': 'polite' });
  avis.hidden = true;
  const direAvis = (p: Publication) => {
    avis.textContent = avisPublication(p);
    avis.hidden = !avis.textContent;
  };
  const liste = creer('ol', { class: 'chrono-places' });
  const bloc = creer(
    'section',
    { class: 'chrono-classement', 'data-epreuve': epreuve },
    creer('div', { class: 'chrono-classement-tete' }, creer('h3', {}, titre), seg),
    pseudoZone,
    avis,
    liste,
    etat,
  );

  /**
   * La colonne du score (décision « Barème et classements ») : « 190/195 ·
   * 97 % » à l'épreuve, le pourcentage seul sur un écran étroit (carte.css :
   * le rang, un pseudo de 20 caractères et le temps n'y laissent pas la
   * place), le tout toujours lu des lecteurs d'écran et en title ; « 7,3 % »
   * au général, son détail (« 91 justes sur 1 244 ») en title et aux
   * lecteurs d'écran.
   */
  function colonneScore(p: Place): HTMLElement {
    if (estGeneral(epreuve)) {
      const detail = fmtJustesGeneral(p.justes);
      return creer('span', { class: 'pts', title: detail }, pourcentDe(epreuve, p) ?? '', creer('span', { class: 'pts-lu' }, ` · ${detail}`));
    }
    const entier = scoreEntier(epreuve, p);
    const pourcent = pourcentDe(epreuve, p);
    return creer(
      'span',
      { class: 'pts', title: entier },
      creer('span', { class: 'pts-entier' }, entier),
      ...(pourcent && pourcent !== entier ? [creer('span', { class: 'pts-bref', 'aria-hidden': 'true' }, pourcent)] : []),
    );
  }

  /** Une ligne du tableau : rang, pseudo, score, et le temps qui départage. */
  function ligne(p: Place, rang: number, moi: boolean): HTMLLIElement {
    return creer(
      'li',
      { class: moi ? 'moi' : '' },
      creer('span', { class: 'rang' }, String(rang)),
      creer('span', { class: 'pseudo' }, p.pseudo),
      colonneScore(p),
      creer('span', { class: 'temps' }, fmtTemps(p.temps_ms)),
    );
  }

  // Seule la dernière lecture s'affiche : celle lancée à l'ouverture (SDK à
  // charger) finissait après celle qui suit la publication du pseudo, et la
  // remplaçait par un classement vide.
  let derniere = 0;
  async function charger(): Promise<void> {
    const n = ++derniere;
    for (const b of boutons) b.classList.toggle('active', (b.dataset.v === 'toujours') === (periode === 'toujours'));
    etat.textContent = T.chargement;
    try {
      const t = await lireTableau(epreuve, periode === 'toujours' ? 'toujours' : periodeSemaine(Date.now()), lirePseudo());
      if (n !== derniere) return;
      const lignes = t.places.map((p, i) => ligne(p, i + 1, p.cle === t.moi?.cle));
      if (t.moi && t.rang && t.rang > t.places.length) lignes.push(creer('li', { class: 'ellipse' }, '…'), ligne(t.moi, t.rang, true));
      liste.replaceChildren(...lignes);
      // Le nombre de joueurs seulement s'il dit plus que la liste.
      etat.textContent = !t.joueurs ? T.vide : t.joueurs > t.places.length ? remplir(T.joueurs, { n: t.joueurs }) : '';
    } catch {
      if (n !== derniere) return;
      liste.replaceChildren();
      etat.textContent = T.indisponible;
    }
  }

  /**
   * Le pseudo, ou le formulaire pour en choisir un. Pour un compte (J1b,
   * § 3.1), le pseudo est celui du compte et se change depuis la vue Compte ;
   * un invité y lit qu'un compte garderait pseudo et records (comptes
   * visibles seulement : cachés du public jusqu'au lot 8).
   */
  function afficherPseudo(): void {
    const pseudo = lirePseudo();
    const visibles = comptesVisibles();
    const etatCompte = etatCompteConnu();
    if (pseudo && visibles && etatCompte === 'compte') {
      // Sa ligne du classement le montre déjà ; il se change dans ⚙ › Compte.
      pseudoZone.replaceChildren();
    } else if (pseudo) {
      const changer = creer('button', { type: 'button', class: 'lien' }, T.changer);
      changer.addEventListener('click', () => formulaire(pseudo));
      pseudoZone.replaceChildren(creer('span', { class: 'hint' }, remplir(T.pseudo_actuel, { pseudo })), changer);
    } else if (inviteSansPseudo()) {
      // Rien à choisir : son pseudo d'invité vient avec son premier score (relancerAttente, plus bas).
      pseudoZone.replaceChildren();
    } else return formulaire(pseudoPris() ?? '');
    // Le pseudo de l'appareil remplacé par celui du compte (J1b, § 2.3, étape 7) : dit une fois.
    const ancien = pseudo && prendreAvisPseudo(stockage());
    if (ancien) pseudoZone.append(creer('p', { class: 'hint chrono-pseudo-avis', 'aria-live': 'polite' }, remplir(textes.compte.pseudo_du_compte, { pseudo })));
    inviterAuCompte();
  }

  /** Invité, comptes visibles : un lien discret vers la vue Compte, jamais une fenêtre qui s'impose. */
  function inviterAuCompte(): void {
    if (!comptesVisibles() || etatCompteConnu() !== 'invite') return;
    pseudoZone.append(creer('p', { class: 'hint chrono-invite-compte' }, creer('a', { href: '#compte', class: 'lien' }, T.avec_compte)));
  }

  function formulaire(valeur: string): void {
    const champ = creer('input', { type: 'text', maxlength: '20', placeholder: T.pseudo_placeholder, autocomplete: 'off', 'aria-label': T.pseudo_placeholder });
    champ.value = valeur;
    const ok = creer('button', { type: 'button' }, T.publier);
    const aide = creer('p', { class: 'hint', 'aria-live': 'polite' }, pseudoPris() ? textePris() : T.pseudo_aide);
    const form = creer('div', { class: 'chrono-pseudo-form' }, champ, ok);
    pseudoZone.replaceChildren(aide, form);
    inviterAuCompte();
    const envoyer = async () => {
      const p = pseudoValide(champ.value);
      const refus = refusDuPseudo(p);
      if (refus !== null || !p) {
        aide.textContent = refus ?? T.pseudo_invalide;
        return;
      }
      // Réservé par un autre compte (#9) : dit avant de le garder. Hors ligne, la publication le dira.
      ok.disabled = true;
      const autrui = await pseudoDAutrui(p).catch(() => false);
      ok.disabled = false;
      if (autrui) {
        aide.textContent = textePris();
        return;
      }
      garderPseudo(p);
      afficherPseudo();
      derniere++; // une lecture en cours, d'avant la publication, ne s'affichera pas
      etat.textContent = T.publication;
      direAvis(await publierTout(p));
      if (lirePseudo() !== p) afficherPseudo();
      await charger();
    };
    ok.addEventListener('click', () => void envoyer());
    champ.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void envoyer();
    });
  }

  for (const b of boutons)
    b.addEventListener('click', () => {
      periode = b.dataset.v ?? 'toujours';
      void charger();
    });

  afficherPseudo();
  const pseudo = lirePseudo();
  void (async () => {
    const pubs: Publication[] = [];
    if (pseudo && apresPartie) {
      etat.textContent = T.publication;
      // Refusé : le record reste sur l'appareil. Hors ligne : il attend dans
      // la file, refaite au retour du réseau, à l'ouverture d'un classement ou
      // au démarrage de l'appli. Autre échec (quota) : il reste sur l'appareil.
      pubs.push(await apresPartie(pseudo));
    }
    // L'invité sans pseudo, après sa partie : son numéro, puis tous ses records (relancerAttente : premierePublication).
    else if (apresPartie && inviteSansPseudo()) etat.textContent = T.publication;
    // Les envois en attente d'avant, pour que le classement lu les montre ;
    // pas juste après une partie dont un envoi vient d'échouer.
    const attente = pubs.some((p) => p.echecs || p.locaux) ? null : await relancerAttente().catch(() => null);
    if (attente) pubs.push(attente);
    // Le pseudo d'invité tout juste tiré : « Pseudo : Guest-1000 », et « Changer » ; ou celui que l'appareil vient de perdre.
    if (pseudo !== lirePseudo()) afficherPseudo();
    const somme = (k: keyof Publication) => pubs.reduce((n, p) => n + p[k], 0);
    if (pubs.length) direAvis({ refuses: somme('refuses'), echecs: somme('echecs'), locaux: somme('locaux') });
    await charger();
  })();
  return bloc;
}

/*
 * Le champ du pseudo public de l'écran « pseudo » des comptes
 * (src/vues/compte.ts) : attributs du remplissage automatique et du
 * clavier, même validation que le classement (pseudoValide, refusDuPseudo),
 * avis qui s'efface dès qu'on corrige. Ici plutôt que dans un module à lui : un
 * module de plus partagé par le morceau principal et celui des comptes
 * faisait éclater le morceau principal en quatre (Rolldown), +2,3 Ko gzip au
 * premier chargement.
 */
export interface ChampPseudo {
  /** Le libellé, le champ et son aide (.compte-champ). */
  bloc: HTMLDivElement;
  input: HTMLInputElement;
  /** Le pseudo nettoyé, ou null : l'avis posé dans `erreur`, le champ marqué invalide et focalisé. */
  valider(): string | null;
}

export function champPseudo(o: {
  id: string;
  libelle: string;
  /** Sous le champ, lue avec lui (aria-describedby) ; sans elle, rien sous le champ. */
  aide?: string;
  valeur: string;
  /** Où dire le refus (role=alert). */
  erreur: HTMLElement;
  /** La touche Entrée du clavier virtuel : « go » (commencer), « done » (enregistrer). */
  entree: 'go' | 'done';
}): ChampPseudo {
  const idAide = `${o.id}-aide`;
  const input = creer('input', {
    type: 'text',
    id: o.id,
    name: 'pseudo',
    maxlength: '20',
    autocomplete: 'nickname',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: o.entree,
    required: '',
    ...(o.aide ? { 'aria-describedby': idAide } : {}),
  });
  input.value = o.valeur;
  // L'avis d'un pseudo refusé s'efface dès qu'on le corrige.
  input.addEventListener('input', () => {
    o.erreur.textContent = '';
    input.removeAttribute('aria-invalid');
  });
  const bloc = creer(
    'div',
    { class: 'compte-champ' },
    creer('label', { for: o.id }, o.libelle),
    creer('div', { class: 'compte-ligne' }, input),
    ...(o.aide ? [creer('p', { class: 'hint compte-champ-aide', id: idAide }, o.aide)] : []),
  );
  return {
    bloc,
    input,
    valider() {
      const p = pseudoValide(input.value);
      const refus = refusDuPseudo(p);
      if (refus !== null || !p) {
        o.erreur.textContent = refus ?? textes.chrono.pseudo_invalide;
        input.setAttribute('aria-invalid', 'true');
        if (typeof input.focus === 'function') input.focus();
        return null;
      }
      input.removeAttribute('aria-invalid');
      return p;
    },
  };
}
