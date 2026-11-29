// Villes du J4, les données (étude docs/etudes/2026-11-25-j4-conception.md, § 4.1 et § 4.6,
// lot 4a ; D608, D622 a), appelé par geodata/build.mjs (tout le build, ou --seulement
// villes) ; sans réseau, sans effet à l'import (les tests rappellent ses fonctions). Lit :
//   geodata/wikidata/villes.json     extrait figé et daté de Wikidata (npm run wikidata --
//                      --villes) : le vivier, ses Wikipédias, vues sur 12 mois, habitants
//                      datés, coordonnées et pays (P17)
//   geodata/villes-main.json         table à la main : ajouts, retraits, noms, alias
//   geodata/villes-contestees.json   table à la main (D622 a) : les villes en zone contestée
//                      ou dans une entité non jouable, leur rattachement affiché et sa raison
//   public/geo/pays.json, monde.topo.json, noms.fr.json  les entités, leur tracé de fait et
//                      les zones hachurées, leurs noms (sorties du build)
//   public/geo/capitales.json, capitales.fr.json  les capitales (leurs noms et alias valent
//                      pour la ville : un seul nom de Pékin dans l'appli)
//   geodata/wikidata/capitales.json, geodata/capitales-main.json, geodata/fiches-main.json
//                      l'item Wikidata de chaque entité, pour confronter P17
// Produit (identiques octet pour octet d'un lancement à l'autre) :
//   villes.json        [{q, lon, lat, pays, rang, x?}] dans l'ordre du rang : q l'item
//                      Wikidata, coordonnées à 3 décimales (≈ 100 m), pays l'entité de
//                      pays.json dont le tracé de fait contient le point (ou à moins de
//                      COTE_KM de sa côte), rang de 1 (la plus connue) à N, x: 1 une ville de
//                      la table des villes contestées (hors de tout plafond, jamais leurre
//                      « du même pays », grappes par voisinage seul : D622 a) ;
//   villes.fr.json     {noms: {Qid: nom}, alias: {Qid: [...]}, rattachements: {Qid: texte}}
//                      (décision « Langue ») : rattachements, le texte affiché d'une ville
//                      de la table, à la place du nom du pays ;
//   docs/relectures/villes.md  la fiche de relecture de la liste (D608 : liste montrée).
// Méthode (D608, D48 b) : le rang combiné de geodata/notoriete.mjs (moyenne du rang par
// nombre de Wikipédias et du rang par vues de la Wikipédia en français sur 12 mois) sur le
// vivier moins les retraits ; les ajouts d'abord, puis par rang jusqu'à CIBLE villes, au plus
// PLAFOND_PAYS par pays ; puis chaque continent porté à PLANCHER_CONTINENT, en retirant la
// moins connue d'un continent qui en a plus. Le pays et le continent sont ceux du
// rattachement calculé (D622 a) ; P17 ne sert qu'à vérifier. Les villes des entités du
// paquet optionnel (Taïwan, Kosovo) suivent le paquet, hors du compte de CIBLE : leur
// capitale toujours (D622 a nomme Taipei et Pristina), une autre si son rang passe la coupe
// du rang (la place de la moins connue des villes prises par le rang, avant les planchers).
// Échoue (exception) si l'extrait et les tables ne s'accordent plus : une ligne qui ne
// s'applique plus, une ville retenue sans rattachement, hors d'un pays jouable ou dans une
// zone hachurée sans ligne de la table, dont P17 ne nomme pas son entité sans ligne de la
// table, un homonyme, un alias égal au nom d'une autre ville.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { normaliser } from './capitales.mjs';
import { classer } from './notoriete.mjs';
import { arrondi, sha256 } from './outils.mjs';

export const CHEMINS = {
  script: 'geodata/villes.mjs',
  main: 'geodata/villes-main.json',
  contestees: 'geodata/villes-contestees.json',
  extrait: 'geodata/wikidata/villes.json',
  requetes: 'geodata/wikidata/requetes-villes.rq',
  relecture: 'docs/relectures/villes.md',
};

/** URL de la source dans public/geo/sources.json (sa clé : une par extrait de Wikidata). */
export const URL_SOURCE = 'https://www.wikidata.org/wiki/Q515';

/** Villes de la liste, hors paquet optionnel (D608 : « environ 200 »). */
export const CIBLE = 200;
/** Au plus tant de villes par pays (D608), sans les villes de la table des contestées. */
export const PLAFOND_PAYS = 6;
/** Au moins tant de villes par continent (D608). */
export const PLANCHER_CONTINENT = 10;
/** Un point hors de tout tracé se rattache à l'entité la plus proche à moins de tant (le test de S38). */
export const COTE_KM = 25;
/** Villes montrées juste sous la coupe, par continent, dans la fiche de relecture. */
export const SOUS_LA_COUPE = 10;
/** Deux villes de la liste plus proches que ceci sont citées dans la fiche (D610 : le juste est la plus proche du doigt). */
export const PROCHES_KM = 50;
/** Les six continents des séries (src/srs/grappes.ts, ORDRE_CONTINENTS). */
export const CONTINENTS = ['Europe', 'North America', 'South America', 'Africa', 'Asia', 'Oceania'];
const NOMS_CONTINENTS = {
  Europe: 'Europe',
  'North America': 'Amérique du Nord',
  'South America': 'Amérique du Sud',
  Africa: 'Afrique',
  Asia: 'Asie',
  Oceania: 'Océanie',
  Antarctica: 'Antarctique',
};

const R_KM = 6371.0088;
const numero = (q) => Number(q.slice(1));
const parQ = (a, b) => numero(a) - numero(b);
const sansNotes = (o) => Object.entries(o ?? {}).filter(([k]) => !k.startsWith('_'));

/** Les polygones d'une géométrie (Polygon ou MultiPolygon). */
const polys = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

/** Distance (km) du point au bord de la forme (segments en plan local, comme tests/donnees-capitales.test.ts). */
export function distanceBordKm(f, [x, y]) {
  const k = Math.cos((y * Math.PI) / 180);
  const dlon = (lon) => (((lon - x + 540) % 360) - 180) * k;
  let min = Infinity;
  for (const p of polys(f.geometry))
    for (const r of p)
      for (let i = 1; i < r.length; i++) {
        const [a, b] = [r[i - 1], r[i]];
        const ax = dlon(a[0]);
        const ay = a[1] - y;
        const dx = dlon(b[0]) - ax;
        const dy = b[1] - y - ay;
        const l = dx * dx + dy * dy;
        const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
        min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
      }
  return ((min * Math.PI) / 180) * R_KM;
}

/** Le point est-il dans l'emprise [ouest, sud, est, nord], élargie de `marge` degrés ? */
const dansEmprise = ([x, y], [o, s, e, n], marge) => y >= s - marge && y <= n + marge && (o > e || (x >= o - marge && x <= e + marge));

/**
 * Le rattachement calculé (D622 a) : l'entité dont le tracé de fait contient le point,
 * sinon la plus proche à moins de COTE_KM de son bord ; zone, la zone hachurée qui le
 * contient. formes : Map id → Feature (entités) ; zones : Map id → Feature (contestées) ;
 * emprises : Map id → bbox. Rend {entite, km, zone} (entite null : rien à moins de COTE_KM).
 */
export function rattacher(pt, formes, zones, emprises) {
  const dedans = [...formes].filter(([id, f]) => dansEmprise(pt, emprises.get(id), 0.01) && geoContains(f, pt)).map(([id]) => id);
  const zone = [...zones].filter(([, f]) => geoContains(f, pt)).map(([id]) => id).sort()[0] ?? null;
  if (dedans.length) return { entite: dedans.sort()[0], km: 0, zone, plusieurs: dedans.length > 1 ? dedans.sort() : undefined };
  let meilleure = null;
  for (const [id, f] of formes) {
    if (!dansEmprise(pt, emprises.get(id), 1)) continue;
    const d = distanceBordKm(f, pt);
    if (d <= COTE_KM && (!meilleure || d < meilleure.km)) meilleure = { entite: id, km: d, zone };
  }
  return meilleure ?? { entite: null, km: null, zone };
}

/**
 * Les habitants retenus d'une ville : parmi les déclarations du meilleur rang (préféré s'il
 * y en a, sinon normal), la plus récente (P585) ; à date égale ou sans date, la plus grande.
 * h : [[valeur, date|null, 'p'|'n']…]. Rend {v, annee|null} ou null.
 */
export function habitants(h) {
  if (!h?.length) return null;
  const rang = h.some((x) => x[2] === 'p') ? 'p' : 'n';
  const l = h.filter((x) => x[2] === rang).sort((a, b) => (b[1] ?? '').localeCompare(a[1] ?? '') || b[0] - a[0]);
  return { v: l[0][0], annee: l[0][1] ? Number(l[0][1].slice(0, l[0][1].indexOf('-', 1))) : null };
}

/**
 * Le choix (D608) et le rattachement (D622 a), à partir des données lues (sans fichier : les
 * tests s'en servent aussi). d : {extrait, main, contestees, pays, topo, capitales,
 * capitalesFr, nomsPays, itemsEntites (id → Qid)}. Rend {liste, sous, pool, fautes, notes}.
 */
export function calculer(d) {
  const fautes = [];
  const notes = [];
  const villes = d.extrait.villes;
  const parId = new Map(d.pays.map((p) => [p.id, p]));
  const formes = new Map(feature(d.topo, d.topo.objects.pays).features.map((f) => [f.properties.id, f]));
  const zones = new Map(feature(d.topo, d.topo.objects.contestees).features.map((f) => [f.properties.id, f]));
  const emprises = new Map(d.pays.map((p) => [p.id, p.bbox]));
  const ajouts = new Map(sansNotes(d.main.ajouts));
  const retraits = new Map(sansNotes(d.main.retraits));
  const table = new Map(sansNotes(d.contestees.villes));
  const capitales = new Map();
  for (const l of d.capitales) for (const c of l.c) capitales.set(c.q, l.pays);
  const territoires = new Set(Object.keys(villes).filter((q) => villes[q].de.includes('territoire')));

  for (const [s, m] of [['ajouts', ajouts], ['retraits', retraits], ['noms', new Map(sansNotes(d.main.noms))], ['alias', new Map(sansNotes(d.main.alias))]]) {
    for (const [q, l] of m) {
      if (!villes[q]) fautes.push(`${CHEMINS.main}, ${s} : ${q} absente de l'extrait (relancer npm run wikidata -- --villes)`);
      if (!l.raison) fautes.push(`${CHEMINS.main}, ${s} : ${q} sans raison`);
    }
  }
  for (const [q] of retraits) if (ajouts.has(q)) fautes.push(`${CHEMINS.main} : ${q} à la fois ajoutée et retirée`);

  // Le vivier mesuré et rattaché : toute ville de l'extrait sauf les retraits.
  const pool = new Map();
  for (const [q, v] of Object.entries(villes)) {
    if (retraits.has(q)) continue;
    if (v.lon === null || typeof v.wikipedias !== 'number') {
      if (ajouts.has(q)) fautes.push(`ajout ${q} : sans coordonnées ou sans Wikipédias`);
      continue;
    }
    const pt = [v.lon, v.lat];
    const r = rattacher(pt, formes, zones, emprises);
    if (r.plusieurs) fautes.push(`${q} (${v.fr}) : dans plusieurs tracés (${r.plusieurs.join(', ')})`);
    pool.set(q, { q, ...r, statut: r.entite ? parId.get(r.entite).statut : null, continent: r.entite ? parId.get(r.entite).continent : null });
  }

  const perdues = [...pool.values()].filter((p) => !p.entite);
  if (perdues.length) notes.push(`${perdues.length} villes du vivier à plus de ${COTE_KM} km de tout tracé, écartées : ${perdues.map((p) => `${villes[p.q].fr ?? p.q} (${p.q})`).join(', ')}`);

  // Le rang combiné (D48 b) sur le vivier rattaché.
  const mesures = new Map([...pool.keys()].filter((q) => pool.get(q).entite).map((q) => [q, { wikipedias: villes[q].wikipedias, vues: villes[q].vues_fr ?? 0 }]));
  const ordre = classer(mesures, parQ);
  const position = new Map(ordre.map((c, i) => [c.id, i]));
  for (const c of ordre) Object.assign(pool.get(c.id), { combine: c.rang, place: position.get(c.id) + 1 });
  for (const [q] of ajouts) if (pool.has(q) && !pool.get(q).entite) fautes.push(`ajout ${q} (${villes[q].fr}) : aucun tracé à moins de ${COTE_KM} km`);

  const dansTable = (q) => table.has(q);
  const optionnelle = (q) => pool.get(q).statut === 'optionnel';
  const pris = new Set();
  const parPays = new Map();
  const parContinent = new Map();
  const compter = (q, n) => {
    const p = pool.get(q);
    if (!dansTable(q)) parPays.set(p.entite, (parPays.get(p.entite) ?? 0) + n);
    parContinent.set(p.continent, (parContinent.get(p.continent) ?? 0) + n);
  };
  const prendre = (q) => {
    pris.add(q);
    compter(q, 1);
  };
  const lacher = (q) => {
    pris.delete(q);
    compter(q, -1);
  };
  const place = (q) => (dansTable(q) ? true : (parPays.get(pool.get(q).entite) ?? 0) < PLAFOND_PAYS);
  const nombre = () => [...pris].filter((q) => !optionnelle(q)).length;

  for (const q of [...ajouts.keys()].filter((x) => pool.get(x)?.entite).sort((a, b) => position.get(a) - position.get(b))) {
    if (optionnelle(q)) fautes.push(`ajout ${q} : ville d'une entité du paquet optionnel, qui suit son rang`);
    else if (!place(q)) fautes.push(`ajout ${q} (${villes[q].fr}) : ${pool.get(q).entite} a déjà ${PLAFOND_PAYS} villes`);
    else prendre(q);
  }
  for (const c of ordre) {
    if (nombre() >= CIBLE) break;
    if (pris.has(c.id) || optionnelle(c.id) || !CONTINENTS.includes(pool.get(c.id).continent)) continue;
    if (place(c.id)) prendre(c.id);
  }
  // La coupe du rang : la place de la moins connue des villes prises par le rang seul (avant
  // les planchers, qui font entrer des villes bien plus bas, et sans les ajouts).
  const coupe = Math.max(-1, ...[...pris].filter((q) => !ajouts.has(q)).map((q) => position.get(q)));
  // Les planchers : la prochaine du continent qui manque entre, la moins connue d'un continent qui a de quoi sort.
  for (const k of CONTINENTS) {
    while ((parContinent.get(k) ?? 0) < PLANCHER_CONTINENT) {
      const entre = ordre.find((c) => !pris.has(c.id) && !optionnelle(c.id) && pool.get(c.id).continent === k && place(c.id));
      if (!entre) {
        fautes.push(`${k} : moins de ${PLANCHER_CONTINENT} villes au vivier sous les plafonds`);
        break;
      }
      const sort = [...ordre]
        .reverse()
        .find((c) => pris.has(c.id) && !ajouts.has(c.id) && !optionnelle(c.id) && (parContinent.get(pool.get(c.id).continent) ?? 0) > PLANCHER_CONTINENT);
      if (sort) {
        lacher(sort.id);
        pool.get(sort.id).sortiePourPlancher = k;
      }
      prendre(entre.id);
      pool.get(entre.id).plancher = true;
    }
  }
  // Le paquet optionnel (D622 a : « Taipei et Pristina avec le paquet optionnel ») : la
  // capitale d'une de ses entités entre avec lui, comme les capitales de l'exercice des
  // capitales ; une autre de ses villes, si son rang passe la coupe du rang.
  for (const c of ordre) {
    if (!optionnelle(c.id)) continue;
    if (capitales.get(c.id) === pool.get(c.id).entite) pool.get(c.id).capitalePaquet = true;
    else if (position.get(c.id) > coupe) continue;
    prendre(c.id);
  }

  const liste = [...pris].sort((a, b) => position.get(a) - position.get(b));

  // Noms : la capitale garde le sien (capitales.fr.json), sinon la table, sinon Wikidata.
  const noms = new Map();
  const alias = new Map();
  const nomsMain = new Map(sansNotes(d.main.noms));
  const aliasMain = new Map(sansNotes(d.main.alias));
  for (const q of liste) {
    const n = nomsMain.get(q)?.nom ?? d.capitalesFr.noms[q] ?? villes[q].fr;
    if (!n) fautes.push(`${q} : aucun nom français (ajouter une ligne à noms)`);
    if (nomsMain.has(q) && nomsMain.get(q).nom === (d.capitalesFr.noms[q] ?? villes[q].fr)) fautes.push(`noms : ${q} « ${n} » est déjà son nom, ligne inutile`);
    noms.set(q, n ?? q);
    const a = [...new Set([...(d.capitalesFr.alias[q] ?? []), ...(aliasMain.get(q)?.alias ?? [])])].sort((x, y) => x.localeCompare(y, 'fr'));
    if (a.length) alias.set(q, a);
  }
  for (const [s, m] of [['noms', nomsMain], ['alias', aliasMain]]) for (const [q] of m) if (!pris.has(q)) fautes.push(`${CHEMINS.main}, ${s} : ${q} n'est pas retenue`);
  const parNom = new Map();
  for (const q of liste) {
    const k = normaliser(noms.get(q));
    if (parNom.has(k)) fautes.push(`homonymes : ${noms.get(q)} (${q}) et ${parNom.get(k)} ; donner un autre nom à l'une (noms)`);
    parNom.set(k, q);
  }
  for (const [q, a] of alias) {
    for (const x of a) {
      const k = normaliser(x);
      if (parNom.has(k)) fautes.push(`alias « ${x} » de ${noms.get(q)} (${q}) : ${parNom.get(k) === q ? 'son propre nom' : `nom de ${noms.get(parNom.get(k))}`}`);
    }
  }

  // Le rattachement des villes retenues, confronté à P17 et à la table (D622 a).
  for (const q of liste) {
    const p = pool.get(q);
    const v = villes[q];
    const item = d.itemsEntites[p.entite];
    const t = table.get(q);
    const horsPays = p.statut !== 'jouable' || p.zone !== null;
    if (horsPays && !t) fautes.push(`${q} (${noms.get(q)}) : ${p.statut !== 'jouable' ? `dans ${p.entite} (${p.statut})` : `dans la zone ${p.zone}`}, absente de ${CHEMINS.contestees}`);
    if (!t && !v.p17.includes(item)) fautes.push(`${q} (${noms.get(q)}) : rattachée à ${p.entite} (${item}), P17 dit ${v.p17.join(', ') || 'rien'} ; ligne de ${CHEMINS.contestees} ou retrait`);
    if (t) {
      if (!t.affiche || !t.raison) fautes.push(`${CHEMINS.contestees} : ${q} sans affiche ou sans raison`);
      if (t.entite !== p.entite || (t.zone ?? null) !== p.zone) fautes.push(`${CHEMINS.contestees} : ${q}, la table dit ${t.entite}/${t.zone ?? '—'}, le tracé ${p.entite}/${p.zone ?? '—'}`);
      if ((t.paquet === 'optionnel') !== (p.statut === 'optionnel')) fautes.push(`${CHEMINS.contestees} : ${q}, paquet ${t.paquet ?? '—'} pour une ville de ${p.entite} (${p.statut})`);
      if (!horsPays) notes.push(`${CHEMINS.contestees} : ${q} (${noms.get(q)}) dans le tracé de ${p.entite}, hors de toute zone : dans la table par choix (${t.raison.slice(0, 60)}…)`);
    }
  }
  for (const [q] of table) if (!pris.has(q)) fautes.push(`${CHEMINS.contestees} : ${q} (${villes[q]?.fr ?? '?'}) n'est pas retenue, ligne à retirer`);
  for (const q of liste) if (pool.get(q).km > 0) notes.push(`${noms.get(q)} : hors du tracé, à ${pool.get(q).km.toFixed(1)} km de ${pool.get(q).entite}`);

  // Les points servis, à 3 décimales : deux villes au même point se verraient mal.
  const points = new Map();
  for (const q of liste) {
    const k = `${arrondi(villes[q].lon, 3)},${arrondi(villes[q].lat, 3)}`;
    if (points.has(k)) fautes.push(`${q} et ${points.get(k)} au même point (${k})`);
    points.set(k, q);
  }

  // Sous la coupe, par continent : les suivantes du rang, avec ce qui les a laissées dehors.
  const sous = {};
  for (const k of CONTINENTS) {
    sous[k] = ordre
      .filter((c) => !pris.has(c.id) && pool.get(c.id).continent === k)
      .slice(0, SOUS_LA_COUPE)
      .map((c) => {
        const p = pool.get(c.id);
        const plein = !dansTable(c.id) && (parPays.get(p.entite) ?? 0) >= PLAFOND_PAYS;
        return { q: c.id, pourquoi: p.statut === 'optionnel' ? 'paquet optionnel, sous la coupe' : p.sortiePourPlancher ? `sortie pour le plancher (${NOMS_CONTINENTS[p.sortiePourPlancher]})` : plein ? `${p.entite} a ses ${PLAFOND_PAYS} villes` : 'rang' };
      });
  }

  const n = (k) => liste.filter((q) => pool.get(q).continent === k && !optionnelle(q)).length;
  notes.push(
    `${liste.length} villes (${nombre()} hors paquet optionnel) : ${CONTINENTS.map((k) => `${NOMS_CONTINENTS[k]} ${n(k)}`).join(', ')} ; ` +
      `${[...parPays].filter(([, x]) => x === PLAFOND_PAYS).length} pays au plafond, ${table.size} villes de la table ; vivier ${ordre.length}`,
  );
  return { liste, sous, pool, noms, alias, table, capitales, territoires, parPays, coupe, ordre, fautes, notes };
}

/** Les deux fichiers servis : une entrée par ligne, dans l'ordre du rang ; les noms par Qid. */
export function textes(r, villes) {
  const lignes = r.liste.map((q, i) => {
    const p = r.pool.get(q);
    return JSON.stringify({ q, lon: arrondi(villes[q].lon, 3), lat: arrondi(villes[q].lat, 3), pays: p.entite, rang: i + 1, ...(r.table.has(q) ? { x: 1 } : {}) });
  });
  const tri = (m) => [...m].sort(([a], [b]) => parQ(a, b));
  const objet = (paires) => `{\n${paires.map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}`;
  return {
    'villes.json': `[\n${lignes.join(',\n')}\n]\n`,
    'villes.fr.json':
      `{\n"noms":${objet(tri(r.noms))},\n"alias":${objet(tri(r.alias))},\n` +
      `"rattachements":${objet(tri(new Map([...r.table].filter(([q]) => r.liste.includes(q)).map(([q, t]) => [q, t.affiche]))))}\n}\n`,
  };
}

const entier = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const demi = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));

/**
 * Les paires de villes retenues à moins de PROCHES_KM l'une de l'autre (D610 : le juste est la
 * ville la plus proche du doigt), de la plus proche à la moins proche.
 */
export function paires(liste, villes) {
  const res = [];
  for (let i = 0; i < liste.length; i++)
    for (let j = i + 1; j < liste.length; j++) {
      const [a, b] = [villes[liste[i]], villes[liste[j]]];
      const km = geoDistance([a.lon, a.lat], [b.lon, b.lat]) * R_KM;
      if (km < PROCHES_KM) res.push([liste[i], liste[j], km]);
    }
  return res.sort((x, y) => x[2] - y[2]);
}

/** La fiche de relecture (docs/relectures/villes.md) : les questions, puis les tableaux. */
export function relecture(r, d) {
  const villes = d.extrait.villes;
  const nomPays = (id) => d.nomsPays[id] ?? id;
  const ratt = (q) => (r.table.has(q) ? `${r.table.get(q).affiche} *` : nomPays(r.pool.get(q).entite));
  const nom = (q) => r.noms.get(q) ?? villes[q].fr ?? q;
  const hab = (q) => {
    const h = habitants(villes[q].h);
    return h ? `${entier(h.v)}${h.annee ? ` (${h.annee})` : ''}` : '—';
  };
  const cap = (q) => (r.capitales.has(q) ? (r.capitales.get(q) === r.pool.get(q).entite ? 'capitale' : `capitale (${r.capitales.get(q)})`) : r.territoires.has(q) ? 'capitale du territoire' : '');
  const mesure = (q) => `${demi(r.pool.get(q).combine)} | ${r.pool.get(q).place} | ${villes[q].wikipedias} | ${entier(villes[q].vues_fr ?? 0)}`;
  const nombre = r.liste.filter((q) => r.pool.get(q).statut !== 'optionnel').length;
  const parK = (k) => r.liste.filter((q) => r.pool.get(q).continent === k);
  const pleins = [...r.parPays].filter(([, x]) => x === PLAFOND_PAYS).map(([id]) => id).sort((a, b) => nomPays(a).localeCompare(nomPays(b), 'fr'));
  const proches = paires(r.liste, villes);
  const nCap = r.liste.filter((q) => r.capitales.has(q)).length;
  const nTer = r.liste.filter((q) => r.territoires.has(q)).length;
  const plancher = r.liste.filter((q) => r.pool.get(q).plancher);
  const sorties = [...r.pool.values()].filter((p) => p.sortiePourPlancher && !r.liste.includes(p.q));
  const ajouts = sansNotes(d.main.ajouts);
  const retraits = sansNotes(d.main.retraits);
  const capitalesHors = d.capitales.filter((l) => d.pays.find((p) => p.id === l.pays)?.statut === 'jouable').filter((l) => !l.c.some((c) => r.liste.includes(c.q)));
  const L = [
    '# Villes du J4 : la liste à relire avant les épreuves',
    '',
    `*Écrit par \`npm run geodata -- --seulement villes\` (\`geodata/villes.mjs\`) avec \`public/geo/villes.json\` et \`villes.fr.json\` : ne pas éditer ce fichier, il est refait à chaque passage. Ticket #6, lot 4a ; étude \`docs/etudes/2026-11-25-j4-conception.md\`, § 4.1 et § 4.6 (D608, D622 a ; S604). Extrait de Wikidata du ${d.extrait.date}, vues de la Wikipédia en français du ${d.extrait.vues.du} au ${d.extrait.vues.au}.*`,
    '',
    `Rien n'est visible dans l'appli : les deux fichiers ne sont lus par aucun écran avant le lot 4b (exercices, carte de la mémoire, recherche). Ce qu'on te demande : **relire la liste** (D608 : « liste montrée avant les épreuves ») et trancher les questions ci-dessous ; un échange se fait dans \`geodata/villes-main.json\` (ajouts, retraits, une raison par ligne), puis le build refait la liste et cette fiche.`,
    '',
    `**La règle (D608 a, que tu as retenue).** Le vivier : les lieux habités de Wikidata d'au moins ${entier(d.extrait.vivier.habitants)} habitants et ${d.extrait.vivier.wikipedias} Wikipédias, plus toutes les capitales des pays et des territoires (${r.ordre.length} villes rattachées). Chacune a un **rang combiné**, celui du quiz (D48 b) : la moyenne de son rang par nombre de Wikipédias et de son rang par vues de la Wikipédia en français sur 12 mois. On prend les ${CIBLE} premières, **au plus ${PLAFOND_PAYS} par pays**, puis chaque continent est porté à **${PLANCHER_CONTINENT} villes au moins** (la suivante du continent entre, la moins connue d'un continent qui en a plus sort). Le pays et le continent sont ceux du **rattachement calculé** (D622 a) : l'entité de la carte dont le tracé de fait contient le point (ou à moins de ${COTE_KM} km de sa côte) ; le pays de Wikidata (P17) ne sert qu'à vérifier. Les villes de Taïwan et du Kosovo suivent le paquet optionnel, en plus des ${CIBLE} : leur capitale toujours (D622 a nomme Taipei et Pristina), une autre si son rang passe la coupe du rang (place ${r.coupe + 1}, la moins connue des villes prises par le rang, avant les planchers).`,
    '',
    `**Le résultat.** ${nombre} villes${r.liste.length > nombre ? ` (et ${r.liste.length - nombre} du paquet optionnel)` : ''}, dont ${nCap} capitales de pays et ${nTer} capitales de territoires : ${CONTINENTS.map((k) => `${NOMS_CONTINENTS[k]} ${parK(k).filter((q) => r.pool.get(q).statut !== 'optionnel').length}`).join(', ')}. ${pleins.length} pays ont leurs ${PLAFOND_PAYS} villes (${pleins.map(nomPays).join(', ')}). ${plancher.length ? `Le plancher a fait entrer ${plancher.map(nom).join(', ')}${sorties.length ? `, et sortir ${sorties.map((p) => nom(p.q)).join(', ')}` : ''}.` : 'Le plancher n\'a rien changé : chaque continent a ses 10 villes par le rang seul.'}`,
    '',
    '## Ce que tu as à trancher',
    '',
    ...QUESTIONS(r, d, { nom, nomPays, proches, capitalesHors, pleins }),
    '',
    '## Comment corriger',
    '',
    `- Une ville en plus ou en moins : \`geodata/villes-main.json\`, \`ajouts\` ou \`retraits\` (Qid, nom, raison), puis \`npm run wikidata -- --villes\` pour un ajout hors du vivier, et \`npm run geodata -- --seulement villes\`. Un ajout prend la place de la moins connue ; il compte dans les ${PLAFOND_PAYS} de son pays.`,
    '- Un nom ou un alias : `noms`, `alias` de la même table (une capitale garde le nom de `public/geo/capitales.fr.json`, qu\'on corrige dans `geodata/capitales-main.json`).',
    `- Le texte d'une ville contestée : \`geodata/villes-contestees.json\` (\`affiche\`, \`raison\`).`,
    `- Un nouvel extrait (des vues plus récentes) : \`npm run wikidata -- --villes --frais\`, qui vide le cache \`geodata/raw/wikidata-villes/\` (≈ 70 min de vues) ; sans \`--frais\`, l'extrait est refait depuis le cache, à la même date.`,
    `- Les nombres de la règle : \`CIBLE\`, \`PLAFOND_PAYS\`, \`PLANCHER_CONTINENT\` de \`geodata/villes.mjs\` ; la liste figée de \`tests/donnees-villes.test.ts\` est à refaire avec (elle fait échouer la CI tant que la nouvelle liste n'est pas relue).`,
    '',
    `Colonnes : **combiné**, le rang combiné (moyenne des deux rangs ; plus petit = plus connu) ; **place**, la place dans le vivier par ce rang ; **Wikipédias**, le nombre d'articles ; **vues**, celles de l'article de la Wikipédia en français sur 12 mois. **Rattachement** : le nom du pays de la carte ; un * marque le texte d'une ville de la table des contestées (tableau 4), affiché à la place. **Habitants** : la déclaration la plus récente du meilleur rang de Wikidata, et son année (la ville, ou la commune, ou la municipalité selon l'item : Chongqing compte toute sa municipalité).`,
  ];
  let num = 0;
  L.push('', `## 1. Les ${r.liste.length} villes, par continent`);
  for (const k of CONTINENTS) {
    const l = parK(k);
    L.push('', `### ${NOMS_CONTINENTS[k]} (${l.length})`, '', '| Rang | Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues |', '|---|---|---|---|---|---|---|---|---|');
    for (const q of l) L.push(`| ${r.liste.indexOf(q) + 1} | ${nom(q)}${r.pool.get(q).plancher ? ' (plancher)' : ''}${d.main.ajouts?.[q] ? ' (ajout)' : ''}${r.pool.get(q).statut === 'optionnel' ? ' (paquet optionnel)' : ''} | ${ratt(q)} | ${hab(q)} | ${cap(q)} | ${mesure(q)} |`);
  }
  num = 2;
  L.push('', `## ${num}. Juste sous la coupe (${SOUS_LA_COUPE} par continent, pour échanger)`, '', 'Les suivantes du rang combiné dans chaque continent, avec ce qui les laisse dehors : « rang » (la coupe), le plafond de leur pays, ou le plancher d\'un autre continent.');
  for (const k of CONTINENTS) {
    L.push('', `### ${NOMS_CONTINENTS[k]}`, '', '| Ville | Rattachement | Habitants | Capitale | Combiné | Place | Wikipédias | Vues | Dehors par |', '|---|---|---|---|---|---|---|---|---|');
    for (const s of r.sous[k]) L.push(`| ${villes[s.q].fr ?? s.q} | ${nomPays(r.pool.get(s.q).entite)} | ${hab(s.q)} | ${cap(s.q)} | ${mesure(s.q)} | ${s.pourquoi} |`);
  }
  L.push('', '## 3. Les lignes de `geodata/villes-main.json`', '');
  if (!ajouts.length && !retraits.length) L.push('Aucun ajout ni retrait : la liste est celle de la règle seule.');
  else {
    L.push('| Ville | Qid | Ligne | Raison |', '|---|---|---|---|');
    for (const [q, l] of ajouts) L.push(`| ${l.nom ?? villes[q]?.fr ?? q} | ${q} | ajout | ${l.raison} |`);
    for (const [q, l] of retraits) L.push(`| ${l.nom ?? villes[q]?.fr ?? q} | ${q} | retrait | ${l.raison} |`);
  }
  const nl = [...sansNotes(d.main.noms), ...sansNotes(d.main.alias)];
  if (nl.length) {
    L.push('', '| Ville | Qid | Nom ou alias | Raison |', '|---|---|---|---|');
    for (const [q, l] of sansNotes(d.main.noms)) L.push(`| ${villes[q]?.fr ?? q} | ${q} | nom : ${l.nom} | ${l.raison} |`);
    for (const [q, l] of sansNotes(d.main.alias)) L.push(`| ${nom(q)} | ${q} | alias : ${l.alias.join(', ')} | ${l.raison} |`);
  }
  L.push(
    '',
    `## 4. La table des villes contestées (\`geodata/villes-contestees.json\`, D622 a)`,
    '',
    `Toute ville dont le point tombe dans une entité qui n'est pas un pays jouable (territoire, entité contestée, paquet optionnel) ou dans une zone hachurée y est, avec le texte affiché à la place du pays. Elle ne compte dans le plafond d'aucun pays, n'est leurre « du même pays » de personne, et forme ses grappes par voisinage seul. Les villes de Taïwan et du Kosovo suivent le paquet optionnel : hors de la liste tant qu'il est éteint.`,
    '',
    '| Ville | Tracé de fait | Zone hachurée | P17 (Wikidata) | Texte affiché | Raison |',
    '|---|---|---|---|---|---|',
  );
  for (const q of r.liste.filter((x) => r.table.has(x))) {
    const t = r.table.get(q);
    const p = r.pool.get(q);
    L.push(`| ${nom(q)}${t.paquet ? ' (paquet optionnel)' : ''} | ${nomPays(p.entite)} (${p.entite}) | ${p.zone ? `${nomPays(p.zone)} (${p.zone})` : '—'} | ${villes[q].p17.map((x) => d.libellesItems[x] ?? x).join(', ') || '—'} | « ${t.affiche} » | ${t.raison} |`);
  }
  L.push('', `## 5. Les villes retenues à moins de ${PROCHES_KM} km l'une de l'autre`, '', 'Au lot 4b, Trouver est juste si la ville demandée est à 100 km au plus du doigt **et** la plus proche du doigt parmi celles de la liste (D610) : entre deux villes si proches, il faut toucher du bon côté du milieu.', '', '| Ville | Ville | Distance |', '|---|---|---|');
  for (const [a, b, km] of proches) L.push(`| ${nom(a)} (${ratt(a)}) | ${nom(b)} (${ratt(b)}) | ${km.toFixed(0)} km |`);
  if (capitalesHors.length) {
    L.push('', `## 6. Les ${capitalesHors.length} capitales de pays jouables hors de la liste`, '', 'Pour information : la règle ne prend pas toutes les capitales (D608 les comprend dans le vivier, pas dans la liste).', '');
    L.push(capitalesHors.map((l) => `${d.capitalesFr.noms[l.c[0].q] ?? l.c[0].q} (${nomPays(l.pays)})`).sort((a, b) => a.localeCompare(b, 'fr')).join(', ') + '.');
  }
  const dehors = contesteesDehors(r);
  L.push('', `## 7. Les villes du vivier en zone contestée, restées dehors`, '', `Les candidates du § 4.6 de l'étude (« à confirmer sur la liste du lot 4a ») et les autres villes du vivier dont le point tombe dans une zone hachurée ou une entité contestée, que le rang laisse dehors (les capitales des territoires n'y sont pas : question 3). En faire entrer une demande un ajout (\`geodata/villes-main.json\`) **et** une ligne de la table des contestées, avec son texte affiché. ${CANDIDATES_ABSENTES.join(', ')} ne sont pas au vivier (sous ses seuils).`, '', '| Ville | Tracé de fait | Zone hachurée | P17 (Wikidata) | Texte du § 4.6 | Combiné | Place | Wikipédias | Vues |', '|---|---|---|---|---|---|---|---|---|');
  for (const p of dehors) L.push(`| ${villes[p.q].fr ?? p.q} | ${nomPays(p.entite)} (${p.entite}, ${p.statut}) | ${p.zone ? `${nomPays(p.zone)} (${p.zone})` : '—'} | ${villes[p.q].p17.map((x) => d.libellesItems[x] ?? x).join(', ') || '—'} | ${CANDIDATES_46[p.q] ? `« ${CANDIDATES_46[p.q]} »` : '—'} | ${mesure(p.q)} |`);
  return `${L.join('\n')}\n`;
}

/**
 * Les candidates contestées du § 4.6 de l'étude, avec le texte qu'il propose (Taipei et
 * Pristina, du paquet optionnel, sont dans la table).
 */
export const CANDIDATES_46 = {
  Q7525: "Crimée, tenue par la Russie, revendiquée par l'Ukraine",
  Q47837: 'Sahara occidental, statut contesté',
};
/** Les candidates du § 4.6 absentes du vivier. */
export const CANDIDATES_ABSENTES = ['Famagouste', 'Nicosie-Nord'];

/**
 * Les villes du vivier hors de la liste en zone hachurée ou dans une entité contestée (D622 a),
 * par rang ; les capitales des territoires, sans zone, n'y sont pas (question 3, tableau 6
 * de la fiche des territoires).
 */
export function contesteesDehors(r) {
  return [...r.pool.values()].filter((p) => p.entite && p.place && !r.liste.includes(p.q) && (p.zone !== null || p.statut === 'conteste')).sort((a, b) => a.place - b.place);
}

/** Les questions de la fiche, numérotées, chacune avec sa recommandation (écrites à la main, chiffres du build). */
function QUESTIONS(r, d, { nom, nomPays, proches, capitalesHors, pleins }) {
  const vu = (q) => entier(d.extrait.villes[q]?.vues_fr ?? 0);
  const table = r.liste.filter((q) => r.table.has(q));
  const terr = table.filter((q) => r.pool.get(q).statut === 'territoire');
  const contest = table.filter((q) => r.pool.get(q).statut !== 'territoire' && r.pool.get(q).statut !== 'optionnel');
  const opt = table.filter((q) => r.pool.get(q).statut === 'optionnel');
  const tres = proches.filter((p) => p[2] < 25);
  const dehors = contesteesDehors(r);
  return [
    `1. **La liste (D608).** ${r.liste.length} villes au tableau 1, et les ${SOUS_LA_COUPE} suivantes de chaque continent au tableau 2. Faut-il en échanger (une ville du tableau 2 pour une du tableau 1, du même continent) ? Recommandation : **la garder telle quelle** pour la première version, sauf une ville qui te paraît inconnue d'un Français moyen ; le niveau facile du quiz (lot 4b) prendra de toute façon les plus connues.`,
    `2. **Les plafonds et les planchers.** ${pleins.length} pays sont au plafond de ${PLAFOND_PAYS} (${pleins.map(nomPays).join(', ')}) ; ${PLANCHER_CONTINENT} par continent. Recommandation : **les garder** (D608) ; ils évitent une liste faite de villes chinoises, américaines et indiennes que personne ne place.`,
    `3. **Les villes des territoires (${terr.length} : ${terr.map(nom).join(', ') || 'aucune'}).** Elles sont dans la table des contestées, comme le demande D622 a pour toute ville hors d'un pays jouable : hors du plafond de leur souverain (Hong Kong ne compte pas dans les ${PLAFOND_PAYS} de la Chine), affichées avec le statut de la fiche du lieu. Recommandation : **d'accord**, c'est la règle de la fiche d'un lieu.`,
    `4. **Les villes contestées (${contest.length} : ${contest.map(nom).join(', ') || 'aucune'}${opt.length ? ` ; paquet optionnel : ${opt.map(nom).join(', ')}` : ''}).** Leur texte affiché est au tableau 4. Te va-t-il, ville par ville ? Recommandation : **les textes proposés**, calqués sur ceux des fiches des zones (qui tient, qui revendique), sans rien de plus.`,
    `5. **Les villes très proches (${tres.length} paires à moins de 25 km${tres.length ? ` : ${tres.map(([a, b, km]) => `${nom(a)} et ${nom(b)}, ${km.toFixed(0)} km`).join(' ; ')}` : ''}).** Au lot 4b, toucher l'une près de l'autre serait faux (D610). Recommandation : ${tres.length ? '**garder les deux** quand elles sont connues toutes deux (on apprend justement à les distinguer), et retirer la moins connue sinon ; à toi de dire lesquelles' : '**rien à faire**'}.`,
    `6. **Les capitales hors de la liste (${capitalesHors.length}, tableau 6).** La règle prend les capitales au vivier, pas d'office dans la liste ; les plus connues de celles qui restent dehors : ${capitalesHors.map((l) => l.c.find((c) => c.p) ?? l.c[0]).filter((c) => r.pool.has(c.q) && r.pool.get(c.q).place).sort((a, b) => r.pool.get(a.q).place - r.pool.get(b.q).place).slice(0, 8).map((c) => `${d.capitalesFr.noms[c.q]} (place ${r.pool.get(c.q).place})`).join(', ')}. Recommandation : **ne pas forcer les capitales** (l'exercice des capitales existe déjà) ; un ajout à la main pour une capitale que tu veux voir.`,
    `7. **Les villes-États et les items qui sont un pays ou un territoire** (${['Q334', 'Q235', 'Q8646', 'Q14773', 'Q1410'].filter((q) => r.liste.includes(q)).map(nom).join(', ') || 'aucune dans la liste'}). Leur rang est celui de l'article du pays ou du territoire, très lu : Monaco est 2e, Singapour 3e. La Cité du Vatican est retirée (tableau 3 : son point est dans Rome). Recommandation : **les garder** : ce sont des villes qu'on place, et leur rang au quiz facile est juste.`,
    `8. **Les noms.** Une capitale garde son nom de l'exercice des capitales ; les autres prennent le libellé français de Wikidata, sauf une ligne de \`noms\`. Les alias (tableau 3) sont ceux de la recherche (Mumbai pour Bombay). En vois-tu un faux ou un manquant ? Recommandation : **ceux proposés**.`,
    `9. **La part de l'Europe (${r.liste.filter((q) => r.pool.get(q).continent === 'Europe' && r.pool.get(q).statut !== 'optionnel').length} villes sur ${r.liste.filter((q) => r.pool.get(q).statut !== 'optionnel').length}).** Les vues de la Wikipédia en français tirent vers l'Europe, la France et l'Afrique francophone (vues sur 12 mois : Bamako ${vu('Q3703')}, Lagos ${vu('Q8673')} ; Ouagadougou ${vu('Q3777')}, Nairobi ${vu('Q3870')}). C'est le public de l'appli ; un plancher plus haut (15 par continent) donnerait plus d'Amérique du Sud et d'Océanie. Recommandation : **garder 10** : les villes que l'Océanie ou l'Amérique du Sud gagneraient (tableau 2) sont peu connues d'un Français.`,
    `10. **Les villes contestées restées dehors (${dehors.length}, tableau 7 ; les mieux classées : ${dehors.slice(0, 5).map((p) => `${d.extrait.villes[p.q].fr} (place ${p.place})`).join(', ')}).** Le § 4.6 proposait Sébastopol et Laâyoune ; le rang les laisse dehors. En faire entrer une, avec son texte affiché ? Recommandation : **non pour la première version** ; Sébastopol seulement si tu le veux, avec le texte du § 4.6 (« Crimée, tenue par la Russie, revendiquée par l'Ukraine »).`,
  ];
}

/**
 * Construit les fichiers servis et la fiche de relecture. racine : la racine du dépôt. Rend
 * { fichiers: {nom: texte}, relectures: [{chemin, texte}], sources, entrees, notes } :
 * sources et entrees vont dans public/geo/sources.json (fusionnerPartie d'outils.mjs).
 */
export async function construireVilles(racine) {
  const { d, bruts } = await lireDonnees(racine);
  const extrait = d.extrait;
  const fautes = [];
  if (extrait.requetes_sha256 !== sha256(bruts.requetes)) fautes.push(`${CHEMINS.requetes} a changé depuis l'extrait du ${extrait.extrait_le} : relancer npm run wikidata -- --villes`);
  const r = calculer(d);
  fautes.push(...r.fautes);
  if (fautes.length) throw new Error(`villes :\n  ${fautes.join('\n  ')}`);
  const source = {
    nom: 'Wikidata, villes du J4 : lieux habités, coordonnées (P625), habitants (P1082, P585), pays (P17, pour vérifier) et notoriété (nombre de Wikipédias, vues de la Wikipédia en français)',
    url: URL_SOURCE,
    version: `extrait du ${extrait.extrait_le} (SPARQL), API du ${extrait.api_le}, vues du ${extrait.vues.du} au ${extrait.vues.au}`,
    licence: 'CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/), aucune mention obligatoire : citée par courtoisie',
    telecharge_le: extrait.date,
    requetes: { chemin: CHEMINS.requetes, sha256: sha256(bruts.requetes) },
    fichiers: [{ chemin: CHEMINS.extrait, sha256: sha256(bruts.extrait) }],
  };
  return {
    fichiers: textes(r, extrait.villes),
    relectures: [{ chemin: CHEMINS.relecture, texte: relecture(r, d) }],
    sources: [source],
    entrees: { [CHEMINS.script]: sha256(bruts.script), [CHEMINS.main]: sha256(bruts.main), [CHEMINS.contestees]: sha256(bruts.contestees) },
    notes: r.notes,
  };
}

/**
 * Les données de calculer() lues sur le disque (racine : la racine du dépôt), et les octets
 * bruts des fichiers de CHEMINS (pour les empreintes). Les tests s'en servent pour rejouer
 * calculer() sur des tables modifiées.
 */
export async function lireDonnees(racine) {
  const lire = (c) => readFile(join(racine, c));
  const json = async (c) => JSON.parse((await lire(c)).toString('utf8'));
  const bruts = Object.fromEntries(await Promise.all(Object.entries(CHEMINS).filter(([k]) => k !== 'relecture').map(async ([k, c]) => [k, await lire(c)])));
  const lu = (k) => JSON.parse(bruts[k].toString('utf8'));
  const extrait = lu('extrait');
  const pays = await json('public/geo/pays.json');
  const capitalesExtrait = await json('geodata/wikidata/capitales.json');
  const capitalesMain = await json('geodata/capitales-main.json');
  const fichesMain = await json('geodata/fiches-main.json');
  const itemsEntites = {};
  for (const p of pays) {
    const parCode = capitalesExtrait.items_par_code[p.id] ?? [];
    itemsEntites[p.id] = capitalesMain.items_pays?.[p.id]?.q ?? fichesMain.qid?.[p.id]?.q ?? (parCode.length === 1 ? parCode[0] : null);
  }
  const libellesItems = {};
  for (const [q, e] of Object.entries(capitalesExtrait.pays)) libellesItems[q] = e.fr;
  // Les items des territoires et des zones (P17 d'une ville de territoire : Nuuk, le Groenland).
  for (const [q, e] of Object.entries((await json('geodata/wikidata/fiches.json')).lieux)) if (e.fr) libellesItems[q] ??= e.fr;
  const d = {
    extrait,
    main: lu('main'),
    contestees: lu('contestees'),
    pays,
    topo: await json('public/geo/monde.topo.json'),
    capitales: await json('public/geo/capitales.json'),
    capitalesFr: await json('public/geo/capitales.fr.json'),
    nomsPays: await json('public/geo/noms.fr.json'),
    itemsEntites,
    libellesItems,
  };
  return { d, bruts };
}
