import { IonContent, IonPage } from '@ionic/react';

import AppHeader from '../components/AppHeader';
import DrawingBoard from '../components/DrawingBoard';
import { useDrawingSession } from '../hooks/useDrawingSession';

/** Dessin libre : l'enfant dessine ce qu'il veut, l'IA commente en direct. */
const FreeDrawPage: React.FC = () => {
  const session = useDrawingSession();

  return (
    <IonPage>
      <AppHeader title="Dessin libre" />
      <IonContent className="ion-padding">
        <DrawingBoard session={session} />
      </IonContent>
    </IonPage>
  );
};

export default FreeDrawPage;
