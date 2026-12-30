// Écran des classements (🏆, src/vues/general.ts) : mes places d'abord, puis les
// dix premiers d'une épreuve ; toutes mes places d'une seule requête
// (ticket #38 : plus de bouton « Chercher mes places »).
// toutesMesPlaces(), lireEffectifs() et lireTableau() remplacés, DOM factice (tests/dom-factice.ts).
// Les scores en part de justes (décision « Barème et classements » du
// 12/11/2026, #30) ; Minute retiré, ses ids (`minute:…`) ni lus ni montrés.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enregistrerPartie, epreuvesClassees, idEpreuve, periodeSemaine } from '../src/epreuve/chrono';
import { installerDom, installerStockage, type El } from './dom-factice';

const toutesMesPlaces = vi.fn();
const lireTableau = vi.fn();
const lireEffectifs = vi.fn();
vi.mock('../src/epreuve/classement', () => ({
  GENERAL: 'general',
  toutesMesPlaces: (...a: unknown[]) => toutesMesPlaces(...a),
  lireEffectifs: (...a: unknown[]) => lireEffectifs(...a),
  lireTableau: (...a: unknown[]) => lireTableau(...a),
  publier: vi.fn(),
  placesDuPseudo: vi.fn(),
  pseudoDAutrui: async () => false,
}));

const { nomEpreuve, rangSur, titreEpreuve, vueGeneral } = await import('../src/vues/general');
const { remplir, textes } = await import('../src/vues/textes');
const { nomSujet } = await import('../src/vues/arbre');
const T = textes.chrono;

const EPREUVES_CLASSEES = epreuvesClassees();
const ILE = idEpreuve('reunion');
const AFR = idEpreuve('Africa');
const SF_EUR = idEpreuve('Europe', 'sansfaute');
/** Un record de Minute (retiré) resté sur l'appareil. */
const MIN_ILE = 'minute:localiser:reunion';
/** Une place (barème 2 : points = justes) sur `questions` questions. */
const place = (epreuve: string, justes: number, rang = 1, joueurs = 1, questions = justes, temps_ms = 0) => ({
  epreuve,
  place: { cle: 'michel', pseudo: 'Michel', points: justes, justes, questions, temps_ms },
  rang,
  joueurs,
});
const attendre = () => new Promise((r) => setTimeout(r, 0));
/** Un record de l'appareil dans ces épreuves (toujours et la semaine) : elles se lisent à l'ouverture. */
const records = (...epreuves: string[]) => {
  for (const e of epreuves) enregistrerPartie(localStorage, e, { points: 1, justes: 1, questions: 1, temps_ms: 1_000 }, Date.now());
};
/** toutesMesPlaces() : ces places, où qu'elles soient (la requête ne sait rien des records de l'appareil). */
const repondre = (places: ReturnType<typeof place>[]) => toutesMesPlaces.mockImplementation(async () => places);

let racine: El;
let retour: ReturnType<typeof vi.fn<() => void>>;
let versCarte: ReturnType<typeof vi.fn<() => void>>;
function ouvrir(): El {
  retour = vi.fn<() => void>();
  versCarte = vi.fn<() => void>();
  const zone = document.createElement('div') as unknown as El;
  racine = zone;
  const v = vueGeneral({ zone } as never, { retour, versCarte });
  v.activer();
  return zone.querySelector('#classement-general')!;
}
const lignes = (ul: string) => racine.querySelectorAll(`${ul} .essai-serie`).map((b) => b.dataset.epreuve);
/** Les titres des groupes (un par mode) d'une liste. */
const groupes = (ul: string) => racine.querySelectorAll(`${ul} .classements-groupe h3`).map((h) => h.textContent);
/** Les titres des sujets (h4) d'une liste, mode après mode. */
const sujets = (ul: string) => racine.querySelectorAll(`${ul} .classements-sujet h4`).map((h) => h.textContent);

beforeEach(() => {
  installerDom();
  installerStockage();
  toutesMesPlaces.mockReset();
  lireTableau.mockReset();
  lireEffectifs.mockReset();
  lireEffectifs.mockResolvedValue(new Map());
  lireTableau.mockResolvedValue({ places: [], moi: null, rang: null, joueurs: 0 });
});
afterEach(() => vi.unstubAllGlobals());

describe('écran des classements', () => {
  it('noms et rangs', () => {
    expect([nomEpreuve('general'), nomEpreuve(AFR), nomEpreuve(ILE), nomEpreuve(idEpreuve('tous')), nomEpreuve(SF_EUR)]).toEqual(['Général', 'Afrique', 'La Réunion', 'Tous les pays', 'Europe']);
    // Minute, retiré : plus de mode à nommer, la série seule (sans planter).
    expect([titreEpreuve('general'), titreEpreuve(AFR), titreEpreuve(SF_EUR), titreEpreuve(MIN_ILE)]).toEqual([
      'Classement général',
      'Chrono · Afrique',
      'Sans faute · Europe',
      'La Réunion',
    ]);
    expect([rangSur(1, 3), rangSur(4, 12)]).toEqual(['1er sur 3', '4e sur 12']);
  });

  it('noms avec le sujet : pays et communes inchangés, les autres sujets devant la série (étude J2 § 3.2)', () => {
    expect(nomEpreuve(idEpreuve('Africa', 'chrono', 'pays'))).toBe('Afrique');
    expect(nomEpreuve(idEpreuve('reunion', 'sansfaute', 'communes'))).toBe('La Réunion');
    // Le nom du sujet vient de textes.jouer.sujets, qui l'aura au lot de chaque sujet ; d'ici là, son id.
    expect(nomEpreuve(idEpreuve('Africa', 'chrono', 'capitales'))).toBe(remplir(textes.chrono.epreuve_sujet, { sujet: nomSujet('capitales'), serie: 'Afrique' }));
    // Le quiz (lot 4b) : « Quiz général · Facile », titre et nom ; une difficulté inconnue, sans planter.
    expect([nomEpreuve('quiz:general:facile'), titreEpreuve('quiz:general:expert')]).toEqual(['Quiz général · Facile', 'Quiz général · Expert']);
    expect(() => titreEpreuve('quiz:general:enfer')).not.toThrow();
    expect(titreEpreuve(idEpreuve('Africa', 'sansfaute', 'capitales'))).toBe(`Sans faute · ${nomEpreuve(idEpreuve('Africa', 'chrono', 'capitales'))}`);
  });

  it('les mers (lot 3b) : leur série unique porte le nom du sujet, dit une fois (« Océans et mers », comme « La Réunion »), jamais « Océans et mers · Océans et mers »', () => {
    expect([nomEpreuve('chrono:mers:mers'), nomEpreuve('sansfaute:mers:mers')]).toEqual(['Océans et mers', 'Océans et mers']);
    expect([titreEpreuve('chrono:mers:mers'), titreEpreuve('sansfaute:mers:mers')]).toEqual(['Chrono · Océans et mers', 'Sans faute · Océans et mers']);
  });

  it('mes places d’abord (général, puis les épreuves, par mode puis par sujet), les autres derrière « Toutes les épreuves »', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    // Le record de Minute (retiré) resté sur l'appareil : ni lu, ni montré.
    records(AFR, ILE, SF_EUR, MIN_ILE);
    repondre([place('general', 91, 2, 3, 120, 256_000), place(AFR, 31, 1, 1, 54, 185_000), place(ILE, 21, 2, 3, 24, 58_000), place(SF_EUR, 17, 1, 1, 18, 62_000), place(MIN_ILE, 1)]);
    const p = ouvrir();
    await attendre();
    // Une requête pour toutes ; la place de Minute (retiré) n'est pas montrée.
    expect(toutesMesPlaces).toHaveBeenCalledTimes(1);
    expect(toutesMesPlaces).toHaveBeenCalledWith('toujours', 'Michel');
    expect(lignes('#classements-mes')).toEqual(['general', AFR, ILE, SF_EUR]);
    expect(groupes('#classements-mes')).toEqual(['Chrono', 'Sans faute']);
    expect(sujets('#classements-mes')).toEqual(['Pays', 'Communes', 'Pays']);
    // Un petit tableau (choix du 12/11) : Rang · Score · Temps, chaque case sa valeur et son détail dessous. Le score en
    // part de justes, tronquée : le général à une décimale sur 3 067 (les silhouettes, les voisins, les villes, les habitants et les superficies compris) ; Sans faute sur la taille de la série.
    const mille = (3067).toLocaleString('fr-FR');
    const cases = (e: string) =>
      racine.querySelectorAll(`#classements-mes .essai-serie[data-epreuve="${e}"] .place-case`).map((c) => [c.querySelector('b')!.textContent, c.querySelector('small')?.textContent ?? null]);
    expect(cases('general')).toEqual([['2e', 'sur 3'], ['2,9\u00a0%', `91/${mille}`], ['4\u00a0min\u00a016', null]]);
    expect(cases(AFR)).toEqual([['1er', 'sur 1'], ['57\u00a0%', '31/54'], ['3\u00a0min\u00a005', null]]);
    expect(cases(ILE)).toEqual([['2e', 'sur 3'], ['87\u00a0%', '21/24'], ['58\u00a0s', null]]);
    expect(cases(SF_EUR)).toEqual([['1er', 'sur 1'], ['38\u00a0%', '17/44'], ['1\u00a0min\u00a002', null]]);
    // Le général dit ses justes en entier au survol ; chaque ligne se lit d'une phrase.
    expect(racine.querySelector('#classements-mes .essai-serie[data-epreuve="general"] .place-score')!.title).toBe(`91 justes sur ${mille}`);
    const lu = (e: string) => racine.querySelector(`#classements-mes .essai-serie[data-epreuve="${e}"]`)!.getAttribute('aria-label');
    expect(lu('general')).toBe(`Général : 2e sur 3, 91 justes sur ${mille} · 2,9\u00a0%, 4\u00a0min\u00a016`);
    expect(lu(AFR)).toBe('Afrique : 1er sur 1, 31/54 · 57\u00a0%, 3\u00a0min\u00a005');
    // L'en-tête des colonnes, sur la ligne du titre de chaque mode qui a des places (visuel seul).
    const tetes = racine.querySelectorAll('#classements-mes .places-tete');
    expect(tetes.map((x) => x.querySelectorAll('.places-col').map((c) => c.textContent))).toEqual([
      [T.colonne_rang, T.colonne_score, T.colonne_temps],
      [T.colonne_rang, T.colonne_score, T.colonne_temps],
    ]);
    expect(tetes.every((x) => x.querySelectorAll('.places-col').every((c) => c.getAttribute('aria-hidden') === 'true'))).toBe(true);
    // Sans place, ni score, ni temps, ni en-tête : seulement le nombre de joueurs classés (aucun ici).
    expect(racine.querySelectorAll('#classements-autres .place-case').every((c) => c.classList.contains('place-effectif'))).toBe(true);
    expect(racine.querySelectorAll('#classements-autres .places-tete')).toHaveLength(0);
    const plus = p.querySelector('#classements-plus')!;
    expect(p.querySelector('#classements-autres')!.hidden).toBe(true);
    plus.click();
    expect(p.querySelector('#classements-autres')!.hidden).toBe(false);
    expect(lignes('#classements-autres')).toEqual(EPREUVES_CLASSEES.filter((e) => ![AFR, ILE, SF_EUR].includes(e)));
    expect(groupes('#classements-autres')).toEqual(['Chrono', 'Sans faute', 'Quiz général']);
    expect(sujets('#classements-autres')).toEqual(['Pays', 'Capitales', 'Drapeaux', 'Silhouettes', 'Voisins', 'Villes', 'Habitants', 'Superficies', 'Océans et mers', 'Pays', 'Capitales', 'Drapeaux', 'Silhouettes', 'Voisins', 'Villes', 'Habitants', 'Superficies', 'Océans et mers', 'Communes']);
    expect(plus.textContent).toBe(T.masquer_epreuves);
    // Toutes lues : « pas encore classé », et plus aucun bouton pour les chercher (ticket #38).
    expect(racine.querySelector(`#classements-autres .essai-serie[data-epreuve="${idEpreuve('Asia')}"]`)!.getAttribute('aria-label')).toContain(T.pas_classe);
    expect(p.querySelectorAll('.classements-chercher')).toHaveLength(0);
    expect(p.querySelectorAll('#classements-autres .classements-sujet button')).toHaveLength(EPREUVES_CLASSEES.length - 3);
  });

  it('ticket #38 : des places prises sur un autre appareil, sans record ici, trouvées d’office, d’une seule lecture des places', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    const CAP_OCE = idEpreuve('Oceania', 'chrono', 'capitales');
    const SF_CAP = idEpreuve('tous', 'sansfaute', 'capitales');
    const DRA_OCE = idEpreuve('Oceania', 'chrono', 'drapeaux');
    const SF_MERS = idEpreuve('mers', 'sansfaute', 'mers');
    repondre([place('general', 53), place(AFR, 31), place(CAP_OCE, 12), place(DRA_OCE, 13), place(SF_CAP, 30), place(SF_MERS, 17)]);
    const p = ouvrir();
    await attendre();
    expect(toutesMesPlaces).toHaveBeenCalledTimes(1);
    expect(lignes('#classements-mes')).toEqual(['general', AFR, CAP_OCE, DRA_OCE, SF_CAP, SF_MERS]);
    expect(sujets('#classements-mes')).toEqual(['Pays', 'Capitales', 'Drapeaux', 'Capitales', 'Océans et mers']);
    // Sous le titre de son sujet (h4), la série seule : « Océanie », pas « Capitales · Océanie ».
    const nom = (e: string) => racine.querySelector(`#classements-mes .essai-serie[data-epreuve="${e}"] .essai-serie-nom`)!.textContent;
    expect([nom(CAP_OCE), nom(DRA_OCE)]).toEqual(['Océanie', 'Océanie']);
    expect(p.innerText).not.toContain('Capitales · Océanie');
    expect(p.innerText).not.toContain('Chercher mes places');
    // Un autre pseudo : sa propre requête.
    localStorage.setItem('terramemo.pseudo', 'Zoé');
    toutesMesPlaces.mockClear();
    ouvrir();
    await attendre();
    expect(toutesMesPlaces).toHaveBeenCalledWith('toujours', 'Zoé');
  });

  it('le quiz (lot 4b) : sous « Quiz général », la difficulté seule ; jamais dans le général', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    const FACILE = 'quiz:general:facile';
    const EXPERT = 'quiz:general:expert';
    repondre([place('general', 53), place(FACILE, 17, 2, 5, 20, 95_000), place(EXPERT, 9, 1, 1, 20, 160_000)]);
    ouvrir();
    await attendre();
    expect(lignes('#classements-mes')).toEqual(['general', FACILE, EXPERT]);
    expect(groupes('#classements-mes')).toEqual(['Chrono', 'Quiz général']);
    const nom = (e: string) => racine.querySelector(`#classements-mes .essai-serie[data-epreuve="${e}"] .essai-serie-nom`)!.textContent;
    expect(nom(FACILE)).toBe('Facile');
    // Le score en part de justes sur 20 : « 85 % », « 17/20 ».
    const cases = racine.querySelectorAll(`#classements-mes .essai-serie[data-epreuve="${FACILE}"] .place-case`).map((c) => [c.querySelector('b')!.textContent, c.querySelector('small')?.textContent ?? null]);
    expect(cases.slice(0, 2)).toEqual([['2e', 'sur 5'], ['85\u00a0%', '17/20']]);
  });

  it('les épreuves des capitales, des drapeaux et des mers sous « Capitales », « Drapeaux » et « Océans et mers », entre Pays et Communes ; la ligne des mers nomme sa série (« Océans et mers ») ; le quiz en dernier, son groupe à lui', async () => {
    const p = ouvrir();
    await attendre();
    const parMode = ['Pays', 'Capitales', 'Drapeaux', 'Silhouettes', 'Voisins', 'Villes', 'Habitants', 'Superficies', 'Océans et mers', 'Communes'];
    // Le quiz n'a pas de sujet (h4) : ses difficultés sous « Quiz général ».
    expect(sujets('#classements-mes')).toEqual([...parMode, ...parMode]);
    expect(groupes('#classements-mes')).toEqual(['Chrono', 'Sans faute', 'Quiz général']);
    expect(lignes('#classements-mes')).toEqual(['general', ...epreuvesClassees()]);
    expect(lignes('#classements-mes').slice(-4)).toEqual(['quiz:general:facile', 'quiz:general:moyen', 'quiz:general:difficile', 'quiz:general:expert']);
    const nomQuiz = p.querySelector('.essai-serie[data-epreuve="quiz:general:moyen"] .essai-serie-nom')!.textContent;
    expect(nomQuiz).toBe('Moyen');
    const nomMers = p.querySelector('.essai-serie[data-epreuve="sansfaute:mers:mers"] .essai-serie-nom')!.textContent;
    expect(nomMers).toBe('Océans et mers');
  });

  it('une ligne ouvre les dix premiers de son épreuve, « ‹ Classements » ramène à la liste', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    records(ILE);
    repondre([place(ILE, 21)]);
    const p = ouvrir();
    await attendre();
    p.querySelector(`.essai-serie[data-epreuve="${ILE}"]`)!.click();
    await attendre();
    expect(p.querySelector('h2')!.textContent).toBe('Chrono · La Réunion');
    expect(lireTableau).toHaveBeenCalledWith(ILE, 'toujours', 'Michel');
    p.querySelector('#classements-liste')!.click();
    await attendre();
    expect(p.querySelector('h2')!.textContent).toBe(T.classements_titre);
    p.querySelector('#classement-retour')!.click();
    expect(retour).toHaveBeenCalled();
  });

  it('« × » (#18), sur la liste comme sur le détail d’une épreuve : la carte, pas la vue d’avant', async () => {
    const p = ouvrir();
    await attendre();
    const x = p.querySelector('.croix')!;
    expect([x.textContent, x.getAttribute('aria-label'), x.getAttribute('title')]).toEqual(['×', textes.croix.carte, textes.croix.carte]);
    x.click();
    p.querySelector(`.essai-serie[data-epreuve="${ILE}"]`)!.click();
    await attendre();
    p.querySelector('.croix')!.click();
    expect(versCarte).toHaveBeenCalledTimes(2);
    expect(retour).not.toHaveBeenCalled();
  });

  it('« Cette semaine » relit mes places de la semaine, et l’épreuve ouverte s’y ouvre aussi', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    records(AFR);
    repondre([place(AFR, 31)]);
    const p = ouvrir();
    await attendre();
    p.querySelector('button[data-v="semaine"]')!.click();
    await attendre();
    const semaine = periodeSemaine(Date.now());
    expect(toutesMesPlaces).toHaveBeenLastCalledWith(semaine, 'Michel');
    p.querySelector(`.essai-serie[data-epreuve="${AFR}"]`)!.click();
    await attendre();
    expect(lireTableau).toHaveBeenCalledWith(AFR, semaine, 'Michel');
  });

  it('sans pseudo : toutes les épreuves, sans lecture de places', async () => {
    const p = ouvrir();
    await attendre();
    expect(toutesMesPlaces).not.toHaveBeenCalled();
    expect(lignes('#classements-mes')).toEqual(['general', ...EPREUVES_CLASSEES]);
    expect(groupes('#classements-mes')).toEqual(['Chrono', 'Sans faute', 'Quiz général']);
    expect(p.innerText).toContain(T.classements_sans_pseudo);
  });

  it('aucune place, ou hors ligne : le dire, et toutes les épreuves restent ouvrables', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    toutesMesPlaces.mockResolvedValue([]);
    let p = ouvrir();
    await attendre();
    // Une requête, sans place : toutes les épreuves, chacune « pas encore classé », sans bouton.
    expect(toutesMesPlaces).toHaveBeenCalledWith('toujours', 'Michel');
    expect(p.innerText).toContain(T.classements_aucune);
    expect(lignes('#classements-mes')).toHaveLength(EPREUVES_CLASSEES.length + 1);
    expect(racine.querySelectorAll('#classements-mes .classements-chercher')).toHaveLength(0);
    expect(racine.querySelector(`#classements-mes .essai-serie[data-epreuve="${idEpreuve('Asia')}"]`)!.getAttribute('aria-label')).toContain(T.pas_classe);
    toutesMesPlaces.mockRejectedValue(new Error('hors ligne'));
    p = ouvrir();
    await attendre();
    expect(p.innerText).toContain(T.indisponible);
    expect(lignes('#classements-mes')).toHaveLength(EPREUVES_CLASSEES.length + 1);
  });

  it('le nombre de joueurs classés, d’une seule lecture de la période, sur les lignes où je ne suis pas classé, lues ou non, et sans pseudo', async () => {
    localStorage.setItem('terramemo.pseudo', 'Michel');
    records(AFR);
    repondre([place(AFR, 31, 1, 3, 54)]);
    const ASIE = idEpreuve('Asia');
    lireEffectifs.mockResolvedValue(new Map([[AFR, 3], [ASIE, 1244], [ILE, 1]]));
    const p = ouvrir();
    await attendre();
    expect(lireEffectifs).toHaveBeenCalledTimes(1);
    expect(lireEffectifs).toHaveBeenCalledWith('toujours');
    const case_ = (e: string) => p.querySelector(`[data-epreuve="${e}"] .place-effectif`);
    // Classé : son rang « sur 3 », pas de case de plus.
    expect(case_(AFR)).toBeNull();
    expect(case_(ASIE)!.innerText).toContain(T.sans_rang);
    expect(case_(ASIE)!.innerText).toContain('1\u202f244 joueurs');
    expect(case_(ILE)!.innerText).toContain('1 joueur');
    expect(case_(SF_EUR)!.innerText).toContain('aucun joueur');
    expect(p.querySelector(`[data-epreuve="${ASIE}"]`)!.getAttribute('aria-label')).toBe(`Asie : 1\u202f244 joueurs au classement, ${T.pas_classe}`);
    // La semaine : sa propre lecture.
    p.querySelector('.seg [data-v="semaine"]')!.click();
    await attendre();
    expect(lireEffectifs).toHaveBeenLastCalledWith(periodeSemaine(Date.now()));
    // Sans pseudo, et hors ligne pour les effectifs : les lignes restent, sans nombre.
    localStorage.removeItem('terramemo.pseudo');
    lireEffectifs.mockRejectedValue(new Error('hors ligne'));
    const q = ouvrir();
    await attendre();
    expect(q.querySelectorAll('.place-effectif')).toHaveLength(0);
    lireEffectifs.mockResolvedValue(new Map([[ASIE, 2]]));
    const r = ouvrir();
    await attendre();
    expect(r.querySelector(`[data-epreuve="${ASIE}"] .place-effectif`)!.innerText).toContain('2 joueurs');
  });
});
