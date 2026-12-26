// La présence d'un compte et ses demandes reçues, tant que l'appli est ouverte
// (#9, lot 4, décision « Amis ») : « en ligne » veut dire l'appli au premier
// plan. L'offre Spark a 100 connexions simultanées pour tous les joueurs,
// parties en direct comprises : on n'en ouvre une que pour un compte qui a au
// moins un ami (relever, par REST, qui n'en compte pas), et on la lâche peu
// après le passage en arrière-plan. Les autres comptes relisent demandes et
// invitations (lot 5) par REST, chaque minute au premier plan. Morceau à part, jamais chargé pour un
// invité ; le SDK temps réel, seulement avec un ami.
import { tenir } from '../direct/reseau';
import { valables, type Invitation, type InvitationLue } from './invitations';
import { poserNom, type ServiceAmis } from './reseau';
import type { Releve } from './rest';

/** Un détour rapide par une autre appli ne fait pas clignoter la présence. */
export const FOND_MS = 20_000;
/** Sans ami, donc sans connexion : demandes et invitations relues à ce pas, au premier plan (décision « Invitations »). */
export const RELEVE_MS = 60_000;

export interface OptionsSuivi {
  /** Amis, demandes et invitations ; null : pas de compte prêt (invité, sans pseudo, session perdue, suppression). */
  relever(): Promise<Releve | null>;
  /** La base et le compte ; null sans pseudo réservé. */
  service(): Promise<ServiceAmis | null>;
  /** Le nombre de demandes reçues (la pastille de l'en-tête). */
  surDemandes(n: number): void;
  /** Cette invitation est-elle à montrer (vrai pseudo, salle encore là) ? */
  confirmer(i: Invitation): Promise<boolean>;
  /** Les invitations reçues à montrer (le bandeau). */
  surInvitations(l: Invitation[]): void;
  visible(): boolean;
}

export interface Suivi {
  /** Un compte est là (ouverture, connexion, un ami de plus, un pseudo changé) : relu depuis le début. */
  suivre(): Promise<void>;
  /** Le premier plan a changé. */
  plan(): void;
  /** Plus de compte (déconnexion, suppression) : hors ligne tout de suite. */
  arreter(): Promise<void>;
}

export function creerSuivi(o: OptionsSuivi): Suivi {
  /** Change à chaque suivre() ou arreter() : une réponse arrivée après ne compte plus. */
  let jeton = 0;
  let suivi = false;
  let releve = 0;
  /** Coupé par l'arrière-plan : à reprendre dès le retour, sans attendre RELEVE_MIN_MS. */
  let coupeParFond = false;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let couper: (() => Promise<void>) | null = null;
  let prochaine: ReturnType<typeof setTimeout> | undefined;
  /** Change à chaque liste d'invitations reçue : une confirmation arrivée après une liste plus neuve ne compte plus. */
  let liste = 0;

  function recevoir(lues: Record<string, InvitationLue> | null, decalage = 0): void {
    const n = ++liste;
    const l = valables(lues, Date.now(), decalage);
    if (!l.length) return o.surInvitations([]);
    Promise.all(l.map((i) => o.confirmer(i))).then(
      (oui) => n === liste && o.surInvitations(l.filter((_, k) => oui[k])),
      (e: unknown) => console.warn('Amis : invitation non confirmée :', e),
    );
  }

  /** Sans connexion ouverte, la prochaine relecture. */
  function programmer(dans = RELEVE_MS): void {
    clearTimeout(prochaine);
    prochaine = undefined;
    if (suivi && !couper && o.visible()) prochaine = setTimeout(() => void suivre().catch((e: unknown) => console.warn('Amis non relus :', e)), dans);
  }

  async function deconnecter(): Promise<void> {
    clearTimeout(minuterie);
    minuterie = undefined;
    const c = couper;
    couper = null;
    await c?.();
  }

  function connecter(s: ServiceAmis): void {
    const { sdk, db, uid } = s;
    const lacher = tenir(s);
    const ici = sdk.push(sdk.ref(db, `presence/${uid}`));
    let fini = false;
    const rate = (e: unknown) => console.warn('Amis : présence non posée :', e);
    let decalage = 0;
    const arrets = [
      sdk.onValue(sdk.ref(db, '.info/serverTimeOffset'), (x) => void (decalage = (x.val() as number | null) ?? 0)),
      sdk.onValue(sdk.ref(db, `invitations/${uid}`), (x) => recevoir(x.val() as Record<string, InvitationLue> | null, decalage), rate),
      sdk.onValue(sdk.ref(db, '.info/connected'), (x) => {
        if (x.val() !== true || fini) return;
        // D'abord ce que le serveur fera à la coupure, puis « je suis là » (comme src/direct/reseau.ts).
        void sdk
          .onDisconnect(ici)
          .remove()
          .then(() => (fini ? undefined : sdk.set(ici, true)))
          .catch(rate);
      }),
      sdk.onValue(sdk.ref(db, `demandes/${uid}`), (x) => o.surDemandes(x.size), rate),
    ];
    couper = async () => {
      fini = true;
      for (const a of arrets) a();
      // Hors ligne, l'écriture attendrait sans fin : le serveur a déjà retiré la ligne, ou le fera.
      await Promise.race([sdk.remove(ici).catch(rate), new Promise((r) => setTimeout(r, 2000))]);
      lacher();
    };
  }

  async function suivre(): Promise<void> {
    const j = ++jeton;
    suivi = true;
    // Ouverte en arrière-plan : au premier retour.
    if (!o.visible()) return void (coupeParFond = true);
    releve = Date.now();
    coupeParFond = false;
    let r: Releve | null;
    try {
      r = await o.relever();
    } catch (e) {
      if (j === jeton) programmer();
      throw e;
    }
    if (j !== jeton || !r) return;
    o.surDemandes(r.demandes);
    if (!couper) recevoir(r.invitations);
    if (!r.amis) {
      await deconnecter();
      if (j === jeton) programmer();
      return;
    }
    const s = await o.service();
    if (j !== jeton || !s) return;
    await poserNom(s);
    if (j === jeton && !couper) connecter(s);
  }

  return {
    suivre,
    plan() {
      if (!suivi) return;
      clearTimeout(minuterie);
      minuterie = undefined;
      if (!o.visible()) {
        clearTimeout(prochaine);
        minuterie = setTimeout(() => {
          jeton++;
          coupeParFond ||= !!couper;
          void deconnecter();
        }, FOND_MS);
      } else if (!couper) programmer(coupeParFond ? 0 : Math.max(0, releve + RELEVE_MS - Date.now()));
    },
    async arreter() {
      jeton++;
      suivi = false;
      clearTimeout(prochaine);
      liste++;
      o.surDemandes(0);
      o.surInvitations([]);
      await deconnecter();
    },
  };
}
