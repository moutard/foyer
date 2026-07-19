import { useSyncExternalStore } from 'react';
import { getActiveBrand, subscribeBrand, type Brand } from './brand';

/** Subscribe to the active appearance (light / dark) without a page reload. */
export function useBrand(): Brand {
  return useSyncExternalStore(subscribeBrand, getActiveBrand, getActiveBrand);
}
