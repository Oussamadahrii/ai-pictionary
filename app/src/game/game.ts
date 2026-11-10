/**
 * « Devine mon dessin » : 6 manches de 20 secondes, un mot imposé par manche.
 *
 * Reducer pur. Le temps n'est jamais lu ici : la page envoie des actions `tick` avec le temps
 * écoulé, ce qui rend toute la partie testable sans attendre.
 */
import type { Guess } from '../ml/guesses';
import { SURE } from '../ml/guesses';
import type { Label } from '../ml/labels';
import type { Stroke } from '../ml/preprocess';

export const ROUNDS = 6;
export const ROUND_MS = 20_000;
export const POINTS_PER_SECOND = 10;
/** Règle du jeu : le mot cible doit être le premier choix de l'IA avec au moins 60 % de confiance. */
export const WIN_CONFIDENCE = SURE;

export interface RoundResult {
  readonly target: Label;
  readonly won: boolean;
  /** Le dessin de l'enfant, pour le récapitulatif. */
  readonly strokes: readonly Stroke[];
  /** Ce que l'IA a cru voir en dernier. */
  readonly aiGuess: Guess | null;
  /** Secondes restantes au moment de la victoire (0 si perdu). */
  readonly secondsLeft: number;
  readonly points: number;
}

export type GameState =
  | { readonly phase: 'intro' }
  | {
      readonly phase: 'playing';
      readonly words: readonly Label[];
      readonly results: readonly RoundResult[];
      readonly timeLeftMs: number;
      readonly lastGuess: Guess | null;
    }
  | {
      readonly phase: 'roundOver';
      readonly words: readonly Label[];
      readonly results: readonly RoundResult[];
    }
  | {
      readonly phase: 'finished';
      readonly results: readonly RoundResult[];
      readonly score: number;
    };

export type GameAction =
  | { readonly type: 'start'; readonly words: readonly Label[] }
  /** Le temps passe ; `strokes` est le dessin en cours (gardé si la manche se termine). */
  | { readonly type: 'tick'; readonly elapsedMs: number; readonly strokes: readonly Stroke[] }
  /** Nouvelle réponse de l'IA pour le dessin `strokes`. */
  | { readonly type: 'guesses'; readonly guesses: readonly Guess[]; readonly strokes: readonly Stroke[] }
  | { readonly type: 'next' }
  | { readonly type: 'quit' };

export const INITIAL_GAME: GameState = { phase: 'intro' };

export function isWin(guesses: readonly Guess[], target: Label): boolean {
  const best = guesses[0];
  return best !== undefined && best.label.id === target.id && best.probability >= WIN_CONFIDENCE;
}

/** Points d'une manche gagnée : 10 par seconde restante, seconde entamée comptée. */
export function roundPoints(timeLeftMs: number): number {
  return Math.ceil(Math.max(0, timeLeftMs) / 1000) * POINTS_PER_SECOND;
}

export function totalScore(results: readonly RoundResult[]): number {
  return results.reduce((sum, result) => sum + result.points, 0);
}

/** Score maximal théorique : toutes les manches gagnées instantanément. */
export const MAX_SCORE = ROUNDS * roundPoints(ROUND_MS);

export function currentTarget(state: GameState): Label | null {
  return state.phase === 'playing' ? state.words[state.results.length] : null;
}

function endRound(
  state: Extract<GameState, { phase: 'playing' }>,
  won: boolean,
  strokes: readonly Stroke[],
  aiGuess: Guess | null,
): GameState {
  const secondsLeft = won ? Math.ceil(state.timeLeftMs / 1000) : 0;
  const result: RoundResult = {
    target: state.words[state.results.length],
    won,
    strokes,
    aiGuess,
    secondsLeft,
    points: won ? roundPoints(state.timeLeftMs) : 0,
  };
  return { phase: 'roundOver', words: state.words, results: [...state.results, result] };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'start':
      if (action.words.length !== ROUNDS) throw new Error(`Une partie demande ${ROUNDS} mots`);
      return { phase: 'playing', words: action.words, results: [], timeLeftMs: ROUND_MS, lastGuess: null };

    case 'tick': {
      if (state.phase !== 'playing') return state;
      const timeLeftMs = state.timeLeftMs - action.elapsedMs;
      if (timeLeftMs > 0) return { ...state, timeLeftMs };
      return endRound({ ...state, timeLeftMs: 0 }, false, action.strokes, state.lastGuess);
    }

    case 'guesses': {
      if (state.phase !== 'playing') return state;
      const best = action.guesses[0] ?? null;
      if (isWin(action.guesses, state.words[state.results.length])) {
        return endRound(state, true, action.strokes, best);
      }
      return { ...state, lastGuess: best };
    }

    case 'next':
      if (state.phase !== 'roundOver') return state;
      if (state.results.length < ROUNDS) {
        return { phase: 'playing', words: state.words, results: state.results, timeLeftMs: ROUND_MS, lastGuess: null };
      }
      return { phase: 'finished', results: state.results, score: totalScore(state.results) };

    case 'quit':
      return INITIAL_GAME;
  }
}
