/**
 * État du dessin : la liste des traits, chacun étant une liste de points.
 *
 * Garder les traits (et non une image) rend « Annuler » trivial et alimente directement le
 * prétraitement (src/ml/preprocess.ts). Le reducer est pur : il ne modifie jamais l'état reçu.
 */
import type { Point, Stroke } from '../ml/preprocess';

export interface DrawingState {
  readonly strokes: readonly Stroke[];
  /** Vrai entre le moment où le doigt (ou la souris) se pose et celui où il se lève. */
  readonly drawing: boolean;
}

export type DrawingAction =
  | { readonly type: 'start'; readonly point: Point }
  | { readonly type: 'move'; readonly points: readonly Point[] }
  | { readonly type: 'end' }
  | { readonly type: 'undo' }
  | { readonly type: 'clear' };

export const EMPTY_DRAWING: DrawingState = { strokes: [], drawing: false };

/** Distance minimale entre deux points enregistrés : inutile de stocker des milliers de points. */
export const MIN_POINT_DISTANCE = 2;

function isFarEnough(from: Point, to: Point): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= MIN_POINT_DISTANCE;
}

export function drawingReducer(state: DrawingState, action: DrawingAction): DrawingState {
  switch (action.type) {
    case 'start':
      return { strokes: [...state.strokes, [action.point]], drawing: true };

    case 'move': {
      if (!state.drawing || state.strokes.length === 0) return state;
      const current = state.strokes[state.strokes.length - 1];
      const added: Point[] = [];
      let last = current[current.length - 1];
      for (const point of action.points) {
        if (isFarEnough(last, point)) {
          added.push(point);
          last = point;
        }
      }
      if (added.length === 0) return state;
      return { ...state, strokes: [...state.strokes.slice(0, -1), [...current, ...added]] };
    }

    case 'end':
      return state.drawing ? { ...state, drawing: false } : state;

    case 'undo':
      return state.strokes.length === 0 ? state : { strokes: state.strokes.slice(0, -1), drawing: false };

    case 'clear':
      return EMPTY_DRAWING;
  }
}

export function isEmpty(state: DrawingState): boolean {
  return state.strokes.length === 0;
}
