import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';

/**
 * Petite vibration de victoire quand l'IA trouve le mot. Uniquement dans l'app mobile : sur le
 * web, l'API de vibration est inégale selon les navigateurs et inutile sur ordinateur.
 */
export async function celebrate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Appareil sans moteur de vibration : la fête continue sans.
  }
}
