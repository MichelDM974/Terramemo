// Vue des épreuves (src/vues/chrono.ts) sur un DOM factice : quitter la vue,
// ou toucher « Abandonner », pendant une partie (#16, défaut 3) ; Sans faute
// (#14) ; le score en part de justes (décision « Barème et classements » du
// 12/11/2026, #30 : Minute retiré) ; la partie lancée depuis Jouer et les retours vers lui (#18,
// décision « Écran Jouer »). La carte, les mesures et le bloc du classement
// sont remplacés ; chaque toucher est juste, sauf ceux que `faux` désigne. Les
// minuteries et performance.now() sont factices : le temps de réponse est
// celui qu'on avance.
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { capitalesChargees, chargerCapitales } from '../src/map/capitales';
import type { Topology } from 'topojson-specification';
import { acceptesDe } from '../src/map/acceptes';
import { assembler, type DonneesCarte } from '../src/map/donnees';
import { chargerDrapeaux, drapeauxCharges, oublierDrapeaux, type ChargerImage } from '../src/map/drapeaux';
import { calculerPastilles } from '../src/map/pastilles';
import { noter } from '../src/map/pick';
import { creerProjection } from '../src/map/projection';
import { idEpreuve, lireRecords } from '../src/epreuve/chrono';
import { ordonner } from '../src/epreuve/graine';
import type { Pays } from '../src/map/types';
import { continuer, ditsPar, installerDom, installerStockage, El } from './dom-factice';
import { code, FACTICE, sansBrut } from './sujet-factice';

const blocClassement = vi.fn((_epreuve: string, _titre: string, _apres?: (pseudo: string) => Promise<unknown>) => new El('section'));
vi.mock('../src/vues/classement', () => ({
  blocClassement: (...a: Parameters<typeof blocClassement>) => blocClassement(...a),
  publierPartie: vi.fn(),
}));
vi.mock('../src/vues/sujets', async (orig) => (await import('./sujet-factice')).avecFactice(await orig()));

const { ANNONCE_MS, vueChrono } = await import('../src/vues/chrono');
const { remplir, textes } = await import('../src/vues/textes');
const { catalogue } = await import('../src/vues/cibles');
const pays = JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[];
const AMS = 'South America';
/** Ses exercices dans Jouer : là où ramène l'abandon. */
const EXERCICES_AMS = `jouer/classe/pays/${AMS}`;

/** Les touchers à rendre faux (leur numéro, à partir de 1). */
let faux = new Set<number>();
let touchers = 0;
/** Les options de chaque appel à noter() (règle des zones contestées et des enclaves). */
let optionsNoter: unknown[] = [];
/** La zone admise que noter() rend au prochain toucher juste (Note.admis). */
let admisSuivant: unknown = null;
/** ctx.ouvrirFiche (#34, lot F6) : une erreur du bilan touchée ; sans lui, les lignes restent du texte. */
let ouvrirFiche: ((terrain: string, id: string) => void) | undefined;

const L = 384;
const H = 723;
/** Le doigt au centre de l'écran, la carte zoomée (40) sur le point d'étiquette de la zone touchée. */
function noterVrai(v: NoterVrai, cible: string, o: Parameters<typeof noter>[4]) {
  const proj = creerProjection('monde', L, H);
  const touchee = v.zone(cible);
  const b = proj(v.donnees.entites.find((e) => e.pays.id === touchee)!.pays.point) as [number, number];
  const k = 40;
  const ctx = { proj, t: { k, x: L / 2 - k * b[0], y: H / 2 - k * b[1] }, entites: v.donnees.entites, pastilles: pastillesK40(v.donnees, proj, k), acceptes: acceptesDe(v.donnees) };
  return noter(ctx, cible, L / 2, H / 2, o);
}
/** Les pastilles ne dépendent que de la projection et du zoom : calculées une fois. */
let pastilles: ReturnType<typeof calculerPastilles> | null = null;
const pastillesK40 = (d: DonneesCarte, proj: ReturnType<typeof creerProjection>, k: number) => (pastilles ??= calculerPastilles(d.entites, proj, k));

/**
 * Le vrai noter() sur la carte du monde (étude J2 § 2.2) : chaque question se
 * touche au point d'étiquette de la zone que `zone` désigne pour sa cible.
 */
interface NoterVrai {
  donnees: DonneesCarte;
  zone(cible: string): string;
}

function contexte(maintenant?: () => number, noms: Record<string, string> = { RUS: 'Russie', KAZ: 'Kazakhstan', NE_KAB: 'Baïkonour' }, vrai?: NoterVrai, chargerImage?: ChargerImage) {
  const zone = new El('main');
  const entites = vrai ? vrai.donnees.entites : pays.map((p) => ({ pays: p }));
  const consigne = () => zone.querySelector('#barre-chrono .essai-consigne')?.dataset.cible;
  const carte = {
    cacherPastilles() {},
    etiqueter() {},
    effacerMarques() {},
    marquer() {},
    anneau() {},
    zoomer() {},
    vueEntiere: vi.fn(),
    noter: (id: string, _x: number, _y: number, o?: unknown) => (
      optionsNoter.push(o),
      vrai
        ? noterVrai(vrai, id, o as never)
        : faux.has(++touchers)
          ? { pick: { id: 'BRA' }, juste: false, distance_km: 120 }
          : { pick: { id }, juste: true, distance_km: 0, admis: admisSuivant }
    ),
    projection: { scale: () => 1 },
    transfo: { k: 1 },
  };
  const monde = { nom: 'monde', carte, donnees: { noms, entites }, jouables: [], credit: null };
  const terrains = { monde, actif: 'monde', montrer: vi.fn(), deja: () => null, charger: vi.fn() };
  const mesures = { toucher: (_ev: unknown, _x: number, _y: number, f: () => unknown) => f() };
  // La fin d'une partie, dite à l'écran de connexion : rend si le bilan était caché à cet instant.
  const finDePartie = vi.fn(() => zone.querySelector('#chrono-bilan')?.hidden);
  const ctx = { carte, donnees: monde.donnees, terrains, mesures, zone, finDePartie, ...(ouvrirFiche ? { ouvrirFiche } : {}) };
  const versJouer = vi.fn<(cible: string, message?: string) => void>();
  const v = vueChrono(ctx as unknown as Parameters<typeof vueChrono>[0], { versJouer, maintenant, ...(chargerImage ? { chargerImage } : {}) });
  /** L'épreuve et sa série choisies dans Jouer : la vue s'ouvre, la partie part. */
  const lancer = (mode: 'chrono' | 'sansfaute' = 'chrono', serie = AMS, sujet = 'pays') => {
    const s = catalogue(pays).find((x) => x.id === serie)!;
    v.activer();
    v.lancer({ branche: 'classe', sujet, serie, mode }, s, monde as never, [...s.ids]);
  };
  return { v, zone, consigne, versJouer, lancer, finDePartie, carte, terrain: monde };
}

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
  installerStockage();
  blocClassement.mockClear();
  faux = new Set();
  touchers = 0;
  optionsNoter = [];
  admisSuivant = null;
  ouvrirFiche = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Chrono : quitter la vue', () => {
  /** L'Amérique du Sud (12 pays) jouée juste, jusqu'à la dernière réponse (pause de sa rétroaction en cours). */
  function jouerJusquaLaDerniere() {
    const { v, zone, consigne, versJouer, lancer } = contexte();
    lancer();
    const vues = new Set<string>();
    for (let i = 0; i < 12; i++) {
      vi.advanceTimersByTime(i ? 1_000 : 0); // la pause (0,9 s) de la réponse d'avant, puis 0,1 s pour répondre
      const c = consigne();
      expect(c).toBeTruthy();
      vues.add(c!);
      v.toucher?.(0, 0, {} as PointerEvent);
    }
    expect(vues.size).toBe(12);
    return { v, zone, versJouer };
  }

  it('pendant la pause qui suit la dernière réponse : la partie va au bilan et se publie, au lieu d’être abandonnée', () => {
    const { v, zone, versJouer } = jouerJusquaLaDerniere();
    v.desactiver(); // l'onglet Carte, avant la fin de la pause
    vi.advanceTimersByTime(5_000);
    expect(v.aMontrer?.()).toBe(true);
    expect(v.redirection?.()).toBeNull(); // le bilan est à montrer : pas de renvoi à Jouer
    v.activer();
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(false);
    expect(zone.querySelector('#chrono-bilan')?.innerText).toContain('12/12 · 100\u00a0%');
    // Le record est gardé (points = justes), et le bloc du classement a de quoi publier la partie.
    expect(lireRecords(localStorage).get(idEpreuve(AMS))?.points).toBe(12);
    expect(blocClassement).toHaveBeenCalledWith(idEpreuve(AMS), expect.any(String), expect.any(Function));
    // Au retour suivant, le bilan encore (il était affiché) ; « Autre série » ramène aux séries des pays.
    v.desactiver();
    expect(v.redirection?.()).toBeNull();
    v.activer();
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(false);
    zone.querySelector('#chrono-autre')?.click();
    expect(versJouer).toHaveBeenCalledWith('jouer/classe/pays');
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(true);
    v.desactiver();
    // Revenu sans partie ni bilan : Jouer, aux exercices de la série ; rien à montrer (le « × » de Jouer ne la rouvre pas).
    expect(v.aMontrer?.()).toBe(false);
    expect(v.redirection?.()).toEqual({ cible: EXERCICES_AMS, message: '' });
  });

  it('« Abandonner » pendant la pause qui suit la dernière réponse : la partie va au bilan, au lieu d’être jetée', () => {
    const { v, zone, versJouer } = jouerJusquaLaDerniere();
    expect(zone.querySelector('#barre-chrono')?.hidden).toBe(false); // le bouton est encore à portée
    zone.querySelector('#chrono-abandonner')?.click();
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(false);
    expect(versJouer).not.toHaveBeenCalled();
    expect(zone.querySelector('#chrono-bilan')?.innerText).toContain('12/12 · 100\u00a0%');
    expect(lireRecords(localStorage).get(idEpreuve(AMS))?.points).toBe(12);
    expect(blocClassement).toHaveBeenCalledWith(idEpreuve(AMS), expect.any(String), expect.any(Function));
    // La fin de la pause ne repose rien : le bilan reste.
    vi.advanceTimersByTime(5_000);
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(false);
    v.desactiver();
  });

  it('« Abandonner » avec une question encore à poser : la partie est abandonnée, retour aux exercices de la série dans Jouer, qui le dit', () => {
    const { v, zone, versJouer, lancer } = contexte();
    lancer();
    vi.advanceTimersByTime(100);
    v.toucher?.(0, 0, {} as PointerEvent);
    zone.querySelector('#chrono-abandonner')?.click();
    expect(versJouer).toHaveBeenCalledWith(EXERCICES_AMS, textes.chrono.abandon);
    expect(zone.querySelector('#barre-chrono')?.hidden).toBe(true);
    expect(zone.querySelector('#chrono-bilan')?.hidden).toBe(true);
    expect(lireRecords(localStorage).size).toBe(0);
    expect(blocClassement).not.toHaveBeenCalled();
  });

  it('une question encore à poser : la partie quittée reste abandonnée ; y revenir renvoie à Jouer, qui le dit (une fois)', () => {
    const { v, zone, lancer } = contexte();
    lancer();
    vi.advanceTimersByTime(100);
    v.toucher?.(0, 0, {} as PointerEvent);
    v.desactiver();
    expect(zone.querySelector('#barre-chrono')?.hidden).toBe(true);
    expect(v.aMontrer?.()).toBe(false); // sans effet de bord : le message reste à dire
    expect(v.redirection?.()).toEqual({ cible: EXERCICES_AMS, message: textes.chrono.abandon });
    expect(v.redirection?.()).toEqual({ cible: EXERCICES_AMS, message: '' });
    expect(lireRecords(localStorage).size).toBe(0);
    expect(blocClassement).not.toHaveBeenCalled();
  });

  it('atteinte sans aucune partie (adresse tapée) : Jouer', () => {
    const { v } = contexte();
    expect(v.redirection?.()).toEqual({ cible: 'jouer', message: '' });
  });
});

describe('Chrono sur le monde : la vue du monde au départ (décision « Zone allumée montrée par un zoom lent »)', () => {
  it('la vue laissée par le zoom lent d’un QCM (le quiz, Reconnaître) n’ouvre pas l’épreuve : vueEntiere avant la première question', () => {
    const { consigne, lancer, carte } = contexte();
    lancer();
    expect(carte.vueEntiere).toHaveBeenCalledTimes(1);
    expect(consigne()).toBeTruthy();
  });
});

describe('Sans faute (décisions « Sans faute et Minute », « Barème et classements »)', () => {
  /** L'épreuve et l'Amérique du Sud (12 pays) choisies dans Jouer. */
  function partir(mode: 'sansfaute') {
    const { v, zone, consigne, lancer, finDePartie } = contexte();
    lancer(mode);
    const bilan = () => zone.querySelector('#chrono-bilan')!;
    return { v, zone, consigne, bilan, finDePartie };
  }

  it('Jouer choisit l’épreuve et la série : la partie part tout de suite, comptée à la façon de l’épreuve', () => {
    const { zone, consigne, lancer } = contexte();
    const compte = () => zone.querySelector('#barre-chrono .essai-compte')?.textContent;
    lancer('chrono');
    expect(zone.querySelector('#barre-chrono')?.hidden).toBe(false);
    expect(consigne()).toBeTruthy();
    // Le Chrono compte ses justes, sans points (barème 2).
    expect(compte()).toBe('1 / 12 · 0 juste');
    lancer('sansfaute');
    expect(compte()).toBe("1 / 12 · 0 d'affilée");
  });

  it('« Rejouer » du bilan relance la même épreuve sur la même série ; la fin de chaque partie dite à l’écran de connexion, le bilan montré', () => {
    faux = new Set([1]);
    const { zone, bilan, consigne, v, finDePartie } = partir('sansfaute');
    vi.advanceTimersByTime(1_000);
    v.toucher?.(0, 0, {} as PointerEvent);
    expect(finDePartie).not.toHaveBeenCalled();
    // La correction de l'erreur reste jusqu'au toucher : « Continuer », puis le bilan.
    expect(bilan().hidden).toBe(true);
    continuer(zone);
    expect(bilan().hidden).toBe(false);
    // Une session perdue pendant la partie : son panneau vient ici, par-dessus le bilan, avant « Rejouer ».
    expect(finDePartie.mock.results.map((r) => r.value)).toEqual([false]);
    expect(bilan().querySelector('h2')?.textContent).toBe('Sans faute · Amérique du Sud');
    zone.querySelector('#chrono-rejouer')?.click();
    expect(bilan().hidden).toBe(true);
    expect(zone.querySelector('#barre-chrono')?.hidden).toBe(false);
    expect(consigne()).toBeTruthy();
    expect(zone.querySelector('#barre-chrono .essai-compte')?.textContent).toBe("1 / 12 · 0 d'affilée");
  });

  it('Sans faute s’arrête à la première erreur : les justes d’affilée, record et classement de l’épreuve', () => {
    faux = new Set([4]);
    const { v, zone, consigne, bilan } = partir('sansfaute');
    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(i ? 900 + 2_000 : 2_000);
      expect(consigne()).toBeTruthy();
      v.toucher?.(0, 0, {} as PointerEvent);
    }
    expect(bilan().hidden).toBe(true); // la rétroaction de l'erreur d'abord
    // Elle reste jusqu'au toucher (décision « Correction gardée jusqu'au toucher ») : rien ne vient seul.
    vi.advanceTimersByTime(60_000);
    expect(bilan().hidden).toBe(true);
    expect(zone.querySelector('#chrono-continuer')!.hidden).toBe(false);
    continuer(zone);
    expect(bilan().hidden).toBe(false);
    // La part de la série faite d'affilée (3 sur 12, 25 %), et le temps des justes au détail.
    expect(bilan().querySelector('.chrono-score')?.textContent).toBe("3 d'affilée sur 12 · 25\u00a0%");
    expect(bilan().innerText).toContain('Temps des justes : 6\u00a0s');
    const e = idEpreuve(AMS, 'sansfaute');
    expect(lireRecords(localStorage).get(e)).toMatchObject({ points: 3, justes: 3, questions: 4, temps_ms: 6_000 });
    expect(lireRecords(localStorage).has(idEpreuve(AMS))).toBe(false);
    expect(blocClassement).toHaveBeenCalledWith(e, expect.any(String), expect.any(Function));
  });

  it('Sans faute : le temps écoulé finit la partie', () => {
    const { v, zone, bilan } = partir('sansfaute');
    vi.advanceTimersByTime(1_000);
    v.toucher?.(0, 0, {} as PointerEvent);
    vi.advanceTimersByTime(900 + 15_000);
    continuer(zone);
    expect(bilan().hidden).toBe(false);
    expect(lireRecords(localStorage).get(idEpreuve(AMS, 'sansfaute'))).toMatchObject({ points: 1, questions: 2, temps_ms: 1_000 });
  });
});

describe('bilan du Chrono (décision « Barème et classements »)', () => {
  it('une manquée est un bouton qui ouvre la fiche de son lieu, sur le terrain de la partie ; au retour, le focus à la ligne touchée (#34, lot F6)', () => {
    faux = new Set([2, 5]);
    const fiches: string[] = [];
    ouvrirFiche = (terrain, id) => void fiches.push(`${terrain}:${id}`);
    const { v, zone, lancer } = contexte();
    lancer();
    const cibles: string[] = [];
    for (let n = 1; n <= 12; n++) {
      vi.advanceTimersByTime(1_000);
      cibles.push(zone.querySelector('#barre-chrono .essai-consigne')!.dataset.cible!);
      v.toucher?.(0, 0, {} as PointerEvent);
      vi.advanceTimersByTime(faux.has(n) ? 1_800 : 900);
      continuer(zone);
    }
    const bilan = zone.querySelector('#chrono-bilan')!;
    const lignes = bilan.querySelectorAll('.essai-rates li');
    expect(lignes).toHaveLength(2);
    const boutons = bilan.querySelectorAll('.essai-rates li button.ligne-fiche');
    // La cible de chaque question manquée, jamais ce qu'on a touché (le Brésil).
    expect(boutons.map((b) => b.dataset.id)).toEqual([cibles[1], cibles[4]]);
    for (const b of boutons) {
      const texte = b.querySelector('.ligne-fiche-texte')!.textContent;
      expect(texte).toContain(', à 120');
      expect(b.getAttribute('aria-label')).toBe(remplir(textes.bilan.fiche_ligne, { nom: b.dataset.id!, texte }));
      expect(b.querySelector('.ligne-fiche-chevron')!.getAttribute('aria-hidden')).toBe('true');
    }
    boutons[1]!.click();
    expect(fiches).toEqual([`monde:${cibles[4]}`]);
    // main.ts ouvre la carte (la vue quittée), puis « ‹ Retour au bilan » la rouvre : le focus à la ligne touchée.
    v.desactiver();
    v.activer();
    expect(bilan.hidden).toBe(false);
    expect((document as unknown as { activeElement?: unknown }).activeElement).toBe(boutons[1]);
  });

  it('sans ctx.ouvrirFiche, les manquées restent des lignes de texte, comme avant le lot F6', () => {
    faux = new Set([2]);
    const { v, zone, lancer } = contexte();
    lancer();
    for (let n = 1; n <= 12; n++) {
      vi.advanceTimersByTime(1_000);
      v.toucher?.(0, 0, {} as PointerEvent);
      vi.advanceTimersByTime(faux.has(n) ? 1_800 : 900);
      continuer(zone);
    }
    const bilan = zone.querySelector('#chrono-bilan')!;
    expect(bilan.querySelectorAll('.essai-rates li')).toHaveLength(1);
    expect(bilan.querySelectorAll('.ligne-fiche')).toHaveLength(0);
  });

  it('la part de justes tronquée, le temps total, les manquées sans points ; l’ancien record dit en entier', () => {
    faux = new Set([2]);
    const { v, zone, lancer } = contexte();
    lancer();
    /** Les 12 questions, 1 s chacune, puis la rétroaction (0,9 s juste ; fausse, jusqu'à « Continuer ») ; `k` : le numéro du premier toucher. */
    const jouer = (k: number) => {
      for (let n = k; n < k + 12; n++) {
        vi.advanceTimersByTime(1_000);
        v.toucher?.(0, 0, {} as PointerEvent);
        vi.advanceTimersByTime(faux.has(n) ? 1_800 : 900);
        continuer(zone);
      }
    };
    jouer(1);
    const bilan = zone.querySelector('#chrono-bilan')!;
    expect(bilan.hidden).toBe(false);
    // 11 sur 12 : 91,7 %, tronqué à 91 % (jamais 100 % sans tout juste).
    expect(bilan.querySelector('.chrono-score')?.textContent).toBe('11/12 · 91\u00a0%');
    expect(bilan.querySelector('.hint')?.textContent).toBe('Temps total : 12\u00a0s');
    const rates = bilan.querySelector('.essai-rates')!.innerText;
    expect(rates).toContain(', à 120');
    expect(rates).not.toContain('+');
    expect(bilan.querySelector('.chrono-record')?.textContent).toBe(textes.chrono.premier_record);
    // Rejouée tout juste : le nouveau record dit l'ancien, part et temps.
    zone.querySelector('#chrono-rejouer')!.click();
    jouer(13);
    expect(bilan.querySelector('.chrono-score')?.textContent).toBe('12/12 · 100\u00a0%');
    expect(bilan.querySelector('.chrono-record')?.textContent).toBe("Nouveau record ! L'ancien : 11/12 · 91\u00a0% en 12\u00a0s.");
    expect(lireRecords(localStorage).get(idEpreuve(AMS))).toMatchObject({ points: 12, justes: 12, questions: 12, temps_ms: 12_000 });
  });

  it('Sans faute : « Record à battre » dit la part de la série (taille de l’épreuve) et le temps des justes', () => {
    faux = new Set([3, 5]);
    const { v, zone, lancer } = contexte();
    lancer('sansfaute');
    for (const pause of [0, 900, 900]) {
      vi.advanceTimersByTime(pause + 2_000);
      v.toucher?.(0, 0, {} as PointerEvent);
    }
    continuer(zone);
    zone.querySelector('#chrono-rejouer')!.click();
    vi.advanceTimersByTime(2_000);
    v.toucher?.(0, 0, {} as PointerEvent);
    vi.advanceTimersByTime(900 + 2_000);
    v.toucher?.(0, 0, {} as PointerEvent);
    continuer(zone);
    const bilan = zone.querySelector('#chrono-bilan')!;
    expect(bilan.querySelector('.chrono-score')?.textContent).toBe("1 d'affilée sur 12 · 8\u00a0%");
    expect(bilan.querySelector('.chrono-record')?.textContent).toBe("Record à battre : 2 d'affilée sur 12 · 16\u00a0% en 4\u00a0s.");
  });
});

describe('zones contestées et enclaves (décision « Zones contestées et enclaves »)', () => {
  it('admises en épreuve, à chaque toucher (la date d’effet du 09/11/2026 est passée : plus de de fait strict)', () => {
    const { v, lancer } = contexte(() => Date.UTC(2026, 10, 8));
    lancer();
    v.toucher?.(0, 0, {} as PointerEvent);
    vi.advanceTimersByTime(1_000);
    v.toucher?.(0, 0, {} as PointerEvent);
    expect(optionsNoter).toEqual([{ acceptes: true }, { acceptes: true }]);
  });
});

describe('rétroaction d’une zone admise', () => {
  it('Chrono : « Juste (zone contestée, tenue par la Russie) », sans « +points » (barème 2) ; Sans faute : « Juste (enclave : Baïkonour) »', () => {
    const { v, zone, lancer } = contexte();
    lancer('chrono');
    admisSuivant = { zone: 'NE_B89', tenant: 'RUS', sorte: 'contestee' };
    v.toucher?.(0, 0, {} as PointerEvent);
    const retro = () => zone.querySelector('#barre-chrono .essai-retro')?.textContent ?? '';
    expect(retro()).toBe('Juste (zone contestée, tenue par la Russie)');
    vi.advanceTimersByTime(1_000);
    admisSuivant = null;
    v.toucher?.(0, 0, {} as PointerEvent);
    expect(retro()).toBe('Juste');
    const s = lancer as (m: 'sansfaute') => void;
    s('sansfaute');
    admisSuivant = { zone: 'NE_KAB', tenant: 'NE_KAB', sorte: 'enclave' };
    v.toucher?.(0, 0, {} as PointerEvent);
    expect(retro()).toBe('Juste (enclave : Baïkonour)');
  });
});

describe('rendu par sujet (étude J2 § 5.1)', () => {
  const retro = (zone: El) => zone.querySelector('#barre-chrono .essai-retro')?.textContent ?? '';
  const barre = (zone: El) => zone.querySelector('#barre-chrono')?.innerText ?? '';

  it('pays et communes : « Touche : » et le nom, le temps écoulé de leur sujet', () => {
    for (const [sujet, fin] of [
      ['pays', ''],
      ['communes', ''],
    ] as const) {
      const { zone, consigne, lancer } = contexte();
      lancer('chrono', AMS, sujet);
      const id = consigne()!;
      expect(zone.querySelector('#barre-chrono .essai-consigne')?.textContent).toBe(`Touche : ${id}`);
      vi.advanceTimersByTime(15_000);
      // Le temps écoulé est une erreur, sans points (barème 2) : pas de « +0 », au Chrono comme à Sans faute.
      expect(retro(zone)).toBe(`Temps écoulé · bonne réponse : ${id}, en vert${fin}`);
      const c = contexte();
      c.lancer('sansfaute', AMS, sujet);
      vi.advanceTimersByTime(15_000);
      expect(retro(c.zone)).toMatch(/^Temps écoulé · bonne réponse : .+, en vert$/);
    }
  });

  it('un sujet factice : énoncé, « tu as touché », temps écoulé et bilan par son rendu, aucun id brut affiché', () => {
    const { v, zone, consigne, lancer } = contexte();
    faux = new Set([1]);
    lancer('chrono', AMS, FACTICE);
    const vus: string[] = [];
    // 1re question : un toucher faux (BRA désigné).
    const q1 = consigne()!;
    expect(zone.querySelector('#barre-chrono .essai-consigne')?.textContent).toBe(`Cherche : énoncé ${code(q1)}`);
    vi.advanceTimersByTime(100);
    v.toucher?.(0, 0, {} as PointerEvent);
    expect(retro(zone)).toMatch(new RegExp(`^Faux : touché ${code('BRA')}, à 120`));
    vus.push(barre(zone));
    // 2e : le temps écoulé.
    continuer(zone);
    const q2 = consigne()!;
    vus.push(barre(zone));
    vi.advanceTimersByTime(15_000);
    expect(retro(zone)).toBe(`sablier ${code(q2)}`);
    vus.push(barre(zone));
    continuer(zone);
    // Les 10 autres, justes ; la première dans une zone contestée tenue par la Russie, dite par le rendu du sujet.
    for (let i = 0; i < 10; i++) {
      vus.push(barre(zone));
      admisSuivant = i === 0 ? { zone: 'NE_B89', tenant: 'RUS', sorte: 'contestee' } : null;
      v.toucher?.(0, 0, {} as PointerEvent);
      if (i === 0) expect(retro(zone)).toMatch(new RegExp(`^Juste \\(zone contestée, tenue par lieu ${code('RUS')}\\)`));
      expect(retro(zone)).not.toContain('+');
      vus.push(barre(zone));
      vi.advanceTimersByTime(900);
    }
    const bilan = zone.querySelector('#chrono-bilan')!;
    expect(bilan.hidden).toBe(false);
    expect(bilan.innerText).toContain(`bilan-localiser ${code(q1)} → touché ${code('BRA')}, à 120`);
    expect(bilan.innerText).toContain(`bilan-localiser ${code(q2)} : temps écoulé`);
    vus.push(bilan.innerText);
    const ids = catalogue(pays).find((x) => x.id === AMS)!.ids;
    for (const t of vus) sansBrut(t, [...ids, 'BRA', 'RUS', 'Russie', 'NE_B89']);
  });

  it('un sujet factice en Sans faute : le temps écoulé par son rendu, sans points', () => {
    const { zone, consigne, lancer } = contexte();
    lancer('sansfaute', AMS, FACTICE);
    const q = consigne()!;
    vi.advanceTimersByTime(15_000);
    expect(retro(zone)).toBe(`sablier ${code(q)}`);
  });
});

// Le sujet Capitales en épreuve (D38 d) : Classé › Capitales (décision
// « Ouverture des épreuves d'un sujet », 12/11) ; la vue les pose.
describe('le sujet Capitales en épreuve', () => {
  const NOMS_FR = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
  const EPREUVE: Record<string, string> = { BOL: 'La Paz', ARG: 'Buenos Aires', PER: 'Lima' };
  beforeAll(async () => {
    await chargerCapitales(async (chemin) => JSON.parse(readFileSync(`public${chemin}`, 'utf8')));
  });

  it('la capitale de l’épreuve, la même à chaque partie (La Paz pour la Bolivie) ; la rétroaction nomme le pays, sans anneau ; bilan « ville (pays) »', () => {
    for (let k = 0; k < 3; k++) {
      const { v, zone, consigne, lancer } = contexte(undefined, NOMS_FR);
      faux = new Set([1]);
      touchers = 0;
      lancer('chrono', AMS, 'capitales');
      const vus: string[] = [];
      for (let q = 0; q < 12; q++) {
        const id = consigne();
        if (!id) break;
        const c = zone.querySelector('#barre-chrono .essai-consigne')!;
        expect(c.textContent!.startsWith('Pays dont la capitale est : ')).toBe(true);
        expect(c.classList.contains('consigne-deux-lignes')).toBe(true);
        if (EPREUVE[id]) expect(c.querySelector('strong')!.textContent).toBe(EPREUVE[id]);
        vi.advanceTimersByTime(100);
        v.toucher?.(0, 0, {} as PointerEvent);
        const r = zone.querySelector('#barre-chrono .essai-retro')!.textContent!;
        if (id === 'BOL' && q > 0) expect(r).toBe('Juste · La Paz, siège du gouvernement (Bolivie)');
        if (q === 0) expect(r).toMatch(/^Faux : Brésil, à 120/);
        vus.push(zone.querySelector('#barre-chrono')!.innerText);
        vi.advanceTimersByTime(2_000);
        continuer(zone);
      }
      const bilan = zone.querySelector('#chrono-bilan')?.innerText ?? zone.innerText;
      vus.push(bilan);
      expect(bilan).toMatch(/\S+ \([^)]+\) → Brésil/);
      for (const t of vus) expect(t).not.toMatch(/\bQ\d+\b/);
    }
  });
  /** Une partie entière du Chrono des capitales sur cette série, chaque toucher juste : la capitale montrée pour chaque pays. */
  function partieEntiere(serie: string, maintenant?: () => number) {
    const ctx = contexte(maintenant, NOMS_FR);
    ctx.lancer('chrono', serie, 'capitales');
    const montrees = new Map<string, string>();
    const options = new Map<string, unknown>();
    for (let q = 0; q < 200; q++) {
      const id = ctx.consigne();
      if (!id) break;
      montrees.set(id, ctx.zone.querySelector('#barre-chrono .essai-consigne strong')!.textContent!);
      vi.advanceTimersByTime(100);
      const avant = optionsNoter.length;
      ctx.v.toucher?.(0, 0, {} as PointerEvent);
      // La partie est finie : la consigne garde la dernière question, que ce
      // toucher ignoré ne doit pas écraser (Israël tiré en dernier en Asie).
      if (optionsNoter.length === avant) break;
      options.set(id, optionsNoter[avant]);
      vi.advanceTimersByTime(1_000);
    }
    return { ...ctx, montrees, options };
  }

  it('D38 d : deux parties du Chrono des capitales (Tous les pays) montrent les mêmes indices pour les 12 pays à plusieurs capitales, ceux de l’épreuve (e: 1)', () => {
    const cap = capitalesChargees()!;
    const plusieurs = [...cap.parPays.values()].filter((c) => c.justes.length > 1).map((c) => c.pays);
    const tous = catalogue(pays).find((x) => x.id === 'tous')!.ids;
    const douze = plusieurs.filter((id) => tous.includes(id));
    expect(douze).toHaveLength(12);
    // Deux tirages de l'ordre différents, et un hasard qui, hors épreuve, ferait varier la capitale montrée.
    const aleas = [0.01, 0.99];
    const parties = aleas.map((x) => {
      vi.spyOn(Math, 'random').mockReturnValue(x);
      try {
        return partieEntiere('tous');
      } finally {
        vi.restoreAllMocks();
      }
    });
    for (const p of parties) expect(p.montrees.size).toBe(195);
    const [a, b] = parties.map((p) => douze.map((id) => p.montrees.get(id)));
    expect(a).toEqual(b);
    expect(a).toEqual(douze.map((id) => cap.parPays.get(id)!.epreuve.nom));
    // La plus connue (La Paz, Abidjan), sauf la Palestine : la principale (Jérusalem-Est).
    const de = (id: string) => parties[0]!.montrees.get(id);
    expect([de('BOL'), de('CIV'), de('PSE')]).toEqual(['La Paz', 'Abidjan', 'Jérusalem-Est']);
    // Chaque pays, ses 195 indices : les mêmes d'une partie à l'autre.
    expect([...parties[0]!.montrees].sort()).toEqual([...parties[1]!.montrees].sort());
  });

  it('D36 i au Chrono des capitales : Jérusalem admet la Palestine, Jérusalem-Est Israël (zones admises de la question)', () => {
    const { options, montrees } = partieEntiere('Asia', () => Date.parse('2026-11-16T00:00:00Z'));
    expect([montrees.get('ISR'), montrees.get('PSE')]).toEqual(['Jérusalem', 'Jérusalem-Est']);
    const zones = (id: string) => ((options.get(id) as { acceptes: Map<string, { zone: string; sorte: string }[]> }).acceptes.get(id) ?? []).filter((z) => z.sorte === 'capitale').map((z) => z.zone);
    expect(zones('ISR')).toEqual(['PSE']);
    expect(zones('PSE')).toEqual(['ISR']);
    // Un pays à une seule capitale : aucune zone admise de plus pour le sujet.
    expect((options.get('JPN') as { acceptes: unknown }).acceptes).toBe(true);
  });

  it('bilan d’une épreuve des capitales : « Chrono · Capitales · Océanie » (nomEpreuve), son record sous chrono:capitales:Oceania, son classement', () => {
    const { zone } = partieEntiere('Oceania');
    expect(zone.querySelector('#chrono-bilan h2')!.textContent).toBe('Chrono · Capitales · Océanie');
    const e = idEpreuve('Oceania', 'chrono', 'capitales');
    expect(lireRecords(localStorage).get(e)?.questions).toBe(14);
    expect(lireRecords(localStorage).has(idEpreuve('Oceania'))).toBe(false);
    expect(blocClassement.mock.calls.at(-1)![0]).toBe(e);
  });
});

// Le sujet Drapeaux en épreuve (étude J2 § 2.2, 5.3 ; lot 2, partie C) : son
// rendu, la partie attendue au départ (décision « Images d'une épreuve »,
// lot 2b), le temps qui attend un drapeau pas encore là (le filet), les
// jumeaux (D41 d), le bilan et le classement. Lancée ici
// directement, comme Jouer la lance (tests/jouer.test.ts).
describe('le sujet Drapeaux en épreuve', () => {
  const NOMS_FR = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
  beforeAll(async () => {
    await chargerDrapeaux(async (chemin) => JSON.parse(readFileSync(`public${chemin}`, 'utf8')));
  });

  it('la barre montre le drapeau (alt « Drapeau à reconnaître »), jamais le pays avant la réponse ; la rétroaction le nomme ; le jumeau en zone admise du sujet', () => {
    const { v, zone, consigne, lancer } = contexte(undefined, NOMS_FR);
    faux = new Set([2]);
    lancer('chrono', AMS, 'drapeaux');
    for (let q = 0; q < 3; q++) {
      const id = consigne()!;
      const c = zone.querySelector('#barre-chrono .essai-consigne')!;
      expect(c.textContent).toBe('Pays de ce drapeau : ');
      expect(c.classList.contains('consigne-image')).toBe(true);
      const img = c.querySelector('strong img')!;
      expect(img.getAttribute('src')).toBe(drapeauxCharges()!.parPays.get(id)!.montre);
      expect(img.getAttribute('alt')).toBe('Drapeau à reconnaître');
      expect(img.getAttribute('title')).toBeNull();
      // La barre entière, attributs compris (title, aria-* de la consigne, de son <strong>, de l'image), data-* exceptés.
      sansBrut(ditsPar(zone.querySelector('#barre-chrono')!).join(' | '), [id, NOMS_FR[id]!]);
      vi.advanceTimersByTime(100);
      v.toucher?.(0, 0, {} as PointerEvent);
      const r = zone.querySelector('#barre-chrono .essai-retro')!.textContent!;
      if (q === 1) expect(r).toMatch(/^Faux : Brésil, à 120/);
      else expect(r).toBe(`Juste · ${NOMS_FR[id]}`);
      vi.advanceTimersByTime(2_000);
      continuer(zone);
    }
    // Les options de noter() : celles du sujet (aucun jumeau en Amérique du Sud).
    expect(optionsNoter.every((o) => (o as { acceptes: unknown }).acceptes === true)).toBe(true);
  });

  /** Une partie entière (chaque toucher juste, 0,1 s) : les cibles dans l'ordre des questions, et l'image montrée de chacune. */
  function partieEntiere(mode: 'chrono' | 'sansfaute', serie: string, vrai?: NoterVrai) {
    const ctx = contexte(() => Date.parse('2026-11-16T00:00:00Z'), NOMS_FR, vrai);
    ctx.lancer(mode, serie, 'drapeaux');
    const ordre: string[] = [];
    const images = new Map<string, string>();
    const retros = new Map<string, string>();
    for (let q = 0; q < 200; q++) {
      const id = ctx.consigne();
      if (!id || ctx.zone.querySelector('#barre-chrono')!.hidden) break;
      ordre.push(id);
      images.set(id, ctx.zone.querySelector('#barre-chrono .essai-consigne strong img')!.getAttribute('src')!);
      vi.advanceTimersByTime(100);
      const avant = optionsNoter.length;
      ctx.v.toucher?.(0, 0, {} as PointerEvent);
      if (optionsNoter.length === avant) break;
      retros.set(id, ctx.zone.querySelector('#barre-chrono .essai-retro')!.textContent!);
      // La pause d'une réponse juste (0,9 s), sans entamer le délai de la question suivante.
      vi.advanceTimersByTime(1_000);
    }
    return { ...ctx, ordre, images, retros };
  }

  it('bilan d’une épreuve des drapeaux : « Chrono · Drapeaux · Océanie » (nomEpreuve), son record sous chrono:drapeaux:Oceania, son classement ; le drapeau montré est d[0], le même pour tous', () => {
    const { zone, ordre, images } = partieEntiere('chrono', 'Oceania');
    expect(ordre).toHaveLength(14);
    expect(zone.querySelector('#chrono-bilan h2')!.textContent).toBe('Chrono · Drapeaux · Océanie');
    const e = idEpreuve('Oceania', 'chrono', 'drapeaux');
    expect(e).toBe('chrono:drapeaux:Oceania');
    expect(lireRecords(localStorage).get(e)).toMatchObject({ questions: 14, justes: 14, points: 14 });
    expect(lireRecords(localStorage).has(idEpreuve('Oceania'))).toBe(false);
    expect(lireRecords(localStorage).has(idEpreuve('Oceania', 'chrono', 'capitales'))).toBe(false);
    expect(blocClassement.mock.calls.at(-1)![0]).toBe(e);
    for (const id of ordre) expect(images.get(id)).toBe(drapeauxCharges()!.parPays.get(id)!.justes[0]);
  });

  it('D41 : deux drapeaux justes (Afghanistan, Bolivie), en épreuve le premier (d[0]) d’une partie à l’autre, quel que soit le tirage', () => {
    for (const x of [0.01, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(x);
      try {
        const { images } = partieEntiere('chrono', 'tous');
        expect(images.size).toBe(195);
        for (const id of ['AFG', 'BOL']) {
          const d = drapeauxCharges()!.parPays.get(id)!;
          expect(d.justes.length).toBeGreaterThan(1);
          expect(images.get(id)).toBe(d.justes[0]);
        }
      } finally {
        vi.restoreAllMocks();
      }
    }
  });

  /** Les images factices demandées au départ d'une partie, chacune réussie (ok) ou échouée (ko) à la demande. */
  let faites: { a: string; ok: () => void; ko: () => void }[] = [];
  const charger: ChargerImage = (a) =>
    new Promise<void>((ok, ko) => {
      faites.push({ a, ok, ko: () => ko(new Error('hors ligne')) });
    });
  /** Le manifeste relu : les images déjà chargées par les tests d'avant sont oubliées avec lui. */
  const pageNeuve = async () => {
    faites = [];
    oublierDrapeaux();
    await chargerDrapeaux(async (chemin) => JSON.parse(readFileSync(`public${chemin}`, 'utf8')));
  };
  const nSerie = (serie: string) => catalogue(pays).find((x) => x.id === serie)!.n;

  it('préchargement (étude J2 § 2.2) : au départ, le drapeau de chaque question de la partie, dans l’ordre où elles viendront ; rien pour les pays', async () => {
    await pageNeuve();
    for (const mode of ['chrono', 'sansfaute'] as const) {
      faites = [];
      // Une série par mode : une image déjà chargée dans la page ne s'attend plus.
      const serie = { chrono: 'Oceania', sansfaute: 'South America' }[mode];
      const { v, consigne, lancer } = contexte(undefined, NOMS_FR, undefined, charger);
      lancer(mode, serie, 'drapeaux');
      const n = nSerie(serie);
      expect(faites, mode).toHaveLength(n);
      expect(new Set(faites.map((f) => f.a)).size).toBe(n);
      for (const f of faites) f.ok();
      await vi.advanceTimersByTimeAsync(0);
      const premiere = consigne()!;
      expect(faites[0]!.a, mode).toBe(drapeauxCharges()!.parPays.get(premiere)!.montre);
      v.desactiver();
    }
    // Le Chrono des pays n'a pas d'image à attendre.
    faites = [];
    contexte(undefined, undefined, undefined, charger).lancer('chrono', 'Africa', 'pays');
    expect(faites).toEqual([]);
  });

  describe('décision « Images d’une épreuve » : la partie attend tous ses drapeaux avant sa première question', () => {
    const O = 'Oceania';
    beforeEach(pageNeuve);
    /** La partie et ce que montre sa barre. */
    function partie(mode: 'chrono' | 'sansfaute' = 'chrono') {
      const ctx = contexte(() => Date.parse('2026-11-16T00:00:00Z'), NOMS_FR, undefined, charger);
      ctx.lancer(mode, O, 'drapeaux');
      const el = (sel: string) => ctx.zone.querySelector(sel)!;
      return {
        ...ctx,
        barre: () => el('#barre-chrono'),
        chargement: () => el('#chrono-chargement'),
        reessayer: () => el('#chrono-reessayer'),
        /** La question est-elle montrée (énoncé, temps) ? */
        question: () => !el('#barre-chrono').hidden && !el('#barre-chrono .essai-ligne').hidden && !el('#barre-chrono .chrono-temps').hidden && ctx.consigne() !== undefined,
      };
    }
    const n = () => nSerie(O);
    const charge = (k: number, total = n()) => remplir(textes.chrono.chargement_images, { n: k, total });

    it('la première question n’apparaît qu’au dernier drapeau, sans délai maximal ; « Chargement des drapeaux… n / N » au-delà de 150 ms ; puis ses 15 s entières', async () => {
      const p = partie();
      expect(faites).toHaveLength(n());
      // Rien tout de suite : ni question, ni message (un chargement bref ne clignote pas).
      expect(p.barre().hidden).toBe(true);
      expect(p.question()).toBe(false);
      vi.advanceTimersByTime(149);
      expect(p.barre().hidden).toBe(true);
      vi.advanceTimersByTime(1);
      expect(p.barre().hidden).toBe(false);
      expect(p.chargement().hidden).toBe(false);
      expect(p.chargement().getAttribute('aria-live')).toBe('polite');
      // La région polie apparaît vide, son texte suit (ANNONCE_MS) : sinon un lecteur d'écran ne le lirait pas.
      expect(p.chargement().textContent).toBe('');
      vi.advanceTimersByTime(ANNONCE_MS);
      expect(p.chargement().textContent).toBe(charge(0));
      expect(p.reessayer().hidden).toBe(true);
      expect(p.question()).toBe(false);
      for (let k = 0; k < n() - 1; k++) {
        faites[k]!.ok();
        await vi.advanceTimersByTimeAsync(0);
        expect(p.chargement().textContent).toBe(charge(k + 1));
        expect(p.question()).toBe(false);
      }
      // Tant que le dernier n'est ni arrivé ni en échec, on attend : aucun toucher ne compte, rien ne s'enregistre.
      await vi.advanceTimersByTimeAsync(120_000);
      expect(p.question()).toBe(false);
      p.v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      expect(lireRecords(localStorage).size).toBe(0);
      faites.at(-1)!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(p.question()).toBe(true);
      expect(p.chargement().hidden).toBe(true);
      expect(p.zone.querySelector('#barre-chrono .essai-consigne strong img')!.getAttribute('src')).toBe(faites[0]!.a);
      expect(p.zone.querySelector('.chrono-secondes')!.textContent).toBe('15\u00a0s');
      // Le temps part au dernier drapeau : rien d'écoulé à 14,9 s, écoulé à 15 s.
      vi.advanceTimersByTime(14_900);
      expect(p.zone.querySelector('#barre-chrono .essai-retro')!.textContent).toBe('');
      vi.advanceTimersByTime(200);
      expect(p.zone.querySelector('#barre-chrono .essai-retro')!.textContent).toMatch(/^Temps écoulé/);
      p.v.desactiver();
    });

    it('tout chargé en moins de 150 ms : la question tout de suite, le message jamais montré ; rejouée, la partie part sans rien attendre', async () => {
      const p = partie('sansfaute');
      for (const f of faites) f.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(p.question()).toBe(true);
      expect(p.chargement().hidden).toBe(true);
      vi.advanceTimersByTime(200);
      expect(p.chargement().hidden).toBe(true);
      p.v.desactiver();
      // Une partie relancée, ses drapeaux déjà chargés dans la page : aucune nouvelle demande, la première question aussitôt.
      const avant = faites.length;
      const q = partie('chrono');
      expect(faites).toHaveLength(avant);
      expect(q.question()).toBe(true);
      q.v.desactiver();
    });

    it('un drapeau en échec : « Les drapeaux n’ont pas pu se charger (hors ligne ?) » et « Réessayer », qui ne redemande que les échoués ; la partie part quand tous sont là', async () => {
      const p = partie('sansfaute');
      const echecs = [3, 7];
      faites.forEach((f, k) => (echecs.includes(k) ? f.ko() : f.ok()));
      const echoues = echecs.map((k) => faites[k]!.a);
      await vi.advanceTimersByTimeAsync(0);
      // L'échec se montre tout de suite (sans attendre 150 ms) ; sa région polie apparaît vide, son texte suit (ANNONCE_MS).
      expect(p.barre().hidden).toBe(false);
      expect(p.chargement().hidden).toBe(false);
      expect(p.chargement().textContent).toBe('');
      expect(p.reessayer().hidden).toBe(false);
      vi.advanceTimersByTime(ANNONCE_MS);
      expect(p.chargement().textContent).toBe(textes.chrono.chargement_echec);
      expect(p.chargement().textContent).toBe('Les drapeaux n\'ont pas pu se charger (hors ligne ?).');
      expect(p.reessayer().hidden).toBe(false);
      expect(p.reessayer().textContent).toBe('Réessayer');
      // Après « Abandonner » : caché dès son toucher, il ne laisse rien glisser sous le doigt (un second toucher n'abandonne pas).
      const actions = p.zone.querySelectorAll('#barre-chrono .essai-actions button').map((b) => b.id);
      expect(actions).toEqual(['chrono-abandonner', 'chrono-reessayer', 'chrono-continuer']);
      expect(p.question()).toBe(false);
      const avant = faites.length;
      p.reessayer().click();
      // Seuls les échoués, par une nouvelle demande ; le progrès repart des déjà chargés.
      expect(faites.slice(avant).map((f) => f.a)).toEqual(echoues);
      expect(p.chargement().textContent).toBe(charge(n() - 2));
      expect(p.reessayer().hidden).toBe(true);
      faites[avant]!.ok();
      faites[avant + 1]!.ko();
      await vi.advanceTimersByTimeAsync(0);
      expect(p.chargement().textContent).toBe(textes.chrono.chargement_echec);
      expect(p.question()).toBe(false);
      p.reessayer().click();
      expect(faites.slice(avant + 2).map((f) => f.a)).toEqual([echoues[1]]);
      expect(p.question()).toBe(false);
      faites.at(-1)!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(p.question()).toBe(true);
      // Le délai part maintenant, entier.
      expect(p.zone.querySelector('.chrono-secondes')!.textContent).toBe('15\u00a0s');
      p.v.desactiver();
    });

    it('abandonner pendant le chargement (« Abandonner », ou la vue quittée) : rien de compté, aucune question après coup ; relancée, une seule partie part', async () => {
      const p = partie();
      vi.advanceTimersByTime(200);
      p.zone.querySelector('#chrono-abandonner')!.click();
      expect(p.versJouer).toHaveBeenCalledWith(`jouer/classe/drapeaux/${O}`, textes.chrono.abandon);
      expect(p.barre().hidden).toBe(true);
      // Les drapeaux arrivent après l'abandon : rien ne s'affiche, rien ne se note ni ne s'enregistre.
      faites.slice(0, 5).forEach((f) => f.ok());
      await vi.advanceTimersByTimeAsync(0);
      expect(p.barre().hidden).toBe(true);
      // Relancée pendant que les autres chargent encore (les mêmes, pas redemandés), puis la vue quittée.
      const avant = faites.length;
      p.lancer('chrono', O, 'drapeaux');
      expect(faites).toHaveLength(avant);
      vi.advanceTimersByTime(150 + ANNONCE_MS);
      expect(p.chargement().textContent).toBe(charge(5));
      p.v.desactiver();
      expect(p.v.redirection?.()).toEqual({ cible: `jouer/classe/drapeaux/${O}`, message: textes.chrono.abandon });
      // Un drapeau en échec après la sortie : ni l'échec ni « Réessayer » ne s'affichent par-dessus Jouer.
      faites[5]!.ko();
      faites.slice(6).forEach((f) => f.ok());
      await vi.advanceTimersByTimeAsync(20_000);
      expect(p.barre().hidden).toBe(true);
      expect(p.chargement().hidden).toBe(true);
      expect(p.reessayer().hidden).toBe(true);
      expect(p.consigne()).toBeUndefined();
      p.v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      expect(lireRecords(localStorage).size).toBe(0);
      expect(blocClassement).not.toHaveBeenCalled();
      // Une partie relancée ensuite : seul l'échoué est redemandé ; arrivé, elle part, seule.
      const apres = faites.length;
      p.lancer('chrono', O, 'drapeaux');
      expect(faites.slice(apres).map((f) => f.a)).toEqual([faites[5]!.a]);
      expect(p.question()).toBe(false);
      faites.at(-1)!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(p.question()).toBe(true);
      expect(p.zone.querySelector('.essai-compte')!.textContent).toMatch(new RegExp(`^1 / ${n()} `));
      p.v.desactiver();
    });

    it('les autres sujets partent tout de suite : pays, capitales (aucune image demandée)', async () => {
      await chargerCapitales(async (chemin) => JSON.parse(readFileSync(`public${chemin}`, 'utf8')));
      for (const sujet of ['pays', 'capitales']) {
        const ctx = contexte(undefined, NOMS_FR, undefined, charger);
        ctx.lancer('chrono', O, sujet);
        expect(ctx.consigne(), sujet).toBeDefined();
        expect(ctx.zone.querySelector('#chrono-chargement')!.hidden).toBe(true);
        ctx.v.desactiver();
      }
      expect(faites).toEqual([]);
    });
  });

  describe('un drapeau pas encore là quand sa question part : le gris 4:3 tient sa place, et le temps attend son décodage', () => {
    /** Les décodages en cours, dans l'ordre des images créées. */
    let decodages: { ok: () => void; ko: (e: unknown) => void }[] = [];
    beforeEach(() => {
      decodages = [];
      // Chaque <img> neuve n'est pas encore chargée : son décodage attend le test.
      const creerEl = document.createElement;
      document.createElement = ((t: string) => {
        const e = creerEl(t) as unknown as El;
        if (t === 'img') Object.assign(e, { complete: false, decode: () => new Promise<void>((ok, ko) => decodages.push({ ok, ko })) });
        return e;
      }) as typeof document.createElement;
    });

    it('aucun toucher ne compte et le délai ne court pas avant le décodage ; décodée, la question a ses 15 s entières', async () => {
      const { v, zone, consigne, lancer } = contexte(undefined, NOMS_FR);
      lancer('chrono', AMS, 'drapeaux');
      const barre = () => zone.querySelector('#barre-chrono')!;
      const retro = () => zone.querySelector('#barre-chrono .essai-retro')!.textContent;
      expect(barre().hidden).toBe(false);
      expect(zone.querySelector('#barre-chrono .essai-consigne strong img')).not.toBeNull();
      expect(zone.querySelector('.chrono-secondes')!.textContent).toBe('15\u00a0s');
      vi.advanceTimersByTime(2_000);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      // La rétroaction dit l'attente ; décodée, elle s'efface.
      expect(retro()).toBe(textes.chrono.image_attente);
      expect(decodages).toHaveLength(1);
      decodages[0]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(retro()).toBe('');
      // 15 s entières à partir du décodage : rien d'écoulé à 14,9 s, écoulé à 15 s.
      vi.advanceTimersByTime(14_900);
      expect(retro()).toBe('');
      vi.advanceTimersByTime(200);
      expect(retro()).toMatch(/^Temps écoulé/);
      const premiere = consigne();
      // La question suivante : la même attente ; un toucher après le décodage compte, son temps depuis l'ouverture.
      continuer(zone);
      expect(consigne()).not.toBe(premiere);
      expect(decodages).toHaveLength(2);
      vi.advanceTimersByTime(1_000);
      decodages[1]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      vi.advanceTimersByTime(300);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(1);
      expect(retro()).toMatch(/^Juste/);
      v.desactiver();
    });

    it('un échec du décodage ne bloque pas : la question part ; au-delà de ATTENTE_IMAGE_MS sans réponse, elle part aussi, une fois', async () => {
      const { ATTENTE_IMAGE_MS } = await import('../src/vues/chrono');
      const { v, zone, lancer } = contexte(undefined, NOMS_FR);
      lancer('chrono', AMS, 'drapeaux');
      const retro = () => zone.querySelector('#barre-chrono .essai-retro')!.textContent;
      decodages[0]!.ko(new Error('EncodingError'));
      await vi.advanceTimersByTimeAsync(0);
      // Le temps court sans l'image, et la rétroaction le dit.
      expect(retro()).toBe(textes.chrono.image_absente);
      vi.advanceTimersByTime(15_100);
      expect(retro()).toMatch(/^Temps écoulé/);
      // La deuxième question : son image ne vient jamais ; le temps part à ATTENTE_IMAGE_MS.
      // Après le temps écoulé : la correction passée (« Continuer »), puis l'attente.
      continuer(zone);
      vi.advanceTimersByTime(ATTENTE_IMAGE_MS - 100);
      expect(retro()).toBe(textes.chrono.image_attente);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      vi.advanceTimersByTime(100);
      expect(retro()).toBe(textes.chrono.image_absente);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(1);
      // Un décodage arrivé après coup ne rouvre rien (la réponse est donnée, sa rétroaction reste).
      decodages[1]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(retro()).toMatch(/^Juste/);
      expect(optionsNoter).toHaveLength(1);
      v.desactiver();
    });

    it('Sans faute : le délai ne court pas pendant l’attente ; abandonner pendant l’attente ne lance rien', async () => {
      const { v, zone, versJouer, lancer } = contexte(undefined, NOMS_FR);
      lancer('sansfaute', AMS, 'drapeaux');
      vi.advanceTimersByTime(2_500);
      decodages[0]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(zone.querySelector('.chrono-secondes')!.textContent).toBe('15\u00a0s');
      zone.querySelector('#chrono-abandonner')!.click();
      expect(versJouer).toHaveBeenCalledWith(`jouer/classe/drapeaux/${AMS}`, textes.chrono.abandon);
      // Partie neuve, abandonnée pendant l'attente : son décodage tardif n'ouvre rien.
      lancer('sansfaute', AMS, 'drapeaux');
      zone.querySelector('#chrono-abandonner')!.click();
      decodages.at(-1)!.ok();
      await vi.advanceTimersByTimeAsync(0);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      expect(zone.querySelector('#barre-chrono')!.hidden).toBe(true);
    });

    it('le drapeau arrivé après ATTENTE_IMAGE_MS, la question ouverte et sans réponse : le message d’absence s’efface', async () => {
      const { ATTENTE_IMAGE_MS } = await import('../src/vues/chrono');
      const { v, zone, lancer } = contexte(undefined, NOMS_FR);
      lancer('chrono', AMS, 'drapeaux');
      const retro = () => zone.querySelector('#barre-chrono .essai-retro')!.textContent;
      vi.advanceTimersByTime(ATTENTE_IMAGE_MS);
      expect(retro()).toBe(textes.chrono.image_absente);
      decodages[0]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      expect(retro()).toBe('');
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(1);
      v.desactiver();
    });

    it('une partie relancée avant le décodage du drapeau de l’abandonnée : ce décodage tardif n’ouvre pas sa question (la nouvelle attend le sien)', async () => {
      const { v, zone, lancer } = contexte(undefined, NOMS_FR);
      lancer('chrono', AMS, 'drapeaux');
      zone.querySelector('#chrono-abandonner')!.click();
      lancer('chrono', AMS, 'drapeaux');
      expect(decodages).toHaveLength(2);
      decodages[0]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(0);
      vi.advanceTimersByTime(1_000);
      expect(zone.querySelector('.chrono-secondes')!.textContent).toBe('15 s');
      // Son propre décodage, lui, l'ouvre.
      decodages[1]!.ok();
      await vi.advanceTimersByTimeAsync(0);
      v.toucher?.(0, 0, {} as PointerEvent);
      expect(optionsNoter).toHaveLength(1);
      v.desactiver();
    });
  });

  // D41 d, § 2.2 : le vrai noter() sur la carte du monde, la question des jumeaux touchée sur l'autre.
  describe('jumeaux en épreuve (D41 d) : Monaco touché pour l’Indonésie juste au Chrono des drapeaux, faux au Chrono des pays ; Roumanie et Tchad de même', () => {
    const lire = (f: string) => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8'));
    const donnees: DonneesCarte = assembler(lire('monde.topo.json') as Topology<never>, lire('pays.json'), lire('contestees.json'), lire('noms.fr.json'));
    const JUMEAU: Record<string, string> = { IDN: 'MCO', MCO: 'IDN', ROU: 'TCD', TCD: 'ROU' };
    /** Chaque question touchée au point de son pays, sauf les jumeaux : sur l'autre. */
    const vrai: NoterVrai = { donnees, zone: (c) => JUMEAU[c] ?? c };

    it('Chrono (Asie) : l’Indonésie demandée, Monaco touché : juste, « même drapeau que Monaco » ; au Chrono des pays : faux', () => {
      const d = partieEntiere('chrono', 'Asia', vrai);
      expect(d.ordre).toHaveLength(48);
      expect(d.retros.get('IDN')).toBe('Juste (même drapeau que Monaco) · Indonésie');
      expect(lireRecords(localStorage).get(idEpreuve('Asia', 'chrono', 'drapeaux'))).toMatchObject({ justes: 48, points: 48 });
      // Sous Pays, la même partie : le toucher sur Monaco est faux, l'admis du sujet n'y est pas.
      const ctx = contexte(() => Date.parse('2026-11-16T00:00:00Z'), NOMS_FR, vrai);
      ctx.lancer('chrono', 'Asia', 'pays');
      for (let q = 0; q < 48; q++) {
        const id = ctx.consigne()!;
        vi.advanceTimersByTime(100);
        ctx.v.toucher?.(0, 0, {} as PointerEvent);
        if (id === 'IDN') expect(ctx.zone.querySelector('#barre-chrono .essai-retro')!.textContent).toMatch(/^Faux : Monaco, à /);
        vi.advanceTimersByTime(2_000);
        continuer(ctx.zone);
      }
      expect(lireRecords(localStorage).get(idEpreuve('Asia'))?.justes).toBe(47);
    });

    it('Sans faute (Europe) : Monaco demandé, l’Indonésie touchée, la partie continue jusqu’à la série vidée ; sous Pays, elle s’arrête là', () => {
      const d = partieEntiere('sansfaute', 'Europe', vrai);
      expect(d.retros.get('MCO')).toMatch(/^Juste \(même drapeau que l'Indonésie\) · Monaco$/);
      expect(d.retros.get('ROU')).toMatch(/^Juste \(même drapeau que le Tchad\) · Roumanie$/);
      expect(lireRecords(localStorage).get(idEpreuve('Europe', 'sansfaute', 'drapeaux'))).toMatchObject({ justes: 44, questions: 44 });
      const ctx = contexte(() => Date.parse('2026-11-16T00:00:00Z'), NOMS_FR, vrai);
      ctx.lancer('sansfaute', 'Europe', 'pays');
      const vus: string[] = [];
      for (let q = 0; q < 44 && !ctx.zone.querySelector('#barre-chrono')!.hidden; q++) {
        vus.push(ctx.consigne()!);
        vi.advanceTimersByTime(100);
        ctx.v.toucher?.(0, 0, {} as PointerEvent);
        vi.advanceTimersByTime(2_000);
        continuer(ctx.zone);
      }
      // La première erreur finit la partie : Monaco ou la Roumanie, celui qui vient d'abord.
      expect(['MCO', 'ROU']).toContain(vus.at(-1));
      expect(lireRecords(localStorage).get(idEpreuve('Europe', 'sansfaute'))?.justes).toBe(vus.length - 1);
    });

    it('Chrono (Afrique) : le Tchad demandé, la Roumanie touchée : juste', () => {
      const d = partieEntiere('chrono', 'Africa', vrai);
      expect(d.retros.get('TCD')).toBe('Juste (même drapeau que la Roumanie) · Tchad');
      expect(lireRecords(localStorage).get(idEpreuve('Africa', 'chrono', 'drapeaux'))).toMatchObject({ justes: 54, questions: 54 });
    });
  });
});

describe('une partie de défi (#9)', () => {
  const jouer = (mode: 'chrono' | 'sansfaute' = 'chrono') => {
    const c = contexte();
    const s = catalogue(pays).find((x) => x.id === AMS)!;
    const defi = { graine: 42, noter: vi.fn(), bilan: vi.fn(() => new El('div')), revenir: vi.fn() };
    c.v.activer();
    c.v.lancer({ branche: 'classe', sujet: 'pays', serie: AMS, mode }, s, c.terrain as never, [...s.ids], defi as never);
    return { ...c, defi, ids: s.ids };
  };

  it("l'ordre est celui de sa graine ; finie, elle n'écrit ni record ni classement", () => {
    const { v, consigne, defi, ids, zone } = jouer();
    const vus: string[] = [];
    for (let i = 0; i < 12; i++) {
      vi.advanceTimersByTime(i ? 1_000 : 0);
      vus.push(consigne()!);
      v.toucher?.(0, 0, {} as PointerEvent);
    }
    vi.advanceTimersByTime(1_000);
    expect(vus).toEqual(ordonner(ids, 42));
    expect(defi.bilan).toHaveBeenCalledTimes(1);
    expect(defi.noter).toHaveBeenCalledTimes(13);
    expect(lireRecords(localStorage).size).toBe(0);
    expect(blocClassement).not.toHaveBeenCalled();
    expect(zone.querySelector('.defier')).toBeNull();
  });

  it.each(['chrono', 'sansfaute'] as const)('%s abandonné, ou quitté : il compte dès sa première question, le score acquis', (mode) => {
    const a = jouer(mode);
    expect(a.defi.noter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    a.v.toucher?.(0, 0, {} as PointerEvent);
    vi.advanceTimersByTime(1_000);
    a.zone.querySelector('#chrono-abandonner')!.click();
    expect(a.defi.bilan).toHaveBeenCalledWith(expect.objectContaining({ justes: 1, temps_ms: 500, ...(mode === 'chrono' ? { questions: 12 } : {}) }));
    expect(a.zone.querySelector('#chrono-bilan')!.innerText).toContain('question 2');
    expect(a.versJouer).not.toHaveBeenCalled();
    const b = jouer(mode);
    b.v.desactiver();
    expect(b.defi.bilan).toHaveBeenCalledTimes(1);
    expect(b.v.aMontrer?.()).toBe(true);
  });
});
