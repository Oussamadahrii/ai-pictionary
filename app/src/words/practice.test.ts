import { describe, expect, it } from 'vitest';

import type { Guess } from '../ml/guesses';
import type { Label } from '../ml/labels';

import { hintFor } from './hints';
import { INITIAL_PRACTICE, practiceReducer } from './practice';
import type { PracticeAction, PracticeState } from './practice';

const MOON: Label = { index: 0, id: 'moon', en: 'moon', fr: 'lune', article: 'une' };
const BANANA: Label = { index: 1, id: 'banana', en: 'banana', fr: 'banane', article: 'une' };
const guess = (label: Label, probability: number): Guess => ({ label, probability });
const run = (...actions: PracticeAction[]): PracticeState => actions.reduce(practiceReducer, INITIAL_PRACTICE);

describe('practiceReducer', () => {
  it('propose un mot à dessiner', () => {
    expect(run({ type: 'newWord', target: MOON })).toEqual({ status: 'drawing', target: MOON, hintShown: false });
  });

  it("réussit quand l'IA reconnaît le mot avec assurance", () => {
    const state = run({ type: 'newWord', target: MOON }, { type: 'guesses', guesses: [guess(MOON, 0.7)] });

    expect(state).toEqual({ status: 'success', target: MOON });
  });

  it("continue tant que l'IA voit autre chose ou hésite", () => {
    const drawing = run({ type: 'newWord', target: MOON });

    expect(practiceReducer(drawing, { type: 'guesses', guesses: [guess(BANANA, 0.9)] })).toBe(drawing);
    expect(practiceReducer(drawing, { type: 'guesses', guesses: [guess(MOON, 0.4)] })).toBe(drawing);
  });

  it("garde la réussite même si l'IA change d'avis ensuite", () => {
    const success = run({ type: 'newWord', target: MOON }, { type: 'guesses', guesses: [guess(MOON, 0.9)] });

    expect(practiceReducer(success, { type: 'guesses', guesses: [guess(BANANA, 0.9)] })).toBe(success);
  });

  it('affiche un indice à la demande, et le cache pour le mot suivant', () => {
    const withHint = run({ type: 'newWord', target: MOON }, { type: 'showHint' });
    expect(withHint).toMatchObject({ hintShown: true });

    expect(practiceReducer(withHint, { type: 'newWord', target: BANANA })).toMatchObject({ hintShown: false });
  });
});

describe('hintFor', () => {
  it('a un indice pour les mots les plus difficiles', () => {
    expect(hintFor('moon')).toMatch(/croissant/);
    expect(hintFor('house')).toBeUndefined();
  });
});
