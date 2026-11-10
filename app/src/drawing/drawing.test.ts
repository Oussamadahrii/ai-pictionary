import { describe, expect, it } from 'vitest';

import { EMPTY_DRAWING, drawingReducer, isEmpty } from './drawing';
import type { DrawingAction, DrawingState } from './drawing';

const run = (...actions: DrawingAction[]): DrawingState => actions.reduce(drawingReducer, EMPTY_DRAWING);
const p = (x: number, y: number) => ({ x, y });

describe('drawingReducer', () => {
  it('commence un trait au premier contact', () => {
    const state = run({ type: 'start', point: p(1, 2) });

    expect(state).toEqual({ strokes: [[p(1, 2)]], drawing: true });
  });

  it('prolonge le trait en cours avec les nouveaux points', () => {
    const state = run(
      { type: 'start', point: p(0, 0) },
      { type: 'move', points: [p(10, 0), p(20, 0)] },
      { type: 'end' },
    );

    expect(state).toEqual({ strokes: [[p(0, 0), p(10, 0), p(20, 0)]], drawing: false });
  });

  it('ignore les points trop proches du précédent', () => {
    const state = run({ type: 'start', point: p(0, 0) }, { type: 'move', points: [p(1, 0), p(1, 1), p(5, 0)] });

    expect(state.strokes).toEqual([[p(0, 0), p(5, 0)]]);
  });

  it("ignore les mouvements quand aucun trait n'est en cours", () => {
    const afterEnd = run({ type: 'start', point: p(0, 0) }, { type: 'end' });

    expect(drawingReducer(afterEnd, { type: 'move', points: [p(50, 50)] })).toBe(afterEnd);
    expect(drawingReducer(EMPTY_DRAWING, { type: 'move', points: [p(50, 50)] })).toBe(EMPTY_DRAWING);
  });

  it('crée un nouveau trait à chaque contact', () => {
    const state = run(
      { type: 'start', point: p(0, 0) },
      { type: 'end' },
      { type: 'start', point: p(30, 30) },
      { type: 'end' },
    );

    expect(state.strokes).toEqual([[p(0, 0)], [p(30, 30)]]);
  });

  it('annule le dernier trait seulement', () => {
    const state = run(
      { type: 'start', point: p(0, 0) },
      { type: 'end' },
      { type: 'start', point: p(30, 30) },
      { type: 'end' },
      { type: 'undo' },
    );

    expect(state.strokes).toEqual([[p(0, 0)]]);
  });

  it('annuler sur un dessin vide ne change rien', () => {
    expect(drawingReducer(EMPTY_DRAWING, { type: 'undo' })).toBe(EMPTY_DRAWING);
  });

  it('efface tout le dessin', () => {
    const state = run({ type: 'start', point: p(0, 0) }, { type: 'move', points: [p(9, 9)] }, { type: 'clear' });

    expect(state).toBe(EMPTY_DRAWING);
    expect(isEmpty(state)).toBe(true);
  });

  it("ne modifie jamais l'état reçu", () => {
    const before = run({ type: 'start', point: p(0, 0) });
    const snapshot = JSON.stringify(before);

    drawingReducer(before, { type: 'move', points: [p(10, 10)] });
    drawingReducer(before, { type: 'undo' });

    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
