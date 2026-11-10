import { useIonRouter } from '@ionic/react';
import { useCallback } from 'react';

export const HOME_PATH = '/accueil';

/**
 * Retour à l'accueil avec l'animation de retour. Toutes les activités s'ouvrent depuis l'accueil :
 * revenir en arrière dans l'historique suffit, et évite d'empiler un second accueil (sinon le
 * bouton retour d'Android ramènerait dans l'activité qu'on vient de quitter). Si l'écran a été
 * ouvert directement par son adresse, il n'y a pas d'historique : l'accueil devient la racine.
 */
export function useGoHome(): () => void {
  const router = useIonRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.goBack();
    else router.navigateRoot(HOME_PATH);
  }, [router]);
}
