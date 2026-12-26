// Lectures Firestore du 🏆 à son ouverture (ticket #38, 15/12/2026) : toutes
// mes places d'une seule requête de groupe de collections (toutesMesPlaces),
// une lecture par place trouvée, plus 3 par place pour le rang, quel que soit
// le nombre d'épreuves ; avant, une lecture par épreuve demandée (D52 b et
// son bouton « Chercher mes places »). Firestore est remplacé par un
// compteur : rien ne part sur le réseau.
import { describe, expect, it, vi } from 'vitest';
import { epreuvesDuGeneral, idEpreuve } from '../src/epreuve/chrono';

/** Les places en ligne du pseudo « michel » : chemin de la collection → place. */
const places = new Map<string, Record<string, unknown>>();
let lectures = 0;
/** Les collections lues par getDoc, dans l'ordre. */
const lus: string[] = [];
/** Les champs filtrés (where) et triés (orderBy) par les requêtes : ni l'un ni l'autre ne touche plus aux questions. */
const champs: string[] = [];
const fs = {
  collection: (_db: unknown, ...segments: string[]) => segments.join('/'),
  doc: (col: string, id: string) => ({ col, id }),
  query: (col: string) => col,
  where: (champ: string) => void champs.push(`where ${champ}`),
  orderBy: (champ: string) => void champs.push(`orderBy ${champ}`),
  limit: () => null,
  collectionGroup: (_db: unknown, id: string) => `groupe:${id}`,
  // La requête de groupe : chaque place en ligne (une lecture chacune, une au moins) ; les autres requêtes, vides.
  getDocs: async (q: string) => {
    if (q !== 'groupe:scores') return { docs: [] };
    const docs = [...places].map(([c, d]) => ({ id: 'michel', ref: { path: `${c}/michel` }, data: () => d }));
    lectures += Math.max(1, docs.length);
    return { docs };
  },
  getDoc: async (ref: { col: string; id: string }) => {
    lectures++;
    lus.push(ref.col);
    const p = places.get(ref.col);
    return { id: ref.id, exists: () => !!p, data: () => p ?? {} };
  },
  getCount: async () => {
    lectures++;
    return { data: () => ({ count: 3 }) };
  },
};
vi.mock('../src/sync/firebase', () => ({
  charger: async () => ({ db: 'db', m: { fs } }),
  compte: async () => 'uid',
}));

const { GENERAL, lireTableau, toutesMesPlaces, placesDuPseudo } = await import('../src/epreuve/classement');

const col = (e: string) => `classements/${e}/periodes/toujours/scores`;

describe('lectures à l’ouverture du 🏆 (ticket #38)', () => {
  it('un joueur classé dans 5 classements : une requête, 5 lectures plus 3 par place, quel que soit le nombre d’épreuves ; une place hors des classements écartée', async () => {
    const AFR = idEpreuve('Africa');
    const ILE = idEpreuve('reunion');
    const CAP = idEpreuve('Oceania', 'chrono', 'capitales');
    const DRA = idEpreuve('Europe', 'chrono', 'drapeaux');
    for (const e of [GENERAL, AFR, ILE, CAP, DRA]) places.set(col(e), { pseudo: 'Michel', points: 1, justes: 1, questions: 1, temps_ms: 1_000, bareme: 2, cle: 'michel', periode: 'toujours' });
    places.set('ailleurs/x/periodes/toujours/scores', { pseudo: 'Michel', points: 1, justes: 1, questions: 1, temps_ms: 1_000 });
    champs.length = 0;
    lectures = 0;
    const lues = await toutesMesPlaces('toujours', 'Michel');
    expect(lues.map((p) => p.epreuve)).toEqual([GENERAL, AFR, ILE, CAP, DRA]);
    expect(lues[1]).toMatchObject({ rang: 7, joueurs: 3 });
    // 6 documents rendus par la requête (l'intrus compris), puis 3 comptes par place.
    expect(lectures).toBe(6 + 3 * 5);
    expect(champs.slice(0, 2)).toEqual(['where cle', 'where periode']);
    places.clear();
  });

  it('aucune place : une seule lecture', async () => {
    lectures = 0;
    expect(await toutesMesPlaces('s2914', 'Michel')).toEqual([]);
    expect(lectures).toBe(1);
  });

  it('le général se lit dans les Chrono de tous les sujets, capitales, drapeaux, silhouettes, voisins, villes, habitants, superficies et mers compris : 57 lectures par période', async () => {
    expect(epreuvesDuGeneral()).toHaveLength(57);
    lectures = 0;
    lus.length = 0;
    await placesDuPseudo('toujours', 'Michel');
    expect(lectures).toBe(57);
    expect(lus).toEqual(epreuvesDuGeneral().map(col));
    expect(lus.filter((c) => /:(capitales|drapeaux):/.test(c))).toHaveLength(14);
    // Les mers (lot 3b) : une lecture de plus par période, leur Chrono ; les voisins, leurs 6.
    expect(lus.filter((c) => c.includes(':mers:'))).toEqual([col('chrono:mers:mers')]);
    expect(lus.filter((c) => c.includes(':voisins:'))).toHaveLength(6);
    // Les silhouettes (J4, lot 1) : leurs 7 ; les habitants et les superficies (lot 3) : leurs 7 chacun.
    expect(lus.filter((c) => c.includes(':silhouettes:'))).toHaveLength(7);
    expect(lus.filter((c) => /:(habitants|superficies):/.test(c))).toHaveLength(14);
    // Les villes (lot 4b) : leurs 7.
    expect(lus.filter((c) => c.includes(':villes:'))).toHaveLength(7);
  });

  // Barème 2 (décision « Barème et classements » du 12/11/2026, #30) : une
  // place écrite avant (bareme 1, ou sans barème) compte en justes, comme la
  // migration de l'outil du propriétaire la réécrira ; sinon ses ~1 000
  // points par juste fausseraient le général et paraîtraient imbattables.
  it('une place du barème 1 (bareme 1 ou absent) se lit à points = justes ; une du barème 2 telle quelle', async () => {
    const [AFR, ASI, EUR] = [idEpreuve('Africa'), idEpreuve('Asia'), idEpreuve('Europe')];
    places.set(col(AFR), { pseudo: 'Michel', points: 50_351, justes: 50, questions: 54, temps_ms: 300_000, bareme: 1 });
    places.set(col(ASI), { pseudo: 'Michel', points: 40_000, justes: 40, questions: 48, temps_ms: 250_000 });
    places.set(col(EUR), { pseudo: 'Michel', points: 30, justes: 30, questions: 44, temps_ms: 200_000, bareme: 2 });
    const lues = await placesDuPseudo('toujours', 'Michel');
    expect(Object.fromEntries(lues)).toEqual({
      [AFR]: { points: 50, justes: 50, questions: 54, temps_ms: 300_000 },
      [ASI]: { points: 40, justes: 40, questions: 48, temps_ms: 250_000 },
      [EUR]: { points: 30, justes: 30, questions: 44, temps_ms: 200_000 },
    });
    places.delete(col(ASI));
    places.delete(col(EUR));
    const [moi] = await toutesMesPlaces('toujours', 'Michel');
    expect(moi?.place).toMatchObject({ cle: 'michel', pseudo: 'Michel', points: 50, justes: 50 });
    places.clear();
  });

  it('le rang et le tableau se lisent aux points (les justes), puis au temps : plus rien aux questions (Minute retiré)', async () => {
    const AFR = idEpreuve('Africa');
    places.set(col(AFR), { pseudo: 'Michel', points: 50_351, justes: 50, questions: 54, temps_ms: 300_000, bareme: 1 });
    champs.length = 0;
    lectures = 0;
    // Hors des premiers (getDocs vide) : ma place, puis son rang en deux comptes, plus le nombre de joueurs.
    const t = await lireTableau(AFR, 'toujours', 'Michel');
    expect(t.moi).toMatchObject({ points: 50, justes: 50 });
    expect(t.rang).toBe(1 + 3 + 3);
    expect(champs).toEqual(['orderBy points', 'orderBy temps_ms', 'where points', 'where points', 'where temps_ms']);
    champs.length = 0;
    await toutesMesPlaces('toujours', 'Michel');
    expect(champs).toEqual(['where cle', 'where periode', 'where points', 'where points', 'where temps_ms']);
    places.clear();
  });
});
