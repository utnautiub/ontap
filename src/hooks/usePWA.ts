import { useSyncExternalStore } from 'react'
import { pwa } from '@/lib/pwa'

export function usePWA() {
  return useSyncExternalStore(pwa.subscribe, pwa.get)
}
