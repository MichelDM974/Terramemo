// La présence et la connexion qu'elle coûte (src/amis/suivi.ts, #9, lot 4),
// horloge et base factices : une connexion seulement pour qui a un ami, lâchée
// en arrière-plan, reprise au retour. Le vrai réseau : amis-reseau.test.ts.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { creerSuivi, FOND_MS, RELEVE_MIN_MS } from '../src/amis/suivi';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function monter(amis: number, demandes = 0) {
  const ecrits: string[] = [];
  let connexions = 0;
  const e = { visible: true, compte: { amis, demandes } as { amis: number; demandes: number } | null };
  const sdk = {
    ref: (_: unknown, c: string) => c,
    push: (c: string) => `${c}/c1`,
    get: async () => ({ val: () => 'Ana' }),
    set: async (c: string) => void ecrits.push(`+${c}`),
    remove: async (c: string) => void ecrits.push(`-${c}`),
    onDisconnect: () => ({ remove: async () => {} }),
    onValue: (c: string, f: (x: unknown) => void) => (f(c === '.info/connected' ? { val: () => true } : { size: 2 }), () => {}),
    goOnline: () => connexions++,
    goOffline: () => connexions--,
  };
  const s = { sdk, db: {}, uid: 'ana', pseudo: 'Ana', lirePseudo: async () => null };
  const relever = vi.fn(async () => e.compte);
  const surDemandes = vi.fn();
  const suivi = creerSuivi({ relever, service: async () => s as never, surDemandes, visible: () => e.visible });
  const plan = async (visible: boolean, ms = 0) => {
    e.visible = visible;
    suivi.plan();
    await vi.advanceTimersByTimeAsync(ms);
  };
  return { e, suivi, relever, surDemandes, plan, ecrits, connexions: () => connexions };
}

it('avec un ami : en ligne ; lâchée après 20 s en arrière-plan, pas avant ; reprise dès le retour', async () => {
  const p = monter(1);
  await p.suivi.suivre();
  await vi.advanceTimersByTimeAsync(0);
  expect(p.ecrits).toEqual(['+presence/ana/c1']);
  expect(p.connexions()).toBe(1);
  expect(p.surDemandes).toHaveBeenLastCalledWith(2);
  await p.plan(false, FOND_MS - 1);
  await p.plan(true);
  expect(p.connexions()).toBe(1);
  await p.plan(false, FOND_MS);
  expect(p.ecrits.at(-1)).toBe('-presence/ana/c1');
  expect(p.connexions()).toBe(0);
  await p.plan(true);
  expect(p.connexions()).toBe(1);
  await p.suivi.arreter();
  expect(p.connexions()).toBe(0);
  expect(p.surDemandes).toHaveBeenLastCalledWith(0);
  await p.plan(true, RELEVE_MIN_MS);
  expect(p.connexions()).toBe(0);
});

it('sans ami : ses demandes par une requête, aucune connexion, redemandées au retour après 5 min au plus tôt', async () => {
  const p = monter(0, 3);
  await p.suivi.suivre();
  expect(p.surDemandes).toHaveBeenLastCalledWith(3);
  await p.plan(false, FOND_MS);
  await p.plan(true);
  expect(p.relever).toHaveBeenCalledTimes(1);
  await p.plan(false, RELEVE_MIN_MS);
  await p.plan(true);
  expect(p.relever).toHaveBeenCalledTimes(2);
  expect(p.connexions()).toBe(0);
});

it('ouverte en arrière-plan : rien ; le compte parti pendant la lecture : pas de connexion', async () => {
  const p = monter(1);
  p.e.visible = false;
  await p.suivi.suivre();
  expect(p.relever).not.toHaveBeenCalled();
  await p.plan(true);
  expect(p.connexions()).toBe(1);
  const q = monter(1);
  const enCours = q.suivi.suivre();
  await q.suivi.arreter();
  await enCours;
  expect(q.connexions()).toBe(0);
});
