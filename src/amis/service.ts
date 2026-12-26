// Les amis branchés sur les comptes et Firebase (#9, lot 4) : qui est connecté,
// sous quel pseudo réservé, et l'accès à la base. Morceau à la demande.
import { ouvrirBase, URL_BASE } from '../direct/reseau';
import { clePseudo, estPseudoInvite } from '../epreuve/chrono';
import type { Comptes } from '../sync/comptes';
import type { Service } from '../sync/firebase';
import type { LirePseudo, ServiceAmis } from './reseau';
import type { Invitation } from './invitations';
import { ecarterRest, relever, salleOuverte, type AccesRest, type Releve } from './rest';

const emulateurs = (): boolean => import.meta.env.DEV && new URLSearchParams(location.search).has('emulateurs');

/** L'accès REST de ce compte (aux émulateurs, l'espace de la vraie base). */
export const accesRest = (s: Service, uid: string): AccesRest => ({
  uid,
  jeton: () => s.a.currentUser!.getIdToken(),
  ...(emulateurs() ? { base: 'http://127.0.0.1:8064', ns: new URL(URL_BASE).hostname.split('.')[0]! } : { base: URL_BASE }),
});

/** Celui du compte connecté ; null pour un invité, une session perdue ou une suppression en cours. */
export async function accesDuCompte(c: Pick<Comptes, 'pourSynchro'>): Promise<AccesRest | null> {
  const x = await c.pourSynchro();
  return x && accesRest(x.service, x.uid);
}

const lecteurPseudo =
  ({ m, db }: Service): LirePseudo =>
  async (cle) => {
    const d = await m.fs.getDoc(m.fs.doc(db, 'pseudos', cle));
    return d.exists() ? { uid: String(d.data().uid), pseudo: String(d.data().pseudo) } : null;
  };

/** Ce que le suivi (suivi.ts) demande sans connexion temps réel. */
export const sansConnexion = (c: Pick<Comptes, 'pourSynchro'>, pseudo: () => string | null) => ({
  /** null sans compte, ou sans pseudo à lui : personne ne peut alors le demander ni l'inviter. */
  async relever(): Promise<Releve | null> {
    const p = pseudo();
    const a = !p || estPseudoInvite(p) ? null : await accesDuCompte(c);
    return a && relever(a);
  },
  /** À montrer ? Le pseudo est bien à qui invite (la base ne sait pas le vérifier), et la salle existe encore. */
  async confirmer(i: Pick<Invitation, 'uid' | 'nom' | 'salle'>): Promise<boolean> {
    const x = await c.pourSynchro();
    if (!x) return false;
    const [p, ouverte] = await Promise.all([lecteurPseudo(x.service)(clePseudo(i.nom)), salleOuverte(accesRest(x.service, x.uid), i.salle)]);
    return ouverte && p?.uid === i.uid;
  },
  async ecarter(de: string): Promise<void> {
    const a = await accesDuCompte(c);
    if (a) await ecarterRest(a, de);
  },
});

/**
 * De quoi gérer ses amis ; 'invite' sans compte, 'pseudo' pour un compte sans
 * pseudo à lui (« Guest-N », ou jamais choisi) : on ne pourrait pas le demander.
 */
export async function serviceAmis(c: Pick<Comptes, 'pourSynchro'>, pseudo: string | null): Promise<ServiceAmis | 'invite' | 'pseudo'> {
  const x = await c.pourSynchro();
  if (!x) return 'invite';
  if (!pseudo || estPseudoInvite(pseudo)) return 'pseudo';
  const lirePseudo = lecteurPseudo(x.service);
  const p = await lirePseudo(clePseudo(pseudo));
  if (p?.uid !== x.uid) return 'pseudo';
  return { ...(await ouvrirBase()), uid: x.uid, pseudo: p.pseudo, lirePseudo };
}
