// Les amis d'un compte sans le SDK temps réel (#9, lot 4) : par l'API REST de
// Realtime Database, une requête ne compte pas dans les 100 connexions
// simultanées de l'offre Spark, et n'ajoute rien à télécharger. À l'ouverture
// (a-t-il des amis, des demandes ?), à la suppression du compte, à l'export.
import type { InvitationLue } from './invitations';
import { cheminBilan, type Bilan } from './reseau';

/** Où et au nom de qui : l'adresse de la base (`?ns=` aux émulateurs) et le jeton d'identité du compte. */
export interface AccesRest {
  uid: string;
  jeton(): Promise<string>;
  /** `https://….firebasedatabase.app`, sans barre finale. */
  base: string;
  ns?: string;
}

async function requete(a: AccesRest, chemin: string, o: { corps?: unknown; params?: Record<string, string> } = {}): Promise<unknown> {
  const p = new URLSearchParams({ ...(a.ns ? { ns: a.ns } : {}), ...o.params, auth: await a.jeton() });
  const r = await fetch(`${a.base}/${chemin}.json?${p}`, o.corps === undefined ? {} : { method: 'PATCH', body: JSON.stringify(o.corps) });
  if (!r.ok) throw Object.assign(new Error(`amis : ${chemin || 'écriture'} : HTTP ${r.status}`), { code: r.status === 401 || r.status === 403 ? 'permission-denied' : 'unavailable' });
  return r.json();
}
const lire = async <X>(a: AccesRest, noeud: string): Promise<Record<string, X>> => ((await requete(a, `${noeud}/${a.uid}`)) ?? {}) as Record<string, X>;

export interface Releve {
  amis: number;
  demandes: number;
  invitations: Record<string, InvitationLue>;
}
/** Combien d'amis et de demandes reçues, et les invitations : la connexion ne s'ouvre que s'il y a un ami. */
export async function relever(a: AccesRest): Promise<Releve> {
  const [amis, demandes, invitations] = await Promise.all([lire(a, 'amis'), lire(a, 'demandes'), lire<InvitationLue>(a, 'invitations')]);
  return { amis: Object.keys(amis).length, demandes: Object.keys(demandes).length, invitations };
}

/** Cette salle existe-t-elle encore ? (Une invitation survit à la salle si l'appli de qui invitait s'est fermée.) */
export const salleOuverte = async (a: AccesRest, code: string): Promise<boolean> => (await requete(a, `salles/${code}/etat`)) !== null;

/** Écarte une invitation reçue, sans connexion ouverte. */
export const ecarterRest = async (a: AccesRest, de: string): Promise<void> => void (await requete(a, '', { corps: { [`invitations/${a.uid}/${de}`]: null } }));

/**
 * Tout ce que ce compte a ici, chez lui et chez les autres, effacé d'un coup
 * (suppression du compte, avant deleteUser ; rejouable). Restent les lignes
 * de ceux qui l'ont bloqué, ou dont il a écarté l'invitation, qu'il ne peut
 * pas voir : l'outil du propriétaire les retire (scripts/admin/, amis).
 */
export async function effacerAmis(a: AccesRest): Promise<void> {
  const { uid } = a;
  const [amis, demandes, envoyees, invitations, invitees] = await Promise.all(['amis', 'demandes', 'envoyees', 'invitations', 'invitees'].map((n) => lire(a, n))) as [object, object, object, object, object];
  const x: Record<string, null> = { [`noms/${uid}`]: null, [`presence/${uid}`]: null, [`blocages/${uid}`]: null, [`reglages/${uid}`]: null };
  for (const u of Object.keys(amis)) x[`amis/${uid}/${u}`] = x[`amis/${u}/${uid}`] = x[cheminBilan(uid, u)] = null;
  for (const u of Object.keys(demandes)) x[`demandes/${uid}/${u}`] = x[`envoyees/${u}/${uid}`] = null;
  for (const u of Object.keys(envoyees)) x[`envoyees/${uid}/${u}`] = x[`demandes/${u}/${uid}`] = null;
  for (const u of Object.keys(invitations)) x[`invitations/${uid}/${u}`] = x[`invitees/${u}/${uid}`] = null;
  for (const u of Object.keys(invitees)) x[`invitees/${uid}/${u}`] = x[`invitations/${u}/${uid}`] = null;
  await requete(a, '', { corps: x });
}

export interface AmisExport {
  amis: { nom: string | null; depuis: string; bilan: Bilan }[];
  demandes_envoyees: string[];
  demandes_recues: (string | null)[];
  bloques: string[];
  invitations_envoyees: string[];
  invitations_recues: string[];
  amis_seulement: boolean;
}

/** Pour « Exporter mes données » : les pseudos, jamais l'identifiant des autres. */
export async function exporterAmis(a: AccesRest): Promise<AmisExport> {
  const [amis, demandes, envoyees, blocages, invitations, invitees, reglages] = await Promise.all([
    lire<number>(a, 'amis'),
    lire(a, 'demandes'),
    lire<string>(a, 'envoyees'),
    lire<string>(a, 'blocages'),
    lire<InvitationLue>(a, 'invitations'),
    lire<InvitationLue>(a, 'invitees'),
    lire<true>(a, 'reglages'),
  ]);
  const nom = (u: string) => requete(a, `noms/${u}`) as Promise<string | null>;
  return {
    amis: await Promise.all(
      Object.entries(amis).map(async ([u, depuis]) => {
        const b = (await requete(a, cheminBilan(a.uid, u))) as { a: number; b: number } | null;
        return { nom: await nom(u), depuis: new Date(depuis).toISOString(), bilan: a.uid < u ? { moi: b?.a ?? 0, lui: b?.b ?? 0 } : { moi: b?.b ?? 0, lui: b?.a ?? 0 } };
      }),
    ),
    demandes_envoyees: Object.values(envoyees),
    demandes_recues: await Promise.all(Object.keys(demandes).map(nom)),
    bloques: Object.values(blocages),
    invitations_envoyees: Object.values(invitees).map((i) => i.nom),
    invitations_recues: Object.values(invitations).map((i) => i.nom),
    amis_seulement: !!reglages.amis_seulement,
  };
}
