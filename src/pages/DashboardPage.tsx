import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Pause, Play, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { OptionButton } from '@/components/quiz/OptionButton'
import { ActivityHeatmap } from '@/components/ActivityHeatmap'
import { ResumeList } from '@/components/ResumeList'
import { InstallCard } from '@/components/PwaUI'
import { useStore } from '@/hooks/useStore'
import { useCountUp } from '@/hooks/useCountUp'
import { useSessionStarter } from '@/hooks/useSessionStarter'
import { dayKey, getActivity, getProgress, getSettings, getSubject, listSubjects, recordAnswers } from '@/lib/storage'
import { buildInsights, pickQuickQuestion, streakDays, suggestNext, type Insight } from '@/lib/insights'
import { createGroupPractice, createListSession, createReviewSession, dueCardsOnly, dueCount, dueQuestions, masteredCount } from '@/lib/quiz'
import { feedbackCorrect, feedbackWrong } from '@/lib/feedback'
import { Markdown } from '@/lib/markdown'
import { cn } from '@/lib/utils'

const ROTATE_MS = 12000

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Chào buổi sáng'
  if (h < 14) return 'Chào buổi trưa'
  if (h < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

/** Vòng tiến độ mục tiêu hôm nay */
function GoalRing({ value, goal }: { value: number; goal: number }) {
  const shown = useCountUp(value, 900)
  const pct = Math.min(1, value / Math.max(1, goal))
  const r = 44
  const c = 2 * Math.PI * r
  const done = value >= goal
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-muted" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-out"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={cn('text-2xl font-bold tabular-nums', done && 'text-primary')}>{shown}</div>
          <div className="text-xs text-muted-foreground">/ {goal} câu</div>
        </div>
      </div>
    </div>
  )
}

function Tile({ label, value, suffix, sub }: { label: string; value: number; suffix?: string; sub?: string }) {
  const n = useCountUp(value)
  return (
    <div className="px-5 py-4">
      <div className="text-3xl font-bold tabular-nums">
        {n}
        {suffix}
      </div>
      <div className="mt-0.5 text-muted-foreground">{label}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

/** Thẻ "điều hay hay" tự đổi sau mỗi 12 giây; rê chuột để dừng */
function InsightCarousel({ items, onStudy }: { items: Insight[]; onStudy: (subjectId: string) => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [tick, setTick] = useState(0) // đổi key để chạy lại thanh thời gian
  const it = items[i % items.length]

  useEffect(() => {
    if (paused || items.length < 2) return
    const t = setTimeout(() => {
      setI((x) => x + 1)
      setTick((x) => x + 1)
    }, ROTATE_MS)
    return () => clearTimeout(t)
  }, [i, paused, items.length, tick])

  if (!it) return null
  const go = (d: number) => {
    setI((x) => (x + d + items.length) % items.length)
    setTick((x) => x + 1)
  }
  const tone =
    it.kind === 'mnemonic' || it.kind === 'tip'
      ? 'text-warning'
      : it.kind === 'mistake'
        ? 'text-destructive'
        : it.kind === 'milestone'
          ? 'text-primary'
          : 'text-primary'

  return (
    <Card className="relative overflow-hidden" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-live="polite">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className={cn('text-sm font-bold uppercase tracking-wide', tone)}>{it.label}</p>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => go(-1)} aria-label="Điều trước">
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Tiếp tục tự đổi' : 'Dừng tự đổi'}>
              {paused ? <Play /> : <Pause />}
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => go(1)} aria-label="Điều tiếp theo">
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div key={it.id + tick} className="mt-2 min-h-[6.5rem] animate-slide-in">
          <p className={cn('text-lg font-semibold leading-snug', it.kind === 'quote' && 'text-xl italic')}>{it.title}</p>
          <Markdown text={it.body} className="mt-2 leading-relaxed text-muted-foreground" />
          {it.subjectId && (
            <button type="button" onClick={() => onStudy(it.subjectId!)} className="mt-3 text-sm font-medium text-primary hover:underline">
              {it.kind === 'mistake' ? 'Ôn lại các câu hay sai →' : 'Mở môn này →'}
            </button>
          )}
        </div>
      </div>
      {/* Thanh thời gian tới thẻ kế tiếp */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-muted">
        <div
          key={`${i}-${tick}`}
          className="h-full bg-primary/60"
          style={{ transformOrigin: 'left', animation: `grow-x ${ROTATE_MS}ms linear both`, animationPlayState: paused ? 'paused' : 'running' }}
        />
      </div>
    </Card>
  )
}

/** Một câu hỏi ngẫu nhiên (ưu tiên câu đang sai) — làm ngay tại trang Tổng quan */
function QuickQuestion() {
  const [seed, setSeed] = useState(0)
  const pick = useMemo(() => pickQuickQuestion(), [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const [choice, setChoice] = useState<number | null>(null)
  if (!pick) return null
  const { q } = pick
  const answered = choice !== null
  const choose = (i: number) => {
    if (answered) return
    setChoice(i)
    const ok = i === q.answer
    recordAnswers(pick.subjectId, [{ qid: q.qid, correct: ok }])
    if (ok) feedbackCorrect()
    else feedbackWrong()
  }
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">Câu hỏi nhanh</p>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => {
            setChoice(null)
            setSeed((s) => s + 1)
          }}
        >
          <RefreshCw /> Câu khác
        </Button>
      </div>
      <div key={seed} className="animate-slide-in">
        <p className="mt-1 text-sm text-muted-foreground">
          {pick.subjectName} · {q.groupName}
        </p>
        <p className="mt-2 text-lg font-semibold leading-snug">{q.q}</p>
        <div className="mt-4 space-y-2">
          {q.opts.map((o, i) => (
            <OptionButton
              key={`${seed}-${i}`}
              index={i}
              text={o}
              state={!answered ? 'idle' : i === q.answer ? 'correct' : i === choice ? 'wrong' : 'dim'}
              onClick={() => choose(i)}
              disabled={answered}
              note={answered ? q.optionNotes?.[i] : undefined}
            />
          ))}
        </div>
        {answered && q.explanation && (
          <div className={cn('mt-4 animate-fade-up border-l-4 py-1 pl-4', choice === q.answer ? 'border-primary' : 'border-destructive')}>
            <p className={cn('font-bold', choice === q.answer ? 'text-success' : 'text-destructive')}>{choice === q.answer ? 'Đúng rồi!' : 'Chưa đúng.'}</p>
            <Markdown text={q.explanation.split(/\n{2,}/)[0]} className="mt-1 text-sm leading-relaxed" />
          </div>
        )}
      </div>
    </Card>
  )
}

/** Ôn tập ngắt quãng: các câu đến hạn ôn hôm nay, theo từng môn */
function DueReview({ onStart }: { onStart: (subjectId: string) => void }) {
  const rows = listSubjects()
    .map((s) => {
      const subj = getSubject(s.id)
      if (!subj) return null
      const p = getProgress(s.id)
      return { id: s.id, name: s.name, due: dueCount(subj, p), mastered: masteredCount(subj, p), total: s.count }
    })
    .filter((r): r is NonNullable<typeof r> => !!r)
  const totalDue = rows.reduce((a, r) => a + r.due, 0)
  const totalMastered = rows.reduce((a, r) => a + r.mastered, 0)
  const top = [...rows].sort((a, b) => b.due - a.due)[0]
  return (
    <Card className={cn('overflow-hidden', totalDue > 0 && 'border-primary/40')}>
      <div className="flex flex-col gap-4 p-5 @xl:flex-row @xl:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Ôn hôm nay</p>
          {totalDue > 0 ? (
            <>
              <p className="mt-1 text-2xl font-bold">
                {totalDue} câu đến hạn ôn lại
              </p>
              <p className="text-muted-foreground">Ôn đúng lúc sắp quên giúp nhớ lâu nhất. Câu làm đúng sẽ được hẹn ôn xa dần: 1 → 3 → 7 → 14 → 30 ngày.</p>
            </>
          ) : (
            <>
              <p className="mt-1 text-2xl font-bold">Không có câu nào đến hạn</p>
              <p className="text-muted-foreground">Học thêm phần mới ở bên dưới — câu bạn làm hôm nay sẽ được nhắc ôn lại đúng lúc.</p>
            </>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            Đã thuộc chắc <b className="text-foreground">{totalMastered}</b> câu (đúng qua nhiều lần ôn).
          </p>
        </div>
        {totalDue > 0 && top && (
          <Button size="lg" className="shine shrink-0" onClick={() => onStart(top.id)}>
            Ôn {top.due} câu{rows.filter((r) => r.due).length > 1 ? ` · ${top.name}` : ''}
          </Button>
        )}
      </div>
      {rows.filter((r) => r.due).length > 1 && (
        <ul className="divide-y border-t">
          {rows
            .filter((r) => r.due)
            .map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5 sm:px-6">
                <span className="truncate">{r.name}</span>
                <Button size="sm" variant="outline" onClick={() => onStart(r.id)}>
                  Ôn {r.due} câu
                </Button>
              </li>
            ))}
        </ul>
      )}
    </Card>
  )
}

export default function DashboardPage() {
  useStore()
  const navigate = useNavigate()
  const { start, dialog } = useSessionStarter()
  const subjects = listSubjects()
  const settings = getSettings()
  const activity = getActivity()
  const today = activity[dayKey()]?.n ?? 0
  const streak = streakDays(activity)

  // Thống kê 7 ngày
  const week = useMemo(() => {
    let n = 0,
      c = 0
    const d = new Date()
    for (let i = 0; i < 7; i++) {
      const a = activity[dayKey(d)]
      if (a) {
        n += a.n
        c += a.c
      }
      d.setDate(d.getDate() - 1)
    }
    return { n, acc: n ? Math.round((c / n) * 100) : 0 }
  }, [activity])

  // Nội dung xoay vòng: dựng một lần mỗi khi số môn thay đổi
  const insights = useMemo(() => buildInsights(), [subjects.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = suggestNext()

  const studySubject = (subjectId: string) => {
    const subj = getSubject(subjectId)
    const wrong = subj ? subj.questions.filter((q) => getProgress(subjectId).stats[q.qid]?.last === 'w').map((q) => q.qid) : []
    if (subj && wrong.length) start(createListSession(subj, wrong, 'Ôn câu sai', settings.shuffleOptions))
    else navigate(`/s/${subjectId}`)
  }

  const goalDone = today >= settings.dailyGoal

  return (
    <div className="space-y-8">
      <section className="animate-fade-up">
        <p className="text-muted-foreground">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
          {greeting()}, <span className="text-mint-flow">bạn học</span>!
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          {!subjects.length
            ? 'Bắt đầu bằng cách nạp file đề cho môn học đầu tiên.'
            : goalDone
              ? 'Bạn đã hoàn thành mục tiêu hôm nay. Tuyệt vời!'
              : today
                ? `Còn ${settings.dailyGoal - today} câu nữa là đạt mục tiêu hôm nay.`
                : streak
                  ? `Bạn đang có chuỗi ${streak} ngày học liên tiếp — đừng để đứt nhé!`
                  : 'Hôm nay ôn vài câu nhé.'}
        </p>
      </section>

      <ResumeList />
      <InstallCard />

      {!subjects.length ? (
        <Card className="p-6 sm:p-8">
          <h2 className="text-2xl font-bold">3 bước để bắt đầu</h2>
          <ol className="stagger mt-4 space-y-3 text-lg">
            <li>
              <b className="text-primary">1.</b> Chuẩn bị file đề (.ts, .js hoặc .json) — xem{' '}
              <Link to="/guide" className="text-primary underline underline-offset-4">
                định dạng file
              </Link>
              .
            </li>
            <li>
              <b className="text-primary">2.</b> Nạp file ở trang Môn học. Mỗi file là một môn.
            </li>
            <li>
              <b className="text-primary">3.</b> Chọn một phần trong menu bên trái để luyện ngay.
            </li>
          </ol>
          <Button size="lg" className="shine mt-6" onClick={() => navigate('/subjects', { state: { pick: Date.now() } })}>
            Nạp môn học đầu tiên
          </Button>
        </Card>
      ) : (
        <>
          <DueReview
            onStart={(sid) => {
              const subj = getSubject(sid)
              if (!subj) return
              const p = getProgress(sid)
              // Chỉ có thẻ đến hạn → ôn bằng chế độ thẻ; có câu trắc nghiệm đến hạn → lượt ôn trắc nghiệm
              if (dueQuestions(subj, p).length === 0 && dueCardsOnly(subj, p) > 0) navigate(`/s/${sid}/cards?scope=due`)
              else start(createReviewSession(subj, p, settings.shuffleOptions), 'Không có câu nào đến hạn ôn.')
            }}
          />

          <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] [&>*]:min-w-0">
            <Card className="flex items-center gap-5 p-5">
              <GoalRing value={today} goal={settings.dailyGoal} />
              <div className="min-w-0">
                <p className="text-lg font-semibold">Mục tiêu hôm nay</p>
                <p className="text-muted-foreground">{goalDone ? 'Đã hoàn thành!' : `${settings.dailyGoal} câu mỗi ngày`}</p>
                <Link to="/settings" className="text-sm text-primary hover:underline">
                  Đổi mục tiêu
                </Link>
              </div>
            </Card>
            <Card className="stagger grid grid-cols-3 gap-px overflow-hidden bg-border [&>*]:flex [&>*]:flex-col [&>*]:justify-center [&>*]:bg-card">
              <Tile label="ngày liên tiếp" value={streak} />
              <Tile label="câu trong 7 ngày" value={week.n} />
              <Tile label="đúng (7 ngày)" value={week.acc} suffix="%" />
            </Card>
          </div>

          <InsightCarousel items={insights} onStudy={studySubject} />

          <div className="grid items-start gap-5 @3xl:grid-cols-2 [&>*]:min-w-0">
            <div className="space-y-5">
              {next && (
                <Card className="p-5 sm:p-6">
                  <p className="text-sm font-bold uppercase tracking-wide text-primary">Nên học tiếp</p>
                  <p className="mt-2 text-lg font-semibold">{next.groupName}</p>
                  <p className="text-muted-foreground">
                    {next.subjectName} · {next.reason}
                  </p>
                  <Button
                    className="shine mt-4"
                    onClick={() => {
                      const subj = getSubject(next.subjectId)
                      if (subj) start(createGroupPractice(subj, next.groupId, { order: settings.practiceOrder, shuffleOptions: settings.shuffleOptions }))
                    }}
                  >
                    Học phần này
                  </Button>
                </Card>
              )}
              <QuickQuestion />
            </div>

            <div className="space-y-5">
              <Card className="p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-bold uppercase tracking-wide text-primary">Tiến độ các môn</p>
                  <Link to="/subjects" className="text-sm text-muted-foreground hover:text-foreground">
                    Tất cả →
                  </Link>
                </div>
                <ul className="stagger mt-3 divide-y">
                  {subjects.slice(0, 8).map((s) => {
                    const stats = Object.values(getProgress(s.id).stats)
                    const done = Math.min(s.count, stats.length)
                    const right = stats.filter((x) => x.last === 'c').length
                    return (
                      <li key={s.id} className="py-3">
                        <Link to={`/s/${s.id}`} className="group block">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="truncate font-medium group-hover:text-primary" title={s.name}>
                              {s.name}
                            </span>
                            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                              {done}/{s.count}
                            </span>
                          </div>
                          <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" title={`Đã làm ${done}, đang đúng ${right}`}>
                            <div className="grow-x absolute inset-y-0 left-0 bg-primary/30" style={{ width: `${(done / Math.max(1, s.count)) * 100}%` }} />
                            <div className="grow-x absolute inset-y-0 left-0 bg-primary" style={{ width: `${(right / Math.max(1, s.count)) * 100}%` }} />
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">Phần đậm: câu đang trả lời đúng · phần nhạt: câu đã làm.</p>
              </Card>
            <Card className="p-5 sm:p-6">
              <p className="mb-3 text-sm font-bold uppercase tracking-wide text-primary">Lịch học của bạn</p>
              <ActivityHeatmap activity={activity} goal={settings.dailyGoal} />
            </Card>
            </div>
          </div>

        </>
      )}
      {!subjects.length && <InsightCarousel items={insights} onStudy={studySubject} />}
      {dialog}
    </div>
  )
}
