// Les vrais modules des amis (src/amis/, #9, lot 4) sur l'émulateur Realtime
// Database (`npm run test:direct`) : la demande jusqu'à l'amitié, la présence
// qui suit la connexion, le blocage qui ne se dit pas, le bilan compté une
// fois par partie, tout effacé à la suppression du compte. Des comptes neufs à
// chaque test : ils tournent ensemble. Sans émulateur, sauté.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment, type TokenOptions } from '@firebase/rules-unit-testing';
import * as sdk from 'firebase/database';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { accepter, bloquer, demander, ecouterAmis, noterBilans, refuser, retirer, type EtatAmis, type ServiceAmis } from '../src/amis/reseau';
import { annulerInvitations, ecouterInvitees, inviter, inviterPseudo, reglerAmisSeulement, type Invitation } from '../src/amis/invitations';
import { ecarterRest, effacerAmis, exporterAmis, relever, salleOuverte, type AccesRest } from '../src/amis/rest';
import { creerSuivi } from '../src/amis/suivi';

const hote = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const PROJET = 'demo-terramemo-amis-reseau';
const COMPTE: TokenOptions = { firebase: { identities: { email: ['x@y.fr'] }, sign_in_provider: 'password' } };
let n = 0;

describe.skipIf(!hote)('amis (émulateur)', () => {
  let env: RulesTestEnvironment;
  /** pseudos/ de Firestore. */
  const pseudos = new Map<string, { uid: string; pseudo: string }>();

  function compte(nom: string) {
    const uid = `u${++n}${nom.toLowerCase()}`;
    const pseudo = `${nom}${n}`;
    pseudos.set(pseudo.toLowerCase(), { uid, pseudo });
    const s: ServiceAmis = { sdk, db: env.authenticatedContext(uid, COMPTE).database() as unknown as sdk.Database, uid, pseudo, lirePseudo: async (c) => pseudos.get(c) ?? null };
    let etat: EtatAmis | null = null;
    const erreurs: unknown[] = [];
    const arreter = ecouterAmis(s, (e) => (etat = e), (e) => erreurs.push(e));
    const b64 = (x: object) => Buffer.from(JSON.stringify(x)).toString('base64url');
    const t = Math.floor(Date.now() / 1000);
    const acces: AccesRest = {
      uid,
      base: `http://${hote}`,
      ns: PROJET,
      jeton: async () => `${b64({ alg: 'none', type: 'JWT' })}.${b64({ ...COMPTE, iss: `https://securetoken.google.com/${PROJET}`, aud: PROJET, sub: uid, user_id: uid, iat: t, exp: t + 3600 })}.`,
    };
    return { s, uid, pseudo, etat: () => etat!, erreurs, arreter, acces };
  }
  const quand = (f: () => boolean) => vi.waitFor(() => expect(f()).toBe(true), { timeout: 8000, interval: 20 });
  const poser = (x: object) => env.withSecurityRulesDisabled(async (c) => void (await sdk.update(sdk.ref(c.database() as unknown as sdk.Database), x)));
  const toutLire = async () => {
    let v: unknown;
    await env.withSecurityRulesDisabled(async (c) => void (v = (await sdk.get(sdk.ref(c.database() as unknown as sdk.Database))).val()));
    return JSON.stringify(v);
  };
  async function amis() {
    const a = compte('Ana');
    const b = compte('Bob');
    expect(await demander(a.s, b.pseudo)).toEqual({ resultat: 'envoyee', nom: b.pseudo });
    await quand(() => b.etat()?.demandes.length === 1);
    await accepter(b.s, a.uid);
    await quand(() => a.etat()?.amis.length === 1 && b.etat().amis.length === 1);
    return { a, b };
  }

  beforeAll(async () => {
    const [host, port] = (hote ?? '').split(':');
    env = await initializeTestEnvironment({ projectId: PROJET, database: { rules: readFileSync('database.rules.json', 'utf8'), host, port: Number(port) } });
  });
  afterAll(async () => env?.cleanup());

  it.concurrent('demander, accepter : amis des deux côtés, plus rien en attente ; les refus de demander', async () => {
    const a = compte('Ana');
    const b = compte('Bob');
    expect((await demander(a.s, 'Personne')).resultat).toBe('inconnu');
    expect((await demander(a.s, a.pseudo)).resultat).toBe('soi');
    // Les majuscules ne comptent pas.
    expect((await demander(a.s, b.pseudo.toUpperCase())).resultat).toBe('envoyee');
    await quand(() => b.etat()?.demandes.length === 1 && a.etat()?.envoyees.length === 1);
    expect(b.etat().demandes).toEqual([{ uid: a.uid, nom: a.pseudo, verifie: true }]);
    expect(await relever(b.acces)).toEqual({ amis: 0, demandes: 1, invitations: {} });
    await accepter(b.s, a.uid);
    await quand(() => a.etat().amis.length === 1 && b.etat().amis.length === 1);
    expect(a.etat()).toEqual({ amis: [{ uid: b.uid, nom: b.pseudo, enLigne: false, bilan: { moi: 0, lui: 0 } }], demandes: [], envoyees: [], bloques: [], invitations: [], amisSeulement: false });
    expect((await demander(a.s, b.pseudo)).resultat).toBe('deja');
    await retirer(a.s, b.uid);
    await quand(() => a.etat().amis.length === 0 && b.etat().amis.length === 0);
    expect([...a.erreurs, ...b.erreurs]).toEqual([]);
  });

  it.concurrent('deux demandes croisées font une amitié ; un nom qui n’est pas à ce compte se voit', async () => {
    const a = compte('Ana');
    const b = compte('Bob');
    await demander(a.s, b.pseudo);
    await quand(() => b.etat()?.demandes.length === 1);
    expect((await demander(b.s, a.pseudo)).resultat).toBe('acceptee');
    await quand(() => a.etat()?.amis.length === 1);
    const pirate = compte('Pirate');
    await demander({ ...pirate.s, pseudo: a.pseudo }, b.pseudo);
    await quand(() => b.etat().demandes.length === 1);
    expect(b.etat().demandes[0]).toMatchObject({ nom: a.pseudo, verifie: false });
  });

  it.concurrent('refusé ou bloqué : l’autre voit toujours sa demande en attente, et n’en refait pas arriver s’il est bloqué', async () => {
    const a = compte('Ana');
    const b = compte('Bob');
    await demander(a.s, b.pseudo);
    await quand(() => b.etat()?.demandes.length === 1);
    await refuser(b.s, a.uid);
    await quand(() => b.etat().demandes.length === 0);
    expect(a.etat().envoyees).toHaveLength(1);
    await demander(a.s, b.pseudo);
    await quand(() => b.etat().demandes.length === 1);
    await bloquer(b.s, a.uid, a.pseudo);
    await quand(() => b.etat().bloques.length === 1 && b.etat().demandes.length === 0);
    expect((await demander(a.s, b.pseudo)).resultat).toBe('envoyee');
    expect(a.etat().envoyees).toHaveLength(1);
    expect(await relever(b.acces)).toEqual({ amis: 0, demandes: 0, invitations: {} });
    expect((await demander(b.s, a.pseudo)).resultat).toBe('bloque');
  });

  it.concurrent('présence : en ligne tant que la connexion tient, hors ligne à la coupure ou à l’arrêt ; sans ami, aucune connexion', async () => {
    const { a, b } = await amis();
    const demandes: number[] = [];
    // Pas de vi.fn ici : Vitest en efface les appels au départ de chaque test (clearMocks), et ceux-ci tournent ensemble.
    let db: sdk.Database | undefined;
    const service = async () => ({ ...b.s, db: (db = env.authenticatedContext(b.uid, COMPTE).database() as unknown as sdk.Database) });
    const suivi = creerSuivi({ relever: () => relever(b.acces), service, confirmer: async () => true, surInvitations: () => {}, surDemandes: (x) => demandes.push(x), visible: () => true });
    await suivi.suivre();
    await quand(() => a.etat().amis[0]!.enLigne);
    await suivi.arreter();
    await quand(() => !a.etat().amis[0]!.enLigne);
    await suivi.suivre();
    await quand(() => a.etat().amis[0]!.enLigne);
    sdk.goOffline(db!);
    await quand(() => !a.etat().amis[0]!.enLigne);
    const seul = compte('Seul');
    let appels = 0;
    const jamais = async () => (appels++, seul.s);
    const s = creerSuivi({ relever: () => relever(seul.acces), service: jamais, confirmer: async () => true, surInvitations: () => {}, surDemandes: () => {}, visible: () => true });
    await s.suivre();
    expect(appels).toBe(0);
    await s.arreter();
  });

  it.concurrent('bilan : un point par partie, même noté par les deux ; l’égalité et l’inconnu ne comptent pas ; effacé avec l’amitié', async () => {
    const { a, b } = await amis();
    const c = compte('Cleo');
    const S = 'ABCDEFGH';
    const finie = async (fin: number) => {
      await poser({ [`salles/${S}`]: { etat: 'fini', tour: { i: 9, debut: 1, fin }, partants: { [a.uid]: true, [b.uid]: true, [c.uid]: true } } });
      return { tour: { i: 9, debut: 1, fin } };
    };
    const rangs = (...x: [string, number][]) => x.map(([uid, rang]) => ({ uid, rang }));
    let s = await finie(1000);
    const l = rangs([c.uid, 1], [a.uid, 2], [b.uid, 3]);
    await Promise.all([noterBilans(a.s, S, s, l), noterBilans(b.s, S, s, l)]);
    expect((await noterBilans(a.s, S, s, l)).get(b.uid)).toEqual({ moi: 1, lui: 0 });
    expect((await noterBilans(b.s, S, s, l)).get(a.uid)).toEqual({ moi: 0, lui: 1 });
    expect((await noterBilans(c.s, S, s, l)).size).toBe(0);
    s = await finie(2000);
    expect((await noterBilans(a.s, S, s, rangs([a.uid, 1], [b.uid, 1]))).get(b.uid)).toEqual({ moi: 1, lui: 0 });
    s = await finie(3000);
    await noterBilans(b.s, S, s, rangs([b.uid, 1], [a.uid, 2]));
    await quand(() => a.etat().amis[0]!.bilan.lui === 1);
    expect(a.etat().amis[0]!.bilan).toEqual({ moi: 1, lui: 1 });
    expect((await exporterAmis(a.acces)).amis).toMatchObject([{ nom: b.pseudo, bilan: { moi: 1, lui: 1 } }]);
    await bloquer(a.s, b.uid, b.pseudo);
    expect(await toutLire()).not.toContain('"fin":3000,"salle"');
  });

  const salle = (code: string, ...uids: string[]) => poser({ [`salles/${code}`]: { etat: 'salon', joueurs: Object.fromEntries(uids.map((u) => [u, { nom: 'x', arrive: 1, la: true }])) } });

  it.concurrent('inviter un inconnu par pseudo : lue avec ou sans connexion ; annulée à la sortie de la salle ; un faux pseudo ne se montre pas', async () => {
    const S = 'JKMNPQRS';
    const a = compte('Ana');
    const b = compte('Bob');
    await salle(S, a.uid);
    expect((await inviterPseudo(a.s, S, 'Personne')).resultat).toBe('inconnu');
    expect((await inviterPseudo(a.s, S, a.pseudo)).resultat).toBe('soi');
    let envoyees: Invitation[] = [];
    const arreter = ecouterInvitees(a.s, S, (x) => (envoyees = x), (e) => a.erreurs.push(e));
    expect(await inviterPseudo(a.s, S, b.pseudo.toUpperCase())).toEqual({ resultat: 'envoyee', nom: b.pseudo });
    await quand(() => b.etat()?.invitations.length === 1 && envoyees.length === 1);
    expect(b.etat().invitations[0]).toMatchObject({ uid: a.uid, nom: a.pseudo, salle: S });
    expect((await relever(b.acces)).invitations).toMatchObject({ [a.uid]: { salle: S, nom: a.pseudo } });
    expect(await salleOuverte(b.acces, S)).toBe(true);
    expect(await salleOuverte(b.acces, 'ZZZZZZZZ')).toBe(false);
    // Écartée : l'expéditeur la voit toujours envoyée.
    await ecarterRest(b.acces, a.uid);
    await quand(() => b.etat().invitations.length === 0);
    expect(envoyees).toHaveLength(1);
    await inviter(a.s, S, { uid: b.uid, nom: b.pseudo });
    await quand(() => b.etat().invitations.length === 1);
    await annulerInvitations(a.s, S);
    await quand(() => b.etat().invitations.length === 0 && envoyees.length === 0);
    const pirate = compte('Pirate');
    await salle(S, pirate.uid);
    await inviter({ ...pirate.s, pseudo: a.pseudo }, S, { uid: b.uid, nom: b.pseudo });
    expect(Object.keys((await relever(b.acces)).invitations)).toEqual([pirate.uid]);
    expect(b.etat().invitations).toEqual([]);
    arreter();
    expect([...a.erreurs, ...b.erreurs]).toEqual([]);
  });

  it.concurrent('« amis seulement » et blocage : l’inconnu lit « envoyée », rien n’arrive ; l’ami invite toujours', async () => {
    const S = 'TUVWXYZ2';
    const { a, b } = await amis();
    const c = compte('Cleo');
    await salle(S, a.uid, c.uid);
    await inviterPseudo(c.s, S, b.pseudo);
    await quand(() => b.etat().invitations.length === 1);
    await reglerAmisSeulement(b.s, true, [c.uid]);
    await quand(() => b.etat().amisSeulement && b.etat().invitations.length === 0);
    expect((await inviterPseudo(c.s, S, b.pseudo)).resultat).toBe('envoyee');
    await inviter(a.s, S, { uid: b.uid, nom: b.pseudo });
    await quand(() => b.etat().invitations.length === 1);
    expect(Object.keys((await relever(b.acces)).invitations)).toEqual([a.uid]);
    expect(await exporterAmis(b.acces)).toMatchObject({ amis_seulement: true, invitations_recues: [a.pseudo] });
    await reglerAmisSeulement(b.s, false);
    await bloquer(b.s, a.uid, a.pseudo);
    await quand(() => b.etat().invitations.length === 0);
    expect((await inviterPseudo(a.s, S, b.pseudo)).resultat).toBe('envoyee');
    expect((await relever(b.acces)).invitations).toEqual({});
    expect((await inviterPseudo(b.s, S, a.pseudo)).resultat).toBe('bloque');
  });

  it.concurrent('compte supprimé : plus rien de lui, ni chez lui ni chez les autres ; rejouable', async () => {
    const { a, b } = await amis();
    const c = compte('Cleo');
    const d = compte('Dan');
    await demander(a.s, c.pseudo);
    await demander(d.s, a.pseudo);
    await quand(() => a.etat().demandes.length === 1);
    await bloquer(a.s, compte('Eve').uid, 'Eve');
    await poser({ [`presence/${a.uid}/c1`]: true, [`bilans/${[a.uid, b.uid].sort().join('/')}`]: { a: 1, b: 0, fin: 1, salle: 'ABCDEFGH' } });
    const S = 'CDEFGHJK';
    await salle(S, a.uid, d.uid);
    await inviter(a.s, S, { uid: c.uid, nom: c.pseudo });
    await inviter(d.s, S, { uid: a.uid, nom: a.pseudo });
    await reglerAmisSeulement(a.s, true);
    await poser({ [`salles/${S}`]: null });
    expect(await toutLire()).toContain(a.uid);
    await effacerAmis(a.acces);
    expect(await toutLire()).not.toContain(a.uid);
    await effacerAmis(a.acces);
    await quand(() => b.etat().amis.length === 0);
  });
});
