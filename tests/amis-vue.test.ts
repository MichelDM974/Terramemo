// L'écran « Amis » (src/vues/amis.ts, #9, lot 4) sur le DOM factice, faux
// réseau : qui est renvoyé au compte, la demande par pseudo, chaque geste sur
// la bonne personne, le menu ouvert gardé quand la présence change, et tout
// lâché à la sortie. Le vrai réseau : amis-reseau.test.ts.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EtatAmis } from '../src/amis/reseau';
import { El, installerDom, installerStockage } from './dom-factice';

const { vueAmis } = await import('../src/vues/amis');
const { textesAmis: T } = await import('../src/vues/textes-amis');

const VIDE: EtatAmis = { amis: [], demandes: [], envoyees: [], bloques: [], invitations: [], amisSeulement: false };
const bob = { uid: 'bob', nom: 'Bob', enLigne: true, bilan: { moi: 5, lui: 3 } };

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
  installerStockage();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function monter(service: unknown = { uid: 'ana', pseudo: 'Ana' }) {
  const zone = new El('main');
  let recevoir: (e: EtatAmis) => void = () => {};
  const lacher = vi.fn();
  const stop = vi.fn();
  const reseau = {
    tenir: () => lacher,
    ecouter: vi.fn((_: unknown, f: (e: EtatAmis) => void) => ((recevoir = f), stop)),
    demander: vi.fn(async (_: unknown, p: string) => ({ resultat: 'envoyee', nom: p })),
    ...Object.fromEntries(['accepter', 'refuser', 'annuler', 'retirer', 'bloquer', 'debloquer', 'ecarter', 'reglerAmisSeulement'].map((k) => [k, vi.fn(async () => {})])),
  } as unknown as Record<string, ReturnType<typeof vi.fn>>;
  const aller = vi.fn();
  const surEtat = vi.fn();
  const s = vi.fn(async () => service);
  const v = vueAmis({ zone, carte: { masquer: vi.fn() } } as never, { service: s as never, versCarte: vi.fn(), aller, surEtat, reseau: reseau as never });
  v.activer();
  await vi.advanceTimersByTimeAsync(0);
  const el = (q: string) => zone.querySelector(q)!;
  const geste = (uid: string, g: string) => zone.querySelectorAll('.ami').find((x) => x.dataset.uid === uid)!.querySelectorAll('button').find((b) => b.dataset.geste === g)!;
  return { zone, v, el, geste, reseau, aller, surEtat, s, lacher, stop, recevoir: (e: Partial<EtatAmis>) => recevoir({ ...VIDE, ...e }) };
}

it('un invité, ou un compte sans pseudo à lui : renvoyé au compte, rien n’est écouté', async () => {
  for (const [s, texte] of [['invite', T.invite], ['pseudo', T.sans_pseudo]] as const) {
    const p = await monter(s);
    expect(p.zone.innerText).toContain(texte);
    p.el('#amis-compte').click();
    expect(p.aller).toHaveBeenCalledWith('compte');
    expect(p.reseau.ecouter).not.toHaveBeenCalled();
  }
});

it('sans réponse en 15 s : hors ligne, « Réessayer » recommence', async () => {
  const p = await monter();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(p.zone.innerText).toContain(T.erreur);
  expect(p.lacher).toHaveBeenCalledTimes(1);
  p.el('#amis-reessayer').click();
  expect(p.s).toHaveBeenCalledTimes(2);
});

it('demander par pseudo : un pseudo impossible n’est pas envoyé ; envoyé, le champ se vide et le résultat se dit', async () => {
  const p = await monter();
  p.recevoir({});
  expect(p.zone.innerText).toContain(T.aucun);
  const envoyer = async (x: string) => {
    p.el('#amis-pseudo').value = x;
    p.zone.querySelector('form')!.emettre('submit', { preventDefault() {} });
    await vi.advanceTimersByTimeAsync(0);
  };
  await envoyer('x');
  expect(p.reseau.demander).not.toHaveBeenCalled();
  expect(p.el('#amis-avis').textContent).toBe(T.invalide);
  await envoyer('Bob');
  expect(p.reseau.demander).toHaveBeenCalledWith(expect.anything(), 'Bob');
  expect(p.el('#amis-avis').textContent).toBe('Demande envoyée à Bob.');
  expect(p.el('#amis-pseudo').value).toBe('');
});

it('les listes : accepter seulement un pseudo confirmé, chaque geste sur sa ligne, le bilan de chaque ami', async () => {
  const p = await monter();
  p.recevoir({ amis: [bob], demandes: [{ uid: 'cleo', nom: 'Cleo', verifie: true }, { uid: 'faux', nom: 'Bob', verifie: false }], envoyees: [{ uid: 'dan', nom: 'Dan' }], bloques: [{ uid: 'eve', nom: 'Eve' }] });
  expect(p.surEtat).toHaveBeenCalledTimes(1);
  expect(p.el('.ami-bilan').textContent).toBe('5 – 3');
  p.geste('cleo', 'accepter').click();
  expect(p.reseau.accepter).toHaveBeenCalledWith(expect.anything(), 'cleo');
  expect(p.geste('faux', 'accepter')).toBeUndefined();
  p.geste('faux', 'bloquer').click();
  expect(p.reseau.bloquer).toHaveBeenCalledWith(expect.anything(), 'faux', 'Bob');
  p.geste('dan', 'annuler').click();
  expect(p.reseau.annuler).toHaveBeenCalledWith(expect.anything(), 'dan');
  p.geste('eve', 'debloquer').click();
  expect(p.reseau.debloquer).toHaveBeenCalledWith(expect.anything(), 'eve');
});

it('retirer un ami demande deux touchers ; son menu reste ouvert quand la présence change', async () => {
  const p = await monter();
  p.recevoir({ amis: [bob] });
  expect(p.geste('bob', 'retirer')).toBeUndefined();
  p.el('.ami-gerer').click();
  p.recevoir({ amis: [{ ...bob, enLigne: false }] });
  expect(p.zone.innerText).not.toContain(T.en_ligne);
  p.geste('bob', 'retirer').click();
  expect(p.reseau.retirer).toHaveBeenCalledWith(expect.anything(), 'bob');
});

it('invitations : rejoindre mène à la salle et l’écarte ; « amis seulement » retire celles des inconnus, pas celles des amis', async () => {
  const p = await monter();
  const inv = (uid: string, nom: string) => ({ uid, nom, salle: 'ABCDEFGH', fin: Date.now() + 1000 });
  p.recevoir({ amis: [bob], invitations: [inv('cleo', 'Cleo'), inv('bob', 'Bob')] });
  p.geste('cleo', 'rejoindre').click();
  expect(p.reseau.ecarter).toHaveBeenCalledWith(expect.anything(), 'cleo');
  expect(p.aller).toHaveBeenCalledWith('direct/ABCDEFGH');
  const c = p.el('#amis-seulement') as unknown as { checked: boolean; emettre(t: string): void };
  expect(c.checked).toBe(false);
  c.checked = true;
  c.emettre('change');
  expect(p.reseau.reglerAmisSeulement).toHaveBeenCalledWith(expect.anything(), true, ['cleo']);
});

it('quitter l’écran arrête l’écoute et lâche la connexion ; un état arrivé après ne montre rien', async () => {
  const p = await monter();
  p.recevoir({ amis: [bob] });
  p.v.desactiver();
  expect(p.stop).toHaveBeenCalledTimes(1);
  expect(p.lacher).toHaveBeenCalledTimes(1);
  p.recevoir({ amis: [bob] });
  expect(p.zone.innerText).not.toContain('Bob');
});
