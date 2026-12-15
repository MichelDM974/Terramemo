// Étiquettes d'une correction (#37, décision « Étiquettes après une faute ») :
// leur place sur la carte (src/map/etiquettes.ts, placerEtiquettes, pur) et
// leur texte par sujet (src/vues/sujets.ts, etiquette). Les vues qui les posent :
// nommer-vue (Reconnaître), et le même etiqueterFaute dans le quiz, le Chrono,
// Trouver.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lireCapitales, type LigneCapitales, type NomsCapitales } from '../src/map/capitales';
import { ETIQUETTE, placerEtiquettes } from '../src/map/etiquettes';
import { etiqueterFaute, etiqueterJuste, etiquetteUtile } from '../src/vues/commun';
import { rendu } from '../src/vues/sujets';

const CAP = lireCapitales(
  JSON.parse(readFileSync('public/geo/capitales.json', 'utf8')) as LigneCapitales[],
  JSON.parse(readFileSync('public/geo/capitales.fr.json', 'utf8')) as NomsCapitales,
);
const NOMS = JSON.parse(readFileSync('public/geo/noms.fr.json', 'utf8')) as Record<string, string>;

describe('placerEtiquettes', () => {
  const e = ETIQUETTE.ecart;
  it('au-dessus du point, centrée ; un point hors de la carte : rien', () => {
    expect(placerEtiquettes([{ point: [200, 200], l: 80, h: 20 }], 400, 400)).toEqual([{ x: 160, y: 200 - e - 20 }]);
    expect(placerEtiquettes([{ point: [500, 200], l: 80, h: 20 }, { point: null, l: 80, h: 20 }], 400, 400)).toEqual([null, null]);
  });

  it('près du bord haut : dessous ; sous une barre (obstacle) : à côté ; deux étiquettes ne se couvrent pas', () => {
    expect(placerEtiquettes([{ point: [200, 10], l: 80, h: 20 }], 400, 400)[0]).toEqual({ x: 160, y: 10 + e });
    // Trop haut pour être au-dessus, une barre juste dessous (de 30 à 400) : à droite du point.
    const [p] = placerEtiquettes([{ point: [200, 20], l: 80, h: 20 }], 400, 400, [{ x: 0, y: 30, l: 400, h: 370 }]);
    expect(p).toEqual({ x: 200 + e, y: 10 });
    const [a, b] = placerEtiquettes(
      [
        { point: [200, 200], l: 80, h: 20 },
        { point: [205, 200], l: 80, h: 20 },
      ],
      400,
      400,
    );
    expect(a).toEqual({ x: 160, y: 200 - e - 20 });
    expect(b).toEqual({ x: 165, y: 200 + e });
  });

  it('aucune place libre : la première, ramenée dans la carte', () => {
    const [p] = placerEtiquettes([{ point: [395, 395], l: 80, h: 20 }], 400, 400, [{ x: 0, y: 0, l: 400, h: 400 }]);
    expect(p).toEqual({ x: 400 - ETIQUETTE.retrait - 80, y: 395 - e - 20 });
  });
});

describe('le texte, par sujet', () => {
  const d = { noms: NOMS, capitales: CAP };
  it('pays : le nom ; capitales : « Niger · Niamey », la capitale montrée pour la cible', () => {
    expect(rendu('pays', d).etiquette('NER')).toEqual({ texte: 'Niger' });
    const r = rendu('capitales', d, { epreuve: true });
    expect(r.etiquette('NER')).toEqual({ texte: 'Niger · Niamey' });
    expect(r.etiquette('LKA').texte).toMatch(/^Sri Lanka · /);
    // La Bolivie en épreuve : La Paz, la capitale de l'énoncé.
    expect(r.enonce('BOL').objet).toEqual({ texte: 'La Paz' });
    expect(r.etiquette('BOL')).toEqual({ texte: 'Bolivie · La Paz' });
  });

  it('etiqueterFaute : la bonne réponse en vert, le lieu faux en rouge ; rien de faux sans lieu touché', () => {
    const poses: string[] = [];
    const carte = { etiqueter: (id: string, e: { texte: string }, c: string) => void poses.push(`${id}:${c}:${e.texte}`) };
    const r = rendu('pays', d);
    etiqueterFaute(carte, r, 'NER', 'LKA');
    etiqueterFaute(carte, r, null, 'FRA');
    etiqueterFaute(carte, r, 'ESP', 'ESP');
    expect(poses).toEqual(['LKA:juste:Sri Lanka', 'NER:faux:Niger', 'FRA:juste:France', 'ESP:juste:Espagne']);
  });

  it('etiqueterJuste : après une bonne réponse, seulement si l’étiquette dit plus que le nom', () => {
    const poses: string[] = [];
    const carte = { etiqueter: (id: string, e: { texte: string }, c: string) => void poses.push(`${id}:${c}:${e.texte}`) };
    const pays = rendu('pays', d);
    const cap = rendu('capitales', d, { epreuve: true });
    expect(etiquetteUtile(pays, 'NER')).toBe(false);
    expect(etiquetteUtile(cap, 'NER')).toBe(true);
    // Un drapeau : le nom seul, mais l'image en tête.
    expect(etiquetteUtile({ lieu: () => 'Niger', etiquette: () => ({ texte: 'Niger', image: 'ner.svg' }) }, 'NER')).toBe(true);
    etiqueterJuste(carte, pays, 'NER');
    etiqueterJuste(carte, cap, 'NER');
    expect(poses).toEqual(['NER:juste:Niger · Niamey']);
  });
});
