import { OptionButton, type OptionState } from './OptionButton'
import { ExplanationPanel } from './ExplanationPanel'
import { remapExplanation } from '@/lib/quiz'
import type { Question } from '@/lib/types'
import { Markdown } from '@/lib/markdown'

/** Hiển thị một câu ở chế độ xem lại: đáp án đúng, lựa chọn của người làm, giải thích */
export function QuestionReview({
  q,
  order,
  chosen,
  showVerdict = false,
}: {
  q: Question
  order?: number[]
  chosen?: number
  showVerdict?: boolean
}) {
  if (q.kind === 'card') {
    return (
      <div className="space-y-3">
        {q.image && <img src={q.image} alt="" className="max-h-80 rounded-lg border object-contain" loading="lazy" />}
        <div className="rounded-lg border-2 border-primary/40 bg-accent/40 px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Mặt sau</p>
          <Markdown text={q.back || '—'} className="mt-1 text-lg font-medium" />
        </div>
        {(q.explanation || q.tip) && <ExplanationPanel correctIndex={-1} explanation={q.explanation} tip={q.tip} source={q.source} showVerdict={false} />}
      </div>
    )
  }
  const ord = order ?? q.opts.map((_, i) => i)
  const correctDisp = ord.indexOf(q.answer)
  return (
    <div className="space-y-3">
      {q.image && <img src={q.image} alt="" className="max-h-80 rounded-lg border object-contain" loading="lazy" />}
      <div className="space-y-2">
        {ord.map((orig, d) => {
          let state: OptionState = 'dim'
          if (d === correctDisp) state = 'correct'
          else if (d === chosen) state = 'wrong'
          return <OptionButton key={d} index={d} text={q.opts[orig]} state={state} note={q.optionNotes?.[orig]} animate={false} />
        })}
      </div>
      <ExplanationPanel
        correct={chosen === undefined ? undefined : chosen === correctDisp}
        correctIndex={correctDisp}
        explanation={remapExplanation(q.explanation, ord)}
        tip={q.tip ? remapExplanation(q.tip, ord) : undefined}
        source={q.source}
        showVerdict={showVerdict}
      />
    </div>
  )
}
