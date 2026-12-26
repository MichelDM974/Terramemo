import { describe, expect, it } from 'vitest';
import { CHOIX_DEFAUT } from '../src/direct/choix';
import { ALPHABET_CODE, classement, CORRECTION_MS, GRACE_MS, hoteAttendu, lireCode, nouveauCode, phase, prochainGeste, refusEntree, tousOntRepondu, type Salle } from '../src/direct/salle';

// L'état d'une salle en direct (#9) : phases, avancée menée par l'hôte, relève,
// joueur parti, classement.

const Q = [{ delai_ms: 10_000 }, { delai_ms: 10_000 }];
const j = (nom: string, arrive: number, la = true) => ({ nom, arrive, la });
const rep = (juste: boolean, temps_ms: number) => ({ choisi: 'FRA', juste, temps_ms });
const salle = (x: Partial<Salle> = {}): Salle => ({
  v: 1,
  hote: 'a',
  etat: 'partie',
  choix: CHOIX_DEFAUT,
  joueurs: { a: j('Anne', 1), b: j('Bob', 2), c: j('Chloé', 3) },
  partants: { a: true, b: true },
  tour: { i: 0, debut: 1000 },
  ...x,
});

describe('avancée', () => {
  it('décompte, question, correction, fin', () => {
    expect(phase(salle(), 900)).toBe('decompte');
    expect(phase(salle(), 1000)).toBe('question');
    expect(phase(salle({ tour: { i: 0, debut: 1000, fin: 5000 } }), 5000)).toBe('correction');
    expect(phase(salle({ etat: 'fini' }), 0)).toBe('fini');
    expect(phase(salle({ etat: 'salon' }), 0)).toBe('salon');
  });

  it('la correction attend tous les joueurs de la partie, pas un arrivant (c)', () => {
    expect(tousOntRepondu(salle({ reponses: { q0: { a: rep(true, 1) } } }))).toBe(false);
    const s = salle({ reponses: { q0: { a: rep(true, 1), b: rep(false, 2) } } });
    expect(tousOntRepondu(s)).toBe(true);
    expect(prochainGeste(s, Q, 3000)).toEqual({ geste: { type: 'corriger' }, dans: 0 });
  });

  it('un joueur déconnecté n’est plus attendu ; sans réponse, le délai et sa marge', () => {
    const joueurs = { a: j('Anne', 1), b: j('Bob', 2, false) };
    expect(tousOntRepondu(salle({ joueurs, reponses: { q0: { a: rep(true, 1) } } }))).toBe(true);
    expect(prochainGeste(salle(), Q, 3000)).toEqual({ geste: { type: 'corriger' }, dans: 8000 + GRACE_MS });
  });

  it('après la correction : la suivante, puis la fin', () => {
    expect(prochainGeste(salle({ tour: { i: 0, debut: 0, fin: 5000 } }), Q, 6000)).toEqual({ geste: { type: 'suivante', i: 1 }, dans: CORRECTION_MS - 1000 });
    expect(prochainGeste(salle({ tour: { i: 1, debut: 0, fin: 5000 } }), Q, 99_000)).toEqual({ geste: { type: 'finir' }, dans: 0 });
    expect(prochainGeste(salle({ etat: 'salon' }), Q, 0)).toBeNull();
  });

  it('hôte parti : le plus ancien présent mène ; salle vide : personne', () => {
    expect(hoteAttendu(salle())).toBe('a');
    expect(hoteAttendu(salle({ joueurs: { a: j('A', 1, false), c: j('C', 3), b: j('B', 2) } }))).toBe('b');
    expect(hoteAttendu(salle({ joueurs: { a: j('A', 1, false) } }))).toBeNull();
  });
});

describe('classement', () => {
  it('les justes, puis le temps ; sans réponse : fausse, tout le délai ; égalité parfaite : même rang', () => {
    const s = salle({
      partants: { a: true, b: true, c: true },
      reponses: { q0: { a: rep(true, 4000), b: rep(true, 2000), c: rep(false, 100) }, q1: { a: rep(false, 1000), b: rep(false, 3000) } },
    });
    expect(classement(s, Q).map((l) => [l.uid, l.justes, l.temps_ms, l.rang])).toEqual([
      ['a', 1, 5000, 1],
      ['b', 1, 5000, 1],
      ['c', 0, 10_100, 3],
    ]);
    expect(classement(s, Q, 1)[0]!.uid).toBe('b');
  });

  it('un temps menti est borné par le délai', () => {
    const s = salle({ reponses: { q0: { a: rep(true, -50), b: rep(true, 1e9) } } });
    expect(classement(s, Q, 1).map((l) => l.temps_ms)).toEqual([0, 10_000]);
  });
});

describe('entrée et code', () => {
  it('refuse une salle introuvable, pleine ou d’une autre version ; laisse revenir un joueur', () => {
    const joueurs = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`u${i}`, j(`J${i}`, i)]));
    expect(refusEntree(null, 'z')).toBe('introuvable');
    expect(refusEntree(salle({ v: 2 }), 'z')).toBe('version');
    expect(refusEntree(salle({ joueurs }), 'z')).toBe('pleine');
    expect(refusEntree(salle({ joueurs }), 'u3')).toBeNull();
    expect(refusEntree(salle(), 'z')).toBeNull();
  });

  it('un code neuf se relit, tapé en minuscules avec un tiret', () => {
    const c = nouveauCode();
    expect(c).toMatch(new RegExp(`^[${ALPHABET_CODE}]{8}$`));
    expect(lireCode(`${c.slice(0, 4)}-${c.slice(4)}`.toLowerCase())).toBe(c);
    for (const x of [undefined, '', 'ABC', 'ABCDEFG0', 'ABCDEFGHJ']) expect(lireCode(x)).toBeNull();
  });
});
