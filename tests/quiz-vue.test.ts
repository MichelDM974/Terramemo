// Vue du quiz général (src/vues/quiz.ts, lot 4b ; étude J2 § 9.3, décisions
// « Quiz général » et « Images d'une épreuve ») sur le DOM factice : une
// partie de 20 questions à 4 choix ou au toucher, son bilan (« 17/20 ·
// 85 % », détail par sujet, record de la difficulté), « Rejouer » et « Autre
// difficulté » ; la fin selon D55 a (un abandon après la première question
// montrée écrit un record ; pendant le chargement des images, rien ; la page
// fermée en pleine partie : elle compte au démarrage suivant) ; les
// drapeaux attendus au départ. Les questions sont fixées (option `tirer`),
// la carte, les mesures et le bloc du classement remplacés ; allumerZone
// aussi (la carte factice n'a pas de projection). Minuteries et
// performance.now() factices : le temps de réponse est celui qu'on avance.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idQuiz, lireRecords, recordDe } from '../src/epreuve/chrono';
import { chargerCapitales, oublierCapitales } from '../src/map/capitales';
import { chargerDrapeaux, oublierDrapeaux, type ChargerImage } from '../src/map/drapeaux';
import { chargerMers, oublierMers } from '../src/map/mers';
import type { Note } from '../src/map/pick';
import type { Pays } from '../src/map/types';
import { lireVilles } from '../src/map/villes';
import { graine } from '../src/quiz/hasard';
import { REGLES } from '../src/quiz/regles';
import type { Difficulte, Question, SujetQuiz } from '../src/quiz/types';
import { El, installerDom, installerStockage, continuer } from './dom-factice';

const blocClassement = vi.fn((_epreuve: string, _titre: string, _apres?: (pseudo: string) => Promise<unknown>) => new El('section'));
const publierPartie = vi.fn(async (_pseudo: string, _epreuve: string, _b: unknown) => ({ refuses: 0, echecs: 0, locaux: 0 }));
/** Le pseudo de l'appareil (lirePseudo) ; null : pas encore choisi. */
let pseudo: string | null = null;
vi.mock('../src/vues/classement', () => ({
  blocClassement: (...a: Parameters<typeof blocClassement>) => blocClassement(...a),
  publierPartie: (...a: Parameters<typeof publierPartie>) => publierPartie(...a),
  lirePseudo: () => pseudo,
}));
const allumerZone = vi.fn(() => false);
vi.mock('../src/vues/nommer', () => ({ allumerZone: (...a: unknown[]) => allumerZone(...(a as [])) }));

const { vueQuiz } = await import('../src/vues/quiz');
const { fmtTemps } = await import('../src/vues/scores');
const { remplir, textes } = await import('../src/vues/textes');
const pays = JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[];
const NOMS = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
const Q = textes.quiz;
const lireFs = async (chemin: string) => JSON.parse(readFileSync(`public${chemin}`, 'utf8')) as unknown;

/** 20 pays jouables d'Europe et d'Afrique, chacun une fois (tirage : jamais deux fois la même entité). */
const LIEUX = pays.filter((p) => p.statut === 'jouable' && (p.continent === 'Europe' || p.continent === 'Africa')).map((p) => p.id);

/** Une question : à 4 choix (la cible et 3 autres lieux) ou au toucher, du délai de sa difficulté. */
function question(sujet: SujetQuiz, cible: string, forme: 'qcm' | 'toucher', d: Difficulte, o: Partial<Question> = {}): Question {
  const r = REGLES[d];
  const autres = LIEUX.filter((x) => x !== cible).slice(0, 3);
  return {
    sujet,
    forme,
    cible,
    entites: [cible],
    delai_ms: forme === 'qcm' ? r.delai_qcm_ms : r.delai_toucher_ms,
    ...(forme === 'qcm' ? { choix: [autres[0]!, cible, autres[1]!, autres[2]!] } : {}),
    ...o,
  };
}

/** Une partie de cette difficulté sur des pays : ses QCM d'abord, puis ses touchers (la forme de REGLES). */
function partiePays(d: Difficulte): Question[] {
  const n = REGLES[d].qcm;
  return LIEUX.slice(0, 20).map((id, i) => question('pays', id, i < n ? 'qcm' : 'toucher', d));
}

/** Les avis du démarrage (option avis : l'accueil les montre). */
const avis: string[] = [];
/** Les touchers à rendre faux (leur numéro, à partir de 1). */
let faux = new Set<number>();
let touchers = 0;
/** ctx.ouvrirFiche (#34, lot F6) : une erreur du bilan touchée ; sans lui, les lignes restent du texte. */
let ouvrirFiche: ((terrain: string, id: string) => void) | undefined;

function contexte(tirer: (d: Difficulte) => Question[], chargerImage?: ChargerImage) {
  const zone = new El('main');
  const carte = {
    /** Les pastilles du monde cachées (décision du 16/11) : la dernière demande. */
    cacherPastilles: vi.fn<(oui: boolean) => void>(),
    etiqueter() {},
    effacerMarques: vi.fn(),
    marquer: vi.fn(),
    anneau() {},
    anneauEn() {},
    zoomer() {},
    vueEntiere: vi.fn(),
    noter: vi.fn((id: string) => (faux.has(++touchers) ? { pick: { id: 'BRA' }, juste: false, distance_km: 120 } : { pick: { id }, juste: true, distance_km: 0 })),
    projection: { scale: () => 1 },
    transfo: { k: 1 },
  };
  const donnees: { noms: Record<string, string>; entites: { pays: Pays }[]; mers?: unknown } = { noms: NOMS, entites: pays.map((p) => ({ pays: p })) };
  const monde = { nom: 'monde', carte, donnees, jouables: LIEUX, credit: null };
  const terrains = { monde, actif: 'monde', montrer: vi.fn(), deja: () => null, charger: vi.fn() };
  const mesures = { toucher: (_ev: unknown, _x: number, _y: number, f: () => unknown) => f() };
  // La fin d'une partie, dite à l'écran de connexion : rend si le bilan était caché à cet instant.
  const finDePartie = vi.fn(() => zone.querySelector('#quiz-bilan')?.hidden);
  const ctx = { carte, donnees, terrains, mesures, zone, finDePartie, ...(ouvrirFiche ? { ouvrirFiche } : {}) };
  const versJouer = vi.fn<(cible: string, message?: string) => void>();
  const versCarte = vi.fn<() => void>();
  const tire = vi.fn(tirer);
  const v = vueQuiz(ctx as never, { versJouer, versCarte, tirer: tire, maintenant: () => Date.parse('2026-11-16T08:00:00Z'), avis: (t) => avis.push(t), ...(chargerImage ? { chargerImage } : {}) });
  const el = (sel: string) => zone.querySelector(sel)!;
  const consigne = () => zone.querySelector('#barre-quiz .essai-consigne');
  /** Le bouton de ce choix dans la grille. */
  const bouton = (id: string) => zone.querySelectorAll('#barre-quiz .nommer-choix').find((b) => b.dataset.id === id)!;
  /** Répond à la question posée, juste ou fausse, après `ms`. */
  const repondre = (juste = true, ms = 1_000) => {
    vi.advanceTimersByTime(ms);
    const id = consigne()!.dataset.cible!;
    if (consigne()!.dataset.forme === 'qcm') bouton(juste ? id : zone.querySelectorAll('#barre-quiz .nommer-choix').find((b) => b.dataset.id !== id)!.dataset.id!).click();
    else {
      if (!juste) faux.add(touchers + 1);
      v.toucher?.(0, 0, {} as PointerEvent);
    }
  };
  /** La rétroaction passée : la pause d'une réponse juste (0,9 s) ; après une erreur, « Continuer » (la correction attend le toucher). */
  const suivante = () => {
    vi.advanceTimersByTime(1_800);
    continuer(zone);
  };
  /** La question est-elle montrée (énoncé, temps) ? */
  const montree = () => !el('#barre-quiz').hidden && !el('#barre-quiz .essai-ligne').hidden && consigne()?.dataset.cible !== undefined;
  const lancer = (d: Difficulte = 'moyen') => {
    v.activer();
    v.lancer(d);
  };
  return { v, zone, carte, donnees, el, consigne, bouton, repondre, suivante, montree, versJouer, versCarte, lancer, tire, finDePartie };
}

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
  installerStockage();
  blocClassement.mockClear();
  publierPartie.mockClear();
  pseudo = null;
  allumerZone.mockClear();
  faux = new Set();
  touchers = 0;
  ouvrirFiche = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('une partie du quiz', () => {
  it('20 questions : le compte, la jauge à son délai (10 s à 4 choix, 15 s au toucher en moyen), la grille cachée pour un toucher, la vue du monde remise', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    expect(p.montree()).toBe(true);
    expect(p.el('#barre-quiz .essai-compte').textContent).toBe(`1 / 20 · ${remplir(textes.epreuves.juste_1, { n: 0 })}`);
    expect(p.el('.chrono-secondes').textContent).toBe('10 s');
    expect(p.el('#barre-quiz .nommer-grille').hidden).toBe(false);
    expect(p.consigne()!.textContent).toBe(textes.sujets.pays.consigne_nommer);
    // QCM : la zone allumée ; un toucher de la carte n'y répond pas.
    expect(allumerZone).toHaveBeenCalledTimes(1);
    p.v.toucher?.(0, 0, {} as PointerEvent);
    expect(p.carte.noter).not.toHaveBeenCalled();
    for (let i = 0; i < 10; i++) {
      p.repondre();
      p.suivante();
    }
    // Le premier toucher : la grille cachée, l'énoncé nomme le lieu, la vue du monde remise, 15 s.
    expect(p.el('#barre-quiz .nommer-grille').hidden).toBe(true);
    expect(p.consigne()!.dataset.forme).toBe('toucher');
    expect(p.consigne()!.textContent).toContain(NOMS[LIEUX[10]!]!);
    expect(p.carte.vueEntiere).toHaveBeenCalled();
    expect(p.el('.chrono-secondes').textContent).toBe('15 s');
    expect(p.el('#barre-quiz .essai-compte').textContent).toBe(`11 / 20 · ${remplir(textes.epreuves.justes, { n: 10 })}`);
  });

  it('jouée jusqu’au bout, 17 justes : bilan « 17/20 · 85 % », le temps, le détail par sujet, le premier record de la difficulté, les ratés', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    const fausses = new Set([2, 11, 19]);
    for (let i = 0; i < 20; i++) {
      p.repondre(!fausses.has(i));
      p.suivante();
    }
    const bilan = p.el('#quiz-bilan');
    expect(bilan.hidden).toBe(false);
    expect(p.el('#barre-quiz').hidden).toBe(true);
    expect(bilan.querySelector('h2')!.textContent).toBe('Quiz général · Moyen');
    expect(bilan.querySelector('.chrono-score')!.textContent).toBe('17/20 · 85 %');
    expect(bilan.querySelector('.quiz-sujets')!.textContent).toBe('Pays 17/20');
    expect(bilan.querySelectorAll('p.hint')[0]!.textContent).not.toContain('abandonnée');
    expect(bilan.querySelector('.chrono-record')!.textContent).toBe(Q.premier_record);
    expect(bilan.querySelectorAll('.essai-rates li')).toHaveLength(3);
    // Le record de toujours et de la semaine, sous l'id de la difficulté ; le classement de la difficulté.
    const r = lireRecords(localStorage);
    const rec = recordDe(r, idQuiz('moyen'), 'toujours')!;
    expect(rec).toMatchObject({ justes: 17, points: 17, questions: 20 });
    // Le temps de chaque réponse, la pause de la rétroaction exclue : au moins 1 s chacune.
    expect(rec.temps_ms).toBeGreaterThanOrEqual(20_000);
    expect(bilan.querySelectorAll('p.hint')[0]!.textContent).toBe(remplir(textes.chrono.bilan_detail, { temps: fmtTemps(rec.temps_ms) }));
    expect(blocClassement.mock.calls.at(-1)![0]).toBe('quiz:general:moyen');
  });

  it('« Rejouer » : un nouveau tirage de la même difficulté ; « Autre difficulté » : les difficultés dans Jouer ; « × » : la carte', () => {
    const p = contexte(partiePays);
    p.lancer('expert');
    for (let i = 0; i < 20; i++) {
      p.repondre(true, 500);
      p.suivante();
    }
    expect(p.tire).toHaveBeenCalledTimes(1);
    // La fin de la partie dite à l'écran de connexion (session perdue), le bilan montré, avant « Rejouer ».
    expect(p.finDePartie.mock.results.map((r) => r.value)).toEqual([false]);
    p.el('#quiz-rejouer').click();
    expect(p.tire).toHaveBeenCalledTimes(2);
    expect(p.tire).toHaveBeenLastCalledWith('expert', expect.any(Function));
    expect(p.montree()).toBe(true);
    expect(p.el('#quiz-bilan').hidden).toBe(true);
    // 6 s au QCM en expert.
    expect(p.el('.chrono-secondes').textContent).toBe('6 s');
    for (let i = 0; i < 20; i++) {
      p.repondre(true, 500);
      p.suivante();
    }
    // Le même score, pas plus rapide : « Record : 20/20 · 100 % en 10 s ».
    expect(p.el('#quiz-bilan .chrono-record').textContent).toContain('20/20');
    p.el('#quiz-autre').click();
    expect(p.versJouer).toHaveBeenCalledWith('jouer/quiz');
    expect(p.el('#quiz-bilan').hidden).toBe(true);
    p.lancer('expert');
    for (let i = 0; i < 20; i++) {
      p.repondre(true, 500);
      p.suivante();
    }
    p.el('#quiz-bilan .croix').click();
    expect(p.versCarte).toHaveBeenCalled();
  });

  it('le délai écoulé : la question est fausse, la bonne réponse en vert, tout son délai compté', () => {
    const p = contexte(partiePays);
    p.lancer('facile');
    vi.advanceTimersByTime(10_000);
    const id = p.consigne()!.dataset.cible!;
    expect(p.bouton(id).classList.contains('juste')).toBe(true);
    expect(p.el('#barre-quiz .essai-retro').textContent).toBe(remplir(Q.expire_qcm, { cible: NOMS[id]! }));
    p.suivante();
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('2 / 20')).toBe(true);
  });

  it('une erreur : la correction reste jusqu’au toucher (« Continuer », ou la carte), hors du temps compté ; une réponse juste continue seule', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    const continuerEl = () => p.el('#quiz-continuer');
    expect(continuerEl().hidden).toBe(true);
    // Un QCM faux : une minute plus tard, la même question et sa correction, « Continuer » montré.
    const q1 = p.consigne()!.dataset.cible!;
    p.repondre(false);
    expect(continuerEl().hidden).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(p.consigne()!.dataset.cible).toBe(q1);
    expect(p.bouton(q1).classList.contains('juste')).toBe(true);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('1 / 20')).toBe(true);
    continuerEl().click();
    expect(p.consigne()!.dataset.cible).not.toBe(q1);
    expect(continuerEl().hidden).toBe(true);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('2 / 20')).toBe(true);
    // Une réponse juste : sa pause de 0,9 s, sans « Continuer ».
    p.repondre();
    expect(continuerEl().hidden).toBe(true);
    vi.advanceTimersByTime(900);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('3 / 20')).toBe(true);
    // Le temps écoulé : une erreur aussi, qui attend.
    vi.advanceTimersByTime(10_000 + 60_000);
    expect(continuerEl().hidden).toBe(false);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('3 / 20')).toBe(true);
    // Un toucher de la carte passe à la suite, sans répondre à rien (un QCM ignore la carte).
    p.v.toucher?.(0, 0, {} as PointerEvent);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('4 / 20')).toBe(true);
    for (let i = 3; i < 10; i++) {
      p.repondre();
      vi.advanceTimersByTime(900);
    }
    // Au toucher : un toucher faux, puis le second toucher d'un doigt qui tapote (avant la garde) ne passe pas ; plus
    // tard, il passe, et ne compte pas pour une réponse à la question suivante.
    expect(p.consigne()!.dataset.forme).toBe('toucher');
    const q11 = p.consigne()!.dataset.cible!;
    p.repondre(false);
    expect(p.carte.noter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    p.v.toucher?.(0, 0, {} as PointerEvent);
    expect(p.consigne()!.dataset.cible).toBe(q11);
    vi.advanceTimersByTime(30_000);
    p.v.toucher?.(0, 0, {} as PointerEvent);
    expect(p.consigne()!.dataset.cible).not.toBe(q11);
    expect(p.carte.noter).toHaveBeenCalledTimes(1);
    expect(p.el('#barre-quiz .essai-compte').textContent.startsWith('12 / 20')).toBe(true);
    // « Abandonner » pendant qu'une correction attend : le bilan, « Continuer » retiré ; aucune attente dans le temps.
    p.repondre(false);
    vi.advanceTimersByTime(45_000);
    p.el('#quiz-abandonner').click();
    expect(p.el('#quiz-bilan').hidden).toBe(false);
    expect(continuerEl().hidden).toBe(true);
    // 11 réponses à 1 s (8 justes, 3 fausses) et le délai écoulé (10 s) ; les 8 questions pas jouées, rien :
    // des 135 s passées devant une correction, rien non plus.
    const rec = recordDe(lireRecords(localStorage), idQuiz('moyen'), 'toujours')!;
    expect(rec).toMatchObject({ justes: 8, questions: 20, temps_ms: 11 * 1_000 + 10_000 });
  });
});

describe('fin d’une partie (D55 a)', () => {
  it('un abandon après la première question écrit un record : le score acquis, les questions pas jouées à 0 et sans temps', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    p.repondre(true, 3_000);
    p.suivante();
    p.el('#quiz-abandonner').click();
    const bilan = p.el('#quiz-bilan');
    expect(bilan.hidden).toBe(false);
    expect(bilan.querySelector('.chrono-score')!.textContent).toBe('1/20 · 5 %');
    expect(bilan.querySelectorAll('p.hint')[0]!.textContent).toBe(`En 3\u00a0s · ${remplir(Q.abandonne, { n: 2 })}`);
    expect(bilan.querySelector('.quiz-sujets')).toBeNull();
    expect(recordDe(lireRecords(localStorage), idQuiz('moyen'), 'toujours')).toMatchObject({ justes: 1, questions: 20, temps_ms: 3_000 });
    expect(p.versJouer).not.toHaveBeenCalled();
    // La question sans réponse est dans les ratés, pas les 18 jamais montrées.
    expect(bilan.querySelectorAll('.essai-rates li')).toHaveLength(1);
    expect(bilan.querySelectorAll('.essai-rates li')[0]!.textContent).toBe(remplir(Q.bilan_sans_reponse, { cible: NOMS[LIEUX[1]!]! }));
  });

  it('un abandon pendant la rétroaction de la question 5 : « à la question 5 », pas à la 6, jamais montrée', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    for (let i = 0; i < 4; i++) {
      p.repondre();
      p.suivante();
    }
    p.repondre();
    vi.advanceTimersByTime(300);
    p.el('#quiz-abandonner').click();
    expect(p.el('#quiz-bilan').querySelector('.chrono-score')!.textContent).toBe('5/20 · 25 %');
    expect(p.el('#quiz-bilan').querySelectorAll('p.hint')[0]!.textContent).toContain(remplir(Q.abandonne, { n: 5 }));
  });

  it('dès la première question montrée, sans réponse : quitter la vue la fait compter (0/20), le bilan au retour', () => {
    const p = contexte(partiePays);
    p.lancer('facile');
    p.v.desactiver();
    expect(recordDe(lireRecords(localStorage), idQuiz('facile'), 'toujours')).toMatchObject({ justes: 0, questions: 20, temps_ms: 0 });
    expect(p.v.aMontrer?.()).toBe(true);
    expect(p.v.redirection?.()).toBeNull();
    p.v.activer();
    expect(p.el('#quiz-bilan').hidden).toBe(false);
    expect(p.el('#barre-quiz').hidden).toBe(true);
  });
});

describe('une page fermée en pleine partie (D55 a)', () => {
  const CLE = 'terramemo.quiz.en_cours';
  const enCours = () => JSON.parse(localStorage.getItem(CLE) ?? 'null') as { epreuve: string; score: Record<string, number> } | null;

  it('la partie en cours est gardée dès sa première question montrée, à son score acquis à chaque réponse, et retirée au bilan', () => {
    const p = contexte(partiePays);
    p.lancer('moyen');
    expect(enCours()).toEqual({ epreuve: idQuiz('moyen'), score: { points: 0, justes: 0, questions: 20, temps_ms: 0 } });
    p.repondre(true, 3_000);
    expect(enCours()!.score).toMatchObject({ justes: 1, temps_ms: 3_000 });
    p.suivante();
    p.el('#quiz-abandonner').click();
    expect(enCours()).toBeNull();
  });

  it('au démarrage suivant (la vue recréée), elle compte comme un abandon : le record, le profil, la publication sous le pseudo', () => {
    pseudo = 'Michel';
    const p = contexte(partiePays);
    p.lancer('moyen');
    p.repondre(true, 3_000);
    // La page se ferme ici (rechargée, appli tuée) : ni bilan, ni record.
    expect(recordDe(lireRecords(localStorage), idQuiz('moyen'), 'toujours')).toBeNull();
    avis.length = 0;
    contexte(partiePays);
    expect(recordDe(lireRecords(localStorage), idQuiz('moyen'), 'toujours')).toMatchObject({ justes: 1, questions: 20, temps_ms: 3_000 });
    // Le joueur le sait : l'avis pour l'accueil, une seule fois.
    expect(avis).toEqual(['Ton quiz interrompu (Moyen) a compté : 1/20 · 5\u00a0%.']);
    expect(enCours()).toBeNull();
    expect(publierPartie).toHaveBeenCalledTimes(1);
    expect(publierPartie.mock.calls[0]!.slice(0, 2)).toEqual(['Michel', idQuiz('moyen')]);
    // Une fois : la vue recréée encore n'y revient pas.
    contexte(partiePays);
    expect(publierPartie).toHaveBeenCalledTimes(1);
    expect(avis).toHaveLength(1);
  });

  it('une entrée que les règles refuseraient (20/20 en 1 ms) ou illisible : retirée, aucun record', () => {
    localStorage.setItem(CLE, JSON.stringify({ epreuve: idQuiz('facile'), score: { points: 20, justes: 20, questions: 20, temps_ms: 1 } }));
    contexte(partiePays);
    expect(enCours()).toBeNull();
    expect(recordDe(lireRecords(localStorage), idQuiz('facile'), 'toujours')).toBeNull();
    localStorage.setItem(CLE, '{');
    avis.length = 0;
    contexte(partiePays);
    expect(localStorage.getItem(CLE)).toBeNull();
    expect(publierPartie).not.toHaveBeenCalled();
    expect(avis).toEqual([]);
  });
});

describe('les drapeaux attendus au départ (décision « Images d’une épreuve »)', () => {
  let faites: { a: string; ok: () => void; ko: () => void }[] = [];
  const charger: ChargerImage = (a) =>
    new Promise<void>((ok, ko) => {
      faites.push({ a, ok, ko: () => ko(new Error('hors ligne')) });
    });
  beforeEach(async () => {
    faites = [];
    oublierDrapeaux();
    await chargerDrapeaux(lireFs);
  });
  /** Deux questions de drapeaux (un QCM à 4 images, un toucher à son image), le reste des pays. */
  const avecDrapeaux = (d: Difficulte) => partiePays(d).map((q, i) => (i === 0 || i === 19 ? { ...q, sujet: 'drapeaux' as const } : q));

  it('la première question n’apparaît qu’au dernier drapeau chargé (4 choix + 1 énoncé), « Chargement des drapeaux… n / N » au-delà de 150 ms', async () => {
    const p = contexte(avecDrapeaux, charger);
    p.lancer('moyen');
    expect(faites).toHaveLength(5);
    expect(p.el('#barre-quiz').hidden).toBe(true);
    vi.advanceTimersByTime(150);
    expect(p.el('#quiz-chargement').hidden).toBe(false);
    vi.advanceTimersByTime(100);
    expect(p.el('#quiz-chargement').textContent).toBe(remplir(textes.chrono.chargement_images, { n: 0, total: 5 }));
    for (const f of faites.slice(0, 4)) f.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(p.montree()).toBe(false);
    // Rien ne compte tant qu'on attend : ni record, ni partie gardée pour le démarrage suivant, ni toucher.
    expect(lireRecords(localStorage).size).toBe(0);
    expect(localStorage.getItem('terramemo.quiz.en_cours')).toBeNull();
    faites[4]!.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(p.montree()).toBe(true);
    expect(p.el('#quiz-chargement').hidden).toBe(true);
    // Le QCM des drapeaux : des boutons-images nommés « Choix 1 » à « Choix 4 ».
    expect(p.zone.querySelectorAll('#barre-quiz .nommer-choix-image')).toHaveLength(4);
    expect(p.zone.querySelectorAll('#barre-quiz .nommer-choix')[0]!.getAttribute('aria-label')).toBe(remplir(textes.drapeaux.choix, { n: 1 }));
  });

  it('un drapeau en échec : « Réessayer », qui ne redemande que lui ; puis la partie part', async () => {
    const p = contexte(avecDrapeaux, charger);
    p.lancer('moyen');
    for (const f of faites.slice(0, 4)) f.ok();
    faites[4]!.ko();
    await vi.advanceTimersByTimeAsync(300);
    expect(p.el('#quiz-reessayer').hidden).toBe(false);
    expect(p.el('#quiz-chargement').classList.contains('echec')).toBe(true);
    const avant = faites.length;
    p.el('#quiz-reessayer').click();
    // Les déjà chargées ne repartent pas (drapeaux.ts, attendreImages).
    expect(faites.length - avant).toBeLessThanOrEqual(1);
    for (const f of faites.slice(avant)) f.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(p.montree()).toBe(true);
  });

  it('un abandon pendant le chargement ne compte pas : retour aux difficultés, le message, aucun record', async () => {
    const p = contexte(avecDrapeaux, charger);
    p.lancer('difficile');
    vi.advanceTimersByTime(300);
    p.el('#quiz-abandonner').click();
    expect(p.versJouer).toHaveBeenCalledWith('jouer/quiz', Q.abandon_chargement);
    expect(lireRecords(localStorage).size).toBe(0);
    expect(p.el('#quiz-bilan').hidden).toBe(true);
    // Quitter la vue pendant le chargement : de même (le message à Jouer, par la redirection).
    p.lancer('difficile');
    p.v.desactiver();
    expect(lireRecords(localStorage).size).toBe(0);
    expect(p.v.aMontrer?.()).toBe(false);
    expect(p.v.redirection?.()).toEqual({ cible: 'jouer/quiz', message: Q.abandon_chargement });
  });
});

describe('les capitales (D49 d, § 9.2)', () => {
  beforeEach(async () => {
    oublierCapitales();
    await chargerCapitales(lireFs);
  });

  it('au facile, l’énoncé du QCM nomme le pays (« Quelle est la capitale du Japon ? ») ; au toucher, la capitale du tirage est celle qu’on montre', async () => {
    const { capitalesChargees } = await import('../src/map/capitales');
    const bol = capitalesChargees()!.parPays.get('BOL')!;
    const autre = bol.justes.find((c) => c.q !== bol.epreuve.q)!;
    const qs = partiePays('difficile').map((q, i) =>
      i === 0 ? question('capitales', 'JPN', 'qcm', 'difficile', { nomme: true, indice: capitalesChargees()!.parPays.get('JPN')!.principale.q }) : i === 8 ? question('capitales', 'BOL', 'toucher', 'difficile', { indice: autre.q }) : q,
    );
    const p = contexte(() => qs);
    p.lancer('difficile');
    expect(p.consigne()!.textContent).toBe('Quelle est la capitale du Japon ?');
    expect(p.bouton('JPN').textContent).toBe('Tokyo');
    for (let i = 0; i < 8; i++) {
      p.repondre();
      p.suivante();
    }
    expect(p.consigne()!.dataset.cible).toBe('BOL');
    expect(p.consigne()!.textContent).toContain(autre.nom);
  });

  it('au bilan, une capitale ratée ouvre la fiche de son pays, sur le monde ; une question sans réponse aussi ; au retour, le focus à la ligne (#34, lot F6)', () => {
    const fiches: string[] = [];
    ouvrirFiche = (terrain, id) => void fiches.push(`${terrain}:${id}`);
    const qs = partiePays('moyen').map((q, i) => (i === 0 ? question('capitales', 'JPN', 'qcm', 'moyen') : q));
    const p = contexte(() => qs);
    p.lancer('moyen');
    // La capitale du Japon ratée (un leurre choisi), puis l'abandon : la deuxième question reste sans réponse.
    p.repondre(false);
    p.suivante();
    p.el('#quiz-abandonner').click();
    const bilan = p.el('#quiz-bilan');
    const boutons = bilan.querySelectorAll('.essai-rates li button.ligne-fiche');
    expect(boutons.slice(0, 2).map((b) => b.dataset.id)).toEqual(['JPN', qs[1]!.cible]);
    const texte = boutons[0]!.querySelector('.ligne-fiche-texte')!.textContent;
    expect(texte).toContain('Tokyo');
    // Le nom du lieu de la fiche (le pays), puis le texte de la ligne.
    expect(boutons[0]!.getAttribute('aria-label')).toBe(remplir(textes.bilan.fiche_ligne, { nom: NOMS.JPN!, texte }));
    boutons[0]!.click();
    expect(fiches).toEqual(['monde:JPN']);
    p.v.desactiver();
    p.v.activer();
    expect(bilan.hidden).toBe(false);
    expect((document as unknown as { activeElement?: unknown }).activeElement).toBe(boutons[0]);
  });
});

// Décision « Pastilles cachées pendant une question de mer » (16/11/2026) :
// question par question dans le quiz, cachées pour une mer, rendues pour un
// autre sujet, au bilan et à l'abandon.
describe('pastilles des micro-États et questions de mer (décision du 16/11)', () => {
  /** 20 questions de pays en moyen, dont une mer à 4 choix (la 2e) et deux mers au toucher (11e et 13e). */
  function partieMeleee(d: Difficulte): Question[] {
    const q = partiePays(d);
    q[1] = question('mers', 'medit', 'qcm', d, { choix: ['noire', 'medit', 'baltique', 'rouge'] });
    q[10] = question('mers', 'noire', 'toucher', d);
    q[12] = question('mers', 'baltique', 'toucher', d);
    return q;
  }
  async function meleee() {
    oublierMers(async (f) => readFileSync(`public/geo/${f}`, 'utf8'));
    const couche = await chargerMers();
    const p = contexte(partieMeleee);
    p.donnees.mers = couche.mers;
    /** Les pastilles cachées à cet instant (la dernière demande à la carte ; rendues avant toute demande). */
    const cachees = () => p.carte.cacherPastilles.mock.calls.at(-1)?.[0] ?? false;
    return { ...p, cachees };
  }

  it('cachées pour chaque question de mer (4 choix ou toucher), rendues pour un pays, puis au bilan', async () => {
    const p = await meleee();
    p.lancer('moyen');
    const vues: [string, boolean][] = [];
    for (let i = 0; i < 20; i++) {
      vues.push([p.consigne()!.dataset.cible!, p.cachees()]);
      p.repondre();
      p.suivante();
    }
    const mers = new Set(['medit', 'noire', 'baltique']);
    expect(vues.filter(([, c]) => c).map(([id]) => id)).toEqual(['medit', 'noire', 'baltique']);
    for (const [id, c] of vues) expect(c, id).toBe(mers.has(id));
    expect(p.el('#quiz-bilan').hidden).toBe(false);
    expect(p.cachees()).toBe(false);
  });

  it('« Abandonner » ou la vue quittée pendant une question de mer : rendues', async () => {
    for (const fin of ['abandonner', 'quitter'] as const) {
      const p = await meleee();
      p.lancer('moyen');
      p.repondre();
      p.suivante();
      expect(p.consigne()!.dataset.cible).toBe('medit');
      expect(p.cachees(), fin).toBe(true);
      if (fin === 'abandonner') p.el('#quiz-abandonner').click();
      else p.v.desactiver();
      expect(p.cachees(), fin).toBe(false);
    }
  });
});

describe('une partie de défi (#9)', () => {
  it('le tirage vient de sa graine ; ni record, ni classement, ni partie en cours ; un abandon va au bilan du défi, le score acquis', () => {
    const p = contexte(partiePays);
    const bilanDefi = new El('div');
    const defi = { graine: 42, noter: vi.fn(), bilan: vi.fn(() => bilanDefi), revenir: vi.fn() };
    p.v.activer();
    p.v.lancer('moyen', defi as never);
    const hasard = p.tire.mock.calls[0] as unknown as [string, () => number];
    expect(hasard[1]()).toBe(graine(42)());
    p.repondre(true, 1_000);
    p.suivante();
    expect(localStorage.getItem('terramemo.quiz.en_cours')).toBeNull();
    p.el('#quiz-abandonner').click();
    expect(defi.noter).toHaveBeenLastCalledWith({ points: 1, justes: 1, questions: 20, temps_ms: 1_000 });
    expect(defi.bilan).toHaveBeenCalledWith({ points: 1, justes: 1, questions: 20, temps_ms: 1_000 });
    expect(lireRecords(localStorage).size).toBe(0);
    expect(blocClassement).not.toHaveBeenCalled();
    expect(p.zone.querySelector('#quiz-rejouer')).toBeNull();
    expect(p.zone.querySelector('.defier')).toBeNull();
    // La partie suivante redevient une partie comme les autres, qu'on peut lancer en défi.
    p.v.lancer('moyen');
    p.repondre(true, 1_000);
    p.el('#quiz-abandonner').click();
    expect(lireRecords(localStorage).size).toBeGreaterThan(0);
    expect(p.zone.querySelector('.defier')).not.toBeNull();
  });
});

describe('une ville dont le pays suffit (Question.auPays : facile et moyen)', () => {
  const villes = lireVilles(JSON.parse(readFileSync('public/geo/villes.json', 'utf8')), JSON.parse(readFileSync('public/geo/villes.fr.json', 'utf8')));
  const brazza = villes.find((v) => v.nom === 'Brazzaville')!;
  const note = (o: Partial<Note>): Note => ({ juste: false, via: null, distance_km: null, admis: null, lonlat: [20, 0], pick: null, ...o });
  const pick = (id: string) => ({ id, via: 'trace' as const, distance_px: 0 });

  function partie(notes: Record<string, Note>, o: Partial<Question> = { auPays: true }) {
    const p = contexte(() => [question('villes', brazza.id, 'toucher', 'moyen', o)]);
    (p.donnees as { villes?: unknown }).villes = villes;
    p.carte.noter.mockImplementation(((id: string) => notes[id]) as never);
    const etiquettes: string[] = [];
    p.carte.etiqueter = ((id: string, e: { texte: string }, c: string) => void etiquettes.push(`${id}:${c}:${e.texte}`)) as never;
    p.lancer('moyen');
    const consigne = p.consigne()!.textContent;
    p.v.toucher?.(0, 0, {} as PointerEvent);
    return { ...p, consigneDite: consigne, etiquettes, retro: () => p.el('#barre-quiz .essai-retro').textContent, marques: () => p.carte.marquer.mock.calls.map((c) => c.join(':')) };
  }

  it('dans le pays, loin de la ville : juste ; la consigne demande le pays ; la ville et son pays en vert', () => {
    const p = partie({ [brazza.id]: note({ distance_km: 640 }), COG: note({ juste: true, via: 'trace', distance_km: 0, pick: pick('COG') }) });
    expect(p.consigneDite).toBe('Pays de la ville : Brazzaville');
    expect(p.retro()).toMatch(/^Juste · Brazzaville, à 640\s?km$/);
    expect(p.marques()).toEqual(['COG:juste', `${brazza.id}:juste`]);
    expect(p.etiquettes).toEqual([`${brazza.id}:juste:Brazzaville · Congo-Brazzaville`]);
  });

  it('dans un autre pays : faux, ce pays en rouge et la distance au bord du bon ; au bilan aussi', () => {
    const p = partie({ [brazza.id]: note({ distance_km: 924 }), COG: note({ distance_km: 610, pick: pick('COD') }) });
    expect(p.retro()).toMatch(/^Congo-Kinshasa, à 610\s?km$/);
    expect(p.marques()).toEqual(['COG:juste', `${brazza.id}:juste`, 'COD:faux']);
    expect(p.etiquettes).toEqual([`${brazza.id}:juste:Brazzaville · Congo-Brazzaville`, 'COD:faux:Congo-Kinshasa']);
    p.suivante();
    expect(p.el('#quiz-bilan .essai-rates').textContent).toMatch(/Brazzaville.*Congo-Kinshasa, à 610\s?km/);
  });

  it('de l’autre côté d’une frontière mais près de la ville : juste, comme en difficile', () => {
    expect(partie({ [brazza.id]: note({ juste: true, via: 'trace', distance_km: 12, pick: pick(brazza.id) }) }).retro()).toMatch(/^Juste · Brazzaville, à 12\s?km$/);
  });

  it('sans auPays (difficile, expert) : la ville, notée seule', () => {
    const p = partie({ [brazza.id]: note({ distance_km: 924 }) }, {});
    expect(p.consigneDite).toBe('Touche : Brazzaville');
    expect(p.carte.noter.mock.calls).toEqual([[brazza.id, 0, 0, { acceptes: true, seuil_ville_km: 200 }]]);
    expect(p.retro()).toMatch(/^À 924\s?km$/);
    expect(p.marques()).toEqual([`${brazza.id}:juste`]);
  });
});
