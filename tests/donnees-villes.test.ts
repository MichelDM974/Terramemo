import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { geoContains } from 'd3-geo';
import type { Feature, Geometry, MultiPolygon, Polygon, Position } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { describe, expect, it } from 'vitest';
import { normaliser } from '../src/texte';

// Villes du J4, les données (étude docs/etudes/2026-11-25-j4-conception.md, § 4.1 et § 4.6,
// lot 4a ; D608, D622 a ; geodata/villes.mjs) : tests sans réseau sur les fichiers versionnés,
// l'extrait Wikidata figé et les deux tables à la main.

interface Ville {
  q: string;
  lon: number;
  lat: number;
  pays: string;
  rang: number;
  x?: 1;
}

interface LigneTable {
  nom: string;
  entite: string;
  zone: string | null;
  affiche: string;
  raison: string;
  paquet?: 'optionnel';
}

interface Source {
  url: string;
  licence: string;
  telecharge_le: string;
  requetes?: { chemin: string; sha256: string };
  fichiers: { chemin?: string; sha256: string }[];
}

type Props = { id: string };

const lire = <T>(chemin: string): T => JSON.parse(readFileSync(chemin, 'utf8')) as T;
const empreinte = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');

const texteVilles = readFileSync('public/geo/villes.json', 'utf8');
const texteFr = readFileSync('public/geo/villes.fr.json', 'utf8');
const villes = JSON.parse(texteVilles) as Ville[];
const { noms, alias, rattachements } = JSON.parse(texteFr) as { noms: Record<string, string>; alias: Record<string, string[]>; rattachements: Record<string, string> };
const pays = lire<{ id: string; statut: string; continent: string }[]>('public/geo/pays.json');
const parId = new Map(pays.map((p) => [p.id, p]));
const table = lire<{ villes: Record<string, LigneTable> }>('geodata/villes-contestees.json').villes;
const main = lire<Record<string, Record<string, { raison?: string }>>>('geodata/villes-main.json');
const extrait = lire<{ extrait_le: string; date: string; requetes_sha256: string; vues: { du: string; au: string; mois: number } }>('geodata/wikidata/villes.json');
const sources = lire<{ sources: Source[]; traitement: { entrees: Record<string, string> } }>('public/geo/sources.json');
const optionnelle = (v: Ville) => parId.get(v.pays)?.statut === 'optionnel';

// La liste relue, figée : « Qid nom » dans l'ordre du rang. Un nouvel extrait (npm run
// wikidata -- --villes) ou une ligne de table qui la change fait échouer la CI jusqu'à ce
// que la nouvelle liste soit relue (D608 : liste montrée à l'utilisateur, puis validée).
const LISTE: string[] = [
  "Q90 Paris",
  "Q235 Monaco",
  "Q60 New York",
  "Q334 Singapour",
  "Q84 Londres",
  "Q8646 Hong Kong",
  "Q220 Rome",
  "Q1490 Tokyo",
  "Q2807 Madrid",
  "Q65 Los Angeles",
  "Q64 Berlin",
  "Q61 Washington",
  "Q1218 Jérusalem",
  "Q406 Istanbul",
  "Q1085 Prague",
  "Q1741 Vienne",
  "Q1297 Chicago",
  "Q727 Amsterdam",
  "Q656 Saint-Pétersbourg",
  "Q1492 Barcelone",
  "Q1781 Budapest",
  "Q649 Moscou",
  "Q8678 Rio de Janeiro",
  "Q1524 Athènes",
  "Q1489 Mexico",
  "Q597 Lisbonne",
  "Q612 Dubaï",
  "Q956 Pékin",
  "Q3838 Kinshasa",
  "Q3616 Téhéran",
  "Q14773 Macao",
  "Q8686 Shanghaï",
  "Q239 Bruxelles",
  "Q490 Milan",
  "Q85 Le Caire",
  "Q1854 Hô Chi Minh-Ville",
  "Q456 Lyon",
  "Q1861 Bangkok",
  "Q641 Venise",
  "Q1410 Gibraltar",
  "Q1748 Copenhague",
  "Q1726 Munich",
  "Q340 Montréal",
  "Q1479 Bordeaux",
  "Q23482 Marseille",
  "Q3561 Alger",
  "Q1754 Stockholm",
  "Q174 São Paulo",
  "Q5806 La Mecque",
  "Q2044 Florence",
  "Q1486 Buenos Aires",
  "Q585 Oslo",
  "Q172 Toronto",
  "Q71 Genève",
  "Q270 Varsovie",
  "Q6602 Strasbourg",
  "Q1761 Dublin",
  "Q1055 Hambourg",
  "Q2634 Naples",
  "Q8684 Séoul",
  "Q1345 Philadelphie",
  "Q62 San Francisco",
  "Q3630 Jakarta",
  "Q1930 Ottawa",
  "Q7880 Toulouse",
  "Q2841 Bogota",
  "Q1794 Francfort-sur-le-Main",
  "Q3130 Sydney",
  "Q3551 Rabat",
  "Q34600 Kyoto",
  "Q1899 Kiev",
  "Q1530 Bagdad",
  "Q23436 Édimbourg",
  "Q1757 Helsinki",
  "Q1156 Bombay",
  "Q3820 Beyrouth",
  "Q11194 Sarajevo",
  "Q70 Berne",
  "Q8717 Séville",
  "Q1770 Tallinn",
  "Q1780 Bratislava",
  "Q472 Sofia",
  "Q72 Zurich",
  "Q495 Turin",
  "Q1764 Reykjavik",
  "Q5465 Le Cap",
  "Q9248 Bakou",
  "Q2844 Brasilia",
  "Q365 Cologne",
  "Q1865 Kuala Lumpur",
  "Q19660 Bucarest",
  "Q994 Tbilissi",
  "Q3711 Belgrade",
  "Q3141 Melbourne",
  "Q3766 Damas",
  "Q3718 Dakar",
  "Q8673 Lagos",
  "Q3703 Bamako",
  "Q24639 Vancouver",
  "Q3114 Canberra",
  "Q35765 Osaka",
  "Q2887 Santiago",
  "Q437 Ljubljana",
  "Q987 New Delhi",
  "Q8818 Valence",
  "Q2868 Lima",
  "Q1858 Hanoï",
  "Q216 Vilnius",
  "Q1520 Astana",
  "Q1519 Abou Dabi",
  "Q1533 Caracas",
  "Q3692 Riyad",
  "Q31487 Cracovie",
  "Q2256 Birmingham",
  "Q24826 Liverpool",
  "Q87 Alexandrie",
  "Q19689 Tirana",
  "Q3844 Brazzaville",
  "Q3640 Ankara",
  "Q1953 Erevan",
  "Q1773 Riga",
  "Q33935 Tel Aviv",
  "Q3624 Addis-Abeba",
  "Q36600 La Haye",
  "Q12892 Anvers",
  "Q1461 Manille",
  "Q1515 Abidjan",
  "Q1842 Luxembourg",
  "Q1731 Dresde",
  "Q3915 Antananarivo",
  "Q7903 Casablanca",
  "Q3777 Ouagadougou",
  "Q3870 Nairobi",
  "Q3572 Tunis",
  "Q4093 Glasgow",
  "Q18125 Manchester",
  "Q1829 Kaliningrad",
  "Q2280 Minsk",
  "Q23430 Oulan-Bator",
  "Q269 Tachkent",
  "Q914 Volgograd",
  "Q1335 Montevideo",
  "Q16572 Canton",
  "Q1874 Odessa",
  "Q3037 Katmandou",
  "Q1867 Taipei",
  "Q2145 Québec",
  "Q11725 Chongqing",
  "Q8851 Malaga",
  "Q3808 Yaoundé",
  "Q34647 Johannesbourg",
  "Q36036 Lviv",
  "Q17151 Thessalonique",
  "Q9022 Guadalajara",
  "Q23800 La Valette",
  "Q1362 Islamabad",
  "Q1354 Dacca",
  "Q8660 Karachi",
  "Q1435 Zagreb",
  "Q3646 Krasnodar",
  "Q1348 Calcutta",
  "Q34664 Hiroshima",
  "Q34932 Brisbane",
  "Q3659 N'Djaména",
  "Q10305 Saragosse",
  "Q1792 Gdańsk",
  "Q35997 Izmir",
  "Q3856 Nicosie",
  "Q226 Nuuk",
  "Q5838 Kaboul",
  "Q3733 Conakry",
  "Q3861 Doha",
  "Q23661 Wellington",
  "Q3897 Luanda",
  "Q384 Skopje",
  "Q3894 Kampala",
  "Q18808 Pyongyang",
  "Q78 Bâle",
  "Q3183 Perth",
  "Q3926 Pretoria",
  "Q3768 Yamoussoukro",
  "Q101625 Marrakech",
  "Q1863 Andorre-la-Vieille",
  "Q1296 Gand",
  "Q34370 Rotterdam",
  "Q900 Kazan",
  "Q3832 Bangui",
  "Q21197 Chișinău",
  "Q3825 Libreville",
  "Q5753 Samarcande",
  "Q43387 Edirne",
  "Q34713 Salzbourg",
  "Q807 Lausanne",
  "Q3787 Abuja",
  "Q1850 Phnom Penh",
  "Q2900 Quito",
  "Q1491 La Paz",
  "Q37100 Auckland",
  "Q5112 Adélaïde",
  "Q25270 Pristina",
  "Q130800 Papeete",
  "Q36526 Port Moresby",
];

describe('la liste (D608)', () => {
  it('la liste relue, figée, dans l’ordre du rang (1 à N)', () => {
    expect(villes.map((v) => `${v.q} ${noms[v.q]}`)).toEqual(LISTE);
    expect(villes.map((v) => v.rang)).toEqual(villes.map((_, i) => i + 1));
  });

  it('≈ 200 villes hors paquet optionnel ; Taïwan et Kosovo à part', () => {
    expect(villes.filter((v) => !optionnelle(v))).toHaveLength(200);
    for (const v of villes.filter(optionnelle)) expect(table[v.q]?.paquet, v.q).toBe('optionnel');
  });

  it('au plus 6 villes par pays, sans les villes de la table des contestées', () => {
    const n = new Map<string, number>();
    for (const v of villes) if (!v.x) n.set(v.pays, (n.get(v.pays) ?? 0) + 1);
    expect([...n].filter(([, x]) => x > 6)).toEqual([]);
    expect(Math.max(...n.values())).toBe(6); // le plafond sert
  });

  it('au moins 10 villes par continent (les six des séries), paquet optionnel à part', () => {
    const n = new Map<string, number>();
    for (const v of villes) if (!optionnelle(v)) n.set(parId.get(v.pays)!.continent, (n.get(parId.get(v.pays)!.continent) ?? 0) + 1);
    for (const k of ['Europe', 'North America', 'South America', 'Africa', 'Asia', 'Oceania']) expect(n.get(k) ?? 0, k).toBeGreaterThanOrEqual(10);
    expect(n.has('Antarctica')).toBe(false);
  });

  it('coordonnées à 3 décimales, deux villes jamais au même point', () => {
    for (const v of villes) for (const c of [v.lon, v.lat]) expect(Math.round(c * 1000) / 1000, v.q).toBe(c);
    expect(new Set(villes.map((v) => `${v.lon},${v.lat}`)).size).toBe(villes.length);
  });
});

describe('noms et alias', () => {
  it('un nom par ville, aucun homonyme exact (sans accents, casse ni tirets)', () => {
    expect(Object.keys(noms).sort()).toEqual(villes.map((v) => v.q).sort());
    const vus = new Map<string, string>();
    for (const v of villes) {
      const k = normaliser(noms[v.q]!);
      expect(vus.get(k), `${noms[v.q]} (${v.q})`).toBeUndefined();
      vus.set(k, v.q);
    }
  });

  it('aucun alias égal au nom d’une autre ville, ni au sien', () => {
    const parNom = new Map(villes.map((v) => [normaliser(noms[v.q]!), v.q]));
    for (const [q, a] of Object.entries(alias)) {
      expect(noms[q], q).toBeDefined();
      for (const x of a) expect(parNom.get(normaliser(x)), `${x} (${noms[q]})`).toBeUndefined();
    }
  });

  it('la capitale garde son nom de l’exercice des capitales', () => {
    const cap = lire<{ noms: Record<string, string> }>('public/geo/capitales.fr.json').noms;
    for (const v of villes) if (cap[v.q] && !main.noms?.[v.q]) expect(noms[v.q], v.q).toBe(cap[v.q]);
  });
});

describe('rattachement calculé sur le tracé de fait (D622 a, le test de S38)', () => {
  const topo = lire<Topology<{ pays: GeometryCollection<Props>; contestees: GeometryCollection<Props> }>>('public/geo/monde.topo.json');
  const formes = new Map(feature(topo, topo.objects.pays).features.map((f) => [f.properties.id, f]));
  const zones = feature(topo, topo.objects.contestees).features;
  const polys = (g: Geometry | null): Position[][][] =>
    !g ? [] : g.type === 'Polygon' ? [(g as Polygon).coordinates] : g.type === 'MultiPolygon' ? (g as MultiPolygon).coordinates : [];
  function distanceBordKm(f: Feature<Geometry | null, Props>, [x, y]: [number, number]): number {
    const k = Math.cos((y * Math.PI) / 180);
    const dlon = (lon: number) => (((lon - x + 540) % 360) - 180) * k;
    let min = Infinity;
    for (const p of polys(f.geometry))
      for (const r of p)
        for (let i = 1; i < r.length; i++) {
          const [a, b] = [r[i - 1] as [number, number], r[i] as [number, number]];
          const ax = dlon(a[0]);
          const ay = a[1] - y;
          const dx = dlon(b[0]) - ax;
          const dy = b[1] - y - ay;
          const l = dx * dx + dy * dy;
          const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
          min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
        }
    return ((min * Math.PI) / 180) * 6371.0088;
  }
  const point = (v: Ville): [number, number] => [v.lon, v.lat];
  const zoneDe = (v: Ville) => zones.find((z) => geoContains(z, point(v)))?.properties.id ?? null;

  it('chaque ville dans le tracé de son entité ou à moins de 25 km de sa côte, et dans aucun autre tracé', () => {
    const loin: string[] = [];
    for (const v of villes) {
      const f = formes.get(v.pays);
      expect(f, v.pays).toBeDefined();
      const dedans = [...formes].filter(([, g]) => geoContains(g, point(v))).map(([id]) => id);
      if (dedans.length) expect(dedans, `${noms[v.q]} (${v.q})`).toEqual([v.pays]);
      else if (distanceBordKm(f!, point(v)) > 25) loin.push(`${noms[v.q]} ${distanceBordKm(f!, point(v)).toFixed(1)} km`);
    }
    expect(loin).toEqual([]);
  });

  it('toute ville hors d’un pays jouable ou dans une zone hachurée est dans la table, avec son tracé et sa zone ; et l’inverse : une ville de la table est marquée x', () => {
    const hors = villes.filter((v) => parId.get(v.pays)!.statut !== 'jouable' || zoneDe(v) !== null);
    for (const v of hors) {
      expect(table[v.q], `${noms[v.q]} (${v.q}) : ${v.pays}, zone ${zoneDe(v)}`).toBeDefined();
    }
    for (const v of villes) {
      const t = table[v.q];
      expect(Boolean(v.x), v.q).toBe(Boolean(t));
      if (t) expect([t.entite, t.zone], `${noms[v.q]} (${v.q})`).toEqual([v.pays, zoneDe(v)]);
    }
    expect(hors.length).toBeGreaterThan(5);
  });

  it('chaque ligne de la table vise une ville retenue, a son texte affiché (servi) et sa raison ; Taipei et Pristina suivent le paquet optionnel', () => {
    const retenues = new Set(villes.map((v) => v.q));
    for (const [q, t] of Object.entries(table)) {
      expect(retenues.has(q), `${t.nom} (${q})`).toBe(true);
      expect(t.affiche, q).toMatch(/\S{3}/);
      expect(t.raison, q).toMatch(/\S{3}/);
      expect(rattachements[q], q).toBe(t.affiche);
    }
    expect(Object.keys(rattachements).sort()).toEqual(Object.keys(table).sort());
    expect(table.Q1867?.paquet).toBe('optionnel');
    expect(table.Q25270?.paquet).toBe('optionnel');
    expect(villes.find((v) => v.q === 'Q1867')?.pays).toBe('TWN');
    expect(villes.find((v) => v.q === 'Q25270')?.pays).toBe('XKX');
  });

});

describe('la règle, rejouée sur les données (calculer de geodata/villes.mjs)', () => {
  type Pool = { q: string; entite: string | null; statut: string | null; place?: number; plancher?: boolean; sortiePourPlancher?: string; capitalePaquet?: boolean };
  type R = { liste: string[]; pool: Map<string, Pool>; coupe: number; fautes: string[] };
  type D = { contestees: { villes: Record<string, LigneTable> }; main: Record<string, Record<string, unknown>> };
  // Import dynamique sans types : les modules sont en JavaScript, sans déclaration.
  // Lu et calculé une fois pour les deux tests (≈ 2 s chacun sur un PC chargé).
  let lu: Promise<{ d: D; calculer: (d: D) => R; r: R }> | undefined;
  const charger = () =>
    (lu ??= (async () => {
      const m = (await import('../geodata/villes.mjs' as string)) as { lireDonnees: (racine: string) => Promise<{ d: D }>; calculer: (d: D) => R };
      const { d } = await m.lireDonnees('.');
      return { d, calculer: m.calculer, r: m.calculer(d) };
    })());

  it('une ville de la table ne prend pas de place dans le plafond de son pays (D622 a)', async () => {
    // La France est au plafond. Une de ses six villes (la 2e, Paris mise à part), mise dans la
    // table, libère sa place : la 7e française par le rang entre, sans qu'aucune des six sorte.
    // Comptée dans le plafond, elle laisserait la 7e dehors.
    const { d, calculer, r } = await charger();
    const francaises = r.liste.filter((q) => r.pool.get(q)!.entite === 'FRA');
    expect(francaises).toHaveLength(6);
    const septieme = [...r.pool.values()].filter((p) => p.entite === 'FRA' && p.place && !r.liste.includes(p.q)).sort((a, b) => a.place! - b.place!)[0]!;
    expect(septieme.place!).toBeLessThan(r.coupe + 1); // dehors par le plafond, pas par le rang
    const marquee = francaises[1]!;
    const d2 = { ...d, contestees: { villes: { ...d.contestees.villes, [marquee]: { nom: 'essai', entite: 'FRA', zone: null, affiche: 'essai', raison: 'essai' } } } };
    const r2 = calculer(d2);
    expect(r2.fautes).toEqual([]);
    expect(francaises.filter((q) => !r2.liste.includes(q))).toEqual([]);
    expect(r2.liste).toContain(septieme.q);
  }, 30_000);

  it('la coupe du paquet optionnel est celle du rang, avant les planchers ; sa capitale entre avec lui', async () => {
    const { r } = await charger();
    // Prises par le rang : les retenues hors planchers et paquet, et celles que les planchers ont fait sortir.
    const parRang = [...r.pool.values()].filter((p) => (r.liste.includes(p.q) && !p.plancher && p.statut !== 'optionnel') || p.sortiePourPlancher);
    expect(r.coupe + 1).toBe(Math.max(...parRang.map((p) => p.place!)));
    expect(r.liste.filter((q) => r.pool.get(q)!.plancher).every((q) => r.pool.get(q)!.place! > r.coupe + 1)).toBe(true);
    for (const q of r.liste.filter((x) => r.pool.get(x)!.statut === 'optionnel')) {
      const p = r.pool.get(q)!;
      expect(p.capitalePaquet || p.place! <= r.coupe + 1, q).toBe(true);
    }
    expect(r.pool.get('Q25270')!.capitalePaquet).toBe(true); // Pristina, capitale du Kosovo
  }, 30_000);
});

describe('fichiers, sources et reproduction', () => {
  it('les deux fichiers ≤ 6 000 octets compressés (gzip) ensemble', () => {
    expect(gzipSync(texteVilles).length + gzipSync(texteFr).length).toBeLessThanOrEqual(6000);
  });

  it('un seul module de l’appli lit les villes, à la demande (src/map/villes.ts, chargerVilles) : rien au premier affichage', () => {
    const fichiers = readdirSync('src', { recursive: true }).map(String).filter((f) => /\.(ts|js|json)$/.test(f));
    // Hors commentaires : le nom des fichiers n'est écrit que par leur lecteur.
    const sansCommentaires = (c: string) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, '');
    const codes = new Map(fichiers.map((f) => [f, sansCommentaires(readFileSync(join('src', f), 'utf8'))]));
    expect([...codes].filter(([, c]) => /villes(\.fr)?\.json/.test(c)).map(([f]) => f)).toEqual(['map/villes.ts']);
    // Aucun chemin de /geo/ construit (concaténé ou gabarit) : la recherche ci-dessus suffit.
    for (const [f, code] of codes) expect(code, f).not.toMatch(/geo\/['"`]\s*\+|geo\/\$\{/);
    // Ni préchargé par la page ni par le service worker (src/sw/construction.ts) à la première visite.
    expect(readFileSync('index.html', 'utf8')).not.toMatch(/villes/);
    expect(readFileSync('src/sw/construction.ts', 'utf8')).toMatch(/EN_PLUS_PREMIERE_VISITE = \['\/geo\/monde-leger\.topo\.json'\];/);
  });

  it('le vivier garde les villes dont la seule classe est la commune ou la municipalité de leur pays', () => {
    const v = lire<{ villes: Record<string, unknown> }>('geodata/wikidata/villes.json').villes;
    for (const q of ['Q23482', 'Q12191', 'Q8717', 'Q8818', 'Q1891']) expect(v[q], q).toBeDefined(); // Marseille, Nantes, Séville, Valence, Bologne
  });

  it('source Wikidata des villes : CC0, extrait daté, empreintes de l’extrait et des requêtes égales aux fichiers', () => {
    const s = sources.sources.find((x) => x.requetes?.chemin === 'geodata/wikidata/requetes-villes.rq');
    if (!s) throw new Error('source Wikidata des villes absente de sources.json');
    expect(s.licence).toContain('CC0');
    expect(s.telecharge_le).toBe(extrait.date);
    expect(s.requetes!.sha256).toBe(empreinte('geodata/wikidata/requetes-villes.rq'));
    expect(extrait.requetes_sha256).toBe(s.requetes!.sha256);
    expect(s.fichiers).toEqual([{ chemin: 'geodata/wikidata/villes.json', sha256: empreinte('geodata/wikidata/villes.json') }]);
    for (const f of ['geodata/villes.mjs', 'geodata/villes-main.json', 'geodata/villes-contestees.json']) expect(sources.traitement.entrees[f], f).toBe(empreinte(f));
  });

  it('vues de l’extrait sur les 12 derniers mois complets avant l’extrait (D48 b)', () => {
    const [a, m] = extrait.extrait_le.split('-').map(Number) as [number, number];
    const mois = (n: number) => new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
    expect(extrait.vues).toMatchObject({ du: mois(-12), au: new Date(Date.UTC(a, m - 1, 0)).toISOString().slice(0, 10), mois: 12 });
  });

  it('tables à la main : une raison par ligne', () => {
    for (const s of ['ajouts', 'retraits', 'noms', 'alias']) {
      for (const [k, v] of Object.entries(main[s] ?? {})) if (!k.startsWith('_')) expect(v.raison, `${s} ${k}`).toMatch(/\S{3}/);
    }
  });

  it('reproduction : construireVilles (npm run geodata -- --seulement villes) redonne les fichiers commités, la fiche de relecture et sources.json', async () => {
    type Resultat = { fichiers: Record<string, string>; relectures: { chemin: string; texte: string }[]; sources: Source[]; entrees: Record<string, string>; notes: string[] };
    // Import dynamique sans types : les modules sont en JavaScript, sans déclaration.
    const m = (await import('../geodata/villes.mjs' as string)) as { construireVilles: (racine: string) => Promise<Resultat> };
    const o = (await import('../geodata/outils.mjs' as string)) as { fusionnerPartie: (s: unknown, p: Resultat) => unknown };
    const r = await m.construireVilles('.');
    expect(r.fichiers['villes.json']).toBe(texteVilles);
    expect(r.fichiers['villes.fr.json']).toBe(texteFr);
    for (const x of r.relectures) expect(x.texte, x.chemin).toBe(readFileSync(x.chemin, 'utf8'));
    expect(JSON.stringify(o.fusionnerPartie(sources, r), null, 2) + '\n').toBe(readFileSync('public/geo/sources.json', 'utf8'));
  }, 30_000);
});
