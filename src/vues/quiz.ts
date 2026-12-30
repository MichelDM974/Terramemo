// Vue du quiz général (étude J2 § 9.3 ; décision « Quiz général », barème du
// 12/11 ; lot 4b) : 20 questions tirées à parts égales dans les sujets livrés
// (src/quiz/tirage.ts), à 4 choix ou au toucher selon la difficulté, chacune
// avec son délai. Une barre : la consigne (le rendu du sujet, sujets.ts), le
// compte « 7 / 20 · 5 justes », la jauge (jauge.ts), la grille 2 × 2 des choix
// (cachée pour un toucher), la rétroaction et « Abandonner ».
// - QCM : la zone s'allume (allumerZone, nommer.ts), la carte centrée sur
//   elle puis zoomée lentement (décision « Zone allumée montrée par un zoom
//   lent »), le temps courant pendant le zoom ; un toucher de la carte est
//   ignoré. Au facile, l'énoncé nomme le pays (D49 d : « Quelle est la
//   capitale du Japon ? »), la zone n'est qu'une aide.
// - Toucher : la vue du monde est remise avant la question (sinon la vue
//   laissée par un QCM montrerait la réponse).
// - Après chaque réponse : juste ou faux, la bonne réponse en vert ; juste,
//   une pause puis la suivante ; fausse ou sans réponse, la correction reste
//   jusqu'au toucher (suite.ts, comme au Chrono).
// Images (décision « Images d'une épreuve ») : la partie attend au départ que
// toutes ses images (drapeaux des énoncés et des choix) soient chargées et
// décodées, « Chargement des drapeaux… n / N » au-delà de CHARGEMENT_VU_MS,
// « Réessayer » si l'une échoue, sans délai maximal ; l'attente de 3 s par
// question reste en filet. Fin (D55 a) : la partie compte dès que sa première
// question est montrée ; un abandon (« Abandonner », ou la vue quittée) publie
// le score acquis, les questions sans réponse valant 0 et tout leur délai ;
// abandonnée pendant le chargement, elle ne compte pas. Bilan : « 17/20 ·
// 85 % », le temps, le détail par sujet (« Capitales 4/5 »), les records de
// la difficulté (de toujours, de la semaine), son classement (hors du
// général), les ratés ; « Rejouer » (un nouveau tirage), « Autre difficulté »,
// la « × ». Les réponses n'entrent pas dans la mémoire (D51), comme celles
// des épreuves. Une page fermée en pleine partie (rechargée, onglet fermé,
// appli tuée) n'a pas de bilan : la partie en cours, gardée dans le stockage
// dès sa première question montrée, s'enregistre au démarrage suivant comme
// un abandon (reprendrePartieInterrompue), sinon recharger la page
// relancerait un tirage sans rien compter.
import type { ScoreEpreuve } from '../epreuve/bareme';
import { difficulteQuiz, enregistrerPartie, idQuiz, modeEpreuve, vraisemblable, type BilanPartie, type QuestionJouee } from '../epreuve/chrono';
import { tirerGraine, type PartieDefi } from '../epreuve/graine';
import { PartieQuiz } from '../epreuve/quiz';
import { capitalesChargees } from '../map/capitales';
import { attendreImages, drapeauxCharges, type ChargerImage } from '../map/drapeaux';
import { nomsMersCharges } from '../map/mers';
import { chargerDonneesQuiz, donneesQuizChargees } from '../quiz/donnees';
import { duQuizGeneral, generateurs, type DonneesGenerateurs } from '../quiz/generateurs';
import { graine as hasardDe } from '../quiz/hasard';
import { tirerPartie } from '../quiz/tirage';
import type { Difficulte, Generateur, Question } from '../quiz/types';
import { profilModifie } from '../sync/pont';
import { NIVEAU_QUIZ, adresse, nomDifficulte, nomQuiz, nomSujet } from './arbre';
import { ANNONCE_MS, ATTENTE_IMAGE_MS, CHARGEMENT_VU_MS } from './chrono';
import { blocClassement, lirePseudo, publierPartie } from './classement';
import { chargementSujet, creer, croix, ecrireRetro, ficheDe, ligneFiche, mersPosees, pastillesPour, rendreFocusLigne, texteBilanFaux, type ContexteVue, type Vue } from './commun';
import { boutonDefier } from './defier';
import { creerJauge } from './jauge';
import { fmtJustes, fmtTemps, scoreCourt, scoreLong } from './scores';
import { creerAfficheur, type Repondu } from './question';
import { creerSuite } from './suite';
import { silhouettesChargees } from './sujets';
import { SILHOUETTES_VISIBLES, VILLES_VISIBLES } from '../visibles';
import { remplir, textes } from './textes';

const Q = textes.quiz;
const T = textes.chrono;
const TT = textes.toucher;
/** Durée de la rétroaction d'une réponse juste avant la question suivante (ms), hors du temps compté : celle du Chrono. Une erreur attend le toucher (suite.ts). */
const PAUSE_JUSTE_MS = 900;
/** Les difficultés du quiz dans Jouer : où ramènent « Autre difficulté » et un abandon pendant le chargement. */
const DIFFICULTES_JOUER = adresse(NIVEAU_QUIZ);

function stockage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** La partie en cours, dès sa première question montrée : son épreuve et le score acquis (PartieQuiz.score). */
const CLE_EN_COURS = 'terramemo.quiz.en_cours';

interface PartieEnCours {
  epreuve: string;
  score: ScoreEpreuve;
}

/** Garde la partie en cours (null : la retire) ; sans stockage, ou s'il est refusé ou plein, rien. */
function garderEnCours(s: Storage | null, e: PartieEnCours | null): void {
  try {
    if (e) s?.setItem(CLE_EN_COURS, JSON.stringify(e));
    else s?.removeItem(CLE_EN_COURS);
  } catch {
    // Stockage plein ou refusé : la partie ne se retrouvera pas, comme sans stockage.
  }
}

/**
 * Une partie du quiz restée en cours (D55 a), la page fermée avant son bilan :
 * enregistrée comme un abandon, le score qu'elle avait à sa dernière réponse
 * (les questions sans réponse à 0 et tout leur délai), puis retirée. Un
 * record nouveau va au profil et se publie sous le pseudo de l'appareil (sans
 * pseudo, son choix publiera tout : publierTout). Datée du démarrage : une
 * date passée effacerait les records de la semaine en cours
 * (oublierSemainesPassees). Rend son bilan ; null sans partie, ou une entrée
 * illisible ou que les règles refuseraient (retirée aussi).
 */
/** Une partie interrompue, comptée au démarrage : son bilan, son épreuve et son score. */
export type PartieInterrompue = BilanPartie & PartieEnCours;

export function reprendrePartieInterrompue(s: Storage | null = stockage(), date = Date.now()): PartieInterrompue | null {
  let brut: string | null = null;
  try {
    brut = s?.getItem(CLE_EN_COURS) ?? null;
  } catch {
    return null;
  }
  if (brut === null) return null;
  garderEnCours(s, null);
  let e: Partial<PartieEnCours> | null = null;
  try {
    e = JSON.parse(brut) as Partial<PartieEnCours> | null;
  } catch {
    return null;
  }
  const score = e?.score;
  const epreuve = e?.epreuve;
  if (typeof epreuve !== 'string' || modeEpreuve(epreuve) !== 'quiz' || !score || typeof score !== 'object') return null;
  const { points, justes, questions, temps_ms } = score;
  if (![points, justes, questions, temps_ms].every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
  if (!vraisemblable(score, epreuve)) return null;
  const bp = enregistrerPartie(s, epreuve, { points, justes, questions, temps_ms }, date);
  if (bp.toujours.nouveau || bp.semaine.nouveau) profilModifie('records');
  const pseudo = lirePseudo();
  const aPublier = [bp.toujours, bp.semaine].some((b) => b.nouveau || b.progresPubliable);
  if (pseudo && aPublier) void publierPartie(pseudo, epreuve, bp).catch(() => undefined);
  return { ...bp, epreuve, score: { points, justes, questions, temps_ms } };
}

/** L'avis d'une partie interrompue comptée au démarrage : « La partie du quiz laissée en cours (Facile) a compté : 3/20 · 15 %. » */
export function avisInterrompue(p: PartieInterrompue): string {
  const d = difficulteQuiz(p.epreuve);
  return remplir(Q.interrompue, { difficulte: d ? nomDifficulte(d) : '', score: scoreCourt(p.epreuve, p.score) });
}

/**
 * Ce que le quiz doit charger avant sa partie (étude J2 § 9.3, « Préparation ») :
 * sa notoriété et ses paires de drapeaux proches (quiz/donnees.ts), les
 * capitales, le manifeste des drapeaux (sans les images : la vue les attend
 * au départ), les villes et la couche marine, posées sur la carte du monde ; `avecSilhouettes` (la
 * partie en direct, qui peut les poser) : leur morceau aussi, quand elles sont visibles (src/visibles.ts) ;
 * null si tout est déjà là. Jouer l'appelle (statut, échec hors ligne : jouer.ts).
 */
export function preparerQuiz(ctx: Pick<ContexteVue, 'carte' | 'donnees'>, avecSilhouettes = false): Promise<unknown> | null {
  const sujets = ['capitales', 'drapeaux', ...(avecSilhouettes && SILHOUETTES_VISIBLES ? (['silhouettes'] as const) : []), ...(VILLES_VISIBLES ? (['villes'] as const) : []), 'mers'] as const;
  const attentes = [donneesQuizChargees() ? null : chargerDonneesQuiz(), ...sujets.map((s) => chargementSujet(s, ctx))].filter(
    (p): p is Promise<unknown> => p !== null,
  );
  return attentes.length ? Promise.all(attentes) : null;
}

/** Les générateurs des sujets prêts (quiz/generateurs.ts), sur les données déjà chargées par preparerQuiz ; [] sans la notoriété. */
export function generateursQuiz(ctx: Pick<ContexteVue, 'donnees'>): Generateur[] {
  const q = donneesQuizChargees();
  if (!q) return [];
  const d: DonneesGenerateurs = {
    pays: ctx.donnees.entites.map((e) => e.pays),
    noms: ctx.donnees.noms,
    notoriete: q.notoriete,
    capitales: capitalesChargees(),
    drapeaux: drapeauxCharges(),
    proches: q.proches,
    silhouettes: silhouettesChargees()?.proches ?? null,
    villes: ctx.donnees.villes ?? null,
    mers: mersPosees(ctx.donnees).map((e) => e.pays),
    nomsMers: nomsMersCharges(),
  };
  return generateurs(d);
}

export interface VueQuiz extends Vue {
  /** Une partie de cette difficulté, ses données chargées (preparerQuiz) : un nouveau tirage, ou celui d'un défi reçu. */
  lancer(d: Difficulte, defi?: PartieDefi): void;
}

export interface OptionsQuiz {
  /** Vers Jouer, à ce niveau (son adresse), ce message à son statut. */
  versJouer(cible: string, message?: string): void;
  /** « × » du bilan (#18) : la carte ; sans elle, pas de « × ». */
  versCarte?(): void;
  /** L'horloge (ms depuis 1970) : date du record (sa semaine). Défaut : Date.now. */
  maintenant?: () => number;
  /** Ce qui charge et décode les images d'une partie avant son départ (défaut : drapeaux.ts ; les tests : des images factices). */
  chargerImage?: ChargerImage;
  /** Le tirage d'une partie (défaut : tirerPartie sur duQuizGeneral ; les tests : des questions fixées). */
  tirer?: (d: Difficulte, hasard: () => number) => Question[];
  /** Dire au joueur qu'une partie laissée en cours a compté au démarrage (l'accueil : VueExplorer.avis). */
  avis?: (texte: string) => void;
}

export function vueQuiz(ctx: ContexteVue, o: OptionsQuiz): VueQuiz {
  const compte = creer('span', { class: 'essai-compte' });
  const jauge = creerJauge();
  const t = ctx.terrains.monde;
  const affiche = creerAfficheur(ctx, t, () => barre, (id) => choisir(id));
  const { consigne, grille } = affiche;
  const retro = creer('div', { class: 'essai-retro', 'aria-live': 'polite' });
  const chargement = creer('div', { class: 'chrono-chargement', id: 'quiz-chargement', 'aria-live': 'polite' });
  const abandonner = creer('button', { type: 'button', class: 'secondary', id: 'quiz-abandonner' }, T.abandonner);
  const reessayer = creer('button', { type: 'button', id: 'quiz-reessayer' }, T.reessayer);
  const ligne = creer('div', { class: 'essai-ligne' }, consigne, compte);
  const actions = creer('div', { class: 'essai-actions' }, abandonner, reessayer);
  const barre = creer('div', { class: 'carte-barre essai', id: 'barre-quiz' }, ligne, jauge.el, grille, retro, chargement, actions);
  /** Après une erreur : la correction reste jusqu'au toucher (« Continuer », la carte, la barre). */
  const suite = creerSuite(barre, 'quiz-continuer');
  actions.append(suite.bouton);
  const bilan = creer('div', { class: 'essai-bilan panel', id: 'quiz-bilan' });
  barre.hidden = true;
  bilan.hidden = true;
  chargement.hidden = true;
  reessayer.hidden = true;
  ctx.zone.append(barre, bilan);

  const maintenant = o.maintenant ?? (() => Date.now());
  // Une partie laissée en cours par la page d'avant compte d'abord (D55 a), et l'accueil le dit (o.avis).
  const interrompue = reprendrePartieInterrompue(stockage(), maintenant());
  if (interrompue) o.avis?.(avisInterrompue(interrompue));
  const tirer = o.tirer ?? ((d: Difficulte, hasard: () => number) => tirerPartie(duQuizGeneral(generateursQuiz(ctx)), d, hasard));
  let difficulte: Difficulte = 'facile';
  let partie: PartieQuiz | null = null;
  /** La graine de la partie (graine.ts), et le défi qu'elle relève (null : une partie comme les autres). */
  let graine = 0;
  let defi: PartieDefi | null = null;
  /** Change à chaque départ ou sortie : un chargement d'images ou un décodage arrivé après ne lance rien. */
  let jeton = 0;
  let enChargement = false;
  let reprendreChargement: (() => void) | null = null;
  let chargementVu = 0;
  /** La région du chargement venue d'apparaître : ANNONCE_MS avant d'y écrire `aDire`, son dernier texte (comme au Chrono). */
  let annonce = 0;
  let aDire = '';
  let minuterie = 0;
  let pause = 0;
  let debut = 0;
  /** La question en cours attend sa réponse. */
  let ouverte = false;
  /**
   * Le numéro de la question à l'écran (poser) : celui d'un abandon au bilan.
   * Pendant la rétroaction, la partie est déjà à la suivante (partie.numero),
   * jamais montrée.
   */
  let posee = 0;
  let messageRetour = '';
  let bilanAuRetour = false;

  const rs = affiche.rendu;

  function arreterMinuteries(): void {
    clearTimeout(minuterie);
    clearTimeout(pause);
    clearTimeout(chargementVu);
    clearTimeout(annonce);
    jauge.arreter();
    suite.annuler();
    minuterie = pause = chargementVu = annonce = 0;
  }

  /** Ce texte à la région du chargement : tout de suite, ou à la fin de son ANNONCE_MS si elle vient d'apparaître. */
  function dire(texte: string): void {
    aDire = texte;
    if (!annonce) chargement.textContent = texte;
  }

  /**
   * La barre en attente des images : ce texte à la place de la question
   * (échec : « Réessayer ») ; null : la question. Une région polie qui
   * apparaît déjà remplie n'est pas lue (TalkBack) : vide d'abord, son texte
   * ANNONCE_MS après.
   */
  function montrerChargement(texte: string | null, echec = false): void {
    const attente = texte !== null;
    const apparait = attente && (chargement.hidden || barre.hidden);
    ligne.hidden = jauge.el.hidden = retro.hidden = attente;
    if (attente) grille.hidden = true;
    chargement.hidden = !attente;
    chargement.classList.toggle('echec', echec);
    reessayer.hidden = !echec;
    if (attente) barre.hidden = false;
    clearTimeout(annonce);
    annonce = 0;
    if (!apparait) return dire(texte ?? '');
    chargement.textContent = '';
    aDire = texte;
    annonce = window.setTimeout(() => {
      annonce = 0;
      chargement.textContent = aDire;
    }, ANNONCE_MS);
  }

  /** Plus de partie ni de bilan : la carte du monde, rien par-dessus. */
  function arreter(): void {
    arreterMinuteries();
    jeton++;
    partie = null;
    enChargement = false;
    reprendreChargement = null;
    ouverte = false;
    montrerChargement(null);
    barre.hidden = true;
    bilan.hidden = true;
    t.carte.effacerMarques();
    pastillesPour(ctx, null);
    ctx.terrains.montrer('monde');
  }

  /** Une partie neuve de cette difficulté : le tirage, ses images attendues, puis la première question. */
  function demarrer(d: Difficulte, df: PartieDefi | null = null): void {
    arreter();
    defi = df;
    graine = df?.graine ?? tirerGraine();
    const j = jeton;
    difficulte = d;
    const questions = tirer(d, hasardDe(graine));
    affiche.preparer(questions);
    const commencer = () => {
      if (j !== jeton) return;
      arreterMinuteries();
      enChargement = false;
      reprendreChargement = null;
      montrerChargement(null);
      partie = new PartieQuiz(questions);
      poser();
    };
    let dit = '';
    const attendre = (vu: boolean) => {
      const attente = attendreImages(
        affiche.images(questions),
        (n, total) => {
          dit = remplir(T.chargement_images, { n, total });
          if (j === jeton && !chargement.hidden) dire(dit);
        },
        o.chargerImage,
      );
      if (!attente) return commencer();
      enChargement = true;
      if (vu) montrerChargement(dit);
      else chargementVu = window.setTimeout(() => montrerChargement(dit), CHARGEMENT_VU_MS);
      void attente.then((echouees) => {
        if (j !== jeton) return;
        if (!echouees.length) return commencer();
        clearTimeout(chargementVu);
        reprendreChargement = () => attendre(true);
        montrerChargement(T.chargement_echec, true);
      });
    };
    attendre(false);
  }

  /** « 7 / 20 · 5 justes » ; `repondue` : la question posée a sa réponse (rétroaction en cours). */
  function afficherCompte(repondue: boolean): void {
    if (!partie) return;
    compte.textContent = `${partie.numero - (repondue ? 1 : 0)} / ${partie.questions.length} · ${fmtJustes(partie.points)}`;
  }

  function poser(): void {
    arreterMinuteries();
    const q = partie?.question;
    if (!partie || !q) return finir();
    posee = partie.numero;
    retro.textContent = '';
    retro.className = 'essai-retro';
    afficherCompte(false);
    barre.hidden = false;
    const imgs = affiche.poser(q);
    const p = partie;
    const ouvrir = () => {
      if (partie !== p || p.question !== q) return;
      debut = performance.now();
      ouverte = true;
      affiche.activer(true);
      p.montrer();
      garder(p);
      jauge.partir(q.delai_ms, debut);
      minuterie = window.setTimeout(expirer, q.delai_ms);
    };
    if (!imgs.length) return ouvrir();
    // Filet : une image pas encore là (préchargée au départ, mais le réseau traîne). La jauge pleine attend, rien ne
    // compte ; le décodage, son échec ou ATTENTE_IMAGE_MS ouvrent la question, une fois.
    jauge.pleine(q.delai_ms);
    retro.textContent = T.image_attente;
    let fait = false;
    const enfin = (decodees: boolean) => {
      // Une autre partie, ou une autre question, depuis : ses minuteries ne sont pas les nôtres.
      if (fait || partie !== p || p.question !== q) return;
      fait = true;
      clearTimeout(minuterie);
      retro.textContent = decodees ? '' : T.image_absente;
      ouvrir();
    };
    minuterie = window.setTimeout(() => enfin(false), ATTENTE_IMAGE_MS);
    Promise.all(imgs.map((i) => i.decode())).then(
      () => enfin(true),
      () => enfin(false),
    );
  }

  /** La partie en cours dans le stockage, à son score acquis : relue au démarrage si la page se ferme avant le bilan. */
  function garder(p: PartieQuiz): void {
    if (!p.compte) return;
    if (defi) defi.noter(p.score());
    else garderEnCours(stockage(), { epreuve: idQuiz(difficulte), score: p.score() });
  }

  function apres(q: QuestionJouee): void {
    if (partie) garder(partie);
    ouverte = false;
    clearTimeout(minuterie);
    jauge.figer();
    affiche.activer(false);
    afficherCompte(true);
    if (q.juste) pause = window.setTimeout(poser, PAUSE_JUSTE_MS);
    else suite.attendre(poser);
  }

  /** La correction sur la carte et les boutons, et la rétroaction. */
  function corriger(q: Question, r: Repondu): void {
    const { juste, texte, lu } = affiche.corriger(q, r);
    retro.className = `essai-retro ${juste ? 'juste' : 'faux'}`;
    ecrireRetro(retro, texte, lu);
  }

  /** Le délai de la question est écoulé : une erreur. */
  function expirer(): void {
    const q = partie?.question;
    if (!partie || !q || !ouverte) return;
    const j = partie.expirer();
    jauge.vide();
    corriger(q, { expire: true });
    apres(j);
  }

  /** Un choix de la grille (QCM). */
  function choisir(choisi: string): void {
    const q = partie?.question;
    if (!partie || !q || !ouverte || q.forme !== 'qcm') return;
    const temps_ms = performance.now() - debut;
    if (temps_ms >= q.delai_ms) return expirer();
    const j = partie.repondreChoix(choisi, temps_ms);
    corriger(q, { choisi, juste: j.juste });
    apres(j);
  }

  /** Une ligne des ratés du bilan : le lieu, puis ce qui a été répondu (ou rien). */
  function rate(q: Question, j: QuestionJouee | undefined): string {
    const r = rs(q);
    const cible = r.nomBilan(q.cible, 'localiser');
    if (!j) return remplir(Q.bilan_sans_reponse, { cible });
    if (j.temps_ms == null) return remplir(T.bilan_expire, { pays: cible });
    if (q.forme === 'qcm') return remplir(TT.bilan_nommer_faux, { cible, choisi: r.nomChoix(j.touche ?? '', q.cible) });
    return texteBilanFaux(r, q.cible, j.touche, j.distance_km, '—');
  }

  /**
   * Le bilan (D55 a : la partie compte dès sa première question montrée, même
   * abandonnée) : le score, le record et le classement de la difficulté.
   * Abandonnée avant (pendant le chargement de ses images) : rien.
   */
  function finir(): void {
    arreterMinuteries();
    ouverte = false;
    barre.hidden = true;
    t.carte.effacerMarques();
    pastillesPour(ctx, null);
    const p = partie;
    if (!p || !p.compte) return arreter();
    const d = difficulte;
    const epreuve = idQuiz(d);
    const score = p.score();
    const detail = [...p.parSujet()].map(([su, x]) => remplir(Q.par_sujet, { sujet: nomSujet(su), justes: x.justes, n: x.questions })).join(' · ');
    // Une erreur touchée : la fiche de la cible, sur le monde (#34, lot F6).
    // Une partie abandonnée : les questions jamais montrées n'y sont pas.
    const rates = (p.finie ? p.questions : p.questions.slice(0, posee)).flatMap((q, i) => {
      const j = p.jouees[i];
      const ouvrir = ficheDe(q.sujet, ctx.ouvrirFiche);
      return j?.juste ? [] : [ligneFiche(q.cible, rs(q).lieu(q.cible), rate(q, j), ouvrir && (() => ouvrir(t.nom, q.cible)))];
    });
    const versCarte = o.versCarte;
    const df = defi;
    /** Une partie comme les autres : ses records, « Rejouer », le défi à lancer, son classement. */
    const suiteNormale = (): HTMLElement[] => {
      const bp = enregistrerPartie(stockage(), epreuve, score, maintenant());
      garderEnCours(stockage(), null);
      // Un record nouveau va au profil du compte (rien pour un invité).
      if (bp.toujours.nouveau || bp.semaine.nouveau) profilModifie('records');
      const b = bp.toujours;
      const s = bp.semaine;
      return [
        creer(
          'p',
          { class: b.nouveau ? 'chrono-record nouveau' : 'chrono-record' },
          b.nouveau ? (b.ancien ? remplir(T.nouveau_record_bat, { score: scoreLong(epreuve, b.ancien) }) : Q.premier_record) : remplir(T.record_a_battre, { score: scoreLong(epreuve, b.record) }),
        ),
        // Le record de la semaine, s'il n'est pas celui de toujours (il repart le lundi).
        ...(!s.nouveau || b.nouveau ? [] : [creer('p', { class: 'chrono-record nouveau quiz-semaine' }, remplir(Q.record_semaine, { score: scoreLong(epreuve, s.record) }))]),
        creer(
          'div',
          { class: 'essai-actions' },
          creer('button', { type: 'button', id: 'quiz-rejouer' }, T.rejouer),
          creer('button', { type: 'button', class: 'secondary', id: 'quiz-autre' }, Q.autre_difficulte),
        ),
        boutonDefier({ epreuve, graine, questions: p.questions, score }),
        blocClassement(epreuve, T.classement_titre, (pseudo) => publierPartie(pseudo, epreuve, bp)),
      ];
    };
    bilan.replaceChildren(
      ...(versCarte
        ? [
            croix(() => {
              arreter();
              versCarte();
            }),
          ]
        : []),
      creer('h2', {}, remplir(Q.bilan_titre, { quiz: nomQuiz(), difficulte: nomDifficulte(d) })),
      creer('p', { class: 'chrono-score' }, scoreCourt(epreuve, score)),
      creer('p', { class: 'hint' }, [remplir(T.bilan_detail, { temps: fmtTemps(score.temps_ms) }), ...(p.finie ? [] : [remplir(Q.abandonne, { n: posee })])].join(' · ')),
      // Le détail par sujet ne dit rien d'une partie abandonnée.
      ...(p.finie ? [creer('p', { class: 'hint quiz-sujets' }, detail)] : []),
      ...(df ? [df.bilan(score)] : suiteNormale()),
      ...(rates.length ? [creer('ul', { class: 'essai-rates' }, ...rates)] : []),
    );
    bilan.querySelector('#quiz-rejouer')?.addEventListener('click', () => demarrer(d));
    bilan.querySelector('#quiz-autre')?.addEventListener('click', () => {
      arreter();
      o.versJouer(DIFFICULTES_JOUER);
    });
    partie = null;
    bilan.hidden = false;
    // Une session perdue pendant la partie : l'écran de connexion maintenant, par-dessus le bilan (avant « Rejouer »).
    ctx.finDePartie?.();
  }

  // D55 a : une partie dont une question a été montrée va au bilan (le score acquis) ; pendant le chargement de ses
  // images, elle ne compte pas, retour aux difficultés.
  abandonner.addEventListener('click', () => {
    if (partie?.compte) return finir();
    arreter();
    if (defi) return defi.revenir();
    o.versJouer(DIFFICULTES_JOUER, Q.abandon_chargement);
  });
  reessayer.addEventListener('click', () => reprendreChargement?.());

  return {
    lancer(d, df) {
      messageRetour = '';
      bilanAuRetour = false;
      demarrer(d, df);
    },
    aMontrer: () => bilanAuRetour,
    redirection() {
      if (bilanAuRetour) return null;
      const message = messageRetour;
      messageRetour = '';
      return { cible: DIFFICULTES_JOUER, message };
    },
    activer() {
      if (!bilanAuRetour) return;
      bilanAuRetour = false;
      ctx.terrains.montrer('monde');
      bilan.hidden = false;
      // Revenu d'une fiche ouverte depuis ce bilan (#34, lot F6) : le focus à la ligne touchée.
      rendreFocusLigne(bilan);
    },
    desactiver() {
      // Quittée en cours de partie : elle compte (D55 a), le bilan attend le retour ; pendant le chargement, rien.
      if (partie?.compte) finir();
      bilanAuRetour = !bilan.hidden;
      const avant = enChargement || (partie !== null && !partie.compte);
      arreter();
      messageRetour = avant ? Q.abandon_chargement : '';
    },
    toucher(x, y, ev) {
      // La correction d'une erreur attend : ce toucher passe à la suite.
      if (suite.toucher()) return;
      const q = partie?.question;
      // Un QCM ignore la carte : on répond par la grille.
      if (!partie || !q || !ouverte || q.forme !== 'toucher') return;
      if (performance.now() - debut >= q.delai_ms) return expirer();
      const id = q.cible;
      ctx.mesures.toucher(ev, x, y, () => {
        const temps_ms = performance.now() - debut;
        const note = affiche.noter(q, x, y);
        const pick = note.pick;
        const j = partie!.repondre(pick?.id ?? null, note.juste, note.distance_km, temps_ms);
        corriger(q, { touche: pick?.id ?? null, juste: j.juste, note });
        apres(j);
        return { pick, cible: id, juste: note.juste, distance_km: note.distance_km };
      });
    },
  };
}
