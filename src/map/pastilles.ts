// Pastilles des petits pays : un disque de taille constante à l'écran, avec une
// cible invisible de 44 px (taille de toucher minimale usuelle).
import type { GeoProjection } from 'd3-geo';
import { RAYON_TERRE_KM, versEcran } from './geo';
import type { Entite, Lieu, Transfo } from './types';

export const PASTILLE = {
  /** Rayon du disque visible (px CSS) : 7 px de diamètre, lisible sans couvrir les Caraïbes. */
  rayon_visible_px: 3.5,
  /** Rayon de la cible invisible : 44 px de diamètre. */
  rayon_cible_px: 22,
  /** Sous cette taille à l'écran (côté du carré de même aire que le plus grand polygone), pastille. */
  seuil_px: 10,
  /**
   * Un micro-État (pays.json) garde sa pastille tant que sa forme n'atteint pas
   * la taille de la cible : au-delà, la forme se touche seule et la cible
   * empiéterait sur ses voisins (Andorre et Singapour en gardaient une même au
   * zoom maximal).
   */
  micro_jusqua_px: 44,
  /**
   * Le disque n'est dessiné que sous cette taille (ou pour un micro-État) : au-dessus,
   * la forme se voit et la cible reste invisible. Au zoom 1 sur le téléphone, 164 pays
   * ont une cible ; dessiner tous les disques couvrait l'Europe et l'Afrique de points.
   */
  visible_sous_px: 4,
  /**
   * Sur un tracé, un disque dessiné ne gagne que sous le doigt : son rayon
   * visible et ~3 px de marge (le Vatican dans Rome) ; une cible invisible,
   * jamais (pick.ts). Décision « Toucher sur la terre ferme » : ce qu'on voit
   * est ce qui compte. À 11 px, il prenait la moitié de l'Italie au zoom 4 et
   * comptait juste pour Trinité un toucher sur le Venezuela.
   */
  rayon_sur_trace_px: 6.5,
  /**
   * Un micro-État enclavé ou collé à un voisin par la terre (Vatican, Monaco,
   * Saint-Marin, Liechtenstein, Andorre) n'a pas de cible en mer : son disque
   * grandit avec le zoom, jusqu'à rayon_max_px, sans dépasser part_voisin de
   * la taille à l'écran de son plus petit voisin, ni rayon_visible_px × k
   * (au zoom 1, rien ne grandit, quel que soit l'écran ; au zoom 4, l'Italie fait
   * 22 px : le Vatican garde 3,5 px ; au zoom 33, il atteint 22 px). Décision
   * « Micro-États enclavés : disque qui grandit » (22/12/2026) : 13 px de
   * cible sur la terre, quel que soit le zoom, ne se touchaient pas au doigt.
   */
  rayon_max_px: 22,
  part_voisin: 0.15,
} as const;

/** Statuts qui reçoivent une pastille : ceux qu'on demandera de toucher. */
const AVEC_PASTILLE = new Set(['jouable', 'optionnel']);

/**
 * Taille à l'écran (px) du plus grand polygone. Equal Earth conserve les aires :
 * aire projetée = stéradians × échelle² (vérifié à 1e-4 près sur les données).
 * En Mercator (terrain local), elle sous-estime de cos φ (6,6 % sur l'île de
 * La Réunion) : une borne basse, ce que demandent les seuils.
 */
export function tailleEcranPx(pays: Lieu, echelle: number, k: number): number {
  return (Math.sqrt(pays.partie_max_km2) / RAYON_TERRE_KM) * echelle * k;
}

export function aPastille(pays: Lieu, echelle: number, k: number): boolean {
  if (!AVEC_PASTILLE.has(pays.statut)) return false;
  const taille = tailleEcranPx(pays, echelle, k);
  return taille < PASTILLE.seuil_px || (pays.micro && taille < PASTILLE.micro_jusqua_px);
}

/** Une pastille : son pays et son centre en coordonnées de base (zoom 1). */
export interface Pastille {
  id: string;
  bx: number;
  by: number;
  /** Disque dessiné (sinon cible seule). */
  visible: boolean;
  /** Rayon du disque dessiné à l'écran (px CSS) au zoom du calcul : rayon_visible_px, plus pour un micro-État enclavé. */
  rayon_px: number;
}

/** Sur un tracé, le disque gagne jusqu'à ce rayon de son centre (le disque et ~3 px de marge). */
export function rayonSurTrace(p: { rayon_px?: number }): number {
  return (p.rayon_px ?? PASTILLE.rayon_visible_px) + PASTILLE.rayon_sur_trace_px - PASTILLE.rayon_visible_px;
}

/** La cible d'une pastille (en mer) : 44 px, ou le disque et sa marge s'il est plus grand. */
export function rayonCible(p: { rayon_px?: number }): number {
  return Math.max(PASTILLE.rayon_cible_px, rayonSurTrace(p));
}

/** Les voisins par la terre d'un micro-État (hors micro-États), par tableau d'entités : calculés une fois. */
const voisinsTerre = new WeakMap<readonly Entite<Lieu>[], Map<string, Lieu[]>>();

function voisinsDe(entites: readonly Entite<Lieu>[]): Map<string, Lieu[]> {
  let m = voisinsTerre.get(entites);
  if (m) return m;
  const parId = new Map(entites.map((e) => [e.pays.id, e.pays]));
  m = new Map();
  for (const { pays } of entites) {
    if (!pays.micro || !pays.voisins?.length) continue;
    const v = pays.voisins.map((id) => parId.get(id)).filter((l): l is Lieu => !!l && !l.micro);
    if (v.length) m.set(pays.id, v);
  }
  voisinsTerre.set(entites, m);
  return m;
}

/**
 * Rayons des disques : rayon_visible_px, sauf un micro-État collé à un voisin
 * (part_voisin de son plus petit voisin, au plus rayon_visible_px × k et
 * rayon_max_px). Deux disques
 * ne se chevauchent jamais en grandissant : chacun s'arrête à mi-distance du
 * plus proche (sans descendre sous rayon_visible_px).
 */
function poserRayons(res: Pastille[], entites: readonly Entite<Lieu>[], echelle: number, k: number): void {
  const voisins = voisinsDe(entites);
  for (const p of res) {
    const v = p.visible ? voisins.get(p.id) : undefined;
    if (!v) continue;
    const plusPetit = Math.min(...v.map((l) => tailleEcranPx(l, echelle, k)));
    // Borné aussi par le zoom (3,5 px × k) : au zoom de départ, rien ne grandit, même quand un grand écran montre déjà la France sur 130 px.
    let r = Math.min(PASTILLE.rayon_max_px, PASTILLE.part_voisin * plusPetit, PASTILLE.rayon_visible_px * k);
    if (r <= PASTILLE.rayon_visible_px) continue;
    for (const q of res) {
      if (q === p || !q.visible) continue;
      r = Math.min(r, (Math.hypot(q.bx - p.bx, q.by - p.by) * k) / 2);
    }
    p.rayon_px = Math.max(PASTILLE.rayon_visible_px, r);
  }
}

export function calculerPastilles(entites: readonly Entite<Lieu>[], proj: GeoProjection, k: number): Pastille[] {
  const echelle = proj.scale();
  const res: Pastille[] = [];
  for (const { pays } of entites) {
    if (!aPastille(pays, echelle, k)) continue;
    const p = proj(pays.point);
    const visible = pays.micro || tailleEcranPx(pays, echelle, k) < PASTILLE.visible_sous_px;
    if (p) res.push({ id: pays.id, bx: p[0], by: p[1], visible, rayon_px: PASTILLE.rayon_visible_px });
  }
  poserRayons(res, entites, echelle, k);
  return res;
}

/**
 * La pastille dont la cible contient le point ; si plusieurs, la plus proche
 * du doigt. Rayon de la cible : rayon s'il est donné, sinon celui de chaque
 * pastille (rayonCible).
 */
export function pastilleLaPlusProche(
  pastilles: readonly Pastille[],
  t: Transfo,
  x: number,
  y: number,
  rayon?: number,
): { id: string; distance_px: number; rayon_px: number } | null {
  let meilleure: { id: string; distance_px: number; rayon_px: number } | null = null;
  for (const p of pastilles) {
    const [ex, ey] = versEcran(t, p.bx, p.by);
    const d = Math.hypot(ex - x, ey - y);
    if (d <= (rayon ?? rayonCible(p)) && (!meilleure || d < meilleure.distance_px)) meilleure = { id: p.id, distance_px: d, rayon_px: p.rayon_px ?? PASTILLE.rayon_visible_px };
  }
  return meilleure;
}
