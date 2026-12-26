// Le vrai module réseau du direct (src/direct/reseau.ts, #9) à deux joueurs sur
// l'émulateur Realtime Database (`npm run test:direct`) : une partie de bout en
// bout, l'hôte coupé en pleine partie, la salle effacée au dernier départ. Une
// salle par test : ils tournent ensemble. Sans émulateur (npm test), sauté.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/database';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CHOIX_DEFAUT, lireQuestions } from '../src/direct/choix';
import { creerSalle, entrer, type Connexion, type ServiceDirect } from '../src/direct/reseau';
import { classement, phase, type Salle } from '../src/direct/salle';
import type { Question } from '../src/quiz/types';

const hote = process.env.FIREBASE_DATABASE_EMULATOR_HOST;

describe.skipIf(!hote)('partie en direct (émulateur)', () => {
  let env: RulesTestEnvironment;
  const db = (uid: string) => env.authenticatedContext(uid).database() as unknown as sdk.Database;

  beforeAll(async () => {
    const [host, port] = (hote ?? '').split(':');
    env = await initializeTestEnvironment({ projectId: 'demo-terramemo-reseau', database: { rules: readFileSync('database.rules.json', 'utf8'), host, port: Number(port) } });
  });
  afterAll(async () => env?.cleanup());

  describe('à deux, par le vrai module', () => {
    const QUESTIONS: Question[] = ['FRA', 'ESP'].map((cible) => ({ sujet: 'pays', forme: 'qcm', cible, entites: [cible], choix: ['FRA', 'ESP'], delai_ms: 1500 }));
    /** Un appareil : son service, sa salle et ce qu'il en a reçu. */
    async function appareil(uid: string, code: string, nom: string) {
      const s: ServiceDirect = { sdk, db: db(uid), uid };
      let etat: Salle | null = null;
      const c: Connexion = await entrer(s, code, nom, { surEtat: (e) => (etat = e), questions: () => lireQuestions(etat?.questions, () => true) });
      return { s, c, etat: () => etat! };
    }
    const quand = (f: () => boolean, ms = 15_000) => vi.waitFor(() => expect(f()).toBe(true), { timeout: ms, interval: 20 });

    it.concurrent('une partie entière : même question pour tous, la correction dès que tous ont répondu, le classement, la salle effacée', async ({ expect }) => {
      const code = await creerSalle({ sdk, db: db('ana'), uid: 'ana' }, CHOIX_DEFAUT, 'Ana');
      const ana = await appareil('ana', code, 'Ana');
      const bob = await appareil('bob', code, 'Bob');
      await quand(() => Object.keys(ana.etat()?.joueurs ?? {}).length === 2);
      await ana.c.lancer(QUESTIONS);
      for (const i of [0, 1]) {
        await quand(() => bob.etat().tour?.i === i && phase(bob.etat(), bob.c.maintenant()) === 'question');
        await ana.c.repondre(i, { choisi: 'FRA', juste: i === 0, temps_ms: 500 });
        expect(bob.etat().tour!.fin).toBeUndefined();
        await bob.c.repondre(i, { choisi: null, juste: false, temps_ms: 700 });
        await quand(() => bob.etat().tour?.fin !== undefined, 1000);
      }
      await quand(() => bob.etat().etat === 'fini');
      expect(classement(bob.etat(), QUESTIONS).map((l) => [l.nom, l.justes, l.temps_ms])).toEqual([
        ['Ana', 1, 1000],
        ['Bob', 0, 1400],
      ]);
      await bob.c.quitter();
      await quand(() => ana.etat().joueurs.bob?.la !== true);
      await ana.c.quitter();
      expect((await sdk.get(sdk.ref(db('bob'), `salles/${code}`))).exists()).toBe(false);
    }, 40_000);

    it.concurrent('l’hôte coupé en pleine partie : l’autre mène jusqu’au bout, sans l’attendre', async ({ expect }) => {
      const code = await creerSalle({ sdk, db: db('ana'), uid: 'ana' }, CHOIX_DEFAUT, 'Ana');
      const ana = await appareil('ana', code, 'Ana');
      const bob = await appareil('bob', code, 'Bob');
      await quand(() => Object.keys(ana.etat()?.joueurs ?? {}).length === 2);
      await ana.c.lancer(QUESTIONS);
      await quand(() => bob.etat().etat === 'partie');
      sdk.goOffline(ana.s.db);
      await quand(() => bob.etat().hote === 'bob');
      await quand(() => phase(bob.etat(), bob.c.maintenant()) === 'question');
      await bob.c.repondre(0, { choisi: 'FRA', juste: true, temps_ms: 300 });
      await quand(() => bob.etat().tour?.i === 1);
      await quand(() => bob.etat().etat === 'fini');
      await bob.c.quitter();
    }, 40_000);

    it.concurrent('au salon, un hôte coupé garde sa salle ; on peut la prendre sur demande ; un hôte qui part la cède', async ({ expect }) => {
      const code = await creerSalle({ sdk, db: db('ana'), uid: 'ana' }, CHOIX_DEFAUT, 'Ana');
      const ana = await appareil('ana', code, 'Ana');
      const bob = await appareil('bob', code, 'Bob');
      const cleo = await appareil('cleo', code, 'Cléo');
      sdk.goOffline(ana.s.db);
      await quand(() => bob.etat()?.joueurs.ana?.la === false);
      expect(bob.etat().hote).toBe('ana');
      await bob.c.prendreLaMain();
      await quand(() => cleo.etat().hote === 'bob');
      await bob.c.quitter();
      await quand(() => cleo.etat().hote === 'cleo' && !cleo.etat().joueurs.bob);
      await cleo.c.quitter();
    }, 20_000);

    it.concurrent('salle inconnue ou pleine : refusée, avec sa raison', async ({ expect }) => {
      await expect(appareil('bob', 'BBBBBBBB', 'Bob')).rejects.toMatchObject({ raison: 'introuvable' });
      const code = await creerSalle({ sdk, db: db('ana'), uid: 'ana' }, CHOIX_DEFAUT, 'Ana');
      for (let i = 0; i < 7; i++) await sdk.set(sdk.ref(db(`u${i}`), `salles/${code}/joueurs/u${i}`), { nom: `U${i}`, arrive: sdk.serverTimestamp(), la: true });
      await expect(appareil('bob', code, 'Bob')).rejects.toMatchObject({ raison: 'pleine' });
    });
  });
});
