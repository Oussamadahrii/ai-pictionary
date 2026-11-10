import { IonBackButton, IonButtons, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';

import DrawingBoard from '../components/DrawingBoard';
import { useDrawingSession } from '../hooks/useDrawingSession';

/** Dessin libre : l'enfant dessine ce qu'il veut, l'IA commente en direct. */
const FreeDrawPage: React.FC = () => {
  const session = useDrawingSession();

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/accueil" text="" />
          </IonButtons>
          <IonTitle>Dessin libre</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <DrawingBoard session={session} />
      </IonContent>
    </IonPage>
  );
};

export default FreeDrawPage;
