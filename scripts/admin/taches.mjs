// Tâches de l'outil du propriétaire (J1b, lot 5b ; étude
// docs/etudes/2026-11-07-j1b-conception.md, § 7.5 et D33 a). Chaque tâche
// lit d'abord, puis rend son plan : `{actions, notes}`. Le plan est ce que
// l'outil affiche à blanc, et exactement ce qu'il exécute avec --appliquer
// (executer), dans l'ordre, en s'arrêtant à la première erreur. Une tâche
// relancée après son plan exécuté ne trouve plus rien à faire (idempotente).
//
// Chemins et formats (firestore.rules, src/sync/profil.ts, src/sync/lots.ts,
// src/epreuve/classement.ts) :
// - joueurs/{uid} : le profil `{v, pseudo?, records?, maj}`, ou la pierre
//   tombale `{v, maj, supprime: true}` d'une suppression (§ 7.1), plus
//   `vu_sans_compte` (heure du serveur) quand l'outil l'a vue sans compte
//   dans Auth : écrit par le SDK Admin seul (profilValide des règles ne le
//   laisse pas écrire au client) ;
// - joueurs/{uid}/lots/{id} : les lots de la synchro, en création seule ;
// - demandes/{uid} : `{pseudo, cree}`, demande de retrait des places du
//   pseudo d'un compte qui s'est supprimé (D27 b) ;
// - classements/{épreuve}/periodes/{toujours | sNNNN}/scores/{clé} : la place
//   d'un pseudo, clé = clePseudo(pseudo) (src/epreuve/chrono.ts), `{pseudo,
//   points, justes, questions, temps_ms, date, bareme}` ; au barème 2 (depuis
//   le 12/11/2026), points = justes ; au barème 1 (bareme 1, ou absent pour
//   les plus anciennes), des points de proximité (~1 000 par juste) ; plus
//   `cle` et `periode`, recopiés du chemin (ticket #38), pour la requête de
//   groupe de l'écran des classements (reperes les complète) ;
// - pseudos/{clé} : `{uid, pseudo, depuis}` et reservations/{uid} : `{cle}`,
//   le pseudo réservé par un compte (#9), écrits ensemble par l'appli
//   (src/sync/profil.ts, ecrireProfil) ou ici (pseudos) ;
// - effectifs/{toujours | sNNNN} : `{n: {épreuve: nombre}, epreuve, cle}`, les
//   joueurs classés de chaque épreuve de la période, tenus par l'appli (+1 à
//   chaque place créée) et recomptés ici (effectifs) ;
// - Realtime Database, salles/{code} : une partie en direct (#9), `cree` à
//   l'heure du serveur (src/direct/salle.ts). Le dernier joueur qui la quitte
//   l'efface ; une appli fermée sans quitter la laisse (salles).
//
// Aucune tâche ne touche aux invités anonymes (sans fournisseur) : Firebase
// les supprime 30 jours après leur création (Identity Platform, § 4.4).
import { FieldPath, FieldValue } from 'firebase-admin/firestore';

/** Lots supprimés par lot d'écriture (Firestore en accepte 500), comme la suppression de l'appli (§ 7.1). */
const PAR_ECRITURE = 400;
/** deleteUsers en prend 1 000 au plus par appel. */
const PAR_SUPPRESSION_COMPTES = 1000;
/** getUsers en prend 100 au plus par appel. */
const PAR_LECTURE_COMPTES = 100;
/** Lecture des collections par pages. */
const PAGE = 1000;
const JOUR_MS = 86_400_000;
const HEURE_MS = 3_600_000;
/**
 * Délai entre la pierre tombale vue sans compte et son effacement : un jeton
 * d'identité vaut une heure au plus, et ne se rafraîchit plus le compte
 * parti ; la seconde heure est une marge (horloges).
 */
export const DELAI_SANS_COMPTE_MS = 2 * HEURE_MS;

/**
 * La place d'un pseudo au classement : src/epreuve/chrono.ts, clePseudo
 * (toLowerCase de JavaScript), recopiée ici (l'outil est du JavaScript brut).
 * Seule cette clé exacte est retirée : un pseudo voisin (« Elodie » pour
 * « Élodie », « ölodie » que le masque des règles laisse écrire sous
 * « Élodie », « MICHEL » écrit hors des règles) garde sa place.
 */
export const clePseudo = (pseudo) => pseudo.toLowerCase();

/** Une clé qui ne peut pas nommer un document de scores (pseudoValide de l'appli les refuse, pas les règles du profil). */
const cleImpossible = (cle) => cle.includes('/') || cle === '.' || cle === '..' || /^__.*__$/.test(cle);

const iso = (d) => (d ? `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC` : '?');
const nombre = (n) => n.toLocaleString('fr-FR');
/** « 1 lot », « 0 lot », « 2 lots » (pluriel à partir de 2, en français). */
const des = (n, mot, pluriel = `${mot}s`) => `${nombre(n)} ${n > 1 ? pluriel : mot}`;
const morceaux = (t, n) => Array.from({ length: Math.ceil(t.length / n) }, (_, i) => t.slice(i * n, (i + 1) * n));

/** Lundi 5 janvier 1970 à 0 h UTC, début de la semaine 0, et une semaine (ms). */
const LUNDI_0_MS = 345_600_000;
const SEMAINE_MS = 604_800_000;
/**
 * La période du classement de la semaine qui contient `t` (une Date) : « s »
 * + semaine() de src/epreuve/bareme.ts (le lundi à 0 h UTC), recopiée ici
 * (l'outil est du JavaScript brut), comme semaineCourante() des règles.
 */
export const periodeSemaine = (t) => `s${Math.floor((t.getTime() - LUNDI_0_MS) / SEMAINE_MS)}`;

/** La version du barème des places (VERSION_BAREME de src/epreuve/chrono.ts), et celle d'avant le 12/11/2026. */
const BAREME = 2;
const BAREME_1 = 1;

// --- Lectures --------------------------------------------------------------

/** Tous les comptes d'Auth, par pages de 1 000. */
async function tousLesComptes(auth) {
  const comptes = [];
  let jeton;
  do {
    const page = await auth.listUsers(1000, jeton);
    comptes.push(...page.users);
    jeton = page.pageToken;
  } while (jeton);
  return comptes;
}

/** Les comptes de ces uid qui existent dans Auth : uid → UserRecord. */
async function comptesExistants(auth, uids) {
  const m = new Map();
  for (const lot of morceaux(uids, PAR_LECTURE_COMPTES)) {
    const r = await auth.getUsers(lot.map((uid) => ({ uid })));
    for (const u of r.users) m.set(u.uid, u);
  }
  return m;
}

/** Les documents d'une collection, par pages (ordre des ids) : ces champs (`[]` : les références seules), ou tout (`null`). */
async function documents(col, champs = []) {
  const tous = [];
  let dernier = null;
  for (;;) {
    let q = (champs ? col.select(...champs) : col).orderBy(FieldPath.documentId()).limit(PAGE);
    if (dernier) q = q.startAfter(dernier);
    const page = await q.get();
    tous.push(...page.docs);
    if (page.size < PAGE) return tous;
    dernier = page.docs[page.size - 1];
  }
}

/** Les chemins des lots d'un compte. */
async function cheminsLots(db, uid) {
  return (await documents(db.collection('joueurs').doc(uid).collection('lots'))).map((d) => d.ref.path);
}

/** Les uid qui ont quelque chose sous joueurs/ (profil, ou seulement des lots : listDocuments voit les documents absents qui ont des sous-collections). */
async function uidsJoueurs(db) {
  return (await db.collection('joueurs').listDocuments()).map((r) => r.id);
}

async function lireDocs(db, chemins) {
  return chemins.length ? db.getAll(...chemins.map((c) => db.doc(c))) : [];
}

// --- Actions ---------------------------------------------------------------

/**
 * Les actions d'un plan :
 * - `{type: 'lots', uid, chemins}` : supprimer ces lots ;
 * - `{type: 'doc', quoi, chemin, pre?}` : supprimer ce document (profil,
 *   pierre tombale, place, demande) ; `pre` (l'heure de sa dernière
 *   écriture lue) : seulement s'il n'a pas changé depuis ;
 * - `{type: 'comptes', uids}` : supprimer ces comptes d'Auth (deleteUsers) ;
 * - `{type: 'bloquer', uid}` : updateUser(uid, {disabled: true}) ;
 * - `{type: 'dater', chemin, pre}` : `vu_sans_compte` de la pierre tombale
 *   à l'heure du serveur, si elle n'a pas changé depuis la lecture (le
 *   compte n'est plus dans Auth à ce moment : action après sa suppression,
 *   ou constatée à la lecture) ;
 * - `{type: 'convertir', chemin, pre, points, detail}` : la place au barème
 *   2, `{points, bareme: 2}` (points = ses justes), si elle n'a pas changé
 *   depuis la lecture ;
 * - `{type: 'reperer', chemin, pre}` : la place reçoit `{cle, periode}` de
 *   son chemin, si elle n'a pas changé depuis la lecture ;
 * - `{type: 'effectifs', chemin, pre?, n, detail}` : le compteur des joueurs
 *   classés réécrit `{n}` (épreuve → nombre), s'il n'a pas changé depuis la
 *   lecture, ou créé s'il n'existait pas (et toujours pas) ;
 * - `{type: 'reserver', uid, chemin, pseudo}` : pseudos/{clé} et
 *   reservations/{uid} créés ensemble, si aucun des deux n'existe encore ;
 * - `{type: 'liberer', uid, docs}` : ceux des deux qui existent supprimés
 *   ensemble, s'ils n'ont pas changé depuis la lecture (docs : `{chemin,
 *   pre}`) ;
 * - `{type: 'salle', chemin}` : effacer cette salle de Realtime Database ;
 * - `{type: 'amis', uid, chemins}` : effacer ensemble ces chemins de Realtime
 *   Database (amis, demandes, blocages, bilans, invitations, nom, présence et réglage d'un compte parti).
 */
export function decrire(a) {
  switch (a.type) {
    case 'lots':
      return `supprimer ${nombre(a.chemins.length)} lot${a.chemins.length > 1 ? 's' : ''} de joueurs/${a.uid}`;
    case 'doc':
      return `supprimer ${a.quoi} ${a.chemin}${a.detail ? ` (${a.detail})` : ''}`;
    case 'comptes':
      return `supprimer de Auth ${a.uids.length > 1 ? `${nombre(a.uids.length)} comptes` : 'le compte'} ${a.uids.length > 5 ? `${a.uids.slice(0, 5).join(', ')}…` : a.uids.join(', ')}`;
    case 'bloquer':
      return `bloquer le compte ${a.uid} (disabled)`;
    case 'dater':
      return `marquer la pierre tombale ${a.chemin} vue sans compte (effacée par tombes 2 h après, au plus tôt)`;
    case 'convertir':
      return `convertir la place ${a.chemin} au barème ${BAREME} (${a.detail})`;
    case 'reperer':
      return `compléter la place ${a.chemin} de cle et periode`;
    case 'effectifs':
      return `${a.pre ? 'réécrire' : 'créer'} ${a.chemin} (${a.detail})`;
    case 'reserver':
      return `réserver « ${a.pseudo} » (${a.chemin}) au compte ${a.uid}`;
    case 'liberer':
      return `libérer ${a.docs.map((d) => d.chemin).join(' et ')} (${a.detail})`;
    case 'amis':
      return `effacer des amis ce qui reste du compte ${a.uid} (${a.detail} : ${a.chemins.join(', ')})`;
    case 'salle':
      return `effacer ${a.chemin.startsWith('salles/') ? 'la salle' : "l'invitation"} ${a.chemin} (${a.detail})`;
    default:
      throw new Error(`action inconnue : ${a.type}`);
  }
}

/** Une action telle que --json la rend (heures en ISO). */
export function enJson(a) {
  const { pre, ...reste } = a;
  if (reste.docs) reste.docs = reste.docs.map(enJson);
  return pre ? { ...reste, pre: pre.toDate().toISOString() } : reste;
}

/** Exécute un plan dans l'ordre ; `fait(a)` après chaque action. Lève à la première erreur : le reste n'est pas fait. */
export async function executer({ auth, db, salles: base }, actions, fait = () => {}) {
  for (const a of actions) {
    if (a.type === 'lots') {
      for (const lot of morceaux(a.chemins, PAR_ECRITURE)) {
        const b = db.batch();
        for (const c of lot) b.delete(db.doc(c));
        await b.commit();
      }
    } else if (a.type === 'doc') {
      try {
        await db.doc(a.chemin).delete(a.pre ? { lastUpdateTime: a.pre } : undefined);
      } catch (e) {
        if (e.code === 9) throw new Error(`${a.chemin} a changé depuis la lecture : il est gardé, et rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'comptes') {
      for (const lot of morceaux(a.uids, PAR_SUPPRESSION_COMPTES)) {
        const r = await auth.deleteUsers(lot);
        if (r.failureCount) {
          const raisons = r.errors.map((x) => `${lot[x.index]} : ${x.error.code ?? x.error.message}`).join(' ; ');
          throw new Error(`${r.failureCount} compte(s) non supprimé(s) : ${raisons}`);
        }
      }
    } else if (a.type === 'bloquer') {
      await auth.updateUser(a.uid, { disabled: true });
    } else if (a.type === 'dater') {
      try {
        await db.doc(a.chemin).update({ vu_sans_compte: FieldValue.serverTimestamp() }, { lastUpdateTime: a.pre });
      } catch (e) {
        if (e.code === 9) throw new Error(`${a.chemin} a changé depuis la lecture : rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'convertir') {
      try {
        await db.doc(a.chemin).update({ points: a.points, bareme: BAREME }, { lastUpdateTime: a.pre });
      } catch (e) {
        // Rejouée entre-temps : l'appli l'a réécrite au barème 2 (les règles n'acceptent plus que lui).
        if (e.code === 9) throw new Error(`${a.chemin} a changé depuis la lecture : elle est gardée telle quelle, et rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'reperer') {
      const [, , , periode, , cle] = a.chemin.split('/');
      try {
        await db.doc(a.chemin).update({ cle, periode }, { lastUpdateTime: a.pre });
      } catch (e) {
        // Réécrite entre-temps par l'appli (qui les écrit) : la relire.
        if (e.code === 9) throw new Error(`${a.chemin} a changé depuis la lecture : rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'effectifs') {
      try {
        if (a.pre) await db.doc(a.chemin).update({ n: a.n }, { lastUpdateTime: a.pre });
        else await db.doc(a.chemin).create({ n: a.n });
      } catch (e) {
        // Une place créée entre-temps par l'appli l'a fait bouger : le recompter.
        if (e.code === 9 || e.code === 6) throw new Error(`${a.chemin} a changé depuis la lecture : rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'reserver') {
      const b = db.batch();
      b.create(db.doc(a.chemin), { uid: a.uid, pseudo: a.pseudo, depuis: FieldValue.serverTimestamp() });
      b.create(db.doc(`reservations/${a.uid}`), { cle: a.chemin.slice('pseudos/'.length) });
      try {
        await b.commit();
      } catch (e) {
        // Réservé entre-temps par l'appli.
        if (e.code === 6) throw new Error(`${a.chemin} ou reservations/${a.uid} existe depuis la lecture : rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'liberer') {
      const b = db.batch();
      for (const d of a.docs) b.delete(db.doc(d.chemin), { lastUpdateTime: d.pre });
      try {
        await b.commit();
      } catch (e) {
        if (e.code === 9 || e.code === 5) throw new Error(`${a.docs[0].chemin} a changé depuis la lecture : rien de ce qui suit n'est fait. Relancer.`);
        throw e;
      }
    } else if (a.type === 'salle') {
      await dansDelai((await base()).ref(a.chemin).remove());
    } else if (a.type === 'amis') {
      await dansDelai((await base()).ref().update(Object.fromEntries(a.chemins.map((c) => [c, null]))));
    } else {
      throw new Error(`action inconnue : ${a.type}`);
    }
    fait(a);
  }
}

// --- Tâches ----------------------------------------------------------------

/** Realtime Database attend sans fin une base injoignable : une erreur au bout de 20 s. */
function dansDelai(p) {
  let m;
  const trop = new Promise((_, non) => (m = setTimeout(() => non(new Error('la base des parties en direct ne répond pas (20 s).')), 20_000)));
  return Promise.race([p, trop]).finally(() => clearTimeout(m));
}

/**
 * Parties en direct (#9) créées il y a plus d'un jour : effacées, avec les
 * noms et les réponses qu'elles portent (la politique promet 30 jours au
 * plus). Une partie dure quelques minutes ; les règles laissent d'ailleurs
 * quiconque a le code effacer une salle de cet âge. De même les invitations
 * (lot 5), reçues et envoyées : elles valent 10 minutes, et ne restent que si
 * l'appli s'est fermée sans quitter la salle.
 */
export async function salles({ salles: base, maintenant }) {
  const rtdb = await base();
  if (!rtdb) return { actions: [], notes: ["Pas d'émulateur Realtime Database (FIREBASE_DATABASE_EMULATOR_HOST) : salles non lues."] };
  const lues = await dansDelai(rtdb.ref('salles').orderByChild('cree').endAt(maintenant.getTime() - JOUR_MS).once('value'));
  const actions = [];
  lues.forEach((s) => {
    const n = s.child('joueurs').numChildren();
    actions.push({ type: 'salle', chemin: `salles/${s.key}`, detail: `du ${iso(new Date(s.child('cree').val()))}, ${des(n, 'joueur')}` });
  });
  const nb = actions.length;
  for (const n of ['invitations', 'invitees']) {
    for (const [x, l] of Object.entries((await dansDelai(rtdb.ref(n).once('value'))).val() ?? {})) {
      for (const [y, i] of Object.entries(l)) if (i.le < maintenant.getTime() - JOUR_MS) actions.push({ type: 'salle', chemin: `${n}/${x}/${y}`, detail: `du ${iso(new Date(i.le))}` });
    }
  }
  return { actions, notes: [`${des(nb, 'salle')} et ${des(actions.length - nb, 'invitation')} de plus d'un jour.`] };
}

/**
 * Comptes sans activité depuis 2 ans : `metadata.lastRefreshTime` (dernier
 * jeton rafraîchi), pas `lastSignInTime`, qui ne bouge pas tant que la
 * session dure (un joueur fidèle connecté une seule fois serait purgé) ;
 * sans rafraîchissement noté, la dernière connexion, puis la création. Leurs
 * lots et leur profil d'abord, puis deleteUsers par 1 000. Invités exclus.
 */
export async function inactifs({ auth, db, maintenant }) {
  const limite = new Date(maintenant);
  limite.setUTCFullYear(limite.getUTCFullYear() - 2);
  const comptes = await tousLesComptes(auth);
  let invites = 0;
  const vieux = [];
  for (const u of comptes) {
    if (u.providerData.length === 0) {
      invites++;
      continue;
    }
    const m = u.metadata;
    const activite = new Date(m.lastRefreshTime ?? m.lastSignInTime ?? m.creationTime);
    if (activite < limite) vieux.push({ u, activite });
  }
  const profils = await lireDocs(db, vieux.map(({ u }) => `joueurs/${u.uid}`));
  const actions = [];
  const notes = [`${des(comptes.length, 'compte')} dans Auth, dont ${des(invites, 'invité')} (laissés à Firebase) ; inactifs : aucune activité depuis le ${iso(limite)}.`];
  for (const [i, { u, activite }] of vieux.entries()) {
    const lots = await cheminsLots(db, u.uid);
    const fournisseurs = u.providerData.map((p) => p.providerId).join(', ');
    notes.push(`${u.uid} (${fournisseurs}${u.disabled ? ', bloqué' : ''}) : dernière activité le ${iso(activite)}, ${des(lots.length, 'lot')}${profils[i].exists ? ', un profil' : ''}.`);
    if (lots.length) actions.push({ type: 'lots', uid: u.uid, chemins: lots });
    if (profils[i].exists) actions.push({ type: 'doc', quoi: profils[i].get('supprime') === true ? 'la pierre tombale' : 'le profil', chemin: `joueurs/${u.uid}` });
  }
  for (const lot of morceaux(vieux.map(({ u }) => u.uid), PAR_SUPPRESSION_COMPTES)) actions.push({ type: 'comptes', uids: lot });
  return { actions, notes };
}

/**
 * Pierres tombales de plus d'un jour (§ 7.1) : effacée seulement si le compte
 * n'est plus dans Auth, si ses lots sont vides, et si l'outil l'a déjà vue
 * sans compte il y a plus de 2 heures (`vu_sans_compte`) ; l'effacer avant
 * rouvrirait l'écriture du compte à ses autres appareils (règle
 * `!tombe(uid)`, profil en `create`). `maj` date la pierre tombale, pas la
 * suppression du compte : une suppression reprise des jours après (appli
 * tuée, connexion trop ancienne) laisse un compte parti depuis quelques
 * minutes sous une pierre tombale ancienne, et un jeton du compte vaut
 * encore jusqu'à une heure après deleteUser. Donc, vue sans compte pour la
 * première fois : marquée. Compte parti, lots restants : les lots, puis la
 * pierre tombale marquée. Compte encore là : suppression restée en route,
 * signalée ; `finir` la finit (lots, puis le compte), pierre tombale
 * marquée. Marquée, elle est effacée par `tombes` relancée 2 heures après au
 * plus tôt (le même jour : la politique promet 30 jours au plus) ; relancée
 * tout de suite, la tâche n'a rien à faire. Une lecture par profil :
 * `supprime` n'est pas indexé (firestore.indexes.json), on lit tout joueurs/.
 */
export async function tombes({ auth, db, maintenant }, { finir = false } = {}) {
  const limite = new Date(maintenant.getTime() - JOUR_MS);
  const limiteVu = new Date(maintenant.getTime() - DELAI_SANS_COMPTE_MS);
  const profils = (await documents(db.collection('joueurs'), ['supprime', 'maj', 'vu_sans_compte'])).filter((d) => d.get('supprime') === true);
  const anciennes = [];
  let recentes = 0;
  for (const d of profils) {
    const maj = d.get('maj')?.toDate?.() ?? d.updateTime.toDate();
    if (maj < limite) anciennes.push({ d, maj });
    else recentes++;
  }
  const existants = await comptesExistants(auth, anciennes.map(({ d }) => d.id));
  const actions = [];
  const notes = [`${des(profils.length, 'pierre tombale', 'pierres tombales')}, dont ${nombre(recentes)} de moins d'un jour (laissées).`];
  const ensuite = 'pierre tombale effacée par tombes relancée 2 h après, au plus tôt';
  for (const { d, maj } of anciennes) {
    const uid = d.id;
    const lots = await cheminsLots(db, uid);
    const compte = existants.get(uid);
    const vu = d.get('vu_sans_compte')?.toDate?.() ?? null;
    const dater = { type: 'dater', chemin: d.ref.path, pre: d.updateTime };
    if (!compte && !lots.length && vu && vu < limiteVu) {
      actions.push({ type: 'doc', quoi: 'la pierre tombale', chemin: d.ref.path, detail: `du ${iso(maj)}, vue sans compte le ${iso(vu)}`, pre: d.updateTime });
    } else if (!compte && !lots.length && vu) {
      notes.push(`joueurs/${uid} : vue sans compte le ${iso(vu)} ; effacée à partir du ${iso(new Date(vu.getTime() + DELAI_SANS_COMPTE_MS))}.`);
    } else if (!compte && !lots.length) {
      notes.push(`joueurs/${uid} : compte parti, lots vides, vue sans compte pour la première fois (il peut n'être parti que depuis quelques minutes) ; ${ensuite}.`);
      actions.push(dater);
    } else if (!compte) {
      notes.push(`joueurs/${uid} : compte parti, ${des(lots.length, 'lot restant', 'lots restants')} ; ${ensuite}.`);
      actions.push({ type: 'lots', uid, chemins: lots }, dater);
    } else if (finir) {
      notes.push(`joueurs/${uid} : suppression finie ici (lots, puis le compte) ; ${ensuite}.`);
      if (lots.length) actions.push({ type: 'lots', uid, chemins: lots });
      actions.push({ type: 'comptes', uids: [uid] }, dater);
    } else {
      notes.push(`joueurs/${uid} : suppression restée en route depuis le ${iso(maj)} (compte encore dans Auth${compte.disabled ? ', bloqué' : ''}, ${des(lots.length, 'lot')}). --finir pour la finir.`);
    }
  }
  return { actions, notes };
}

/** Lots (et profil) sans compte dans Auth. Une pierre tombale est laissée à `tombes`. */
export async function orphelins({ auth, db }) {
  const uids = await uidsJoueurs(db);
  const existants = await comptesExistants(auth, uids);
  const sans = uids.filter((uid) => !existants.has(uid));
  const profils = await lireDocs(db, sans.map((uid) => `joueurs/${uid}`));
  const actions = [];
  const notes = [`${des(uids.length, 'uid', 'uid')} sous joueurs/, dont ${nombre(sans.length)} sans compte dans Auth.`];
  for (const [i, uid] of sans.entries()) {
    const p = profils[i];
    if (p.exists && p.get('supprime') === true) {
      notes.push(`joueurs/${uid} : pierre tombale, laissée à la tâche des pierres tombales.`);
      continue;
    }
    const lots = await cheminsLots(db, uid);
    if (lots.length) actions.push({ type: 'lots', uid, chemins: lots });
    if (p.exists) actions.push({ type: 'doc', quoi: 'le profil', chemin: p.ref.path });
  }
  return { actions, notes };
}

/**
 * Le rang d'une place (1 = premier) et le nombre de classés : comme rangDe
 * (src/epreuve/classement.ts), aux points puis au temps ; plus rien aux
 * questions depuis le retrait de Minute (12/11/2026).
 */
async function rang(col, p) {
  const n = async (q) => (await q.count().get()).data().count;
  const comptes = await Promise.all([n(col.where('points', '>', p.points)), n(col.where('points', '==', p.points).where('temps_ms', '<', p.temps_ms))]);
  return { rang: comptes.reduce((a, b) => a + b, 1), joueurs: await n(col) };
}

/** Toutes les périodes de tous les classements : [épreuve, période]. */
async function periodes(db) {
  const paires = [];
  for (const e of await db.collection('classements').listDocuments()) {
    for (const p of await e.collection('periodes').listDocuments()) paires.push([e.id, p.id]);
  }
  return paires;
}

/**
 * Demandes de retrait des places (D27 b) : pour chaque pseudo demandé, ses
 * places dans tous les classements (chaque épreuve, toujours et chaque
 * semaine), à la clé exacte de ce pseudo, puis la demande. Les demandes d'un
 * même pseudo vont ensemble : une seule fois par tournée. Le pseudo n'étant
 * pas réservé, chaque place est montrée (rang, points, date) ; une place
 * écrite plus d'une heure après la demande ne vient pas du compte supprimé
 * (son dernier jeton valait une heure au plus) : elle est « à juger » à la
 * main, et sa demande reste tant qu'on n'a pas tranché, par
 * `uid` + `avecAJuger` (la retirer aussi) ou `garderAJuger` (la garder).
 */
export async function demandes({ db }, { uid = null, avecAJuger = false, garderAJuger = false } = {}) {
  const lues = (await db.collection('demandes').get()).docs;
  const groupes = new Map();
  for (const d of lues) {
    const pseudo = String(d.get('pseudo') ?? '');
    const cle = clePseudo(pseudo);
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(d);
  }
  let choisis = [...groupes.entries()];
  if (uid) {
    choisis = choisis.filter(([, ds]) => ds.some((d) => d.id === uid));
    if (!choisis.length) return { actions: [], notes: [`Aucune demande demandes/${uid}.`] };
  }
  const actions = [];
  const notes = [`${des(lues.length, 'demande')}, ${des(groupes.size, 'pseudo')}.`];
  const paires = choisis.length ? await periodes(db) : [];
  for (const [cle, ds] of choisis) {
    ds.sort((a, b) => a.get('cree').toMillis() - b.get('cree').toMillis());
    const derniere = ds[ds.length - 1].get('cree').toDate();
    const seuil = new Date(derniere.getTime() + HEURE_MS);
    const qui = ds.map((d) => `demandes/${d.id} (« ${d.get('pseudo')} », le ${iso(d.get('cree').toDate())})`).join(', ');
    const aRetirer = [];
    const aJuger = [];
    if (cleImpossible(cle)) {
      notes.push(`${qui} : la clé « ${cle} » ne peut nommer aucune place.`);
    } else {
      const refs = paires.map(([e, p]) => db.collection('classements').doc(e).collection('periodes').doc(p).collection('scores').doc(cle));
      const places = refs.length ? await db.getAll(...refs) : [];
      for (const [i, s] of places.entries()) {
        if (!s.exists) continue;
        const [epreuve, periode] = paires[i];
        const p = { points: Number(s.get('points') ?? 0), temps_ms: Number(s.get('temps_ms') ?? 0) };
        const { rang: r, joueurs } = await rang(s.ref.parent, p);
        const date = s.get('date')?.toDate?.() ?? s.updateTime.toDate();
        const place = {
          type: 'doc',
          quoi: 'la place',
          chemin: s.ref.path,
          detail: `${epreuve}, ${periode} : « ${s.get('pseudo')} », ${r === 1 ? '1er' : `${r}e`} sur ${joueurs}, ${nombre(p.points)} points, le ${iso(date)}`,
          pre: s.updateTime,
        };
        (date > seuil ? aJuger : aRetirer).push(place);
      }
    }
    notes.push(`${qui} : ${des(aRetirer.length + aJuger.length, 'place')}${aJuger.length ? `, dont ${aJuger.length} à juger (écrites après le ${iso(seuil)})` : ''}.`);
    actions.push(...aRetirer);
    for (const p of aJuger) notes.push(`à juger : ${p.chemin} (${p.detail})`);
    if (aJuger.length && avecAJuger) actions.push(...aJuger);
    if (!aJuger.length || avecAJuger || garderAJuger) {
      for (const d of ds) actions.push({ type: 'doc', quoi: 'la demande', chemin: d.ref.path, pre: d.updateTime });
    } else {
      notes.push(`${qui} : gardée${ds.length > 1 ? 's' : ''} ; trancher par --uid ${ds[0].id} et --avec-a-juger (retirer aussi) ou --garder-a-juger (garder ces places).`);
    }
  }
  return { actions, notes };
}

/**
 * Barème 2 (décision « Barème et classements » du 12/11/2026, #30) : chaque
 * place du barème 1 (`bareme` 1, ou absent) des classements de toujours et
 * de la semaine en cours, réécrite `{points: justes, bareme: 2}`, jamais
 * effacée ; le reste du document (pseudo, justes, temps, date) ne change
 * pas. Les règles du barème 2 partent avant : d'ici la migration, une place
 * du barème 1 s'y compare déjà par ses justes (progresse) et l'appli la lit
 * ainsi (src/epreuve/classement.ts, enPlace) ; réécrite, elle se classe
 * aussi juste dans les requêtes, qui trient sur `points`. Les semaines
 * passées ne s'affichent plus : laissées, comptées. Une place déjà au
 * barème 2, ou d'un barème inconnu, ou sans justes lisibles : laissée.
 * Relancée, la tâche n'a plus rien à faire.
 */
export async function bareme({ db, maintenant }) {
  const semaine = periodeSemaine(maintenant);
  const actions = [];
  let lues = 0;
  let deja = 0;
  let passees = 0;
  const laissees = [];
  for (const [epreuve, periode] of await periodes(db)) {
    const col = db.collection('classements').doc(epreuve).collection('periodes').doc(periode).collection('scores');
    if (periode !== 'toujours' && periode !== semaine) {
      // Une semaine passée : comptée seulement (son barème, sans le reste du document).
      passees += (await documents(col, ['bareme'])).filter((s) => (s.get('bareme') ?? BAREME_1) === BAREME_1).length;
      continue;
    }
    for (const s of await documents(col, null)) {
      lues++;
      const b = s.get('bareme') ?? BAREME_1;
      const justes = s.get('justes');
      if (b === BAREME) deja++;
      else if (b !== BAREME_1) laissees.push(`${s.ref.path} : barème ${b}, inconnu de l'outil, laissée.`);
      else if (!Number.isInteger(justes) || justes < 0) laissees.push(`${s.ref.path} : justes illisibles (${JSON.stringify(justes)}), laissée.`);
      else {
        const points = Number(s.get('points'));
        actions.push({
          type: 'convertir',
          chemin: s.ref.path,
          pre: s.updateTime,
          points: justes,
          detail: `${epreuve}, ${periode} : « ${s.get('pseudo')} », ${des(points, 'point')} → ${des(justes, 'juste')}`,
        });
      }
    }
  }
  const notes = [
    `${des(lues, 'place')} lue${lues > 1 ? 's' : ''} (toujours et ${semaine}, la semaine en cours) : ${des(actions.length, 'place')} du barème ${BAREME_1} à convertir (points = justes), ${nombre(deja)} déjà au barème ${BAREME}.`,
    `${des(passees, 'place')} du barème ${BAREME_1} dans des semaines passées : ${passees > 1 ? "laissées (elles ne s'affichent plus)" : "laissée (elle ne s'affiche plus)"}.`,
    ...laissees,
  ];
  return { actions, notes };
}

/**
 * Repères des places (ticket #38) : chaque place de toujours et de la
 * semaine en cours sans `cle` ou `periode` égaux à son chemin (écrite par une
 * appli d'avant ces champs, ou réécrite par elle) les reçoit ; sans eux,
 * l'écran des classements ne la trouve pas (src/epreuve/classement.ts,
 * toutesMesPlaces). Les semaines passées ne s'affichent plus : laissées.
 */
export async function reperes({ db, maintenant }) {
  const semaine = periodeSemaine(maintenant);
  const actions = [];
  let lues = 0;
  for (const [epreuve, periode] of await periodes(db)) {
    if (periode !== 'toujours' && periode !== semaine) continue;
    const col = db.collection('classements').doc(epreuve).collection('periodes').doc(periode).collection('scores');
    for (const s of await documents(col, ['cle', 'periode'])) {
      lues++;
      if (s.get('cle') !== s.id || s.get('periode') !== periode) actions.push({ type: 'reperer', chemin: s.ref.path, pre: s.updateTime });
    }
  }
  return { actions, notes: [`${des(lues, 'place')} lue${lues > 1 ? 's' : ''} (toujours et ${semaine}, la semaine en cours) : ${des(actions.length, 'place')} à compléter de cle et periode.`] };
}

/**
 * Joueurs classés (15/12/2026) : chaque épreuve de toujours et de la semaine
 * en cours comptée (un compte par classement, une lecture par 1 000 places),
 * comparée à effectifs/{période}, que l'appli tient (+1 à chaque place créée,
 * src/epreuve/classement.ts, publier) et que l'écran des classements lit
 * d'une lecture. Il s'écarte quand des places sont retirées (demandes),
 * écrites par une appli d'avant le compteur, ou quand un compteur est refusé
 * (le score part seul) : réécrit en entier s'il s'écarte, créé s'il manque.
 * Les semaines passées ne s'affichent plus : laissées.
 */
export async function effectifs({ db, maintenant }) {
  const semaine = periodeSemaine(maintenant);
  const comptes = new Map([
    ['toujours', {}],
    [semaine, {}],
  ]);
  for (const [epreuve, periode] of await periodes(db)) {
    if (!comptes.has(periode)) continue;
    const col = db.collection('classements').doc(epreuve).collection('periodes').doc(periode).collection('scores');
    const n = (await col.count().get()).data().count;
    if (n) comptes.get(periode)[epreuve] = n;
  }
  const actions = [];
  const notes = [];
  for (const [periode, n] of comptes) {
    const ref = db.collection('effectifs').doc(periode);
    const d = await ref.get();
    const avant = (d.exists ? d.get('n') : null) ?? {};
    const ecarts = [...new Set([...Object.keys(avant), ...Object.keys(n)])]
      .sort()
      .filter((e) => (avant[e] ?? 0) !== (n[e] ?? 0))
      .map((e) => `${e} ${avant[e] ?? 0} → ${n[e] ?? 0}`);
    const total = Object.values(n).reduce((a, b) => a + b, 0);
    const resume = `${des(Object.keys(n).length, 'épreuve')} classée${Object.keys(n).length > 1 ? 's' : ''}, ${des(total, 'place')}`;
    if (d.exists && !ecarts.length) {
      notes.push(`effectifs/${periode} : juste (${resume}).`);
      continue;
    }
    notes.push(`effectifs/${periode} : ${d.exists ? `${des(ecarts.length, 'écart')}` : 'absent'} (${resume}).`);
    actions.push({ type: 'effectifs', chemin: ref.path, ...(d.exists ? { pre: d.updateTime } : {}), n, detail: ecarts.length ? ecarts.join(', ') : 'aucune place' });
  }
  return { actions, notes };
}

/** Un pseudo de profil que l'appli saurait réserver (pseudoValide et reservable de src/, l'essentiel recopié). */
const reservable = (p) =>
  typeof p === 'string' &&
  p.length >= 2 &&
  p.length <= 20 &&
  /^[^\p{Z}\p{Cc}\p{Cf}\p{Co}\p{Cs}]+( [^\p{Z}\p{Cc}\p{Cf}\p{Co}\p{Cs}]+)*$/u.test(p) &&
  !cleImpossible(clePseudo(p)) &&
  !/^guest-\d+$/i.test(p);

/**
 * Pseudo unique par compte (#9, décision « Multijoueur ») : les doublons des
 * profils d'avant la réservation, majuscules ignorées, et qui garde chacun :
 * le compte qui l'a déjà réservé, sinon le plus ancien (création dans Auth).
 * Les autres en choisiront un autre à leur prochaine ouverture
 * (src/sync/comptes.ts, passeProfil). Le plan réserve le pseudo de chaque
 * compte qui n'en tient pas : appliqué entre les règles et le site, l'ordre
 * est celui des comptes, pas de qui ouvre l'appli le premier. Il libère
 * aussi ce que tient un compte absent d'Auth, supprimé (pierre tombale : une
 * appli d'avant la réservation ne la libérait pas), ou bloqué sans profil
 * (`abus`). Deux documents par compte, lus en entier, comme joueurs/.
 */
export async function pseudos({ auth, db }) {
  const profils = await documents(db.collection('joueurs'), ['pseudo', 'supprime']);
  const tenus = await documents(db.collection('pseudos'), ['uid', 'pseudo']);
  const reserves = await documents(db.collection('reservations'), ['cle']);
  const comptes = await comptesExistants(auth, [...new Set([...profils.map((d) => d.id), ...tenus.map((d) => d.get('uid')), ...reserves.map((d) => d.id)])]);
  const parUid = new Map(profils.map((d) => [d.id, d]));
  const actions = [];
  const notes = [];

  // Ce qui ne tient plus : le compte parti, ou un document sans son pendant.
  const reservationDe = new Map(reserves.map((d) => [d.id, d]));
  const pseudoDe = new Map(tenus.map((d) => [d.id, d]));
  const aLiberer = new Map();
  const liberer = (uid, d, detail) => {
    if (!aLiberer.has(uid)) aLiberer.set(uid, { type: 'liberer', uid, docs: [], detail });
    aLiberer.get(uid).docs.push({ chemin: d.ref.path, pre: d.updateTime });
  };
  const parti = (uid) => {
    const c = comptes.get(uid);
    if (!c) return "compte absent d'Auth";
    if (parUid.get(uid)?.get('supprime') === true) return 'compte supprimé (pierre tombale)';
    return c.disabled && !parUid.has(uid) ? 'compte bloqué, sans profil' : null;
  };
  for (const d of tenus) {
    const uid = d.get('uid');
    const raison = parti(uid) ?? (reservationDe.get(uid)?.get('cle') === d.id ? null : 'sans sa réservation');
    if (raison) liberer(uid, d, raison);
  }
  for (const d of reserves) {
    const raison = parti(d.id) ?? (pseudoDe.get(d.get('cle'))?.get('uid') === d.id ? null : 'sans son pseudo');
    if (raison) liberer(d.id, d, raison);
  }
  actions.push(...aLiberer.values());
  const libere = (uid) => aLiberer.has(uid);

  // Les pseudos des profils, par clé ; le plus ancien compte d'abord.
  const groupes = new Map();
  let sans = 0;
  let nonReservables = 0;
  for (const d of profils) {
    const compte = comptes.get(d.id);
    if (!compte || d.get('supprime') === true) continue;
    const pseudo = d.get('pseudo');
    if (pseudo === undefined) sans++;
    else if (!reservable(pseudo)) nonReservables++;
    else {
      const cle = clePseudo(pseudo);
      if (!groupes.has(cle)) groupes.set(cle, []);
      groupes.get(cle).push({ uid: d.id, pseudo, cree: new Date(compte.metadata.creationTime) });
    }
  }
  let doublons = 0;
  let deja = 0;
  for (const [cle, g] of groupes) {
    g.sort((a, b) => a.cree - b.cree || (a.uid < b.uid ? -1 : 1));
    const tenu = pseudoDe.get(cle);
    const uidTenu = tenu && !libere(tenu.get('uid')) ? tenu.get('uid') : null;
    // Un compte qui tient déjà un autre pseudo (changé par une appli d'avant) : l'appli échangera, pas l'outil.
    const garde = uidTenu ?? g.find((x) => !reservationDe.has(x.uid) || libere(x.uid))?.uid ?? null;
    if (uidTenu) deja++;
    else if (garde) {
      const x = g.find((y) => y.uid === garde);
      actions.push({ type: 'reserver', uid: x.uid, chemin: `pseudos/${cle}`, pseudo: x.pseudo });
    }
    const autres = g.filter((x) => x.uid !== garde);
    if (garde && autres.length) {
      doublons++;
      const dit = (x) => `${x.uid} (« ${x.pseudo} », créé le ${iso(x.cree)})`;
      const x = g.find((y) => y.uid === garde);
      notes.push(`doublon « ${cle} » : gardé par ${x ? dit(x) : garde}${uidTenu ? ', qui l’a réservé' : ', le plus ancien'} ; à changer par ${autres.map(dit).join(', ')}.`);
    }
  }
  notes.unshift(
    `${des(profils.length, 'profil')} : ${des(groupes.size, 'pseudo')} (majuscules ignorées), dont ${des(doublons, 'doublon')} et ${nombre(deja)} déjà réservé${deja > 1 ? 's' : ''} ; ` +
      `${des(sans, 'compte')} sans pseudo, ${nombre(nonReservables)} au pseudo non réservable (Guest-N, forme).`,
  );
  return { actions, notes };
}

/** Les nœuds des amis (#9, database.rules.json) à une personne par ligne, puis ceux à deux. */
const AMIS_UN = ['noms', 'presence', 'reglages'];
const AMIS_DEUX = ['amis', 'demandes', 'envoyees', 'blocages', 'bilans', 'invitations', 'invitees'];

/**
 * Amis (#9, lot 4) : ce que laisse dans Realtime Database un compte absent
 * d'Auth, supprimé (pierre tombale : une appli d'avant les amis ne les
 * effaçait pas) ou bloqué sans profil (`abus`). L'appli efface tout à la
 * suppression, sauf ce que ce compte ne peut pas voir : chez les autres, son
 * pseudo parmi les bloqués, ou dans une demande ou une invitation qu'il avait
 * refusée. Les listes sont lues en entier ; un compte bien là n'est jamais touché.
 */
export async function amis({ auth, db, salles: base }) {
  const rtdb = await base();
  if (!rtdb) return { actions: [], notes: ["Pas d'émulateur Realtime Database (FIREBASE_DATABASE_EMULATOR_HOST) : amis non lus."] };
  /** uid → les chemins qui le portent. */
  const chemins = new Map();
  const porter = (uid, c) => chemins.set(uid, [...(chemins.get(uid) ?? []), c]);
  for (const n of AMIS_UN) for (const uid of Object.keys((await dansDelai(rtdb.ref(n).once('value'))).val() ?? {})) porter(uid, `${n}/${uid}`);
  for (const n of AMIS_DEUX) {
    for (const [x, l] of Object.entries((await dansDelai(rtdb.ref(n).once('value'))).val() ?? {})) {
      for (const y of Object.keys(l)) for (const uid of new Set([x, y])) porter(uid, `${n}/${x}/${y}`);
    }
  }
  // Une clé qui n'est l'uid de personne (client modifié) : lettres et chiffres seulement (règles), absente d'Auth, donc effacée.
  const uids = [...chemins.keys()].sort();
  const comptes = await comptesExistants(auth, uids);
  const profils = await lireDocs(db, uids.map((u) => `joueurs/${u}`));
  const actions = [];
  // Un chemin à deux comptes partis ne s'efface qu'une fois.
  const pris = new Set();
  for (const [i, uid] of uids.entries()) {
    const c = comptes.get(uid);
    const p = profils[i];
    const raison = !c ? "compte absent d'Auth" : p.exists && p.get('supprime') === true ? 'compte supprimé (pierre tombale)' : c.disabled && !p.exists ? 'compte bloqué, sans profil' : null;
    const siens = chemins.get(uid).filter((x) => !pris.has(x));
    if (!raison || !siens.length) continue;
    for (const x of siens) pris.add(x);
    actions.push({ type: 'amis', uid, chemins: siens, detail: raison });
  }
  return { actions, notes: [`${des(uids.length, 'compte')} dans les amis, dont ${nombre(actions.length)} à effacer.`] };
}

/** Uid abusif : ses lots et son profil, puis le compte bloqué (updateUser disabled). */
export async function abus({ auth, db }, uid) {
  let compte = null;
  try {
    compte = await auth.getUser(uid);
  } catch (e) {
    if (e.code !== 'auth/user-not-found') throw e;
  }
  const lots = await cheminsLots(db, uid);
  const [profil] = await lireDocs(db, [`joueurs/${uid}`]);
  const actions = [];
  const notes = [];
  if (lots.length) actions.push({ type: 'lots', uid, chemins: lots });
  if (profil.exists) actions.push({ type: 'doc', quoi: profil.get('supprime') === true ? 'la pierre tombale' : 'le profil', chemin: profil.ref.path });
  if (!compte) notes.push(`${uid} n'est pas dans Auth : ses données seules.`);
  else if (compte.disabled) notes.push(`${uid} est déjà bloqué.`);
  else actions.push({ type: 'bloquer', uid });
  if (compte) notes.push('Relancer dans une heure : un jeton déjà donné vaut encore jusqu’à une heure (lots écrits entre-temps).');
  return { actions, notes };
}

/**
 * Taille d'un document dans Firestore (calcul de la doc « Storage size
 * calculations ») : le nom, les champs, 32 octets. Approchée (un entier et
 * un réel comptent 8, comme une heure).
 */
export function tailleDoc(chemin, data) {
  const octets = (s) => Buffer.byteLength(s, 'utf8') + 1;
  const valeur = (v) => {
    if (v === null || v === undefined || typeof v === 'boolean') return 1;
    if (typeof v === 'number') return 8;
    if (typeof v === 'string') return octets(v);
    if (Array.isArray(v)) return v.reduce((n, x) => n + valeur(x), 0);
    if (typeof v.toMillis === 'function') return 8;
    if (v instanceof Uint8Array) return v.length;
    if (typeof v.latitude === 'number') return 16;
    if (typeof v.path === 'string' && typeof v.firestore === 'object') return nom(v.path);
    return Object.entries(v).reduce((n, [k, x]) => n + octets(k) + valeur(x), 0);
  };
  const nom = (c) => c.split('/').reduce((n, s) => n + octets(s), 0) + 16;
  return nom(chemin) + valeur(data) + 32;
}

/** Plafond des lectures de `releve --taille` (une par lot) sans --max-lectures : le quota Spark est de 50 000 lectures par jour, partagé avec l'appli. */
export const MAX_LECTURES = 5000;

/**
 * Relevé par uid, les plus gros d'abord (surveillance du Gio, D34). Sans
 * `taille` : le nombre de lots par agrégation count() (une lecture par
 * tranche de 1 000 lots), jamais leur contenu ; `n` n'étant pas indexé
 * (firestore.indexes.json), les événements ne se comptent pas ainsi. Avec
 * `taille` : chaque lot lu (une lecture par lot) pour ses événements et ses
 * octets, refusé avant toute lecture des lots au-delà de `maxLectures`
 * lots ; `uid` : un seul compte.
 */
export async function releve({ auth, db }, { taille = false, uid = null, maxLectures = MAX_LECTURES } = {}) {
  const uids = uid ? [uid] : await uidsJoueurs(db);
  const existants = await comptesExistants(auth, uids);
  const profils = [];
  for (const lot of morceaux(uids, PAGE)) profils.push(...(await lireDocs(db, lot.map((u) => `joueurs/${u}`))));
  const colLots = (u) => db.collection('joueurs').doc(u).collection('lots');
  const nbLots = [];
  for (const u of uids) nbLots.push((await colLots(u).count().get()).data().count);
  const totalLots = nbLots.reduce((a, b) => a + b, 0);
  // listDocuments, profils, puis count() : une lecture au moins chacun.
  const lectures = 2 * uids.length + nbLots.reduce((n, c) => n + Math.max(1, Math.ceil(c / 1000)), 0);
  const notes = [];
  if (taille && totalLots > maxLectures) {
    throw new Error(
      `releve --taille lirait ${des(totalLots, 'lot')}, une lecture chacun, plus que le plafond de ${nombre(maxLectures)} (quota Spark : 50 000 lectures par jour, partagé avec l'appli). ` +
        'Le relevé sans --taille compte les lots sans les lire ; --uid U pour un seul compte, ou --max-lectures N.',
    );
  }
  const lignes = [];
  for (const [i, u] of uids.entries()) {
    const c = existants.get(u);
    const profil = profils[i];
    const ligne = { uid: u, compte: !c ? 'absent' : c.disabled ? 'bloqué' : 'actif', lots: nbLots[i], tombe: profil.exists && profil.get('supprime') === true };
    if (taille) {
      const lots = nbLots[i] ? await documents(colLots(u), null) : [];
      const octetsLots = lots.reduce((n, d) => n + tailleDoc(d.ref.path, d.data()), 0);
      ligne.lots = lots.length;
      ligne.evenements = lots.reduce((n, d) => n + Number(d.get('n') ?? 0), 0);
      ligne.octets_lots = octetsLots;
      ligne.octets = octetsLots + (profil.exists ? tailleDoc(profil.ref.path, profil.data()) : 0);
    }
    lignes.push(ligne);
  }
  lignes.sort((a, b) => (b.octets ?? 0) - (a.octets ?? 0) || b.lots - a.lots || a.uid.localeCompare(b.uid));
  const total = lignes.reduce((n, l) => n + l.lots, 0);
  notes.push(
    `${des(uids.length, 'uid', 'uid')}, ${des(total, 'lot')}` +
      (taille ? `, ≈ ${nombre(lignes.reduce((n, l) => n + l.octets, 0))} octets en tout.` : ' (comptés sans être lus ; --taille pour leurs événements et leurs octets).'),
    `Lectures : ≈ ${nombre(lectures + (taille ? totalLots : 0))}${taille ? ` (dont ${nombre(totalLots)} pour lire les lots)` : ''}.`,
  );
  return { actions: [], notes, releve: lignes };
}
