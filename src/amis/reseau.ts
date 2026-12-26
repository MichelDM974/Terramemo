// Les amis d'un compte (#9, lot 4, décisions « Multijoueur » et « Amis ») sur
// Realtime Database (database.rules.json) : demander par pseudo, accepter,
// refuser, retirer, bloquer, et l'état que l'écran montre. La présence et la
// connexion : suivi.ts ; sans SDK (à l'ouverture, à la suppression) : rest.ts.
//
// Un refus ou un blocage ne se dit pas à l'autre : sa demande reste « en
// attente » chez lui (envoyees/), et la base refuse en silence.
import { clePseudo } from '../epreuve/chrono';
import type { ServiceDirect } from '../direct/reseau';
import type { Ligne, Salle } from '../direct/salle';
import { valables, type Invitation, type InvitationLue } from './invitations';

/** À qui est ce pseudo (pseudos/{clé}, Firestore) : son uid et son écriture ; null s'il n'est à personne. */
export type LirePseudo = (cle: string) => Promise<{ uid: string; pseudo: string } | null>;

export interface ServiceAmis extends ServiceDirect {
  /** Le pseudo réservé de ce compte. */
  pseudo: string;
  lirePseudo: LirePseudo;
}

export interface Bilan {
  moi: number;
  lui: number;
}
export interface Ami {
  uid: string;
  nom: string;
  enLigne: boolean;
  bilan: Bilan;
}
export interface Demande {
  uid: string;
  nom: string;
  /** Ce pseudo est bien réservé à ce compte ; faux : un nom inventé, ou changé à l'instant. */
  verifie: boolean;
}
export interface EtatAmis {
  amis: Ami[];
  demandes: Demande[];
  envoyees: { uid: string; nom: string }[];
  bloques: { uid: string; nom: string }[];
  /** Invitations reçues à une partie en direct, encore valables, sous un pseudo confirmé (lot 5). */
  invitations: Invitation[];
  /** Le réglage « amis seulement » de ce compte. */
  amisSeulement: boolean;
}

/** bilans/{a}/{b}, a avant b (l'ordre des règles) : un seul nœud pour deux. */
export const cheminBilan = (x: string, y: string): string => (x < y ? `bilans/${x}/${y}` : `bilans/${y}/${x}`);

interface BilanLu {
  a: number;
  b: number;
  fin: number;
  salle: string;
}
const bilanDe = (moi: string, lui: string, v: BilanLu | null): Bilan => (!v ? { moi: 0, lui: 0 } : moi < lui ? { moi: v.a, lui: v.b } : { moi: v.b, lui: v.a });

const majRacine = (s: ServiceDirect, x: Record<string, unknown>) => s.sdk.update(s.sdk.ref(s.db), x);

/** Le nom du compte, que toute autre écriture demande (règles) ; écrit s'il a changé. */
export async function poserNom(s: ServiceAmis): Promise<void> {
  const r = s.sdk.ref(s.db, `noms/${s.uid}`);
  if ((await s.sdk.get(r)).val() !== s.pseudo) await s.sdk.set(r, s.pseudo);
}

export type ResultatDemande = 'envoyee' | 'acceptee' | 'inconnu' | 'soi' | 'deja' | 'bloque';

/** Demande ce pseudo en ami. L'autre l'avait déjà demandé : les voilà amis. */
export async function demander(s: ServiceAmis, pseudo: string): Promise<{ resultat: ResultatDemande; nom: string }> {
  const { sdk, db, uid } = s;
  const lu = await s.lirePseudo(clePseudo(pseudo));
  if (!lu) return { resultat: 'inconnu', nom: pseudo };
  const nom = lu.pseudo;
  if (lu.uid === uid) return { resultat: 'soi', nom };
  const la = async (chemin: string) => (await sdk.get(sdk.ref(db, chemin))).exists();
  const [ami, bloque, demande] = await Promise.all([la(`amis/${uid}/${lu.uid}`), la(`blocages/${uid}/${lu.uid}`), la(`demandes/${uid}/${lu.uid}`)]);
  if (ami) return { resultat: 'deja', nom };
  if (bloque) return { resultat: 'bloque', nom };
  if (demande) {
    await accepter(s, lu.uid);
    return { resultat: 'acceptee', nom };
  }
  await poserNom(s);
  await sdk.set(sdk.ref(db, `envoyees/${uid}/${lu.uid}`), nom);
  try {
    await sdk.set(sdk.ref(db, `demandes/${lu.uid}/${uid}`), sdk.serverTimestamp());
  } catch (e) {
    // L'écriture d'avant est passée : un refus ici veut dire « bloqué », et ne se dit pas.
    if (!/permission.denied/i.test(String((e as { code?: string }).code ?? e))) throw e;
  }
  return { resultat: 'envoyee', nom };
}

export async function accepter(s: ServiceAmis, de: string): Promise<void> {
  const { uid, sdk } = s;
  await poserNom(s);
  await majRacine(s, {
    [`amis/${uid}/${de}`]: sdk.serverTimestamp(),
    [`amis/${de}/${uid}`]: sdk.serverTimestamp(),
    [`demandes/${uid}/${de}`]: null,
    [`demandes/${de}/${uid}`]: null,
    [`envoyees/${uid}/${de}`]: null,
    [`envoyees/${de}/${uid}`]: null,
  });
}

export const refuser = (s: ServiceDirect, de: string): Promise<void> => majRacine(s, { [`demandes/${s.uid}/${de}`]: null });

export const annuler = (s: ServiceDirect, a: string): Promise<void> => majRacine(s, { [`demandes/${a}/${s.uid}`]: null, [`envoyees/${s.uid}/${a}`]: null });

const separer = (uid: string, lui: string) => ({ [`amis/${uid}/${lui}`]: null, [`amis/${lui}/${uid}`]: null, [cheminBilan(uid, lui)]: null });

/** Plus amis, et le bilan effacé. */
export const retirer = (s: ServiceDirect, ami: string): Promise<void> => majRacine(s, separer(s.uid, ami));

export async function bloquer(s: ServiceAmis, lui: string, nom: string): Promise<void> {
  await poserNom(s);
  await majRacine(s, {
    ...separer(s.uid, lui),
    [`demandes/${s.uid}/${lui}`]: null,
    [`demandes/${lui}/${s.uid}`]: null,
    [`envoyees/${s.uid}/${lui}`]: null,
    [`invitations/${s.uid}/${lui}`]: null,
    [`invitations/${lui}/${s.uid}`]: null,
    [`invitees/${s.uid}/${lui}`]: null,
    [`blocages/${s.uid}/${lui}`]: nom,
  });
}

export const debloquer = (s: ServiceDirect, lui: string): Promise<void> => majRacine(s, { [`blocages/${s.uid}/${lui}`]: null });

/** Amis en ligne d'abord, puis par nom. */
export const trierAmis = (l: readonly Ami[]): Ami[] => [...l].sort((x, y) => Number(y.enLigne) - Number(x.enLigne) || x.nom.localeCompare(y.nom, 'fr'));

/**
 * L'état des amis, rendu à chaque changement une fois toutes les listes lues ;
 * la fonction rendue arrête tout. Un ami de plus ou de moins ouvre ou ferme
 * ses propres écoutes (nom, présence, bilan).
 */
export function ecouterAmis(s: ServiceAmis, sur: (e: EtatAmis) => void, surErreur: (e: unknown) => void): () => void {
  const { sdk, db, uid } = s;
  let fini = false;
  const listes: { amis?: string[]; demandes?: string[]; envoyees?: Record<string, string>; blocages?: Record<string, string>; invitations?: Record<string, InvitationLue> | null; amisSeulement?: boolean } = {};
  let decalage = 0;
  let expiration: ReturnType<typeof setTimeout> | undefined;
  const noms = new Map<string, string>();
  const enLigne = new Set<string>();
  const bilans = new Map<string, Bilan>();
  /** « uid nom » → ce pseudo est-il à ce compte ? Absent : pas encore su. */
  const verifies = new Map<string, boolean>();
  const suivis = new Map<string, () => void>();
  const ecouter = (chemin: string, f: (v: unknown) => void, rate: (e: unknown) => void) => sdk.onValue(sdk.ref(db, chemin), (x) => f(x.val()), rate);
  // Un ami qui nous retire ferme ses lectures : sa ligne part avec la liste, rien à dire.
  const muet = () => undefined;

  function rendre(): void {
    const { amis, demandes, envoyees, blocages, invitations, amisSeulement } = listes;
    if (fini || !amis || !demandes || !envoyees || !blocages || invitations === undefined || amisSeulement === undefined) return;
    const recues = valables(invitations, Date.now(), decalage);
    // La prochaine à expirer quitte la liste à son heure.
    clearTimeout(expiration);
    if (recues.length) expiration = setTimeout(rendre, Math.max(0, recues.at(-1)!.fin - Date.now()) + 50);
    const couples = (x: Record<string, string>) => Object.entries(x).map(([u, nom]) => ({ uid: u, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    sur({
      // Sans son nom, pas encore de ligne : elle vient à l'instant d'après.
      amis: trierAmis(amis.flatMap((u) => (noms.has(u) ? [{ uid: u, nom: noms.get(u)!, enLigne: enLigne.has(u), bilan: bilans.get(u) ?? { moi: 0, lui: 0 } }] : []))),
      demandes: demandes.flatMap((u) => {
        const nom = noms.get(u);
        const verifie = verifies.get(`${u} ${nom}`);
        return nom === undefined || verifie === undefined ? [] : [{ uid: u, nom, verifie }];
      }),
      envoyees: couples(envoyees),
      bloques: couples(blocages),
      // Un nom inventé ne se montre pas : on croirait suivre quelqu'un d'autre.
      invitations: recues.filter((i) => verifies.get(`${i.uid} ${i.nom}`)),
      amisSeulement,
    });
  }

  function verifier(u: string, nom: string): void {
    const k = `${u} ${nom}`;
    if (verifies.has(k)) return;
    s.lirePseudo(clePseudo(nom)).then(
      (p) => {
        verifies.set(k, p?.uid === u);
        rendre();
      },
      (e: unknown) => !fini && surErreur(e),
    );
  }

  /** Les écoutes propres à chaque personne : `ami:uid` et `demande:uid`. */
  function suivre(): void {
    const voulus = new Set([...(listes.amis ?? []).map((u) => `ami:${u}`), ...(listes.demandes ?? []).map((u) => `demande:${u}`)]);
    for (const [k, arreter] of suivis) {
      if (voulus.has(k)) continue;
      arreter();
      suivis.delete(k);
      if (k.startsWith('ami:')) for (const m of [enLigne, bilans]) m.delete(k.slice(4));
    }
    for (const k of voulus) {
      if (suivis.has(k)) continue;
      const [sorte, u] = k.split(':') as [string, string];
      const arrets = [
        ecouter(
          `noms/${u}`,
          (v) => {
            if (typeof v !== 'string') return;
            noms.set(u, v);
            if (sorte === 'demande') verifier(u, v);
            rendre();
          },
          muet,
        ),
      ];
      if (sorte === 'ami')
        arrets.push(
          ecouter(
            `presence/${u}`,
            (v) => {
              if (v) enLigne.add(u);
              else enLigne.delete(u);
              rendre();
            },
            muet,
          ),
          ecouter(
            cheminBilan(uid, u),
            (v) => {
              bilans.set(u, bilanDe(uid, u, v as BilanLu | null));
              rendre();
            },
            muet,
          ),
        );
      suivis.set(k, () => arrets.forEach((a) => a()));
    }
  }

  const cles = (v: unknown) => Object.keys((v ?? {}) as object);
  const arrets = [
    ecouter('.info/serverTimeOffset', (v) => void (decalage = (v as number | null) ?? 0), muet),
    ecouter(
      `invitations/${uid}`,
      (v) => {
        listes.invitations = v as Record<string, InvitationLue> | null;
        for (const [u, i] of Object.entries(listes.invitations ?? {})) verifier(u, i.nom);
        rendre();
      },
      surErreur,
    ),
    ecouter(`reglages/${uid}`, (v) => ((listes.amisSeulement = !!(v as { amis_seulement?: true } | null)?.amis_seulement), rendre()), surErreur),
    ecouter(`amis/${uid}`, (v) => ((listes.amis = cles(v)), suivre(), rendre()), surErreur),
    ecouter(`demandes/${uid}`, (v) => ((listes.demandes = cles(v)), suivre(), rendre()), surErreur),
    ecouter(`envoyees/${uid}`, (v) => ((listes.envoyees = (v ?? {}) as Record<string, string>), rendre()), surErreur),
    ecouter(`blocages/${uid}`, (v) => ((listes.blocages = (v ?? {}) as Record<string, string>), rendre()), surErreur),
  ];
  return () => {
    fini = true;
    clearTimeout(expiration);
    for (const a of [...arrets, ...suivis.values()]) a();
    suivis.clear();
  };
}

/**
 * Une partie en direct finie : un point à celui des deux qui a fini devant,
 * contre chaque ami qui l'a jouée (décision « Amis » : qui finit devant
 * l'autre, à plusieurs aussi ; une égalité parfaite ne compte pas). Les deux
 * appareils le demandent, le premier l'écrit : `fin`, l'heure de la dernière
 * correction, dit que cette partie est déjà comptée. Rend le bilan de chaque ami.
 */
export async function noterBilans(s: ServiceDirect, code: string, salle: Pick<Salle, 'tour'>, lignes: readonly Pick<Ligne, 'uid' | 'rang'>[]): Promise<Map<string, Bilan>> {
  const { sdk, db, uid } = s;
  const rendu = new Map<string, Bilan>();
  const moi = lignes.find((l) => l.uid === uid);
  const fin = salle.tour?.fin;
  if (!moi || fin === undefined || lignes.length < 2) return rendu;
  const amis = ((await sdk.get(sdk.ref(db, `amis/${uid}`))).val() ?? {}) as Record<string, number>;
  await Promise.all(
    lignes
      .filter((l) => l.uid !== uid && l.uid in amis)
      .map(async (l) => {
        const r = sdk.ref(db, cheminBilan(uid, l.uid));
        // Écouté pendant la transaction : elle part de la vraie valeur, pas d'un « rien » deviné que les règles refuseraient.
        let arreter = () => {};
        const lu = await new Promise<BilanLu | null>((oui, non) => (arreter = sdk.onValue(r, (x) => oui(x.val() as BilanLu | null), non)));
        try {
          if (l.rang === moi.rang) return void rendu.set(l.uid, bilanDe(uid, l.uid, lu));
          const premier = moi.rang < l.rang ? uid : l.uid;
          const a = uid < l.uid ? uid : l.uid;
          const t = await sdk.runTransaction(
            r,
            (v: BilanLu | null) => (v && v.fin >= fin ? undefined : { a: (v?.a ?? 0) + (premier === a ? 1 : 0), b: (v?.b ?? 0) + (premier === a ? 0 : 1), fin, salle: code }),
            { applyLocally: false },
          );
          rendu.set(l.uid, bilanDe(uid, l.uid, t.snapshot.val() as BilanLu | null));
        } finally {
          arreter();
        }
      }),
  );
  return rendu;
}
