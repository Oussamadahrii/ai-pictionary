import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Label } from './labels';
import { NO_GUESS, createLiveGuesser } from './liveGuesser';
import type { LiveGuesses, Predictor } from './liveGuesser';
import type { Stroke } from './preprocess';

const LABELS: Label[] = [
  { index: 0, id: 'cat', en: 'cat', fr: 'chat', article: 'un' },
  { index: 1, id: 'sun', en: 'sun', fr: 'soleil', article: 'un' },
];
const STROKES: Stroke[] = [
  [
    { x: 0, y: 0 },
    { x: 50, y: 50 },
  ],
];

/** Faux modèle : chaque appel renvoie une promesse qu'on résout à la main, dans l'ordre voulu. */
function fakePredictor() {
  const pending: ((probabilities: Float32Array) => void)[] = [];
  const predictor: Predictor = {
    labels: LABELS,
    predict: vi.fn(() => new Promise<Float32Array>((resolve) => pending.push(resolve))),
  };
  const answer = async (call: number, probabilities: number[]) => {
    pending[call](Float32Array.from(probabilities));
    await Promise.resolve(); // laisse le .then() du guesser s'exécuter
  };
  return { predictor, answer };
}

describe('createLiveGuesser', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("publie le top-3 et la phrase de l'IA après une prédiction", async () => {
    const { predictor, answer } = fakePredictor();
    const published: LiveGuesses[] = [];
    const guesser = createLiveGuesser(predictor, (live) => published.push(live));

    guesser.update(STROKES);
    await answer(0, [0.1, 0.9]);

    expect(published).toHaveLength(1);
    expect(published[0].guesses[0].label.id).toBe('sun');
    expect(published[0].speech).toBe("Je sais\u00A0! C'est un soleil\u00A0!");
  });

  it('envoie au modèle une image 28×28 prétraitée', () => {
    const { predictor } = fakePredictor();

    createLiveGuesser(predictor, () => undefined).update(STROKES);

    const image = vi.mocked(predictor.predict).mock.calls[0][0];
    expect(image).toHaveLength(28 * 28);
    expect(Math.max(...image)).toBeGreaterThan(0);
  });

  it('limite les prédictions pendant le dessin', () => {
    const { predictor } = fakePredictor();
    const guesser = createLiveGuesser(predictor, () => undefined, 300);

    for (let i = 0; i < 10; i++) guesser.update(STROKES);
    expect(predictor.predict).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(300);
    expect(predictor.predict).toHaveBeenCalledTimes(2);
  });

  it('ignore une réponse arrivée après une prédiction plus récente', async () => {
    const { predictor, answer } = fakePredictor();
    const published: LiveGuesses[] = [];
    const guesser = createLiveGuesser(predictor, (live) => published.push(live), 300);

    guesser.update(STROKES);
    vi.advanceTimersByTime(300);
    guesser.update(STROKES); // 2e prédiction lancée avant la réponse à la 1re
    await answer(1, [0.9, 0.1]);
    await answer(0, [0.1, 0.9]); // réponse périmée

    expect(published.map((live) => live.guesses[0].label.id)).toEqual(['cat']);
  });

  it('oublie tout quand on efface le dessin, y compris une réponse en cours', async () => {
    const { predictor, answer } = fakePredictor();
    const published: LiveGuesses[] = [];
    const guesser = createLiveGuesser(predictor, (live) => published.push(live));

    guesser.update(STROKES);
    guesser.update([]);
    await answer(0, [0.1, 0.9]);

    expect(published).toEqual([NO_GUESS]);
  });

  it('se corrige quand elle change d’avis entre deux prédictions', async () => {
    const { predictor, answer } = fakePredictor();
    const published: LiveGuesses[] = [];
    const guesser = createLiveGuesser(predictor, (live) => published.push(live), 300);

    guesser.update(STROKES);
    await answer(0, [0.9, 0.1]);
    vi.advanceTimersByTime(300);
    guesser.update(STROKES);
    await answer(1, [0.1, 0.9]);

    expect(published[1].speech).toBe("Non, attends… c'est un soleil\u00A0!");
  });

  it('ne publie plus rien après dispose()', async () => {
    const { predictor, answer } = fakePredictor();
    const publish = vi.fn();
    const guesser = createLiveGuesser(predictor, publish);

    guesser.update(STROKES);
    guesser.dispose();
    await answer(0, [0.1, 0.9]);

    expect(publish).not.toHaveBeenCalled();
  });
});
