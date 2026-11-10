/**
 * « Apprends les mots » et « Dessine en anglais » : un mot à la fois, sans chronomètre.
 * Reducer pur ; le choix du mot suivant est fait par la page (tirage aléatoire injectable).
 */
import { isWin } from '../game/game';
import type { Guess } from '../ml/guesses';
import type { Label } from '../ml/labels';

export type PracticeState =
  | { readonly status: 'waiting' }
  | { readonly status: 'drawing'; readonly target: Label; readonly hintShown: boolean }
  | { readonly status: 'success'; readonly target: Label };

export type PracticeAction =
  | { readonly type: 'newWord'; readonly target: Label }
  | { readonly type: 'guesses'; readonly guesses: readonly Guess[] }
  | { readonly type: 'showHint' };

export const INITIAL_PRACTICE: PracticeState = { status: 'waiting' };

export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  switch (action.type) {
    case 'newWord':
      return { status: 'drawing', target: action.target, hintShown: false };

    case 'guesses':
      if (state.status !== 'drawing' || !isWin(action.guesses, state.target)) return state;
      return { status: 'success', target: state.target };

    case 'showHint':
      return state.status === 'drawing' ? { ...state, hintShown: true } : state;
  }
}
