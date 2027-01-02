// La signification des drapeaux (#40, src/map/drapeaux-sens.ts) : les textes du dépôt, leur verrou de relecture,
// et où ils se montrent (Reconnaître, carte retournée, fiche du pays) ou non (une bonne réponse, un autre sujet).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lireFichesMonde } from '../src/fiches/donnees';
import SENS from '../src/map/drapeaux-sens.fr.json';
import { chargerDrapeaux, drapeauxCharges, oublierDrapeaux, type ManifesteDrapeaux } from '../src/map/drapeaux';
import { chargerSens, oublierSens, SENS_RELUS, sensDrapeau } from '../src/map/drapeaux-sens';
import type { Pays } from '../src/map/types';
import type { ContexteVue } from '../src/vues/commun';
import { composerFiche } from '../src/vues/fiche';
import { vueNommer } from '../src/vues/nommer';
import { vueRetournee } from '../src/vues/retournee';
import { GARDE_SUITE_MS } from '../src/vues/suite';
import { rendu } from '../src/vues/sujets';
import { El, installerDom } from './dom-factice';

const lecteur = async (chemin: string) => JSON.parse(readFileSync(`public${chemin}`, 'utf8'));
const noms = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
const manifeste = JSON.parse(readFileSync('public/geo/drapeaux.json', 'utf8')) as ManifesteDrapeaux;
const IDS = ['TCD', 'ROU', 'FRA', 'JPN', 'NER'];

beforeEach(async () => {
  installerDom();
  oublierDrapeaux();
  oublierSens();
  await chargerDrapeaux(lecteur);
});
afterEach(() => {
  oublierSens();
  vi.useRealTimers();
});

describe('les textes', () => {
  it('156 pays du manifeste, jumeaux compris des deux côtés ; courts, ponctués, apostrophes courbes, et au moins une source bien formée', () => {
    const lignes = Object.entries(SENS);
    expect(lignes).toHaveLength(156);
    const connus = new Map(manifeste.pays.map((l) => [l.pays, l]));
    for (const [id, { texte, sources }] of lignes) {
      expect(connus.has(id), id).toBe(true);
      for (const j of connus.get(id)!.j ?? []) expect(Object.keys(SENS), `jumeau de ${id}`).toContain(j);
      // Trois ou quatre lignes dans la barre d'un téléphone.
      expect(texte.length, id).toBeLessThanOrEqual(210);
      expect(texte, id).toMatch(/^[A-ZÀÉ].*\.$/);
      expect(texte, id).not.toContain("'");
      expect(sources.length, id).toBeGreaterThan(0);
      for (const s of sources) expect(s, id).toMatch(/^(fb|wp:(fr|en):\d+)$/);
    }
  });

  it('le verrou : pas relus, ni chargés ni montrés ; relus, lus avec le manifeste', async () => {
    expect(sensDrapeau('TCD') !== null).toBe(SENS_RELUS);
    oublierSens();
    await chargerSens(false);
    expect(sensDrapeau('TCD')).toBeNull();
    await chargerSens(true);
    expect(sensDrapeau('TCD')?.texte).toBe(SENS.TCD.texte);
    expect(sensDrapeau('FRA')).toBeNull();
  });

  it('le rendu : sous Drapeaux seul', async () => {
    await chargerSens(true);
    expect(rendu('drapeaux', { noms }).sens('ROU')).toBe(SENS.ROU.texte);
    expect(rendu('drapeaux', { noms }).sens('FRA')).toBeNull();
    expect(rendu('pays', { noms }).sens('ROU')).toBeNull();
  });
});

function monter() {
  const zone = new El('main');
  const carte = {
    hote: new El('div'), transfo: { k: 3 }, cacherPastilles() {}, etiqueter() {}, effacerMarques() {}, marquer() {}, anneau() {}, anneauEn() {},
    montrer() {}, montrerZone() {}, zoomer() {}, cadrer() {},
    contexteFinal: () => ({ proj: Object.assign(() => [100, 100], { scale: () => 1e4 }), t: { k: 1, x: 0, y: 0 } }),
  };
  const pays = (id: string, i: number) =>
    ({ id, statut: 'jouable', superficie_km2: 5e5, partie_max_km2: 5e5, point: [i * 5, 45], bbox: [0, 40, 1, 50], micro: false, voisins: IDS.filter((x) => x !== id), continent: 'Europe', sous_region: 'x' }) as unknown as Pays;
  const terrain = { nom: 'monde', carte, donnees: { entites: IDS.map((id, i) => ({ pays: pays(id, i), forme: undefined })), noms }, jouables: IDS } as never;
  const ctx = { zone, carte, terrains: { montrer() {} } } as unknown as ContexteVue;
  return { zone, terrain, ctx };
}

describe('après une erreur', () => {
  beforeEach(() => chargerSens(true));

  const jouer = (bon: boolean, id: string) => {
    const v = monter();
    const n = vueNommer(v.ctx, { bilan: new El('div') as never, actions: (() => new El('div')) as never });
    n.demarrer(v.terrain, 'drapeaux', 'x', [id, 'JPN']);
    const barre = v.zone.querySelector('#barre-nommer')!;
    // La partie mélange ses questions : on joue celle qui est posée.
    const cible = barre.querySelector('.essai-consigne')!.dataset.cible!;
    barre.querySelectorAll('.nommer-choix').find((b) => (b.dataset.id === cible) === bon)!.click();
    return { cible, sens: barre.querySelector('.retro-sens')?.textContent ?? null };
  };

  it('Reconnaître : la phrase du bon drapeau après une faute, rien après un juste ni sans texte', () => {
    vi.useFakeTimers();
    const vus = new Set<string>();
    for (let k = 0; k < 40 && vus.size < 2; k++) {
      const r = jouer(false, 'ROU');
      vus.add(r.cible);
      expect(r.sens).toBe(r.cible === 'ROU' ? SENS.ROU.texte : null);
      expect(jouer(true, 'ROU').sens).toBeNull();
    }
    expect(vus).toContain('ROU');
  });

  it('carte retournée : « Je ne savais pas » garde la phrase jusqu’à « Continuer » ; « Je savais », ou un pays sans texte, passe seul', () => {
    vi.useFakeTimers();
    const v = monter();
    const r = vueRetournee(v.ctx);
    const el = (s: string) => v.zone.querySelector(s)!;
    const poser = (id: string, savais: boolean) => {
      const surFin = vi.fn();
      r.poser(v.terrain, 'drapeaux', id, { compte: () => '', surReponse: () => 'Revient demain', surFin, terminer() {} });
      el('#retournee-reveler').click();
      expect(v.zone.querySelector('.retro-sens')).toBeNull();
      el(savais ? '#retournee-savais' : '#retournee-savais-pas').click();
      return surFin;
    };
    let fin = poser('TCD', false);
    expect(el('.retro-sens').textContent).toBe(SENS.TCD.texte);
    expect(el('#retournee-continuer').hidden).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(fin).not.toHaveBeenCalled();
    el('#retournee-continuer').click();
    expect(fin).toHaveBeenCalledTimes(1);
    // Un toucher de la carte passe aussi, la garde écoulée.
    fin = poser('TCD', false);
    vi.advanceTimersByTime(GARDE_SUITE_MS + 50);
    r.toucher();
    expect(fin).toHaveBeenCalledTimes(1);
    for (const [id, savais] of [['TCD', true], ['FRA', false]] as const) {
      fin = poser(id, savais);
      expect(v.zone.querySelector('.retro-sens')).toBeNull();
      expect(el('#retournee-continuer').hidden).toBe(true);
      vi.advanceTimersByTime(2000);
      expect(fin).toHaveBeenCalledTimes(1);
    }
  });
});

describe('la fiche du pays', () => {
  const entites = (JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[]);
  const composer = (id: string) =>
    composerFiche(id, {
      entites,
      nom: (x) => noms[x] ?? x,
      fiches: lireFichesMonde(JSON.parse(readFileSync('public/geo/fiches-monde.json', 'utf8')), JSON.parse(readFileSync('public/geo/fiches-monde.fr.json', 'utf8'))),
      capitales: null,
      drapeaux: drapeauxCharges(),
      memoire: () => null,
    })!;

  it('la phrase et ses sources au pied ; rien pour un pays sans texte, ni sans relecture', async () => {
    expect('sens' in composer('IRL')).toBe(SENS_RELUS);
    await chargerSens(true);
    const m = composer('IRL');
    expect(m.sens).toBe(SENS.IRL.texte);
    expect(m.sources).toEqual(expect.arrayContaining(['CIA World Factbook', 'Wikipédia']));
    expect('sens' in composer('FRA')).toBe(false);
  });
});
