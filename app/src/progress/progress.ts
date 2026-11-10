/**
 * Progression de l'enfant : mots appris, meilleur score, exploits. Reducer et badges purs.
 */
import { ROUNDS } from '../game/game';
import type { RoundResult } from '../game/game';

export type Language = 'fr' | 'en';

/** Nombre de mots du modèle, tant que labels.json n'est pas chargé (cohérent avec ml/categories.txt). */
export const WORD_COUNT = 50;

export interface Progress {
  /** Identifiants (ex. « apple ») des mots reconnus par l'IA, par langue. */
  readonly learned: { readonly fr: readonly string[]; readonly en: readonly string[] };
  readonly bestScore: number;
  readonly gamesPlayed: number;
  /** Plus grand nombre de secondes restantes lors d'une manche gagnée. */
  readonly fastestWinSecondsLeft: number;
  /** Au moins une partie avec les 6 manches gagnées. */
  readonly perfectGame: boolean;
}

export const EMPTY_PROGRESS: Progress = {
  learned: { fr: [], en: [] },
  bestScore: 0,
  gamesPlayed: 0,
  fastestWinSecondsLeft: 0,
  perfectGame: false,
};

export type ProgressAction =
  | { readonly type: 'loaded'; readonly progress: Progress }
  | { readonly type: 'wordLearned'; readonly id: string; readonly language: Language }
  | { readonly type: 'gameFinished'; readonly score: number; readonly results: readonly RoundResult[] };

function addWords(words: readonly string[], ids: readonly string[]): readonly string[] {
  const missing = ids.filter((id) => !words.includes(id));
  return missing.length === 0 ? words : [...words, ...missing];
}

export function progressReducer(state: Progress, action: ProgressAction): Progress {
  switch (action.type) {
    case 'loaded':
      return action.progress;

    case 'wordLearned': {
      const words = addWords(state.learned[action.language], [action.id]);
      return words === state.learned[action.language]
        ? state
        : { ...state, learned: { ...state.learned, [action.language]: words } };
    }

    case 'gameFinished': {
      const wins = action.results.filter((result) => result.won);
      return {
        ...state,
        // Un mot reconnu pendant le jeu compte aussi comme appris (en français).
        learned: {
          ...state.learned,
          fr: addWords(
            state.learned.fr,
            wins.map((result) => result.target.id),
          ),
        },
        bestScore: Math.max(state.bestScore, action.score),
        gamesPlayed: state.gamesPlayed + 1,
        fastestWinSecondsLeft: Math.max(state.fastestWinSecondsLeft, ...wins.map((result) => result.secondsLeft)),
        perfectGame: state.perfectGame || (action.results.length === ROUNDS && wins.length === ROUNDS),
      };
    }
  }
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * Relit une progression sauvegardée. Une donnée abîmée ou d'un ancien format ne doit jamais
 * bloquer l'app : chaque champ invalide reprend sa valeur par défaut.
 */
export function parseProgress(data: unknown): Progress {
  if (typeof data !== 'object' || data === null) return EMPTY_PROGRESS;
  const raw = data as Record<string, unknown>;
  const learned = (typeof raw.learned === 'object' && raw.learned !== null ? raw.learned : {}) as Record<
    string,
    unknown
  >;
  return {
    learned: {
      fr: isStringArray(learned.fr) ? learned.fr : [],
      en: isStringArray(learned.en) ? learned.en : [],
    },
    bestScore: isCount(raw.bestScore) ? raw.bestScore : 0,
    gamesPlayed: isCount(raw.gamesPlayed) ? raw.gamesPlayed : 0,
    fastestWinSecondsLeft: isCount(raw.fastestWinSecondsLeft) ? raw.fastestWinSecondsLeft : 0,
    perfectGame: raw.perfectGame === true,
  };
}

export interface Badge {
  readonly id: string;
  readonly emoji: string;
  readonly title: string;
  readonly description: string;
  readonly earned: boolean;
}

/** Les badges, gagnés ou non, dans l'ordre d'affichage. */
export function badges(progress: Progress, totalWords: number): Badge[] {
  const { fr, en } = progress.learned;
  return [
    {
      id: 'first',
      emoji: '🖍️',
      title: 'Premier dessin',
      description: "Faire deviner un premier mot à l'IA",
      earned: fr.length + en.length > 0,
    },
    {
      id: 'ten-words',
      emoji: '📚',
      title: 'Petit dictionnaire',
      description: 'Apprendre 10 mots',
      earned: fr.length >= 10,
    },
    {
      id: 'english',
      emoji: '🌍',
      title: 'Petit polyglotte',
      description: 'Apprendre 5 mots en anglais',
      earned: en.length >= 5,
    },
    {
      id: 'lightning',
      emoji: '⚡',
      title: 'Éclair',
      description: "Gagner une manche avec plus de 15 secondes d'avance",
      earned: progress.fastestWinSecondsLeft > 15,
    },
    {
      id: 'champion',
      emoji: '🏆',
      title: 'Champion',
      description: 'Gagner les 6 manches d’une partie',
      earned: progress.perfectGame,
    },
    {
      id: 'all-words',
      emoji: '👑',
      title: 'Grand artiste',
      description: `Apprendre les ${totalWords} mots`,
      earned: totalWords > 0 && fr.length >= totalWords,
    },
  ];
}
