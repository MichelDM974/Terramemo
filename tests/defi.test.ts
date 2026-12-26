// Le défi par lien (#9), parties pures : la graine refait la même partie
// (src/epreuve/graine.ts), l'empreinte, le lien et les défis gardés
// (src/epreuve/defi.ts). La vue : defi-vue.test.ts ; deux navigateurs :
// outils/defi.py.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { epreuvesClassees } from '../src/epreuve/chrono';
import { classer, defiGarde, ecrireDefi, empreinte, garderDefi, lignesAEnvoyer, lireDefi, lireNom, placer, unir, type Defi, type LigneDefi } from '../src/epreuve/defi';
import { ordonner, tirerGraine } from '../src/epreuve/graine';
import { lireCapitales, type LigneCapitales, type NomsCapitales } from '../src/map/capitales';
import { lireDrapeaux, type ManifesteDrapeaux } from '../src/map/drapeaux';
import { assemblerInfos } from '../src/map/mers';
import type { Pays } from '../src/map/types';
import { lireNotoriete, lireProches } from '../src/quiz/donnees';
import { generateurs } from '../src/quiz/generateurs';
import { graine } from '../src/quiz/hasard';
import { tirerPartie } from '../src/quiz/tirage';
import { DIFFICULTES } from '../src/quiz/types';
import { catalogue } from '../src/vues/cibles';
import { installerStockage } from './dom-factice';

const lire = <T>(f: string): T => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8')) as T;
const pays = lire<Pays[]>('pays.json');
const infos = assemblerInfos({ mers: readFileSync('public/geo/mers.json', 'utf8'), fr: readFileSync('public/geo/mers.fr.json', 'utf8') });
const gens = (p: Pays[]) =>
  generateurs({
    pays: p,
    noms: lire('noms.fr.json'),
    notoriete: lireNotoriete(lire('notoriete.json')),
    capitales: lireCapitales(lire<LigneCapitales[]>('capitales.json'), lire<NomsCapitales>('capitales.fr.json')),
    drapeaux: lireDrapeaux(lire<ManifesteDrapeaux>('drapeaux.json')),
    proches: lireProches(lire('drapeaux-proches.json')),
    mers: infos.zones,
    nomsMers: infos.noms,
  });

const AFRIQUE = 'chrono:localiser:Africa';
const ligne = (nom: string, justes: number, temps_ms: number): LigneDefi => ({ nom, justes, temps_ms });
const defi = (o: Partial<Defi> = {}): Defi => ({ epreuve: AFRIQUE, graine: 0xdeadbeef, empreinte: '9c41e0b7', lignes: [ligne('Michel', 47, 183_200)], ...o });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('la graine', () => {
  it('refait le même ordre pour chaque série, sans dépendre de celui de pays.json', () => {
    for (const s of catalogue(pays).filter((x) => x.ids.length)) {
      const ordre = ordonner(s.ids, 12345);
      expect(ordonner([...s.ids].reverse(), 12345)).toEqual(ordre);
      expect([...ordre].sort()).toEqual([...s.ids].sort());
    }
    // Suite figée : la même dans Chrome, la WebView et Node (entiers de 32 bits seulement).
    expect(ordonner(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 42).join('')).toMatchInlineSnapshot(`"CHBAGFDE"`);
  });

  it('deux graines voisines font deux parties ; une graine est un entier de 32 bits', () => {
    const ids = catalogue(pays)[0]!.ids;
    expect(ordonner(ids, 1)).not.toEqual(ordonner(ids, 2));
    vi.spyOn(Math, 'random').mockReturnValue(1 - 2 ** -53);
    expect(tirerGraine()).toBe(2 ** 32 - 1);
  });

  it('refait le même quiz, choix et indices compris, sans un seul Math.random', () => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('hasard hors de la graine');
    });
    for (const d of DIFFICULTES) {
      const a = tirerPartie(gens(pays), d, graine(7));
      expect(tirerPartie(gens(pays), d, graine(7))).toEqual(a);
      expect(empreinte(tirerPartie(gens(pays), d, graine(8)))).not.toBe(empreinte(a));
    }
  });
});

describe("l'empreinte", () => {
  it('8 caractères, sensible à un id, à l’ordre, et au quiz à tout ce qui se voit', () => {
    expect(empreinte(['FRA', 'ITA'])).toMatch(/^[0-9a-f]{8}$/);
    expect(new Set([['FRA', 'ITA'], ['ITA', 'FRA'], ['FRA', 'ITB'], ['FRAITA']].map(empreinte)).size).toBe(4);
    const [q] = tirerPartie(gens(pays), 'facile', graine(1)).filter((x) => x.choix);
    const e = empreinte([q!]);
    for (const autre of [{ choix: [...q!.choix!].reverse() }, { indice: 'Q1' }, { delai_ms: 1 }, { forme: 'toucher' as const }]) expect(empreinte([{ ...q!, ...autre }])).not.toBe(e);
  });
});

describe('le lien', () => {
  it('aller-retour de chaque épreuve classée, sans rien à pourcent-encoder', () => {
    for (const epreuve of epreuvesClassees()) {
      const d = defi({ epreuve, lignes: [ligne('Michel', 3, 9_000)] });
      const a = ecrireDefi(d);
      expect(a).toMatch(/^defi(\/[\w.-]+)+$/);
      expect(lireDefi(`#${a}`)).toEqual(d);
    }
  });

  it('les noms pièges font l’aller-retour ; une ponctuation collée à la fin est ignorée', () => {
    for (const nom of ['M.Dupont', 'A/B', '#1 50%', 'Élodie', 'Léa 🥰', '日本']) {
      const d = defi({ lignes: [ligne(nom, 1, 5), ligne('Bob', 2, 6)] });
      expect(lireDefi(`#${ecrireDefi(d)}`)).toEqual(d);
    }
    for (const fin of ['.', ').', ' »', '…']) expect(lireDefi(`#${ecrireDefi(defi())}${fin}`)).toEqual(defi());
  });

  it('coupé, modifié ou trop long : abîmé ; un format ou une épreuve inconnus : une autre version', () => {
    const a = `#${ecrireDefi(defi())}`;
    for (const x of ['#defi', '#defi/', a.split('/').slice(0, 2).join('/'), a.replace('9c41e0b7', '9c41'), a.replace(/\.47\./, '.55.'), a.replace(/\.47\./, '.-1.'), `${a}/TWljaGVs`, `${a}/____.1.1`, `#${ecrireDefi(defi({ lignes: Array.from({ length: 11 }, (_, i) => ligne(`J${i}`, i, 9)) }))}`])
      expect(lireDefi(x), x).toBe('abime');
    // Un nom invisible ou trop long, écrit à la main dans le lien.
    for (const nom of ['', ' ', 'a\u200bb', 'x'.repeat(21), '\u202eabc']) expect(lireDefi(`#${ecrireDefi(defi({ lignes: [ligne(nom, 1, 1)] }))}`), JSON.stringify(nom)).toBe('abime');
    expect(lireDefi(a.replace('/1.', '/2.'))).toBe('version');
    expect(lireDefi(a.replace('localiser', 'fleuves'))).toBe('version');
  });

  it('dix joueurs aux noms les plus longs tiennent sous 1 300 caractères', () => {
    const lignes = Array.from({ length: 10 }, (_, i) => ligne('語'.repeat(19) + i, 195, 5_000_000 + i));
    const a = `https://terramemo-geo.web.app/#${ecrireDefi(defi({ epreuve: 'sansfaute:localiser:North America'.replace('North America', 'tous'), lignes }))}`;
    expect(typeof lireDefi(a.slice(a.indexOf('#')))).toBe('object');
    expect(a.length).toBeLessThan(1300);
  });

  it('lireNom : 1 à 20 caractères, espaces resserrées', () => {
    expect(['  Ana   Li ', 'x', ''].map(lireNom)).toEqual(['Ana Li', 'x', null]);
  });
});

describe('les lignes', () => {
  it('rangées aux justes puis au temps exact ; une égalité parfaite partage le rang', () => {
    const r = classer(AFRIQUE, [ligne('A', 47, 183_700), ligne('B', 47, 183_200), ligne('C', 50, 400_000), ligne('D', 47, 183_700)]);
    expect(r.map((l) => [l.nom, l.rang])).toEqual([['C', 1], ['B', 2], ['A', 3], ['D', 3]]);
  });

  it('placer : deux abandons sans réponse restent deux lignes, et mon nom choisi ensuite renomme la mienne', () => {
    const deux = placer([ligne('Ana', 0, 0)], ligne('', 0, 0));
    expect(deux.map((l) => l.nom)).toEqual(['Ana', '']);
    expect(placer(deux, ligne('Bob', 0, 0)).map((l) => l.nom)).toEqual(['Ana', 'Bob']);
  });

  it('unir : la même partie sous deux noms ne fait qu’une ligne', () => {
    expect(unir([ligne('A', 1, 10)], [ligne('Anna', 1, 10), ligne('B', 2, 20)]).map((l) => l.nom)).toEqual(['A', 'B']);
  });

  it('au plus dix lignes envoyées : qui a lancé le défi d’abord, la mienne toujours, puis les meilleurs', () => {
    const lignes = [ligne('Lanceur', 1, 99_999), ...Array.from({ length: 11 }, (_, i) => ligne(`J${i}`, 20 + i, 5_000 + i))];
    const moi = ligne('Moi', 0, 77);
    const e = lignesAEnvoyer(AFRIQUE, lignes, moi);
    expect(e).toHaveLength(10);
    expect(e[0]!.nom).toBe('Lanceur');
    expect(e.at(-1)).toEqual(moi);
    expect(e.map((l) => l.nom)).toContain('J10');
    expect(e.map((l) => l.nom)).not.toContain('J2');
    // Renommé : sa ligne garde sa place.
    expect(lignesAEnvoyer(AFRIQUE, [ligne('', 5, 50), ligne('B', 6, 60)], ligne('Ana', 5, 50)).map((l) => l.nom)).toEqual(['Ana', 'B']);
  });
});

describe("les défis de l'appareil", () => {
  beforeEach(() => void installerStockage());

  it('un défi se retrouve par son épreuve, sa graine et son empreinte ; son essai se met à jour', () => {
    expect(defiGarde(localStorage, defi())).toBeNull();
    garderDefi(localStorage, defi(), ligne('', 3, 30));
    garderDefi(localStorage, defi(), ligne('', 4, 40));
    expect(defiGarde(localStorage, defi())).toMatchObject({ moi: { justes: 4 }, lignes: [{ nom: 'Michel' }, { justes: 4 }] });
    expect(defiGarde(localStorage, defi({ graine: 1 }))).toBeNull();
  });

  it('100 au plus ; un stockage illisible ou refusé ne casse rien', () => {
    for (let i = 0; i <= 100; i++) garderDefi(localStorage, defi({ graine: i }), ligne('', 1, 1));
    expect(defiGarde(localStorage, defi({ graine: 0 }))).toBeNull();
    expect(defiGarde(localStorage, defi({ graine: 100 }))).not.toBeNull();
    localStorage.setItem('terramemo.defis', '{oups');
    expect(defiGarde(localStorage, defi())).toBeNull();
    expect(() => garderDefi(null, defi(), ligne('', 1, 1))).not.toThrow();
  });
});
