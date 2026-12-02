import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type GroupStat = { id: string; name: string; count: number; done: number; right: number }

export function GroupFilter({
  groups,
  selected,
  onChange,
  onPractice,
  onExam,
  onCards,
  resumeAt = {},
}: {
  groups: GroupStat[]
  selected: Set<string>
  onChange: (s: Set<string>) => void
  /** Ôn nhanh riêng một phần */
  onPractice?: (groupId: string) => void
  onExam?: (groupId: string) => void
  /** Ôn phần này bằng thẻ ghi nhớ */
  onCards?: (groupId: string) => void
  /** Phần đang làm dở: id nhóm → số thứ tự câu đang dừng */
  resumeAt?: Record<string, number>
}) {
  const toggle = (id: string) => {
    const n = new Set(selected)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    onChange(n)
  }
  const total = groups.filter((g) => selected.has(g.id)).reduce((a, g) => a + g.count, 0)
  const allOn = selected.size === groups.length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          Đã chọn <b>{selected.size}</b>/{groups.length} phần, tổng <b>{total}</b> câu
        </p>
        <button
          type="button"
          className="text-primary hover:underline"
          onClick={() => onChange(allOn ? new Set() : new Set(groups.map((g) => g.id)))}
        >
          {allOn ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
        </button>
      </div>
      <div className="stagger divide-y rounded-lg border">
        {groups.map((g, i) => {
          const on = selected.has(g.id)
          const pctDone = g.count ? (g.done / g.count) * 100 : 0
          const pctRight = g.count ? (g.right / g.count) * 100 : 0
          const finished = g.count > 0 && g.right === g.count
          return (
            <div
              key={g.id}
              className={cn('group flex flex-col gap-3 px-4 py-3 transition-colors duration-300 hover:bg-accent/30 @xl:flex-row @xl:items-center', !on && 'text-muted-foreground')}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <Checkbox checked={on} onCheckedChange={() => toggle(g.id)} className="mt-1 h-5 w-5" aria-label={`Chọn phần ${g.name}`} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-medium leading-snug">
                      <span className="text-muted-foreground">Phần {i + 1}.</span> {g.name}
                      {finished && <span className="ml-2 animate-bounce-in text-sm font-semibold text-success">✓ Đã thuộc</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {g.done}/{g.count}
                    </span>
                  </div>
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-muted" title={`Đã làm ${g.done}/${g.count}, đúng ${g.right}`}>
                    <div className="grow-x absolute inset-y-0 left-0 bg-primary/30" style={{ width: `${pctDone}%` }} />
                    <div className="grow-x absolute inset-y-0 left-0 bg-primary" style={{ width: `${pctRight}%` }} />
                  </div>
                </div>
              </label>
              {(onPractice || onExam) && (
                <div data-group-actions className="flex shrink-0 gap-2 pl-8 @xl:pl-0">
                  {onPractice && (
                    <Button size="sm" variant={resumeAt[g.id] || g.done < g.count ? 'default' : 'outline'} className={cn(resumeAt[g.id] && 'shine')} onClick={() => onPractice(g.id)}>
                      {resumeAt[g.id] ? `Làm tiếp câu ${resumeAt[g.id]}` : g.done === 0 ? 'Học phần này' : g.done < g.count ? 'Học tiếp' : 'Ôn lại'}
                    </Button>
                  )}
                  {onExam && (
                    <Button size="sm" variant="outline" onClick={() => onExam(g.id)}>
                      Thi
                    </Button>
                  )}
                  {onCards && (
                    <Button size="sm" variant="outline" onClick={() => onCards(g.id)} title="Ôn phần này bằng thẻ ghi nhớ">
                      Thẻ
                    </Button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
