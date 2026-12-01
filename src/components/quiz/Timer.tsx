import { useEffect, useRef, useState } from 'react'
import { cn, formatDuration } from '@/lib/utils'

export function Timer({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)
  const cb = useRef(onExpire)
  cb.current = onExpire

  useEffect(() => {
    fired.current = false
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [deadline])

  const left = Math.max(0, Math.ceil((deadline - now) / 1000))
  useEffect(() => {
    if (left <= 0 && !fired.current) {
      fired.current = true
      cb.current()
    }
  }, [left])

  return (
    <div
      className={cn(
        'rounded-md border px-3 py-1 text-base tabular-nums',
        left <= 60 ? 'animate-soft-pulse border-destructive bg-destructive/10 font-semibold text-destructive' : left <= 300 ? 'border-warning font-semibold text-warning' : '',
      )}
      title="Thời gian còn lại"
    >
      Còn <b className="font-semibold">{formatDuration(left)}</b>
    </div>
  )
}
