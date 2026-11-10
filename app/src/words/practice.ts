/**
 * « Apprends les mots » et « Dessine en anglais » : une série de mots, un à la fois, sans chronomètre.
 * Reducer pur ; le choix du mot suivant est fait par la page (tirage aléatoire injectable).
 *
 * Une série courte (SERIES_LENGTH mots) donne un but et une fin à l'enfant : un bilan, puis
 * « Encore une série » ou retour à l'accueil, au lieu d'enchaîner les mots sans fin.
 */
import { isWin } from '../game/game';
import type { Guess } from '../ml/guesses';
import type { Label } from '../ml/labels';

export const SERIES_LENGTH = 5;

export interface PracticeResult {
  readonly target: Label;
  /** true : l'IA a reconnu le dessin ; false : l'enfant a passé le mot. */
  readonly found: boolean;
}

export type PracticeState =
  | { readonly status: 'waiting'; readonly done: readonly PracticeResult[] }
  | {
      readonly status: 'drawing';
      readonly target: Label;
      readonly hintShown: boolean;
      readonly done: readonly PracticeResult[];
    }
  | { readonly status: 'success'; readonly target: Label; readonly done: readonly PracticeResult[] }
  | { readonly status: 'finished'; readonly done: readonly PracticeResult[] };

export type PracticeAction =
  | { readonly type: 'newWord'; readonly target: Label }
  | { readonly type: 'guesses'; readonly guesses: readonly Guess[] }
  | { readonly type: 'showHint' }
  /** Mot suivant (après une réussite) ou mot passé : le mot courant rejoint le bilan. */
  | { readonly type: 'next' }
  /** Nouvelle série depuis l'écran de bilan. */
  | { readonly type: 'restart' };

export const INITIAL_PRACTICE: PracticeState = { status: 'waiting', done: [] };

/** Numéro (à partir de 1) du mot en cours dans la série. */
export const wordNumber = (state: PracticeState): number => Math.min(state.done.length + 1, SERIES_LENGTH);

export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  switch (action.type) {
    case 'newWord':
      return state.status === 'waiting'
        ? { status: 'drawing', target: action.target, hintShown: false, done: state.done }
        : state;

    case 'guesses':
      if (state.status !== 'drawing' || !isWin(action.guesses, state.target)) return state;
      return { status: 'success', target: state.target, done: state.done };

    case 'showHint':
      return state.status === 'drawing' ? { ...state, hintShown: true } : state;

    case 'next': {
      if (state.status !== 'drawing' && state.status !== 'success') return state;
      const done = [...state.done, { target: state.target, found: state.status === 'success' }];
      return done.length >= SERIES_LENGTH ? { status: 'finished', done } : { status: 'waiting', done };
    }

    case 'restart':
      return state.status === 'finished' ? INITIAL_PRACTICE : state;
  }
}
