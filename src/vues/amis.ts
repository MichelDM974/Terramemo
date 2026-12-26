// Vue « Amis » (#amis, 👥 de l'en-tête ; #9, lot 4, décisions « Multijoueur »
// et « Amis ») : demander par pseudo, les demandes reçues, la liste avec la
// présence et le bilan des parties en direct, les demandes envoyées, les
// comptes bloqués. Un invité est renvoyé au compte, un compte sans pseudo à
// lui au choix du pseudo. Ce qui se montre vient de la base, à chaque
// changement (src/amis/reseau.ts, ecouterAmis) ; un geste ne change rien ici.
import { accepter, annuler, bloquer, debloquer, demander, ecouterAmis, refuser, retirer, type Ami, type EtatAmis, type ServiceAmis } from '../amis/reseau';
import { ecarter, reglerAmisSeulement } from '../amis/invitations';
import { tenir } from '../direct/reseau';
import { pseudoValide } from '../epreuve/chrono';
import { creer, croix, type ContexteVue, type Vue } from './commun';
import { textesAmis as T } from './textes-amis';
import { remplir } from './textes';

/** Sans réponse au-delà : hors ligne (le SDK, lui, attendrait sans fin). */
const DELAI_MS = 15_000;

/** Le réseau (les tests : un faux). */
export interface ReseauAmis {
  tenir: typeof tenir;
  ecouter: typeof ecouterAmis;
  demander: typeof demander;
  accepter: typeof accepter;
  refuser: typeof refuser;
  annuler: typeof annuler;
  retirer: typeof retirer;
  bloquer: typeof bloquer;
  debloquer: typeof debloquer;
  ecarter: typeof ecarter;
  reglerAmisSeulement: typeof reglerAmisSeulement;
}

export interface OptionsAmis {
  service(): Promise<ServiceAmis | 'invite' | 'pseudo'>;
  versCarte(): void;
  /** Va à cette adresse (compte, direct). */
  aller(adresse: string): void;
  /** À chaque état reçu : la pastille de l'en-tête, et la présence au premier ami. */
  surEtat(e: EtatAmis): void;
  reseau?: ReseauAmis;
}

export function vueAmis(ctx: ContexteVue, o: OptionsAmis): Vue {
  const R = o.reseau ?? { tenir, ecouter: ecouterAmis, demander, accepter, refuser, annuler, retirer, bloquer, debloquer, ecarter, reglerAmisSeulement };
  const corps = creer('div', { class: 'amis-corps' });
  const section = creer('section', { class: 'vue-amis', id: 'vue-amis' }, creer('div', { class: 'panel' }, croix(o.versCarte), creer('h2', {}, T.titre), corps));
  section.hidden = true;
  ctx.zone.append(section);

  /** Change à chaque ouverture ou sortie : une réponse arrivée après ne montre rien. */
  let jeton = 0;
  let arreter: (() => void) | null = null;

  const bouton = (texte: string, geste: () => void, attrs: Record<string, string> = {}) => {
    const b = creer('button', { type: 'button', class: 'secondary', ...attrs }, texte);
    b.addEventListener('click', geste);
    return b;
  };
  function dire(texte: string, action?: HTMLElement): void {
    corps.replaceChildren(creer('p', { class: 'hint', role: 'status' }, texte), ...(action ? [creer('div', { class: 'essai-actions' }, action)] : []));
  }

  function quitter(): void {
    jeton++;
    arreter?.();
    arreter = null;
  }

  function echouer(e: unknown): void {
    console.warn('Amis :', e);
    quitter();
    dire(T.erreur, bouton(T.reessayer, ouvrir, { id: 'amis-reessayer' }));
  }

  function ouvrir(): void {
    quitter();
    const j = jeton;
    dire(T.connexion);
    // Jusqu'au premier état reçu : la base injoignable ne répond rien.
    const trop = setTimeout(() => j === jeton && echouer(new Error('délai dépassé')), DELAI_MS);
    arreter = () => clearTimeout(trop);
    o.service().then(
      (s) => {
        if (j !== jeton) return;
        if (s === 'invite' || s === 'pseudo') {
          clearTimeout(trop);
          const [texte, geste] = s === 'invite' ? [T.invite, T.vers_compte] : [T.sans_pseudo, T.vers_pseudo];
          return dire(texte, bouton(geste, () => o.aller('compte'), { id: 'amis-compte', class: '' }));
        }
        const lacher = R.tenir(s);
        let ecran: ((e: EtatAmis) => void) | null = null;
        const stop = R.ecouter(
          s,
          (e) => {
            if (j !== jeton) return;
            clearTimeout(trop);
            ecran ??= monter(s, j);
            ecran(e);
            o.surEtat(e);
          },
          (e) => j === jeton && echouer(e),
        );
        arreter = () => {
          clearTimeout(trop);
          stop();
          lacher();
        };
      },
      (e: unknown) => j === jeton && echouer(e),
    );
  }

  /** L'écran d'un compte : le formulaire reste en place, les listes se refont à chaque état. */
  function monter(s: ServiceAmis, j: number): (e: EtatAmis) => void {
    const avis = creer('p', { class: 'hint', id: 'amis-avis', role: 'status' });
    const listes = creer('div', { class: 'amis-listes' });
    const champ = creer('input', { type: 'text', id: 'amis-pseudo', maxlength: '20', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T.pseudo, 'aria-label': T.pseudo });
    const envoi = creer('button', { type: 'submit', id: 'amis-demander' }, T.ajouter);
    const form = creer('form', { class: 'direct-rejoindre' }, champ, envoi);
    /** L'ami dont « Retirer » et « Bloquer » sont ouverts : gardé d'un état à l'autre. */
    let gere: string | null = null;
    let blocagesOuverts = false;
    let dernier: EtatAmis | null = null;

    const agir = (p: Promise<unknown>) => {
      avis.textContent = '';
      p.catch((e: unknown) => {
        console.warn('Amis : geste refusé :', e);
        if (j === jeton) avis.textContent = T.echec;
      });
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const p = pseudoValide(champ.value);
      if (!p) return void (avis.textContent = T.invalide);
      envoi.disabled = true;
      avis.textContent = T.connexion;
      R.demander(s, p)
        .then(
          (r) => {
            avis.textContent = remplir(T.resultats[r.resultat], { nom: r.nom });
            if (r.resultat === 'envoyee' || r.resultat === 'acceptee') champ.value = '';
          },
          (e: unknown) => {
            console.warn('Amis : demande refusée :', e);
            avis.textContent = T.echec;
          },
        )
        .finally(() => (envoi.disabled = false));
    });
    const seulement = creer('input', { type: 'checkbox', id: 'amis-seulement' });
    seulement.addEventListener('change', () => {
      const e = dernier!;
      const amis = new Set(e.amis.map((a) => a.uid));
      agir(R.reglerAmisSeulement(s, seulement.checked, e.invitations.map((i) => i.uid).filter((u) => !amis.has(u))));
    });
    const reglage = creer('div', { class: 'amis-reglage' }, creer('label', {}, seulement, creer('span', {}, T.seulement)), creer('p', { class: 'hint' }, T.seulement_avis));
    corps.replaceChildren(creer('p', { class: 'hint', id: 'amis-toi' }, remplir(T.toi, { pseudo: s.pseudo })), form, avis, listes, reglage, creer('div', { class: 'essai-actions' }, bouton(T.jouer, () => o.aller('direct'), { id: 'amis-jouer' })));

    const etiquette = (nom: string) => creer('span', { class: 'direct-joueur-nom' }, nom);
    const ligne = (uid: string, ...x: HTMLElement[]) => creer('li', { class: 'ami', 'data-uid': uid }, creer('div', { class: 'ami-ligne' }, ...x));
    const groupe = (id: string, titre: string, lignes: HTMLElement[]) => (lignes.length ? [creer('h3', {}, titre), creer('ul', { class: 'amis-liste', id }, ...lignes)] : []);

    function ligneAmi(a: Ami): HTMLElement {
      const { moi, lui } = a.bilan;
      const gerer = bouton('⋯', () => ((gere = gere === a.uid ? null : a.uid), rendre()), { class: 'secondary ami-gerer', 'aria-label': remplir(T.gerer, { nom: a.nom }), 'aria-expanded': String(gere === a.uid) });
      const li = ligne(
        a.uid,
        creer('span', { class: a.enLigne ? 'ami-point la' : 'ami-point', 'aria-hidden': 'true' }),
        etiquette(a.nom),
        ...(a.enLigne ? [creer('span', { class: 'hint' }, T.en_ligne)] : []),
        creer('span', { class: 'ami-bilan', title: remplir(T.bilan_dit, { moi, lui, nom: a.nom }), 'aria-label': remplir(T.bilan_dit, { moi, lui, nom: a.nom }), role: 'img' }, remplir(T.bilan, { moi, lui })),
        gerer,
      );
      if (gere === a.uid)
        li.append(
          creer('p', { class: 'hint' }, remplir(T.gerer_avis, { nom: a.nom })),
          creer('div', { class: 'ami-gestes' }, bouton(T.retirer, () => agir(R.retirer(s, a.uid)), { 'data-geste': 'retirer' }), bouton(T.bloquer, () => agir(R.bloquer(s, a.uid, a.nom)), { 'data-geste': 'bloquer' })),
        );
      return li;
    }

    function rendre(): void {
      const e = dernier!;
      seulement.checked = e.amisSeulement;
      const bloques = creer('details', { id: 'amis-bloques' }, creer('summary', {}, remplir(T.bloques, { n: e.bloques.length })));
      if (blocagesOuverts) bloques.setAttribute('open', '');
      bloques.addEventListener('toggle', () => (blocagesOuverts = bloques.open));
      bloques.append(creer('ul', { class: 'amis-liste' }, ...e.bloques.map((x) => ligne(x.uid, etiquette(x.nom), bouton(T.debloquer, () => agir(R.debloquer(s, x.uid)), { 'data-geste': 'debloquer' })))));
      listes.replaceChildren(
        ...groupe(
          'amis-invitations',
          T.invitations,
          e.invitations.map((i) => {
            const li = ligne(i.uid, etiquette(i.nom), creer('span', { class: 'hint' }, T.t_invite));
            const rejoindre = () => {
              agir(R.ecarter(s, i.uid));
              o.aller(`direct/${i.salle}`);
            };
            li.append(
              creer(
                'div',
                { class: 'ami-gestes' },
                bouton(T.rejoindre, rejoindre, { class: '', 'data-geste': 'rejoindre' }),
                bouton(T.ignorer, () => agir(R.ecarter(s, i.uid)), { 'data-geste': 'ignorer' }),
                bouton(T.bloquer, () => agir(R.bloquer(s, i.uid, i.nom)), { 'data-geste': 'bloquer' }),
              ),
            );
            return li;
          }),
        ),
        ...groupe(
          'amis-recues',
          T.recues,
          e.demandes.map((d) => {
            const li = ligne(d.uid, etiquette(d.nom));
            li.append(
              ...(d.verifie ? [] : [creer('p', { class: 'hint' }, T.non_verifie)]),
              creer(
                'div',
                { class: 'ami-gestes' },
                ...(d.verifie ? [bouton(T.accepter, () => agir(R.accepter(s, d.uid)), { class: '', 'data-geste': 'accepter' })] : []),
                bouton(T.refuser, () => agir(R.refuser(s, d.uid)), { 'data-geste': 'refuser' }),
                bouton(T.bloquer, () => agir(R.bloquer(s, d.uid, d.nom)), { 'data-geste': 'bloquer' }),
              ),
            );
            return li;
          }),
        ),
        creer('h3', {}, T.liste),
        e.amis.length ? creer('ul', { class: 'amis-liste', id: 'amis-liste' }, ...e.amis.map(ligneAmi)) : creer('p', { class: 'hint', id: 'amis-aucun' }, T.aucun),
        ...groupe('amis-envoyees', T.envoyees, e.envoyees.map((x) => ligne(x.uid, etiquette(x.nom), creer('span', { class: 'hint' }, T.attente), bouton(T.annuler, () => agir(R.annuler(s, x.uid)), { 'data-geste': 'annuler' })))),
        ...(e.bloques.length ? [bloques] : []),
      );
    }
    return (e) => {
      dernier = e;
      rendre();
    };
  }

  return {
    activer() {
      section.hidden = false;
      ctx.carte.masquer(true);
      ouvrir();
    },
    desactiver() {
      quitter();
      corps.replaceChildren();
      section.hidden = true;
      ctx.carte.masquer(false);
    },
  };
}
