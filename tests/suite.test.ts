// L'attente d'un toucher après une erreur (src/vues/suite.ts ; décision
// « Correction gardée jusqu'au toucher » du 15/12/2026) sur le DOM factice :
// « Continuer », le toucher de la carte et de la barre après GARDE_SUITE_MS,
// Entrée et Espace ; rien ne vient seul. Minuteries et performance.now()
// factices.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerSuite, GARDE_SUITE_MS } from '../src/vues/suite';
import { textes } from '../src/vues/textes';
import { El, installerDom } from './dom-factice';

function monter() {
  const autre = new El('button');
  const choix = Object.assign(new El('button'), { disabled: true });
  const retro = new El('div');
  const barre = new El('div');
  barre.append(retro, choix, autre);
  const s = creerSuite(barre as never, 'essai-continuer-test');
  barre.append(s.bouton as never);
  const suite = vi.fn();
  const touche = (o: Record<string, unknown>) => (document as unknown as El).emettre('keydown', { preventDefault: vi.fn(), ...o });
  return { s, barre, retro, choix, autre, bouton: s.bouton as unknown as El, suite, touche };
}

describe('la correction d’une erreur gardée jusqu’au toucher', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installerDom();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('« Continuer » : caché hors de l’attente, montré pendant ; rien ne vient seul ; son toucher lance la suite, une fois', () => {
    const m = monter();
    expect(m.bouton.textContent).toBe(textes.epreuves.continuer);
    expect(m.bouton.hidden).toBe(true);
    expect(m.s.enAttente).toBe(false);
    m.s.attendre(m.suite);
    expect(m.bouton.hidden).toBe(false);
    expect(m.s.enAttente).toBe(true);
    vi.advanceTimersByTime(3_600_000);
    expect(m.suite).not.toHaveBeenCalled();
    // Sans garde : il vient d'apparaître, aucun doigt n'était dessus.
    m.s.attendre(m.suite);
    m.bouton.click();
    expect(m.suite).toHaveBeenCalledTimes(1);
    expect(m.bouton.hidden).toBe(true);
    expect(m.s.enAttente).toBe(false);
    m.bouton.click();
    expect(m.suite).toHaveBeenCalledTimes(1);
  });

  it('un toucher de la carte : pour la correction dès qu’elle attend, la suite seulement après GARDE_SUITE_MS', () => {
    const m = monter();
    // Sans attente : le toucher est pour la question.
    expect(m.s.toucher()).toBe(false);
    m.s.attendre(m.suite);
    vi.advanceTimersByTime(GARDE_SUITE_MS - 1);
    // Le second toucher d'un doigt qui tapote : pris, sans rien lancer.
    expect(m.s.toucher()).toBe(true);
    expect(m.suite).not.toHaveBeenCalled();
    expect(m.s.enAttente).toBe(true);
    vi.advanceTimersByTime(1);
    expect(m.s.toucher()).toBe(true);
    expect(m.suite).toHaveBeenCalledTimes(1);
    expect(m.s.toucher()).toBe(false);
  });

  it('un toucher de la barre : la correction ou un choix désactivé passent à la suite, un bouton actif garde son geste', () => {
    const m = monter();
    m.s.attendre(m.suite);
    vi.advanceTimersByTime(GARDE_SUITE_MS);
    // « Abandonner », « Terminer » : leur geste, pas la suite.
    m.barre.emettre('click', { target: m.autre });
    expect(m.suite).not.toHaveBeenCalled();
    m.barre.emettre('click', { target: m.choix });
    expect(m.suite).toHaveBeenCalledTimes(1);
    m.s.attendre(m.suite);
    // Avant la garde : rien.
    m.barre.emettre('click', { target: m.retro });
    expect(m.suite).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(GARDE_SUITE_MS);
    m.barre.emettre('click', { target: m.retro });
    expect(m.suite).toHaveBeenCalledTimes(2);
    // Hors de l'attente : rien.
    m.barre.emettre('click', { target: m.retro });
    expect(m.suite).toHaveBeenCalledTimes(2);
  });

  it('Entrée et Espace passent à la suite ; pas une autre touche, ni Ctrl, ni le focus sur un bouton actif, ni la barre cachée', () => {
    const m = monter();
    m.touche({ key: 'Enter' });
    expect(m.suite).not.toHaveBeenCalled();
    m.s.attendre(m.suite);
    m.touche({ key: '1' });
    m.touche({ key: 'Enter', ctrlKey: true });
    m.touche({ key: 'Enter', target: m.autre });
    m.barre.hidden = true;
    m.touche({ key: 'Enter' });
    m.barre.hidden = false;
    expect(m.suite).not.toHaveBeenCalled();
    // Le focus resté sur le choix désactivé qu'on vient de prendre : la touche passe.
    m.touche({ key: 'Enter', target: m.choix });
    expect(m.suite).toHaveBeenCalledTimes(1);
    m.s.attendre(m.suite);
    const ev = { key: ' ', preventDefault: vi.fn() };
    (document as unknown as El).emettre('keydown', ev);
    expect(m.suite).toHaveBeenCalledTimes(2);
    // Espace ne fait pas défiler la page.
    expect(ev.preventDefault).toHaveBeenCalled();
  });

  it('annuler (partie arrêtée, vue quittée) : plus d’attente, rien de lancé', () => {
    const m = monter();
    m.s.attendre(m.suite);
    m.s.annuler();
    expect(m.bouton.hidden).toBe(true);
    expect(m.s.enAttente).toBe(false);
    vi.advanceTimersByTime(GARDE_SUITE_MS);
    expect(m.s.toucher()).toBe(false);
    m.bouton.click();
    m.touche({ key: 'Enter' });
    expect(m.suite).not.toHaveBeenCalled();
  });
});
