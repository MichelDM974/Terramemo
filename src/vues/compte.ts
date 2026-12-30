// Vue « Compte » (⚙ › Compte, #compte ; étude du J1b, § 3), lot 1 : invité,
// création d'un compte e-mail (lien de l'invité anonyme), connexion, mot de
// passe oublié, adresse non vérifiée (renvoi, non bloquante : D18 b),
// changement du mot de passe, déconnexion, session perdue. Morceau chargé à
// la demande avec src/sync/comptes.ts (vueCompteALaDemande, main.ts) : un
// invité ne charge jamais Firebase au démarrage (D9 b).
//
// Lot 2 : le pseudo du compte, modifiable (pseudoValide), écrit dans le
// profil `joueurs/{uid}` avec les records ; à la connexion, un pseudo de
// l'appareil remplacé par celui du compte est dit une fois (§ 2.3, étape 7).
// Lot 3 : l'état de la synchro du compte (§ 3.2, une ligne : à jour, séances
// en attente, hors ligne, séances refusées · « Réessayer »), et le nombre de
// séances pas encore envoyées d'une session perdue. Lot 4 : la question de
// fusion à la connexion d'un compte existant (D22 : « Ajouter », « Ne pas les
// ajouter » et sa seconde confirmation, « Annuler »), la déconnexion
// reprenable (ce qui n'est pas parti, « Réessayer l'envoi », « Se déconnecter
// quand même »), « Effacer cet appareil » pour une session perdue, et la ligne
// « Mets à jour l'appli » des lots qu'une version ne sait pas lire. Lot 5 :
// « Supprimer mon compte » (§ 7.1 : le texte de D27 b sur les places du
// classement, puis « supprimer » et le mot de passe), « Suppression inachevée
// : reprendre ? », « Ce compte est en cours de suppression » ; « Exporter mes
// données » (§ 7.2 : sur le site ; dans l'APK, un renvoi au site, D26 a), et
// « Exporter d'abord » avant ce qui effacerait des progrès (seconde
// confirmation de « Ne pas les ajouter », déconnexion qui n'a pas tout
// envoyé, « Effacer cet appareil »). Un invité a l'adresse et le mot de passe
// tout de suite (demande de l'utilisateur, 30/12), puis, sous « ou », les autres
// entrées. Lot 6 : « Continuer avec Google » (la fenêtre de Google sur le site),
// « Se reconnecter avec Google » pour la session perdue d'un compte Google, la
// même question de fusion qu'à la connexion par e-mail, et le formulaire de
// connexion, adresse pré-remplie, quand l'adresse est celle d'un compte à mot
// de passe. Lot 7 : dans l'APK, les mêmes boutons, par le plugin natif (la
// feuille de Google d'Android, src/sync/google-apk.ts) ; sans lui, une ligne
// dit que Google vient (googleOffert). Les champs portent autocomplete et inputmode : le remplissage
// automatique d'Android marche ainsi dans la WebView (§ 3.2). Textes :
// textes.fr.json (compte), erreurs traduites par src/sync/erreurs.ts (textes-erreurs.fr.json).
//
// Écran de connexion de la première ouverture (décision « Écran de
// connexion », src/vues/accueil.ts) : les mêmes écrans, montés dans son
// panneau par accueilCompte(), sans recopie. Un moteur (moteurCompte) rend
// les écrans dans des nœuds à lui ; vueCompte() les pose dans sa section,
// accueilCompte() dans le panneau. Au panneau : les id préfixés
// (« accueil-compte-… », la vue Compte pouvant être dans la page en même
// temps), l'écran de l'invité sans la ligne « tes progrès restent… » ni
// l'export, rien de Firebase à l'ouverture (ni etat() ni SDK : l'invité ne
// le charge pas, D9 b), le SDK préchauffé au premier signe d'intérêt
// (pointeur ou focus sur Google ou un champ) ; un compte connecté choisit son
// pseudo s'il n'en a pas (« Plus tard » possible), puis le panneau se ferme
// (AccueilDuCompte.fini). Session perdue (`perdue`, décision « Écran de
// connexion » remplacée le 15/11) : le panneau monte l'écran de la session
// perdue (l'état relu : Firebase est déjà là), sans l'export ni la ligne
// « Session expirée » (son accroche la dit), « Effacer cet appareil » en
// lien ; une reconnexion le ferme en compte, « Continuer sans compte » et
// l'effacement en invité (fini('invite')).
import { lirePseudoPris, oublierPseudoPris, prendreAvisPseudo } from '../epreuve/chrono';
import { MOT_SUPPRESSION, type ChoixFusion, type Comptes, type EtatCompte, type QuestionFusion, type ResultatDeconnexion, type ResultatFusion, type ResultatProfil } from '../sync/comptes';
import { dansApk } from '../retour-android';
import { COMPTES_OUVERTS, synchroCoupee } from '../sync/drapeaux';
import type { Envoi, EtatSynchro } from '../sync/envoi';
import { adresseErreur, codeErreur, traduire } from '../sync/erreurs';
import { textesErreurs } from './textes-erreurs';
import { textesCompte } from './textes-compte';
import { telecharger } from '../sync/export';
import { champPseudo, lirePseudo, pseudoPris } from './classement';
import { creer, croix, type ContexteVue, type Vue } from './commun';
import { remplir, textes } from './textes';

/** Ses textes : ceux du morceau principal (textes.compte : l'attente, le pseudo du compte) et les siens (textes-compte.fr.json). */
const T = { ...textes.compte, ...textesCompte };

/** Le « G » de Google, ses quatre couleurs (charte de Google), en image embarquée : ni requête ni fichier de plus. */
const LOGO_GOOGLE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>')}`;

type Ecran =
  | 'chargement'
  | 'echec'
  | 'invite'
  | 'creer'
  | 'connecter'
  | 'compte'
  | 'mdp'
  | 'pseudo'
  | 'perdue'
  | 'sans-compte'
  | 'fusion'
  | 'fusion-confirmer'
  | 'deconnexion'
  | 'effacer'
  | 'supprimer'
  | 'suppression'
  | 'attente'
  /** Panneau d'accueil : un compte est connecté, pseudo choisi ou remis à plus tard (AccueilDuCompte.fini). */
  | 'fini';

/** Écrans qui restent tels quels quand l'état est relu (saisie en cours, question posée). */
const ECRANS_GARDES: ReadonlySet<Ecran> = new Set(['invite', 'creer', 'connecter', 'mdp', 'pseudo', 'sans-compte', 'fusion', 'fusion-confirmer', 'deconnexion', 'effacer', 'supprimer', 'suppression', 'attente']);
/** Les écrans de la question de fusion, réponse comprise : un échec ramène au formulaire d'où l'on venait. */
const ECRANS_QUESTION: ReadonlySet<Ecran> = new Set(['fusion', 'fusion-confirmer', 'attente']);

/** « 12 réponses », « 1 record », « 12 réponses et 3 records ». */
export function detailProgres(reponses: number, records: number): string {
  const r = reponses === 1 ? T.detail_reponse : remplir(T.detail_reponses, { n: reponses });
  const k = records === 1 ? T.detail_record : remplir(T.detail_records, { n: records });
  if (reponses && records) return remplir(T.detail_et, { a: r, b: k });
  return records && !reponses ? k : r;
}

/** Le texte de la question de fusion (§ 2.3, étape 1). */
export function texteQuestion(q: QuestionFusion): string {
  const t =
    q.sorte === 'autre_compte'
      ? q.seances === 1
        ? T.fusion_autre_compte_une
        : remplir(T.fusion_autre_compte, { n: q.seances })
      : remplir(T.fusion_question, { detail: detailProgres(q.reponses, q.records) });
  // Fait dans Auth avant la question : « Annuler » ne le rend pas, d'où l'avis avant le choix.
  return q.mdpRetire ? `${T.google_mdp_retire} ${t}` : t;
}

/** Le message d'une connexion réussie à un compte existant, selon la réponse à la question. */
export function texteConnexion(r: { adresse: string; fusion: string; reponses?: number }, q: QuestionFusion | null): string {
  if (r.fusion === 'efface') return remplir(T.connecte_efface, { adresse: r.adresse });
  if (r.fusion === 'ajoute' && q) return remplir(T.connecte_ajoute, { adresse: r.adresse, detail: detailProgres(q.reponses, q.records) });
  return remplir(T.connecte, { adresse: r.adresse });
}

/** Une adresse Gmail : la seule dont Google est le fournisseur de confiance (S5), qui peut prendre la place d'un mot de passe. */
export const adresseGmail = (a: string | null | undefined): boolean => !!a && /@(gmail|googlemail)\.com$/i.test(a.trim());

/**
 * Le message de « Continuer avec Google » (§ 3.5) : un compte neuf (lien de
 * l'invité, ou premier passage) reçoit les progrès de l'appareil, sauf
 * « Ne pas les ajouter » ; un compte qui existait, comme à la connexion.
 */
export function texteGoogle(r: { adresse: string; fusion: ResultatFusion; reponses?: number; nouveau: boolean; mdpRetire?: boolean }, q: QuestionFusion | null): string {
  const t = !r.nouveau
    ? texteConnexion(r, q)
    : r.fusion === 'efface'
      ? `${remplir(T.connecte, { adresse: r.adresse })} ${T.cree_efface}`
      : remplir(T.google_connecte, { adresse: r.adresse });
  return r.mdpRetire ? `${t} ${T.google_mdp_retire}` : t;
}

/** Ce que dit une déconnexion qui n'a pas pu tout envoyer (§ 3.4, étape 2). */
export function textesDeconnexion(r: Extract<ResultatDeconnexion, { fait: false }>): string[] {
  const l: string[] = [];
  if (r.nonEnvoyees) l.push(r.nonEnvoyees === 1 ? T.deconnexion_seance : remplir(T.deconnexion_seances, { n: r.nonEnvoyees }));
  if (!r.profil) l.push(T.deconnexion_profil);
  return l;
}

/** Ce que dit la connexion du pseudo : celui de l'appareil remplacé par celui du compte, dit une fois. */
export function textePseudoDuCompte(p: ResultatProfil | null | undefined): string {
  return p?.ancienPseudo && p.pseudo ? remplir(T.pseudo_du_compte, { pseudo: p.pseudo }) : '';
}

function stockageDeLaPage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Le profil a reçu le pseudo (ou l'avait déjà) ; sinon il attend sur l'appareil. */
const profilAJour = (p: ResultatProfil) => p.etat === 'a_jour' || p.etat === 'cree' || p.etat === 'ecrit';

export interface OptionsVueCompte {
  retour: () => void;
  /** « × » (#18) : la carte ; sans elle, pas de « × ». */
  versCarte?: () => void;
  /** Les comptes de la page (Firebase chargé au premier appel). */
  comptes: () => Promise<Comptes>;
  /**
   * L'envoi des séances (src/sync/envoi.ts, chargé avec les comptes) : état
   * de la synchro, « Réessayer », séances pas encore envoyées d'une session
   * perdue (§ 2.5).
   */
  envoi?: () => Promise<Pick<Envoi, 'etat' | 'compter' | 'declencher' | 'surPasse'>>;
  /**
   * L'export des données (§ 7.2, main.ts) : le fichier à proposer ; `complet`
   * faux, des séances en ligne du compte peuvent y manquer. Absent : pas
   * d'export.
   */
  exporter?: () => Promise<{ nom: string; contenu: string; complet?: boolean }>;
  /** Dans l'APK ? (D26 a : un renvoi au site à la place de l'export). Défaut : dansApk(). */
  natif?: () => boolean;
  /** Le fichier proposé au navigateur. Défaut : Blob et <a download> (src/sync/export.ts). */
  telecharger?: (nom: string, contenu: string) => void;
}

/**
 * La ligne de l'état de la synchro d'un compte (§ 3.2), sans « Réessayer ».
 * `attendVerification` : avant l'ouverture (règles d'essai), un compte à mot
 * de passe dont l'adresse n'est pas vérifiée ne peut rien envoyer ; la ligne
 * le dit au lieu de « refusées par le serveur » ou « à jour » (essai du 10/11).
 */
export function texteSynchro(e: EtatSynchro, attendVerification = false): string {
  if (e.coupee) return T.synchro_coupee;
  if (attendVerification) {
    const n = e.refusees + e.attente;
    if (!n) return T.synchro_attend_verification;
    return n === 1 ? T.synchro_attend_verification_une : remplir(T.synchro_attend_verification_n, { n });
  }
  if (e.refusees) return e.refusees === 1 ? T.synchro_refusee_une : remplir(T.synchro_refusees, { n: e.refusees });
  if (e.aRelire) return e.aRelire === 1 ? T.synchro_a_relire_une : remplir(T.synchro_a_relire, { n: e.aRelire });
  if (e.attente && e.horsLigne) return T.synchro_hors_ligne;
  if (e.attente) return e.attente === 1 ? T.synchro_attente_une : remplir(T.synchro_attente, { n: e.attente });
  return T.synchro_a_jour;
}

/**
 * Le texte de D27 b, avant la confirmation d'une suppression (§ 7.1) : les
 * places du pseudo du profil en ligne, celui que la demande portera
 * (comptes.pseudoDemande), retirées sous 30 jours ; aucune sans pseudo en
 * ligne ; un texte sans nom si le profil ne s'est pas lu.
 */
export function texteClassementSuppression(p: { lu: boolean; pseudo: string | null } | null): string {
  if (p?.lu && p.pseudo) return remplir(T.supprimer_classement, { pseudo: p.pseudo });
  return p?.lu ? T.supprimer_classement_aucun : T.supprimer_classement_sans;
}

/** Au panneau d'une session perdue, les séances qui attendent (n > 0), au singulier pour une. */
export function textePerduePanneau(n: number): string {
  return n === 1 ? T.perdue_panneau_une : remplir(T.perdue_panneau, { n });
}

/** Le texte d'une session perdue : « {n} séances », au singulier pour une. */
export function textePerdue(n: number | null): string {
  if (!n) return T.perdue_aucune;
  return n === 1 ? T.perdue_une : remplir(T.perdue, { n });
}

/**
 * Ce que le panneau de la première ouverture (src/vues/accueil.ts) demande
 * aux écrans des comptes qu'il monte.
 */
export interface AccueilDuCompte {
  /**
   * Un compte est connecté, son pseudo choisi (ou remis à plus tard) : le
   * panneau se ferme. 'invite' : une session perdue devenue invitée
   * (« Continuer sans compte », « Effacer cet appareil »).
   */
  fini(choix?: 'compte' | 'invite'): void;
  /** L'écran de la session perdue (§ 2.5) au lieu des entrées. */
  perdue?: boolean;
  /**
   * L'écran change : `choix` vrai sur celui des entrées (Google, e-mail), ou
   * pendant son chargement ; le panneau n'y montre « Continuer en invité »
   * qu'alors (pas pendant un formulaire, la question D22 ou le pseudo).
   * `echec` : l'état n'a pas pu se lire (« Réessayer » seul) ; au panneau
   * d'une session perdue, « Continuer sans compte » du panneau s'y montre.
   */
  surEcran?(choix: boolean, echec?: boolean): void;
  /**
   * Une action des comptes est en cours (fenêtre de Google, connexion) : le
   * panneau désactive « Continuer en invité », qui fermerait le panneau en
   * invité pendant que le compte se prend derrière.
   */
  occupe?(oui: boolean): void;
  /**
   * Le SDK de Firebase demandé d'avance, au premier signe d'intérêt (pointeur
   * ou focus sur Google ou un champ, « Créer un compte ») : la fenêtre de Google s'ouvre
   * alors dans le geste, et l'invité qui n'y touche pas ne le charge pas.
   */
  prechauffer?(): void;
}

export type OptionsAccueilCompte = Omit<OptionsVueCompte, 'retour' | 'versCarte'> & AccueilDuCompte;

interface OptionsMoteur extends Omit<OptionsVueCompte, 'retour' | 'versCarte'> {
  /** Préfixe des id : « compte » (la vue), « accueil-compte » (le panneau). */
  prefixe: string;
  /** Monté dans le panneau de la première ouverture. */
  accueil?: AccueilDuCompte;
}

/** Les écrans des comptes, rendus dans leurs nœuds ; la vue ou le panneau les posent. */
interface MoteurCompte {
  contenu: HTMLDivElement;
  message: HTMLParagraphElement;
  erreur: HTMLParagraphElement;
  /** L'autre entrée d'un invité (Google), sous l'erreur du formulaire ; vide ailleurs. */
  suite: HTMLDivElement;
  synchro: HTMLParagraphElement;
  activer(): void;
  desactiver(): void;
  /**
   * Le retour d'Android au panneau : le sous-écran ouvert se referme comme
   * par son bouton (« Annuler » d'un formulaire, de la question D22, « Retour »
   * de sa confirmation) ; vrai s'il y en avait un, ou si une action tourne
   * (le retour est alors sans effet). Faux aux entrées, au pseudo, à la fin.
   */
  retour(): boolean;
}

/** Vue « Compte » (#compte) : le moteur dans sa section, son titre, « Retour » et « × ». */
export function vueCompte(ctx: ContexteVue, o: OptionsVueCompte): Vue {
  const m = moteurCompte({ ...o, prefixe: 'compte' });
  const retour = creer('button', { type: 'button', class: 'secondary', id: 'compte-retour' }, T.retour);
  retour.addEventListener('click', () => o.retour());
  const section = creer(
    'section',
    { class: 'vue-compte ecrans-compte', id: 'vue-compte' },
    creer('div', { class: 'panel' }, ...(o.versCarte ? [croix(o.versCarte)] : []), creer('h2', {}, T.titre), m.contenu, m.message, m.erreur, m.suite, m.synchro, creer('div', { class: 'essai-actions compte-retour' }, retour)),
  );
  section.hidden = true;
  ctx.zone.append(section);
  return {
    activer() {
      section.hidden = false;
      ctx.carte.masquer(true);
      m.activer();
    },
    desactiver() {
      m.desactiver();
      section.hidden = true;
      ctx.carte.masquer(false);
    },
  };
}

/**
 * Les écrans des comptes dans le panneau de la première ouverture : Google,
 * l'e-mail (se connecter, créer, mot de passe oublié), la question D22, puis
 * le pseudo d'un compte qui n'en a pas. `element` : ce que le panneau pose.
 */
export function accueilCompte(o: OptionsAccueilCompte): { element: HTMLDivElement; activer(): void; desactiver(): void; retour(): boolean } {
  const { fini, surEcran, occupe, prechauffer, perdue, ...reste } = o;
  const m = moteurCompte({ ...reste, prefixe: 'accueil-compte', accueil: { fini, surEcran, occupe, prechauffer, perdue } });
  return { element: creer('div', { class: 'accueil-compte' }, m.contenu, m.message, m.erreur, m.suite), activer: m.activer, desactiver: m.desactiver, retour: m.retour };
}

function moteurCompte(o: OptionsMoteur): MoteurCompte {
  const accueil = o.accueil;
  /** L'id d'un élément, préfixé : « compte-adresse » dans la vue, « accueil-compte-adresse » au panneau. */
  const ident = (nom: string) => `${o.prefixe}-${nom}`;
  let ecran: Ecran = 'chargement';
  let etat: EtatCompte | null = null;
  let active = false;
  let occupe = false;
  /** Adresse gardée d'un formulaire à l'autre (création → connexion, session perdue → reconnexion). */
  let adresseSaisie = '';
  /** « Annuler » en cours : le focus revient au bouton d'où l'on venait (placerFocus). */
  let annule = false;
  let seancesPerdue: number | null = null;
  let synchroLue: EtatSynchro | null = null;
  /** La question de fusion posée (§ 2.3), et sa réponse à rendre aux comptes. */
  let question: QuestionFusion | null = null;
  let repondre: ((c: ChoixFusion) => void) | null = null;
  /** Le formulaire d'où vient la question (connexion, création) : un échec y ramène. */
  let fusionDepuis: Ecran = 'connecter';
  /** Ce qu'une déconnexion n'a pas pu envoyer (§ 3.4, étape 2). */
  let reste: Extract<ResultatDeconnexion, { fait: false }> | null = null;
  /** Les réponses qu'« Effacer cet appareil » effacerait. */
  let aEffacer: number | null = null;
  let abonne = false;
  let abonneEnvoi = false;
  /** L'export en cours : ce qui efface l'appareil l'attend (le fichier lit le journal à la fin). */
  let exportEnCours: Promise<void> | null = null;
  /** Le pseudo que la demande de retrait des places portera (lu à l'ouverture de « Supprimer mon compte »). */
  let pseudoSuppression: { lu: boolean; pseudo: string | null } | null = null;
  const natif = o.natif ?? (() => typeof window !== 'undefined' && dansApk());
  /** Google se propose (comptes.googleOffert : le site ; l'APK, le plugin branché par main.ts, lot 7). */
  let googleOffert = false;

  const message = creer('p', { class: 'status', id: ident('message'), 'aria-live': 'polite' });
  const erreur = creer('p', { class: 'status error', id: ident('erreur'), role: 'alert' });
  const contenu = creer('div', { class: 'compte-contenu', id: ident('contenu') });
  const suite = creer('div', { class: 'compte-suite', id: ident('suite') });
  suite.hidden = true;
  /** Tous les boutons de l'écran, ceux des autres entrées compris. */
  const boutons = (): HTMLButtonElement[] => [contenu, suite].flatMap((n) => Array.from(n.querySelectorAll('button')));
  const synchro = creer('p', { class: 'hint', id: ident('synchro'), 'aria-live': 'polite' }, T.synchro_coupee);

  const dire = (m: string) => {
    message.textContent = m;
    erreur.textContent = '';
  };
  const montrerErreur = (e: unknown) => {
    const t = traduire(e).texte;
    erreur.textContent = t ?? '';
  };
  const effacerAvis = () => {
    message.textContent = '';
    erreur.textContent = '';
    aRetenir = false;
  };
  /**
   * Au panneau, le message d'une connexion ou d'une création qui dit plus que
   * « Connecté : … » (e-mail de vérification, progrès ajoutés ou effacés,
   * pseudo remplacé par celui du compte, mot de passe retiré) : il se lit sur
   * l'écran « fini » avant que le panneau se ferme, sinon il se perdrait avec
   * lui (et l'avis du pseudo remplacé, déjà pris, ne se redirait plus).
   */
  let aRetenir = false;
  /** Le texte de l'écran « fini » (panneau), et « Continuer ». */
  let texteFini = '';
  /** Le message d'une connexion réussie ; `simple` : le texte qui ne dit que la connexion (null : jamais simple). */
  const direConnexion = (t: string, simple: string | null) => {
    dire(t);
    aRetenir = t !== simple;
  };
  /** L'avis d'un pseudo remplacé par celui du compte : dit par le message de la connexion, il ne se redit pas ailleurs. */
  const avisPseudoDit = () => void prendreAvisPseudo(stockageDeLaPage());

  /** Un bouton ; `principal` : le seul en accent plein de l'écran ; `danger` : une action qui efface. */
  function bouton(id: string, texte: string, faire: () => void, sorte: 'principal' | 'secondaire' | 'lien' | 'danger' = 'secondaire', type: 'button' | 'submit' = 'button'): HTMLButtonElement {
    const classe = { principal: null, secondaire: 'secondary', lien: 'lien', danger: 'danger' }[sorte];
    const b = creer('button', { type, id, ...(classe ? { class: classe } : {}) }, texte);
    if (type === 'button') b.addEventListener('click', () => faire());
    return b;
  }

  /**
   * Un champ : le libellé au-dessus, puis le champ (et son œil)
   * sur une ligne. Le bouton reste hors du <label> : son texte n'entre pas dans
   * le nom du champ que lit le lecteur d'écran.
   */
  function champ(id: string, libelle: string, attrs: Record<string, string>, valeur = ''): { label: HTMLDivElement; input: HTMLInputElement; ligne: HTMLDivElement } {
    const input = creer('input', { id, ...attrs });
    input.value = valeur;
    const ligne = creer('div', { class: 'compte-ligne' }, input);
    const label = creer('div', { class: 'compte-champ' }, creer('label', { for: id }, libelle), ligne);
    return { label, input, ligne };
  }

  /** Champ de mot de passe, avec son œil (barré quand le mot de passe se voit ; dessiné par .compte-voir). */
  function champMdp(id: string, libelle: string, autocomplete: string): { label: HTMLDivElement; input: HTMLInputElement; ligne: HTMLDivElement } {
    const c = champ(id, libelle, { type: 'password', name: id, autocomplete, minlength: '8', autocapitalize: 'off', spellcheck: 'false' });
    const voir = creer('button', { type: 'button', class: 'secondary compte-voir', id: `${id}-voir`, 'aria-controls': id, 'aria-pressed': 'false', 'aria-label': T.montrer, title: T.montrer });
    voir.addEventListener('click', () => {
      const montre = c.input.getAttribute('type') === 'password';
      c.input.setAttribute('type', montre ? 'text' : 'password');
      voir.setAttribute('aria-pressed', String(montre));
    });
    c.ligne.append(voir);
    return c;
  }

  const champAdresse = (valeur: string): { label: HTMLDivElement; input: HTMLInputElement } =>
    champ(ident('adresse'), T.adresse, { type: 'email', name: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'off', spellcheck: 'false', required: '' }, valeur);

  /** Un formulaire : Entrée l'envoie, le gestionnaire de mots de passe le reconnaît. */
  function formulaire(id: string, envoyer: () => void, ...enfants: Node[]): HTMLFormElement {
    const f = creer('form', { id, class: 'compte-form', novalidate: '' }, ...enfants);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      envoyer();
    });
    return f;
  }

  /** Une action : boutons désactivés le temps de l'appel, erreur traduite. */
  async function agir(faire: (c: Comptes) => Promise<void>): Promise<void> {
    if (occupe) return;
    occupe = true;
    erreur.textContent = '';
    for (const b of boutons()) b.disabled = true;
    accueil?.occupe?.(true);
    try {
      await faire(await o.comptes());
    } catch (e) {
      montrerErreur(e);
      if (ECRANS_QUESTION.has(ecran)) {
        // Un échec après la réponse à la question : retour au formulaire, l'erreur gardée.
        const t = erreur.textContent;
        aller(fusionDepuis);
        erreur.textContent = t;
      }
      if (codeErreur(e) === 'terramemo/suppression-inachevee') {
        // Une suppression menée ailleurs (autre onglet) : l'écran de sa reprise, l'erreur gardée.
        const t = erreur.textContent;
        try {
          etat = await (await o.comptes()).etat();
          aller(ecranDe(etat));
        } catch {
          // L'état relu plus tard (premier plan).
        }
        erreur.textContent = t;
      }
      if (codeErreur(e) === 'auth/account-exists-with-different-credential') {
        // Un compte à mot de passe à l'adresse de ce compte Google, dont Google n'est pas le fournisseur
        // de confiance (§ 2.3) : vers « Se connecter », adresse pré-remplie (continuerGoogle), l'erreur gardée.
        const t = erreur.textContent;
        aller('connecter');
        erreur.textContent = t;
      }
      if (codeErreur(e) === 'auth/email-already-in-use' && ecran === 'creer') {
        // Ce compte existe déjà (§ 2.3) : vers « Se connecter », adresse pré-remplie, l'erreur gardée.
        const t = erreur.textContent;
        aller('connecter');
        erreur.textContent = t;
      }
    } finally {
      occupe = false;
      for (const b of boutons()) b.disabled = false;
      accueil?.occupe?.(false);
    }
  }

  /**
   * Au panneau (dialogue modal), le focus suit l'écran : le bouton activé
   * disparaît avec l'écran d'avant, et le focus retomberait sur body, hors
   * du dialogue. Le premier champ, sinon le titre, sinon le bouton principal ;
   * « Annuler » (de « Créer un compte », de la question posée après Google)
   * ramène au bouton d'où l'on venait, sans ouvrir le clavier.
   */
  function placerFocus(avant: Ecran): void {
    const ouvreur = annule && avant === 'creer' ? 'vers-creer' : ECRANS_QUESTION.has(avant) && fusionDepuis === 'invite' ? 'google' : null;
    const o = ecran === 'invite' && ouvreur ? (boutons().find((b) => b.id === ident(ouvreur)) ?? null) : null;
    const champ = Array.from(contenu.querySelectorAll<HTMLInputElement>('input')).find((i) => !i.hidden && i.getAttribute('hidden') === null && i.getAttribute('readonly') === null);
    const titre = contenu.querySelector<HTMLElement>('h3');
    titre?.setAttribute('tabindex', '-1');
    const principal = Array.from(contenu.querySelectorAll<HTMLButtonElement>('button')).find((b) => !b.className && !b.disabled);
    const cible = o ?? champ ?? titre ?? principal ?? contenu;
    if (cible === contenu) contenu.setAttribute('tabindex', '-1');
    if (typeof cible.focus === 'function') cible.focus();
  }

  function aller(vers: Ecran): void {
    const avant = ecran;
    // Un invité a le formulaire de connexion sur l'écran des entrées ; « connecter » seul reste à une session perdue.
    const auFormulaire = vers === 'connecter' && etat?.etat === 'invite';
    const e = auFormulaire ? 'invite' : vers;
    // Le focus dans l'écran qu'on remplace : il le suivra (au panneau).
    const actif = typeof document !== 'undefined' ? (document.activeElement as Node | null) : null;
    const focusDedans = !!actif && actif !== contenu && [contenu, suite].some((n) => typeof n.contains === 'function' && n.contains(actif));
    ecran = e;
    // Au panneau : « Continuer en invité » sous l'écran des entrées seulement (et tant qu'il charge).
    accueil?.surEcran?.(e === 'invite' || e === 'chargement' || e === 'echec', e === 'echec');
    if (e === 'fini') {
      // Un message à lire (aRetenir) : l'écran « fini » et « Continuer » ; sinon le panneau se ferme.
      if (accueil && aRetenir && message.textContent) {
        texteFini = message.textContent;
        effacerAvis();
      }
      if (!texteFini) {
        contenu.replaceChildren();
        suite.replaceChildren();
        accueil?.fini(sortie());
        return;
      }
    }
    rendre();
    // Pas au premier rendu des entrées (le panneau a posé le focus sur son titre).
    if (accueil && active && avant !== 'chargement' && (avant !== e || focusDedans || auFormulaire)) placerFocus(avant);
  }

  /**
   * La question de fusion (comptes.connecter, comptes.creer) : l'écran
   * « fusion » montré, la réponse rendue au premier choix. « Annuler » ramène
   * au formulaire d'où l'on venait.
   */
  function demander(depuis: Ecran): (q: QuestionFusion) => Promise<ChoixFusion> {
    return (q) =>
      new Promise<ChoixFusion>((ok) => {
        question = q;
        fusionDepuis = depuis;
        repondre = (c) => {
          repondre = null;
          question = null;
          // La réponse donnée : plus de choix à l'écran ; « Connexion… » pendant la suite de l'appel.
          aller(c === 'annuler' ? depuis : 'attente');
          ok(c);
        };
        effacerAvis();
        aller('fusion');
      });
  }

  /**
   * « Continuer avec Google » (invité) ou « Se reconnecter avec Google »
   * (session perdue d'un compte Google) : la fenêtre de Google, puis la
   * question de fusion s'il le faut (D22), comme à la connexion par e-mail.
   * Fenêtre fermée : rien ne s'affiche. Appelé dans le geste (clic) : le
   * navigateur n'ouvre la fenêtre que peu après lui. Dans l'APK, la feuille de
   * Google rend la main dès qu'on la referme : pas d'attente à annoncer.
   */
  function continuerGoogle(depuis: Ecran): void {
    void agir(async (c) => {
      dire(natif() ? T.google_en_cours_apk : T.google_en_cours);
      let posee: QuestionFusion | null = null;
      let r: Awaited<ReturnType<Comptes['google']>>;
      try {
        r = await c.google(
          (q) => ((posee = q), demander(depuis)(q)),
          () => dire(T.connexion_en_cours),
        );
      } catch (e) {
        message.textContent = '';
        // Un compte à mot de passe à cette adresse : le formulaire de connexion la reprendra (agir).
        adresseSaisie = adresseErreur(e) ?? adresseSaisie;
        throw e;
      }
      avisPseudoDit();
      direConnexion([texteGoogle(r, posee), textePseudoDuCompte(r.profil)].filter(Boolean).join(' '), remplir(T.connecte, { adresse: r.adresse }));
      await apres(c);
    });
  }

  /**
   * La ligne de Google quand il n'est pas offert (l'APK sans le plugin du
   * lot 7 : comptes sans jetonGoogle) : qu'il vient. Ailleurs, rien : la ligne « la fenêtre nommera
   * terramemo-geo.firebaseapp.com » est retirée (demande de l'utilisateur, 12/11).
   */
  function aideGoogle(): Node[] {
    return googleOffert ? [] : [creer('p', { class: 'hint', id: ident('google-aide') }, T.google_bientot)];
  }

  /**
   * Le bouton de Google, à son style « filled_black » : le
   * « G » dans un rond blanc à gauche, le texte en blanc sur une pilule sombre
   * (demande de l'utilisateur, 12/11 : « qu'il ressemble plus à Google »).
   */
  function boutonGoogle(id: string, texte: string, faire: () => void): HTMLButtonElement {
    const b = creer('button', { type: 'button', id, class: 'google' },
      creer('span', { class: 'google-g', 'aria-hidden': 'true' }, creer('img', { src: LOGO_GOOGLE, width: '20', height: '20', alt: '' })),
      creer('span', { class: 'google-texte' }, texte));
    b.addEventListener('click', () => faire());
    return b;
  }

  /** Déconnexion (§ 3.4) : faite, ou l'écran de ce qui n'est pas parti. */
  async function deconnecter(c: Comptes, quandMeme = false): Promise<void> {
    let r: ResultatDeconnexion;
    try {
      r = await c.deconnecter({ quandMeme });
    } catch (e) {
      // Déconnecté, mais l'appareil n'est pas vidé : il le sera au prochain démarrage.
      montrerErreur(e);
      const t = erreur.textContent;
      await apres(c);
      erreur.textContent = t;
      return;
    }
    if (!r.fait) {
      reste = r;
      aller('deconnexion');
      return;
    }
    reste = null;
    dire(quandMeme ? T.deconnecte_quand_meme : T.deconnecte);
    await apres(c);
  }

  /**
   * La confirmation d'une suppression (§ 7.1) : « supprimer » à écrire, et le
   * mot de passe d'un compte `password` (réauthentification, ou reconnexion
   * d'une session perdue en route : `motDePasse`) ; pour Google connecté, la
   * fenêtre de Google. Un compte qui a les deux : le mot de passe facultatif,
   * Google sans lui. `annuler` : le bouton à côté (« Annuler » vers le
   * compte, « Annuler la suppression » d'une reprise), ou aucun.
   */
  function formulaireSuppression(adresse: string | null, fournisseurs: readonly string[], motDePasse: boolean, google: boolean, texte: string, annuler: HTMLButtonElement | null): Node[] {
    const mdpDemande = motDePasse && fournisseurs.includes('password');
    const deuxMoyens = mdpDemande && fournisseurs.includes('google.com') && googleOffert;
    const mot = champ(ident('supprimer-mot'), T.supprimer_mot, { type: 'text', name: 'confirmation', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', required: '' });
    const mdp = mdpDemande ? champMdp(ident('supprimer-mdp'), T.mdp, 'current-password') : null;
    // L'identifiant du compte, caché : le gestionnaire de mots de passe propose le bon.
    const nom = creer('input', { type: 'email', name: 'email', autocomplete: 'username', hidden: '', readonly: '', tabindex: '-1', 'aria-hidden': 'true' });
    nom.value = adresse ?? '';
    const envoyer = () => {
      if (mot.input.value.trim().toLocaleLowerCase('fr') !== MOT_SUPPRESSION) {
        erreur.textContent = textesErreurs['terramemo/suppression-mot'];
        return;
      }
      void agir(async (c) => {
        dire(T.suppression_en_cours);
        try {
          await c.supprimer({ mot: mot.input.value, ...(mdp ? { mdp: mdp.input.value } : {}) });
        } catch (err) {
          // Coupée en route : l'écran de l'état d'après (reprise, reconnexion, compte si le drapeau
          // est levé), l'erreur gardée ; le même état garde l'écran (mot de passe faux).
          message.textContent = '';
          const e = await c.etat().catch(() => null);
          if (e && JSON.stringify(e) !== JSON.stringify(etat)) {
            etat = e;
            aller(ecranDe(e));
          }
          throw err;
        }
        dire(T.supprime);
        await apres(c);
      });
    };
    return [
      formulaire(
        ident('form-supprimer'),
        envoyer,
        ...(mdp ? [nom] : []),
        mot.label,
        ...(mdp ? [mdp.label] : []),
        ...(google && !mdpDemande && fournisseurs.includes('google.com') ? [creer('p', { class: 'hint', id: ident('supprimer-google') }, T.supprimer_google)] : []),
        ...(deuxMoyens ? [creer('p', { class: 'hint', id: ident('supprimer-google') }, T.supprimer_google_ou_mdp)] : []),
        creer('div', { class: 'compte-actions' }, bouton(ident('supprimer-ok'), texte, envoyer, 'danger', 'submit'), ...(annuler ? [annuler] : [])),
      ),
    ];
  }

  /**
   * L'export (§ 7.2), hors de agir() : « Exporter d'abord » se touche pendant
   * la question de fusion, quand la connexion est encore en cours. Ce qui
   * efface l'appareil (avantEffacement) attend qu'il ait fini.
   */
  function exporterIci(): Promise<void> {
    if (!o.exporter) return Promise.resolve();
    if (exportEnCours) return exportEnCours;
    const exporter = o.exporter;
    erreur.textContent = '';
    dire(T.export_en_cours);
    exportEnCours = (async () => {
      try {
        const f = await exporter();
        (o.telecharger ?? telecharger)(f.nom, f.contenu);
        dire([remplir(T.exporte, { nom: f.nom }), f.complet === false ? T.exporte_partiel : ''].filter(Boolean).join(' '));
      } catch (e) {
        message.textContent = '';
        montrerErreur(e);
      } finally {
        exportEnCours = null;
      }
    })();
    return exportEnCours;
  }

  /** Avant d'effacer l'appareil : un export lancé (« Exporter d'abord ») finit d'abord, sur le journal entier. */
  async function avantEffacement(): Promise<void> {
    if (exportEnCours) await exportEnCours;
  }

  /**
   * « Exporter mes données » sur le site ; dans l'APK, le renvoi au site
   * (D26 a). `dabord` : « Exporter d'abord », avant ce qui efface, sur le site
   * seulement. Rien sans export branché.
   */
  function exportDe(id: string, sorte: 'secondaire' | 'lien', dabord = false): Node[] {
    if (!o.exporter) return [];
    // Dans l'APK, le renvoi au site ne vaut que pour un compte, qui y a tout en ligne : le journal d'un
    // invité ou d'une session perdue n'est que dans l'appli (D26 a).
    if (natif()) return dabord || ecran !== 'compte' ? [] : [creer('p', { class: 'hint', id: `${id}-site` }, T.exporter_site)];
    return [bouton(id, dabord ? T.exporter_dabord : T.exporter, () => void exporterIci(), sorte)];
  }

  function rendre(): void {
    rendreSynchro();
    contenu.replaceChildren(...ecranCourant());
    suite.replaceChildren(...(ecran === 'invite' ? autresEntrees() : []));
    suite.hidden = ecran !== 'invite';
  }

  /** La ligne de la synchro : l'état d'un compte sur son écran ; ailleurs, seulement « Synchro coupée ». */
  function rendreSynchro(): void {
    const e = ecran === 'compte' ? synchroLue : null;
    if (!e) {
      synchro.hidden = !synchroCoupee();
      synchro.replaceChildren(T.synchro_coupee);
      return;
    }
    synchro.hidden = false;
    const attendVerification = !COMPTES_OUVERTS && etat?.etat === 'compte' && !etat.verifiee && etat.fournisseurs.includes('password');
    synchro.replaceChildren(texteSynchro({ ...e, coupee: e.coupee || synchroCoupee() }, attendVerification));
    if (e.refusees && !e.coupee) synchro.append(' · ', bouton(ident('synchro-reessayer'), T.synchro_reessayer, () => void reessayer(), 'lien'));
  }

  async function lireSynchro(): Promise<void> {
    if (etat?.etat !== 'compte' || !o.envoi) {
      synchroLue = null;
      return;
    }
    try {
      const e = await o.envoi();
      if (!abonneEnvoi) {
        abonneEnvoi = true;
        // Après chaque passe (clôture d'une séance, retour du réseau) : la ligne suit.
        e.surPasse(() => {
          if (active) void lireSynchro().then(rendreSynchro);
        });
      }
      synchroLue = etat?.etat === 'compte' ? await e.etat(etat.uid) : null;
    } catch {
      synchroLue = null;
    }
  }

  /** « Réessayer » : les lots refusés relancés, puis la ligne relue. */
  async function reessayer(): Promise<void> {
    if (!o.envoi) return;
    try {
      await (await o.envoi()).declencher('reessayer');
    } catch (e) {
      montrerErreur(e);
    }
    await lireSynchro();
    rendreSynchro();
  }

  /** Le formulaire de connexion (adresse, mot de passe, « Se connecter », et `annuler` à côté) et « Mot de passe oublié ? ». */
  function formulaireConnexion(annuler: HTMLButtonElement | null): { form: HTMLFormElement; oubli: HTMLButtonElement; adresse: HTMLInputElement } {
    const a = champAdresse(adresseSaisie);
    const m = champMdp(ident('mdp'), T.mdp, 'current-password');
    const envoyer = () => {
      adresseSaisie = a.input.value;
      void agir(async (c) => {
        effacerAvis();
        let posee: QuestionFusion | null = null;
        const r = await c.connecter(a.input.value, m.input.value, (q) => ((posee = q), demander('connecter')(q)));
        avisPseudoDit();
        direConnexion([texteConnexion(r, posee), textePseudoDuCompte(r.profil)].filter(Boolean).join(' '), remplir(T.connecte, { adresse: r.adresse }));
        await apres(c);
      });
    };
    const oubli = bouton(ident('oubli'), T.oubli, () => {
      adresseSaisie = a.input.value;
      void agir(async (c) => {
        await c.oublier(a.input.value);
        dire(T.oubli_envoye);
      });
    }, 'lien');
    const actions = creer('div', { class: 'compte-actions' }, bouton(ident('connecter-ok'), T.connecter_bouton, envoyer, 'principal', 'submit'), ...(annuler ? [annuler] : []));
    return { form: formulaire(ident('form-connecter'), envoyer, a.label, m.label, actions), oubli, adresse: a.input };
  }

  /**
   * Sous le formulaire d'un invité : « ou », Google (ni mot de passe, ni e-mail
   * à envoyer) ; au panneau, « Continuer en invité » suit
   * (src/vues/accueil.ts).
   */
  function autresEntrees(): Node[] {
    const google = googleOffert ? boutonGoogle(ident('google'), T.google, () => continuerGoogle('invite')) : null;
    // Au panneau, le SDK au premier signe d'intérêt pour Google : la fenêtre s'ouvre ainsi dans le geste.
    if (google && accueil?.prechauffer) for (const ev of ['pointerenter', 'pointerdown', 'focus']) google.addEventListener(ev, () => accueil.prechauffer?.());
    return [
      ...(google || accueil ? [creer('p', { class: 'compte-ou', 'aria-hidden': 'true' }, T.ou)] : []),
      ...(google ? [creer('div', { class: 'compte-actions' }, google)] : []),
      ...aideGoogle(),
      // Un invité exporte aussi son journal (§ 7.2), sans « compte » ; pas au panneau de la première ouverture.
      ...(accueil ? [] : [creer('div', { class: 'compte-liens' }, ...exportDe(ident('exporter'), 'lien'))]),
    ];
  }

  function ecranCourant(): Node[] {
    switch (ecran) {
      case 'chargement':
        return [creer('p', { class: 'hint' }, T.chargement)];
      case 'echec':
        return [creer('p', { class: 'hint' }, T.chargement_echec), creer('div', { class: 'essai-actions' }, bouton(ident('recharger'), T.reessayer, () => void rafraichir(), 'principal'))];
      case 'invite': {
        // L'adresse et le mot de passe tout de suite, « Mot de passe oublié ? » et « Créer un compte » côte à côte
        // dessous (demande de l'utilisateur, 30/12), puis les autres entrées (autresEntrees).
        const f = formulaireConnexion(null);
        // Au panneau, le SDK au premier signe d'intérêt pour un compte.
        if (accueil?.prechauffer) for (const ev of ['focusin', 'pointerdown']) f.form.addEventListener(ev, () => accueil.prechauffer?.());
        const versCreer = bouton(ident('vers-creer'), T.creer, () => {
          adresseSaisie = f.adresse.value;
          effacerAvis();
          accueil?.prechauffer?.();
          aller('creer');
        }, 'lien');
        return [...(accueil ? [] : [creer('p', { class: 'hint' }, T.invite)]), f.form, creer('div', { class: 'compte-liens compte-liens-connexion' }, f.oubli, versCreer)];
      }
      case 'creer': {
        const a = champAdresse(adresseSaisie);
        const m = champMdp(ident('mdp'), T.mdp, 'new-password');
        const envoyer = () => {
          adresseSaisie = a.input.value;
          void agir(async (c) => {
            const r = await c.creer(a.input.value, m.input.value, demander('creer'));
            avisPseudoDit();
            const fusion = r.fusion === 'efface' ? T.cree_efface : '';
            // Au panneau, pas de « Renvoyer » ci-dessous : il est dans ⚙ › Compte.
            const sansEmail = accueil ? T.cree_sans_email_panneau : T.cree_sans_email;
            direConnexion([r.verification ? remplir(T.cree, { adresse: r.adresse }) : sansEmail, fusion, textePseudoDuCompte(r.profil)].filter(Boolean).join(' '), null);
            await apres(c);
          });
        };
        return [
          creer('h3', {}, T.titre_creer),
          formulaire(
            ident('form-creer'),
            envoyer,
            a.label,
            m.label,
            creer(
              'div',
              { class: 'compte-actions' },
              bouton(ident('creer-ok'), T.creer_bouton, envoyer, 'principal', 'submit'),
              bouton(ident('annuler'), T.annuler, () => annuler()),
            ),
          ),
          // La politique de confidentialité, avant de créer le compte (§ 3.2, § 7.3) : la vue #confidentialite,
          // d'où « Retour » ramène au formulaire, saisie gardée.
          creer('p', { class: 'hint compte-politique', id: ident('politique') }, creer('a', { href: '#confidentialite', id: ident('lien-politique') }, T.politique_lien)),
          bouton(ident('deja'), T.deja_compte, () => {
            adresseSaisie = a.input.value;
            effacerAvis();
            aller('connecter');
          }, 'lien'),
        ];
      }
      case 'connecter': {
        // D'une session perdue seulement (aller) : un invité a ce formulaire sur l'écran des entrées.
        const f = formulaireConnexion(bouton(ident('annuler'), T.annuler, () => annuler()));
        return [
          creer('h3', {}, T.titre_connecter),
          f.form,
          creer(
            'div',
            { class: 'compte-liens' },
            f.oubli,
            bouton(ident('vers-creer'), T.pas_de_compte, () => {
              adresseSaisie = f.adresse.value;
              effacerAvis();
              aller('creer');
            }, 'lien'),
          ),
        ];
      }
      case 'compte': {
        const e = etat?.etat === 'compte' ? etat : null;
        if (!e) return [];
        const motDePasse = e.fournisseurs.includes('password');
        const nom = motDePasse ? (e.adresse ?? '') : remplir(T.compte_google, { adresse: e.adresse ?? '' });
        const lignes: Node[] = [creer('p', { class: 'compte-adresse', id: ident('adresse-connectee') }, nom)];
        // Le pseudo du compte (§ 3.2) : celui du profil, recopié sur l'appareil.
        const pseudo = lirePseudo();
        const pris = pseudoPris();
        lignes.push(
          creer(
            'p',
            { class: 'hint', id: ident('pseudo-actuel') },
            `${pseudo ? remplir(T.pseudo, { pseudo }) : pris ? remplir(T.pseudo_pris, { pseudo: pris }) : T.pseudo_aucun} · `,
            bouton(ident('vers-pseudo'), pseudo ? T.pseudo_changer : T.pseudo_choisir, () => {
              effacerAvis();
              aller('pseudo');
            }, 'lien'),
          ),
        );
        if (!e.verifiee && motDePasse)
          lignes.push(
            creer(
              'p',
              { class: 'hint', id: ident('non-verifiee') },
              `${T.non_verifiee} · `,
              bouton(ident('renvoyer'), T.renvoyer, () =>
                void agir(async (c) => {
                  const r = await c.renvoyer();
                  dire(remplir(T.renvoye, { adresse: r.adresse }));
                }), 'lien'),
            ),
          );
        // Une suppression lancée depuis un autre appareil (pierre tombale lue, § 7.1).
        if (e.supprime) lignes.push(creer('p', { class: 'hint', id: ident('en-suppression') }, T.en_suppression));
        lignes.push(
          creer(
            'div',
            { class: 'compte-actions' },
            ...exportDe(ident('exporter'), 'secondaire'),
            ...(motDePasse ? [bouton(ident('vers-mdp'), T.changer_mdp, () => {
              effacerAvis();
              aller('mdp');
            })] : []),
            bouton(ident('deconnecter'), T.se_deconnecter, () => void agir((c) => deconnecter(c))),
          ),
          // En bas, à part (§ 3.2).
          creer(
            'div',
            { class: 'compte-actions compte-separe' },
            bouton(ident('vers-supprimer'), T.supprimer_lien, () =>
              void agir(async (c) => {
                effacerAvis();
                // Le pseudo de la demande (celui du profil en ligne), montré avant la confirmation.
                pseudoSuppression = await c.pseudoDemande();
                aller('supprimer');
              }), 'danger'),
          ),
        );
        return lignes;
      }
      case 'supprimer': {
        const e = etat?.etat === 'compte' ? etat : null;
        if (!e) return [];
        return [
          creer('h3', {}, T.titre_supprimer),
          creer('p', { id: ident('supprimer-texte') }, T.supprimer_texte),
          // D27 b, avant la confirmation : les places du pseudo.
          creer('p', { id: ident('supprimer-classement') }, texteClassementSuppression(pseudoSuppression)),
          ...formulaireSuppression(e.adresse, e.fournisseurs, true, true, T.supprimer_bouton, bouton(ident('annuler'), T.annuler, () => annuler())),
        ];
      }
      case 'suppression': {
        const e = etat?.etat === 'suppression' ? etat : null;
        if (!e) return [];
        const titre = creer('p', { id: ident('suppression-inachevee') }, T.suppression_inachevee);
        // Compte connecté : la reprise depuis la réauthentification, ou « Annuler la suppression »
        // tant que la pierre tombale n'est pas posée.
        if (e.connecte)
          return [
            titre,
            ...formulaireSuppression(e.adresse, e.fournisseurs, true, true, T.suppression_reprendre, bouton(ident('suppression-annuler'), T.suppression_annuler, () =>
              void agir(async (c) => {
                await c.annulerSuppression();
                dire(T.suppression_annulee);
                await apres(c);
              }))),
          ];
        // deleteUser a abouti ici : il reste à vider l'appareil, sans mot de passe.
        if (e.horsAuth)
          return [titre, creer('p', { class: 'hint', id: ident('suppression-appareil') }, T.suppression_appareil), ...formulaireSuppression(e.adresse, e.fournisseurs, false, false, T.suppression_reprendre, null)];
        // Session perdue en route : rien ne dit que le compte est parti. Se reconnecter pour finir ;
        // « Vider cet appareil » en dernier recours, sans rien promettre du compte.
        return [
          titre,
          creer(
            'p',
            { class: 'hint', id: ident('suppression-reconnecter') },
            e.fournisseurs.includes('password')
              ? T.suppression_reconnecter
              : e.fournisseurs.includes('google.com') && googleOffert
                ? remplir(T.suppression_reconnecter_google, { adresse: e.adresse ?? '' })
                : T.suppression_reconnecter_site,
          ),
          ...formulaireSuppression(e.adresse, e.fournisseurs, true, false, T.suppression_reprendre, null),
          ...(e.fournisseurs.includes('password') && e.adresse
            ? [creer('div', { class: 'compte-liens' }, bouton(ident('oubli'), T.oubli, () =>
                void agir(async (c) => {
                  await c.oublier(e.adresse ?? '');
                  dire(T.oubli_envoye);
                }), 'lien'))]
            : []),
          creer(
            'div',
            { class: 'compte-actions compte-separe' },
            creer('p', { class: 'hint', id: ident('suppression-vider-aide') }, T.suppression_vider_aide),
            bouton(ident('suppression-vider'), T.effacer_appareil, () =>
              void agir(async (c) => {
                await c.abandonnerSuppression();
                dire(T.suppression_videe);
                await apres(c);
              }), 'danger'),
          ),
        ];
      }
      case 'mdp': {
        const e = etat?.etat === 'compte' ? etat : null;
        // L'identifiant du compte, caché : le gestionnaire de mots de passe met à jour le bon.
        const nom = creer('input', { type: 'email', name: 'email', autocomplete: 'username', hidden: '', readonly: '', tabindex: '-1', 'aria-hidden': 'true' });
        nom.value = e?.adresse ?? '';
        const ancien = champMdp(ident('mdp-actuel'), T.mdp_actuel, 'current-password');
        const nouveau = champMdp(ident('mdp-nouveau'), T.mdp_nouveau, 'new-password');
        const envoyer = () =>
          void agir(async (c) => {
            await c.changerMotDePasse(ancien.input.value, nouveau.input.value);
            dire(T.mdp_change);
            await apres(c);
          });
        return [
          creer('h3', {}, T.titre_mdp),
          formulaire(
            ident('form-mdp'),
            envoyer,
            nom,
            ancien.label,
            nouveau.label,
            creer(
              'div',
              { class: 'compte-actions' },
              bouton(ident('mdp-ok'), T.changer_bouton, envoyer, 'principal', 'submit'),
              bouton(ident('annuler'), T.annuler, () => annuler()),
            ),
          ),
        ];
      }
      case 'pseudo': {
        const pris = pseudoPris();
        const p = champPseudo({
          id: ident('pseudo'),
          libelle: T.pseudo_libelle,
          aide: pris ? remplir(T.pseudo_pris, { pseudo: pris }) : T.pseudo_aide,
          valeur: lirePseudo() ?? pris ?? '',
          erreur,
          entree: 'done',
        });
        const envoyer = () => {
          const v = p.valider();
          if (!v) return;
          void agir(async (c) => {
            const r = await c.changerPseudo(v);
            // Au panneau, le pseudo choisi ferme le panneau sans rien de plus à lire (le message de la connexion était au-dessus).
            if (accueil) effacerAvis();
            else dire(profilAJour(r) ? remplir(T.pseudo_change, { pseudo: v }) : T.pseudo_garde);
            await apres(c);
          });
        };
        return [
          creer('h3', {}, T.titre_pseudo),
          formulaire(
            ident('form-pseudo'),
            envoyer,
            p.bloc,
            creer(
              'div',
              { class: 'compte-actions' },
              bouton(ident('pseudo-ok'), T.pseudo_bouton, envoyer, 'principal', 'submit'),
              // Au panneau, le compte est connecté : « Plus tard » mène à la carte (le pseudo se choisit ensuite dans ⚙ › Compte).
              accueil
                ? bouton(ident('pseudo-plus-tard'), T.pseudo_plus_tard, () => {
                    effacerAvis();
                    aller('fini');
                  })
                : bouton(ident('annuler'), T.annuler, () => annuler()),
            ),
          ),
        ];
      }
      case 'fini': {
        // Au panneau : ce que la connexion a fait (aRetenir), lu avant la fermeture.
        if (!texteFini) return [];
        const continuer = bouton(ident('continuer'), T.continuer, () => {
          texteFini = '';
          accueil?.fini(sortie());
        }, 'principal');
        continuer.setAttribute('aria-describedby', ident('fini'));
        return [creer('p', { id: ident('fini') }, texteFini), creer('div', { class: 'compte-actions' }, continuer)];
      }
      case 'perdue': {
        // Un compte Google seul se reconnecte par Google ; un compte à mot de passe (Google en plus
        // ou non), par son adresse d'abord. Google en second aussi pour une adresse Gmail : Google a pu
        // y prendre la place du mot de passe depuis un autre appareil, sans que celui-ci l'ait vu.
        const f = etat?.etat === 'perdue' ? etat.fournisseurs : [];
        const parGoogle = f.includes('google.com') && !f.includes('password');
        const googleAussi = f.includes('google.com') || (etat?.etat === 'perdue' && adresseGmail(etat.adresse));
        // Au panneau, son accroche dit déjà « Session expirée : reconnecte-toi. » : ici, les séances seules.
        const ligne = accueil ? (seancesPerdue ? textePerduePanneau(seancesPerdue) : null) : textePerdue(seancesPerdue);
        return [
          ...(ligne ? [creer('p', { id: ident('perdue') }, ligne)] : []),
          creer(
            'div',
            { class: 'compte-actions' },
            ...(parGoogle
              ? []
              : [
                  bouton(ident('reconnecter'), T.se_reconnecter, () => {
                    adresseSaisie = etat?.etat === 'perdue' ? (etat.adresse ?? '') : adresseSaisie;
                    effacerAvis();
                    aller('connecter');
                  }, 'principal'),
                ]),
            ...(googleAussi && googleOffert ? [boutonGoogle(ident('google'), T.google_reconnecter, () => continuerGoogle('perdue'))] : []),
            bouton(ident('sans-compte'), T.continuer_sans, () => {
              effacerAvis();
              aller('sans-compte');
            }),
          ),
          // Dans l'APK sans le plugin (lot 7) : un compte Google ne s'y reconnecte pas encore.
          ...(parGoogle ? aideGoogle() : []),
          // Au panneau, pas d'export (« Exporter d'abord » reste à la confirmation de l'effacement), et
          // « Effacer cet appareil » en petit : un lien, sa confirmation en style danger.
          ...(accueil ? [] : [creer('div', { class: 'compte-liens' }, ...exportDe(ident('exporter'), 'lien'))]),
          creer(
            'div',
            { class: accueil ? 'compte-liens' : 'compte-actions compte-separe' },
            bouton(ident('effacer'), T.effacer_appareil, () =>
              void agir(async (c) => {
                effacerAvis();
                aEffacer = await c.reponsesAppareil();
                aller('effacer');
              }), accueil ? 'lien' : 'danger'),
          ),
        ];
      }
      case 'effacer':
        return [
          creer('h3', {}, T.effacer_appareil),
          creer('p', { id: ident('effacer-texte') }, aEffacer ? remplir(T.effacer_confirmer, { detail: detailProgres(aEffacer, 0) }) : T.effacer_confirmer_vide),
          creer(
            'div',
            { class: 'compte-actions' },
            ...exportDe(ident('exporter-dabord'), 'secondaire', true),
            bouton(ident('effacer-ok'), T.effacer_bouton, () =>
              void agir(async (c) => {
                await avantEffacement();
                await c.effacerAppareil();
                dire(T.efface);
                await apres(c);
              }), 'danger'),
            bouton(ident('annuler'), T.annuler, () => aller('perdue')),
          ),
        ];
      case 'attente':
        return [creer('p', { class: 'hint', id: ident('attente') }, T.connexion_en_cours)];
      case 'fusion': {
        const q = question;
        if (!q) return [];
        return [
          creer('h3', {}, T.titre_fusion),
          creer('p', { id: ident('fusion-question') }, texteQuestion(q)),
          creer(
            'div',
            { class: 'compte-actions' },
            bouton(ident('fusion-ajouter'), T.fusion_ajouter, () => repondre?.('ajouter'), 'principal'),
            bouton(ident('fusion-ne-pas'), T.fusion_ne_pas, () => aller('fusion-confirmer'), 'danger'),
            bouton(ident('fusion-annuler'), T.annuler, () => repondre?.('annuler')),
          ),
        ];
      }
      case 'fusion-confirmer': {
        const q = question;
        if (!q) return [];
        return [
          creer('h3', {}, T.fusion_ne_pas),
          creer('p', { id: ident('fusion-confirmer') }, remplir(T.fusion_confirmer, { detail: detailProgres(q.reponses, q.records) })),
          creer(
            'div',
            { class: 'compte-actions' },
            // Sur le site, l'export avant l'effacement (§ 2.3, § 7.2).
            ...exportDe(ident('exporter-dabord'), 'secondaire', true),
            bouton(ident('fusion-effacer'), T.fusion_effacer, () => {
              // Un export en cours finit d'abord : la réponse efface le journal.
              const r = repondre;
              if (!exportEnCours) return r?.('effacer');
              for (const b of boutons()) b.disabled = true;
              void avantEffacement().then(() => r?.('effacer'));
            }, 'danger'),
            bouton(ident('fusion-retour'), T.fusion_retour, () => aller('fusion')),
          ),
        ];
      }
      case 'deconnexion': {
        const r = reste;
        if (!r) return [];
        return [
          creer('h3', {}, T.titre_deconnexion),
          ...textesDeconnexion(r).map((t, i) => creer('p', { class: 'compte-deconnexion-reste', id: ident(`deconnexion-${i}`) }, t)),
          creer(
            'div',
            { class: 'compte-actions' },
            bouton(ident('deconnexion-reessayer'), T.deconnexion_reessayer, () => void agir((c) => deconnecter(c)), 'principal'),
            // Sur le site, l'export de ce qui serait perdu (§ 3.4, étape 2).
            ...exportDe(ident('exporter-dabord'), 'secondaire', true),
            bouton(ident('deconnexion-quand-meme'), T.deconnexion_quand_meme, () =>
              void agir(async (c) => {
                await avantEffacement();
                await deconnecter(c, true);
              }), 'danger'),
            bouton(ident('annuler'), T.annuler, () => {
              reste = null;
              aller('compte');
            }),
          ),
        ];
      }
      case 'sans-compte':
        return [
          creer('p', {}, T.continuer_sans_confirmer),
          creer(
            'div',
            { class: 'compte-actions' },
            bouton(ident('sans-compte-ok'), T.continuer_sans_bouton, () =>
              void agir(async (c) => {
                await c.continuerSansCompte();
                dire(T.sans_compte);
                await apres(c);
              }), 'principal'),
            bouton(ident('annuler'), T.annuler, () => aller('perdue')),
          ),
        ];
    }
  }

  /**
   * L'écran de l'état du compte (formulaire refermé). Au panneau, un compte
   * n'a pas d'écran à lui : son pseudo s'il n'en a pas, puis la fin (le
   * panneau se ferme) ; une session perdue ou une suppression, que le panneau
   * ne voit pas d'ordinaire (une autre page), se règlent dans ⚙ › Compte.
   */
  function ecranDe(e: EtatCompte): Ecran {
    // Le panneau d'une session perdue : son écran tant qu'elle l'est ; devenue invitée, la fin. Une suppression
    // inachevée relue ici (lancée depuis un autre onglet) : son écran, qui la finit ou l'abandonne (puis la fin en
    // invité, ou le compte), plutôt qu'une fermeture en compte qui la laisserait en plan.
    if (accueil?.perdue && (e.etat === 'perdue' || e.etat === 'suppression')) return e.etat;
    if (accueil && (e.etat !== 'invite' || accueil.perdue)) return e.etat === 'compte' && !lirePseudo() ? 'pseudo' : 'fini';
    return e.etat === 'compte' ? 'compte' : e.etat === 'perdue' ? 'perdue' : e.etat === 'suppression' ? 'suppression' : 'invite';
  }

  function annuler(): void {
    effacerAvis();
    annule = true;
    aller(etat ? ecranDe(etat) : 'chargement');
    annule = false;
  }

  /** La sortie du panneau à l'écran « fini » : en compte, ou en invité (session perdue réglée sans compte). */
  const sortie = (): 'compte' | 'invite' => (etat?.etat === 'invite' ? 'invite' : 'compte');

  /** Après une action réussie : l'état relu, son écran montré. */
  async function apres(c: Comptes): Promise<void> {
    etat = await c.etat();
    // L'action a abouti : l'adresse ne reste pas dans le formulaire d'un invité (déconnexion, suppression).
    adresseSaisie = '';
    await lirePerdue();
    await lireSynchro();
    aller(ecranDe(etat));
  }

  /** Les séances pas encore acceptées du dernier compte (sans réseau : le journal et les lots de l'appareil). */
  async function lirePerdue(): Promise<void> {
    if (etat?.etat !== 'perdue' || !o.envoi) return;
    try {
      seancesPerdue = (await (await o.envoi()).compter(etat.uid)).nonEnvoyees;
    } catch {
      seancesPerdue = null;
    }
  }

  /**
   * Au panneau, à l'ouverture : l'écran des entrées, sans rien demander à
   * Firebase (ni etat() ni SDK, D9 b : l'appareil n'a pas de session, sinon
   * le panneau ne vient pas). Pas d'abonnement aux changements : après une
   * connexion, apres() mène au pseudo ou à la fin, jamais à l'écran du compte.
   */
  async function ouvrirAccueil(): Promise<void> {
    if (etat) return aller(ecran);
    aller('chargement');
    try {
      const c = await o.comptes();
      googleOffert = c.googleOffert();
      // Session perdue : l'état relu (Firebase est chargé : c'est lui qui l'a sue), et les séances qui attendent.
      if (accueil?.perdue) {
        etat = await c.etat();
        await lirePerdue();
        return aller(ecranDe(etat));
      }
    } catch (e) {
      montrerErreur(e);
      return aller('echec');
    }
    etat = { etat: 'invite', anonyme: false };
    aller('invite');
  }

  /** L'état relu (ouverture, retour au premier plan, session perdue en cours de route). */
  async function rafraichir(): Promise<void> {
    if (occupe) return;
    if (accueil) return ouvrirAccueil();
    if (!etat) aller('chargement');
    try {
      const c = await o.comptes();
      googleOffert = c.googleOffert();
      if (!abonne) {
        abonne = true;
        c.surChangement(() => {
          if (active && !occupe) void rafraichir();
        });
      }
      const avant = etat?.etat;
      const avantSuppression = etat?.etat === 'suppression' ? JSON.stringify(etat) : null;
      etat = await c.etat();
      await lirePerdue();
      await lireSynchro();
      // Un pseudo remplacé par celui du compte à une ouverture de l'appli, que personne n'a lu : dit ici, une fois.
      const ancien = etat.etat === 'compte' && !message.textContent ? prendreAvisPseudo(stockageDeLaPage()) : null;
      if (ancien) dire(remplir(T.pseudo_du_compte, { pseudo: lirePseudo() ?? '' }));
      // Un pseudo changé hors ligne, déjà pris (#9) : le compte garde celui d'avant. Dit une fois aussi.
      const garde = etat.etat === 'compte' && !message.textContent ? lirePseudo() : null;
      const refuse = garde && lirePseudoPris(stockageDeLaPage());
      if (garde && refuse) {
        oublierPseudoPris(stockageDeLaPage());
        dire(remplir(T.pseudo_pris_garde, { pseudo: refuse, garde }));
      }
      // Un formulaire ouvert reste tel quel, saisie comprise (retour d'une autre appli), sauf
      // si l'état a changé sous lui.
      const formulaireOuvert = ECRANS_GARDES.has(ecran);
      // Une reprise de suppression dont la session vient de se perdre (ou de revenir) : son écran change.
      const suppressionChangee = avantSuppression !== null && avantSuppression !== JSON.stringify(etat);
      if (!formulaireOuvert || avant !== etat.etat || suppressionChangee) aller(ecranDe(etat));
      else rendreSynchro();
    } catch (e) {
      montrerErreur(e);
      if (!etat) aller('echec');
    }
  }

  const premierPlan = () => {
    if (active && (typeof document.visibilityState !== 'string' || document.visibilityState === 'visible')) void rafraichir();
  };

  return {
    contenu,
    message,
    erreur,
    suite,
    synchro,
    retour() {
      // La question D22 est posée pendant l'action (connexion en cours) : elle d'abord.
      if (ecran === 'fusion') repondre?.('annuler');
      else if (ecran === 'fusion-confirmer') aller('fusion');
      else if (occupe) return true;
      else if (ecran === 'connecter' || ecran === 'creer') annuler();
      // Session perdue au panneau : les confirmations ramènent à son écran, comme leur « Annuler ».
      else if (ecran === 'sans-compte' || ecran === 'effacer') aller('perdue');
      else return false;
      return true;
    },
    activer() {
      active = true;
      effacerAvis();
      // Au panneau, rien à relire au retour au premier plan : il n'a pas d'écran de compte.
      if (!accueil) document.addEventListener('visibilitychange', premierPlan);
      void rafraichir();
    },
    desactiver() {
      // La vue quittée pendant la question de fusion : « Annuler » (le compte n'est pas pris, et
      // l'appel des comptes ne reste pas suspendu).
      repondre?.('annuler');
      // Les nombres de ces écrans vieillissent (une séance jouée, un envoi fait) : à la réouverture,
      // l'écran du compte, et ils seront recomptés.
      if (ecran === 'deconnexion' || ecran === 'effacer') {
        reste = null;
        aEffacer = null;
        ecran = etat ? ecranDe(etat) : 'chargement';
      }
      active = false;
      document.removeEventListener('visibilitychange', premierPlan);
    },
  };
}
