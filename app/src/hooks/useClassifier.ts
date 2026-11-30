import { useEffect, useState } from 'react';

import type { Classifier } from '../ml/classifier';
import { getClassifier } from '../ml/getClassifier';

export type ClassifierState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly classifier: Classifier }
  | { readonly status: 'error'; readonly message: string };

/** Charge le modèle au montage de l'écran (une seule fois pour toute l'app). */
export function useClassifier(): ClassifierState {
  const [state, setState] = useState<ClassifierState>({ status: 'loading' });

  useEffect(() => {
    // Si l'écran disparaît avant la fin du chargement, on n'écrit plus dans son état.
    let active = true;
    getClassifier().then(
      (classifier) => active && setState({ status: 'ready', classifier }),
      (error: unknown) =>
        active && setState({ status: 'error', message: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      active = false;
    };
  }, []);

  return state;
}
