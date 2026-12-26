// Les règles d'une salle en direct (database.rules.json, #9) sur l'émulateur
// Realtime Database : `npm run test:direct`, qui lance aussi, en parallèle et
// dans un autre espace, tests/direct-reseau.test.ts. Sans émulateur (npm
// test), sauté.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/database';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { CHOIX_DEFAUT } from '../src/direct/choix';

const hote = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const CODE = 'ABCDEFGH';
const S = `salles/${CODE}`;
const T = sdk.serverTimestamp();
const joueur = (nom: string, o = {}) => ({ nom, arrive: T, la: true, ...o });
const salle = (o = {}) => ({ v: 1, cree: T, hote: 'ana', etat: 'salon', choix: CHOIX_DEFAUT, joueurs: { ana: joueur('Ana') }, ...o });

describe.skipIf(!hote)('règles des salles en direct (émulateur)', () => {
  let env: RulesTestEnvironment;
  const db = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).database() as unknown as sdk.Database;
  const ecrire = (uid: string | null, chemin: string, v: unknown) => sdk.set(sdk.ref(db(uid), chemin), v);

  beforeAll(async () => {
    const [host, port] = (hote ?? '').split(':');
    env = await initializeTestEnvironment({ projectId: 'demo-terramemo-regles', database: { rules: readFileSync('database.rules.json', 'utf8'), host, port: Number(port) } });
  });
  afterAll(async () => env?.cleanup());
  beforeEach(async () => env.clearDatabase());

  describe('règles', () => {
    it('sans compte : rien ; avec : la salle dont on a le code, jamais la liste', async () => {
      await assertFails(ecrire(null, S, salle()));
      await assertSucceeds(ecrire('ana', S, salle()));
      await assertFails(sdk.get(sdk.ref(db(null), S)));
      await assertSucceeds(sdk.get(sdk.ref(db('bob'), S)));
      await assertFails(sdk.get(sdk.ref(db('bob'), 'salles')));
    });

    it('création : soi-même hôte, un code valable, rien d’inconnu ; pas deux fois', async () => {
      await assertFails(ecrire('bob', S, salle()));
      await assertFails(ecrire('ana', 'salles/ABCDEFG0', salle()));
      await assertFails(ecrire('ana', S, salle({ pirate: 1 })));
      await assertFails(ecrire('ana', S, salle({ cree: 1 })));
      await assertSucceeds(ecrire('ana', S, salle()));
      await assertFails(ecrire('bob', S, salle({ hote: 'bob', joueurs: { bob: joueur('Bob') } })));
    });

    it('chacun écrit sa ligne seulement ; l’hôte seul mène', async () => {
      await ecrire('ana', S, salle());
      await assertSucceeds(ecrire('bob', `${S}/joueurs/bob`, joueur('Bob')));
      await assertFails(ecrire('bob', `${S}/joueurs/ana/nom`, 'Nul'));
      await assertFails(ecrire('bob', `${S}/joueurs/bob/nom`, 'x'.repeat(21)));
      await assertFails(ecrire('bob', `${S}/joueurs/bob/arrive`, 1));
      await assertFails(ecrire('bob', `${S}/etat`, 'partie'));
      await assertFails(ecrire('bob', `${S}/choix/n`, 20));
      await assertSucceeds(ecrire('ana', `${S}/choix/n`, 20));
      await assertFails(ecrire('ana', `${S}/choix/n`, 500));
      await assertFails(ecrire('bob', S, null));
      await assertFails(ecrire('bob', 'salles/BBBBBBBB/joueurs/bob', joueur('Bob')));
    });

    it('la relève : seulement quand l’hôte n’est plus là, et pour soi', async () => {
      await ecrire('ana', S, salle());
      await ecrire('bob', `${S}/joueurs/bob`, joueur('Bob'));
      await assertFails(ecrire('bob', `${S}/hote`, 'bob'));
      await assertFails(ecrire('ana', `${S}/hote`, 'cleo'));
      await ecrire('ana', `${S}/joueurs/ana/la`, false);
      await assertFails(ecrire('cleo', `${S}/hote`, 'cleo'));
      await assertFails(ecrire('bob', `${S}/hote`, 'ana'));
      await assertSucceeds(ecrire('bob', `${S}/hote`, 'bob'));
    });

    it('réponses : la sienne, une fois, à la question en cours, avant la correction', async () => {
      await ecrire('ana', S, salle());
      for (const u of ['bob', 'cleo']) await ecrire(u, `${S}/joueurs/${u}`, joueur(u));
      await sdk.update(sdk.ref(db('ana'), S), { etat: 'partie', questions: '[]', partants: { ana: true, bob: true }, tour: { i: 1, debut: 5 } });
      const r = { juste: true, temps_ms: 900, choisi: 'FRA' };
      await assertFails(ecrire('bob', `${S}/reponses/q0/bob`, r));
      await assertFails(ecrire('bob', `${S}/reponses/q1/ana`, r));
      await assertFails(ecrire('cleo', `${S}/reponses/q1/cleo`, r));
      await assertFails(ecrire('bob', `${S}/reponses/q1/bob`, { ...r, temps_ms: -1 }));
      await assertSucceeds(ecrire('bob', `${S}/reponses/q1/bob`, r));
      await assertFails(ecrire('bob', `${S}/reponses/q1/bob`, r));
      await ecrire('ana', `${S}/tour/fin`, T);
      await assertFails(ecrire('ana', `${S}/reponses/q1/ana`, r));
      await assertFails(ecrire('bob', `${S}/reponses`, null));
      await assertSucceeds(ecrire('ana', `${S}/reponses`, null));
    });
  });
});
