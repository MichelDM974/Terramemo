// Le bandeau d'une invitation à une partie en direct (#9, lot 5, décision
// « Invitations ») : « Bob t'invite… Rejoindre / Ignorer », par-dessus tout
// écran, sauf pendant une partie (retenu, montré à sa fin) et sur l'écran
// « Amis », qui les liste. Morceau à la demande, chargé avec le suivi des amis.
import type { Invitation } from '../amis/invitations';
import { creer } from './commun';
import { textesAmis as T } from './textes-amis';
import { remplir } from './textes';

/** Tant qu'une invitation attend : la fin d'une partie, l'écran affiché et l'heure sont relus à ce pas. */
const PAS_MS = 1000;

export interface OptionsBandeau {
  hote: HTMLElement;
  /** Une partie est en cours, ou l'écran montre déjà les invitations. */
  retenu(): boolean;
  /** La salle affichée, s'il y en a une : on n'invite pas là où l'on est. */
  salle(): string | null;
  rejoindre(code: string): void;
  /** Retire l'invitation de la base. */
  ecarter(de: string): Promise<void>;
}

export interface Bandeau {
  /** La liste à jour, du suivi ou de l'écran « Amis ». */
  recevoir(l: readonly Invitation[]): void;
}

export function creerBandeau(o: OptionsBandeau): Bandeau {
  let recues: readonly Invitation[] = [];
  /** Ignorées ici : qui insiste pour la même salle ne la remontre pas. */
  const ignorees = new Set<string>();
  /** Suivies : cachées le temps que la base les retire ; une autre, plus tard, pour la même salle se montre. */
  const suivies = new Set<string>();
  const cle = (i: Invitation) => `${i.uid} ${i.salle}`;
  let montree: string | null = null;
  let horloge: ReturnType<typeof setInterval> | undefined;

  const texte = creer('p', {});
  const rejoindre = creer('button', { type: 'button', id: 'invitation-rejoindre' }, T.rejoindre);
  const ignorer = creer('button', { type: 'button', class: 'secondary', id: 'invitation-ignorer' }, T.ignorer);
  const el = creer('div', { class: 'bandeau-invitation', id: 'bandeau-invitation', role: 'status' }, texte, creer('div', { class: 'ami-gestes' }, rejoindre, ignorer));
  el.hidden = true;
  o.hote.append(el);

  const valables = () => recues.filter((i) => i.fin > Date.now() && !ignorees.has(cle(i)) && !suivies.has(cle(i)));

  function rendre(): void {
    const l = valables();
    if (!l.length) {
      clearInterval(horloge);
      horloge = undefined;
    } else horloge ??= setInterval(rendre, PAS_MS);
    const ici = o.salle();
    const i = o.retenu() ? undefined : l.find((x) => x.salle !== ici);
    el.hidden = !i;
    if (!i) return void (montree = null);
    // Le même : rien ne bouge sous le doigt.
    if (montree === cle(i)) return;
    montree = cle(i);
    texte.textContent = remplir(T.bandeau, { nom: i.nom });
  }

  function repondre(suivre: boolean): void {
    const i = recues.find((x) => cle(x) === montree);
    if (!i) return;
    (suivre ? suivies : ignorees).add(cle(i));
    o.ecarter(i.uid).catch((e: unknown) => console.warn('Amis : invitation non retirée :', e));
    if (suivre) o.rejoindre(i.salle);
    rendre();
  }
  rejoindre.addEventListener('click', () => repondre(true));
  ignorer.addEventListener('click', () => repondre(false));

  return {
    recevoir(l) {
      recues = l;
      for (const k of suivies) if (!l.some((i) => cle(i) === k)) suivies.delete(k);
      rendre();
    },
  };
}
