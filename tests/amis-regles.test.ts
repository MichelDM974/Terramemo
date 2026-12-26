// Les règles des amis (database.rules.json, #9, lot 4) sur l'émulateur
// Realtime Database (`npm run test:direct`) : un compte seulement, une amitié
// que les deux ont voulue, la présence jamais visible d'un inconnu, le
// blocage, le bilan d'une partie vraiment jouée. Sans émulateur, sauté.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/database';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const hote = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const T = sdk.serverTimestamp();
const COMPTE: TokenOptions = { firebase: { identities: { email: ['x@y.fr'] }, sign_in_provider: 'password' } };
const INVITE: TokenOptions = { firebase: { identities: {}, sign_in_provider: 'anonymous' } };

describe.skipIf(!hote)('règles des amis (émulateur)', () => {
  let env: RulesTestEnvironment;
  const db = (uid: string | null, jeton: TokenOptions = COMPTE) => (uid ? env.authenticatedContext(uid, jeton) : env.unauthenticatedContext()).database() as unknown as sdk.Database;
  const ecrire = (uid: string | null, chemin: string, v: unknown) => sdk.set(sdk.ref(db(uid), chemin), v);
  const maj = (uid: string, x: object) => sdk.update(sdk.ref(db(uid)), x);
  const lire = (uid: string | null, chemin: string) => sdk.get(sdk.ref(db(uid), chemin));
  const poser = (x: object) => env.withSecurityRulesDisabled(async (c) => void (await sdk.update(sdk.ref(c.database() as unknown as sdk.Database), x)));
  const NOMS = { 'noms/ana': 'Ana', 'noms/bob': 'Bob', 'noms/cleo': 'Cleo' };
  const AMIS = { 'amis/ana/bob': 1, 'amis/bob/ana': 1 };

  beforeAll(async () => {
    const [host, port] = (hote ?? '').split(':');
    env = await initializeTestEnvironment({ projectId: 'demo-terramemo-amis', database: { rules: readFileSync('database.rules.json', 'utf8'), host, port: Number(port) } });
  });
  afterAll(async () => env?.cleanup());
  beforeEach(async () => env.clearDatabase());

  it('un compte pose son nom ; pas un invité, ni le nom d’un autre ; sans nom, rien d’autre', async () => {
    await assertFails(sdk.set(sdk.ref(db('inv', INVITE), 'noms/inv'), 'Invité'));
    await assertFails(ecrire(null, 'noms/ana', 'Ana'));
    await assertFails(ecrire('bob', 'noms/ana', 'Ana'));
    await assertFails(ecrire('ana', 'noms/ana', 'x'.repeat(21)));
    await assertFails(ecrire('ana', 'presence/ana/c1', true));
    await assertFails(ecrire('ana', 'demandes/bob/ana', T));
    await assertFails(ecrire('ana', 'envoyees/ana/bob', 'Bob'));
    await assertSucceeds(ecrire('ana', 'noms/ana', 'Ana'));
    await assertSucceeds(sdk.set(sdk.ref(db('goo', { firebase: { identities: { 'google.com': ['1'] }, sign_in_provider: 'google.com' } }), 'noms/goo'), 'Goo'));
    await assertSucceeds(ecrire('ana', 'presence/ana/c1', true));
    await assertSucceeds(ecrire('ana', 'demandes/bob/ana', T));
  });

  it('présence et nom : soi et ses amis ; à qui l’on demande, le nom seul ; un inconnu, rien', async () => {
    await poser({ ...NOMS, ...AMIS, 'presence/ana/c1': true, 'demandes/cleo/ana': 1 });
    await assertSucceeds(lire('bob', 'presence/ana'));
    await assertSucceeds(lire('bob', 'noms/ana'));
    await assertSucceeds(lire('cleo', 'noms/ana'));
    await assertFails(lire('cleo', 'presence/ana'));
    await assertFails(lire('dan', 'noms/ana'));
    await assertFails(lire(null, 'presence/ana'));
    for (const n of ['noms', 'presence', 'amis', 'demandes', 'envoyees', 'blocages', 'bilans']) await assertFails(lire('bob', n));
    for (const n of ['amis', 'demandes', 'envoyees', 'blocages']) await assertFails(lire('bob', `${n}/ana`));
    await assertFails(ecrire('bob', 'presence/ana/c2', true));
    // La demande envoyée ne montre pas non plus la présence de l'autre.
    await assertFails(lire('ana', 'presence/cleo'));
  });

  it('une amitié : seulement celui qui a reçu la demande, des deux côtés à la fois', async () => {
    await poser(NOMS);
    const amis = { 'amis/ana/bob': T, 'amis/bob/ana': T };
    await assertFails(maj('ana', amis));
    await ecrire('ana', 'demandes/bob/ana', T);
    await assertFails(maj('ana', amis));
    await assertFails(maj('cleo', amis));
    await assertFails(ecrire('bob', 'amis/bob/ana', T));
    await assertSucceeds(maj('bob', { ...amis, 'demandes/bob/ana': null, 'envoyees/ana/bob': null }));
    // Déjà amis : plus de demande. Chacun peut se retirer.
    await assertFails(ecrire('ana', 'demandes/bob/ana', T));
    await assertSucceeds(maj('ana', { 'amis/ana/bob': null, 'amis/bob/ana': null }));
  });

  it('demandes : de soi, pas à soi, à l’heure du serveur ; retirées par l’un ou l’autre ; refusées si bloqué', async () => {
    await poser(NOMS);
    await assertFails(ecrire('ana', 'demandes/ana/ana', T));
    await assertFails(ecrire('ana', 'demandes/bob/cleo', T));
    await assertFails(ecrire('ana', 'demandes/bob/ana', 5));
    await assertFails(ecrire('ana', 'demandes/__x__/ana', T));
    await assertSucceeds(ecrire('ana', 'demandes/bob/ana', T));
    await assertFails(ecrire('cleo', 'demandes/bob/ana', null));
    await assertSucceeds(ecrire('bob', 'demandes/bob/ana', null));
    await assertSucceeds(ecrire('bob', 'blocages/bob/ana', 'Ana'));
    await assertFails(ecrire('ana', 'demandes/bob/ana', T));
    await assertFails(lire('ana', 'blocages/bob'));
    await assertFails(ecrire('ana', 'blocages/bob/ana', null));
  });

  it('invitations : d’un joueur de la salle, sous son nom, à l’heure du serveur ; lues de l’invité seul ; refusées si bloqué', async () => {
    const S = 'ABCDEFGH';
    const inv = (x: object = {}) => ({ salle: S, nom: 'Ana', le: T, ...x });
    const I = 'invitations/bob/ana';
    await poser({ 'noms/bob': 'Bob', [`salles/${S}/joueurs/ana`]: { nom: 'Ana', arrive: 1, la: true } });
    await assertFails(ecrire('ana', I, inv()));
    await poser(NOMS);
    await assertSucceeds(ecrire('ana', I, inv()));
    await assertSucceeds(ecrire('ana', 'invitees/ana/bob', inv({ nom: 'Bob' })));
    await assertFails(ecrire('ana', I, inv({ nom: 'Cleo' })));
    await assertFails(ecrire('ana', I, inv({ salle: 'HGFEDCBA' })));
    await assertFails(ecrire('ana', I, inv({ le: 5 })));
    await assertFails(ecrire('ana', I, inv({ texte: 'coucou' })));
    await assertFails(ecrire('ana', 'invitations/ana/ana', inv()));
    await assertFails(ecrire('cleo', 'invitations/bob/cleo', inv({ nom: 'Cleo' })));
    await assertFails(ecrire('cleo', I, null));
    await assertSucceeds(lire('bob', 'invitations/bob'));
    await assertFails(lire('ana', 'invitations/bob'));
    await assertFails(lire('bob', 'invitees/ana'));
    await assertSucceeds(ecrire('bob', I, null));
    await assertSucceeds(ecrire('bob', 'invitees/ana/bob', null));
    await ecrire('bob', 'blocages/bob/ana', 'Ana');
    await assertFails(ecrire('ana', I, inv()));
  });

  it('« amis seulement » : posé et lu de soi seul ; un inconnu n’invite plus, un ami si, et la demande d’ami passe', async () => {
    const S = 'ABCDEFGH';
    const j = { nom: 'x', arrive: 1, la: true };
    await poser({ ...NOMS, ...AMIS, [`salles/${S}/joueurs`]: { ana: j, cleo: j } });
    await assertFails(ecrire('ana', 'reglages/bob/amis_seulement', true));
    await assertFails(ecrire('bob', 'reglages/bob/amis_seulement', 'oui'));
    await assertSucceeds(ecrire('bob', 'reglages/bob/amis_seulement', true));
    await assertFails(lire('ana', 'reglages/bob'));
    await assertFails(ecrire('cleo', 'invitations/bob/cleo', { salle: S, nom: 'Cleo', le: T }));
    await assertSucceeds(ecrire('ana', 'invitations/bob/ana', { salle: S, nom: 'Ana', le: T }));
    await assertSucceeds(ecrire('cleo', 'demandes/bob/cleo', T));
    await assertSucceeds(ecrire('bob', 'reglages/bob/amis_seulement', null));
    await assertSucceeds(ecrire('cleo', 'invitations/bob/cleo', { salle: S, nom: 'Cleo', le: T }));
  });

  it('bilan : un point, pour une partie finie que les deux ont jouée, une seule fois ; les amis seulement', async () => {
    const S = 'ABCDEFGH';
    const partie = (fin: number) => ({ [`salles/${S}/etat`]: 'fini', [`salles/${S}/tour`]: { i: 9, debut: 1, fin }, [`salles/${S}/partants`]: { ana: true, bob: true } });
    const B = 'bilans/ana/bob';
    await poser({ ...NOMS, ...partie(100) });
    await assertFails(ecrire('ana', B, { a: 1, b: 0, fin: 100, salle: S }));
    await poser(AMIS);
    await assertFails(ecrire('ana', B, { a: 2, b: 0, fin: 100, salle: S }));
    await assertFails(ecrire('ana', B, { a: 1, b: 0, fin: 99, salle: S }));
    await assertFails(ecrire('cleo', B, { a: 1, b: 0, fin: 100, salle: S }));
    await assertFails(ecrire('ana', 'bilans/bob/ana', { a: 1, b: 0, fin: 100, salle: S }));
    await assertSucceeds(ecrire('bob', B, { a: 1, b: 0, fin: 100, salle: S }));
    await assertFails(ecrire('ana', B, { a: 2, b: 0, fin: 100, salle: S }));
    await poser(partie(200));
    await assertFails(ecrire('ana', B, { a: 0, b: 2, fin: 200, salle: S }));
    await assertSucceeds(ecrire('ana', B, { a: 1, b: 1, fin: 200, salle: S }));
    await poser({ ...partie(300), [`salles/${S}/partants`]: { ana: true, cleo: true } });
    await assertFails(ecrire('ana', B, { a: 2, b: 1, fin: 300, salle: S }));
    await assertFails(lire('cleo', B));
    await assertSucceeds(ecrire('bob', B, null));
  });
});
