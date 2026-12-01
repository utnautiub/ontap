import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

/** Đếm số tăng dần từ 0 đến target */
export function useCountUp(target: number, duration = 900, delay = 0) {
  const reduce = prefersReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)

  useEffect(() => {
    if (reduce) {
      setValue(target)
      return
    }
    let raf = 0
    let start = 0
    const timer = setTimeout(() => {
      const step = (t: number) => {
        if (!start) start = t
        const p = Math.min(1, (t - start) / duration)
        const eased = 1 - Math.pow(1 - p, 3)
        setValue(Math.round(target * eased))
        if (p < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [target, duration, delay, reduce])

  return value
}
