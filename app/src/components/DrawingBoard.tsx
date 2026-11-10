import { IonButton, IonIcon, IonSpinner } from '@ionic/react';
import { arrowUndo, trash } from 'ionicons/icons';

import { isEmpty } from '../drawing/drawing';
import type { DrawingSession } from '../hooks/useDrawingSession';
import { modelSpeech } from '../hooks/useDrawingSession';
import { SURE } from '../ml/guesses';

import AiBubble from './AiBubble';
import DrawingCanvas from './DrawingCanvas';
import GuessBars from './GuessBars';
import './DrawingBoard.css';

interface DrawingBoardProps {
  readonly session: DrawingSession;
  /** Remplace la phrase de l'IA (ex. « Bravo ! » à la fin d'une manche). */
  readonly speech?: string;
  /** Mascotte enthousiaste ; par défaut, quand l'IA est sûre d'elle. */
  readonly excited?: boolean;
  /** Empêche de dessiner (manche terminée…). */
  readonly locked?: boolean;
  readonly showGuesses?: boolean;
}

/** Plateau de dessin partagé par toutes les activités : mascotte, canvas, boutons et top-3. */
const DrawingBoard: React.FC<DrawingBoardProps> = ({
  session,
  speech,
  excited,
  locked = false,
  showGuesses = true,
}) => {
  const { drawing, dispatch, model, live } = session;
  const confident = (live.guesses[0]?.probability ?? 0) >= SURE;
  const empty = isEmpty(drawing);

  return (
    <>
      <AiBubble speech={modelSpeech(model, speech ?? live.speech)} excited={excited ?? confident} />

      <div className="drawing-board__canvas">
        <DrawingCanvas
          strokes={drawing.strokes}
          disabled={locked || model.status !== 'ready'}
          onStart={(point) => dispatch({ type: 'start', point })}
          onMove={(points) => dispatch({ type: 'move', points })}
          onEnd={() => dispatch({ type: 'end' })}
        />
        {model.status === 'loading' && <IonSpinner className="drawing-board__spinner" name="dots" />}
      </div>

      <div className="drawing-board__actions">
        <IonButton size="large" color="secondary" disabled={empty || locked} onClick={() => dispatch({ type: 'undo' })}>
          <IonIcon slot="start" icon={arrowUndo} />
          Annuler
        </IonButton>
        <IonButton size="large" color="danger" disabled={empty || locked} onClick={() => dispatch({ type: 'clear' })}>
          <IonIcon slot="start" icon={trash} />
          Effacer
        </IonButton>
      </div>

      {showGuesses && <GuessBars guesses={live.guesses} />}
    </>
  );
};

export default DrawingBoard;
