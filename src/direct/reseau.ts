// La salle sur Realtime Database (#9) : créer, rejoindre, écouter, écrire. Le
// SDK est un morceau à part, chargé seulement quand on ouvre une partie en
// direct (jamais au démarrage). Tout ce qui décide est dans salle.ts ; ici, on
// écrit ce qu'il dit et l'on rend chaque état reçu.
//
// La présence : `la` passe à false côté serveur à la coupure (onDisconnect),
// et revient à true à chaque reconnexion (.info/connected). L'heure : celle du
// serveur, estimée par .info/serverTimeOffset ; deux téléphones mal réglés
// ouvrent quand même la question ensemble.
import type { Question } from '../quiz/types';
import { charger, compte } from '../sync/firebase';
import type { Choix } from './choix';
import { cleQuestion, DEPART_MS, ENTRE_MS, hoteAttendu, joueursTries, JOUEURS_MAX, nouveauCode, presents, prochainGeste, refusEntree, VERSION_SALLE, type Geste, type Reponse, type Salle } from './salle';

type Sdk = typeof import('firebase/database');
export interface ServiceDirect {
  sdk: Sdk;
  db: import('firebase/database').Database;
  uid: string;
}

/** L'instance de la base (offre Spark, Belgique : au plus près d'eur3, où est Firestore). */
export const URL_BASE = 'https://terramemo-geo-default-rtdb.europe-west1.firebasedatabase.app';

let base: Promise<Omit<ServiceDirect, 'uid'>> | null = null;

/** Le SDK et la base, en ligne : partagés par la partie en direct et les amis (src/amis/), donc une seule connexion par page. */
export async function ouvrirBase(): Promise<Omit<ServiceDirect, 'uid'>> {
  const s = await charger();
  base ??= import('firebase/database').then((sdk) => {
    const db = sdk.getDatabase(s.a.app, URL_BASE);
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('emulateurs')) sdk.connectDatabaseEmulator(db, '127.0.0.1', 8064);
    return { sdk, db };
  });
  base.catch(() => (base = null));
  const b = await base;
  b.sdk.goOnline(b.db);
  return b;
}

/** Le SDK, la base et le compte du joueur (un invité anonyme est créé s'il n'y en a pas : décision « Comptes »). */
export async function chargerDirect(): Promise<ServiceDirect> {
  const uid = await compte(await charger());
  return { ...(await ouvrirBase()), uid };
}

const teneurs = new WeakMap<object, number>();
/**
 * Garde la connexion ouverte ; la fonction rendue la lâche. Le dernier qui
 * lâche la coupe : l'offre Spark en a 100 à la fois, pour tous les joueurs.
 */
export function tenir({ sdk, db }: Pick<ServiceDirect, 'sdk' | 'db'>): () => void {
  teneurs.set(db, (teneurs.get(db) ?? 0) + 1);
  sdk.goOnline(db);
  let tenue = true;
  return () => {
    if (!tenue) return;
    tenue = false;
    const n = teneurs.get(db)! - 1;
    teneurs.set(db, n);
    if (!n) sdk.goOffline(db);
  };
}

export type Refus = NonNullable<ReturnType<typeof refusEntree>>;
/** On n'entre pas dans cette salle : `raison` choisit le message. */
export class ErreurSalle extends Error {
  constructor(readonly raison: Refus) {
    super(`salle : ${raison}`);
  }
}

export interface Connexion {
  code: string;
  uid: string;
  /** L'heure du serveur (ms). */
  maintenant(): number;
  /** Le dernier état reçu ; null une fois la salle effacée. */
  salle(): Salle | null;
  choisir(c: Choix): Promise<void>;
  renommer(nom: string): Promise<void>;
  /** L'hôte lance une manche : les questions tirées, ceux qui sont là. */
  lancer(questions: readonly Question[]): Promise<void>;
  repondre(i: number, r: Reponse): Promise<void>;
  /** Devenir l'hôte d'une salle dont l'hôte n'est plus là. */
  prendreLaMain(): Promise<void>;
  /** Retour au salon après une partie (l'hôte). */
  salon(): Promise<void>;
  /** Quitte la salle, et l'efface si l'on y était seul. */
  quitter(): Promise<void>;
}

export interface OptionsConnexion {
  /** À chaque changement, y compris l'état de sa propre connexion. */
  surEtat(s: Salle | null, connecte: boolean): void;
  /** Les questions de la salle, lues et vérifiées ; pour mener la partie. */
  questions(): readonly Question[] | null;
}

const neuf = (sdk: Sdk, nom: string) => ({ nom, arrive: sdk.serverTimestamp(), la: true });

/** Une salle neuve, dont on est l'hôte ; rend son code. */
export async function creerSalle(s: ServiceDirect, choix: Choix, nom: string): Promise<string> {
  const code = nouveauCode();
  await s.sdk.set(s.sdk.ref(s.db, `salles/${code}`), { v: VERSION_SALLE, cree: s.sdk.serverTimestamp(), hote: s.uid, etat: 'salon', choix, joueurs: { [s.uid]: neuf(s.sdk, nom) } });
  return code;
}

/** Entre dans la salle (ou y revient) et l'écoute ; lève ErreurSalle si l'on ne peut pas entrer. */
export async function entrer(s: ServiceDirect, code: string, nom: string, o: OptionsConnexion): Promise<Connexion> {
  const { sdk, db, uid } = s;
  const racine = `salles/${code}`;
  const vers = (chemin: string) => sdk.ref(db, `${racine}/${chemin}`);
  const moi = vers(`joueurs/${uid}`);
  const lue = (await sdk.get(sdk.ref(db, racine))).val() as Salle | null;
  const refus = refusEntree(lue, uid);
  if (refus) throw new ErreurSalle(refus);
  if (!lue!.joueurs[uid]) await sdk.set(moi, neuf(sdk, nom));

  const lacher = tenir(s);
  let etat: Salle | null = null;
  let connecte = false;
  let decalage = 0;
  let fini = false;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const maintenant = () => Date.now() + decalage;

  function executer(g: Geste): Promise<void> {
    if (g.type === 'corriger') return sdk.set(vers('tour/fin'), sdk.serverTimestamp());
    if (g.type === 'suivante') return sdk.set(vers('tour'), { i: g.i, debut: Math.round(maintenant() + ENTRE_MS) });
    return sdk.set(vers('etat'), 'fini');
  }

  /** Si c'est à cet appareil de mener : la relève d'un hôte parti, puis le prochain geste à son heure. */
  function mener(): void {
    clearTimeout(minuterie);
    // Au salon, pas de relève d'office : un hôte parti envoyer le lien par WhatsApp est coupé, et le premier arrivé lui
    // prendrait sa salle (prendreLaMain, sur demande). En partie, la suite ne peut pas l'attendre.
    if (fini || etat?.etat !== 'partie' || !connecte || hoteAttendu(etat) !== uid) return;
    const rate = (e: unknown) => console.warn('Direct : geste de l’hôte refusé :', e);
    if (etat.hote !== uid) return void sdk.set(vers('hote'), uid).catch(rate);
    const questions = o.questions();
    const p = questions && prochainGeste(etat, questions, maintenant());
    if (p) minuterie = setTimeout(() => void executer(p.geste).catch(rate), p.dans);
  }

  function recu(): void {
    if (fini) return;
    o.surEtat(etat, connecte);
    mener();
  }

  const arrets = [
    sdk.onValue(sdk.ref(db, '.info/serverTimeOffset'), (x) => {
      decalage = (x.val() as number | null) ?? 0;
    }),
    sdk.onValue(sdk.ref(db, '.info/connected'), (x) => {
      connecte = x.val() === true;
      if (connecte && !fini) {
        // D'abord ce que le serveur fera à la coupure, puis « je suis là » : dans l'autre ordre, une coupure entre les deux laisserait un fantôme.
        const la = vers(`joueurs/${uid}/la`);
        void sdk
          .onDisconnect(la)
          .set(false)
          .then(() => (fini ? undefined : sdk.set(la, true)))
          .catch((e: unknown) => console.warn('Direct : présence non posée :', e));
      }
      recu();
    }),
    sdk.onValue(
      sdk.ref(db, racine),
      (x) => {
        const v = x.val() as Salle | null;
        etat = v?.joueurs && v.hote ? v : null;
        recu();
      },
      (e) => console.warn('Direct : salle illisible :', e),
    ),
  ];

  const quitter = (): Promise<void> => (fini ? Promise.resolve() : partir().finally(lacher));
  async function partir(): Promise<void> {
    fini = true;
    clearTimeout(minuterie);
    for (const a of arrets) a();
    await sdk.onDisconnect(vers(`joueurs/${uid}/la`)).cancel();
    const e = etat;
    if (!e) return;
    const autres = presents(e).filter((u) => u !== uid);
    if (!autres.length) {
      if (e.hote !== uid) await sdk.set(vers('hote'), uid);
      return sdk.remove(sdk.ref(db, racine));
    }
    // L'hôte cède sa place au plus ancien des autres.
    if (e.hote === uid) await sdk.set(vers('hote'), autres[0]);
    // Hors du salon, la ligne reste (ses points au podium), marquée absente.
    if (e.etat !== 'salon') return sdk.set(vers(`joueurs/${uid}/la`), false);
    return sdk.remove(moi);
  }

  // Deux arrivées au même instant à la dernière place : les règles ne savent pas compter, le dernier arrivé ressort.
  const relue = (await sdk.get(sdk.ref(db, racine))).val() as Salle | null;
  if (relue && joueursTries(relue).findIndex((j) => j.uid === uid) >= JOUEURS_MAX) {
    fini = true;
    for (const a of arrets) a();
    await sdk.remove(moi);
    lacher();
    throw new ErreurSalle('pleine');
  }

  return {
    code,
    uid,
    maintenant,
    salle: () => etat,
    choisir: (c) => sdk.set(vers('choix'), c),
    renommer: (n) => sdk.set(vers(`joueurs/${uid}/nom`), n),
    lancer: (questions) =>
      sdk.update(sdk.ref(db, racine), {
        etat: 'partie',
        // Sans les entités : elles ne servent qu'au tirage.
        questions: JSON.stringify(questions.map(({ entites: _, ...q }) => q)),
        partants: Object.fromEntries(presents(etat!).map((u) => [u, true])),
        tour: { i: 0, debut: Math.round(maintenant() + DEPART_MS) },
        reponses: null,
      }),
    repondre: (i, r) => sdk.set(vers(`reponses/${cleQuestion(i)}/${uid}`), { juste: r.juste, temps_ms: Math.round(r.temps_ms), ...(r.choisi === null ? {} : { choisi: r.choisi }) }),
    prendreLaMain: () => sdk.set(vers('hote'), uid),
    salon: () => sdk.set(vers('etat'), 'salon'),
    quitter,
  };
}
