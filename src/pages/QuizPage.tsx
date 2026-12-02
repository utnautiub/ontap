import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, LayoutGrid, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { OptionButton, type OptionState } from '@/components/quiz/OptionButton'
import { ExplanationPanel } from '@/components/quiz/ExplanationPanel'
import { NavLegend, QuestionNavigator, type NavStatus } from '@/components/quiz/QuestionNavigator'
import { Timer } from '@/components/quiz/Timer'
import { SubjectNotFound } from '@/pages/SubjectPage'
import { useStore } from '@/hooks/useStore'
import {
  addExamRecord,
  getProgress,
  getSession,
  getSubject,
  getSettings,
  listSessions,
  recordAnswers,
  saveResult,
  saveSession,
  toggleMark,
} from '@/lib/storage'
import { correctDisplayIndex, grade, isCorrectChoice, questionMap, remapExplanation, restartSession, shuffle } from '@/lib/quiz'
import type { Question, Session } from '@/lib/types'
import { cn, DIFFICULTY } from '@/lib/utils'
import { confetti } from '@/lib/confetti'
import { feedbackCorrect, feedbackStreak, feedbackTick, feedbackWrong } from '@/lib/feedback'
import { ScrollFade } from '@/components/ScrollFade'

/** Bắt đầu lượt mới (kể cả cùng trang) thì dựng lại toàn bộ trạng thái: chuỗi đúng, gợi ý... */
export default function QuizPage() {
  useStore()
  const { id = '' } = useParams()
  const cur = getSession()
  // Bài đang mở thuộc môn khác → tự mở bài dở gần nhất của môn này (nếu có)
  useEffect(() => {
    if (cur?.subjectId === id) return
    const mine = listSessions().find((s) => s.subjectId === id)
    if (mine) saveSession(mine)
  }, [cur?.subjectId, id])
  return <QuizPageInner key={cur?.id ?? 'none'} />
}

function QuizPageInner() {
  useStore()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const subject = getSubject(id)
  const session = getSession()
  const progress = getProgress(id)
  const settings = getSettings()
  const map = useMemo(() => (subject ? questionMap(subject) : new Map<string, Question>()), [subject])
  const [navOpen, setNavOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [restartOpen, setRestartOpen] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)
  const [hintFor, setHintFor] = useState<number | null>(null)
  const [expFor, setExpFor] = useState<number | null>(null)
  const [autoNextIn, setAutoNextIn] = useState<number | null>(null)
  const [streak, setStreak] = useState(0)
  const prevIdx = useRef<number | null>(null)
  const dir = useRef<'next' | 'prev'>('next')

  const active = session && session.subjectId === id ? session : null

  const update = useCallback((patch: Partial<Session>) => {
    const cur = getSession()
    if (cur) saveSession({ ...cur, ...patch })
  }, [])

  const finish = useCallback(
    (auto = false) => {
      const cur = getSession()
      const subj = getSubject(id)
      if (!cur || !subj) return
      const finishedAt = Date.now()
      if (cur.mode === 'exam') {
        const m = questionMap(subj)
        const results = cur.items
          .map((it, i) => ({ it, i, q: m.get(it.qid) }))
          .filter((x) => x.q && x.q.answer >= 0 && cur.answers[x.i] !== undefined)
          .map((x) => ({ qid: x.it.qid, correct: isCorrectChoice(x.it, x.q!, cur.answers[x.i]) }))
        recordAnswers(id, results)
        const g = grade(cur, subj)
        addExamRecord(id, { at: finishedAt, correct: g.correct, total: g.total, durationSec: (finishedAt - cur.startedAt) / 1000, title: cur.title })
      }
      saveResult({ ...cur, finishedAt })
      saveSession(null)
      if (auto) toast.info('Hết giờ! Bài thi đã được nộp tự động.')
      navigate(`/s/${id}/result`, { replace: true })
    },
    [id, navigate],
  )

  const idx = active ? Math.min(active.idx, active.items.length - 1) : 0
  const item = active?.items[idx]
  const q = item ? map.get(item.qid) : undefined
  const chosen = active?.answers[idx]
  const isPractice = active?.mode === 'practice'
  const revealed = isPractice && chosen !== undefined
  const showHint = hintFor === idx

  // Hướng chuyển câu để chọn hiệu ứng trượt trái/phải
  if (prevIdx.current !== idx) {
    if (prevIdx.current !== null) dir.current = idx > prevIdx.current ? 'next' : 'prev'
    prevIdx.current = idx
  }

  // Nộp bài thi: hỏi lại nếu bật trong Cài đặt
  const askSubmit = () => (getSettings().confirmSubmit ? setConfirmOpen(true) : finish())

  // Cài đặt "Tự sang câu tiếp": chỉ khi luyện tập, trả lời ĐÚNG, và chưa phải câu cuối
  const answeredRight = revealed && !!item && !!q && q.answer >= 0 && isCorrectChoice(item, q, chosen)
  const hasNext = !!active && idx < active.items.length - 1
  useEffect(() => {
    setAutoNextIn(answeredRight && hasNext && settings.autoNext > 0 ? settings.autoNext : null)
  }, [answeredRight, hasNext, settings.autoNext, idx])
  useEffect(() => {
    if (autoNextIn === null) return
    const t = setTimeout(() => {
      const cur = getSession()
      if (cur && cur.idx === idx) saveSession({ ...cur, idx: idx + 1 })
    }, autoNextIn * 1000)
    return () => clearTimeout(t)
  }, [autoNextIn, idx])

  const go = useCallback(
    (i: number) => {
      if (!active) return
      const n = Math.max(0, Math.min(active.items.length - 1, i))
      if (n !== active.idx) update({ idx: n })
    },
    [active, update],
  )

  const choose = useCallback(
    (d: number) => {
      if (!active || !item || !q) return
      if (d < 0 || d >= item.order.length) return
      if (isPractice) {
        if (chosen !== undefined) return
        const ok = q.answer >= 0 && isCorrectChoice(item, q, d)
        // Cài đặt "Hỏi lại câu làm sai": đưa câu sai xuống cuối lượt một lần (không tính điểm)
        const retry =
          q.answer >= 0 && !ok && !item.retry && getSettings().repeatWrong
            ? [{ qid: item.qid, order: active.shuffled ? shuffle(item.order) : item.order, retry: true }]
            : []
        update({ answers: { ...active.answers, [idx]: d }, ...(retry.length ? { items: [...active.items, ...retry] } : {}) })
        if (q.answer >= 0) {
          recordAnswers(id, [{ qid: q.qid, correct: ok }])
          const n = ok ? streak + 1 : 0
          setStreak(n)
          if (n === 5 || n === 10 || (n > 0 && n % 20 === 0)) {
            feedbackStreak()
            confetti({ count: 80, duration: 2200 })
            toast.success(`Đúng liên tiếp ${n} câu!`, { duration: 1800 })
          } else if (ok) feedbackCorrect()
          else feedbackWrong()
        }
      } else {
        update({ answers: { ...active.answers, [idx]: d } })
        feedbackTick()
      }
    },
    [active, item, q, isPractice, chosen, idx, id, update, streak],
  )

  const mark = useCallback(() => {
    if (!q) return
    const on = toggleMark(id, q.qid)
    toast(on ? 'Đã đánh dấu câu này' : 'Đã bỏ đánh dấu', { duration: 1200 })
  }, [id, q])

  // Cuộn lên đầu câu khi đổi câu (nếu thẻ câu hỏi đang khuất)
  useEffect(() => {
    const el = cardRef.current
    if (el && el.getBoundingClientRect().top < 140) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [idx])

  // Phím tắt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Nhường cho phím tắt của trình duyệt / hệ điều hành (Ctrl+C, Cmd+R, Alt+←...)
      if (!getSettings().shortcuts) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement
      // Đang gõ chữ: không bắt phím
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      // Đang mở hộp thoại / danh sách chọn / menu: để chúng tự xử lý phím
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')) return
      const k = e.key.toLowerCase()
      // Enter/Space trên nút đang được focus: để nút tự xử lý, tránh 1 phím làm 2 việc
      // (riêng nút đáp án: Enter vẫn là "câu tiếp" vì sau khi bấm chuột, nút đáp án hay giữ focus)
      if ((k === 'enter' || k === ' ') && t?.closest('button, a, [role="button"]') && !(k === 'enter' && t.closest('[data-option]'))) return
      // Giữ phím: chỉ cho lặp khi chuyển câu, không cho lặp khi chọn đáp án / đánh dấu
      if (e.repeat && k !== 'arrowright' && k !== 'arrowleft') return

      const optCount = item?.order.length ?? 0
      const letter = /^[a-j]$/.test(k) ? k.charCodeAt(0) - 97 : -1
      const digit = /^[1-9]$/.test(k) ? +k - 1 : -1

      // Chữ cái/số chỉ dùng để chọn đáp án khi câu có phương án đó;
      // nếu không, phím được dùng cho chức năng khác (H = gợi ý...).
      if (digit >= 0 && digit < optCount) choose(digit)
      else if (letter >= 0 && letter < optCount) choose(letter)
      else if (k === 'arrowright') go(idx + 1)
      else if (k === 'arrowleft') go(idx - 1)
      else if (k === 'enter') {
        if (active && idx < active.items.length - 1) go(idx + 1)
        else return
      } else if (k === 'm') mark()
      else if (k === 'h' && isPractice && !revealed) setHintFor(idx)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choose, go, mark, idx, active, isPractice, revealed, item])

  if (!subject) return <SubjectNotFound />
  if (!active) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-xl font-semibold">Không có bài đang làm</h1>
        <p className="mt-2 text-muted-foreground">Hãy chọn chế độ luyện tập hoặc thi thử ở trang môn học.</p>
        <Button asChild className="mt-6">
          <Link to={`/s/${id}`}>Về trang môn học</Link>
        </Button>
      </div>
    )
  }

  const total = active.items.length
  const answeredCount = Object.keys(active.answers).length
  // Đếm theo câu gốc: câu hỏi lại không làm "x/22" nhảy thành "x/23"
  const baseTotal = active.items.filter((it) => !it.retry).length
  const retryTotal = total - baseTotal
  const retryPos = item?.retry ? active.items.slice(0, idx + 1).filter((it) => it.retry).length : 0
  // Câu sai này đã được xếp lịch hỏi lại ở cuối lượt chưa?
  const willRetry = !!item && !item.retry && revealed && active.items.some((it, i) => i > idx && it.retry && it.qid === item.qid)
  const marks = new Set(progress.marks)

  const statuses: NavStatus[] = active.items.map((it, i) => {
    const a = active.answers[i]
    if (a === undefined) return 'blank'
    if (!isPractice) return 'answered'
    const qq = map.get(it.qid)
    if (!qq || qq.answer < 0) return 'answered'
    return isCorrectChoice(it, qq, a) ? 'correct' : 'wrong'
  })
  const correctSoFar = statuses.filter((s) => s === 'correct').length
  const wrongSoFar = statuses.filter((s) => s === 'wrong').length

  const navigator = (
    <>
      <QuestionNavigator
        statuses={statuses}
        marked={active.items.map((it) => marks.has(it.qid))}
        current={idx}
        onJump={(i) => {
          go(i)
          setNavOpen(false)
        }}
      />
      <NavLegend mode={active.mode} />
    </>
  )

  const correctDisp = item && q ? correctDisplayIndex(item, q) : -1
  const optionState = (d: number): OptionState => {
    if (isPractice) {
      if (!revealed) return 'idle'
      if (q && q.answer < 0) return d === chosen ? 'selected' : 'dim'
      if (d === correctDisp) return 'correct'
      if (d === chosen) return 'wrong'
      return 'dim'
    }
    return d === chosen ? 'selected' : 'idle'
  }

  const summary = (
    <p className="text-base">
      Đã làm <b className="tabular-nums">{answeredCount}</b>/{total}
      {isPractice ? (
        <>
          {' · '}
          <span className="text-success">
            đúng <b className="tabular-nums">{correctSoFar}</b>
          </span>
          {' · '}
          <span className="text-destructive">
            sai <b className="tabular-nums">{wrongSoFar}</b>
          </span>
        </>
      ) : (
        <> · còn {total - answeredCount} câu</>
      )}
    </p>
  )

  const isLast = idx === total - 1

  return (
    <div className="mx-auto max-w-6xl">
      {/* Thanh trên: ghim khi cuộn để luôn thấy đồng hồ và danh sách câu */}
      <div className="sticky top-14 z-20 -mx-4 mb-6 border-b bg-background/95 px-4 pb-3 pt-2 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex items-center gap-x-3 gap-y-2">
        <Link to={`/s/${id}`} className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground hover:text-foreground" title="Tạm dừng — bài được lưu, quay lại lúc nào cũng làm tiếp">
          <ArrowLeft className="h-4 w-4" /> <span className="hidden @md:inline">Tạm dừng</span>
        </Link>
        <p className="min-w-0 flex-1 truncate text-muted-foreground" title={`${active.title} · ${subject.name}`}>
          <span className="font-medium text-foreground">{active.title}</span>
          <span className="hidden @xl:inline"> · {subject.name}</span>
        </p>
        {active.deadline && <Timer deadline={active.deadline} onExpire={() => finish(true)} />}
        {answeredCount > 0 && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setRestartOpen(true)} title="Bỏ các câu đã trả lời trong lượt này và làm lại từ câu 1">
            <RotateCcw /> <span className="hidden @md:inline">Làm lại từ đầu</span>
          </Button>
        )}
        <Button variant="outline" className="shrink-0 tabular-nums @3xl:hidden" onClick={() => setNavOpen(true)} title="Danh sách câu" aria-label={`Danh sách câu (đã làm ${answeredCount}/${total})`}>
          <LayoutGrid /> {answeredCount}/{total}
        </Button>
      </div>
      <Progress value={(answeredCount / total) * 100} className="mt-2.5 h-1.5" indicatorClassName="duration-500 ease-out" />
      </div>

      <div className="grid gap-8 @3xl:grid-cols-[minmax(0,1fr)_260px]">
        <div
          ref={cardRef}
          className="scroll-mt-32 space-y-6"
          // Vuốt ngang trên điện thoại: trái → câu tiếp, phải → câu trước
          onTouchStart={(e) => {
            const t = e.touches[0]
            touch.current = { x: t.clientX, y: t.clientY, t: Date.now() }
          }}
          onTouchEnd={(e) => {
            const st = touch.current
            touch.current = null
            if (!st) return
            const t = e.changedTouches[0]
            const dx = t.clientX - st.x
            const dy = t.clientY - st.y
            if (Date.now() - st.t < 600 && Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.5) go(dx < 0 ? idx + 1 : idx - 1)
          }}
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-lg font-bold tabular-nums text-primary">
                {item?.retry ? (
                  <>
                    Hỏi lại {retryPos}
                    <span className="font-normal text-muted-foreground">/{retryTotal}</span>
                  </>
                ) : (
                  <>
                    Câu {idx + 1 - active.items.slice(0, idx).filter((it) => it.retry).length}
                    <span className="font-normal text-muted-foreground">/{baseTotal}</span>
                  </>
                )}
              </span>
              {q && (
                <span className="order-last w-full min-w-0 truncate text-muted-foreground">
                  {q.groupName} · mã {q.displayQid}
                  {q.difficulty && (
                    <>
                      {' · '}
                      <span className={DIFFICULTY[q.difficulty].cls}>{DIFFICULTY[q.difficulty].label}</span>
                    </>
                  )}
                </span>
              )}
              {item?.retry && (
                <span className="animate-bounce-in rounded-full bg-destructive/10 px-3 py-0.5 text-sm font-bold text-destructive">Hỏi lại câu đã sai</span>
              )}
              {isPractice && streak >= 2 && (
                <span key={streak} className="animate-bounce-in rounded-full bg-warning/15 px-3 py-0.5 text-sm font-bold text-warning">
                  Đúng liên tiếp {streak}
                </span>
              )}
              <Button
                variant="ghost"
                className={cn('-my-1 ml-auto', q && marks.has(q.qid) && 'text-warning hover:text-warning')}
                onClick={mark}
                title="Đánh dấu để ôn lại (phím M)"
              >
                {q && marks.has(q.qid) ? <BookmarkCheck /> : <Bookmark />}
                <span className="hidden @md:inline">{q && marks.has(q.qid) ? 'Đã đánh dấu' : 'Đánh dấu'}</span>
              </Button>
            </div>

              {q && item ? (
                <div key={idx} className={cn('space-y-6', dir.current === 'next' ? 'animate-slide-in' : 'animate-slide-in-left')}>
                  <h2 className="whitespace-pre-line text-xl font-semibold leading-relaxed sm:text-2xl sm:leading-relaxed">{q.q}</h2>
                  {q.image && <img src={q.image} alt="Hình minh hoạ" className="max-h-96 rounded-lg border object-contain" />}
                  {isPractice && q.hint && !revealed &&
                    (showHint ? (
                      <div className="animate-fade-down rounded-lg border border-dashed border-warning/60 bg-warning/5 px-5 py-3">
                        <p className="text-sm font-bold uppercase tracking-wide text-warning">Gợi ý</p>
                        <p className="mt-1">{q.hint}</p>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setHintFor(idx)} className="font-medium text-warning hover:underline">
                        Cần gợi ý? Bấm để xem (phím H)
                      </button>
                    ))}
                  <div className="stagger space-y-3">
                    {item.order.map((orig, d) => (
                      <OptionButton
                        key={`${idx}-${d}`}
                        index={d}
                        text={q.opts[orig]}
                        state={optionState(d)}
                        onClick={() => choose(d)}
                        disabled={revealed}
                        note={revealed ? q.optionNotes?.[orig] : undefined}
                      />
                    ))}
                  </div>
                  {revealed &&
                    (q.answer < 0 ? (
                      <p className="border-l-4 border-warning py-1 pl-5">File không có đáp án hợp lệ cho câu này.</p>
                    ) : chosen === correctDisp && settings.explanation === 'wrong' && expFor !== idx ? (
                      <div className="flex flex-wrap items-center gap-3 border-l-4 border-success py-1 pl-5">
                        <p className="animate-bounce-in text-lg font-bold text-success">Đúng rồi!</p>
                        {(q.explanation || q.tip) && (
                          <button type="button" onClick={() => setExpFor(idx)} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                            Xem giải thích
                          </button>
                        )}
                      </div>
                    ) : (
                      <ExplanationPanel
                        correct={chosen === correctDisp}
                        correctIndex={correctDisp}
                        explanation={remapExplanation(q.explanation, item.order)}
                        tip={q.tip ? remapExplanation(q.tip, item.order) : undefined}
                        source={q.source}
                      />
                    ))}
                  {willRetry && (
                    <p className="animate-fade-up text-sm text-muted-foreground">↻ Câu này sẽ được hỏi lại ở cuối lượt để bạn nhớ chắc hơn.</p>
                  )}
                  {autoNextIn !== null && (
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
                        <div
                          key={idx}
                          className="h-full rounded-full bg-primary"
                          style={{ animation: `grow-x ${autoNextIn}s linear both`, transformOrigin: 'left' }}
                        />
                      </div>
                      Tự sang câu tiếp…
                      <button type="button" onClick={() => setAutoNextIn(null)} className="font-medium text-foreground underline-offset-4 hover:underline">
                        Ở lại câu này
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground">Câu hỏi này không còn trong bộ đề (file có thể đã được nạp lại).</p>
              )}
          </div>

          {/* Chừa chỗ cho thanh dưới cố định trên màn hình nhỏ */}
          <div className="h-16 lg:hidden" aria-hidden />
          {/* Máy tính: nút chuyển câu nằm ngay dưới câu hỏi */}
          <div className="hidden items-center justify-between gap-3 border-t pt-5 lg:flex">
            <Button variant="outline" size="lg" className="max-lg:flex-1 max-[480px]:max-w-16" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Câu trước">
              <ArrowLeft /> <span className="max-[480px]:sr-only">Câu trước</span>
            </Button>
            {isLast ? (
              <Button size="lg" className="max-lg:flex-[2]" onClick={() => (isPractice ? finish() : askSubmit())}>
                {isPractice ? 'Xem kết quả' : 'Nộp bài'}
              </Button>
            ) : (
              <Button size="lg" className="max-lg:flex-[2]" onClick={() => go(idx + 1)} variant={revealed || (!isPractice && chosen !== undefined) ? 'default' : 'outline'}>
                Câu tiếp <ArrowRight />
              </Button>
            )}
          </div>
          {/* Điện thoại/máy tính bảng: thanh cố định ở đáy màn hình, ngay dưới ngón cái.
              Dùng portal ra <body> vì vùng nội dung có container query (container-type) sẽ "giữ" position: fixed bên trong nó. */}
          {createPortal(
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_-12px_rgb(0_0_0/0.25)] backdrop-blur lg:hidden">
            <Button variant="outline" size="lg" className="max-lg:flex-1 max-[480px]:max-w-16" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Câu trước">
              <ArrowLeft /> <span className="max-[480px]:sr-only">Câu trước</span>
            </Button>
            {isLast ? (
              <Button size="lg" className="max-lg:flex-[2]" onClick={() => (isPractice ? finish() : askSubmit())}>
                {isPractice ? 'Xem kết quả' : 'Nộp bài'}
              </Button>
            ) : (
              <Button size="lg" className="max-lg:flex-[2]" onClick={() => go(idx + 1)} variant={revealed || (!isPractice && chosen !== undefined) ? 'default' : 'outline'}>
                Câu tiếp <ArrowRight />
              </Button>
            )}
            </div>,
            document.body,
          )}
          <p className="hidden text-sm text-muted-foreground lg:block">
            Phím tắt: A–D hoặc 1–4 để chọn đáp án, ← → để chuyển câu, M để đánh dấu, H để xem gợi ý.
          </p>
        </div>

        <aside className="hidden @3xl:block">
          <div className="sticky top-20 space-y-4">
            <h3 className="font-semibold">Danh sách câu</h3>
            {summary}
            <ScrollFade className="max-h-[55vh] p-1">{navigator}</ScrollFade>
            <Button className="w-full" size="lg" variant={isPractice ? 'outline' : 'default'} onClick={() => (isPractice ? finish() : askSubmit())}>
              {isPractice ? 'Kết thúc, xem kết quả' : 'Nộp bài'}
            </Button>
          </div>
        </aside>
      </div>

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="bottom">
          <SheetTitle>Danh sách câu hỏi</SheetTitle>
          <SheetDescription className="sr-only">Chọn câu để chuyển tới</SheetDescription>
          {summary}
          {navigator}
          <Button
            onClick={() => {
              setNavOpen(false)
              if (isPractice) finish()
              else askSubmit()
            }}
          >
            {isPractice ? 'Kết thúc, xem kết quả' : 'Nộp bài'}
          </Button>
        </SheetContent>
      </Sheet>

      <AlertDialog open={restartOpen} onOpenChange={setRestartOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Làm lại từ đầu?</AlertDialogTitle>
            <AlertDialogDescription>
              Các câu đã trả lời trong lượt này sẽ được xoá để làm lại từ câu 1. Thống kê đúng/sai đã ghi nhận của từng câu vẫn được giữ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction onClick={() => saveSession(restartSession(active))}>Làm lại</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nộp bài?</AlertDialogTitle>
            <AlertDialogDescription>
              {answeredCount < total
                ? `Bạn còn ${total - answeredCount} câu chưa trả lời. Các câu bỏ trống sẽ tính là sai.`
                : 'Bạn đã trả lời tất cả các câu. Nộp bài để xem kết quả.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Làm tiếp</AlertDialogCancel>
            <AlertDialogAction onClick={() => finish()}>Nộp bài</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
