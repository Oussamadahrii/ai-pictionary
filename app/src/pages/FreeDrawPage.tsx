import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { arrowUndo, trash } from 'ionicons/icons';
import { useReducer } from 'react';

import AiBubble from '../components/AiBubble';
import DrawingCanvas from '../components/DrawingCanvas';
import GuessBars from '../components/GuessBars';
import { EMPTY_DRAWING, drawingReducer, isEmpty } from '../drawing/drawing';
import { useClassifier } from '../hooks/useClassifier';
import { useLiveGuesses } from '../hooks/useLiveGuesses';
import { SURE } from '../ml/guesses';
import './FreeDrawPage.css';

/** Dessin libre : l'enfant dessine ce qu'il veut, l'IA commente en direct. */
const FreeDrawPage: React.FC = () => {
  const [drawing, dispatch] = useReducer(drawingReducer, EMPTY_DRAWING);
  const model = useClassifier();
  const classifier = model.status === 'ready' ? model.classifier : null;
  const { guesses, speech } = useLiveGuesses(drawing.strokes, classifier);

  const bubble =
    model.status === 'loading'
      ? 'Je me réveille… une seconde\u00A0!'
      : model.status === 'error'
        ? "Oups, je n'arrive pas à me réveiller. Recharge la page\u00A0!"
        : speech;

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
        <AiBubble speech={bubble} excited={(guesses[0]?.probability ?? 0) >= SURE} />

        <div className="free-draw__board">
          <DrawingCanvas
            strokes={drawing.strokes}
            disabled={model.status !== 'ready'}
            onStart={(point) => dispatch({ type: 'start', point })}
            onMove={(points) => dispatch({ type: 'move', points })}
            onEnd={() => dispatch({ type: 'end' })}
          />
          {model.status === 'loading' && <IonSpinner className="free-draw__spinner" name="dots" />}
        </div>

        <div className="free-draw__actions">
          <IonButton
            size="large"
            color="secondary"
            disabled={isEmpty(drawing)}
            onClick={() => dispatch({ type: 'undo' })}
          >
            <IonIcon slot="start" icon={arrowUndo} />
            Annuler
          </IonButton>
          <IonButton
            size="large"
            color="danger"
            disabled={isEmpty(drawing)}
            onClick={() => dispatch({ type: 'clear' })}
          >
            <IonIcon slot="start" icon={trash} />
            Effacer
          </IonButton>
        </div>

        <GuessBars guesses={guesses} />
      </IonContent>
    </IonPage>
  );
};

export default FreeDrawPage;
