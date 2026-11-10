import { createContext, useContext } from 'react';
import type { Dispatch } from 'react';

import type { Progress, ProgressAction } from './progress';

export interface ProgressContextValue {
  readonly progress: Progress;
  readonly dispatch: Dispatch<ProgressAction>;
}

export const ProgressContext = createContext<ProgressContextValue | null>(null);

/** La progression de l'enfant, depuis n'importe quel écran placé sous <ProgressProvider>. */
export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress doit être utilisé dans un <ProgressProvider>');
  return context;
}
