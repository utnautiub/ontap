import { useEffect } from 'react'
import { getSettings } from '@/lib/storage'
import type { FontScale } from '@/lib/types'
import { useStore } from './useStore'

export const FONT_SCALE: Record<FontScale, number> = { sm: 0.9, md: 1, lg: 1.1, xl: 1.22 }

/** Áp các cài đặt hiển thị (cỡ chữ, giảm hiệu ứng) lên <html> */
export function useSettingsEffects() {
  useStore()
  const { fontScale, reduceMotion } = getSettings()
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--font-scale', String(FONT_SCALE[fontScale] ?? 1))
    root.classList.toggle('reduce-motion', reduceMotion)
  }, [fontScale, reduceMotion])
}
