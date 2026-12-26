// Vue d'une partie en direct (#9, décision « Multijoueur ») : créer ou
// rejoindre une salle, le salon (les joueurs, le choix de l'hôte, le lien), la
// partie au pas, le podium. L'adresse #direct/CODE est le lien de partie : qui
// l'ouvre entre dans la salle, sans écran de connexion (accueil.ts, libre).
//
// Rien ne se décide ici : l'état de la salle (src/direct/salle.ts) dit ce qui
// se montre, à chaque changement reçu (rendre). La réponse d'un joueur part
// tout de suite, mais la bonne ne s'affiche qu'avec la correction commune.
import { aZones, CHOIX_DEFAUT, lireChoix, lireQuestions, NOMBRES, SUJETS_DIRECT, tirerChoix, TOUS_SUJETS, type Choix } from '../direct/choix';
import { noterBilans, type ServiceAmis } from '../amis/reseau';
import { chargerDirect, creerSalle, entrer, ErreurSalle, tenir, type Connexion, type ServiceDirect } from '../direct/reseau';
import { classement, joue, joueursTries, lireCode, phase, presents, reponseDe, type Salle } from '../direct/salle';
import { attendreImages } from '../map/drapeaux';
import type { Note } from '../map/pick';
import { DIFFICULTES, type Difficulte, type Question } from '../quiz/types';
import { dansApk } from '../retour-android';
import { SITE } from '../site';
import { depuisAncre, nomDifficulte, nomSujet } from './arbre';
import { nomSerie, SERIE_TOUS, seriesMonde } from './cibles';
import { lirePseudo } from './classement';
import { creer, croix, pastillesPour, type ContexteVue, type Vue } from './commun';
import { blocInviter, type BlocInviter } from './inviter';
import { creerJauge } from './jauge';
import { creerAfficheur, type Repondu } from './question';
import { generateursQuiz, preparerQuiz } from './quiz';
import { fmtTemps } from './scores';
import { textesDirect as T } from './textes-direct';
import { remplir } from './textes';

const CLE_NOM = 'terramemo.direct.nom';
const CLE_CHOIX = 'terramemo.direct.choix';
const NOM_MAX = 20;
/** Sans réponse du serveur au-delà : hors ligne (le SDK, lui, attendrait sans fin). */
const DELAI_RESEAU_MS = 15_000;

function lire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}
function garder(cle: string, v: string): void {
  try {
    localStorage.setItem(cle, v);
  } catch {
    // Stockage refusé ou plein : le choix vaut pour cette page.
  }
}

/** Le nom montré aux autres : le dernier choisi ici, le pseudo de l'appareil, sinon « Invité 42 ». */
function nomDeDepart(): string {
  const n = lire(CLE_NOM) ?? lirePseudo();
  if (n) return n;
  const neuf = remplir(T.invite, { n: 10 + Math.floor(Math.random() * 90) });
  garder(CLE_NOM, neuf);
  return neuf;
}

/** Un nom tapé, remis en forme ; null s'il est vide, trop long, ou porte un caractère invisible. */
export function lireNom(x: string): string | null {
  const n = x.trim().replace(/\s+/g, ' ');
  return n && n.length <= NOM_MAX && !/[\p{Cc}\p{Cf}\p{Co}]/u.test(n) ? n : null;
}

/** Le code d'une saisie : le code seul, ou le lien entier collé. */
export function codeSaisi(x: string): string | null {
  const m = /#direct\/([^/?#\s]+)/.exec(x);
  return lireCode(m ? m[1] : x);
}

/** Le lien de la salle : cette page sur le site, le site public dans l'APK (son adresse est locale). */
export const lienSalle = (code: string, l: Pick<Location, 'origin' | 'pathname' | 'search'> = location, apk = dansApk()): string =>
  apk ? `https://${SITE}/#direct/${code}` : `${l.origin}${l.pathname}${import.meta.env.DEV ? l.search : ''}#direct/${code}`;

export interface OptionsDirect {
  /** « × » et « Quitter » : la carte. */
  versCarte(): void;
  /** L'adresse affichée remplacée, sans nouvelle entrée d'historique. */
  canoniser(adresse: string): void;
  /** Le compte et ses amis, pour inviter (lot 5) ; une chaîne : pas de compte, ou pas de pseudo à lui. */
  amis?(): Promise<ServiceAmis | string>;
  /** Le réseau (les tests : un faux). */
  reseau?: { inviter?: typeof blocInviter; charger(): Promise<ServiceDirect>; creer: typeof creerSalle; entrer: typeof entrer; bilans?: typeof noterBilans };
}

export function vueDirect(ctx: ContexteVue, o: OptionsDirect): Vue {
  const reseau = o.reseau ?? { charger: chargerDirect, creer: creerSalle, entrer, bilans: noterBilans };
  const t = ctx.terrains.monde;

  // La barre de la partie, comme celle du quiz.
  const compte = creer('span', { class: 'essai-compte' });
  const jauge = creerJauge();
  const retro = creer('div', { class: 'essai-retro', 'aria-live': 'polite' });
  const suivi = creer('div', { class: 'direct-suivi' });
  const quitterPartie = creer('button', { type: 'button', class: 'secondary', id: 'direct-abandonner' }, T.quitter);
  const affiche = creerAfficheur(ctx, t, () => barre, (id) => choisir(id));
  const barre = creer(
    'div',
    { class: 'carte-barre essai', id: 'barre-direct' },
    creer('div', { class: 'essai-ligne' }, affiche.consigne, compte),
    jauge.el,
    affiche.grille,
    retro,
    suivi,
    creer('div', { class: 'essai-actions' }, quitterPartie),
  );
  const panneau = creer('div', { class: 'essai-bilan panel direct-panneau', id: 'direct-panneau' });
  barre.hidden = panneau.hidden = true;
  ctx.zone.append(barre, panneau);

  let active = false;
  /** Change à chaque entrée ou sortie : une attente du réseau arrivée après ne montre rien. */
  let jeton = 0;
  let cnx: Connexion | null = null;
  let svc: ServiceDirect | null = null;
  let connecte = true;
  /** « Inviter », pour un compte : créé une fois par salle, sa place gardée au salon. */
  let bloc: BlocInviter | null = null;
  const placeInviter = creer('div', {});
  /** Le corps du panneau affiché, pour ne pas le reconstruire sous les doigts (un champ en cours de saisie). */
  let ecran: { nom: 'accueil' | 'salon' | 'attente' | 'podium'; cle: string; maj?(s: Salle): void } | null = null;

  /** Les questions de la salle, relues seulement quand elles changent. */
  let lues: { brut: string; questions: Question[] | null } | null = null;
  let connus: Map<string, Set<string>> | null = null;
  function questionsDe(s: Salle | null): Question[] | null {
    const brut = s?.questions;
    if (!brut) return null;
    if (lues?.brut !== brut) {
      connus ??= new Map(generateursQuiz(ctx).map((g) => [g.sujet, new Set(g.lieux(3))]));
      const questions = lireQuestions(brut, (sujet, id) => connus!.get(sujet)?.has(id) ?? false);
      lues = { brut, questions };
      if (questions) {
        affiche.preparer(questions);
        // Pendant le compte à rebours ; une image en retard se montre quand elle arrive.
        void attendreImages(affiche.images(questions));
      }
    }
    return lues.questions;
  }

  const dansDelai = <X>(p: Promise<X>): Promise<X> => {
    let m = 0;
    const trop = new Promise<never>((_, non) => (m = window.setTimeout(() => non(new Error('délai dépassé')), DELAI_RESEAU_MS)));
    return Promise.race([p, trop]).finally(() => clearTimeout(m));
  };
  const messageErreur = (e: unknown): string => {
    if (!(e instanceof ErreurSalle)) console.warn('Partie en direct :', e);
    return T.erreurs[e instanceof ErreurSalle ? e.raison : 'reseau'];
  };
  /** Un geste envoyé à la salle : un échec se dit dans la console, l'état reçu fait foi. */
  const envoyer = (p: Promise<unknown> | undefined): void => void p?.catch((e: unknown) => console.warn('Partie en direct : envoi refusé', e));

  // --- Panneaux : accueil, salon, attente, podium ---

  function montrerPanneau(nom: NonNullable<typeof ecran>['nom'], cle: string, contenu: () => { elements: HTMLElement[]; maj?(s: Salle): void }): void {
    arreterQuestion();
    barre.hidden = true;
    if (ecran?.nom !== nom || ecran.cle !== cle) {
      const c = contenu();
      ecran = { nom, cle, ...(c.maj ? { maj: c.maj } : {}) };
      panneau.replaceChildren(croix(sortir), ...c.elements);
    }
    panneau.hidden = false;
    const s = cnx?.salle();
    if (s) ecran.maj?.(s);
  }

  /** Le champ du nom : pris à chaque changement, envoyé à la salle si l'on y est. */
  function champNom(): { champ: HTMLElement; valeur(): string } {
    const input = creer('input', { type: 'text', id: 'direct-nom', maxlength: String(NOM_MAX), autocomplete: 'off', value: nomDeDepart() });
    const avis = creer('p', { class: 'hint', 'aria-live': 'polite' });
    avis.hidden = true;
    let dernier = nomDeDepart();
    const prendre = () => {
      const n = lireNom(input.value);
      avis.hidden = !!n;
      avis.textContent = n ? '' : T.nom_invalide;
      if (!n || n === dernier) return;
      dernier = n;
      garder(CLE_NOM, n);
      envoyer(cnx?.renommer(n));
    };
    input.addEventListener('change', prendre);
    return {
      champ: creer('div', { class: 'direct-champ' }, creer('label', { for: 'direct-nom' }, T.nom), input, avis),
      valeur: () => {
        prendre();
        return dernier;
      },
    };
  }

  function montrerAccueil(message = ''): void {
    ecran = null;
    montrerPanneau('accueil', '', () => {
      const nom = champNom();
      const avis = creer('p', { class: 'hint direct-avis', id: 'direct-avis', role: 'status' }, message);
      const code = creer('input', { type: 'text', id: 'direct-code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: T.code, 'aria-label': T.code });
      const creerB = creer('button', { type: 'button', id: 'direct-creer' }, T.creer);
      const rejoindreB = creer('button', { type: 'submit', class: 'secondary', id: 'direct-rejoindre' }, T.rejoindre);
      const form = creer('form', { class: 'direct-rejoindre' }, code, rejoindreB);
      const tenter = (f: (nom: string) => Promise<void>) => {
        creerB.disabled = rejoindreB.disabled = true;
        avis.textContent = T.connexion;
        const j = ++jeton;
        f(nom.valeur()).catch((e: unknown) => {
          if (j !== jeton) return;
          creerB.disabled = rejoindreB.disabled = false;
          avis.textContent = messageErreur(e);
        });
      };
      creerB.addEventListener('click', () =>
        tenter(async (n) => {
          const j = jeton;
          const s = await dansDelai(reseau.charger());
          const c = await dansDelai(reseau.creer(s, choixGarde(), n));
          if (j === jeton) await ouvrirSalle(c, n);
        }),
      );
      form.addEventListener('submit', (ev) => {
        (ev as Event).preventDefault?.();
        const c = codeSaisi(code.value);
        if (!c) return void (avis.textContent = T.code_invalide);
        tenter((n) => ouvrirSalle(c, n));
      });
      return { elements: [creer('h2', {}, T.titre), creer('p', { class: 'hint' }, T.accroche), nom.champ, creer('div', { class: 'essai-actions' }, creerB), creer('p', { class: 'hint direct-ou' }, T.ou_rejoindre), form, avis] };
    });
  }

  const choixGarde = (): Choix => {
    try {
      return lireChoix(JSON.parse(lire(CLE_CHOIX) ?? 'null')) ?? CHOIX_DEFAUT;
    } catch {
      return CHOIX_DEFAUT;
    }
  };
  const nomZone = (z: string) => (z === SERIE_TOUS ? T.zone_tous : nomSerie(z));
  const nomSujetDirect = (x: Choix['sujet']) => (x === TOUS_SUJETS ? T.tout : nomSujet(x));
  const continents = new Map<string, string>(ctx.donnees.entites.map((e) => [e.pays.id, e.pays.continent]));
  const continentDe = (id: string) => continents.get(id) ?? ctx.donnees.villes?.find((v) => v.id === id)?.continent;

  /** Les joueurs, l'hôte et soi signalés ; un déconnecté grisé. */
  function listeJoueurs(s: Salle): HTMLElement[] {
    return joueursTries(s).map(({ uid, joueur }) => {
      const notes = [...(uid === cnx?.uid ? [T.toi] : []), ...(uid === s.hote ? [T.hote] : []), ...(joueur.la ? [] : [T.absent])];
      return creer('li', { class: joueur.la ? 'direct-joueur' : 'direct-joueur absent', 'data-uid': uid }, creer('span', { class: 'direct-joueur-nom' }, joueur.nom), creer('span', { class: 'hint' }, notes.join(', ')));
    });
  }

  function choixListe<X extends string>(id: string, nom: string, valeurs: readonly X[], libelle: (x: X) => string, surChoix: (x: X) => void) {
    const select = creer('select', { id }, ...valeurs.map((v) => creer('option', { value: v }, libelle(v))));
    select.addEventListener('change', () => surChoix(select.value as X));
    return { select, champ: creer('div', { class: 'direct-champ' }, creer('label', { for: id }, nom), select) };
  }

  function lancerManche(avis: HTMLElement): void {
    const s = cnx?.salle();
    if (!cnx || !s) return;
    const questions = tirerChoix(generateursQuiz(ctx), s.choix, continentDe);
    if (!questions.length) return void (avis.textContent = T.aucune_question);
    if (questions.length < s.choix.n) avis.textContent = remplir(T.peu_de_lieux, { n: questions.length });
    envoyer(cnx.lancer(questions));
  }

  /** Ce que voit un joueur qui n'est pas l'hôte, tant que l'hôte ne lance rien. */
  function attenteHote(s: Salle, texte: string, zone: HTMLElement): void {
    const h = s.joueurs[s.hote];
    const nom = h?.nom ?? '';
    if (h?.la) return zone.replaceChildren(creer('p', { class: 'hint' }, remplir(texte, { hote: nom })));
    const b = creer('button', { type: 'button', class: 'secondary', id: 'direct-prendre' }, T.prendre);
    b.addEventListener('click', () => envoyer(cnx?.prendreLaMain()));
    zone.replaceChildren(creer('p', { class: 'hint' }, remplir(T.hote_absent, { hote: nom })), b);
  }

  function montrerSalon(s: Salle): void {
    const c = cnx!;
    const jeMene = s.hote === c.uid;
    montrerPanneau('salon', jeMene ? 'hote' : 'invite', () => {
      const lien = lienSalle(c.code);
      const avis = creer('p', { class: 'hint direct-avis', role: 'status' });
      const copier = creer('button', { type: 'button', class: 'secondary', id: 'direct-copier' }, T.copier);
      copier.addEventListener('click', () => {
        Promise.resolve()
          .then(() => navigator.clipboard.writeText(lien))
          .then(
            () => (avis.textContent = T.copie),
            () => (avis.textContent = remplir(T.copie_echec, { lien })),
          );
      });
      const boutonsLien: HTMLElement[] = [copier];
      if (typeof navigator.share === 'function') {
        const partager = creer('button', { type: 'button', id: 'direct-partager' }, T.partager);
        // Le partage refermé sans envoi lève aussi : rien à dire.
        partager.addEventListener('click', () => void navigator.share({ title: 'Terramemo', text: T.message, url: lien }).catch(() => undefined));
        boutonsLien.unshift(partager);
      }
      const liste = creer('ul', { class: 'direct-joueurs' });
      const bas = creer('div', { class: 'direct-bas' });
      const tete = [creer('h2', {}, remplir(T.salon, { code: `${c.code.slice(0, 4)}-${c.code.slice(4)}` })), creer('div', { class: 'essai-actions' }, ...boutonsLien), avis, champNom().champ, creer('h3', {}, T.joueurs), liste, placeInviter];
      if (!jeMene) {
        const resume = creer('p', { class: 'direct-resume' });
        return {
          elements: [...tete, resume, bas],
          maj(e) {
            liste.replaceChildren(...listeJoueurs(e));
            bloc?.maj(e);
            const x = lireChoix(e.choix) ?? CHOIX_DEFAUT;
            resume.textContent = remplir(T.resume, { sujet: nomSujetDirect(x.sujet), zone: nomZone(x.zone), difficulte: nomDifficulte(x.difficulte), n: x.n });
            attenteHote(e, T.attend_hote, bas);
          },
        };
      }
      const changer = (x: Partial<Choix>) => {
        const neuf = lireChoix({ ...(c.salle()?.choix ?? choixGarde()), ...x });
        if (!neuf) return;
        garder(CLE_CHOIX, JSON.stringify(neuf));
        envoyer(c.choisir(neuf));
      };
      const sujet = choixListe('direct-sujet', T.sujet, [TOUS_SUJETS, ...SUJETS_DIRECT] as const, nomSujetDirect, (v) => changer({ sujet: v }));
      const zone = choixListe('direct-zone', T.zone, seriesMonde(ctx.donnees.entites.map((e) => e.pays)).map((x) => x.id), nomZone, (v) => changer({ zone: v }));
      const difficulte = choixListe<Difficulte>('direct-difficulte', T.difficulte, DIFFICULTES, nomDifficulte, (v) => changer({ difficulte: v }));
      const nombre = choixListe('direct-nombre', T.nombre, NOMBRES.map(String), (v) => v, (v) => changer({ n: Number(v) as Choix['n'] }));
      const commencer = creer('button', { type: 'button', id: 'direct-commencer' }, T.commencer);
      const aide = creer('p', { class: 'hint' }, T.attend_joueurs);
      commencer.addEventListener('click', () => lancerManche(avis));
      bas.append(commencer, aide);
      return {
        elements: [...tete, creer('div', { class: 'direct-choix' }, sujet.champ, zone.champ, difficulte.champ, nombre.champ), bas],
        maj(e) {
          liste.replaceChildren(...listeJoueurs(e));
          bloc?.maj(e);
          const x = lireChoix(e.choix) ?? CHOIX_DEFAUT;
          sujet.select.value = x.sujet;
          zone.select.value = x.zone;
          zone.select.disabled = !aZones(x.sujet);
          difficulte.select.value = x.difficulte;
          nombre.select.value = String(x.n);
          const seul = presents(e).length < 2;
          commencer.disabled = seul;
          aide.hidden = !seul;
        },
      };
    });
  }

  /** Arrivé pendant une partie : on attend la suivante. */
  function montrerAttente(s: Salle, n: number): void {
    montrerPanneau('attente', '', () => {
      const ou = creer('p', {});
      const liste = creer('ul', { class: 'direct-joueurs' });
      return {
        elements: [creer('h2', {}, T.titre), ou, liste],
        maj(e) {
          ou.textContent = remplir(T.en_cours, { i: (e.tour?.i ?? 0) + 1, n });
          liste.replaceChildren(...listeJoueurs(e));
        },
      };
    });
  }

  function montrerPodium(s: Salle, questions: readonly Question[]): void {
    const c = cnx!;
    const jeMene = s.hote === c.uid;
    montrerPanneau('podium', `${s.tour?.debut ?? 0}-${jeMene}`, () => {
      const lignes = classement(s, questions);
      const premiers = lignes.filter((l) => l.rang === 1);
      const titre = premiers.length > 1 ? T.egalite : premiers[0]?.uid === c.uid ? T.gagne : remplir(T.gagne_autre, { nom: premiers[0]?.nom ?? '' });
      const bas = creer('div', { class: 'direct-bas' });
      if (jeMene) {
        const encore = creer('button', { type: 'button', id: 'direct-encore' }, T.encore);
        encore.addEventListener('click', () => envoyer(c.salon()));
        bas.append(encore);
      }
      const places = lignes.map((l) =>
        creer(
          'li',
          { class: l.uid === c.uid ? 'moi' : '', 'data-uid': l.uid },
          creer('span', { class: 'rang' }, String(l.rang)),
          creer('span', { class: 'direct-joueur-nom' }, l.nom),
          creer('span', { class: 'direct-score' }, remplir(T.score, { justes: l.justes, n: questions.length, temps: fmtTemps(l.temps_ms) })),
        ),
      );
      const liste = creer('ol', { class: 'direct-podium' }, ...places);
      // Contre chaque ami qui a joué : le point de cette partie, puis le bilan (#9, lot 4). Un échec ne se voit pas : l'autre appareil l'a noté.
      void reseau.bilans?.(svc!, c.code, s, lignes).then(
        (b) => {
          for (const [k, l] of lignes.entries()) {
            const x = b.get(l.uid);
            if (x) places[k]!.append(creer('span', { class: 'direct-bilan hint' }, remplir(T.bilan, { moi: x.moi, lui: x.lui })));
          }
        },
        (e: unknown) => console.warn('Partie en direct : bilan non noté', e),
      );
      const quitter = creer('button', { type: 'button', class: 'secondary', id: 'direct-quitter' }, T.quitter);
      quitter.addEventListener('click', () => sortir());
      return {
        elements: [creer('h2', {}, titre), liste, bas, creer('div', { class: 'essai-actions' }, quitter)],
        maj(e) {
          if (!jeMene) attenteHote(e, T.attend_encore, bas);
        },
      };
    });
  }

  // --- La partie ---

  /** La question à l'écran, et ce que l'on y a répondu. */
  let posee: { cle: string; q: Question; i: number; debut: number; reponse: Repondu | null; corrigee: boolean } | null = null;
  let ouverture = 0;
  let expiration = 0;
  let rebours = 0;

  function arreterQuestion(): void {
    clearTimeout(ouverture);
    clearTimeout(expiration);
    clearInterval(rebours);
    ouverture = expiration = rebours = 0;
    jauge.arreter();
    if (!posee) return;
    posee = null;
    t.carte.effacerMarques();
    pastillesPour(ctx, null);
  }

  /** Une ligne par joueur de la partie : ses justes, et s'il a répondu (pendant la question) ou eu juste (à la correction). */
  function afficherSuivi(s: Salle, questions: readonly Question[], corrige: boolean): void {
    const i = s.tour!.i;
    suivi.replaceChildren(
      ...classement(s, questions, corrige ? i + 1 : i).map((l) => {
        const r = reponseDe(s, i, l.uid);
        const etat = !l.la ? 'absent' : corrige ? (r?.juste ? 'juste' : 'faux') : r ? 'repondu' : '';
        return creer('span', { class: `direct-pion ${etat} ${l.uid === cnx?.uid ? 'moi' : ''}`.trim(), 'data-uid': l.uid }, creer('span', { class: 'direct-joueur-nom' }, l.nom), creer('b', {}, String(l.justes)));
      }),
    );
  }

  function montrerPartie(s: Salle, questions: readonly Question[]): void {
    const c = cnx!;
    const tour = s.tour!;
    const cle = `${tour.i}-${tour.debut}`;
    ecran = null;
    panneau.hidden = true;
    barre.hidden = false;
    compte.textContent = remplir(T.compte, { i: tour.i + 1, n: questions.length });
    const ph = phase(s, c.maintenant());
    if (ph === 'decompte') {
      // La vue du monde avant l'ouverture : une carte qui bouge encore ignore un toucher rapide, ou le prend pour le
      // pays d'à côté, le temps déjà compté.
      if (questions[tour.i]!.forme === 'toucher') t.carte.vueEntiere();
      clearTimeout(ouverture);
      ouverture = window.setTimeout(rendre, Math.max(0, tour.debut - c.maintenant()));
      if (tour.i === 0 && !rebours) {
        arreterQuestion();
        affiche.grille.hidden = jauge.el.hidden = true;
        delete affiche.consigne.dataset.cible;
        affiche.consigne.classList.remove('consigne-deux-lignes', 'consigne-image');
        retro.textContent = '';
        retro.className = 'essai-retro';
        const dire = () => (affiche.consigne.textContent = remplir(T.depart, { n: Math.max(1, Math.ceil((tour.debut - c.maintenant()) / 1000)) }));
        dire();
        rebours = window.setInterval(dire, 200);
        ouverture = window.setTimeout(rendre, Math.max(0, tour.debut - c.maintenant()));
        afficherSuivi(s, questions, false);
      }
      return;
    }
    const q = questions[tour.i]!;
    if (posee?.cle !== cle) {
      arreterQuestion();
      jauge.el.hidden = false;
      retro.textContent = '';
      retro.className = 'essai-retro';
      affiche.poser(q);
      // Ce qui s'est déjà écoulé (revenu en pleine question) compte : l'heure est celle de tous.
      const ecoule = Math.min(q.delai_ms, Math.max(0, c.maintenant() - tour.debut));
      const deja = reponseDe(s, tour.i, c.uid);
      posee = { cle, q, i: tour.i, debut: performance.now() - ecoule, reponse: deja ? relire(q, deja) : null, corrigee: false };
      if (ph === 'question') {
        jauge.partir(q.delai_ms, posee.debut);
        if (!deja) {
          affiche.activer(true);
          expiration = window.setTimeout(expirer, q.delai_ms - ecoule);
        }
      }
    }
    const p = posee!;
    afficherSuivi(s, questions, ph === 'correction');
    if (ph === 'correction') {
      if (p.corrigee) return;
      p.corrigee = true;
      clearTimeout(expiration);
      affiche.activer(false);
      jauge.figer();
      const r = affiche.corriger(q, p.reponse ?? { expire: true });
      retro.className = `essai-retro ${r.juste ? 'juste' : 'faux'}`;
      retro.textContent = r.texte;
    } else if (!connecte) retro.textContent = T.coupe;
    else if (p.reponse) direAttente(s);
    else if (retro.textContent === T.coupe) retro.textContent = '';
  }

  /** Sa propre réponse relue dans la salle (page rechargée) : la note du toucher est perdue, pas le lieu. */
  function relire(q: Question, r: { choisi?: string | null; juste: boolean }): Repondu {
    if (q.forme === 'toucher') return { touche: r.choisi ?? null, juste: r.juste };
    return r.choisi ? { choisi: r.choisi, juste: r.juste } : { expire: true };
  }

  /** « Réponse envoyée. On attend Bob, Cléo. » */
  function direAttente(s: Salle): void {
    const noms = presents(s).filter((u) => joue(s, u) && u !== cnx?.uid && !reponseDe(s, posee!.i, u)).map((u) => s.joueurs[u]!.nom);
    const debut = 'expire' in posee!.reponse! ? T.expiree : noms.length ? remplir(T.envoyee, { noms: noms.join(', ') }) : T.envoyee_seul;
    retro.className = 'essai-retro';
    retro.textContent = debut;
  }

  function repondre(r: Repondu, choisi: string | null, temps_ms: number): void {
    const p = posee;
    if (!p || p.reponse || p.corrigee) return;
    p.reponse = r;
    clearTimeout(expiration);
    affiche.activer(false);
    if (!('expire' in r)) jauge.figer();
    envoyer(cnx?.repondre(p.i, { choisi, juste: 'expire' in r ? false : r.juste, temps_ms: Math.min(p.q.delai_ms, Math.max(0, temps_ms)) }));
    const s = cnx?.salle();
    if (s) direAttente(s);
  }

  function expirer(): void {
    jauge.vide();
    repondre({ expire: true }, null, posee?.q.delai_ms ?? 0);
  }

  const ouverte = (): boolean => !!posee && !posee.reponse && !posee.corrigee && performance.now() - posee.debut < posee.q.delai_ms;

  function choisir(id: string): void {
    if (!ouverte() || posee!.q.forme !== 'qcm') return;
    for (const b of affiche.grille.querySelectorAll<HTMLElement>('button')) b.classList.toggle('choisi', b.dataset.id === id);
    repondre({ choisi: id, juste: id === posee!.q.cible }, id, performance.now() - posee!.debut);
  }

  // --- La salle ---

  /** Tout ce qui se montre, de l'état reçu et de l'heure. */
  function rendre(): void {
    const c = cnx;
    if (!active || !c) return;
    const s = c.salle();
    if (!s) return;
    if (s.etat === 'salon') return montrerSalon(s);
    const questions = questionsDe(s);
    if (!questions) return fermerSalle(T.erreurs.version);
    if (s.etat === 'fini') {
      const venait = ecran?.nom !== 'podium';
      montrerPodium(s, questions);
      if (venait) ctx.finDePartie?.();
      return;
    }
    if (joue(s, c.uid)) montrerPartie(s, questions);
    else montrerAttente(s, questions.length);
  }

  async function ouvrirSalle(code: string, nom: string): Promise<void> {
    const j = jeton;
    const [s] = await dansDelai(Promise.all([reseau.charger(), preparerQuiz(ctx)]));
    if (j !== jeton) return;
    let vue = false;
    const c = await dansDelai(
      reseau.entrer(s, code, nom, {
        surEtat(e, oui) {
          connecte = oui;
          if (j !== jeton || !cnx) return;
          if (e) vue = true;
          else if (vue) return fermerSalle(T.erreurs.introuvable);
          rendre();
        },
        questions: () => questionsDe(cnx?.salle() ?? null),
      }),
    );
    // Quittée pendant l'entrée : ne pas y laisser un fantôme.
    if (j !== jeton) return envoyer(c.quitter());
    cnx = c;
    svc = s;
    vue = !!c.salle();
    // Le lien de la salle devient l'adresse : recharger la page y ramène.
    o.canoniser(`direct/${code}`);
    rendre();
    // Sans attendre : la salle se joue très bien sans.
    o.amis?.().then(
      (a) => {
        if (typeof a === 'string') return;
        // Quittée entre-temps : lâcher la connexion que ce service vient de rouvrir.
        if (j !== jeton) return tenir(a)();
        bloc = (reseau.inviter ?? blocInviter)(a, code);
        placeInviter.replaceChildren(bloc.el);
        const e = c.salle();
        if (e) bloc.maj(e);
      },
      (e: unknown) => console.warn('Partie en direct : invitations indisponibles :', e),
    );
  }

  /** La salle n'est plus jouable : l'accueil du direct, avec la raison. */
  function fermerSalle(message: string): void {
    quitterSalle();
    o.canoniser('direct');
    montrerAccueil(message);
  }

  function quitterSalle(): void {
    jeton++;
    arreterQuestion();
    const c = cnx;
    cnx = null;
    lues = null;
    const b = bloc;
    bloc = null;
    placeInviter.replaceChildren();
    envoyer(b?.fermer());
    envoyer(c?.quitter());
  }

  function sortir(): void {
    quitterSalle();
    o.versCarte();
  }
  quitterPartie.addEventListener('click', sortir);

  /** L'adresse : #direct/CODE entre dans la salle, #direct montre l'accueil. */
  function suivreAdresse(): void {
    const segment = depuisAncre(location.hash)[1];
    if (!segment) return montrerAccueil();
    const code = lireCode(segment);
    if (!code) return montrerAccueil(T.code_invalide);
    if (cnx?.code === code) return;
    if (cnx) quitterSalle();
    montrerAccueil(T.connexion);
    const j = ++jeton;
    ouvrirSalle(code, nomDeDepart()).catch((e: unknown) => {
      if (j === jeton) fermerSalle(messageErreur(e));
    });
  }
  // Un autre lien de partie ouvert dans le même onglet : la vue ne change pas, l'adresse si.
  window.addEventListener('hashchange', () => {
    if (active && depuisAncre(location.hash)[0] === 'direct') suivreAdresse();
  });

  return {
    activer() {
      active = true;
      // Masquée par « Chargement… » (a-la-demande.ts) : cette vue se joue dessus.
      ctx.carte.masquer(false);
      ctx.terrains.montrer('monde');
      suivreAdresse();
    },
    desactiver() {
      active = false;
      quitterSalle();
      ecran = null;
      panneau.hidden = barre.hidden = true;
    },
    toucher(x, y, ev) {
      if (!ouverte() || posee!.q.forme !== 'toucher') return;
      const { q, debut } = posee!;
      ctx.mesures.toucher(ev, x, y, () => {
        const temps_ms = performance.now() - debut;
        const note: Note = affiche.noter(q, x, y);
        const touche = note.pick?.id ?? null;
        // Le lieu touché, neutre : juste ou faux ne se dit qu'à la correction.
        if (touche) t.carte.marquer(touche, 'choisi');
        repondre({ touche, juste: note.juste, note }, touche, temps_ms);
        return { pick: note.pick, cible: q.cible, juste: note.juste, distance_km: note.distance_km };
      });
    },
  };
}
