import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Vùng cuộn có mép trên/dưới mờ dần khi còn nội dung bị khuất
 * (ý tưởng từ chanhdai.com/components/scroll-fade-effect).
 */
export function ScrollFade({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ top: false, bottom: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () =>
      setEdge({ top: el.scrollTop > 2, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 2 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [])

  const fade = 28
  const mask = `linear-gradient(to bottom, ${edge.top ? 'transparent' : 'black'} 0, black ${fade}px, black calc(100% - ${fade}px), ${edge.bottom ? 'transparent' : 'black'} 100%)`
  return (
    <div ref={ref} className={cn('overflow-y-auto', className)} style={{ WebkitMaskImage: mask, maskImage: mask }}>
      {children}
    </div>
  )
}
