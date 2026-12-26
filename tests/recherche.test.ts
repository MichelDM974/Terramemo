// Recherche de l'en-tête : la fonction pure (texte.ts) et les lieux qu'elle
// parcourt (recherche.ts : zones nommées du monde, communes de l'île).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lireCapitales, type LigneCapitales, type NomsCapitales } from '../src/map/capitales';
import type { DonneesCarte } from '../src/map/donnees';
import type { Pays } from '../src/map/types';
import { lireVilles } from '../src/map/villes';
import { chercherLieux, MAX_SUGGESTIONS } from '../src/texte';
import { assemblerInfos, type InfosMers } from '../src/map/mers';
import { brancherRecherche, lieuxCapitales, lieuxMers, lieuxMonde, lieuxReunion, lieuxVilles, type LieuTrouve } from '../src/vues/recherche';
import { El, installerDom } from './dom-factice';

const lieu = (nom: string) => ({ nom });
const noms = (l: { nom: string }[]) => l.map((x) => x.nom);

describe('chercherLieux', () => {
  const tous = ['France', 'Congo', 'République démocratique du Congo', 'Saint-Denis', 'Saint-Pierre', 'Saint-Pierre-et-Miquelon', 'L’Étang-Salé', 'Le Port', 'Danemark'].map(lieu);

  it('rien pour un champ vide ou blanc', () => {
    expect(chercherLieux('', tous)).toEqual([]);
    expect(chercherLieux('   ', tous)).toEqual([]);
  });

  it('le début du nom d’abord, puis le début d’un mot, sans accents ni casse', () => {
    expect(noms(chercherLieux('congo', tous))).toEqual(['Congo', 'République démocratique du Congo']);
    expect(noms(chercherLieux('DEN', tous))).toEqual(['Saint-Denis']);
    expect(noms(chercherLieux('d', tous))).toEqual(['Danemark', 'République démocratique du Congo', 'Saint-Denis']);
    expect(noms(chercherLieux('etang', tous))).toEqual(['L’Étang-Salé']);
    expect(noms(chercherLieux("l'etang", tous))).toEqual(['L’Étang-Salé']);
  });

  it('le trait d’union vaut une espace, et plusieurs mots se suivent', () => {
    expect(noms(chercherLieux('saint pierre', tous))).toEqual(['Saint-Pierre', 'Saint-Pierre-et-Miquelon']);
    expect(noms(chercherLieux('du congo', tous))).toEqual(['République démocratique du Congo']);
  });

  it('pas d’un milieu de mot', () => {
    expect(chercherLieux('ance', tous)).toEqual([]);
  });

  it(`au plus ${MAX_SUGGESTIONS} lieux, ou le maximum donné`, () => {
    const beaucoup = Array.from({ length: 20 }, (_, i) => lieu(`Saint ${String(i).padStart(2, '0')}`));
    expect(chercherLieux('saint', beaucoup)).toHaveLength(MAX_SUGGESTIONS);
    expect(chercherLieux('saint', beaucoup, 3)).toHaveLength(3);
  });
});

describe('lieux de la recherche', () => {
  const pays = JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[];
  const nomsMonde = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
  const monde = lieuxMonde({ entites: pays.map((p) => ({ pays: p })), noms: nomsMonde } as unknown as DonneesCarte);

  it('toute zone nommée du monde, pays, territoires et zones contestées', () => {
    expect(monde.length).toBe(pays.filter((p) => nomsMonde[p.id]).length);
    expect(monde.length).toBeGreaterThan(195);
    const fra = monde.find((l) => l.id === 'FRA');
    expect(fra).toEqual({ terrain: 'monde', id: 'FRA', nom: nomsMonde.FRA, detail: 'Europe' });
    // Un territoire le dit plutôt que son continent.
    const territoire = pays.find((p) => p.statut === 'territoire' && nomsMonde[p.id]);
    expect(monde.find((l) => l.id === territoire?.id)?.detail).toBe('territoire');
  });

  it('les 24 communes de l’île, dites communes de La Réunion', () => {
    const nomsIle = JSON.parse(readFileSync('public/geo/reunion/noms.fr.json', 'utf8')) as Record<string, string>;
    const ile = lieuxReunion(nomsIle);
    expect(ile).toHaveLength(24);
    expect(ile.find((l) => l.id === '97411')).toEqual({ terrain: 'reunion', id: '97411', nom: 'Saint-Denis', detail: 'commune de La Réunion' });
    expect(noms(chercherLieux('saint d', [...monde, ...ile]))).toEqual(['Saint-Denis']);
  });
});

// Les capitales (étude J2 § 7.3, lot 1) : une ligne par capitale juste, ses
// alias, son point ; chargées à la première frappe.
describe('recherche : les capitales', () => {
  const nomsMonde = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;
  const cap = lireCapitales(
    JSON.parse(readFileSync('public/geo/capitales.json', 'utf8')) as LigneCapitales[],
    JSON.parse(readFileSync('public/geo/capitales.fr.json', 'utf8')) as NomsCapitales,
  );
  const lignes = lieuxCapitales(cap, nomsMonde);

  it('210 lignes, chacune sur la zone de son pays ; detail « capitale (Bolivie) », « siège du gouvernement (Bolivie) », « capitale économique (Burundi) »', () => {
    expect(lignes).toHaveLength(210);
    const de = (nom: string) => lignes.filter((l) => l.nom === nom);
    expect(de('Sucre')).toEqual([{ terrain: 'monde', id: 'BOL', nom: 'Sucre', detail: 'capitale (Bolivie)', alias: [], point: [-65.26, -19.05] }]);
    expect(de('La Paz').map((l) => [l.id, l.detail])).toEqual([['BOL', 'siège du gouvernement (Bolivie)']]);
    expect(de('Bujumbura').map((l) => l.detail)).toEqual(['capitale économique (Burundi)']);
    // Jérusalem et Jérusalem-Est : deux lignes, deux pays, deux points.
    const j = chercherLieux('jerusalem', lignes);
    expect(j.map((l) => [l.nom, l.id])).toEqual([
      ['Jérusalem', 'ISR'],
      ['Jérusalem-Est', 'PSE'],
    ]);
    expect(j[0]!.point).not.toEqual(j[1]!.point);
    // Aucun Qid, nulle part.
    for (const l of lignes) expect(`${l.nom} ${l.detail}`).not.toMatch(/\bQ\d+\b/);
  });

  it('les alias sont cherchés : Kyiv trouve Kiev, Beijing Pékin, Tarawa Tarawa-Sud', () => {
    expect(chercherLieux('kyiv', lignes).map((l) => l.nom)).toEqual(['Kiev']);
    expect(chercherLieux('beijing', lignes).map((l) => l.nom)).toEqual(['Pékin']);
    expect(chercherLieux('tarawa', lignes).map((l) => l.nom)).toContain('Tarawa-Sud');
    expect(chercherLieux('la paz', lignes).map((l) => l.nom)).toEqual(['La Paz', 'Ciudad de la Paz']);
  });

  describe('dans le champ de l’en-tête', () => {
    beforeEach(() => installerDom());
    afterEach(() => vi.unstubAllGlobals());

    function monter(capitales = vi.fn(async () => cap)) {
      const boite = new El('div');
      boite.className = 'recherche';
      const champ = Object.assign(new El('input'), { blur() {} });
      boite.append(champ);
      const choisis: LieuTrouve[] = [];
      // Les communes (fetch) : hors ligne, sans effet ici.
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('hors ligne');
      });
      const monde = {
        entites: ['BOL', 'LUX'].map((id) => ({ pays: { id, statut: 'jouable', continent: id === 'BOL' ? 'South America' : 'Europe' } })),
        noms: nomsMonde,
      } as unknown as DonneesCarte;
      brancherRecherche({ champ: champ as unknown as HTMLInputElement, monde, choisir: (l) => void choisis.push(l), capitales });
      const taper = (t: string) => {
        champ.value = t;
        champ.emettre('input');
      };
      // Le clic d'une ligne : écouté par la liste (délégation), sur sa cible.
      const toucher = (o: El) => boite.querySelector('#recherche-liste')!.emettre('click', { target: o });
      return { boite, champ, choisis, capitales, taper, toucher, options: () => boite.querySelectorAll('[role="option"]') };
    }
    const attendre = () => new Promise((r) => setTimeout(r, 0));

    it('rien de chargé au focus ; à la première frappe, une fois ; « La Paz » choisie : son pays et son point', async () => {
      const r = monter();
      r.champ.emettre('focus');
      expect(r.capitales).not.toHaveBeenCalled();
      r.taper('la p');
      expect(r.capitales).toHaveBeenCalledTimes(1);
      await attendre();
      r.taper('la pa');
      expect(r.capitales).toHaveBeenCalledTimes(1);
      const opts = r.options();
      expect(opts.map((o) => o.innerText)).toEqual(['La Pazsiège du gouvernement (Bolivie)', 'Ciudad de la Pazcapitale (Guinée équatoriale)']);
      r.toucher(opts[0]!);
      expect(r.choisis).toEqual([{ terrain: 'monde', id: 'BOL', nom: 'La Paz', detail: 'siège du gouvernement (Bolivie)', alias: [], point: [-68.13, -16.5] }]);
    });

    it('la ligne choisie est celle touchée, pas la première du même pays (Sucre et La Paz ont la zone BOL)', async () => {
      const r = monter();
      r.taper('b');
      await attendre();
      r.taper('bolivie');
      expect(r.options().map((o) => o.dataset.id)).toEqual(['BOL']);
      r.taper('sucre');
      r.toucher(r.options()[0]!);
      expect(r.choisis.at(-1)?.nom).toBe('Sucre');
      // Deux lignes de la même zone dans la liste : le pays Luxembourg et sa capitale ; la seconde touchée, c'est elle.
      r.taper('luxembourg');
      const opts = r.options();
      expect(opts.map((o) => o.dataset.id)).toEqual(['LUX', 'LUX']);
      const i = r.options().findIndex((o) => o.innerText.includes('capitale'));
      expect(i).toBe(1);
      r.toucher(opts[i]!);
      expect(r.choisis.at(-1)).toMatchObject({ id: 'LUX', nom: 'Luxembourg', detail: 'capitale (Luxembourg)' });
      expect(r.choisis.at(-1)?.point).toBeDefined();
    });

    it('capitales hors ligne à la première frappe : rien de plus que les pays ; la frappe suivante les relit', async () => {
      const capitales = vi.fn<() => Promise<typeof cap>>().mockRejectedValueOnce(new Error('hors ligne')).mockResolvedValue(cap);
      const r = monter(capitales);
      r.taper('la p');
      await attendre();
      expect(r.options().map((o) => o.innerText)).not.toContain('La Pazsiège du gouvernement (Bolivie)');
      r.taper('la pa');
      expect(capitales).toHaveBeenCalledTimes(2);
      await attendre();
      expect(r.options().map((o) => o.innerText)).toContain('La Pazsiège du gouvernement (Bolivie)');
    });
  });
});

// Les océans et mers (étude J2 § 7.3, lot 3b) : une ligne par zone, avec sa
// sorte, ses alias cherchés ; lus à la première frappe (mers.json et
// mers.fr.json seuls), comme les noms des communes.
describe('recherche : les océans et mers', () => {
  const infos: InfosMers = assemblerInfos({ mers: readFileSync('public/geo/mers.json', 'utf8'), fr: readFileSync('public/geo/mers.fr.json', 'utf8') });
  const lignes = lieuxMers(infos);

  it('une ligne par zone (50), sur la zone elle-même, avec sa sorte : « océan », « mer », « golfe », « baie », « bras de mer »', () => {
    expect(lignes).toHaveLength(50);
    expect(new Set(lignes.map((l) => l.id)).size).toBe(50);
    expect(lignes.find((l) => l.id === 'atlant')).toEqual({ terrain: 'monde', id: 'atlant', nom: 'océan Atlantique', detail: 'océan' });
    expect(lignes.find((l) => l.id === 'manche')).toEqual({ terrain: 'monde', id: 'manche', nom: 'Manche', detail: 'bras de mer' });
    expect(lignes.find((l) => l.id === 'hudson')?.detail).toBe('baie');
    expect(lignes.find((l) => l.id === 'persique')?.detail).toBe('golfe');
    expect(lignes.find((l) => l.id === 'egee')?.detail).toBe('mer');
    expect(new Set(lignes.map((l) => l.detail))).toEqual(new Set(['océan', 'mer', 'golfe', 'baie', 'bras de mer']));
  });

  it('les alias sont cherchés : « mer d’Oman » trouve la mer d’Arabie (pas le golfe d’Oman) ; « Manche », « egee » sans accent', () => {
    expect(chercherLieux("mer d'Oman", lignes).map((l) => l.id)).toEqual(['arabie']);
    expect(chercherLieux('oman', lignes).map((l) => l.id)).toEqual(expect.arrayContaining(['arabie', 'oman']));
    expect(chercherLieux('manche', lignes).map((l) => l.id)).toEqual(['manche']);
    expect(chercherLieux('egee', lignes).map((l) => l.id)).toEqual(['egee']);
  });

  describe('dans le champ de l’en-tête', () => {
    beforeEach(() => installerDom());
    afterEach(() => vi.unstubAllGlobals());

    it('rien de chargé au focus ; à la première frappe, une fois ; « Manche » choisie : la zone, sans point ; hors ligne, la frappe suivante relit', async () => {
      const boite = new El('div');
      boite.className = 'recherche';
      const champ = Object.assign(new El('input'), { blur() {} });
      boite.append(champ);
      const choisis: LieuTrouve[] = [];
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('hors ligne');
      });
      const mers = vi.fn<() => Promise<InfosMers>>().mockRejectedValueOnce(new Error('hors ligne')).mockResolvedValue(infos);
      const monde = { entites: [], noms: {} } as unknown as DonneesCarte;
      brancherRecherche({ champ: champ as unknown as HTMLInputElement, monde, choisir: (l) => void choisis.push(l), capitales: async () => Promise.reject(new Error('non')), mers });
      const taper = (t: string) => {
        champ.value = t;
        champ.emettre('input');
      };
      const options = () => boite.querySelectorAll('[role="option"]');
      const attendre = () => new Promise((r) => setTimeout(r, 0));
      champ.emettre('focus');
      expect(mers).not.toHaveBeenCalled();
      taper('m');
      expect(mers).toHaveBeenCalledTimes(1);
      await attendre();
      expect(options()).toHaveLength(0);
      taper('ma');
      expect(mers).toHaveBeenCalledTimes(2);
      await attendre();
      taper('manc');
      expect(mers).toHaveBeenCalledTimes(2);
      expect(options().map((o) => o.innerText)).toEqual(['Manchebras de mer']);
      boite.querySelector('#recherche-liste')!.emettre('click', { target: options()[0] });
      expect(choisis).toEqual([{ terrain: 'monde', id: 'manche', nom: 'Manche', detail: 'bras de mer' }]);
    });
  });
});

describe('recherche : les villes (J4, lot 4b, étude § 4.4)', () => {
  const lire = (f: string) => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8'));
  const cap = lireCapitales(lire('capitales.json') as LigneCapitales[], lire('capitales.fr.json') as NomsCapitales);
  const villes = lireVilles(lire('villes.json'), lire('villes.fr.json'));
  const nomsPays = lire('noms.fr.json') as Record<string, string>;
  const lieux = lieuxVilles(villes, cap, nomsPays);

  it('une ligne par ville absente des capitales : « ville (France) », la zone de son pays, son point', () => {
    const lyon = villes.find((v) => v.nom === 'Lyon')!;
    expect(lieux.find((l) => l.nom === 'Lyon')).toEqual({ terrain: 'monde', id: 'FRA', nom: 'Lyon', detail: 'ville (France)', alias: lyon.alias, point: lyon.point });
    const capitales = lieuxCapitales(cap, nomsPays);
    // Aucune ville deux fois : une ligne de ville n'a ni le nom ni le point d'une capitale déjà là.
    expect(lieux.filter((l) => capitales.some((c) => c.nom === l.nom && c.id === l.id)).map((l) => l.nom)).toEqual([]);
    expect(lieux.some((l) => ['Paris', 'Jérusalem', 'Tokyo'].includes(l.nom))).toBe(false);
    for (const v of villes) expect([...lieux, ...capitales].some((l) => l.nom === v.nom), v.nom).toBe(true);
    for (const l of lieux) expect(l.detail, l.nom).not.toMatch(/Q\d|\(\)|\{/);
  });

  it('les alias sont cherchés : « Mumbai » trouve Bombay', () => {
    expect(noms(chercherLieux('mumbai', lieux))).toEqual(['Bombay']);
  });

  it('une ville contestée (D622) porte son rattachement écrit, jamais un pays', () => {
    const v = { ...villes.find((x) => x.rattachement !== null)!, id: 'Q0' };
    expect(lieuxVilles([v], cap, nomsPays)[0]!.detail).toBe(v.rattachement);
  });

  describe('dans le champ de l’en-tête', () => {
    beforeEach(() => installerDom());
    afterEach(() => vi.unstubAllGlobals());
    const attendre = () => new Promise((r) => setTimeout(r, 0));

    it('rien de chargé au focus ; à la première frappe, une fois, les capitales lues une seule fois ; choisie : son pays et son point ; hors ligne, la frappe suivante relit', async () => {
      const boite = new El('div');
      boite.className = 'recherche';
      const champ = Object.assign(new El('input'), { blur() {} });
      boite.append(champ);
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('hors ligne');
      });
      const choisis: LieuTrouve[] = [];
      const capitales = vi.fn(async () => cap);
      const lireLesVilles = vi.fn(async () => villes);
      lireLesVilles.mockRejectedValueOnce(new Error('hors ligne'));
      const monde = { entites: [{ pays: { id: 'FRA', statut: 'jouable', continent: 'Europe' } }], noms: nomsPays } as unknown as DonneesCarte;
      brancherRecherche({ champ: champ as unknown as HTMLInputElement, monde, choisir: (l) => void choisis.push(l), capitales, villes: lireLesVilles });
      const taper = (t: string) => {
        champ.value = t;
        champ.emettre('input');
      };
      const options = () => boite.querySelectorAll('[role="option"]');
      champ.emettre('focus');
      expect(lireLesVilles).not.toHaveBeenCalled();
      taper('lyo');
      await attendre();
      await attendre();
      expect(options()).toHaveLength(0);
      taper('lyon');
      await attendre();
      await attendre();
      expect(lireLesVilles).toHaveBeenCalledTimes(2);
      expect(capitales).toHaveBeenCalledTimes(1);
      expect(options().map((o) => o.innerText)).toEqual(['Lyonville (France)']);
      taper('lyon');
      expect(lireLesVilles).toHaveBeenCalledTimes(2);
      boite.querySelector('#recherche-liste')!.emettre('click', { target: options()[0]! });
      expect(choisis).toMatchObject([{ id: 'FRA', nom: 'Lyon', point: villes.find((v) => v.nom === 'Lyon')!.point }]);
    });
  });
});
