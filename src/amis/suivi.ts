// La présence d'un compte et ses demandes reçues, tant que l'appli est ouverte
// (#9, lot 4, décision « Amis ») : « en ligne » veut dire l'appli au premier
// plan. L'offre Spark a 100 connexions simultanées pour tous les joueurs,
// parties en direct comprises : on n'en ouvre une que pour un compte qui a au
// moins un ami (relever, par REST, qui n'en compte pas), et on la lâche peu
// après le passage en arrière-plan. Morceau à part, jamais chargé pour un
// invité ; le SDK temps réel, seulement avec un ami.
import { tenir } from '../direct/reseau';
import { poserNom, type ServiceAmis } from './reseau';

/** Un détour rapide par une autre appli ne fait pas clignoter la présence. */
export const FOND_MS = 20_000;
/** Sans ami, on ne redemande ses demandes au retour au premier plan que passé ce délai. */
export const RELEVE_MIN_MS = 5 * 60_000;

export interface OptionsSuivi {
  /** Combien d'amis et de demandes ; null : pas de compte prêt (invité, session perdue, suppression). */
  relever(): Promise<{ amis: number; demandes: number } | null>;
  /** La base et le compte ; null sans pseudo réservé. */
  service(): Promise<ServiceAmis | null>;
  /** Le nombre de demandes reçues (la pastille de l'en-tête). */
  surDemandes(n: number): void;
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
    const arrets = [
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
    const r = await o.relever();
    if (j !== jeton || !r) return;
    o.surDemandes(r.demandes);
    if (!r.amis) return deconnecter();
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
        minuterie = setTimeout(() => {
          jeton++;
          coupeParFond ||= !!couper;
          void deconnecter();
        }, FOND_MS);
      } else if (!couper && (Date.now() - releve >= RELEVE_MIN_MS || coupeParFond)) {
        void suivre().catch((e: unknown) => console.warn('Amis non relus :', e));
      }
    },
    async arreter() {
      jeton++;
      suivi = false;
      o.surDemandes(0);
      await deconnecter();
    },
  };
}
