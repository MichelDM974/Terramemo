import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireQuestions, lireChoix, SUJETS_DIRECT, tirerChoix, type Choix } from '../src/direct/choix';
import { lireCapitales } from '../src/map/capitales';
import { lireDrapeaux } from '../src/map/drapeaux';
import { assemblerInfos } from '../src/map/mers';
import type { Pays } from '../src/map/types';
import { lireVilles } from '../src/map/villes';
import { lireNotoriete, lireProches } from '../src/quiz/donnees';
import { generateurs } from '../src/quiz/generateurs';
import { graine } from '../src/quiz/hasard';
import { DIFFICULTES } from '../src/quiz/types';
import { lireSilhouettes, prochesDe } from '../src/vues/silhouettes';

// Le tirage d'une partie en direct (#9) sur les vraies données servies, et la
// lecture des questions écrites par l'appareil de l'hôte.

const lire = (f: string) => JSON.parse(readFileSync(`public/geo/${f}`, 'utf8'));
const pays: Pays[] = lire('pays.json');
const infos = assemblerInfos({ mers: readFileSync('public/geo/mers.json', 'utf8'), fr: readFileSync('public/geo/mers.fr.json', 'utf8') });
const villes = lireVilles(lire('villes.json'), lire('villes.fr.json'));
const GENS = generateurs({
  pays,
  noms: lire('noms.fr.json'),
  notoriete: lireNotoriete(lire('notoriete.json')),
  capitales: lireCapitales(lire('capitales.json'), lire('capitales.fr.json')),
  drapeaux: lireDrapeaux(lire('drapeaux.json')),
  proches: lireProches(lire('drapeaux-proches.json')),
  silhouettes: prochesDe(lireSilhouettes(lire('silhouettes.json'))),
  villes,
  mers: infos.zones,
  nomsMers: infos.noms,
});
const continents = new Map<string, string>([...pays.map((p) => [p.id, p.continent] as const), ...villes.map((v) => [v.id, v.continent] as const)]);
const continentDe = (id: string) => continents.get(id);
const ZONES = ['tous', ...new Set(pays.filter((p) => p.statut === 'jouable').map((p) => p.continent))];
const base: Choix = { sujet: 'tout', zone: 'tous', difficulte: 'facile', n: 10 };

describe('tirage du direct', () => {
  it('les six sujets ont leur générateur', () => expect(GENS.map((g) => g.sujet)).toEqual(SUJETS_DIRECT));

  it('chaque sujet, zone, difficulté et nombre : au moins 5 questions, dans la zone, jamais deux fois un lieu', () => {
    for (const sujet of ['tout', ...SUJETS_DIRECT] as const)
      for (const zone of sujet === 'mers' ? ['tous'] : ZONES)
        for (const difficulte of DIFFICULTES)
          for (const n of [10, 20] as const) {
            const q = tirerChoix(GENS, { sujet, zone, difficulte, n }, continentDe, graine(7));
            const cas = `${sujet} ${zone} ${difficulte} ${n}`;
            expect(q.length, cas).toBeGreaterThanOrEqual(5);
            expect(q.length, cas).toBeLessThanOrEqual(n);
            if (zone === 'tous') expect(q.length, cas).toBe(n);
            if (sujet === 'tout') expect(q.some((x) => x.sujet === 'silhouettes'), cas).toBe(false);
            if (sujet !== 'tout') expect(q.every((x) => x.sujet === sujet), cas).toBe(true);
            if (zone !== 'tous') expect(q.every((x) => continentDe(x.cible) === zone), cas).toBe(true);
            expect(new Set(q.map((x) => x.cible)).size, cas).toBe(q.length);
          }
  });

  it('une ville dont le pays suffit (au moyen) l’est encore une fois lue par les autres appareils', () => {
    const q = tirerChoix(GENS, { ...base, sujet: 'villes', difficulte: 'moyen' }, continentDe, graine(3));
    expect(q.filter((x) => x.auPays).length).toBe(5);
    expect(lireQuestions(JSON.stringify(q), () => true)!.map((x) => x.auPays)).toEqual(q.map((x) => x.auPays));
  });

  it('les formes gardent la proportion de la difficulté : 5 sur 10 au moyen, 10 sur 10 au facile', () => {
    const qcm = (difficulte: Choix['difficulte']) => tirerChoix(GENS, { ...base, difficulte }, continentDe, graine(3)).filter((q) => q.forme === 'qcm').length;
    expect(qcm('facile')).toBe(10);
    expect(qcm('moyen')).toBe(5);
    expect(qcm('expert')).toBe(4);
  });
});

describe('ce qui vient du réseau', () => {
  const connus = new Map(GENS.map((g) => [g.sujet, new Set(g.lieux(3))]));
  const connu = (s: string, id: string) => connus.get(s as 'pays')?.has(id) ?? false;

  it('les questions font l’aller-retour, sans leurs entités', () => {
    const q = tirerChoix(GENS, { ...base, difficulte: 'moyen', n: 20 }, continentDe, graine(5));
    const lues = lireQuestions(JSON.stringify(q), connu)!;
    expect(lues).toEqual(q.map((x) => ({ ...x, entites: [x.cible] })));
  });

  it('refuse un lieu inconnu, un sujet inconnu, un choix sans la bonne réponse, un délai absurde, du bruit', () => {
    const q = { sujet: 'pays', forme: 'qcm', cible: 'FRA', choix: ['FRA', 'ESP'], delai_ms: 10_000 };
    const lu = (x: unknown) => lireQuestions(JSON.stringify(x), connu);
    expect(lu([q])).toHaveLength(1);
    expect(lu([{ ...q, cible: 'XXX', choix: ['XXX', 'ESP'] }])).toBeNull();
    expect(lu([{ ...q, sujet: 'fleuves' }])).toBeNull();
    expect(lu([{ ...q, choix: ['ITA', 'ESP'] }])).toBeNull();
    expect(lu([{ ...q, delai_ms: 1e9 }])).toBeNull();
    expect(lu([])).toBeNull();
    expect(lu(Array(21).fill(q))).toBeNull();
    expect(lireQuestions('{', connu)).toBeNull();
    expect(lireQuestions(undefined, connu)).toBeNull();
  });

  it('un choix mal formé est refusé ; les mers reviennent au monde', () => {
    expect(lireChoix(base)).toEqual(base);
    expect(lireChoix({ ...base, sujet: 'mers', zone: 'Africa' })?.zone).toBe('tous');
    for (const x of [null, 3, {}, { ...base, n: 12 }, { ...base, sujet: 'x' }, { ...base, difficulte: 'x' }]) expect(lireChoix(x)).toBeNull();
  });
});
