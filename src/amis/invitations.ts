// Les invitations à une partie en direct (#9, lot 5, décision « Invitations »)
// sur Realtime Database (database.rules.json) : un joueur présent dans une
// salle invite un compte, ami ou non. Une seule par expéditeur et destinataire,
// valable 10 minutes ; retirée quand l'expéditeur quitte la salle.
//
// Ni un blocage ni « amis seulement » ne se disent à l'expéditeur : la base
// refuse en silence, et l'appli répond « Invitation envoyée ». invitees/ est ce
// que l'expéditeur a envoyé, pour lui : de quoi l'annuler, et tout effacer avec
// son compte.
import type { ServiceDirect } from '../direct/reseau';
import { clePseudo } from '../epreuve/chrono';
import { poserNom, type ServiceAmis } from './reseau';

export const DUREE_INVITATION_MS = 10 * 60_000;

/** invitations/{à qui}/{de qui} (nom : celui qui invite) et invitees/{de qui}/{à qui} (nom : l'invité). */
export interface InvitationLue {
  salle: string;
  nom: string;
  le: number;
}
export interface Invitation {
  /** L'autre : qui invite (reçue), ou qui est invité (envoyée). */
  uid: string;
  nom: string;
  salle: string;
  /** La fin de validité, à l'horloge de cet appareil. */
  fin: number;
}

/** Celles qui valent encore, la plus récente d'abord ; `decalage` : heure du serveur moins celle de l'appareil. */
export function valables(lues: Record<string, InvitationLue> | null, maintenant: number, decalage = 0): Invitation[] {
  return Object.entries(lues ?? {})
    .map(([uid, x]) => ({ uid, nom: x.nom, salle: x.salle, fin: x.le + DUREE_INVITATION_MS - decalage }))
    .filter((x) => x.fin > maintenant)
    .sort((a, b) => b.fin - a.fin);
}

const refusee = (e: unknown): boolean => /permission.denied/i.test(String((e as { code?: string }).code ?? e));

export type ResultatInvitation = 'envoyee' | 'inconnu' | 'soi' | 'bloque';

/** Invite ce compte (un ami de la liste) dans la salle où l'on est. */
export async function inviter(s: ServiceAmis, code: string, lui: { uid: string; nom: string }): Promise<void> {
  const { sdk, db, uid } = s;
  await poserNom(s);
  const le = sdk.serverTimestamp();
  await sdk.set(sdk.ref(db, `invitees/${uid}/${lui.uid}`), { salle: code, nom: lui.nom, le });
  try {
    await sdk.set(sdk.ref(db, `invitations/${lui.uid}/${uid}`), { salle: code, nom: s.pseudo, le });
  } catch (e) {
    // L'écriture d'avant, aux mêmes conditions, est passée : bloqué, ou « amis seulement ». Ça ne se dit pas.
    if (!refusee(e)) throw e;
  }
}

/** Invite par pseudo, ami ou non. */
export async function inviterPseudo(s: ServiceAmis, code: string, pseudo: string): Promise<{ resultat: ResultatInvitation; nom: string }> {
  const lu = await s.lirePseudo(clePseudo(pseudo));
  if (!lu) return { resultat: 'inconnu', nom: pseudo };
  const nom = lu.pseudo;
  if (lu.uid === s.uid) return { resultat: 'soi', nom };
  if ((await s.sdk.get(s.sdk.ref(s.db, `blocages/${s.uid}/${lu.uid}`))).exists()) return { resultat: 'bloque', nom };
  await inviter(s, code, { uid: lu.uid, nom });
  return { resultat: 'envoyee', nom };
}

const effacer = (s: ServiceDirect, x: Record<string, null>): Promise<void> => (Object.keys(x).length ? s.sdk.update(s.sdk.ref(s.db), x) : Promise.resolve());

/** Retire une invitation envoyée. */
export const annulerInvitation = (s: ServiceDirect, a: string): Promise<void> => effacer(s, { [`invitations/${a}/${s.uid}`]: null, [`invitees/${s.uid}/${a}`]: null });

/** On quitte la salle : ses invitations n'ont plus lieu d'être, ni celles qui ont expiré. */
export async function annulerInvitations(s: ServiceDirect, code: string): Promise<void> {
  const lues = ((await s.sdk.get(s.sdk.ref(s.db, `invitees/${s.uid}`))).val() ?? {}) as Record<string, InvitationLue>;
  const x: Record<string, null> = {};
  for (const [a, i] of Object.entries(lues)) if (i.salle === code || i.le + DUREE_INVITATION_MS < Date.now()) x[`invitations/${a}/${s.uid}`] = x[`invitees/${s.uid}/${a}`] = null;
  await effacer(s, x);
}

/** Écarte une invitation reçue (ignorée, ou suivie) ; l'expéditeur n'en sait rien. */
export const ecarter = (s: ServiceDirect, de: string): Promise<void> => effacer(s, { [`invitations/${s.uid}/${de}`]: null });

/** Celles que l'on a envoyées depuis cette salle, à chaque changement ; la fonction rendue arrête tout. */
export function ecouterInvitees(s: ServiceDirect, code: string, sur: (x: Invitation[]) => void, surErreur: (e: unknown) => void): () => void {
  const { sdk, db, uid } = s;
  let decalage = 0;
  const arrets = [
    sdk.onValue(sdk.ref(db, '.info/serverTimeOffset'), (x) => void (decalage = (x.val() as number | null) ?? 0)),
    sdk.onValue(sdk.ref(db, `invitees/${uid}`), (x) => sur(valables(x.val() as Record<string, InvitationLue> | null, Date.now(), decalage).filter((i) => i.salle === code)), surErreur),
  ];
  return () => arrets.forEach((a) => a());
}

/** « Amis seulement » : un inconnu ne peut plus inviter (il peut encore demander à devenir ami) ; ses invitations déjà là partent. */
export async function reglerAmisSeulement(s: ServiceAmis, oui: boolean, inconnus: readonly string[] = []): Promise<void> {
  await poserNom(s);
  const x: Record<string, true | null> = { [`reglages/${s.uid}/amis_seulement`]: oui ? true : null };
  if (oui) for (const u of inconnus) x[`invitations/${s.uid}/${u}`] = null;
  await s.sdk.update(s.sdk.ref(s.db), x);
}
