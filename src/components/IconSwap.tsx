import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Đổi qua lại giữa 2 icon: icon cũ xoay + thu nhỏ + mờ đi, icon mới xoay vào
 * (ý tưởng từ chanhdai.com/components/icon-swap).
 */
export function IconSwap({ on, a, b, className }: { on: boolean; a: ReactNode; b: ReactNode; className?: string }) {
  const base = 'absolute inset-0 grid place-items-center transition-all duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)]'
  return (
    <span className={cn('relative inline-block h-5 w-5', className)}>
      <span className={cn(base, on ? 'rotate-90 scale-50 opacity-0 blur-[3px]' : 'rotate-0 scale-100 opacity-100 blur-0')}>{a}</span>
      <span className={cn(base, on ? 'rotate-0 scale-100 opacity-100 blur-0' : '-rotate-90 scale-50 opacity-0 blur-[3px]')}>{b}</span>
    </span>
  )
}
