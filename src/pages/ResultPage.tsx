import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { QuestionReview } from '@/components/quiz/QuestionReview'
import { BackLink, SubjectNotFound } from '@/pages/SubjectPage'
import { useStore } from '@/hooks/useStore'
import { useCountUp } from '@/hooks/useCountUp'
import { useSessionStarter } from '@/hooks/useSessionStarter'
import { confetti } from '@/lib/confetti'
import { getResult, getSettings, getSubject, saveSession } from '@/lib/storage'
import { createGroupExam, createGroupPractice, grade, isCorrectChoice, nextGroup, questionMap, restartSession } from '@/lib/quiz'
import type { Question } from '@/lib/types'
import { cn, formatDuration } from '@/lib/utils'

type Filter = 'all' | 'wrong' | 'blank' | 'correct'

const celebrated = new Set<string>()

function ScoreHeader({
  sessionId,
  title,
  correct,
  wrong,
  blank,
  base,
  duration,
  passPercent,
  isExam,
}: {
  sessionId: string
  title: string
  correct: number
  wrong: number
  blank: number
  base: number
  duration: number
  passPercent?: number
  isExam: boolean
}) {
  const pct = base ? Math.round((correct / base) * 100) : 0
  const shownCorrect = useCountUp(correct, 1000, 150)
  const shownPct = useCountUp(pct, 1000, 150)
  const pass = passPercent ?? 50
  const passed = pct >= pass
  // Chỉ hiện Đạt/Chưa đạt cho bài thi, hoặc khi file có quy định điểm đạt
  const showVerdict = isExam || passPercent !== undefined

  useEffect(() => {
    if (celebrated.has(sessionId)) return
    if (base > 0 && (pct >= 80 || (showVerdict && passed))) {
      const t = setTimeout(() => {
        celebrated.add(sessionId)
        confetti({ count: pct >= 90 ? 200 : 130 })
      }, 500)
      return () => clearTimeout(t)
    }
  }, [sessionId, base, pct, passed, showVerdict])

  return (
    <section className="space-y-5 border-b pb-8">
      <p className="animate-fade-up text-lg text-muted-foreground">{title}</p>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <h1 className="animate-bounce-in text-5xl font-bold tabular-nums sm:text-6xl">
          {shownCorrect}
          <span className="text-muted-foreground">/{base}</span>
        </h1>
        <p className={cn('text-2xl font-semibold tabular-nums', pct >= pass ? 'text-success' : 'text-destructive')}>{shownPct}% đúng</p>
        {showVerdict && (
          <span
            className={cn(
              'animate-bounce-in rounded-full px-4 py-1 text-lg font-bold [animation-delay:900ms]',
              passed ? 'bg-success text-success-foreground' : 'bg-destructive/10 text-destructive',
            )}
          >
            {passed ? 'Đạt' : 'Chưa đạt'}
          </span>
        )}
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('grow-x h-full rounded-full [animation-delay:150ms]', pct >= pass ? 'bg-success' : 'bg-destructive')}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showVerdict && <p className="text-sm text-muted-foreground">Mức đạt: từ {pass}% trở lên.</p>}
      <p className="text-lg">
        <span className="text-success">{correct} đúng</span> · <span className="text-destructive">{wrong} sai</span> · {blank} bỏ trống · làm trong{' '}
        {formatDuration(duration)}
      </p>
    </section>
  )
}

export default function ResultPage() {
  useStore()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const subject = getSubject(id)
  const result = getResult()
  const [filter, setFilter] = useState<Filter>('wrong')
  const map = useMemo(() => (subject ? questionMap(subject) : new Map<string, Question>()), [subject])
  const { start } = useSessionStarter()

  if (!subject) return <SubjectNotFound />
  if (!result || result.subjectId !== id) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-xl font-semibold">Chưa có kết quả</h1>
        <Button asChild className="mt-6">
          <Link to={`/s/${id}`}>Về trang môn học</Link>
        </Button>
      </div>
    )
  }

  const g = grade(result, subject)
  const isPractice = result.mode === 'practice'
  // Luyện tập: tính trên số câu đã làm; Thi: trên tổng số câu
  const base = isPractice ? g.correct + g.wrong : g.total
  const duration = ((result.finishedAt ?? Date.now()) - result.startedAt) / 1000

  const rows = result.items
    .map((it, i) => {
      const q = map.get(it.qid)
      const a = result.answers[i]
      const status: Exclude<Filter, 'all'> = a === undefined ? 'blank' : q && isCorrectChoice(it, q, a) ? 'correct' : 'wrong'
      return { it, i, q, a, status }
    })
    // Câu hỏi lại (do sai) không đưa vào phần xem lại để tránh trùng
    .filter((r) => r.q && !r.it.retry)
  const shown = rows.filter((r) => filter === 'all' || r.status === filter)
  const wrongOnly = rows.filter((r) => r.status === 'wrong' || (!isPractice && r.status === 'blank')).map((r) => r.it.qid)

  const retry = (qids?: string[]) => {
    saveSession(restartSession(result, qids))
    navigate(`/s/${id}/quiz`)
  }
  // Ôn theo phần: gợi ý phần tiếp theo
  const next = result.groupId ? nextGroup(subject, result.groupId) : null
  const startNext = () => {
    if (!next) return
    const st = getSettings()
    const s =
      result.mode === 'exam'
        ? createGroupExam(subject, next.id, { shuffleOptions: st.shuffleOptions })
        : createGroupPractice(subject, next.id, { order: st.practiceOrder, shuffleOptions: st.shuffleOptions })
    start(s)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <BackLink to={`/s/${id}`}>{subject.name}</BackLink>

      <ScoreHeader
        sessionId={result.id}
        title={result.title}
        correct={g.correct}
        wrong={g.wrong}
        blank={g.blank}
        base={base}
        duration={duration}
        passPercent={subject.meta.passPercent}
        isExam={!isPractice}
      />
      <div className="-mt-4 animate-fade-up space-y-5 [animation-delay:300ms]">
        <div className="flex flex-wrap gap-3 [&>*]:w-full @xl:[&>*]:w-auto">
          {next && (
            <Button size="lg" className="shine" onClick={startNext}>
              Học phần tiếp theo: {next.name}
            </Button>
          )}
          <Button size="lg" variant={next ? 'outline' : 'default'} onClick={() => retry()}>
            Làm lại bài này
          </Button>
          {wrongOnly.length > 0 && (
            <Button size="lg" variant="outline" onClick={() => retry(wrongOnly)}>
              Chỉ làm lại {wrongOnly.length} câu sai
            </Button>
          )}
        </div>
      </div>

      {g.byGroup.length > 1 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold">Theo từng nhóm</h2>
          <div className="stagger space-y-4">
            {g.byGroup.map((b) => {
              const p = Math.round((b.correct / b.total) * 100)
              return (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex justify-between gap-3">
                    <span>{b.name}</span>
                    <span className={cn('shrink-0 font-semibold tabular-nums', p < 50 && 'text-destructive')}>
                      {b.correct}/{b.total}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn('grow-x h-full rounded-full', p < 50 ? 'bg-destructive' : 'bg-success')} style={{ width: `${p}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Xem lại bài làm</h2>
          <Tabs className="w-full @xl:w-auto" value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList className="grid h-auto w-full grid-cols-4 @xl:inline-flex @xl:w-auto">
              <TabsTrigger className="px-1.5 text-[13px] @xl:px-3 @xl:text-sm" value="wrong">Sai ({g.wrong})</TabsTrigger>
              <TabsTrigger className="px-1.5 text-[13px] @xl:px-3 @xl:text-sm" value="blank">Bỏ trống ({g.blank})</TabsTrigger>
              <TabsTrigger className="px-1.5 text-[13px] @xl:px-3 @xl:text-sm" value="correct">Đúng ({g.correct})</TabsTrigger>
              <TabsTrigger className="px-1.5 text-[13px] @xl:px-3 @xl:text-sm" value="all">Tất cả</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div>
          {shown.length ? (
            <Accordion type="multiple">
              {shown.map(({ it, i, q, a, status }) => (
                <AccordionItem key={i} value={String(i)}>
                  <AccordionTrigger className="hover:no-underline">
                    <span className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          'grid h-6 w-7 shrink-0 place-items-center rounded text-xs font-semibold tabular-nums',
                          status === 'correct' && 'bg-success text-success-foreground',
                          status === 'wrong' && 'bg-destructive text-destructive-foreground',
                          status === 'blank' && 'bg-muted text-muted-foreground',
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="line-clamp-2 text-base font-normal">{q!.q}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <p className="mb-4 whitespace-pre-line text-lg font-semibold">{q!.q}</p>
                    <QuestionReview q={q!} order={it.order} chosen={a} showVerdict />
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Không có câu nào trong mục này.</p>
          )}
        </div>
      </section>
    </div>
  )
}
