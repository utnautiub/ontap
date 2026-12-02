/*
 * PWA: đăng ký service worker, báo khi có bản cập nhật, và nút "Cài ứng dụng".
 *  - Chrome/Edge/Android: dùng sự kiện beforeinstallprompt để hiện hộp cài đặt.
 *  - iPhone/iPad (Safari): không có hộp cài tự động → hướng dẫn "Chia sẻ → Thêm vào MH chính".
 */
import { registerSW } from 'virtual:pwa-register'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

type PwaState = {
  canInstall: boolean
  installed: boolean
  ios: boolean
  needRefresh: boolean
  offlineReady: boolean
}

let deferred: BeforeInstallPromptEvent | null = null
let state: PwaState = {
  canInstall: false,
  installed: false,
  ios: false,
  needRefresh: false,
  offlineReady: false,
}
const listeners = new Set<() => void>()
const set = (patch: Partial<PwaState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
let updateSW: ((reload?: boolean) => Promise<void>) | null = null

export const pwa = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
  get: () => state,
  async install() {
    if (!deferred) return false
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    deferred = null
    set({ canInstall: false, installed: outcome === 'accepted' })
    return outcome === 'accepted'
  },
  /** Tải bản mới và mở lại trang */
  update() {
    updateSW?.(true)
  },
  dismissUpdate() {
    set({ needRefresh: false })
  },
}

export function initPWA() {
  if (typeof window === 'undefined') return
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  set({ installed: standalone, ios })

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    set({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    set({ canInstall: false, installed: true })
  })

  // Service worker chỉ có ở bản build (không chạy khi npm run dev)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    updateSW = registerSW({
      onNeedRefresh: () => set({ needRefresh: true }),
      onOfflineReady: () => set({ offlineReady: true }),
    })
  }
}
