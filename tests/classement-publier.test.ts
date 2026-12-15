// publier() (src/epreuve/classement.ts) : dans une transaction, la place lue
// d'abord ; rien n'est écrit si elle égale ou bat déjà le score (un autre
// appareil du même pseudo, ou le même score republié sous une autre casse,
// que les règles refusent depuis le 07/11 : le pseudo stocké reste à score
// égal) ; une place créée ajoute 1 aux joueurs classés (effectifs/{periode},
// 15/12/2026), et si les règles refusent ce compteur, le score part seul.
// Firestore est remplacé : rien ne part sur le réseau.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScoreEpreuve } from '../src/epreuve/bareme';

const etat = {
  refus: null as null | { code: string },
  /** Les règles refusent le compteur des joueurs classés (effectifs), pas la place. */
  refusEffectifs: false,
  place: null as null | Record<string, unknown>,
  ecrits: [] as { chemin: string; donnees: Record<string, unknown>; options?: unknown }[],
  /** Le compteur des pseudos d'invité (compteurs/invites), absent tant qu'aucun n'a été tiré. */
  compteur: null as null | { n: number },
  /** Le compte du navigateur (Auth). */
  utilisateur: null as null | { isAnonymous: boolean },
  comptes: 0,
};
const fs = {
  collection: (_db: unknown, ...segments: string[]) => segments.join('/'),
  // doc(collection, id) d'une place ; doc(db, 'compteurs', 'invites') du compteur.
  doc: (col: string, ...ids: string[]) => (ids.length === 1 ? { chemin: `${col}/${ids[0]}`, id: ids[0]! } : { chemin: ids.join('/'), id: ids[ids.length - 1]! }),
  serverTimestamp: () => 'maintenant',
  setDoc: async (ref: { chemin: string }, donnees: Record<string, unknown>) => {
    if (etat.refus) throw etat.refus;
    etat.ecrits.push({ chemin: ref.chemin, donnees });
  },
  getDoc: async (ref: { id: string }) => ({ id: ref.id, exists: () => etat.place !== null, data: () => etat.place ?? {} }),
  increment: (n: number) => ({ increment: n }),
  // Une transaction : lue (le compteur des invités, ou une place), puis écrite d'un coup, ou refusée en entier.
  runTransaction: async <T>(_db: unknown, f: (t: unknown) => Promise<T>): Promise<T> => {
    const ecrits: { chemin: string; donnees: Record<string, unknown>; options?: unknown }[] = [];
    const ecrire = (ref: { chemin: string }, donnees: Record<string, unknown>, options?: unknown) => ecrits.push({ chemin: ref.chemin, donnees, ...(options ? { options } : {}) });
    const r = await f({
      get: async (ref: { chemin: string; id: string }) =>
        ref.chemin === 'compteurs/invites'
          ? { exists: () => etat.compteur !== null, data: () => etat.compteur ?? {} }
          : { id: ref.id, exists: () => etat.place !== null, data: () => etat.place ?? {} },
      set: ecrire,
      update: ecrire,
    });
    const places = ecrits.filter((e) => e.chemin.startsWith('classements/'));
    if (places.length && etat.refus) throw etat.refus;
    if (etat.refusEffectifs && ecrits.some((e) => e.chemin.startsWith('effectifs/'))) throw { code: 'permission-denied' };
    for (const e of ecrits) {
      if (e.chemin === 'compteurs/invites') etat.compteur = e.donnees as { n: number };
      else etat.ecrits.push(e);
    }
    return r;
  },
};
vi.mock('../src/sync/firebase', () => ({
  charger: async () => ({ db: 'db', m: { fs }, a: { get currentUser() { return etat.utilisateur; } } }),
  compte: async () => {
    etat.comptes++;
    return 'uid';
  },
}));

const { numeroInvite, publier } = await import('../src/epreuve/classement');
const E = 'chrono:localiser:South America';
/** Un score du barème 2 : points = justes. */
const s = (justes: number, temps_ms: number, questions = 12): ScoreEpreuve => ({ points: justes, justes, questions, temps_ms });

beforeEach(() => {
  etat.refus = null;
  etat.refusEffectifs = false;
  etat.place = null;
  etat.ecrits = [];
  etat.compteur = null;
  etat.utilisateur = null;
  etat.comptes = 0;
});

describe('numeroInvite() (décision « Pseudo d’invité »)', () => {
  it('Guest-1000 pour le premier, puis Guest-1001 : le compteur avance d’un pas, l’anonyme créé comme pour publier', async () => {
    expect(await numeroInvite()).toBe('Guest-1000');
    expect(etat.compteur).toEqual({ n: 1000 });
    expect(await numeroInvite()).toBe('Guest-1001');
    expect(etat.compteur).toEqual({ n: 1001 });
    expect(etat.comptes).toBe(2);
  });

  it('un anonyme déjà là tire aussi ; un compte (non anonyme) non : il choisit son pseudo', async () => {
    etat.utilisateur = { isAnonymous: true };
    expect(await numeroInvite()).toBe('Guest-1000');
    etat.utilisateur = { isAnonymous: false };
    expect(await numeroInvite()).toBeNull();
    expect(etat.compteur).toEqual({ n: 1000 });
  });
});

describe('publier()', () => {
  const PLACE = `classements/${E}/periodes/toujours/scores/élodie`;
  const ecrite = (justes: number, temps_ms: number) => ({ chemin: PLACE, donnees: { pseudo: 'Élodie', points: justes, justes, questions: 12, temps_ms, date: 'maintenant', bareme: 2, cle: 'élodie', periode: 'toujours' } });
  const compteur = { chemin: 'effectifs/toujours', donnees: { n: { [E]: { increment: 1 } }, epreuve: E, cle: 'élodie' }, options: { merge: true } };

  it('place créée : elle reçoit le score et le pseudo tel quel, et les joueurs classés de l’épreuve +1, dans la même transaction', async () => {
    expect(await publier(E, 'toujours', 'Élodie', s(11, 60_000))).toBe(true);
    expect(etat.ecrits).toEqual([ecrite(11, 60_000), compteur]);
  });

  it('place améliorée : le score seul, le compteur ne bouge pas ; place qui a déjà autant ou mieux : rien n’est écrit', async () => {
    etat.place = { pseudo: 'Élodie', ...s(10, 60_000), bareme: 2 };
    expect(await publier(E, 'toujours', 'Élodie', s(11, 60_000))).toBe(true);
    expect(etat.ecrits).toEqual([ecrite(11, 60_000)]);
    etat.ecrits = [];
    etat.place = { pseudo: 'Élodie', ...s(11, 60_000), bareme: 2 };
    expect(await publier(E, 'toujours', 'Élodie', s(11, 60_000))).toBe(true);
    expect(await publier(E, 'toujours', 'Élodie', s(10, 50_000))).toBe(true);
    expect(etat.ecrits).toEqual([]);
  });

  it('le compteur refusé par les règles : le score part seul (un compteur se recompte, un score perdu non)', async () => {
    etat.refusEffectifs = true;
    expect(await publier(E, 'toujours', 'Élodie', s(11, 60_000))).toBe(true);
    expect(etat.ecrits).toEqual([ecrite(11, 60_000)]);
  });
});

describe('publier() après un refus', () => {
  it('refusé, mais la place égale ou bat déjà le score : ce n’est pas un refus', async () => {
    etat.refus = { code: 'permission-denied' };
    // Le même score sous une autre casse (pseudo stocké « michel »).
    etat.place = { pseudo: 'michel', ...s(11, 60_000), bareme: 2 };
    expect(await publier(E, 'toujours', 'Michel', s(11, 60_000))).toBe(true);
    // Mieux en ligne (un autre appareil du pseudo).
    etat.place = { pseudo: 'Michel', ...s(11, 50_000), bareme: 2 };
    expect(await publier(E, 'toujours', 'Michel', s(11, 60_000))).toBe(true);
  });

  it('refusé et la place est moins bonne, ou absente : un vrai refus', async () => {
    etat.refus = { code: 'permission-denied' };
    etat.place = { pseudo: 'Michel', ...s(10, 60_000), bareme: 2 };
    expect(await publier(E, 'toujours', 'Michel', s(11, 60_000))).toBe(false);
    etat.place = null;
    expect(await publier(E, 'toujours', 'Ⓜichel', s(11, 60_000))).toBe(false);
  });

  // Barème 2 (décision « Barème et classements » du 12/11/2026, #30) : une
  // place du barème 1 (~1 000 points par juste) se compare en justes, comme
  // les règles la jugent (progresse) ; sinon publier conclurait « déjà mieux »
  // sans rien dire, à un score qu'elle ne bat pas.
  it('refusé devant une place du barème 1 : comparée en justes, jamais en points de proximité', async () => {
    etat.refus = { code: 'permission-denied' };
    // 189 justes (200 000 points au barème 1) ne battent pas 190 justes : un vrai refus.
    etat.place = { pseudo: 'Michel', points: 200_000, justes: 189, questions: 195, temps_ms: 900_000, bareme: 1 };
    expect(await publier(E, 'toujours', 'Michel', s(190, 900_000, 195))).toBe(false);
    // Sans barème (avant qu'il ne soit écrit) : de même.
    etat.place = { pseudo: 'Michel', points: 200_000, justes: 189, questions: 195, temps_ms: 900_000 };
    expect(await publier(E, 'toujours', 'Michel', s(190, 900_000, 195))).toBe(false);
    // 190 justes plus rapides en ligne : déjà mieux.
    etat.place = { pseudo: 'Michel', points: 190_351, justes: 190, questions: 195, temps_ms: 800_000, bareme: 1 };
    expect(await publier(E, 'toujours', 'Michel', s(190, 900_000, 195))).toBe(true);
  });

  it('hors ligne : il lève (l’envoi attend dans la file de src/vues/classement.ts)', async () => {
    etat.refus = { code: 'unavailable' };
    await expect(publier(E, 'toujours', 'Michel', s(11, 60_000))).rejects.toEqual({ code: 'unavailable' });
  });
});
