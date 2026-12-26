// Le bandeau d'une invitation et le bloc « Inviter » du salon (#9, lot 5) sur
// le DOM factice : retenu pendant une partie, « Ignorer » qui tient, l'heure de
// fin ; les amis en ligne, le pseudo, l'annulation, tout retiré à la sortie.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Invitation } from '../src/amis/invitations';
import type { EtatAmis } from '../src/amis/reseau';
import { El, installerDom } from './dom-factice';

const { creerBandeau } = await import('../src/vues/bandeau-invitation');
const { blocInviter } = await import('../src/vues/inviter');
const { textesDirect } = await import('../src/vues/textes-direct');
const T = textesDirect.inviter;
const S = 'ABCDEFGH';

beforeEach(() => {
  vi.useFakeTimers();
  installerDom();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const inv = (uid: string, nom: string, x: Partial<Invitation> = {}): Invitation => ({ uid, nom, salle: S, fin: Date.now() + 60_000, ...x });

function bandeau() {
  const hote = new El('body');
  const e = { retenu: false, salle: null as string | null };
  const rejoindre = vi.fn();
  const ecarter = vi.fn(async () => {});
  const b = creerBandeau({ hote: hote as never, retenu: () => e.retenu, salle: () => e.salle, rejoindre, ecarter });
  return { e, b, rejoindre, ecarter, el: (q: string) => hote.querySelector(q)!, montre: () => !hote.querySelector('#bandeau-invitation')!.hidden };
}

it('bandeau : retenu pendant une partie, montré à sa fin ; parti à l’heure dite', () => {
  const p = bandeau();
  p.e.retenu = true;
  p.b.recevoir([inv('bob', 'Bob')]);
  expect(p.montre()).toBe(false);
  p.e.retenu = false;
  vi.advanceTimersByTime(1000);
  expect(p.montre()).toBe(true);
  expect(p.el('#bandeau-invitation').innerText).toContain('Bob');
  vi.advanceTimersByTime(60_000);
  expect(p.montre()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('bandeau : ignorée, elle ne revient pas pour la même salle ; suivie puis renvoyée plus tard, si ; jamais pour la salle où l’on est', () => {
  const p = bandeau();
  p.b.recevoir([inv('bob', 'Bob')]);
  p.el('#invitation-ignorer').click();
  expect(p.ecarter).toHaveBeenCalledWith('bob');
  expect(p.rejoindre).not.toHaveBeenCalled();
  p.b.recevoir([]);
  p.b.recevoir([inv('bob', 'Bob')]);
  expect(p.montre()).toBe(false);
  p.b.recevoir([inv('cleo', 'Cleo')]);
  p.el('#invitation-rejoindre').click();
  expect(p.rejoindre).toHaveBeenCalledWith(S);
  expect(p.montre()).toBe(false);
  p.b.recevoir([]);
  p.b.recevoir([inv('cleo', 'Cleo')]);
  expect(p.montre()).toBe(true);
  p.e.salle = S;
  vi.advanceTimersByTime(1000);
  expect(p.montre()).toBe(false);
});

it('« Inviter » : les amis en ligne hors de la salle, un pseudo, une invitation annulée ; à la sortie, tout est retiré puis lâché', async () => {
  let amis: (e: EtatAmis) => void = () => {};
  let envoyees: (x: Invitation[]) => void = () => {};
  const ordre: string[] = [];
  const R = {
    tenir: () => () => void ordre.push('lacher'),
    ecouterAmis: (_: unknown, f: typeof amis) => ((amis = f), () => {}),
    ecouterInvitees: (_: unknown, _c: string, f: typeof envoyees) => ((envoyees = f), () => {}),
    inviter: vi.fn(async () => {}),
    inviterPseudo: vi.fn(async (_s: unknown, _c: string, nom: string) => ({ resultat: 'envoyee', nom })),
    annuler: vi.fn(async () => {}),
    annulerTout: async () => void ordre.push('annuler'),
  };
  const s = { uid: 'ana', pseudo: 'Ana' };
  const b = blocInviter(s as never, S, R as never);
  const el = b.el as unknown as El;
  const ami = (uid: string, nom: string, enLigne: boolean) => ({ uid, nom, enLigne, bilan: { moi: 0, lui: 0 } });
  const lignes = () => el.querySelectorAll('.ami').map((x) => x.dataset.uid);
  const attendre = () => vi.advanceTimersByTimeAsync(0);
  b.maj({ joueurs: { ana: { nom: 'Ana', arrive: 1, la: true }, dan: { nom: 'Dan', arrive: 2, la: true } } });
  amis({ amis: [ami('bob', 'Bob', true), ami('dan', 'Dan', true), ami('eve', 'Eve', false)] } as never);
  expect(lignes()).toEqual(['bob']);
  el.querySelector('.ami')!.querySelector('button')!.click();
  expect(R.inviter).toHaveBeenCalledWith(s, S, expect.objectContaining({ uid: 'bob' }));
  envoyees([inv('bob', 'Bob')]);
  expect(lignes()).toEqual(['bob']);
  expect(el.innerText).toContain(T.attente);
  el.querySelector('.ami')!.querySelector('button')!.click();
  expect(R.annuler).toHaveBeenCalledWith(s, 'bob');
  await attendre();
  el.querySelector('#inviter-pseudo')!.value = 'Zoe';
  el.querySelector('form')!.emettre('submit', { preventDefault() {} });
  await attendre();
  expect(R.inviterPseudo).toHaveBeenCalledWith(s, S, 'Zoe');
  expect(el.querySelector('#inviter-avis')!.textContent).toContain('Zoe');
  await b.fermer();
  expect(ordre).toEqual(['annuler', 'lacher']);
});
