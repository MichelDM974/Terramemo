// Le sujet Villes dans les vues (J4, lot 4b ; étude 2026-11-25-j4-conception.md § 4 ; D609 à D612, D622) : Trouver,
// Reconnaître, la carte retournée et les épreuves, sur les villes réelles ; la distance dite (« Lyon, à 84 km »), la
// ville la plus proche du doigt sur une faute, l'anneau et le point touché, les leurres ; aucun Qid affiché. La carte
// est factice : noter() rend la note qu'on lui dit (noterPoint : tests/villes.test.ts).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { empriseVilles, IDS_VILLES, lireVilles, VILLES_CONTINENT } from '../src/map/villes';
import type { Pays } from '../src/map/types';
import type { Lancement } from '../src/vues/arbre';
import { SUJET_VILLES } from '../src/vues/arbre';
import { catalogue, nomSerie } from '../src/vues/cibles';
import type { ContexteVue } from '../src/vues/commun';
import { vueEssai } from '../src/vues/essai';
import { deVille } from '../src/vues/formes';
import { nomEpreuve } from '../src/vues/general';
import { choix } from '../src/vues/qcm';
import { vueRetournee } from '../src/vues/retournee';
import { rendu } from '../src/vues/sujets';
import { POINTS_VILLES } from '../src/vues/vignette-villes';
import { continuer, El, installerDom, installerStockage } from './dom-factice';
import { sansBrut } from './sujet-factice';

vi.mock('../src/vues/classement', () => ({ blocClassement: () => new El('section'), publierPartie: vi.fn() }));
const { vueChrono } = await import('../src/vues/chrono');

const lire = (f: string) => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8'));
const villes = lireVilles(lire('villes.json'), lire('villes.fr.json'));
const parNom = (n: string) => villes.find((v) => v.nom === n)!;
const parId = new Map(villes.map((v) => [v.id, v]));
const [LYON, PARIS, CAIRE, TOKYO] = ['Lyon', 'Paris', 'Le Caire', 'Tokyo'].map(parNom) as [(typeof villes)[0], (typeof villes)[0], (typeof villes)[0], (typeof villes)[0]];

let note: Record<string, unknown> = {};
function monde() {
  const marques: string[] = [];
  const cadrages: unknown[] = [];
  const carte = {
    cacherPastilles() {},
    etiqueter: (id: string, e: { texte: string }, c: string) => void marques.push(`étiquette ${e.texte}:${c}`),
    effacerMarques: () => void (marques.length = 0),
    marquer: (id: string, c: string) => void marques.push(`${parId.get(id)?.nom}:${c}`),
    anneau: (id: string) => void marques.push(`anneau de zone ${id}`),
    anneauEn: (p: [number, number], c: string, r = 16) => void marques.push(`anneau ${p.join(',')}:${c}:${r}`),
    montrer() {},
    montrerZone() {},
    vueEntiere: () => void cadrages.push('monde'),
    cadrer: (e: unknown) => void cadrages.push(e),
    zoomer() {},
    projection: { scale: () => 100 },
    transfo: { k: 1 },
    hote: new El('div'),
    contexteFinal: () => ({ proj: Object.assign(() => [100, 100], { scale: () => 1e4 }), t: { k: 1, x: 0, y: 0 } }),
    noter: () => note,
  };
  const donnees = { entites: [], noms: {}, villes };
  const t = { nom: 'monde', carte, donnees, jouables: [], credit: null };
  const zone = new El('main');
  const ouvrirFiche = vi.fn();
  const ctx = {
    carte,
    donnees,
    zone,
    ouvrirFiche,
    terrains: { monde: t, actif: 'monde', montrer() {}, deja: () => null, charger: vi.fn() },
    mesures: { toucher: (_e: unknown, _x: number, _y: number, f: () => unknown) => f() },
  } as unknown as ContexteVue;
  return { ctx, t, zone, marques, cadrages, ouvrirFiche };
}
const serie = (id: string, ids: readonly string[]) => ({ id, terrain: 'monde' as const, ids: [...ids], n: ids.length });
const toucher = (v: { toucher?: (x: number, y: number, ev: PointerEvent) => void }, n: Record<string, unknown>) => {
  note = { via: null, admis: null, lonlat: [5, 46], ...n };
  v.toucher?.(1, 1, {} as PointerEvent);
};
const desi = (id: string) => ({ id, via: 'trace', distance_px: 0 });

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
  installerStockage();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function lancer(ids: string[], mode: Lancement['mode'], s = serie('Europe', VILLES_CONTINENT.Europe!)) {
  const m = monde();
  const journal: { id: string; reponse: string | null; distance_km: number | null; correct: boolean }[] = [];
  const o = { versJouer: vi.fn(), seances: { libre: () => (r: (typeof journal)[0]) => void journal.push(r) }, libre: () => (r: (typeof journal)[0]) => void journal.push(r) };
  const classe = mode === 'chrono' || mode === 'sansfaute';
  const v = classe ? vueChrono(m.ctx, o as never) : vueEssai(m.ctx, o as never);
  v.activer();
  (v as ReturnType<typeof vueEssai>).lancer({ branche: classe ? 'classe' : 'entrainement', sujet: 'villes', serie: s.id, mode }, s, m.t as never, ids);
  const el = (x: string) => m.zone.querySelector(x) as El;
  return { ...m, v, el, journal };
}

describe('Trouver une ville (D610, D611)', () => {
  it('« Touche : Lyon » ; juste à 84 km : la distance dite, un anneau sur la vraie ville, un petit au point touché ; la distance au journal', () => {
    const p = lancer([LYON.id], 'localiser');
    expect(p.el('#barre-essai .essai-consigne').textContent).toBe('Touche : Lyon');
    toucher(p.v, { juste: true, via: 'trace', pick: desi(LYON.id), distance_km: 84 });
    expect(p.el('#barre-essai .essai-retro').textContent).toMatch(/^Juste : Lyon, à 84\s?km · 1 essai · /);
    expect(p.marques).toEqual(['Lyon:juste', `anneau ${LYON.point.join(',')}:juste:16`, 'anneau 5,46:choisi:5']);
    expect(p.journal).toMatchObject([{ id: LYON.id, correct: true, reponse: null, distance_km: 84 }]);
  });

  it('faux : la distance et la ville la plus proche du doigt, étiquetée ; la même ville trop loin : la distance seule ; hors du globe', () => {
    const p = lancer([LYON.id], 'localiser');
    const retro = () => p.el('#barre-essai .essai-retro').textContent;
    toucher(p.v, { juste: false, pick: desi(PARIS.id), distance_km: 240 });
    expect(retro()).toMatch(/^Faux : à 240\s?km, plus près de Paris\. Bonne réponse : Lyon, en vert : touche-la\.$/);
    expect(p.marques).toEqual(['Paris:faux', 'étiquette Paris:faux', 'Lyon:juste', `anneau ${LYON.point.join(',')}:juste:16`, 'étiquette Lyon:juste', 'anneau 5,46:choisi:5']);
    toucher(p.v, { juste: false, pick: desi(LYON.id), distance_km: 135 });
    expect(retro()).toMatch(/^Faux : à 135\s?km\. Bonne réponse/);
    toucher(p.v, { juste: false, pick: null, distance_km: null, lonlat: null });
    expect(retro()).toMatch(/^Faux : hors de la carte\. /);
    p.el('#essai-passer').click();
    // La première réponse au journal : la ville la plus proche du doigt et la distance à la cible.
    expect(p.journal).toMatchObject([{ id: LYON.id, correct: false, reponse: PARIS.id, distance_km: 240 }]);
    const bilan = p.el('#essai-bilan');
    expect(bilan.innerText).toContain('Lyon : ');
    sansBrut(bilan.innerText, IDS_VILLES);
    // Pas de fiche de ville au J4 : la ligne reste du texte.
    expect(bilan.querySelector('.ligne-fiche')).toBeNull();
  });

  it('une série de continent s’ouvre sur ses villes ; « Toutes les villes », sur le monde', () => {
    const europe = VILLES_CONTINENT.Europe!;
    expect(lancer([...europe], 'localiser').cadrages).toEqual(['monde', empriseVilles(villes.filter((v) => europe.includes(v.id)))]);
    expect(lancer([...IDS_VILLES], 'localiser', serie('tous', IDS_VILLES)).cadrages).toEqual(['monde']);
    // L'Océanie : de Perth à Papeete par l'antiméridien, pas par l'Afrique.
    const [o, , e] = empriseVilles(villes.filter((v) => v.continent === 'Oceania'))!;
    expect(o).toBeGreaterThan(100);
    expect(e).toBeLessThan(-140);
  });
});

describe('Reconnaître une ville (D612)', () => {
  it('un point allumé et son anneau, « Quelle est cette ville ? », quatre noms ; faux : les deux étiquetées ; bilan sans fiche', () => {
    const p = lancer([LYON.id], 'nommer');
    const barre = p.el('#barre-nommer');
    expect(barre.querySelector('.essai-consigne')!.textContent).toBe('Quelle est cette ville ?');
    expect(p.marques).toEqual(['Lyon:choisi', `anneau ${LYON.point.join(',')}:choisi:16`]);
    const boutons = barre.querySelectorAll('.nommer-choix');
    expect(new Set(boutons.map((b) => parId.get(b.dataset.id as string)!.pays))).toEqual(new Set(['FRA']));
    const leurre = boutons.find((b) => b.dataset.id !== LYON.id)!;
    leurre.click();
    expect(barre.querySelector('.essai-retro')!.textContent).toBe('Faux · bonne réponse : Lyon');
    expect(p.marques).toContain(`${leurre.textContent}:faux`);
    vi.advanceTimersByTime(2000);
    continuer(p.zone);
    const bilan = p.el('#essai-bilan');
    expect(bilan.innerText).toContain(`Lyon · tu avais choisi : ${leurre.textContent}`);
    expect(bilan.querySelector('.ligne-fiche')).toBeNull();
    sansBrut(bilan.innerText, IDS_VILLES);
  });

  it('leurres : les plus proches du même pays, puis les plus proches ; Jérusalem n’est « du même pays » de personne', () => {
    const lieux = new Map(villes.map((v) => [v.id, v]));
    const r = rendu('villes', { noms: {}, villes });
    const de = (n: string) => new Set(choix(parNom(n).id, lieux, new Set(IDS_VILLES), Math.random, { strategie: r.qcmLeurres(parNom(n).id) }).map((id) => parId.get(id)!.nom));
    expect(de('Milan')).toEqual(new Set(['Milan', 'Turin', 'Venise', 'Florence']));
    expect(de('Reykjavik')).toEqual(new Set(['Reykjavik', 'Nuuk', 'Glasgow', 'Édimbourg']));
    expect([...de('Tel Aviv')]).toContain('Jérusalem');
    expect(parNom('Tel Aviv').voisins).not.toContain(parNom('Jérusalem').id);
  });

  it('la carte retournée (sens nommer) : l’anneau, puis le nom à « Révéler »', () => {
    const m = monde();
    const v = vueRetournee(m.ctx);
    v.poser(m.t as never, 'villes', TOKYO.id, { compte: () => '1 / 1', surReponse: () => '', surFin() {}, terminer() {} });
    expect(m.marques).toEqual(['Tokyo:choisi', `anneau ${TOKYO.point.join(',')}:choisi:16`]);
    expect(m.zone.querySelector('.retournee-nom')!.textContent).toBe('');
    m.zone.querySelector('#retournee-reveler')!.click();
    expect(m.zone.querySelector('.retournee-nom')!.textContent).toBe('Tokyo');
  });
});

describe('les épreuves des villes', () => {
  it('Chrono : la série cadrée ; la faute et le bilan disent la distance et la ville la plus proche du doigt', () => {
    const p = lancer([LYON.id], 'chrono');
    expect(p.cadrages.at(-1)).toHaveLength(4);
    toucher(p.v, { juste: false, pick: desi(CAIRE.id), distance_km: 2900 });
    const retro = p.el('#barre-chrono .essai-retro').textContent;
    expect(retro).toMatch(/^Faux : à 2\s900\s?km, plus près du Caire · bonne réponse : Lyon$/);
    expect(p.marques).toContain('anneau 5,46:choisi:5');
    continuer(p.zone);
    const bilan = p.el('#chrono-bilan');
    expect(bilan.innerText).toMatch(/Lyon → à 2\s900\s?km, plus près du Caire/);
    expect(bilan.querySelector('.ligne-fiche')).toBeNull();
    sansBrut(bilan.innerText, IDS_VILLES);
  });

  it('juste : la distance, et les deux anneaux', () => {
    const p = lancer([LYON.id, PARIS.id], 'chrono');
    const cible = parId.get(p.el('#barre-chrono .essai-consigne').dataset.cible as string)!;
    toucher(p.v, { juste: true, via: 'trace', pick: desi(cible.id), distance_km: 12 });
    expect(p.el('#barre-chrono .essai-retro').textContent).toMatch(new RegExp(`^Juste · ${cible.nom}, à 12\\s?km$`));
    expect(p.marques).toContain(`anneau ${cible.point.join(',')}:juste:16`);
  });
});

describe('les séries, les noms, la vignette', () => {
  it('« Toutes les villes » puis les six continents, 200 villes, au moins 10 par continent (D608)', () => {
    const s = SUJET_VILLES.series(catalogue(lire('pays.json') as Pays[]));
    expect(s.map((x) => [x.id, x.n])).toEqual([['tous', 200], ['Africa', 29], ['North America', 14], ['South America', 11], ['Asia', 51], ['Europe', 85], ['Oceania', 10]]);
    expect([nomSerie('tous', 'villes'), nomSerie('tous', 'pays'), nomSerie('Asia', 'villes')]).toEqual(['Toutes les villes', 'Tous les pays', 'Asie']);
    expect(nomEpreuve('chrono:villes:tous')).toBe('Villes · Toutes les villes');
    expect(POINTS_VILLES).toHaveLength(400);
  });

  it('« de » devant une ville : élidé, contracté, ou non devant un h aspiré', () => {
    expect(['Grenoble', 'Oslo', 'Le Caire', 'Le Cap', 'La Paz', 'Édimbourg', 'Helsinki', 'Hô Chi Minh-Ville', 'Hong Kong', 'Hambourg', 'Ouagadougou', 'Yaoundé'].map(deVille)).toEqual([
      'de Grenoble', "d'Oslo", 'du Caire', 'du Cap', 'de La Paz', "d'Édimbourg", "d'Helsinki", "d'Hô Chi Minh-Ville", 'de Hong Kong', 'de Hambourg', 'de Ouagadougou', 'de Yaoundé',
    ]);
  });
});
