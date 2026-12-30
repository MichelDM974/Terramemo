// L'affichage d'une question du quiz (quiz.ts) et d'une partie en direct
// (direct.ts, #9), sans rien de la partie elle-même (ni délai, ni score) : la
// consigne (le rendu du sujet, sujets.ts), la grille 2 × 2 des choix, la zone
// allumée ou la vue du monde, puis la correction sur la carte et sur les
// boutons, et son texte.
import { SEUIL_VILLE_QUIZ_KM, type Note } from '../map/pick';
import type { Lieu, Ville } from '../map/types';
import { paysDeVille } from '../map/villes';
import type { Question, SujetQuiz } from '../quiz/types';
import type { Terrain } from '../terrains';
import { anneauSiPetite, anneauZone, creer, etiqueterFaute, etiqueterJuste, optionsNoter, pastillesPour, pointTouche, poserContenu, poserEnonce, RAYON_TOUCHE_PX, texteAdmis, texteFauxEpreuve, zonesDuSujet, type ContexteVue } from './commun';
import { allumerZone } from './nommer';
import { NB_CHOIX } from './qcm';
import { rendu, type Contenu, type RenduSujet } from './sujets';
import { remplir, textes } from './textes';

const Q = textes.quiz;
const E = textes.epreuves;
const TT = textes.toucher;
const D = textes.drapeaux;
const V = textes.villes;

/** Ce qui a été répondu, pour la correction. */
export type Repondu =
  /** Délai écoulé, sans réponse. */
  | { expire: true }
  /** Un choix de la grille. */
  | { choisi: string; juste: boolean }
  /** Un toucher : le lieu touché, et sa note quand on l'a (elle dit la distance ; perdue si la page a été rechargée). */
  | { touche: string | null; juste: boolean; note?: Note | null };

export interface AfficheurQuestion {
  consigne: HTMLElement;
  grille: HTMLElement;
  /** Les rendus et les zones de ces questions : avant la première poser(). */
  preparer(questions: readonly Question[]): void;
  /** Le rendu du sujet de cette question (préparée). */
  rendu(q: Question): RenduSujet;
  /** Les adresses des images de ces questions : le drapeau d'un énoncé, ceux des choix. */
  images(questions: readonly Question[]): string[];
  /** Montre la question, ses choix désactivés ; rend ses images pas encore chargées. */
  poser(q: Question): HTMLImageElement[];
  /** Les choix se touchent-ils ? */
  activer(oui: boolean): void;
  /** Note un toucher sur la carte pour cette question. */
  noter(q: Question, x: number, y: number): Note;
  /** La correction : la bonne réponse en vert, la mauvaise en rouge ; rend la rétroaction à écrire (ecrireRetro ; `lu` : aux lecteurs d'écran seuls). */
  corriger(q: Question, r: Repondu): { juste: boolean; texte: string; lu?: boolean | 'suite' };
}

/**
 * Une ville dont le pays suffit (Question.auPays) : juste comme une ville (à 100 km au plus, donc aussi en mer devant le
 * port ou de l'autre côté d'une frontière), ou dans un de ses pays, noté comme un pays (petits pays, zones contestées).
 * Juste, la distance est celle de la ville ; faux, `pick` est le pays touché et la distance celle du bord du bon pays.
 */
export function noterAuPays(noter: (id: string) => Note, ville: Pick<Ville, 'id' | 'pays'>): Note {
  const n = noter(ville.id);
  if (n.juste) return n;
  const pays = paysDeVille(ville).map(noter);
  const ok = pays.find((p) => p.juste);
  if (ok) return { ...n, juste: true, via: ok.via, pick: { id: ville.id, via: 'trace', distance_px: 0 } };
  const km = pays.flatMap((p) => p.distance_km ?? []);
  return { ...n, pick: pays[0]!.pick, distance_km: km.length ? Math.min(...km) : null };
}

/** `barre` : la barre où vivent la consigne et la grille (la carte se centre au-dessus d'elle) ; `surChoix` : un choix touché. */
export function creerAfficheur(ctx: ContexteVue, t: Terrain, barre: () => HTMLElement, surChoix: (id: string) => void): AfficheurQuestion {
  const consigne = creer('div', { class: 'essai-consigne' });
  const boutons = Array.from({ length: NB_CHOIX }, () => creer('button', { type: 'button', class: 'secondary nommer-choix' }));
  const grille = creer('div', { class: 'nommer-grille' }, ...boutons);
  /** Le rendu de chaque sujet, en épreuve (le même pour tous), la capitale montrée étant celle du tirage. */
  let rendus = new Map<SujetQuiz, RenduSujet>();
  let zones: Record<'monde' | 'mers' | 'villes', ReturnType<typeof zonesDuSujet>> | null = null;
  let posee: Question | null = null;
  /** La zone d'un QCM est petite à l'écran : un anneau l'entoure, aussi à la réponse. */
  let petite = false;
  /** La question QCM montre un dessin (une silhouette, RenduSujet.question) au lieu de la zone allumée. */
  let dessinee: Contenu | null = null;

  const rs = (q: Question): RenduSujet => rendus.get(q.sujet)!;
  const zonesDe = (q: Question) => zones![q.sujet === 'mers' || q.sujet === 'villes' ? q.sujet : 'monde'];

  for (const b of boutons)
    b.addEventListener('click', () => {
      if (b.dataset.id) surChoix(b.dataset.id);
    });
  // Touches 1 à 4 pour des choix en images (les drapeaux, comme Reconnaître : nommer.ts), hors d'un champ de saisie ;
  // la touche physique (ev.code : la rangée du haut d'un AZERTY sans Maj), le pavé numérique par ev.key.
  document.addEventListener('keydown', (e) => {
    const ev = e as KeyboardEvent;
    if (barre().hidden || grille.hidden || posee?.forme !== 'qcm' || !rs(posee).visuel || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if ((ev.target as Element | null)?.closest?.('input, textarea, select')) return;
    const parCode = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(ev.code);
    const k = parCode >= 0 ? parCode : ['1', '2', '3', '4'].indexOf(ev.key);
    const b = boutons[k];
    if (k < 0 || !b || b.disabled) return;
    ev.preventDefault?.();
    b.click();
  });

  /** La ville d'une question où son pays suffit ; null pour toute autre question. */
  const villeAuPays = (q: Question): Ville | null => (q.auPays ? ((zones!.villes.lieux.get(q.cible) as Ville | undefined) ?? null) : null);

  /** Le rendu de la correction : la bonne réponse porte aussi son pays quand c'est lui qu'on demandait (« Lyon · France »), sauf s'il est disputé ou du même nom. */
  function rsCorrige(q: Question): RenduSujet {
    const r = rs(q);
    const v = villeAuPays(q);
    const pays = v && !v.rattachement ? t.donnees.noms[v.pays] : undefined;
    if (!v || !pays || pays === v.nom) return r;
    return { ...r, etiquette: (id) => (id === v.id ? { texte: remplir(V.etiquette_pays, { ville: v.nom, pays }) } : r.etiquette(id)) };
  }

  /** Le bouton du bon choix en vert, celui du mauvais en rouge. */
  function marquerChoix(id: string, choisi: string | null): void {
    for (const b of boutons) {
      if (b.dataset.id === id) b.classList.add('juste');
      else if (choisi !== null && b.dataset.id === choisi) b.classList.add('faux');
    }
  }

  /** La bonne réponse sur la carte : la zone en vert (et son anneau si elle est petite). */
  function marquerJuste(q: Question): void {
    const carte = t.carte;
    carte.effacerMarques();
    const v = villeAuPays(q);
    for (const p of v ? paysDeVille(v) : []) carte.marquer(p, 'juste');
    carte.marquer(q.cible, 'juste');
    if (q.forme === 'qcm' && !dessinee) {
      if (petite) anneauZone(carte, q.cible, zonesDe(q).lieux.get(q.cible) as Lieu | undefined, 'juste');
    } else anneauSiPetite(t, q.cible, 'juste');
  }

  return {
    consigne,
    grille,
    preparer(questions) {
      const capitales = new Map(questions.filter((q) => q.sujet === 'capitales' && q.indice).map((q) => [q.cible, q.indice!]));
      rendus = new Map([...new Set(questions.map((q) => q.sujet))].map((s) => [s, rendu(s, t.donnees, { epreuve: true, capitale: (id) => capitales.get(id) })]));
      zones = { monde: zonesDuSujet('pays', t), mers: zonesDuSujet('mers', t), villes: zonesDuSujet('villes', t) };
      posee = null;
    },
    rendu: rs,
    images: (questions) =>
      questions.flatMap((q) => {
        const r = rs(q);
        if (!r.visuel) return [];
        if (q.forme === 'toucher') return r.imageEnonce(q.cible) ?? [];
        return (q.choix ?? []).flatMap((c) => {
          const x = r.choix(c, q.cible);
          return 'image' in x ? [x.image] : [];
        });
      }),
    poser(q) {
      posee = q;
      t.carte.effacerMarques();
      // Question par question : sans les pastilles des micro-États pour une mer, avec pour un autre sujet (décision du 16/11).
      pastillesPour(ctx, q.sujet);
      const r = rs(q);
      const id = q.cible;
      consigne.dataset.cible = id;
      consigne.dataset.forme = q.forme;
      petite = false;
      // Un QCM qui montre un dessin (les silhouettes) : la consigne et le dessin, la carte au monde entier, rien d'allumé.
      dessinee = q.forme === 'qcm' ? r.question(id) : null;
      if (q.forme === 'qcm') {
        consigne.replaceChildren(q.nomme ? (r.consigneNommee(id) ?? r.consigneQcm(id)) : r.consigneQcm(id));
        consigne.classList.remove('consigne-deux-lignes', 'consigne-image');
        if (dessinee) poserEnonce(consigne, { invite: r.consigneQcm(id), objet: dessinee });
        grille.hidden = false;
        grille.classList.toggle('nommer-grille-images', r.visuel);
        boutons.forEach((b, k) => {
          const c = q.choix?.[k] ?? '';
          poserContenu(b, c ? r.choix(c, id) : { texte: '' });
          b.dataset.id = c;
          b.className = r.visuel ? 'secondary nommer-choix nommer-choix-image' : 'secondary nommer-choix';
          // Une image n'a pas de texte : un nom neutre, jamais celui du pays (sujets.ts).
          if (r.visuel) b.setAttribute('aria-label', remplir(D.choix, { n: k + 1 }));
          else b.removeAttribute('aria-label');
          b.disabled = true;
        });
        const z = zonesDe(q);
        if (dessinee) t.carte.vueEntiere();
        else petite = allumerZone(t.carte, id, z.lieux.get(id), z.formes.get(id), barre(), false);
      } else {
        // La vue du monde, avant que le temps ne coure : celle d'un QCM montrerait la réponse.
        grille.hidden = true;
        poserEnonce(consigne, villeAuPays(q) ? { ...r.enonce(id), invite: V.enonce_pays } : r.enonce(id));
        t.carte.vueEntiere();
      }
      return imagesEnAttente(q.forme === 'qcm' ? [consigne, grille] : [consigne]);
    },
    activer(oui) {
      for (const b of boutons) b.disabled = !oui;
    },
    noter(q, x, y) {
      const v = villeAuPays(q);
      if (v) return noterAuPays((id) => t.carte.noter(id, x, y), v);
      return t.carte.noter(q.cible, x, y, { ...optionsNoter(rs(q), t, q.cible), ...(q.sujet === 'villes' ? { seuil_ville_km: SEUIL_VILLE_QUIZ_KM } : {}) });
    },
    corriger(q, rep) {
      const r = rsCorrige(q);
      const id = q.cible;
      if ('expire' in rep) {
        marquerJuste(q);
        if (q.forme === 'qcm') marquerChoix(id, null);
        etiqueterFaute(t.carte, r, null, id);
        return { juste: false, texte: q.forme === 'qcm' ? remplir(Q.expire_qcm, { cible: r.retro(id) || r.nomChoix(id, id) }) : r.expire(id), lu: 'suite' };
      }
      if ('choisi' in rep) {
        const { choisi, juste } = rep;
        marquerChoix(id, choisi);
        marquerJuste(q);
        if (juste) etiqueterJuste(t.carte, r, id);
        else {
          t.carte.marquer(choisi, 'faux');
          etiqueterFaute(t.carte, r, choisi, id);
        }
        // Le lieu de la question, que la consigne ne nommait pas (« La Paz, siège du gouvernement (Bolivie) ») ; des choix
        // en images : la région aria-live dit aussi celui qu'on a pris, que rien d'autre ne nomme.
        const lieu = r.retro(id);
        const texte = juste
          ? `${remplir(E.juste, { admis: '' })}${lieu ? ` · ${lieu}` : ''}`
          : r.visuel
            ? remplir(D.faux, { cible: lieu || r.nomChoix(id, id), choisi: r.nomChoix(choisi, id) })
            : remplir(TT.nommer_faux, { cible: lieu || r.nomChoix(id, id) });
        return { juste, texte, lu: !juste };
      }
      const { touche, juste, note } = rep;
      marquerJuste(q);
      const doigt = note ? pointTouche(r, note) : null;
      if (doigt) t.carte.anneauEn(doigt, 'choisi', RAYON_TOUCHE_PX);
      if (juste) {
        etiqueterJuste(t.carte, r, id);
        const lieu = r.retro(id, note?.distance_km);
        return { juste, texte: `${remplir(E.juste, { admis: texteAdmis(r, id, note?.admis) })}${lieu ? ` · ${lieu}` : ''}` };
      }
      if (touche !== null && touche !== id) t.carte.marquer(touche, 'faux');
      etiqueterFaute(t.carte, r, touche, id);
      return { juste, texte: texteFauxEpreuve(r, id, touche, note?.distance_km ?? null) };
    },
  };
}

/** Les images de ces éléments pas encore chargées (une <img> pas complète) ; [] sans image. */
function imagesEnAttente(els: readonly HTMLElement[]): HTMLImageElement[] {
  return els.flatMap((el) => Array.from(el.querySelectorAll('img'))).filter((img) => img.complete === false && typeof img.decode === 'function');
}
