import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { throttle } from './throttle';

describe('throttle', () => {
  // Faux temps : on avance l'horloge à la main au lieu d'attendre réellement.
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const fn = vi.fn();
    return { fn, throttled: throttle(fn, 300, () => Date.now()) };
  };

  it('exécute immédiatement le premier appel', () => {
    const { fn, throttled } = setup();

    throttled('a');

    expect(fn).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('regroupe les appels rapprochés en un seul, avec les derniers arguments', () => {
    const { fn, throttled } = setup();

    throttled('a');
    vi.advanceTimersByTime(100);
    throttled('b');
    throttled('c');
    expect(fn).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith('c');
  });

  it('ne dépasse jamais un appel par intervalle', () => {
    const { fn, throttled } = setup();

    for (let t = 0; t < 1000; t += 10) {
      throttled(t);
      vi.advanceTimersByTime(10);
    }

    expect(fn.mock.calls.length).toBeLessThanOrEqual(Math.ceil(1000 / 300) + 1);
  });

  it("rappelle immédiatement après un temps calme d'au moins un intervalle", () => {
    const { fn, throttled } = setup();

    throttled('a');
    vi.advanceTimersByTime(500);
    throttled('b');

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("cancel() annule l'appel en attente", () => {
    const { fn, throttled } = setup();

    throttled('a');
    throttled('b');
    throttled.cancel();
    vi.advanceTimersByTime(1000);

    expect(fn).toHaveBeenCalledExactlyOnceWith('a');
  });
});
