// Le défi par lien (#9 ; étude docs/etudes/2026-11-25-multijoueur-conception.md,
// § 2.1) : le lancer depuis le bilan d'une épreuve (blocDefier), l'ouvrir
// (#defi/…, vueDefi), comparer les scores et renvoyer le lien. Tout est dans le
// lien (src/epreuve/defi.ts) : rien ne part en ligne.
//
// La partie se joue dans les vues des épreuves (chrono.ts, quiz.ts), avec la
// graine du lien (PartieDefi). Elle n'écrit ni record ni classement ; seul le
// premier essai de l'appareil compte, dès sa première question montrée et même
// abandonné (choix de l'utilisateur du 26/12/2026).
//
// Dans l'APK, un lien touché dans une messagerie va au navigateur (D908 a) :
// « Coller un lien de défi » de Jouer ouvre #defi sans rien derrière, un champ
// où coller le lien ou tout le message reçu.
import type { ScoreEpreuve } from '../epreuve/bareme';
import { difficulteQuiz, estPseudoInvite, modeEpreuve, sujetEpreuve, type ModeEpreuve } from '../epreuve/chrono';
import { classer, defiGarde, ecrireDefi, empreinte, garderDefi, lignesAEnvoyer, lireDefi, lireNom, NOM_MAX, placer, scoreDe, unir, type Defi, type LigneDefi } from '../epreuve/defi';
import { ordonner, type PartieDefi } from '../epreuve/graine';
import { duQuizGeneral } from '../quiz/generateurs';
import { graine as hasardDe } from '../quiz/hasard';
import { tirerPartie } from '../quiz/tirage';
import type { Difficulte, Question } from '../quiz/types';
import { partager, peutPartager } from '../partage';
import { dansApk } from '../retour-android';
import { SITE } from '../site';
import type { Terrain } from '../terrains';
import type { Lancement } from './arbre';
import type { Serie } from './cibles';
import { lirePseudo } from './classement';
import { chargementSujet, creer, croix, idsSerie, type ContexteVue, type Vue } from './commun';
import type { FinPartie } from './defier';
import { titreEpreuve } from './general';
import { generateursQuiz, preparerQuiz } from './quiz';
import { fmtTemps, scoreCourt, scoreLong } from './scores';
import { textesDefi as T } from './textes-defi';
import { remplir } from './textes';

/** Le nom qu'on porte dans ses défis, tapé une fois. */
const CLE_NOM = 'terramemo.defi.nom';

function stockage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Le nom proposé : le dernier tapé pour un défi, sinon le pseudo (« Guest-1000 » ne dit rien à un proche) ; '' sinon. */
function nomDeDepart(): string {
  try {
    const n = stockage()?.getItem(CLE_NOM);
    if (n) return n;
  } catch {
    // Stockage refusé : le pseudo, ou rien.
  }
  const p = lirePseudo();
  return p && !estPseudoInvite(p) ? p : '';
}
function garderNom(n: string): void {
  try {
    stockage()?.setItem(CLE_NOM, n);
  } catch {
    // Stockage refusé ou plein : le nom vaut pour ce lien.
  }
}

/** Le lien d'un défi : cette page sur le site, le site public dans l'APK (son adresse est locale). */
export const lienDefi = (d: Defi, l: Pick<Location, 'origin' | 'pathname' | 'search'> = location, apk = dansApk()): string =>
  apk ? `https://${SITE}/#${ecrireDefi(d)}` : `${l.origin}${l.pathname}${import.meta.env.DEV ? l.search : ''}#${ecrireDefi(d)}`;

/** Ce que l'écran de connexion d'un appareil neuf dit d'un défi ouvert (accueil.ts) ; null pour un lien illisible. */
export function annonceDefi(ancre: string): string | null {
  const d = lireDefi(ancre);
  if (typeof d === 'string') return null;
  const l = d.lignes[0]!;
  return remplir(T.annonce, { nom: l.nom, epreuve: titreEpreuve(d.epreuve), score: scoreCourt(d.epreuve, scoreDe(d.epreuve, l)) });
}

/** L'ancre d'un défi dans un texte collé (le lien seul, ou tout le message reçu) ; null sans lien de défi. */
export const ancreCollee = (texte: string): string | null => /#defi\/\S+/.exec(texte)?.[0] ?? null;

const ligneDe = (s: ScoreEpreuve, nom: string): LigneDefi => ({ nom, justes: s.justes, temps_ms: Math.round(s.temps_ms) });

/** Les scores rangés, `moi` signalé (celui de l'appareil, s'il a joué). */
function tableau(epreuve: string, lignes: readonly LigneDefi[], moi: LigneDefi | null): HTMLElement {
  const toutes = moi ? placer(lignes, moi) : lignes;
  return creer(
    'ol',
    { class: 'direct-podium', 'aria-label': T.scores },
    ...classer(epreuve, toutes).map((l) => {
      const aMoi = !!moi && l.nom === moi.nom && l.justes === moi.justes && l.temps_ms === moi.temps_ms;
      const nom = !aMoi ? l.nom : l.nom ? remplir(T.toi_nom, { nom: l.nom }) : T.toi;
      return creer(
        'li',
        { class: aMoi ? 'moi' : '' },
        creer('span', { class: 'rang' }, String(l.rang)),
        creer('span', { class: 'direct-joueur-nom' }, nom),
        creer('span', { class: 'direct-score' }, remplir(T.score, { score: scoreCourt(epreuve, scoreDe(epreuve, l)), temps: fmtTemps(l.temps_ms) })),
      );
    }),
  );
}

/** Où en est `moi` : en tête, à égalité, ou derrière qui. */
function verdict(epreuve: string, lignes: readonly LigneDefi[], moi: LigneDefi): string {
  const rangees = classer(epreuve, placer(lignes, moi));
  if (rangees.length < 2) return T.seul;
  const premiers = rangees.filter((l) => l.rang === 1);
  const devant = premiers.some((l) => l.justes === moi.justes && l.temps_ms === moi.temps_ms);
  return !devant ? remplir(T.derriere, { nom: premiers[0]!.nom }) : premiers.length > 1 ? T.egalite : T.tete;
}

/** Le nom, « Envoyer » (le partage du téléphone) et « Copier le lien » ; `envoye` : le nom choisi, le défi gardé. */
function blocEnvoi(d: Defi, score: LigneDefi, renvoi: boolean, envoye: (moi: LigneDefi) => void): HTMLElement {
  const champ = creer('input', { type: 'text', class: 'defi-nom', maxlength: String(NOM_MAX), autocomplete: 'off', value: score.nom || nomDeDepart() });
  const avis = creer('p', { class: 'hint direct-avis', role: 'status' });
  /** Le lien, à ce nom ; null si le nom ne va pas. */
  const preparer = (): string | null => {
    const nom = lireNom(champ.value);
    if (!nom) {
      avis.textContent = T.nom_invalide;
      champ.focus?.();
      return null;
    }
    avis.textContent = '';
    garderNom(nom);
    const moi = { ...score, nom };
    garderDefi(stockage(), d, moi);
    envoye(moi);
    return lienDefi({ ...d, lignes: lignesAEnvoyer(d.epreuve, d.lignes, moi) });
  };
  const partage = peutPartager();
  const copier = creer('button', { type: 'button', class: partage ? 'secondary defi-copier' : 'defi-copier' }, T.copier);
  copier.addEventListener('click', () => {
    const lien = preparer();
    if (!lien) return;
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(lien))
      .then(
        () => (avis.textContent = T.copie),
        () => (avis.textContent = remplir(T.copie_echec, { lien })),
      );
  });
  const boutons: HTMLElement[] = [copier];
  if (partage) {
    const envoyer = creer('button', { type: 'button', class: 'defi-envoyer' }, renvoi ? T.renvoyer : T.envoyer);
    envoyer.addEventListener('click', () => {
      const url = preparer();
      const text = remplir(renvoi ? T.message_renvoi : T.message, { epreuve: titreEpreuve(d.epreuve), score: scoreLong(d.epreuve, scoreDe(d.epreuve, score)) });
      if (url) partager({ title: 'Terramemo', text, url });
    });
    boutons.unshift(envoyer);
  }
  return creer(
    'div',
    { class: 'defi-envoi' },
    creer('label', { class: 'direct-champ' }, creer('span', {}, T.nom), champ),
    creer('div', { class: 'essai-actions' }, ...boutons),
    avis,
    creer('p', { class: 'hint' }, renvoi ? T.aide_renvoi : T.aide),
  );
}

/** Au bilan d'une épreuve classée : la partie qu'on vient de finir devient un défi. */
export function blocDefier(fin: FinPartie): HTMLElement {
  const d: Defi = { epreuve: fin.epreuve, graine: fin.graine, empreinte: empreinte(fin.questions), lignes: [] };
  return blocEnvoi(d, ligneDe(fin.score, ''), false, () => undefined);
}

/** Les scores comparés, mon score à renvoyer, et de quoi rejouer sans compter. */
function blocJoue(d: Defi, moi: LigneDefi, libre: boolean, rejouer: HTMLElement): HTMLElement {
  const table = creer('div', {}, tableau(d.epreuve, d.lignes, moi));
  return creer(
    'div',
    { class: 'defi-bilan' },
    ...(libre ? [creer('p', { class: 'hint defi-libre' }, T.libre)] : []),
    creer('p', { class: 'defi-verdict' }, verdict(d.epreuve, d.lignes, moi)),
    table,
    blocEnvoi(d, moi, true, (m) => table.replaceChildren(tableau(d.epreuve, d.lignes, m))),
    creer('div', { class: 'essai-actions' }, rejouer),
  );
}

export interface OptionsDefi {
  versCarte(): void;
  versJouer(): void;
  /** Retour à l'adresse du défi, en remontant l'historique. */
  revenir(): void;
  serie(sujet: string, id: string): Serie | undefined;
  /** Ouvre la vue de l'épreuve et y joue la partie du défi (main.ts). */
  lancerEpreuve(l: Lancement, s: Serie, t: Terrain, ids: string[], p: PartieDefi): void;
  lancerQuiz(d: Difficulte, p: PartieDefi): void;
}

/** Une partie de défi prête : ses questions (leur empreinte), et son départ. */
interface Prete {
  questions: readonly (string | Question)[];
  lancer(p: PartieDefi): void;
}

export function vueDefi(ctx: ContexteVue, o: OptionsDefi): Vue {
  const panneau = creer('div', { class: 'essai-bilan panel direct-panneau', id: 'defi-panneau' });
  panneau.hidden = true;
  ctx.zone.append(panneau);
  let active = false;
  /** Change à chaque adresse ou sortie : un chargement arrivé après ne montre rien. */
  let jeton = 0;

  /** Charge ce que l'épreuve demande et refait son tirage ; rejette hors ligne ; null si cette version ne sait plus la tirer. */
  async function preparer(d: Defi): Promise<Prete | null> {
    const difficulte = difficulteQuiz(d.epreuve);
    if (difficulte) {
      await preparerQuiz(ctx);
      try {
        return { questions: tirerPartie(duQuizGeneral(generateursQuiz(ctx)), difficulte, hasardDe(d.graine)), lancer: (p) => o.lancerQuiz(difficulte, p) };
      } catch {
        return null;
      }
    }
    const sujet = sujetEpreuve(d.epreuve)!;
    const serie = o.serie(sujet, d.epreuve.split(':')[2]!);
    if (!serie) return null;
    const t = serie.terrain === 'monde' ? ctx.terrains.monde : (ctx.terrains.deja(serie.terrain) ?? (await ctx.terrains.charger(serie.terrain)));
    await chargementSujet(sujet, ctx);
    const ids = idsSerie(serie, t);
    const mode = modeEpreuve(d.epreuve) as ModeEpreuve;
    return { questions: ordonner(ids, d.graine), lancer: (p) => o.lancerEpreuve({ branche: 'classe', sujet, serie: serie.id, mode }, serie, t, ids, p) };
  }

  function lancer(d: Defi, prete: Prete, libre: boolean): void {
    prete.lancer({
      graine: d.graine,
      noter: (s) => {
        if (!libre) garderDefi(stockage(), d, ligneDe(s, ''));
      },
      bilan: (s) => {
        // Une partie libre montre l'essai qui compte, pas le sien.
        const moi = (libre && defiGarde(stockage(), d)?.moi) || ligneDe(s, '');
        return blocJoue(d, moi, libre, boutonRejouer(d, prete));
      },
      revenir: o.revenir,
    });
  }

  function boutonRejouer(d: Defi, prete: Prete | null): HTMLButtonElement {
    const b = creer('button', { type: 'button', class: 'secondary defi-rejouer' }, T.rejouer);
    b.disabled = !prete;
    if (prete) b.addEventListener('click', () => lancer(d, prete, true));
    return b;
  }

  function montrer(...elements: HTMLElement[]): void {
    panneau.replaceChildren(croix(o.versCarte), ...elements);
    panneau.hidden = false;
  }

  function montrerRefus(message: string): void {
    const autre = creer('button', { type: 'button', class: 'secondary', id: 'defi-autre' }, T.autre);
    autre.addEventListener('click', () => o.versJouer());
    montrer(creer('h2', {}, T.scores), creer('p', { id: 'defi-refus', role: 'status' }, message), creer('div', { class: 'essai-actions' }, autre));
  }

  /** Le champ de « Coller un lien de défi » (#defi seul). */
  function montrerColler(): void {
    const champ = creer('input', { type: 'text', id: 'defi-lien', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: T.coller_champ, 'aria-label': T.coller_champ });
    const avis = creer('p', { class: 'hint direct-avis', id: 'defi-coller-avis', role: 'status' });
    const form = creer('form', { class: 'direct-rejoindre' }, champ, creer('button', { type: 'submit', id: 'defi-ouvrir' }, T.coller_ouvrir));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const ancre = ancreCollee(champ.value);
      if (!ancre) return void (avis.textContent = T.coller_rien);
      if (lireDefi(ancre) === 'abime') return void (avis.textContent = T.abime);
      location.hash = ancre;
    });
    montrer(creer('h2', {}, T.coller), creer('p', { class: 'hint' }, T.coller_aide), form, avis);
  }

  function suivreAdresse(): void {
    const j = ++jeton;
    if (/^#defi\/?$/.test(location.hash)) return montrerColler();
    const lu = lireDefi(location.hash);
    if (lu === 'abime') return montrerRefus(T.abime);
    if (lu === 'version') return montrerRefus(dansApk() ? T.version_apk : T.version);
    const garde = defiGarde(stockage(), lu);
    // Déjà joué ici : les scores du lien s'ajoutent à ceux que l'appareil connaît.
    const d: Defi = garde ? { ...lu, lignes: placer(unir(lu.lignes, garde.lignes), garde.moi) } : lu;
    if (garde) garderDefi(stockage(), d, garde.moi);
    const lanceur = d.lignes[0]!;
    const aMoi = !!garde && lanceur.justes === garde.moi.justes && lanceur.temps_ms === garde.moi.temps_ms;
    const avis = creer('p', { class: 'hint', id: 'defi-avis', role: 'status' }, T.chargement);
    const reessayer = creer('button', { type: 'button', class: 'secondary', id: 'defi-reessayer' }, T.reessayer);
    reessayer.hidden = true;
    const place = creer('div', {});
    const relever = creer('button', { type: 'button', id: 'defi-relever' }, T.relever);
    relever.disabled = true;
    const rendre = (prete: Prete | null) => {
      if (garde) return place.replaceChildren(blocJoue(d, garde.moi, false, boutonRejouer(d, prete)));
      relever.disabled = !prete;
      if (prete) relever.addEventListener('click', () => lancer(d, prete, false));
    };
    const charger = () => {
      avis.textContent = T.chargement;
      reessayer.hidden = true;
      preparer(d).then(
        (p) => {
          if (j !== jeton) return;
          const bonne = p && empreinte(p.questions) === d.empreinte;
          avis.textContent = bonne ? '' : dansApk() ? T.version_apk : T.version;
          relever.hidden = !bonne;
          if (bonne) rendre(p);
        },
        (e: unknown) => {
          if (j !== jeton) return;
          console.warn('Défi : données non chargées', e);
          avis.textContent = T.echec;
          reessayer.hidden = false;
        },
      );
    };
    reessayer.addEventListener('click', charger);
    if (!garde) place.replaceChildren(tableau(d.epreuve, d.lignes, null), creer('p', { class: 'hint' }, remplir(T.accroche, { nom: lanceur.nom })), creer('div', { class: 'essai-actions' }, relever));
    rendre(null);
    montrer(creer('h2', {}, aMoi ? T.tien : remplir(T.recu, { nom: lanceur.nom })), creer('p', { class: 'direct-resume' }, titreEpreuve(d.epreuve)), place, avis, creer('div', { class: 'essai-actions' }, reessayer));
    charger();
  }
  // Un autre lien de défi ouvert dans le même onglet : la vue ne change pas, l'adresse si.
  window.addEventListener('hashchange', () => {
    if (active && /^#defi(\/|$)/.test(location.hash)) suivreAdresse();
  });

  return {
    activer() {
      active = true;
      // Masquée par « Chargement… » (a-la-demande.ts) : le panneau est par-dessus la carte.
      ctx.carte.masquer(false);
      ctx.terrains.montrer('monde');
      suivreAdresse();
    },
    desactiver() {
      active = false;
      jeton++;
      panneau.hidden = true;
    },
  };
}
