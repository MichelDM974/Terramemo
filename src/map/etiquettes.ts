// Étiquettes d'une correction (#37, décision « Étiquettes après une faute ») :
// après une réponse fausse, le lieu faux (en rouge) et la bonne réponse (en
// vert) portent sur la carte une étiquette d'une ligne, le nom puis la donnée
// du sujet (« Niger · Niamey », « Sri Lanka · 65 610 km² » ; un drapeau en
// miniature pour les drapeaux). Une couche HTML au-dessus de la carte
// (div.carte-etiquettes dans son hôte), la même pour les rendus canvas,
// webgl, g et css : posée à l'arrêt seulement, cachée pendant un geste ou un
// vol, comme les noms des lignes (noms-lignes.ts). Effacée avec les marques.
// Le texte vient du rendu du sujet (sujets.ts, etiquette) : la carte ne
// nomme rien elle-même.
import type { Boite } from './lignes';
import { obstaclesDessus } from './noms-lignes';

/** Ce qu'écrit une étiquette : le texte d'une ligne, et une image en tête (le drapeau). */
export interface EtiquetteCarte {
  texte: string;
  image?: string | null;
}

/**
 * Écart (px CSS) entre le point d'un lieu et son étiquette (au-delà de l'anneau d'une petite zone, 16 px de rayon),
 * retrait du bord de la carte, marge entre deux étiquettes.
 */
export const ETIQUETTE = { ecart: 18, retrait: 4, espace: 4 } as const;

const croise = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * La place de chaque étiquette (coin haut gauche), dans l'ordre donné : au-dessus de son point, sinon dessous, à
 * droite, à gauche — la première dans la carte (l × h, au retrait près) qui ne couvre ni un obstacle ni une étiquette
 * déjà posée ; aucune : la première, ramenée dans la carte. null : point hors de la carte (rien à montrer). Pur.
 */
export function placerEtiquettes(
  items: readonly { point: [number, number] | null; l: number; h: number }[],
  l: number,
  h: number,
  obstacles: readonly Boite[] = [],
): ({ x: number; y: number } | null)[] {
  const { ecart: e, retrait: r, espace } = ETIQUETTE;
  const prises: Boite[] = [];
  return items.map((it) => {
    const p = it.point;
    if (!p || !(p[0] >= 0 && p[0] <= l && p[1] >= 0 && p[1] <= h)) return null;
    const [px, py] = p;
    const places: Boite[] = [
      { x: px - it.l / 2, y: py - e - it.h, l: it.l, h: it.h },
      { x: px - it.l / 2, y: py + e, l: it.l, h: it.h },
      { x: px + e, y: py - it.h / 2, l: it.l, h: it.h },
      { x: px - e - it.l, y: py - it.h / 2, l: it.l, h: it.h },
    ];
    const dedans = (b: Boite) => b.x >= r && b.y >= r && b.x + b.l <= l - r && b.y + b.h <= h - r;
    const libre = (b: Boite) => !obstacles.some((o) => croise(b, o)) && !prises.some((o) => croise(b, o));
    let b = places.find((x) => dedans(x) && libre(x));
    if (!b) {
      const a = places[0] as Boite;
      b = { ...a, x: Math.max(r, Math.min(a.x, l - r - a.l)), y: Math.max(r, Math.min(a.y, h - r - a.h)) };
    }
    prises.push({ x: b.x - espace, y: b.y - espace, l: b.l + 2 * espace, h: b.h + 2 * espace });
    return { x: b.x, y: b.y };
  });
}

interface Posee {
  id: string;
  classe: string;
  el: HTMLSpanElement;
}

export class CoucheEtiquettes {
  private readonly el: HTMLDivElement;
  private posees: Posee[] = [];

  constructor(private readonly hote: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'carte-etiquettes';
    // La rétroaction (région aria-live de la barre) nomme déjà les deux lieux.
    this.el.setAttribute('aria-hidden', 'true');
    this.el.hidden = true;
    hote.append(this.el);
  }

  get nombre(): number {
    return this.posees.length;
  }

  /** Une étiquette sur le lieu id (classe : juste, faux) ; une seconde sur le même lieu remplace la première. */
  poser(id: string, e: EtiquetteCarte, classe: string): void {
    this.posees = this.posees.filter((p) => {
      if (p.id !== id) return true;
      p.el.remove();
      return false;
    });
    const s = document.createElement('span');
    s.className = `carte-etiquette ${classe}`;
    s.dataset.id = id;
    if (e.image) {
      const img = document.createElement('img');
      img.className = 'carte-etiquette-image';
      img.src = e.image;
      img.alt = '';
      img.decoding = 'async';
      s.append(img);
    }
    s.append(document.createTextNode(e.texte));
    this.el.append(s);
    // La bonne réponse posée la première : elle prend la meilleure place.
    if (classe === 'juste') this.posees.unshift({ id, classe, el: s });
    else this.posees.push({ id, classe, el: s });
    this.el.dataset.etiquettes = String(this.posees.length);
  }

  vider(): void {
    for (const p of this.posees) p.el.remove();
    this.posees = [];
    this.el.hidden = true;
    this.el.dataset.etiquettes = '0';
  }

  /** À l'arrêt : chaque étiquette près du point de son lieu à l'écran (ecran), hors des barres posées sur la carte. */
  placer(ecran: (id: string) => [number, number] | null, l: number, h: number, autres: readonly Boite[] = []): void {
    if (!this.posees.length) {
      this.el.hidden = true;
      return;
    }
    this.el.hidden = false;
    const items = this.posees.map((p) => ({ point: ecran(p.id), l: p.el.offsetWidth, h: p.el.offsetHeight }));
    const places = placerEtiquettes(items, l, h, [...obstaclesDessus(this.hote), ...autres]);
    this.posees.forEach((p, i) => {
      const x = places[i];
      p.el.hidden = !x;
      if (x) p.el.style.transform = `translate(${Math.round(x.x)}px, ${Math.round(x.y)}px)`;
    });
  }

  /** Pendant un geste ou un vol : rien de montré. */
  cacher(): void {
    this.el.hidden = true;
  }

  detruire(): void {
    this.el.remove();
  }
}
