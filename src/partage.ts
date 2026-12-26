// Le menu de partage du téléphone (#9, D912 a) : celui du navigateur sur le
// site (Web Share) ; dans l'APK, dont la WebView ne l'a pas (S901), celui
// d'Android par le plugin @capacitor/share, chargé au premier envoi et jamais
// sur le site. Sans l'un ni l'autre (un PC), « Copier le lien » reste seul.
import { dansApk } from './retour-android';

export interface APartager {
  title: string;
  text: string;
  url: string;
}

export const peutPartager = (): boolean => dansApk() || typeof navigator.share === 'function';

/** Ouvre le menu de partage. Refermé sans envoi, il lève aussi : rien à dire. */
export function partager(x: APartager): void {
  const envoi = dansApk() ? import('@capacitor/share').then(({ Share }) => Share.share(x)) : navigator.share(x);
  void envoi.then(
    () => undefined,
    () => undefined,
  );
}
