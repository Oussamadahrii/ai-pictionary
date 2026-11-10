import { useEffect, useRef, useState } from 'react';

import { NO_GUESS, createLiveGuesser } from '../ml/liveGuesser';
import type { LiveGuesser, LiveGuesses, Predictor } from '../ml/liveGuesser';
import type { Stroke } from '../ml/preprocess';

/** Branche l'IA qui devine en direct (src/ml/liveGuesser.ts) sur le dessin en cours. */
export function useLiveGuesses(strokes: readonly Stroke[], predictor: Predictor | null): LiveGuesses {
  const [live, setLive] = useState<LiveGuesses>(NO_GUESS);
  const guesser = useRef<LiveGuesser | null>(null);

  useEffect(() => {
    if (!predictor) return;
    const current = createLiveGuesser(predictor, setLive);
    guesser.current = current;
    return () => {
      current.dispose();
      guesser.current = null;
    };
  }, [predictor]);

  useEffect(() => {
    guesser.current?.update(strokes);
  }, [strokes, predictor]);

  // Dessin vide : l'IA attend, même avant que l'effacement ait été transmis au guesser.
  return strokes.length === 0 ? NO_GUESS : live;
}
