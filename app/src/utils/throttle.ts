/**
 * Limite la fréquence d'appel d'une fonction : au plus une fois par `interval` ms.
 *
 * Le premier appel part tout de suite ; les appels suivants trop rapprochés sont regroupés en un
 * seul appel différé, avec les derniers arguments reçus. Ainsi la prédiction suit le dessin
 * toutes les ~300 ms, et le tout dernier trait est toujours pris en compte.
 */
export interface Throttled<Args extends unknown[]> {
  (...args: Args): void;
  /** Annule l'appel différé en attente (au démontage du composant, ou quand on efface). */
  cancel(): void;
}

export function throttle<Args extends unknown[]>(
  fn: (...args: Args) => void,
  interval: number,
  now: () => number = () => performance.now(),
): Throttled<Args> {
  let lastCall = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingArgs: Args | null = null;

  const run = () => {
    timer = null;
    lastCall = now();
    const args = pendingArgs!;
    pendingArgs = null;
    fn(...args);
  };

  const throttled = (...args: Args) => {
    pendingArgs = args;
    if (timer !== null) return; // un appel est déjà programmé : il prendra ces arguments
    const wait = lastCall + interval - now();
    if (wait <= 0) run();
    else timer = setTimeout(run, wait);
  };

  throttled.cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingArgs = null;
  };

  return throttled;
}
