import { useSyncExternalStore } from 'react'
import { getVersion, subscribe } from '@/lib/storage'

/** Re-render khi dữ liệu trong localStorage thay đổi; đọc dữ liệu bằng các hàm trong lib/storage */
export function useStore() {
  return useSyncExternalStore(subscribe, getVersion)
}
