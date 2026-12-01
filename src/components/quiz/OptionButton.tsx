import { X } from 'lucide-react'
import { cn, LETTERS } from '@/lib/utils'

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim'

function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" className="mt-1.5 h-5 w-5 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray={24} className="animate-check-draw" />
    </svg>
  )
}

export function OptionButton({
  index,
  text,
  state,
  onClick,
  disabled,
  note,
  animate = true,
}: {
  index: number
  text: string
  state: OptionState
  onClick?: () => void
  disabled?: boolean
  /** Giải thích riêng cho phương án này (hiện sau khi trả lời) */
  note?: string
  animate?: boolean
}) {
  const interactive = !!onClick && !disabled
  return (
    <button
      type="button"
      data-option={index}
      onClick={onClick}
      disabled={!interactive}
      className={cn(
        'group flex w-full items-start gap-4 rounded-lg border-2 bg-card px-4 py-3.5 text-left text-lg leading-relaxed transition-[border-color,background-color,color,transform,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-default',
        interactive && 'hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-[0_4px_14px_-6px_hsl(var(--primary)/0.35)]',
        state === 'idle' && 'border-border',
        state === 'selected' && 'border-primary bg-accent',
        state === 'correct' && 'border-primary bg-accent',
        state === 'wrong' && 'border-destructive bg-destructive/10',
        state === 'dim' && 'border-border text-muted-foreground',
        animate && state === 'correct' && 'animate-pop',
        animate && state === 'wrong' && 'animate-shake',
        animate && state === 'selected' && 'animate-pop',
      )}
    >
      <span
        className={cn(
          'mt-px grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 text-base font-bold transition-colors duration-200',
          (state === 'idle' || state === 'dim') && 'border-border text-muted-foreground group-hover:border-primary/60 group-hover:text-primary',
          (state === 'selected' || state === 'correct') && 'border-primary bg-primary text-primary-foreground',
          state === 'wrong' && 'border-destructive bg-destructive text-destructive-foreground',
        )}
      >
        {LETTERS[index]}
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className="whitespace-pre-line">{text}</span>
        {note && (
          <span
            className={cn(
              'mt-1.5 block animate-fade-down text-base leading-snug',
              state === 'correct' ? 'text-primary' : state === 'wrong' ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {note}
          </span>
        )}
      </span>
      {state === 'correct' && <CheckMark />}
      {state === 'wrong' && <X className="mt-1.5 h-5 w-5 shrink-0 animate-bounce-in text-destructive" strokeWidth={3} />}
    </button>
  )
}
