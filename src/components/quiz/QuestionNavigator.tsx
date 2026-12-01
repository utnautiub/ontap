import { cn } from '@/lib/utils'

export type NavStatus = 'blank' | 'answered' | 'correct' | 'wrong'

export function QuestionNavigator({
  statuses,
  marked,
  current,
  onJump,
}: {
  statuses: NavStatus[]
  marked: boolean[]
  current: number
  onJump: (i: number) => void
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-2">
        {statuses.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onJump(i)}
            className={cn(
              'relative h-10 rounded-md border text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              s === 'blank' && 'bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground',
              s === 'answered' && 'border-primary/40 bg-accent text-accent-foreground',
              s === 'answered' && 'animate-pop',
              s === 'correct' && 'animate-pop border-primary bg-primary text-primary-foreground',
              s === 'wrong' && 'animate-shake border-destructive bg-destructive text-destructive-foreground',
              i === current && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
            )}
            aria-label={`Câu ${i + 1}`}
            aria-current={i === current}
          >
            {i + 1}
            {marked[i] && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-bounce-in rounded-full bg-warning ring-2 ring-background" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function NavLegend({ mode }: { mode: 'practice' | 'exam' }) {
  const Item = ({ cls, label }: { cls: string; label: string }) => (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-3 w-3 rounded-sm border', cls)} />
      {label}
    </span>
  )
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
      {mode === 'practice' ? (
        <>
          <Item cls="border-primary bg-primary" label="Đúng" />
          <Item cls="border-destructive bg-destructive" label="Sai" />
        </>
      ) : (
        <Item cls="border-primary/40 bg-accent" label="Đã chọn" />
      )}
      <Item cls="bg-background" label="Chưa làm" />
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-warning" />
        Đánh dấu
      </span>
    </div>
  )
}
