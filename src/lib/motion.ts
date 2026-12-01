import { getSettings } from './storage'

/** Giảm chuyển động: theo hệ điều hành HOẶC theo cài đặt trong web */
export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!getSettings().reduceMotion
}
