// Le bloc « Inviter » du salon d'une partie en direct (#9, lot 5, décision
// « Invitations ») : les amis en ligne d'un toucher, un joueur par son pseudo,
// et les invitations envoyées, que l'on peut annuler. Comptes seulement : un
// invité n'a que le lien. Un seul bloc par salle, gardé d'un panneau à l'autre.
import { annulerInvitation, annulerInvitations, ecouterInvitees, inviter, inviterPseudo, type Invitation } from '../amis/invitations';
import { ecouterAmis, type Ami, type ServiceAmis } from '../amis/reseau';
import { tenir } from '../direct/reseau';
import type { Salle } from '../direct/salle';
import { pseudoValide } from '../epreuve/chrono';
import { creer } from './commun';
import { textesDirect } from './textes-direct';
import { remplir } from './textes';

const T = textesDirect.inviter;

/** Le réseau (les tests : un faux). */
export interface ReseauInviter {
  tenir: typeof tenir;
  ecouterAmis: typeof ecouterAmis;
  ecouterInvitees: typeof ecouterInvitees;
  inviter: typeof inviter;
  inviterPseudo: typeof inviterPseudo;
  annuler: typeof annulerInvitation;
  annulerTout: typeof annulerInvitations;
}

export interface BlocInviter {
  el: HTMLElement;
  /** Les joueurs de la salle ont changé. */
  maj(s: Pick<Salle, 'joueurs'>): void;
  /** On quitte la salle : les invitations envoyées sont retirées. */
  fermer(): Promise<void>;
}

export function blocInviter(s: ServiceAmis, code: string, reseau?: ReseauInviter): BlocInviter {
  const R = reseau ?? { tenir, ecouterAmis, ecouterInvitees, inviter, inviterPseudo, annuler: annulerInvitation, annulerTout: annulerInvitations };
  const lacher = R.tenir(s);
  let amis: Ami[] | null = null;
  let envoyees: Invitation[] = [];
  let joueurs: Salle['joueurs'] = {};
  let expiration: ReturnType<typeof setTimeout> | undefined;

  const avis = creer('p', { class: 'hint direct-avis', id: 'inviter-avis', role: 'status' });
  const liste = creer('ul', { class: 'amis-liste', id: 'inviter-liste' });
  const personne = creer('p', { class: 'hint' }, T.personne);
  personne.hidden = true;
  const champ = creer('input', { type: 'text', id: 'inviter-pseudo', maxlength: '20', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T.pseudo, 'aria-label': T.pseudo });
  const ok = creer('button', { type: 'submit', class: 'secondary', id: 'inviter-ok' }, T.ok);
  const form = creer('form', { class: 'direct-rejoindre' }, champ, ok);
  const el = creer('div', { class: 'direct-inviter', id: 'direct-inviter' }, creer('h3', {}, T.titre), liste, personne, form, avis);

  const rater = (e: unknown) => {
    console.warn('Partie en direct : invitation refusée :', e);
    avis.textContent = T.echec;
  };
  const bouton = (texte: string, geste: string, f: () => Promise<unknown>) => {
    const b = creer('button', { type: 'button', class: 'secondary', 'data-geste': geste }, texte);
    b.addEventListener('click', () => {
      b.disabled = true;
      avis.textContent = '';
      f().catch(rater).finally(() => (b.disabled = false));
    });
    return b;
  };

  function rendre(): void {
    clearTimeout(expiration);
    const maintenant = Date.now();
    // Entré dans la salle, il est dans la liste des joueurs : plus rien à dire de son invitation.
    const attente = envoyees.filter((i) => i.fin > maintenant && !joueurs[i.uid]);
    if (attente.length) expiration = setTimeout(rendre, Math.min(...attente.map((i) => i.fin)) - maintenant + 50);
    const invites = new Set(attente.map((i) => i.uid));
    const libres = (amis ?? []).filter((a) => a.enLigne && !joueurs[a.uid] && !invites.has(a.uid));
    const ligne = (uid: string, ...x: HTMLElement[]) => creer('li', { class: 'ami', 'data-uid': uid }, creer('div', { class: 'ami-ligne' }, ...x));
    const nom = (n: string) => creer('span', { class: 'direct-joueur-nom' }, n);
    liste.replaceChildren(
      ...attente.map((i) => ligne(i.uid, nom(i.nom), creer('span', { class: 'hint' }, T.attente), bouton(T.annuler, 'annuler', () => R.annuler(s, i.uid)))),
      ...libres.map((a) => ligne(a.uid, creer('span', { class: 'ami-point la', 'aria-hidden': 'true' }), nom(a.nom), bouton(T.ok, 'inviter', () => R.inviter(s, code, a)))),
    );
    personne.hidden = !amis?.length || amis.some((a) => a.enLigne);
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const p = pseudoValide(champ.value);
    if (!p) return void (avis.textContent = T.invalide);
    ok.disabled = true;
    avis.textContent = T.envoi;
    R.inviterPseudo(s, code, p)
      .then((r) => {
        avis.textContent = remplir(T.resultats[r.resultat], { nom: r.nom });
        if (r.resultat === 'envoyee') champ.value = '';
      }, rater)
      .finally(() => (ok.disabled = false));
  });

  const muet = (e: unknown) => console.warn('Partie en direct : amis non lus :', e);
  const arrets = [R.ecouterAmis(s, (e) => ((amis = e.amis), rendre()), muet), R.ecouterInvitees(s, code, (x) => ((envoyees = x), rendre()), muet)];
  return {
    el,
    maj(x) {
      joueurs = x.joueurs;
      rendre();
    },
    fermer() {
      clearTimeout(expiration);
      for (const a of arrets) a();
      return R.annulerTout(s, code).finally(lacher);
    },
  };
}
