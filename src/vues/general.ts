// Vue « Classements » (bouton 🏆 de l'en-tête ; décisions « En-tête »,
// « Classements par épreuve » et « Barème et classements ») : d'abord mes
// places, le général puis chaque épreuve où mon pseudo est classé, avec rang et
// score (« 190/195 · 97 % », le général « 7,3 % » et « 91 justes sur 1 244 »
// au détail), de toujours ou de la semaine ; « Toutes les épreuves » montre les
// autres. Les lignes vont par mode, sous son titre : Chrono (le général en
// tête, qui n'additionne que lui), Sans faute ; puis par sujet, sous le
// sien (h4 : Pays, Capitales, Drapeaux, Océans et mers, Communes ; étude J2 § 8.3). Toucher une ligne
// ouvre ses dix premiers (blocClassement), « ‹ Classements » ramène à la
// liste. Les séries de chaque sujet viennent dans l'ordre de partout
// (décision « Écran Jouer », EPREUVES_SUJETS) : tous les pays, les
// continents ; la série unique des mers ; l'île. Le quiz général vient en
// dernier, son groupe à lui (« Quiz général », une ligne par difficulté :
// « Facile »), hors du général (étude J2 § 8.3, § 9.4).
// Lectures (D52 b, décision « Général à tous les sujets ») : à l'ouverture, le
// général et les seules épreuves où l'appareil a un record (ceux du profil du
// compte y sont, reçus à chaque ouverture de l'appli : src/sync/profil.ts,
// appliquer), plus les places déjà vues sur l'appareil ; le reste se lit à la
// demande, sujet par sujet (« Chercher mes places » sous « Toutes les
// épreuves »). Les épreuves d'un sujet sans épreuves classées (hors de
// EPREUVES_SUJETS, décision « Ouverture des épreuves d'un sujet », 12/11)
// n'y sont pas. Le nombre de joueurs classés de chaque épreuve vient d'une
// seule lecture (lireEffectifs, 15/12/2026) : il s'affiche aussi sur les
// lignes où je ne suis pas classé, lues ou non, même sans pseudo. Relu à chaque
// ouverture ; « Retour » ramène à la vue d'avant, « × » à la carte (main.ts).
import { clePseudo, difficulteQuiz, epreuvesClassees, lireRecords, modeEpreuve, MODES_EPREUVE, periodeSemaine, sujetEpreuve, type ModeClasse, type ModeEpreuve, type RecordChrono } from '../epreuve/chrono';
import { GENERAL, lireEffectifs, mesPlaces, type MaPlace } from '../epreuve/classement';
import { nomDifficulte, nomQuiz, nomSujet } from './arbre';
import { nomSerie } from './cibles';
import { blocClassement, inviteSansPseudo, lirePseudo, relancerAttente } from './classement';
import { creer, croix, type ContexteVue, type Vue } from './commun';
import { fmtJustesGeneral, fmtNombre, fmtTemps, fractionDe, nomMode, pourcentDe, scoreCourt } from './scores';
import { remplir, textes } from './textes';

const T = textes.chrono;
type Periode = 'toujours' | 'semaine';

/**
 * Nom affiché d'une épreuve : « Général », un continent, « Tous les pays »,
 * « La Réunion » pour les pays et les communes (clé `localiser`, inchangé) ;
 * le sujet devant la série pour les autres : « Capitales · Afrique » (étude
 * J2 § 3.2). Une série qui porte le nom de son sujet (la série unique des
 * mers, D44 a) le dit une fois : « Océans et mers », comme l'île se dit
 * « La Réunion » (« Chrono · Océans et mers »).
 */
export function nomEpreuve(epreuve: string): string {
  if (epreuve === GENERAL) return T.general_nom;
  // Le quiz : « Quiz général · Facile ».
  const d = difficulteQuiz(epreuve);
  if (d) return remplir(T.epreuve_sujet, { sujet: nomQuiz(), serie: nomDifficulte(d) });
  const [, cle, serie] = epreuve.split(':');
  if (serie === undefined) return nomSerie(epreuve);
  if (cle === 'localiser') return nomSerie(serie);
  const sujet = nomSujet(cle ?? '');
  const nom = nomSerie(serie);
  return nom === sujet ? nom : remplir(T.epreuve_sujet, { sujet, serie: nom });
}

/** Le nom d'une ligne du 🏆, sous le titre de son sujet : la série seule (« Océanie »), le général par son nom. */
function nomLigne(epreuve: string): string {
  const d = difficulteQuiz(epreuve);
  if (d) return nomDifficulte(d);
  const serie = epreuve.split(':')[2];
  return epreuve === GENERAL || serie === undefined ? nomEpreuve(epreuve) : nomSerie(serie);
}

const estModeEpreuve = (m: string | null): m is ModeEpreuve => (MODES_EPREUVE as readonly (string | null)[]).includes(m);

/** Les groupes du 🏆, dans l'ordre : les modes des épreuves, puis le quiz. */
const MODES_LISTES: readonly ModeClasse[] = [...MODES_EPREUVE, 'quiz'];

/** Le groupe d'une épreuve sous son mode : son sujet (h4), ou le quiz (ses difficultés, sans h4) ; null pour le général. */
const groupeDe = (epreuve: string): string | null => sujetEpreuve(epreuve) ?? (modeEpreuve(epreuve) === 'quiz' ? 'quiz' : null);

/** Titre du classement d'une épreuve : « Sans faute · Afrique » ; le général a le sien, le quiz son nom (« Quiz général · Facile »). */
export function titreEpreuve(epreuve: string): string {
  if (epreuve === GENERAL) return T.general_titre;
  const mode = modeEpreuve(epreuve);
  return estModeEpreuve(mode) ? remplir(T.bilan_titre, { mode: nomMode(mode), serie: nomEpreuve(epreuve) }) : nomEpreuve(epreuve);
}

/** « 1er sur 3 », « 4e sur 12 ». */
export function rangSur(rang: number, joueurs: number): string {
  return remplir(T.rang_sur, { rang: rang === 1 ? T.rang_1 : remplir(T.rang_n, { n: rang }), n: joueurs });
}

/** « aucun joueur », « 1 joueur », « 1 244 joueurs ». */
export function effectifTexte(n: number): string {
  return n === 0 ? T.effectif_0 : n === 1 ? T.effectif_1 : remplir(T.effectif_n, { n: fmtNombre(n) });
}

/** Les places déjà vues sur l'appareil (D52 b) : la clé du pseudo, et les épreuves où il en avait une. */
const CLE_VUES = 'terramemo.classements.vues';

function stockage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Les épreuves où ce pseudo avait une place, vue sur cet appareil ; vide pour un autre pseudo, sans stockage ou s'il est illisible. */
export function lireVues(pseudo: string): Set<string> {
  try {
    const v = JSON.parse(stockage()?.getItem(CLE_VUES) ?? 'null') as { pseudo?: unknown; epreuves?: unknown } | null;
    if (!v || v.pseudo !== clePseudo(pseudo) || !Array.isArray(v.epreuves)) return new Set();
    return new Set(v.epreuves.filter((e): e is string => typeof e === 'string'));
  } catch {
    return new Set();
  }
}

/** Ajoute ces épreuves aux places vues du pseudo (celles d'un autre pseudo sont oubliées). */
function garderVues(pseudo: string, epreuves: Iterable<string>): void {
  const vues = lireVues(pseudo);
  const avant = vues.size;
  for (const e of epreuves) if (e !== GENERAL) vues.add(e);
  if (vues.size === avant && avant) return;
  try {
    stockage()?.setItem(CLE_VUES, JSON.stringify({ pseudo: clePseudo(pseudo), epreuves: [...vues] }));
  } catch {
    // Sans stockage : elles se relisent par « Chercher mes places ».
  }
}

/**
 * Les épreuves à lire à l'ouverture du 🏆 pour cette période (D52 b) : parmi
 * `classees`, celles où l'appareil a un record de la période, plus les
 * places déjà vues (`vues`). Le général se lit toujours, à part.
 */
export function epreuvesALire(classees: readonly string[], records: ReadonlyMap<string, RecordChrono>, periode: string, vues: ReadonlySet<string>): string[] {
  return classees.filter((e) => vues.has(e) || records.has(periode === 'toujours' ? e : `${e}@${periode}`));
}

export function vueGeneral(ctx: ContexteVue, o: { retour: () => void; versCarte: () => void }): Vue {
  const panneau = creer('div', { class: 'essai-bilan panel', id: 'classement-general' });
  panneau.hidden = true;
  ctx.zone.append(panneau);
  let periode: Periode = 'toujours';
  // Seule la dernière lecture s'affiche (changement de période en cours de lecture).
  let lecture = 0;

  function boutonRetour(): HTMLButtonElement {
    const b = creer('button', { type: 'button', class: 'secondary', id: 'classement-retour' }, T.retour);
    b.addEventListener('click', () => o.retour());
    return b;
  }

  /**
   * Une ligne : sa place en petit tableau (choix de l'utilisateur, 12/11 :
   * Rang · Score · Temps, chaque case sa valeur et son détail dessous :
   * « 1er » sur « sur 2 », « 100 % » sur « 54/54 », « 7,3 % » sur
   * « 91/1 244 » au général, puis le temps), « pas encore classé » (lue, ou
   * sans pseudo), rien si elle n'est pas lue ; sans place, le nombre de
   * joueurs classés sous un tiret, dans la colonne du rang, s'il est lu
   * (`effectif`, choix de l'utilisateur, 15/12). Sous le titre de son sujet
   * (h4), la série seule : « Océanie », pas « Capitales · Océanie ». Le
   * bouton se lit d'une phrase (aria-label) ; l'en-tête des colonnes, visuel
   * seul, est dans groupes().
   */
  function ligne(epreuve: string, p: MaPlace | null, lue: boolean, effectif: number | null): HTMLLIElement {
    const nom = nomLigne(epreuve);
    const b = creer(
      'button',
      { type: 'button', class: 'essai-serie place-ligne', 'data-epreuve': epreuve },
      creer('span', { class: 'essai-serie-nom' }, nom, ...(!p && lue ? [creer('span', { class: 'essai-serie-detail' }, T.pas_classe)] : [])),
    );
    if (p) {
      const { place } = p;
      const general = epreuve === GENERAL;
      const pourcent = pourcentDe(epreuve, place) ?? scoreCourt(epreuve, place);
      const temps = fmtTemps(place.temps_ms);
      const cas = (classe: string, valeur: string, detail: string | null, titre?: string) =>
        creer('span', { class: `place-case ${classe}`, ...(titre ? { title: titre } : {}) }, creer('b', {}, valeur), ...(detail ? [creer('small', {}, detail)] : []));
      b.append(
        cas('place-rang', p.rang === 1 ? T.rang_1 : remplir(T.rang_n, { n: p.rang }), remplir(T.sur_n, { n: p.joueurs })),
        cas('place-score', pourcent, fractionDe(epreuve, place), general ? fmtJustesGeneral(place.justes) : undefined),
        cas('place-temps', temps, null),
      );
      const score = general ? `${fmtJustesGeneral(place.justes)} · ${pourcent}` : scoreCourt(epreuve, place);
      b.setAttribute('aria-label', remplir(T.place_lue, { nom, rang: rangSur(p.rang, p.joueurs), score, temps }));
    } else if (effectif !== null) {
      const texte = effectifTexte(effectif);
      b.append(creer('span', { class: 'place-case place-rang place-effectif' }, creer('b', {}, T.sans_rang), creer('small', {}, texte)));
      b.setAttribute('aria-label', [remplir(T.place_effectif, { nom, effectif: texte }), ...(lue ? [T.pas_classe] : [])].join(', '));
    }
    b.addEventListener('click', () => ouvrirEpreuve(epreuve));
    return creer('li', {}, b);
  }

  interface EtatListe {
    places: ReadonlyMap<string, MaPlace>;
    /** Lue : sa ligne dit « pas encore classé » quand elle n'a pas de place. */
    lue(epreuve: string): boolean;
    /** Les joueurs classés de chaque épreuve (absente : aucun) ; null tant qu'ils ne sont pas lus. */
    effectifs: ReadonlyMap<string, number> | null;
    /** Le bouton « Chercher mes places » d'un sujet (ou du quiz) dont des épreuves ne sont pas lues ; null : pas de bouton. */
    chercher?: (sujet: string) => HTMLElement | null;
  }

  /**
   * Les lignes de ces épreuves, par mode sous son titre (h3), puis par sujet
   * sous le sien (h4) ; le général en tête du Chrono ; le quiz en dernier,
   * sous « Quiz général », ses difficultés sans h4. Les modes et les sujets
   * sans ligne sont omis.
   */
  function groupes(epreuves: readonly string[], e: EtatListe): HTMLElement[] {
    const lignes = (es: readonly string[]) => creer('ul', { class: 'essai-series' }, ...es.map((x) => ligne(x, e.places.get(x) ?? null, e.lue(x), e.effectifs ? (e.effectifs.get(x) ?? 0) : null)));
    return MODES_LISTES.flatMap((m) => {
      const duMode = epreuves.filter((x) => modeEpreuve(x) === m);
      if (!duMode.length) return [];
      const titre = m === 'quiz' ? nomQuiz() : nomMode(m);
      const general = duMode.filter((x) => x === GENERAL);
      const sujets = [...new Set(duMode.map(groupeDe).filter((x) => x !== null))];
      return [
        creer(
          'section',
          { class: 'classements-groupe', 'data-mode': m },
          // L'en-tête des colonnes (Rang · Score · Temps) sur la ligne du titre du mode, s'il a des places.
          duMode.some((x) => e.places.has(x))
            ? creer(
                'div',
                { class: 'places-tete' },
                creer('h3', {}, titre),
                ...[T.colonne_rang, T.colonne_score, T.colonne_temps].map((c) => creer('span', { class: 'places-col', 'aria-hidden': 'true' }, c)),
              )
            : creer('h3', {}, titre),
          ...(general.length ? [lignes(general)] : []),
          ...sujets.map((su) => {
            const b = e.chercher?.(su) ?? null;
            // Le quiz n'a pas de sujet à nommer sous son titre : sa tête ne porte que « Chercher mes places », s'il y en a un.
            const tete = su === 'quiz' ? (b ? [creer('div', { class: 'classements-sujet-tete' }, creer('span'), b)] : []) : [creer('div', { class: 'classements-sujet-tete' }, creer('h4', {}, nomSujet(su)), ...(b ? [b] : []))];
            return creer('div', { class: 'classements-sujet', 'data-sujet': su }, ...tete, lignes(duMode.filter((x) => groupeDe(x) === su)));
          }),
        ),
      ];
    });
  }

  function liste(): void {
    const n = ++lecture;
    const boutons = (
      [
        ['toujours', T.toujours],
        ['semaine', T.semaine],
      ] as const
    ).map(([v, libelle]) => {
      const b = creer('button', { type: 'button', 'data-v': v, class: v === periode ? 'active' : '' }, libelle);
      b.addEventListener('click', () => {
        periode = v;
        liste();
      });
      return b;
    });
    const mes = creer('div', { id: 'classements-mes' });
    const etat = creer('p', { class: 'hint chrono-classement-etat' }, T.chargement);
    const autres = creer('div', { id: 'classements-autres' });
    autres.hidden = true;
    const plus = creer('button', { type: 'button', class: 'lien', id: 'classements-plus' }, T.toutes_epreuves);
    plus.hidden = true;
    plus.addEventListener('click', () => {
      autres.hidden = !autres.hidden;
      plus.textContent = autres.hidden ? T.toutes_epreuves : T.masquer_epreuves;
    });
    const pseudo = lirePseudo();
    panneau.replaceChildren(
      croix(o.versCarte),
      creer('div', { class: 'chrono-classement-tete' }, creer('h2', {}, T.classements_titre), creer('div', { class: 'seg', role: 'group', 'aria-label': T.periode }, ...boutons)),
      creer('p', { class: 'hint' }, pseudo ? T.classements_aide : inviteSansPseudo() ? T.classements_invite : T.classements_sans_pseudo),
      mes,
      etat,
      plus,
      autres,
      creer('div', { class: 'essai-actions' }, boutonRetour()),
    );
    const classees = epreuvesClassees();
    const toutes = [GENERAL, ...classees];
    const p = periode === 'toujours' ? 'toujours' : periodeSemaine(Date.now());
    // Les joueurs classés de chaque épreuve : une lecture, en même temps que les places ; sans eux (hors ligne), rien sous le tiret.
    let effectifs: ReadonlyMap<string, number> | null = null;
    const effectifsLus = lireEffectifs(p).then(
      (m) => m,
      () => null,
    );
    // Toutes les épreuves d'un coup, sans place (pas de pseudo, hors ligne).
    const sansPlaces = (texte: string, lue: boolean) => {
      etat.textContent = texte;
      etat.hidden = !texte;
      mes.replaceChildren(...groupes(toutes, { places: new Map(), lue: () => lue, effectifs }));
    };
    if (!pseudo) {
      sansPlaces('', true);
      void effectifsLus.then((m) => {
        if (n !== lecture || !m) return;
        effectifs = m;
        sansPlaces('', true);
      });
      return;
    }
    const places = new Map<string, MaPlace>();
    const lues = new Set<string>();
    // « Chercher mes places » : les sujets en cours de lecture, et ceux dont la dernière a échoué (hors ligne).
    // Gardés ici, car chaque dessiner() recrée les boutons : un sujet en cours ne se relance pas, un échec se voit.
    const enCours = new Set<string>();
    const echecs = new Set<string>();

    /** Lit ces épreuves (mesPlaces), puis redessine ; lève hors ligne. */
    async function lire(epreuves: readonly string[]): Promise<boolean> {
      const trouvees = await mesPlaces(p, pseudo!, epreuves);
      if (n !== lecture) return false;
      for (const e of epreuves) lues.add(e);
      for (const x of trouvees) places.set(x.epreuve, x);
      garderVues(pseudo!, trouvees.map((x) => x.epreuve));
      return true;
    }

    /** « Chercher mes places » d'un sujet : ses épreuves pas encore lues, à la demande (D52 b). */
    function chercher(sujet: string): HTMLElement | null {
      const aLire = toutes.filter((e) => !lues.has(e) && groupeDe(e) === sujet);
      if (!aLire.length) return null;
      const b = creer(
        'button',
        { type: 'button', class: 'lien classements-chercher', 'data-sujet': sujet },
        enCours.has(sujet) ? T.chargement : echecs.has(sujet) ? T.chercher_echec : T.chercher_places,
      );
      b.disabled = enCours.has(sujet);
      b.addEventListener('click', () => {
        if (enCours.has(sujet)) return;
        enCours.add(sujet);
        echecs.delete(sujet);
        // Les boutons du sujet (un par mode) disent tous la lecture en cours.
        dessiner();
        lire(aLire).then(
          (ok) => {
            enCours.delete(sujet);
            if (ok) dessiner();
          },
          () => {
            enCours.delete(sujet);
            if (n !== lecture) return;
            echecs.add(sujet);
            dessiner();
          },
        );
      });
      return b;
    }

    function dessiner(): void {
      const trouvees = toutes.filter((e) => places.has(e));
      const reste = toutes.filter((e) => !places.has(e));
      const e: EtatListe = { places, lue: (x) => lues.has(x), effectifs, chercher };
      if (!trouvees.length) {
        // Aucune place parmi celles lues : toutes les épreuves ici, le reste à chercher sujet par sujet.
        etat.textContent = T.classements_aucune;
        etat.hidden = false;
        mes.replaceChildren(...groupes(reste, e));
        autres.replaceChildren();
        plus.hidden = true;
        return;
      }
      etat.hidden = true;
      mes.replaceChildren(...groupes(trouvees, { places, lue: () => true, effectifs }));
      autres.replaceChildren(...groupes(reste, e));
      plus.hidden = !reste.length;
    }

    void (async () => {
      try {
        // Les scores faits hors ligne d'abord, pour que mes places les montrent.
        await relancerAttente().catch(() => null);
        if (n !== lecture) return;
        const aLire = [GENERAL, ...epreuvesALire(classees, lireRecords(stockage()), p, lireVues(pseudo))];
        const [ok, m] = await Promise.all([lire(aLire), effectifsLus]);
        effectifs = m;
        if (ok) dessiner();
      } catch {
        if (n === lecture) sansPlaces(T.indisponible, false);
      }
    })();
  }

  function ouvrirEpreuve(epreuve: string): void {
    lecture++;
    const versListe = creer('button', { type: 'button', class: 'secondary', id: 'classements-liste' }, T.retour_classements);
    versListe.addEventListener('click', () => liste());
    panneau.replaceChildren(
      croix(o.versCarte),
      creer('h2', {}, titreEpreuve(epreuve)),
      ...(epreuve === GENERAL ? [creer('p', { class: 'hint' }, T.general_aide)] : []),
      blocClassement(epreuve, T.classement_titre, undefined, periode),
      creer('div', { class: 'essai-actions' }, versListe, boutonRetour()),
    );
  }

  return {
    activer() {
      liste();
      panneau.hidden = false;
    },
    desactiver() {
      lecture++;
      panneau.hidden = true;
    },
  };
}
