// Les amis d'un compte sans le SDK temps réel (#9, lot 4) : par l'API REST de
// Realtime Database, une requête ne compte pas dans les 100 connexions
// simultanées de l'offre Spark, et n'ajoute rien à télécharger. À l'ouverture
// (a-t-il des amis, des demandes ?), à la suppression du compte, à l'export.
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

/** Combien d'amis et de demandes reçues : la connexion ne s'ouvre que s'il y a un ami. */
export async function relever(a: AccesRest): Promise<{ amis: number; demandes: number }> {
  const [amis, demandes] = await Promise.all([lire(a, 'amis'), lire(a, 'demandes')]);
  return { amis: Object.keys(amis).length, demandes: Object.keys(demandes).length };
}

/**
 * Tout ce que ce compte a ici, chez lui et chez les autres, effacé d'un coup
 * (suppression du compte, avant deleteUser ; rejouable). Restent les lignes
 * de ceux qui l'ont bloqué, qu'il ne peut pas voir : l'outil du propriétaire
 * les retire (scripts/admin/, amis).
 */
export async function effacerAmis(a: AccesRest): Promise<void> {
  const { uid } = a;
  const [amis, demandes, envoyees] = await Promise.all([lire(a, 'amis'), lire(a, 'demandes'), lire(a, 'envoyees')]);
  const x: Record<string, null> = { [`noms/${uid}`]: null, [`presence/${uid}`]: null, [`blocages/${uid}`]: null };
  for (const u of Object.keys(amis)) x[`amis/${uid}/${u}`] = x[`amis/${u}/${uid}`] = x[cheminBilan(uid, u)] = null;
  for (const u of Object.keys(demandes)) x[`demandes/${uid}/${u}`] = x[`envoyees/${u}/${uid}`] = null;
  for (const u of Object.keys(envoyees)) x[`envoyees/${uid}/${u}`] = x[`demandes/${u}/${uid}`] = null;
  await requete(a, '', { corps: x });
}

export interface AmisExport {
  amis: { nom: string | null; depuis: string; bilan: Bilan }[];
  demandes_envoyees: string[];
  demandes_recues: (string | null)[];
  bloques: string[];
}

/** Pour « Exporter mes données » : les pseudos, jamais l'identifiant des autres. */
export async function exporterAmis(a: AccesRest): Promise<AmisExport> {
  const [amis, demandes, envoyees, blocages] = await Promise.all([lire<number>(a, 'amis'), lire(a, 'demandes'), lire<string>(a, 'envoyees'), lire<string>(a, 'blocages')]);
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
  };
}
