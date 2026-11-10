import { describe, expect, it } from 'vitest';

import { ROUNDS } from '../game/game';
import type { RoundResult } from '../game/game';
import type { Label } from '../ml/labels';

import { EMPTY_PROGRESS, badges, parseProgress, progressReducer } from './progress';
import type { Progress } from './progress';

const label = (id: string): Label => ({ index: 0, id, en: id, fr: id, article: 'un' });
const round = (id: string, won: boolean, secondsLeft = 0): RoundResult => ({
  target: label(id),
  won,
  strokes: [],
  aiGuess: null,
  secondsLeft,
  points: secondsLeft * 10,
});
const earned = (progress: Progress) =>
  badges(progress, 50)
    .filter((badge) => badge.earned)
    .map((badge) => badge.id);

describe('progressReducer', () => {
  it('ajoute un mot appris une seule fois, par langue', () => {
    let state = progressReducer(EMPTY_PROGRESS, { type: 'wordLearned', id: 'cat', language: 'fr' });
    state = progressReducer(state, { type: 'wordLearned', id: 'cat', language: 'fr' });
    state = progressReducer(state, { type: 'wordLearned', id: 'cat', language: 'en' });

    expect(state.learned).toEqual({ fr: ['cat'], en: ['cat'] });
  });

  it('ne recrée pas l’état si le mot était déjà appris', () => {
    const state = progressReducer(EMPTY_PROGRESS, { type: 'wordLearned', id: 'cat', language: 'fr' });

    expect(progressReducer(state, { type: 'wordLearned', id: 'cat', language: 'fr' })).toBe(state);
  });

  it('enregistre une partie : meilleur score, mots gagnés, manche la plus rapide', () => {
    const results = [round('cat', true, 12), round('sun', false), round('apple', true, 17)];

    const state = progressReducer(EMPTY_PROGRESS, { type: 'gameFinished', score: 290, results });

    expect(state).toMatchObject({ bestScore: 290, gamesPlayed: 1, fastestWinSecondsLeft: 17, perfectGame: false });
    expect(state.learned.fr).toEqual(['cat', 'apple']);
  });

  it('garde le meilleur score même après une partie moins bonne', () => {
    const first = progressReducer(EMPTY_PROGRESS, { type: 'gameFinished', score: 500, results: [] });

    expect(progressReducer(first, { type: 'gameFinished', score: 100, results: [] }).bestScore).toBe(500);
  });

  it('reconnaît une partie parfaite', () => {
    const results = Array.from({ length: ROUNDS }, (_, i) => round(`w${i}`, true, 5));

    expect(progressReducer(EMPTY_PROGRESS, { type: 'gameFinished', score: 360, results }).perfectGame).toBe(true);
  });
});

describe('parseProgress', () => {
  it('relit une progression sauvegardée', () => {
    const saved: Progress = { ...EMPTY_PROGRESS, learned: { fr: ['cat'], en: [] }, bestScore: 420 };

    expect(parseProgress(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it('remplace les champs abîmés par leur valeur par défaut', () => {
    const parsed = parseProgress({ learned: { fr: ['cat', 3], en: 'oops' }, bestScore: -5, perfectGame: 'yes' });

    expect(parsed).toEqual(EMPTY_PROGRESS);
  });

  it('accepte une sauvegarde absente ou illisible', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress('n’importe quoi')).toEqual(EMPTY_PROGRESS);
  });
});

describe('badges', () => {
  it('aucun badge au départ', () => {
    expect(earned(EMPTY_PROGRESS)).toEqual([]);
  });

  it('débloque les badges selon les exploits', () => {
    const progress: Progress = {
      learned: { fr: Array.from({ length: 10 }, (_, i) => `w${i}`), en: ['a', 'b', 'c', 'd', 'e'] },
      bestScore: 900,
      gamesPlayed: 3,
      fastestWinSecondsLeft: 16,
      perfectGame: true,
    };

    expect(earned(progress)).toEqual(['first', 'ten-words', 'english', 'lightning', 'champion']);
  });

  it('demande tous les mots pour le badge Grand artiste', () => {
    const all = Array.from({ length: 50 }, (_, i) => `w${i}`);

    expect(earned({ ...EMPTY_PROGRESS, learned: { fr: all, en: [] } })).toContain('all-words');
    expect(earned({ ...EMPTY_PROGRESS, learned: { fr: all.slice(1), en: [] } })).not.toContain('all-words');
  });
});
