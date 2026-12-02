import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayKey, type DayActivity } from '@/lib/storage'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const DAY_NAME = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']

/** Mức màu theo mục tiêu ngày: 0 = không học, 1 < ½ mục tiêu, 2 < mục tiêu, 3 < 2× mục tiêu, 4 ≥ 2× */
function level(n: number, goal: number) {
  if (!n) return 0
  if (n < goal / 2) return 1
  if (n < goal) return 2
  if (n < goal * 2) return 3
  return 4
}
// Bậc đậm dần của màu chủ đạo (tự đổi theo màu chủ đạo + sáng/tối)
const LEVEL_CLASS = ['bg-muted', 'bg-primary/20', 'bg-primary/40', 'bg-primary/70', 'bg-primary']

/**
 * Lịch hoạt động: mỗi cột 1 tuần (T2→CN), mỗi ô 1 ngày; màu mint đậm dần theo số câu đã làm.
 * Rê chuột / focus vào ô để xem chi tiết.
 */
export function ActivityHeatmap({ activity, goal }: { activity: Record<string, DayActivity>; goal: number }) {
  const [hover, setHover] = useState<{ key: string; label: string; x: number; y: number } | null>(null)
  // Số tuần tự co giãn cho vừa chiều ngang thẻ (8 → 53 tuần)
  const boxRef = useRef<HTMLDivElement>(null)
  const [weeks, setWeeks] = useState(17)
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const fit = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const cell = rem * 0.875 + 3
      const labels = rem * 1.6
      setWeeks(Math.max(8, Math.min(53, Math.floor((el.clientWidth - labels) / cell))))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { cols, months, totalN, activeDays } = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const dow = (today.getDay() + 6) % 7 // T2 = 0
    const start = new Date(today)
    start.setDate(today.getDate() - dow - (weeks - 1) * 7)
    const cols: { date: Date; key: string; a?: DayActivity; future: boolean }[][] = []
    const months: { col: number; label: string }[] = []
    let totalN = 0
    let activeDays = 0
    for (let w = 0; w < weeks; w++) {
      const col = []
      for (let d = 0; d < 7; d++) {
        const date = new Date(start)
        date.setDate(start.getDate() + w * 7 + d)
        const key = dayKey(date)
        const a = activity[key]
        const future = date > today
        if (a && !future) {
          totalN += a.n
          if (a.n) activeDays++
        }
        col.push({ date, key, a, future })
        if (d === 0 && (w === 0 || date.getDate() <= 7)) months.push({ col: w, label: `Th${date.getMonth() + 1}` })
      }
      cols.push(col)
    }
    return { cols, months, totalN, activeDays }
  }, [activity, weeks])

  return (
    <div ref={boxRef} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {weeks} tuần qua: <b className="text-foreground">{totalN}</b> câu trong <b className="text-foreground">{activeDays}</b> ngày học.
      </p>
      <div className="relative overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5">
          {/* Nhãn thứ */}
          <div className="grid grid-rows-[1rem_repeat(7,0.875rem)] gap-[3px] pr-1 text-[10px] leading-[0.875rem] text-muted-foreground">
            <span />
            {WEEKDAYS.map((d, i) => (
              <span key={d} className={i % 2 ? 'invisible' : ''}>
                {d}
              </span>
            ))}
          </div>
          <div className="relative">
            {/* Nhãn tháng */}
            <div className="relative h-4 text-[10px] text-muted-foreground">
              {months.map((m) => (
                <span key={m.col} className="absolute top-0" style={{ left: `calc(${m.col} * (0.875rem + 3px))` }}>
                  {m.label}
                </span>
              ))}
            </div>
            <div className="flex gap-[3px]" role="grid" aria-label="Lịch hoạt động học">
              {cols.map((col, w) => (
                <div key={w} className="grid grid-rows-7 gap-[3px]" role="row">
                  {col.map(({ date, key, a, future }) => {
                    const n = a?.n ?? 0
                    const label = `${DAY_NAME[date.getDay()]}, ${date.getDate()}/${date.getMonth() + 1}: ${
                      n ? `${n} câu, đúng ${Math.round(((a?.c ?? 0) / n) * 100)}%` : 'chưa học'
                    }`
                    return (
                      <div
                        key={key}
                        role="gridcell"
                        tabIndex={future ? -1 : 0}
                        aria-label={future ? undefined : label}
                        onMouseEnter={(e) => !future && setHover({ key, label, x: e.currentTarget.offsetLeft, y: e.currentTarget.offsetTop })}
                        onFocus={(e) => !future && setHover({ key, label, x: e.currentTarget.offsetLeft, y: e.currentTarget.offsetTop })}
                        onMouseLeave={() => setHover(null)}
                        onBlur={() => setHover(null)}
                        className={cn(
                          'h-3.5 w-3.5 rounded-[3px] outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring',
                          future ? 'border border-dashed border-border bg-transparent' : cn(LEVEL_CLASS[level(n, goal)], 'hover:scale-125'),
                          key === dayKey() && 'ring-2 ring-inset ring-foreground/50',
                          hover?.key === key && 'scale-125',
                        )}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
            {hover && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full animate-fade-down whitespace-nowrap rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                style={{ left: hover.x + 7, top: hover.y + 8 }}
              >
                {hover.label}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Ít
        {LEVEL_CLASS.map((c, i) => (
          <span key={i} className={cn('h-3 w-3 rounded-[3px]', c)} />
        ))}
        Nhiều <span className="ml-2">(mục tiêu {goal} câu/ngày)</span>
      </div>
    </div>
  )
}
