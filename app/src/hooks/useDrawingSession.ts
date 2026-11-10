import { useReducer } from 'react';
import type { Dispatch } from 'react';

import { EMPTY_DRAWING, drawingReducer } from '../drawing/drawing';
import type { DrawingAction, DrawingState } from '../drawing/drawing';
import type { LiveGuesses } from '../ml/liveGuesser';

import { useClassifier } from './useClassifier';
import type { ClassifierState } from './useClassifier';
import { useLiveGuesses } from './useLiveGuesses';

export interface DrawingSession {
  readonly drawing: DrawingState;
  readonly dispatch: Dispatch<DrawingAction>;
  readonly model: ClassifierState;
  /** Top-3 et phrase de l'IA pour le dessin en cours. */
  readonly live: LiveGuesses;
}

/** Tout ce qu'il faut pour dessiner avec l'IA : le dessin, le modèle et les devinettes en direct. */
export function useDrawingSession(): DrawingSession {
  const [drawing, dispatch] = useReducer(drawingReducer, EMPTY_DRAWING);
  const model = useClassifier();
  const live = useLiveGuesses(drawing.strokes, model.status === 'ready' ? model.classifier : null);
  return { drawing, dispatch, model, live };
}

/** Phrase de la mascotte tant que le modèle n'est pas prêt, sinon `ready`. */
export function modelSpeech(model: ClassifierState, ready: string): string {
  if (model.status === 'loading') return 'Je me réveille… une seconde\u00A0!';
  if (model.status === 'error') return "Oups, je n'arrive pas à me réveiller. Recharge la page\u00A0!";
  return ready;
}
