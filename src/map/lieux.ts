// Index commun des zones d'une carte (étude J2, § 4.2) : pays (ou communes) et
// zones marines, par id. ecran, vise, montrer et marquer des trois rendus le
// lisent pour les uns comme pour les autres, et noter (pick.ts), qui y trouve
// la couche de sa cible.
// Les ids des mers (8 lettres minuscules) ne recoupent aucun id de pays.json
// (tests/donnees-mers.test.ts).
import type { Position } from 'geojson';
import type { DonneesCarte } from './donnees';
import { anneauPrincipal, centreEmprise, contourEmprise, RAYON_TERRE_KM, recentrerBande } from './geo';
import { empriseMer } from './mers';
import { tailleEcranPx } from './pastilles';
import type { Forme, Lieu, Mer } from './types';
import { COTE_VILLE_KM, FORME_VILLE } from './villes';

/**
 * La couche d'une zone : celle des pays (donnees.entites), la couche marine
 * (donnees.mers) ou la couche physique du J5 (fleuves, montagnes, déserts,
 * détroits ; étude 2026-11-25-j5-conception.md, § 13.1), vide tant que son
 * lot de données n'est pas livré : indexLieux ne la donne encore à aucune zone ;
 * ou les villes (donnees.villes, J4) : des points, sans tracé.
 */
export type CoucheLieu = 'pays' | 'mers' | 'physique' | 'villes';

export interface LieuIndexe {
  lieu: Lieu;
  forme: Forme;
  couche: CoucheLieu;
  /** Sa place dans donnees.entites ou donnees.mers (les calques du Canvas, les formes du maillage WebGL). */
  i: number;
}

/** id → zone, pays d'abord : un id commun aux deux couches (aucun aujourd'hui) resterait au pays. */
export function indexLieux(d: Pick<DonneesCarte<Lieu>, 'entites' | 'mers' | 'villes'>): Map<string, LieuIndexe> {
  const index = new Map<string, LieuIndexe>();
  d.entites.forEach((e, i) => index.set(e.pays.id, { lieu: e.pays, forme: e.forme, couche: 'pays', i }));
  d.mers.forEach((e, i) => {
    if (!index.has(e.pays.id)) index.set(e.pays.id, { lieu: e.pays, forme: e.forme, couche: 'mers', i });
  });
  d.villes?.forEach((v, i) => index.set(v.id, { lieu: v, forme: FORME_VILLE, couche: 'villes', i }));
  return index;
}

/**
 * Le point et le contour d'une zone à cadrer entière (montrerZone des trois
 * rendus) : un pays, son point d'étiquette et son polygone principal
 * (anneauPrincipal : la Sicile comprise, la Guyane non) ; une mer, le milieu
 * et le bord de son emprise entière (étude J2, § 4.5 : pas la moitié du
 * Pacifique), une bande de 360° (l'Arctique, l'Austral) recentrée sur lon,
 * la rotation du moment. null : une mer inconnue de la couche.
 */
export function contourZone(li: LieuIndexe, mers: readonly Mer[], lon: number): { point: [number, number]; contour: readonly Position[] } | null {
  if (li.couche === 'mers') {
    const e = empriseMer(li.lieu.id, mers);
    if (!e) return null;
    const b = recentrerBande(e, lon);
    return { point: centreEmprise(b), contour: contourEmprise(b) };
  }
  return { point: [li.lieu.point[0], li.lieu.point[1]], contour: contourPrincipal(li) };
}

/** Le polygone principal d'une zone (anneauPrincipal) ; aucun point pour une ville. */
export const contourPrincipal = (li: LieuIndexe): readonly Position[] => (li.couche === 'villes' ? [] : anneauPrincipal(li.forme, li.lieu.point));

/** Le côté (px) d'une zone à cadrer, au zoom k : son plus grand polygone (tailleEcranPx) ; une ville, sa région (COTE_VILLE_KM). */
export const tailleCadree = (li: LieuIndexe, echelle: number, k: number): number =>
  li.couche === 'villes' ? (COTE_VILLE_KM / RAYON_TERRE_KM) * echelle * k : tailleEcranPx(li.lieu, echelle, k);
