// Classements en ligne des épreuves (#14, décisions « Classements », « Barème
// et classements ») : Firestore lite et Auth anonyme de Firebase, chargés à
// la demande par src/sync/firebase.ts (charger, compte), pour que la carte
// n'attende jamais le SDK. Règles : firestore.rules. Chemin d'un
// score : classements/{epreuve}/periodes/{toujours | sNNNN}/scores/{clé du pseudo}.
// Une place par pseudo (décision du même nom) : tous les appareils qui jouent
// sous un pseudo partagent sa place, qui garde le meilleur score ; un pseudo
// réservé par un compte (#9) n'est qu'à lui (pseudoDAutrui).
import { charger, compte, type Service } from '../sync/firebase';
import { comparerScores, type ScoreEpreuve } from './bareme';
import { BAREME_1, clePseudo, epreuvesDuGeneral, estPseudoInvite, pointsV2, pseudoInvite, VERSION_BAREME } from './chrono';

/** Épreuve du classement général (somme des records de toutes les épreuves du Chrono). */
export const GENERAL = 'general';

export interface Place {
  /** Clé du pseudo (clePseudo), nom du document. */
  cle: string;
  pseudo: string;
  /** Les justes (barème 2) ; une place du barème 1 est convertie à la lecture (enPlace). */
  points: number;
  justes: number;
  questions: number;
  temps_ms: number;
}

export interface Tableau {
  /** Les premiers, dans l'ordre du classement. */
  places: Place[];
  /** Ma place si j'en ai une, et mon rang (1 = premier). */
  moi: Place | null;
  rang: number | null;
  /** Nombre de joueurs classés. */
  joueurs: number;
}

const scores = (s: Service, epreuve: string, periode: string) => s.m.fs.collection(s.db, 'classements', epreuve, 'periodes', periode, 'scores');

/** Le compteur des joueurs classés d'une période (firestore.rules, effectifs/{periode}). */
const effectifs = (s: Service, periode: string) => s.m.fs.doc(s.db, 'effectifs', periode);

/**
 * Publie un score à la place du pseudo. true : la place a ce score, ou déjà
 * mieux (un autre appareil du même pseudo l'a battu, ce n'est pas un refus) ;
 * false si les règles le refusent (pas vraisemblable). Lève hors ligne.
 * Dans une transaction (une lecture) : la place lue d'abord, rien n'est écrit
 * si elle a déjà mieux ou autant ; une place créée ajoute 1 aux joueurs
 * classés de l'épreuve (effectifs/{periode}, lireEffectifs). Si les règles
 * refusent la création avec son compteur, le score part seul : un compteur
 * en retard se recompte (outil du propriétaire, effectifs), un score perdu non.
 */
export async function publier(epreuve: string, periode: string, pseudo: string, score: ScoreEpreuve): Promise<boolean> {
  const s = await charger();
  await compte(s);
  const { fs } = s.m;
  const cle = clePseudo(pseudo);
  const ref = fs.doc(scores(s, epreuve, periode), cle);
  const envoi = { points: Math.round(score.points), justes: score.justes, questions: score.questions, temps_ms: Math.round(score.temps_ms) };
  // cle et periode : recopiés du chemin, pour toutesMesPlaces (ticket #38).
  const doc = () => ({ pseudo, ...envoi, date: fs.serverTimestamp(), bareme: VERSION_BAREME, cle, periode });
  let creation = false;
  try {
    return await fs.runTransaction(s.db, async (t) => {
      const place = await t.get(ref);
      creation = !place.exists();
      if (!creation && comparerScores(enPlace(place.id, place.data() ?? {}), envoi) <= 0) return true;
      t.set(ref, doc());
      if (creation) t.set(effectifs(s, periode), { n: { [epreuve]: fs.increment(1) }, epreuve, cle }, { merge: true });
      return true;
    });
  } catch (e) {
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
  }
  if (!creation) return false;
  try {
    await fs.setDoc(ref, doc());
    return true;
  } catch (e) {
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
    return false;
  }
}

/**
 * Le nombre de joueurs classés de chaque épreuve pour une période (épreuve →
 * nombre ; absente : personne), d'une seule lecture, pour les épreuves où mon
 * pseudo n'est pas classé (src/vues/general.ts). Tenu par publier() et
 * recompté par l'outil du propriétaire : à peu près juste, là où toutesMesPlaces()
 * compte exactement. Lève hors ligne.
 */
export async function lireEffectifs(periode: string): Promise<Map<string, number>> {
  const s = await charger();
  const d = await s.m.fs.getDoc(effectifs(s, periode));
  const n = (d.exists() ? d.data().n : null) as Record<string, unknown> | null;
  const r = new Map<string, number>();
  if (n && typeof n === 'object') for (const [e, v] of Object.entries(n)) if (typeof v === 'number' && v >= 0) r.set(e, v);
  return r;
}

/**
 * Ce pseudo est-il réservé par un autre compte (pseudos/{cle}, #9) ? Lui seul
 * écrit alors ses places (firestore.rules, pseudoLibreOuMien). Une lecture ;
 * aucune pour « Guest-N », qui ne se réserve pas. Lève hors ligne.
 */
export async function pseudoDAutrui(pseudo: string): Promise<boolean> {
  if (estPseudoInvite(pseudo)) return false;
  const s = await charger();
  const d = await s.m.fs.getDoc(s.m.fs.doc(s.db, 'pseudos', clePseudo(pseudo)));
  return d.exists() && d.data().uid !== s.a.currentUser?.uid;
}

/** Le premier pseudo d'invité est Guest-1000 (firestore.rules, compteurs/invites). */
export const PREMIER_INVITE = 1000;

/**
 * Le pseudo d'un invité à son premier score publié (décision « Pseudo
 * d'invité » du 20/11/2026) : le numéro suivant du compteur
 * `compteurs/invites`, pris dans une transaction, donc jamais le même pour
 * deux invités. null pour un compte (non anonyme) : il choisit son pseudo.
 * Crée l'anonyme comme publier(), qui le suit. Lève hors ligne.
 */
export async function numeroInvite(): Promise<string | null> {
  const s = await charger();
  const u = s.a.currentUser;
  if (u && !u.isAnonymous) return null;
  await compte(s);
  const { fs } = s.m;
  const ref = fs.doc(s.db, 'compteurs', 'invites');
  const n = await fs.runTransaction(s.db, async (t) => {
    const d = await t.get(ref);
    const n = d.exists() ? Number(d.data().n) + 1 : PREMIER_INVITE;
    if (d.exists()) t.update(ref, { n });
    else t.set(ref, { n });
    return n;
  });
  return pseudoInvite(n);
}

/**
 * Les places d'un pseudo dans chaque épreuve du Chrono pour une période
 * (épreuve → score) : ce que ses autres appareils ont publié, que le général
 * additionne (totalGeneral). Une lecture par épreuve du général
 * (epreuvesDuGeneral). Lève hors ligne.
 */
export async function placesDuPseudo(periode: string, pseudo: string): Promise<Map<string, ScoreEpreuve>> {
  const s = await charger();
  const cle = clePseudo(pseudo);
  const lus = await Promise.all(epreuvesDuGeneral().map(async (e) => [e, await s.m.fs.getDoc(s.m.fs.doc(scores(s, e, periode), cle))] as const));
  const places = new Map<string, ScoreEpreuve>();
  for (const [e, d] of lus) {
    if (!d.exists()) continue;
    const { points, justes, questions, temps_ms } = enPlace(d.id, d.data());
    places.set(e, { points, justes, questions, temps_ms });
  }
  return places;
}

/**
 * Une place lue en ligne, au barème 2 : celle du barème 1 (`bareme: 1`, ou
 * sans barème) comptée en justes (pointsV2), comme la migration de l'outil
 * du propriétaire la réécrit (scripts/admin/taches.mjs, bareme) et comme les
 * règles la jugent (progresse) ; sinon le général additionnerait deux
 * échelles (totalGeneral) et une place d'avant semblerait imbattable.
 */
function enPlace(id: string, d: Record<string, unknown>): Place {
  const place: Place = {
    cle: id,
    pseudo: String(d.pseudo ?? ''),
    points: Number(d.points ?? 0),
    justes: Number(d.justes ?? 0),
    questions: Number(d.questions ?? 0),
    temps_ms: Number(d.temps_ms ?? 0),
  };
  return Number(d.bareme ?? BAREME_1) <= BAREME_1 ? pointsV2(place) : place;
}

type Scores = ReturnType<typeof scores>;

/**
 * Le rang d'une place (1 = premier) : ceux qui ont plus de points (de
 * justes), puis autant en moins de temps. Deux comptes.
 */
async function rangDe(s: Service, col: Scores, moi: Place): Promise<number> {
  const { fs } = s.m;
  const comptes = await Promise.all([
    fs.getCount(fs.query(col, fs.where('points', '>', moi.points))),
    fs.getCount(fs.query(col, fs.where('points', '==', moi.points), fs.where('temps_ms', '<', moi.temps_ms))),
  ]);
  return comptes.reduce((n, c) => n + c.data().count, 1);
}

/** Ma place dans un classement : la place, son rang et le nombre de joueurs classés. */
export interface MaPlace {
  epreuve: string;
  place: Place;
  rang: number;
  joueurs: number;
}

/**
 * Toutes les places de mon pseudo pour une période (le général, les
 * épreuves), seulement celles où il est classé, d'une seule requête sur
 * toutes les épreuves (groupe de collections `scores`, par `cle` et
 * `periode`, ticket #38 ; index de firestore.indexes.json). Une place écrite
 * par une appli d'avant ces champs n'y est qu'une fois complétée (outil du
 * propriétaire, reperes). Coût : 1 lecture par place trouvée (1 au moins),
 * plus 3 par place (deux comptes pour le rang, un pour le nombre de joueurs).
 * Lève hors ligne.
 */
export async function toutesMesPlaces(periode: string, pseudo: string): Promise<MaPlace[]> {
  const s = await charger();
  const { fs } = s.m;
  const cle = clePseudo(pseudo);
  const lues = await fs.getDocs(fs.query(fs.collectionGroup(s.db, 'scores'), fs.where('cle', '==', cle), fs.where('periode', '==', periode)));
  const places = await Promise.all(
    lues.docs.map(async (d): Promise<MaPlace | null> => {
      // classements/{epreuve}/periodes/{periode}/scores/{cle}
      const [racine, epreuve, , p] = d.ref.path.split('/');
      if (racine !== 'classements' || !epreuve || p !== periode || d.id !== cle) return null;
      const col = scores(s, epreuve, periode);
      const place = enPlace(d.id, d.data());
      const [rang, total] = await Promise.all([rangDe(s, col, place), fs.getCount(col)]);
      return { epreuve, place, rang, joueurs: total.data().count };
    }),
  );
  return places.filter((x): x is MaPlace => x !== null);
}

/**
 * Les `n` premiers d'un classement, la place de mon pseudo et son rang (sans
 * pseudo : les premiers seuls). Coût : n lectures, plus 1 pour le nombre de
 * joueurs, plus 3 (ma place, deux comptes) si je suis hors des n.
 */
export async function lireTableau(epreuve: string, periode: string, pseudo: string | null, n = 10): Promise<Tableau> {
  const s = await charger();
  const cle = pseudo === null ? null : clePseudo(pseudo);
  const { fs } = s.m;
  const col = scores(s, epreuve, periode);
  const [premiers, total] = await Promise.all([fs.getDocs(fs.query(col, fs.orderBy('points', 'desc'), fs.orderBy('temps_ms', 'asc'), fs.limit(n))), fs.getCount(col)]);
  const places = premiers.docs.map((d) => enPlace(d.id, d.data()));
  const i = places.findIndex((p) => p.cle === cle);
  if (i >= 0) return { places, moi: places[i] ?? null, rang: i + 1, joueurs: total.data().count };
  if (cle === null) return { places, moi: null, rang: null, joueurs: total.data().count };
  const mien = await fs.getDoc(fs.doc(col, cle));
  if (!mien.exists()) return { places, moi: null, rang: null, joueurs: total.data().count };
  const moi = enPlace(mien.id, mien.data());
  return { places, moi, rang: await rangDe(s, col, moi), joueurs: total.data().count };
}
