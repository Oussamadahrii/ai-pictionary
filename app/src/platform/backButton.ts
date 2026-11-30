/**
 * Bouton « retour » d'Android.
 *
 * Par défaut, Capacitor gère ce bouton seul (retour dans l'historique de la WebView) et l'app n'en
 * sait rien. Dès qu'on l'écoute avec le plugin App, Capacitor le transmet à Ionic, qui émet
 * l'événement « ionBackButton » : chaque écran peut alors décider quoi faire (voir useHardwareBack).
 * Sur le web, ces fonctions ne font rien : le bouton retour du navigateur garde son comportement.
 */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function listenToHardwareBackButton(): void {
  if (!Capacitor.isNativePlatform()) return;
  // Le simple fait d'avoir un écouteur suffit : Ionic reçoit ensuite l'événement et le distribue.
  void App.addListener('backButton', () => undefined);
}

export function exitApp(): void {
  if (Capacitor.isNativePlatform()) void App.exitApp();
}
