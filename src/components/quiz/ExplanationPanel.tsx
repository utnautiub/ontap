import { Markdown } from '@/lib/markdown'
import { cn, LETTERS } from '@/lib/utils'

export function ExplanationPanel({
  correct,
  correctIndex,
  explanation,
  tip,
  source,
  showVerdict = true,
}: {
  correct?: boolean
  correctIndex: number
  explanation: string
  tip?: string
  source?: string
  showVerdict?: boolean
}) {
  return (
    <div className="space-y-4">
      <div className={cn('animate-fade-up border-l-4 py-1 pl-5', correct === false ? 'border-destructive' : correct ? 'border-success' : 'border-primary')}>
        {showVerdict && correct !== undefined && (
          <p className={cn('mb-2 text-lg font-bold', correct ? 'text-success' : 'text-destructive')}>
            {correct ? 'Đúng rồi!' : `Chưa đúng. Đáp án đúng là ${LETTERS[correctIndex] ?? '?'}.`}
          </p>
        )}
        {explanation ? (
          <Markdown text={explanation} className="text-base leading-relaxed" />
        ) : (
          !tip && <p className="text-muted-foreground">Câu này chưa có giải thích.</p>
        )}
        {source && <p className="mt-2 text-sm text-muted-foreground">Nguồn: {source}</p>}
      </div>
      {tip && (
        <div className="animate-fade-up rounded-lg bg-warning/10 px-5 py-3 [animation-delay:120ms]">
          <p className="text-sm font-bold uppercase tracking-wide text-warning">Mẹo ghi nhớ</p>
          <Markdown text={tip} className="mt-1 text-base leading-relaxed" />
        </div>
      )}
    </div>
  )
}
