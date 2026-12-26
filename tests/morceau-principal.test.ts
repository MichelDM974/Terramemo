// Le morceau principal ne porte pas ce qui ne sert qu'aux fiches des lieux (#34, étude
// docs/etudes/2026-11-16-fiche-lieu-conception.md, § 6.1 et § 19) : la lecture des fichiers des
// fiches, la ligne de faits de la barre, les nombres, les lignes relues et les textes partent avec
// le morceau de la fiche (src/vues/fiche.ts, import() dynamique). Un seul import statique depuis
// le morceau principal les y ramènerait sans bruit (Vite ne dit rien sous 500 Ko) : ce test suit
// les imports statiques depuis src/main.ts, les imports de types exceptés (effacés au build).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Les modules que src/main.ts atteint par des imports statiques de valeurs (chemins relatifs à la racine). */
function atteints(depart: string): Set<string> {
  const vus = new Set<string>();
  const pile = [depart];
  while (pile.length) {
    const f = pile.pop()!;
    if (vus.has(f)) continue;
    vus.add(f);
    if (!f.endsWith('.ts')) continue;
    const code = readFileSync(f, 'utf8');
    for (const m of code.matchAll(/^\s*(import|export)\s+([^;]*?)\s+from\s+['"]([^'"]+)['"]/gm)) {
      const clause = m[2]!.trim();
      // import type { … }, export type { … } ; ou { type A, type B } : rien au build.
      if (clause.startsWith('type ')) continue;
      const accolades = /^\{([\s\S]*)\}$/.exec(clause);
      if (accolades && accolades[1]!.split(',').map((x) => x.trim()).filter(Boolean).every((x) => x.startsWith('type '))) continue;
      const spec = m[3]!;
      if (!spec.startsWith('.')) continue;
      const base = join(dirname(f), spec);
      const cible = [base, `${base}.ts`].find((c) => existsSync(c) && !c.endsWith('.css'));
      if (cible && /\.(ts|json)$/.test(cible)) pile.push(relative('.', cible));
    }
  }
  return vus;
}

describe('le morceau principal', () => {
  const vus = atteints('src/main.ts');

  it('le parcours voit bien le morceau principal (la vue de la carte, la navigation, les textes)', () => {
    for (const f of ['src/vues/explorer.ts', 'src/navigation.ts', 'src/vues/textes.fr.json', 'src/fiches/chargeur.ts', 'src/fiches/sorte.ts']) expect(vus, f).toContain(f);
  });

  it('ne porte rien de ce qui ne sert qu’aux fiches : tout part avec le morceau de la fiche, chargé avec les données', () => {
    const fiches = ['src/vues/fiche.ts', 'src/vues/situation.ts', 'src/fiches/donnees.ts', 'src/fiches/format.ts', 'src/fiches/barre.ts', 'src/fiches/relues.ts', 'src/vues/textes-fiche.ts', 'src/vues/textes-fiche.fr.json'];
    expect(fiches.filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas le rendu des silhouettes : un morceau chargé à la demande avec silhouettes.json (sujets.ts, chargerSilhouettes)', () => {
    expect(vus.has('src/vues/silhouettes.ts')).toBe(false);
  });

  it('ne porte pas les voisins : leur rendu, leur question, leur partie pure et leurs textes, un morceau chargé à la demande (commun.ts, chargerVoisins)', () => {
    const voisins = ['src/vues/voisins.ts', 'src/exercices/voisins.ts', 'src/vues/textes-voisins.ts', 'src/vues/textes-voisins.fr.json'];
    expect(voisins.filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas les ordres de grandeur : leur partie pure (curseur, juste, leurres, nombres), chargée à la demande avec leurs chiffres (chargeur.ts, chargerGrandeurs)', () => {
    expect(vus.has('src/exercices/grandeurs.ts')).toBe(false);
    // Leur vue (le curseur, leur rendu) et ses textes, chargés à la demande avec eux (commun.ts, chargerCurseur).
    expect(['src/vues/curseur.ts', 'src/vues/textes-grandeurs.ts', 'src/vues/textes-grandeurs.fr.json'].filter((f) => vus.has(f))).toEqual([]);
    expect(readFileSync('src/vues/commun.ts', 'utf8')).toMatch(/import\('\.\/curseur'\)/);
    // Le chargeur l'atteint par un import() et des types seuls.
    expect(readFileSync('src/fiches/chargeur.ts', 'utf8')).toMatch(/import\('\.\.\/exercices\/grandeurs'\)/);
  });

  it('ne porte pas le rendu webgl ni son maillage (earcut) : au choix dans ⚙, un morceau que le rendu par défaut ne télécharge pas (main.ts)', () => {
    const webgl = ['src/map/relais-webgl.ts', 'src/map/carte-webgl.ts', 'src/map/maillage.ts', 'src/map/maillage-mers.ts'];
    expect(webgl.filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas les textes des erreurs des comptes : seul src/sync/erreurs.ts les lit, dans les morceaux des comptes', () => {
    expect(['src/sync/erreurs.ts', 'src/vues/textes-erreurs.ts', 'src/vues/textes-erreurs.fr.json'].filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas les textes de la vue Compte : seuls ses morceaux les lisent (src/vues/compte.ts, src/sync/erreurs.ts)', () => {
    expect(['src/vues/compte.ts', 'src/vues/textes-compte.ts', 'src/vues/textes-compte.fr.json'].filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas l’écran Crédits ni ses textes : un morceau chargé à la demande (main.ts, vueALaDemande)', () => {
    const credits = ['src/vues/credits.ts', 'src/vues/textes-credits.ts', 'src/vues/textes-credits.fr.json', 'package.json'];
    expect(credits.filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte pas la partie en direct (#9), ni sa salle, ni ses textes : un morceau chargé à la demande (main.ts, vueALaDemande)', () => {
    const direct = ['src/vues/direct.ts', 'src/direct/reseau.ts', 'src/direct/salle.ts', 'src/direct/choix.ts', 'src/vues/textes-direct.ts', 'src/vues/textes-direct.fr.json'];
    expect(direct.filter((f) => !existsSync(f))).toEqual([]);
    expect(direct.filter((f) => vus.has(f))).toEqual([]);
  });

  it('ne porte du défi par lien (#9) que la graine et le bouton du bilan : la vue, le lien et ses textes viennent à la demande', () => {
    expect(['src/epreuve/graine.ts', 'src/vues/defier.ts'].filter((f) => !vus.has(f))).toEqual([]);
    const defi = ['src/vues/defi.ts', 'src/epreuve/defi.ts', 'src/vues/textes-defi.ts', 'src/vues/textes-defi.fr.json'];
    expect(defi.filter((f) => !existsSync(f))).toEqual([]);
    expect(defi.filter((f) => vus.has(f))).toEqual([]);
  });
});
