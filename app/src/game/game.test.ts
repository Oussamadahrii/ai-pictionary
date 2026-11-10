import { describe, expect, it } from 'vitest';

import type { Guess } from '../ml/guesses';
import type { Label } from '../ml/labels';
import type { Stroke } from '../ml/preprocess';

import {
  INITIAL_GAME,
  MAX_SCORE,
  ROUNDS,
  ROUND_MS,
  currentTarget,
  gameReducer,
  isWin,
  roundPoints,
  totalScore,
} from './game';
import type { GameAction, GameState } from './game';

const label = (index: number): Label => ({
  index,
  id: `w${index}`,
  en: `w${index}`,
  fr: `mot ${index}`,
  article: 'un',
});
const WORDS = Array.from({ length: ROUNDS }, (_, i) => label(i));
const STROKES: Stroke[] = [[{ x: 1, y: 2 }]];
const guess = (index: number, probability: number): Guess => ({ label: label(index), probability });

const play = (...actions: GameAction[]): GameState => actions.reduce(gameReducer, INITIAL_GAME);
const start: GameAction = { type: 'start', words: WORDS };
const tick = (elapsedMs: number): GameAction => ({ type: 'tick', elapsedMs, strokes: STROKES });
const seen = (...guesses: Guess[]): GameAction => ({ type: 'guesses', guesses, strokes: STROKES });

describe('règles', () => {
  it('gagne si le mot cible est le premier choix avec au moins 60 % de confiance', () => {
    expect(isWin([guess(0, 0.6)], label(0))).toBe(true);
    expect(isWin([guess(0, 0.59)], label(0))).toBe(false);
    expect(isWin([guess(1, 0.9), guess(0, 0.1)], label(0))).toBe(false);
    expect(isWin([], label(0))).toBe(false);
  });

  it('donne 10 points par seconde restante, seconde entamée comptée', () => {
    expect(roundPoints(20_000)).toBe(200);
    expect(roundPoints(12_300)).toBe(130);
    expect(roundPoints(1)).toBe(10);
    expect(roundPoints(0)).toBe(0);
    expect(MAX_SCORE).toBe(1200);
  });
});

describe('gameReducer', () => {
  it('commence la première manche avec 20 secondes', () => {
    const state = play(start);

    expect(state).toMatchObject({ phase: 'playing', timeLeftMs: ROUND_MS, results: [] });
    expect(currentTarget(state)).toEqual(WORDS[0]);
  });

  it('refuse une partie sans le bon nombre de mots', () => {
    expect(() => play({ type: 'start', words: WORDS.slice(1) })).toThrow();
  });

  it('décompte le temps', () => {
    expect(play(start, tick(1500), tick(500))).toMatchObject({ phase: 'playing', timeLeftMs: 18_000 });
  });

  it("gagne la manche quand l'IA trouve le mot, avec les points du temps restant", () => {
    const state = play(start, tick(7_200), seen(guess(0, 0.8)));

    expect(state.phase).toBe('roundOver');
    if (state.phase !== 'roundOver') return;
    expect(state.results[0]).toMatchObject({ won: true, secondsLeft: 13, points: 130, strokes: STROKES });
    expect(state.results[0].aiGuess).toEqual(guess(0, 0.8));
  });

  it("ne gagne pas tant que l'IA voit autre chose ou hésite", () => {
    const state = play(start, seen(guess(3, 0.9)), seen(guess(0, 0.4)));

    expect(state).toMatchObject({ phase: 'playing', lastGuess: guess(0, 0.4) });
  });

  it("perd la manche à la fin du temps, en gardant le dernier avis de l'IA", () => {
    const state = play(start, seen(guess(3, 0.5)), tick(ROUND_MS));

    expect(state.phase).toBe('roundOver');
    if (state.phase !== 'roundOver') return;
    expect(state.results[0]).toMatchObject({ won: false, points: 0, secondsLeft: 0, aiGuess: guess(3, 0.5) });
  });

  it("ignore le temps et les réponses de l'IA entre deux manches", () => {
    const over = play(start, seen(guess(0, 0.9)));

    expect(gameReducer(over, tick(5_000))).toBe(over);
    expect(gameReducer(over, seen(guess(1, 0.9)))).toBe(over);
  });

  it('passe à la manche suivante avec un nouveau mot et un chrono plein', () => {
    const state = play(start, seen(guess(0, 0.9)), { type: 'next' });

    expect(state).toMatchObject({ phase: 'playing', timeLeftMs: ROUND_MS, lastGuess: null });
    expect(currentTarget(state)).toEqual(WORDS[1]);
  });

  it('termine la partie après 6 manches avec le score total', () => {
    const actions: GameAction[] = [start];
    for (let round = 0; round < ROUNDS; round++) {
      // Manches paires gagnées après 5 s, manches impaires perdues.
      actions.push(round % 2 === 0 ? tick(5_000) : tick(ROUND_MS));
      if (round % 2 === 0) actions.push(seen(guess(round, 0.95)));
      actions.push({ type: 'next' });
    }

    const state = play(...actions);

    expect(state.phase).toBe('finished');
    if (state.phase !== 'finished') return;
    expect(state.results).toHaveLength(ROUNDS);
    expect(state.results.map((r) => r.won)).toEqual([true, false, true, false, true, false]);
    expect(state.score).toBe(3 * 150);
    expect(totalScore(state.results)).toBe(state.score);
  });

  it("revient à l'intro quand on quitte", () => {
    expect(play(start, tick(1_000), { type: 'quit' })).toBe(INITIAL_GAME);
  });
});
