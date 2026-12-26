// La vue du défi par lien (src/vues/defi.ts, #9) sur le DOM factice : le bloc
// du bilan (nom, lien copié), le lien ouvert (relever, refus, déjà joué), et la
// partie que les vues des épreuves reçoivent. Les règles « ni record ni
// publication » et l'abandon : chrono-vue.test.ts et quiz-vue.test.ts.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defiGarde, ecrireDefi, empreinte, lireDefi, type Defi } from '../src/epreuve/defi';
import { ordonner, type PartieDefi } from '../src/epreuve/graine';
import type { Pays } from '../src/map/types';
import { catalogue } from '../src/vues/cibles';
import { El, installerDom, installerStockage } from './dom-factice';

const { annonceDefi, blocDefier, lienDefi, vueDefi } = await import('../src/vues/defi');
const { textesDefi: T } = await import('../src/vues/textes-defi');
const pays = JSON.parse(readFileSync('public/geo/pays.json', 'utf8')) as Pays[];
const AMS = catalogue(pays).find((s) => s.id === 'South America')!;
const EPREUVE = 'chrono:localiser:South America';
const GRAINE = 77;
const EMPREINTE = empreinte(ordonner(AMS.ids, GRAINE));
const michel = { nom: 'Michel', justes: 9, temps_ms: 60_000 };
const defi = (o: Partial<Defi> = {}): Defi => ({ epreuve: EPREUVE, graine: GRAINE, empreinte: EMPREINTE, lignes: [michel], ...o });
const score = (justes: number, temps_ms: number) => ({ points: justes, justes, questions: 12, temps_ms });

let copie: string[] = [];
let partage: { url: string; text: string }[] = [];
const attendre = () => new Promise((ok) => setTimeout(ok, 0));

function ouvrir(d: Defi | string) {
  vi.stubGlobal('location', { hash: typeof d === 'string' ? d : `#${ecrireDefi(d)}`, origin: 'https://terramemo-geo.web.app', pathname: '/', search: '' });
  const zone = new El('main');
  const monde = { nom: 'monde', jouables: [], donnees: {} };
  const ctx = { zone, carte: { masquer: vi.fn() }, donnees: {}, terrains: { monde, montrer: vi.fn(), deja: () => null, charger: vi.fn() } };
  let partie: PartieDefi | null = null;
  const lancerEpreuve = vi.fn((_l: unknown, _s: unknown, _t: unknown, _ids: unknown, p: PartieDefi) => void (partie = p));
  const o = { versCarte: vi.fn(), versJouer: vi.fn(), revenir: vi.fn(), serie: (_: string, id: string) => (id === AMS.id ? AMS : undefined), lancerEpreuve, lancerQuiz: vi.fn() };
  const v = vueDefi(ctx as never, o as never);
  v.activer();
  return { v, o, zone, el: (s: string) => zone.querySelector(s)!, lancerEpreuve, partie: () => partie! };
}

beforeEach(() => {
  installerDom();
  installerStockage();
  vi.stubGlobal('addEventListener', () => {});
  copie = [];
  partage = [];
  vi.stubGlobal('navigator', { clipboard: { writeText: async (x: string) => void copie.push(x) }, share: async (x: { url: string; text: string }) => void partage.push(x) });
});
afterEach(() => void vi.unstubAllGlobals());

describe('lancer un défi depuis un bilan', () => {
  const bloc = () => blocDefier({ epreuve: EPREUVE, graine: GRAINE, questions: ordonner(AMS.ids, GRAINE), score: score(9, 60_000.4) }) as unknown as El;
  beforeEach(() => vi.stubGlobal('location', { hash: '#chrono', origin: 'https://terramemo-geo.web.app', pathname: '/', search: '' }));

  it('sans nom, rien ne part ; avec un nom, le lien refait la partie et l’appareil retient son essai', async () => {
    const b = bloc();
    b.querySelector('.defi-copier')!.click();
    await attendre();
    expect([copie, b.querySelector('.direct-avis')!.textContent]).toEqual([[], T.nom_invalide]);
    (b.querySelector('.defi-nom') as unknown as HTMLInputElement).value = ' Michel ';
    b.querySelector('.defi-copier')!.click();
    await attendre();
    expect(copie).toHaveLength(1);
    expect(copie[0]).toMatch(/^https:\/\/terramemo-geo\.web\.app\/#defi\/1\.chrono\.localiser\.South-America\./);
    expect(lireDefi(copie[0]!.slice(copie[0]!.indexOf('#')))).toEqual(defi());
    expect(defiGarde(localStorage, defi())!.moi).toEqual(michel);
    // Le nom revient au défi suivant ; le partage du téléphone porte l'épreuve et le score.
    const b2 = bloc();
    expect(b2.querySelector('.defi-nom')!.getAttribute('value')).toBe('Michel');
    (b2.querySelector('.defi-nom') as unknown as HTMLInputElement).value = 'Michel';
    b2.querySelector('.defi-envoyer')!.click();
    expect(partage[0]!.text).toContain('9/12');
    expect(partage[0]!.url).toBe(copie[0]);
  });

  it('le pseudo est proposé, pas un « Guest-1000 »', () => {
    localStorage.setItem('terramemo.pseudo', 'Guest-1000');
    expect(bloc().querySelector('.defi-nom')!.getAttribute('value')).toBe('');
    localStorage.setItem('terramemo.pseudo', 'D-code');
    expect(bloc().querySelector('.defi-nom')!.getAttribute('value')).toBe('D-code');
  });

  it("dans l'APK, le lien mène au site public", () => {
    expect(lienDefi(defi(), { origin: 'https://localhost', pathname: '/', search: '' }, true)).toMatch(/^https:\/\/terramemo-geo\.web\.app\/#defi\//);
  });
});

describe('ouvrir un lien de défi', () => {
  it("dit qui défie, l'épreuve et le score, puis lance la partie de la même graine", async () => {
    const p = ouvrir(defi());
    expect(p.el('#defi-relever').disabled).toBe(true);
    await attendre();
    const texte = p.el('#defi-panneau').innerText;
    for (const x of ['Michel te défie', 'Chrono · Amérique du Sud', '9/12']) expect(texte).toContain(x);
    p.el('#defi-relever').click();
    expect(p.lancerEpreuve).toHaveBeenCalledTimes(1);
    expect(p.lancerEpreuve.mock.calls[0]![0]).toEqual({ branche: 'classe', sujet: 'pays', serie: AMS.id, mode: 'chrono' });
    expect(p.partie().graine).toBe(GRAINE);
  });

  it('le bilan compare ; l’essai noté en route compte, et le lien rouvert ne le rejoue plus que sans compter', async () => {
    const p = ouvrir(defi());
    await attendre();
    p.el('#defi-relever').click();
    p.partie().noter(score(0, 0));
    p.partie().noter(score(10, 70_000));
    const bilan = p.partie().bilan(score(10, 70_000)) as unknown as El;
    expect(bilan.querySelector('.defi-verdict')!.textContent).toBe(T.tete);
    expect(bilan.querySelectorAll('.direct-joueur-nom').map((x) => x.textContent)).toEqual([T.toi, 'Michel']);
    (bilan.querySelector('.defi-nom') as unknown as HTMLInputElement).value = 'Anne';
    bilan.querySelector('.defi-copier')!.click();
    await attendre();
    const renvoye = lireDefi(copie[0]!.slice(copie[0]!.indexOf('#'))) as Defi;
    expect(renvoye.lignes.map((l) => l.nom)).toEqual(['Michel', 'Anne']);

    const r = ouvrir(defi());
    await attendre();
    expect(r.zone.querySelector('#defi-relever')).toBeNull();
    expect(r.el('#defi-panneau').innerText).toContain('Anne (toi)');
    r.el('.defi-rejouer').click();
    r.partie().noter(score(12, 1));
    const libre = r.partie().bilan(score(12, 1)) as unknown as El;
    expect(libre.innerText).toContain(T.libre);
    expect(libre.innerText).toContain('10/12');
    expect(defiGarde(localStorage, defi())!.moi).toMatchObject({ nom: 'Anne', justes: 10 });
  });

  it('un lien qui revient ajoute ses scores à ceux que l’appareil connaît, qui défie en tête', async () => {
    const p = ouvrir(defi());
    await attendre();
    p.el('#defi-relever').click();
    p.partie().noter(score(8, 50_000));
    for (const nom of ['Bob', 'Cléo']) {
      ouvrir(defi({ lignes: [michel, { nom, justes: 5, temps_ms: nom.length }] }));
      await attendre();
    }
    expect(defiGarde(localStorage, defi())!.lignes.map((l) => l.nom)).toEqual(['Michel', 'Cléo', 'Bob', '']);
  });

  it('« Coller un lien de défi » : le message entier convient, le reste est refusé sur place', () => {
    const p = ouvrir('#defi');
    const envoyer = (x: string) => {
      (p.el('#defi-lien') as unknown as HTMLInputElement).value = x;
      p.el('#defi-panneau').querySelector('form')!.emettre('submit', { preventDefault() {} });
      return p.el('#defi-coller-avis').textContent;
    };
    const lien = lienDefi(defi(), undefined, true);
    expect(envoyer('https://terramemo-geo.web.app/')).toBe(T.coller_rien);
    expect(envoyer(lien.slice(0, 60))).toBe(T.abime);
    expect(location.hash).toBe('#defi');
    envoyer(`Je te défie sur Terramemo ! Chrono : 9/12. À toi : ${lien}\nà ce soir`);
    expect(lireDefi(location.hash)).toEqual(defi());
  });

  it('refuse un lien coupé, une version inconnue, et des questions différentes', async () => {
    expect(ouvrir('#defi/1.chr').el('#defi-refus').textContent).toBe(T.abime);
    expect(ouvrir(`#${ecrireDefi(defi())}`.replace('/1.', '/9.')).el('#defi-refus').textContent).toBe(T.version);
    const p = ouvrir(defi({ empreinte: '00000000' }));
    await attendre();
    expect(p.el('#defi-avis').textContent).toBe(T.version);
    expect([p.el('#defi-relever').hidden, p.el('#defi-relever').disabled]).toEqual([true, true]);
  });

  it("l'écran de connexion d'un appareil neuf dit le défi", () => {
    expect(annonceDefi(`#${ecrireDefi(defi())}`)).toContain('Michel te défie : Chrono · Amérique du Sud, 9/12');
    expect(annonceDefi('#defi/x')).toBeNull();
  });
});
