import { describe, expect, it } from 'vitest';

import type { Guess } from '../ml/guesses';
import type { Label } from '../ml/labels';

import { hintFor } from './hints';
import { INITIAL_PRACTICE, SERIES_LENGTH, practiceReducer, wordNumber } from './practice';
import type { PracticeAction, PracticeState } from './practice';

const MOON: Label = { index: 0, id: 'moon', en: 'moon', fr: 'lune', article: 'une' };
const BANANA: Label = { index: 1, id: 'banana', en: 'banana', fr: 'banane', article: 'une' };
const guess = (label: Label, probability: number): Guess => ({ label, probability });
const run = (...actions: PracticeAction[]): PracticeState => actions.reduce(practiceReducer, INITIAL_PRACTICE);
const NEW_MOON: PracticeAction = { type: 'newWord', target: MOON };
const FOUND: PracticeAction = { type: 'guesses', guesses: [guess(MOON, 0.9)] };
const NEXT: PracticeAction = { type: 'next' };

describe('practiceReducer', () => {
  it('propose un mot à dessiner', () => {
    expect(run(NEW_MOON)).toEqual({ status: 'drawing', target: MOON, hintShown: false, done: [] });
  });

  it("réussit quand l'IA reconnaît le mot avec assurance", () => {
    const state = run(NEW_MOON, { type: 'guesses', guesses: [guess(MOON, 0.7)] });

    expect(state).toEqual({ status: 'success', target: MOON, done: [] });
  });

  it("continue tant que l'IA voit autre chose ou hésite", () => {
    const drawing = run(NEW_MOON);

    expect(practiceReducer(drawing, { type: 'guesses', guesses: [guess(BANANA, 0.9)] })).toBe(drawing);
    expect(practiceReducer(drawing, { type: 'guesses', guesses: [guess(MOON, 0.4)] })).toBe(drawing);
  });

  it("garde la réussite même si l'IA change d'avis ensuite", () => {
    const success = run(NEW_MOON, FOUND);

    expect(practiceReducer(success, { type: 'guesses', guesses: [guess(BANANA, 0.9)] })).toBe(success);
  });

  it('affiche un indice à la demande, et le cache pour le mot suivant', () => {
    const withHint = run(NEW_MOON, { type: 'showHint' });
    expect(withHint).toMatchObject({ hintShown: true });

    expect(run(NEW_MOON, { type: 'showHint' }, NEXT, { type: 'newWord', target: BANANA })).toMatchObject({
      hintShown: false,
    });
  });

  it('note dans le bilan les mots trouvés et les mots passés', () => {
    const state = run(NEW_MOON, FOUND, NEXT, { type: 'newWord', target: BANANA }, NEXT);

    expect(state).toEqual({
      status: 'waiting',
      done: [
        { target: MOON, found: true },
        { target: BANANA, found: false },
      ],
    });
    expect(wordNumber(state)).toBe(3);
  });

  it(`termine la série au bout de ${SERIES_LENGTH} mots, puis en recommence une`, () => {
    const oneWord = [NEW_MOON, FOUND, NEXT];
    const finished = run(...Array.from({ length: SERIES_LENGTH }, () => oneWord).flat());

    expect(finished.status).toBe('finished');
    expect(finished.done).toHaveLength(SERIES_LENGTH);
    expect(wordNumber(finished)).toBe(SERIES_LENGTH);
    // Plus de nouveau mot tant que l'enfant n'a pas choisi de recommencer.
    expect(practiceReducer(finished, NEW_MOON)).toBe(finished);

    expect(practiceReducer(finished, { type: 'restart' })).toBe(INITIAL_PRACTICE);
  });

  it('ignore les actions qui ne correspondent pas à l’étape en cours', () => {
    expect(run(NEXT)).toBe(INITIAL_PRACTICE);
    expect(run({ type: 'restart' })).toBe(INITIAL_PRACTICE);
    const drawing = run(NEW_MOON);
    expect(practiceReducer(drawing, { type: 'newWord', target: BANANA })).toBe(drawing);
  });
});

describe('hintFor', () => {
  it('a un indice pour les mots les plus difficiles', () => {
    expect(hintFor('moon')).toMatch(/croissant/);
    expect(hintFor('house')).toBeUndefined();
  });
});
