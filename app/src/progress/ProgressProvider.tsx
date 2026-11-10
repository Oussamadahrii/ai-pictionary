import { Preferences } from '@capacitor/preferences';
import { useEffect, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';

import { EMPTY_PROGRESS, parseProgress, progressReducer } from './progress';
import { ProgressContext } from './progressContext';

const STORAGE_KEY = 'progress';

/**
 * Partage la progression avec tous les écrans (Context React) et la sauvegarde sur l'appareil.
 *
 * Capacitor Preferences utilise le stockage natif sur Android (que le système ne vide pas comme
 * le stockage d'une WebView) et localStorage sur le web : le même code marche partout.
 */
export const ProgressProvider: React.FC<{ readonly children: ReactNode }> = ({ children }) => {
  const [progress, dispatch] = useReducer(progressReducer, EMPTY_PROGRESS);
  // On n'écrit rien tant que la sauvegarde n'est pas relue : sinon l'état vide du démarrage
  // écraserait la progression de l'enfant.
  const loaded = useRef(false);

  useEffect(() => {
    let active = true;
    Preferences.get({ key: STORAGE_KEY })
      .then(({ value }) => {
        if (!active) return;
        loaded.current = true;
        if (value !== null) dispatch({ type: 'loaded', progress: parseProgress(JSON.parse(value)) });
      })
      .catch(() => {
        loaded.current = true; // sauvegarde illisible : on repart de zéro
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loaded.current) void Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(progress) });
  }, [progress]);

  return <ProgressContext.Provider value={{ progress, dispatch }}>{children}</ProgressContext.Provider>;
};
