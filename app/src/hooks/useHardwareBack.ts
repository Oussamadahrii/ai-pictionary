import type { BackButtonEvent } from '@ionic/react';
import { useEffect } from 'react';

/**
 * Priorité au-dessus de la navigation d'Ionic (0), mais sous les fenêtres (alertes, menus : 100),
 * pour qu'un appui sur « retour » ferme d'abord une alerte ouverte.
 */
export const PAGE_BACK_PRIORITY = 10;

/**
 * Remplace le retour arrière d'Ionic par `handler` tant que `enabled` est vrai.
 *
 * Ionic n'exécute que le gestionnaire de plus haute priorité : il faut donc désactiver le hook
 * quand l'écran n'est pas visible (voir useViewActive), sinon il intercepterait le bouton
 * pour un autre écran.
 */
export function useHardwareBack(enabled: boolean, handler: () => void, priority = PAGE_BACK_PRIORITY): void {
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: Event) => (event as BackButtonEvent).detail.register(priority, handler);
    document.addEventListener('ionBackButton', listener);
    return () => document.removeEventListener('ionBackButton', listener);
  }, [enabled, handler, priority]);
}
