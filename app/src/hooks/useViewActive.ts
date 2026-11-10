import { useIonViewDidEnter, useIonViewWillLeave } from '@ionic/react';
import { useState } from 'react';

/**
 * Vrai quand l'écran est celui affiché. Ionic garde en mémoire les écrans précédents (l'accueil
 * reste monté sous une activité) : être monté ne suffit donc pas à savoir s'il est visible.
 */
export function useViewActive(): boolean {
  const [active, setActive] = useState(false);
  useIonViewDidEnter(() => setActive(true));
  useIonViewWillLeave(() => setActive(false));
  return active;
}
