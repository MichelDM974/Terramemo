// Vue d'une partie en direct (src/vues/direct.ts, #9, décision
// « Multijoueur ») sur le DOM factice, avec un faux réseau : la salle est un
// objet que le test change, comme le ferait la base. L'accueil et le lien, le
// salon de l'hôte, une question (la bonne réponse cachée jusqu'à la correction
// commune), le podium, la sortie. Le vrai réseau : direct-reseau.test.ts ; deux
// navigateurs : outils/direct.py.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHOIX_DEFAUT } from '../src/direct/choix';
import { ErreurSalle, type Connexion, type OptionsConnexion } from '../src/direct/reseau';
import { ENTRE_MS, type Reponse, type Salle } from '../src/direct/salle';
import { DUREE_TOUT_MS } from '../src/map/carte';
import type { Pays } from '../src/map/types';
import type { Question } from '../src/quiz/types';
import { El, installerDom, installerStockage } from './dom-factice';

vi.mock('../src/vues/nommer', () => ({ allumerZone: () => false }));
const pays = JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[];
const NOMS = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
const LIEUX = pays.filter((p) => p.statut === 'jouable' && p.continent === 'Europe').map((p) => p.id);
const QUESTIONS: Question[] = LIEUX.slice(0, 10).map((cible, i) => ({
  sujet: 'pays',
  forme: 'qcm',
  cible,
  entites: [cible],
  delai_ms: 10_000,
  choix: [LIEUX[20 + i]!, cible, LIEUX[21 + i]!, LIEUX[22 + i]!],
}));
vi.mock('../src/vues/quiz', () => ({ preparerQuiz: () => null, generateursQuiz: () => [{ sujet: 'pays', lieux: () => LIEUX }] }));
vi.mock('../src/direct/choix', async (vrai) => ({ ...(await vrai<typeof import('../src/direct/choix')>()), tirerChoix: () => QUESTIONS }));

const { codeSaisi, lienSalle, lireNom, vueDirect } = await import('../src/vues/direct');
const { textesDirect: T } = await import('../src/vues/textes-direct');

const CODE = 'ABCDEFGH';
const moi = 'moi';
const joueur = (nom: string, arrive: number, la = true) => ({ nom, arrive, la });

function monter(hash: string, depart: Partial<Salle> = {}, refus?: ErreurSalle) {
  const adresse = { hash, origin: 'https://terramemo-geo.web.app', pathname: '/', search: '' };
  vi.stubGlobal('location', adresse);
  let salle: Salle = { v: 1, hote: moi, etat: 'salon', choix: CHOIX_DEFAUT, joueurs: { [moi]: joueur('Ana', 1) }, ...depart };
  let o: OptionsConnexion | null = null;
  const cnx = {
    code: CODE,
    uid: moi,
    maintenant: () => Date.now(),
    salle: () => salle,
    choisir: vi.fn(async () => {}),
    renommer: vi.fn(async () => {}),
    lancer: vi.fn(async (_q: readonly Question[]) => {}),
    repondre: vi.fn(async (_i: number, _r: Reponse) => {}),
    prendreLaMain: vi.fn(async () => {}),
    salon: vi.fn(async () => {}),
    quitter: vi.fn(async () => {}),
  } satisfies Connexion;
  const zone = new El('main');
  const carte = { cacherPastilles() {}, etiqueter() {}, effacerMarques() {}, marquer() {}, anneau() {}, anneauEn() {}, zoomer() {}, vueEntiere: vi.fn(), masquer: vi.fn(), projection: { scale: () => 1 }, transfo: { k: 1 } };
  const donnees = { noms: NOMS, entites: pays.map((p) => ({ pays: p })) };
  const monde = { nom: 'monde', carte, donnees, jouables: LIEUX, credit: null };
  const ctx = { carte, donnees, terrains: { monde, actif: 'monde', montrer: vi.fn(), deja: () => null }, mesures: {}, zone, finDePartie: vi.fn() };
  const versCarte = vi.fn();
  const canoniser = vi.fn((a: string) => void (adresse.hash = `#${a}`));
  const creer = vi.fn(async () => CODE);
  const entrer = vi.fn(async (_s: unknown, _c: string, _n: string, opts: OptionsConnexion) => {
    if (refus) throw refus;
    o = opts;
    return cnx;
  });
  const bilans = vi.fn(async (..._x: unknown[]) => new Map([['bob', { moi: 5, lui: 3 }]]));
  const v = vueDirect(ctx as never, { versCarte, canoniser, reseau: { charger: async () => ({}) as never, creer: creer as never, entrer: entrer as never, bilans: bilans as never } });
  const el = (sel: string) => zone.querySelector(sel)!;
  /** Un changement reçu de la base. */
  const recevoir = (x: Partial<Salle>) => {
    salle = { ...salle, ...x };
    o!.surEtat(salle, true);
  };
  const attendre = () => vi.advanceTimersByTimeAsync(1);
  return { v, zone, el, cnx, ctx, carte, versCarte, canoniser, creer, entrer, bilans, recevoir, attendre };
}

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
  installerStockage();
  vi.stubGlobal('addEventListener', () => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('noms, codes et liens', () => {
  it('un nom : de 1 à 20 caractères, remis en forme, sans caractère invisible', () => {
    expect(lireNom('  Ana   Lou ')).toBe('Ana Lou');
    for (const x of ['', '   ', 'x'.repeat(21), 'a\u200Bb']) expect(lireNom(x), JSON.stringify(x)).toBeNull();
  });
  it('un code tapé, ou le lien entier collé', () => {
    for (const x of ['abcd-efgh', 'ABCD EFGH', `https://terramemo-geo.web.app/#direct/${CODE}`]) expect(codeSaisi(x), x).toBe(CODE);
    expect(codeSaisi('ABC')).toBeNull();
  });
  it('le lien : cette page sur le site, le site public dans l’APK', () => {
    const l = { origin: 'https://localhost', pathname: '/', search: '' };
    expect(lienSalle(CODE, l, true)).toBe(`https://terramemo-geo.web.app/#direct/${CODE}`);
    expect(lienSalle(CODE, l, false)).toBe(`https://localhost/#direct/${CODE}`);
  });
});

describe('entrer dans une salle', () => {
  it('« Créer une partie » : la salle, son salon, son adresse ; seul, on ne peut pas commencer', async () => {
    const p = monter('#direct');
    p.v.activer();
    expect(p.carte.masquer).toHaveBeenLastCalledWith(false);
    p.el('#direct-creer').click();
    await p.attendre();
    expect(p.creer).toHaveBeenCalledTimes(1);
    expect(p.canoniser).toHaveBeenLastCalledWith(`direct/${CODE}`);
    expect(p.el('#direct-commencer').disabled).toBe(true);
    p.recevoir({ joueurs: { [moi]: joueur('Ana', 1), bob: joueur('Bob', 2) } });
    expect(p.el('#direct-commencer').disabled).toBe(false);
    p.el('#direct-commencer').click();
    expect(p.cnx.lancer).toHaveBeenCalledWith(QUESTIONS);
  });

  it('le lien ouvre la salle tout de suite ; l’invité attend l’hôte, et peut le remplacer s’il est parti', async () => {
    const joueurs = { bob: joueur('Bob', 1), [moi]: joueur('Ana', 2) };
    const p = monter(`#direct/${CODE}`, { hote: 'bob', joueurs });
    p.v.activer();
    await p.attendre();
    expect(p.entrer.mock.calls[0]![1]).toBe(CODE);
    expect(p.zone.querySelector('#direct-commencer')).toBeNull();
    expect(p.zone.querySelector('#direct-prendre')).toBeNull();
    p.recevoir({ joueurs: { ...joueurs, bob: joueur('Bob', 1, false) } });
    p.el('#direct-prendre').click();
    expect(p.cnx.prendreLaMain).toHaveBeenCalledTimes(1);
  });

  it('un code incomplet, une salle disparue : l’accueil du direct avec la raison', async () => {
    const court = monter('#direct/ABC');
    court.v.activer();
    expect(court.el('#direct-avis').textContent).toBe(T.code_invalide);
    expect(court.entrer).not.toHaveBeenCalled();
    const p = monter(`#direct/${CODE}`, {}, new ErreurSalle('introuvable'));
    p.v.activer();
    await p.attendre();
    expect(p.el('#direct-avis').textContent).toBe(T.erreurs.introuvable);
    expect(p.canoniser).toHaveBeenLastCalledWith('direct');
  });
});

describe('une partie', () => {
  const enPartie = async () => {
    const p = monter(`#direct/${CODE}`, { joueurs: { [moi]: joueur('Ana', 1), bob: joueur('Bob', 2) } });
    p.v.activer();
    await p.attendre();
    const debut = Date.now() + 3_000;
    p.recevoir({ etat: 'partie', partants: { [moi]: true, bob: true }, questions: JSON.stringify(QUESTIONS), tour: { i: 0, debut } });
    return { ...p, debut };
  };
  const bouton = (p: { zone: El }, id: string) => p.zone.querySelectorAll('#barre-direct .nommer-choix').find((b) => b.dataset.id === id)!;

  it('le décompte ne montre rien de la question ; elle s’ouvre à l’heure dite', async () => {
    const p = await enPartie();
    expect(p.el('#direct-panneau').hidden).toBe(true);
    expect(p.el('#barre-direct .nommer-grille').hidden).toBe(true);
    expect(p.el('#barre-direct .essai-consigne').dataset.cible).toBeUndefined();
    vi.advanceTimersByTime(3_000);
    expect(p.el('#barre-direct .essai-consigne').dataset.cible).toBe(QUESTIONS[0]!.cible);
    expect(p.el('#barre-direct .nommer-grille').hidden).toBe(false);
  });

  it('avant une question au toucher, la carte revient au monde pendant la pause, pas à l’ouverture (un toucher rapide serait ignoré)', async () => {
    const p = await enPartie();
    const questions = QUESTIONS.map((q, i): Question => (i === 1 ? { ...q, forme: 'toucher', choix: undefined } : q));
    p.recevoir({ questions: JSON.stringify(questions) });
    expect(p.carte.vueEntiere).not.toHaveBeenCalled(); // la première est à 4 choix
    p.recevoir({ tour: { i: 1, debut: Date.now() + ENTRE_MS } });
    expect(p.carte.vueEntiere).toHaveBeenCalled();
    expect(ENTRE_MS).toBeGreaterThan(DUREE_TOUT_MS.max);
  });

  it('la réponse part une seule fois, sans dire si elle est juste ; la correction commune la dit', async () => {
    const p = await enPartie();
    vi.advanceTimersByTime(4_000);
    const { cible, choix } = QUESTIONS[0]!;
    bouton(p, choix![0]!).click();
    bouton(p, cible).click();
    expect(p.cnx.repondre).toHaveBeenCalledTimes(1);
    expect(p.cnx.repondre).toHaveBeenCalledWith(0, { choisi: choix![0], juste: false, temps_ms: expect.any(Number) });
    expect(p.cnx.repondre.mock.calls[0]![1].temps_ms).toBeCloseTo(1_000, -2);
    for (const c of choix!) for (const x of ['juste', 'faux']) expect(bouton(p, c).classList.contains(x), `${c} ${x}`).toBe(false);
    expect(p.el('#barre-direct .essai-retro').textContent).toContain('Bob');
    p.recevoir({ reponses: { q0: { [moi]: { choisi: choix![0]!, juste: false, temps_ms: 1_000 }, bob: { choisi: cible, juste: true, temps_ms: 900 } } }, tour: { i: 0, debut: p.debut, fin: Date.now() } });
    expect(bouton(p, cible).classList.contains('juste')).toBe(true);
    expect(p.el('#barre-direct .essai-retro').classList.contains('faux')).toBe(true);
  });

  it('le délai écoulé : une réponse fausse envoyée, à tout son temps', async () => {
    const p = await enPartie();
    vi.advanceTimersByTime(13_000);
    expect(p.cnx.repondre).toHaveBeenCalledWith(0, { choisi: null, juste: false, temps_ms: 10_000 });
  });

  it('la fin : le podium, une seule fin de partie dite, « Nouvelle partie » pour l’hôte ; « Quitter » rend la carte', async () => {
    const p = await enPartie();
    const reponses = Object.fromEntries(QUESTIONS.map((_, i) => [`q${i}`, { [moi]: { juste: true, temps_ms: 1_000 }, bob: { juste: i > 0, temps_ms: 500 } }]));
    p.recevoir({ etat: 'fini', reponses });
    p.recevoir({});
    expect(p.el('#direct-panneau h2').textContent).toBe(T.gagne);
    expect(p.zone.querySelectorAll('.direct-podium li').map((l) => l.dataset.uid)).toEqual([moi, 'bob']);
    expect(p.ctx.finDePartie).toHaveBeenCalledTimes(1);
    // Le bilan contre l'ami qui a joué, noté une fois ; rien sur sa propre ligne.
    await p.attendre();
    expect(p.bilans).toHaveBeenCalledTimes(1);
    expect(p.zone.querySelectorAll('.direct-bilan').map((x) => x.textContent)).toEqual(['Votre bilan : 5 – 3']);
    p.el('#direct-encore').click();
    expect(p.cnx.salon).toHaveBeenCalledTimes(1);
    p.el('#direct-quitter').click();
    expect(p.cnx.quitter).toHaveBeenCalledTimes(1);
    expect(p.versCarte).toHaveBeenCalledTimes(1);
  });
});
