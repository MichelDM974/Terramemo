// Villes (J4, lot 4b ; étude 2026-11-25-j4-conception.md § 4) : les 200 ids écrits dans le code confrontés aux
// données, noterPoint (D610, D611), et leur index commun. Leurs points dans les trois rendus : carte-*-dom.test.ts et
// carte-webgl.test.ts ; le sujet (énoncés, leurres, grappes) : villes-sujet.test.ts.
import { readFileSync } from 'node:fs';
import { geoEqualEarth } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { indexLieux } from '../src/map/lieux';
import { noter, noterPoint, SEUIL_VILLE_KM, SEUIL_VILLE_QUIZ_KM, type ContexteCarte } from '../src/map/pick';
import { versEcran } from '../src/map/geo';
import { chargerVilles, estIdVille, IDS_VILLES, lireVilles, oublierVilles, paysDeVille, villesChargees, VILLES_CONTINENT, villesVues } from '../src/map/villes';

const lire = (f: string) => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8'));
const LIGNES = lire('villes.json') as { q: string; pays: string; x?: 1 }[];
const PAYS = new Map((lire('pays.json') as { id: string; statut: string; continent: string }[]).map((p) => [p.id, p]));
const villes = lireVilles(lire('villes.json'), lire('villes.fr.json'));
const id = (nom: string) => villes.find((v) => v.nom === nom)!.id;

describe('les villes jouables (D608, D622)', () => {
  it('les 200 ids écrits dans le code sont ceux des données, sans les villes du paquet optionnel (Taipei, Pristina), chacun à son continent', () => {
    const jouables = LIGNES.filter((l) => PAYS.get(l.pays)!.statut !== 'optionnel');
    expect(IDS_VILLES).toHaveLength(200);
    expect(new Set(IDS_VILLES)).toEqual(new Set(jouables.map((l) => l.q)));
    for (const l of jouables) expect(VILLES_CONTINENT[PAYS.get(l.pays)!.continent], l.q).toContain(l.q);
    expect(['Q1867', 'Q25270'].some(estIdVille)).toBe(false);
    for (const [c, ids] of Object.entries(VILLES_CONTINENT)) expect(ids.length, c).toBeGreaterThanOrEqual(10);
  });

  it('une ville de la table de D622 a son rattachement écrit et n’est « du même pays » de personne', () => {
    const jerusalem = villes.find((v) => v.nom === 'Jérusalem')!;
    expect(jerusalem.rattachement).toBe('Israël et Palestine, statut contesté');
    expect(jerusalem.voisins).toEqual([]);
    expect(villes.filter((v) => v.voisins.includes(jerusalem.id))).toEqual([]);
    const lyon = villes.find((v) => v.nom === 'Lyon')!;
    expect(lyon.rattachement).toBeNull();
    expect(lyon.voisins).toContain(id('Paris'));
  });

  it('paysDeVille : le pays du tracé, plus le souverain ou l’autre partie pour chaque ville à rattachement, tous des pays jouables', () => {
    expect(paysDeVille(villes.find((v) => v.nom === 'Brazzaville')!)).toEqual(['COG']);
    expect(paysDeVille(villes.find((v) => v.nom === 'Jérusalem')!)).toEqual(['ISR', 'PSE']);
    for (const v of villes) {
      expect(paysDeVille(v)).toHaveLength(v.rattachement ? 2 : 1);
      expect(PAYS.get(paysDeVille(v).at(-1)!)!.statut, v.nom).toBe('jouable');
    }
  });

  it('lues une fois ; un échec ne reste pas en cache', async () => {
    oublierVilles();
    await expect(chargerVilles(() => Promise.reject(new Error('hors ligne')))).rejects.toThrow('hors ligne');
    expect(villesChargees()).toBeNull();
    let n = 0;
    const l = (c: string) => (n++, Promise.resolve(lire(c.split('/').pop()!)));
    await Promise.all([chargerVilles(l), chargerVilles(l)]);
    await chargerVilles(l);
    expect(n).toBe(2);
    expect(villesChargees()).toHaveLength(200);
    oublierVilles();
  });
});

describe('noterPoint (D610 : à 100 km au plus, et la plus proche du doigt)', () => {
  const contexte = (lon = 0): ContexteCarte => ({ proj: geoEqualEarth().rotate([-lon, 0]).scale(200).translate([400, 300]), t: { k: 8, x: -2800, y: -2100 }, entites: [], pastilles: [], villes });
  const toucher = (ctx: ContexteCarte, cible: string, lon: number, lat: number, seuil?: number) => {
    const b = ctx.proj([lon, lat])!;
    const [x, y] = versEcran(ctx.t, b[0], b[1]);
    return noter(ctx, cible, x, y, seuil === undefined ? {} : { seuil_ville_km: seuil });
  };
  const LYON = villes.find((v) => v.nom === 'Lyon')!;
  /** Un degré de latitude : ≈ 111,2 km. */
  const auNord = (km: number) => LYON.point[1] + km / 111.195;

  it('Lyon touché à 95 km, sans autre ville plus près : juste, avec la distance ; à 105 km : faux, sans ville touchée', () => {
    const ctx = contexte();
    const n = toucher(ctx, LYON.id, LYON.point[0], auNord(95));
    expect(n).toMatchObject({ juste: true, via: 'trace', admis: null, pick: { id: LYON.id } });
    expect(n.distance_km).toBeCloseTo(95, 0);
    const f = toucher(ctx, LYON.id, LYON.point[0], auNord(105));
    expect(f).toMatchObject({ juste: false, via: null, pick: null });
    expect(f.distance_km).toBeGreaterThan(SEUIL_VILLE_KM);
  });

  it('à 200 km au quiz difficile et expert : juste à 190 km, faux à 210 km ou si une autre ville est plus près', () => {
    const ctx = contexte();
    const brazza = villes.find((v) => v.nom === 'Brazzaville')!.point;
    const au = (km: number, seuil?: number) => toucher(ctx, id('Brazzaville'), brazza[0], brazza[1] + km / 111.195, seuil);
    expect(au(190, SEUIL_VILLE_QUIZ_KM)).toMatchObject({ juste: true, pick: { id: id('Brazzaville') } });
    expect(au(210, SEUIL_VILLE_QUIZ_KM)).toMatchObject({ juste: false, pick: null });
    expect(au(190).juste).toBe(false);
    const paris = villes.find((v) => v.nom === 'Paris')!.point;
    expect(toucher(ctx, id('Bruxelles'), paris[0], paris[1] + 0.9, SEUIL_VILLE_QUIZ_KM)).toMatchObject({ juste: false, pick: { id: id('Paris') } });
  });

  it('Rotterdam (ou La Haye) demandée, le doigt près d’Amsterdam : faux, plus près d’Amsterdam, quoique à moins de 100 km', () => {
    const cible = villes.find((v) => v.nom === 'Rotterdam') ?? villes.find((v) => v.nom === 'La Haye')!;
    const n = toucher(contexte(), cible.id, 4.88, 52.35);
    expect(n.distance_km).toBeLessThan(SEUIL_VILLE_KM);
    expect(n).toMatchObject({ juste: false, pick: { id: id('Amsterdam') } });
  });

  it('des villes jumelles (25 km au plus) valent l’une pour l’autre : Kinshasa et Brazzaville, La Haye et Rotterdam, aucune autre', () => {
    const ctx = contexte();
    const point = (nom: string) => villes.find((v) => v.nom === nom)!.point;
    for (const [a, b] of [['Kinshasa', 'Brazzaville'], ['La Haye', 'Rotterdam']] as const)
      for (const [cible, doigt] of [[a, b], [b, a]] as const) expect(toucher(ctx, id(cible), ...point(doigt)), cible).toMatchObject({ juste: true, pick: { id: id(cible) } });
    expect(toucher(ctx, id('Kyoto'), ...point('Osaka'))).toMatchObject({ juste: false, pick: { id: id('Osaka') } });
    expect(toucher(ctx, id('Bruxelles'), ...point('Anvers'))).toMatchObject({ juste: false, pick: { id: id('Anvers') } });
  });

  it('loin de toute ville (le centre du Congo pour Brazzaville) : faux, la distance seule, sans nommer Kinshasa', () => {
    const n = toucher(contexte(), id('Brazzaville'), 23.5, -3);
    expect(n).toMatchObject({ juste: false, pick: null });
    expect(n.distance_km).toBeGreaterThan(800);
  });

  it('l’antiméridien : Suva touchée de l’autre côté du 180e méridien est à sa vraie distance', () => {
    // Suva n'est pas dans la liste validée : posée ici, comme cas le plus proche du 180e méridien.
    const suva = { ...LYON, id: 'Q38807', nom: 'Suva', point: [178.44, -18.14] as [number, number] };
    const pacifique = { ...contexte(180), villes: [...villes, suva] };
    // Le doigt à 180,6° E (179,4° O), quand Suva est à 178,4° E.
    const n = toucher(pacifique, suva.id, -179.4, suva.point[1]);
    expect(n.distance_km).toBeLessThan(300);
    expect(n.distance_km).toBeGreaterThan(200);
    expect(n.pick).toBeNull();
    expect(toucher(pacifique, suva.id, 179, suva.point[1]).juste).toBe(true);
  });

  it('hors du globe : faux, sans distance ni ville ; noter() y mène par l’index ou par les villes du contexte', () => {
    const ctx = contexte();
    expect(noterPoint(ctx, LYON.id, -1e6, 0)).toMatchObject({ juste: false, distance_km: null, pick: null });
    const lieux = indexLieux({ entites: [], mers: [], villes });
    expect(lieux.get(LYON.id)).toMatchObject({ couche: 'villes', i: villes.indexOf(LYON) });
    const b = versEcran(ctx.t, ...(ctx.proj(LYON.point) as [number, number]));
    expect(noter({ ...ctx, lieux }, LYON.id, b[0], b[1]).juste).toBe(true);
    expect(noter(ctx, LYON.id, b[0], b[1]).juste).toBe(true);
    expect(() => noter({ ...ctx, villes: undefined }, LYON.id, 0, 0)).toThrow(/cible inconnue/);
  });
});

describe('les villes dessinées (villesVues)', () => {
  const [a, b, c] = villes as [(typeof villes)[0], (typeof villes)[0], (typeof villes)[0]];
  it('rien sans marque ni carte de la mémoire ; une ville marquée seule ; toutes, les jamais vues dessous, les marquées dessus', () => {
    expect(villesVues(villes, false, null, new Set())).toEqual([]);
    expect(villesVues(villes, false, new Map([[a.id, 1]]), new Set([b.id]))).toEqual([b]);
    const t = villesVues([a, b, c], true, new Map([[b.id, 0]]), new Set([a.id]));
    expect(t).toEqual([c, b, a]);
  });
});
