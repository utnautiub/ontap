import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { getSettings, saveSettings } from '@/lib/storage'
import { runThemeTransition, supportsViewTransition } from '@/lib/themeTransition'
import { useStore } from './useStore'

const mq = () => window.matchMedia('(prefers-color-scheme: dark)')

function subscribeSystem(cb: () => void) {
  const m = mq()
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

export function useTheme() {
  useStore()
  const systemDark = useSyncExternalStore(subscribeSystem, () => mq().matches)
  const theme: 'light' | 'dark' = getSettings().theme ?? (systemDark ? 'dark' : 'light')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    const root = document.documentElement

    // Đổi màu tức thì cho mọi phần tử: tắt transition riêng của nút/viền/chữ trong lúc đổi,
    // nếu không bên trong vùng quét chúng tự chuyển màu chậm hơn nền → nhìn như bị khựng.
    const apply = () => {
      root.classList.add('theme-switching')
      root.classList.toggle('dark', next === 'dark')
      flushSync(() => saveSettings({ theme: next }))
      void root.offsetHeight
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
    }

    if (supportsViewTransition()) {
      runThemeTransition(apply)
    } else {
      // Trình duyệt chưa hỗ trợ View Transitions: chuyển màu mượt bằng CSS transition
      root.classList.add('theme-fade')
      root.classList.toggle('dark', next === 'dark')
      saveSettings({ theme: next })
      window.setTimeout(() => root.classList.remove('theme-fade'), 450)
    }
  }, [theme])

  return { theme, toggle }
}
