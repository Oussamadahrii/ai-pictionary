import { IonButton, IonButtons, IonHeader, IonIcon, IonTitle, IonToolbar, useIonAlert } from '@ionic/react';
import { home } from 'ionicons/icons';
import { useCallback } from 'react';

import { useGoHome } from '../hooks/useGoHome';
import { useHardwareBack } from '../hooks/useHardwareBack';
import { useViewActive } from '../hooks/useViewActive';
import './AppHeader.css';

export interface LeaveConfirmation {
  readonly header: string;
  readonly message: string;
}

interface AppHeaderProps {
  readonly title: string;
  /** Si présent, demande confirmation avant de quitter (par exemple pendant une partie). */
  readonly confirmLeave?: LeaveConfirmation;
  /** Prévenu quand la confirmation s'ouvre ou se ferme : le jeu met son chronomètre en pause. */
  readonly onConfirmOpenChange?: (open: boolean) => void;
}

/**
 * En-tête commun aux activités : titre et bouton « Accueil » bien visible.
 * Le bouton retour d'Android suit le même chemin que ce bouton (confirmation comprise).
 */
const AppHeader: React.FC<AppHeaderProps> = ({ title, confirmLeave, onConfirmOpenChange }) => {
  const goHome = useGoHome();
  const [presentAlert] = useIonAlert();

  const leave = useCallback(() => {
    if (!confirmLeave) {
      goHome();
      return;
    }
    onConfirmOpenChange?.(true);
    void presentAlert({
      header: confirmLeave.header,
      message: confirmLeave.message,
      buttons: [
        { text: 'Je continue', role: 'cancel' },
        { text: 'Oui, arrêter', role: 'destructive', handler: goHome },
      ],
      onDidDismiss: () => onConfirmOpenChange?.(false),
    });
  }, [confirmLeave, goHome, onConfirmOpenChange, presentAlert]);

  useHardwareBack(useViewActive(), leave);

  return (
    <IonHeader>
      <IonToolbar>
        <IonButtons slot="start">
          <IonButton className="app-header__home" fill="solid" onClick={leave}>
            <IonIcon slot="start" icon={home} aria-hidden="true" />
            Accueil
          </IonButton>
        </IonButtons>
        <IonTitle>{title}</IonTitle>
      </IonToolbar>
    </IonHeader>
  );
};

export default AppHeader;
