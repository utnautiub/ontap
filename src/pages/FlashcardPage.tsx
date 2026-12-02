import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, BookmarkCheck, RotateCcw, Shuffle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SubjectNotFound } from '@/pages/SubjectPage'
import { useStore } from '@/hooks/useStore'
import { getProgress, getSettings, getSubject, recordAnswers, toggleMark } from '@/lib/storage'
import { buildCardDeck, CARD_SCOPE_LABEL, shuffle, type CardScope } from '@/lib/quiz'
import { feedbackCorrect, feedbackTick, feedbackWrong } from '@/lib/feedback'
import { confetti } from '@/lib/confetti'
import { Markdown } from '@/lib/markdown'
import type { Question, Subject } from '@/lib/types'
import { cn, LETTERS } from '@/lib/utils'

type Grade = 'again' | 'hard' | 'good'
const GRADES: { g: Grade; label: string; key: string; cls: string }[] = [
  { g: 'again', label: 'Chưa nhớ', key: '1', cls: 'border-destructive/50 text-destructive hover:bg-destructive/10' },
  { g: 'hard', label: 'Hơi khó', key: '2', cls: 'border-warning/50 text-warning hover:bg-warning/10' },
  { g: 'good', label: 'Đã nhớ', key: '3', cls: 'border-success bg-success text-success-foreground hover:bg-success/90' },
]
/** "Chưa nhớ": đưa thẻ về sau vài thẻ để gặp lại trong cùng lượt (tối đa 2 lần) */
const REQUEUE_GAP = 4
const MAX_REQUEUE = 2

function scopeLabel(subject: Subject, scope: string) {
  if (scope.startsWith('g:')) return subject.groups.find((g) => g.id === scope.slice(2))?.name ?? 'Một phần'
  return CARD_SCOPE_LABEL[scope] ?? 'Tất cả'
}

/** Nội dung mặt sau: thẻ → mặt sau; câu trắc nghiệm → phương án đúng + giải thích ngắn */
function BackFace({ q }: { q: Question }) {
  const firstPara = (t: string) => t.replace(/\r\n/g, '\n').split(/\n{2,}/)[0] ?? ''
  return (
    <div className="space-y-4">
      {q.kind === 'card' ? (
        <Markdown text={q.back || '(Thẻ chưa có mặt sau)'} className="text-xl font-semibold leading-relaxed sm:text-2xl" />
      ) : (
        <>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">Đáp án</p>
          <p className="text-xl font-semibold leading-relaxed sm:text-2xl">{q.opts[q.answer]}</p>
        </>
      )}
      {q.explanation && (
        <Markdown text={q.kind === 'card' ? q.explanation : firstPara(q.explanation)} className="leading-relaxed text-muted-foreground" />
      )}
      {q.tip && (
        <div className="rounded-lg bg-warning/10 px-4 py-2.5">
          <p className="text-xs font-bold uppercase tracking-wide text-warning">Mẹo ghi nhớ</p>
          <Markdown text={q.tip} className="mt-0.5" />
        </div>
      )}
    </div>
  )
}

function FlashcardSession({ subject, scope }: { subject: Subject; scope: CardScope }) {
  const navigate = useNavigate()
  const map = useMemo(() => new Map(subject.questions.map((q) => [q.qid, q])), [subject])
  const initial = useMemo(() => buildCardDeck(subject, getProgress(subject.id), scope).map((q) => q.qid), [subject, scope])
  const [queue, setQueue] = useState<string[]>(initial)
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showOpts, setShowOpts] = useState(false)
  const [tally, setTally] = useState({ again: 0, hard: 0, good: 0 })
  const [againIds, setAgainIds] = useState<string[]>([])
  const requeued = useRef(new Map<string, number>())
  // Kéo/vuốt thẻ
  const [drag, setDrag] = useState(0)
  const [exit, setExit] = useState<null | 'left' | 'right'>(null)
  const start = useRef<{ x: number; y: number } | null>(null)

  const marks = new Set(getProgress(subject.id).marks)
  const qid = queue[pos]
  const q = qid ? map.get(qid) : undefined
  const done = pos >= queue.length
  const total = queue.length

  const grade = useCallback(
    (g: Grade) => {
      if (!q || !flipped) return
      recordAnswers(subject.id, [{ qid: q.qid, correct: g !== 'again', hard: g === 'hard' }])
      if (g === 'good') feedbackCorrect()
      else if (g === 'again') feedbackWrong()
      else feedbackTick()
      setTally((t) => ({ ...t, [g]: t[g] + 1 }))
      if (g === 'again') {
        setAgainIds((a) => (a.includes(q.qid) ? a : [...a, q.qid]))
        const n = requeued.current.get(q.qid) ?? 0
        if (n < MAX_REQUEUE) {
          requeued.current.set(q.qid, n + 1)
          setQueue((qq) => {
            const at = Math.min(qq.length, pos + 1 + REQUEUE_GAP)
            return [...qq.slice(0, at), q.qid, ...qq.slice(at)]
          })
        }
      }
      setFlipped(false)
      setDrag(0)
      setExit(null)
      setPos((p) => p + 1)
    },
    [q, flipped, subject.id, pos],
  )

  // Vuốt ra khỏi màn hình rồi mới chấm (hiệu ứng bay thẻ)
  const flyOut = (dir: 'left' | 'right') => {
    setExit(dir)
    setTimeout(() => grade(dir === 'right' ? 'good' : 'again'), 220)
  }

  const flip = useCallback(() => {
    if (done) return
    setFlipped((f) => !f)
    feedbackTick()
  }, [done])

  // Phím tắt
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !getSettings().shortcuts) return
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"]')) return
      const k = e.key.toLowerCase()
      if ((k === ' ' || k === 'enter') && !t.closest('button, a, [role="switch"]')) {
        e.preventDefault()
        flip()
      } else if (flipped && (k === '1' || k === 'arrowleft')) grade('again')
      else if (flipped && k === '2') grade('hard')
      else if (flipped && (k === '3' || k === 'arrowright')) grade('good')
      else if (k === 'm' && q) toggleMark(subject.id, q.qid)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flip, grade, flipped, q, subject.id])

  // Hết thẻ: ăn mừng nếu nhớ hết
  useEffect(() => {
    if (done && total > 0 && tally.again === 0) confetti({ count: 120 })
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!initial.length) {
    return (
      <Card className="p-8 text-center">
        <p className="text-xl font-semibold">Không có thẻ nào trong phạm vi “{scopeLabel(subject, scope)}”.</p>
        <p className="mt-2 text-muted-foreground">Thử chọn phạm vi khác ở phía trên.</p>
      </Card>
    )
  }

  if (done) {
    const all = tally.again + tally.hard + tally.good
    return (
      <Card className="animate-fade-up space-y-6 p-6 text-center sm:p-10">
        <div>
          <p className="text-lg text-muted-foreground">Xong lượt thẻ · {scopeLabel(subject, scope)}</p>
          <p className="mt-2 text-4xl font-bold">
            {tally.good + tally.hard}/{all} lượt nhớ
          </p>
        </div>
        <div className="mx-auto grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border [&>*]:bg-card">
          <div className="p-3">
            <div className="text-2xl font-bold text-success">{tally.good}</div>
            <div className="text-sm text-muted-foreground">Đã nhớ</div>
          </div>
          <div className="p-3">
            <div className="text-2xl font-bold text-warning">{tally.hard}</div>
            <div className="text-sm text-muted-foreground">Hơi khó</div>
          </div>
          <div className="p-3">
            <div className="text-2xl font-bold text-destructive">{tally.again}</div>
            <div className="text-sm text-muted-foreground">Chưa nhớ</div>
          </div>
        </div>
        <p className="text-muted-foreground">Kết quả đã được đưa vào lịch “Ôn hôm nay”: thẻ chưa nhớ sẽ được nhắc lại sớm, thẻ đã nhớ được hẹn xa dần.</p>
        <div className="flex flex-col justify-center gap-3 @xl:flex-row">
          {againIds.length > 0 && (
            <Button
              size="lg"
              className="shine"
              onClick={() => {
                setQueue(shuffle(againIds))
                setPos(0)
                setTally({ again: 0, hard: 0, good: 0 })
                setAgainIds([])
                requeued.current.clear()
              }}
            >
              Ôn lại {againIds.length} thẻ chưa nhớ
            </Button>
          )}
          <Button
            size="lg"
            variant="outline"
            onClick={() => {
              setQueue(initial)
              setPos(0)
              setTally({ again: 0, hard: 0, good: 0 })
              setAgainIds([])
              requeued.current.clear()
            }}
          >
            <RotateCcw /> Làm lại từ đầu
          </Button>
          <Button size="lg" variant="ghost" onClick={() => navigate(`/s/${subject.id}`)}>
            Về trang môn học
          </Button>
        </div>
      </Card>
    )
  }

  if (!q) return null
  const isMcq = q.kind !== 'card'
  const marked = marks.has(q.qid)
  const tx = exit === 'right' ? 600 : exit === 'left' ? -600 : drag
  const hint = drag > 40 ? 'good' : drag < -40 ? 'again' : null

  const gradeBar = (
    <>
      {!flipped ? (
        <Button size="lg" className="w-full" onClick={flip}>
          Lật thẻ <span className="hidden text-sm opacity-70 lg:inline">(Space)</span>
        </Button>
      ) : (
        <div className="grid w-full grid-cols-3 gap-2">
          {GRADES.map((x) => (
            <Button key={x.g} size="lg" variant="outline" className={cn('flex-col gap-0 px-2', x.cls)} onClick={() => grade(x.g)}>
              {x.label}
              <span className="hidden text-xs font-normal opacity-70 lg:inline">phím {x.key}</span>
            </Button>
          ))}
        </div>
      )}
    </>
  )

  return (
    <div className="space-y-5">
      {/* Tiến độ */}
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(pos / total) * 100}%` }} />
        </div>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {pos + 1}/{total}
        </span>
      </div>

      {/* Thẻ: chạm để lật; sau khi lật có thể vuốt phải (nhớ) / trái (chưa nhớ) */}
      <div className="select-none">
        <div
          role="button"
          tabIndex={0}
          aria-label={flipped ? 'Mặt sau của thẻ — chạm để lật lại' : 'Mặt trước của thẻ — chạm để lật'}
          onClick={() => Math.abs(drag) < 5 && flip()}
          onPointerDown={(e) => {
            if (!flipped) return
            start.current = { x: e.clientX, y: e.clientY }
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!start.current) return
            const dx = e.clientX - start.current.x
            if (Math.abs(dx) > Math.abs(e.clientY - start.current.y)) setDrag(dx)
          }}
          onPointerUp={() => {
            const d = drag
            start.current = null
            if (d > 110) flyOut('right')
            else if (d < -110) flyOut('left')
            else setDrag(0)
          }}
          onPointerCancel={() => {
            start.current = null
            setDrag(0)
          }}
          className={cn('relative cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring', !start.current && 'transition-transform duration-200')}
          style={{ transform: `translateX(${tx}px) rotate(${tx / 25}deg)`, opacity: exit ? 0 : 1, touchAction: flipped ? 'pan-y' : 'auto' }}
        >
          {/* Lớp ngoài: hiệu ứng hiện thẻ mới (+ phối cảnh 3D); lớp trong: lật thẻ.
              Tách 2 lớp vì cả hai đều dùng transform — để chung thì hiệu ứng hiện sẽ "khoá" mất góc lật. */}
          <div key={`${pos}-${qid}`} className="perspective animate-fade-up">
          <div
            className={cn('preserve-3d grid transition-transform duration-500 [transition-timing-function:cubic-bezier(0.3,1.25,0.5,1)]', flipped && 'rotate-y-180')}
          >
            {/* Mặt trước */}
            <Card className="backface-hidden flex min-h-[18rem] flex-col p-6 [grid-area:1/1] sm:min-h-[20rem] sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {isMcq ? 'Câu hỏi' : 'Mặt trước'} · {q.groupName}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleMark(subject.id, q.qid)
                  }}
                  className={cn('-m-2 rounded-md p-2 text-muted-foreground hover:bg-muted', marked && 'text-warning')}
                  aria-label={marked ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                  title="Đánh dấu (phím M)"
                >
                  {marked ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
                </button>
              </div>
              <div className="flex flex-1 flex-col justify-center py-4">
                <p className="whitespace-pre-line text-xl font-semibold leading-relaxed sm:text-2xl">{q.q}</p>
                {q.image && <img src={q.image} alt="" className="mt-4 max-h-56 self-start rounded-lg border object-contain" />}
                {isMcq && showOpts && (
                  <ol className="mt-5 space-y-2 text-base">
                    {q.opts.map((o, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="font-bold text-muted-foreground">{LETTERS[i]}.</span>
                        <span>{o}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <p className="text-center text-sm text-muted-foreground">Tự nhớ đáp án trong đầu, rồi chạm để lật thẻ</p>
            </Card>
            {/* Mặt sau */}
            <Card className="backface-hidden rotate-y-180 flex min-h-[18rem] flex-col border-primary/40 p-6 [grid-area:1/1] sm:min-h-[20rem] sm:p-8">
              <p className="text-sm text-muted-foreground">{isMcq ? q.q : 'Mặt sau'}</p>
              <div className="flex flex-1 flex-col justify-center py-4">
                <BackFace q={q} />
              </div>
              <p className="text-center text-sm text-muted-foreground">Bạn có nhớ đúng không? Vuốt phải = đã nhớ · vuốt trái = chưa nhớ</p>
            </Card>
          </div>
          </div>
          {/* Gợi ý màu khi đang vuốt */}
          {hint && (
            <div
              className={cn(
                'pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-4 py-1 text-sm font-bold',
                hint === 'good' ? 'bg-success text-success-foreground' : 'bg-destructive text-destructive-foreground',
              )}
            >
              {hint === 'good' ? 'Đã nhớ' : 'Chưa nhớ'}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        {isMcq ? (
          <div className="flex items-center gap-2">
            <Switch id="show-opts" checked={showOpts} onCheckedChange={setShowOpts} />
            <Label htmlFor="show-opts" className="font-normal">
              Hiện các phương án ở mặt trước
            </Label>
          </div>
        ) : (
          <span />
        )}
        <span className="text-muted-foreground">
          <span className="text-success">{tally.good} nhớ</span> · <span className="text-warning">{tally.hard} khó</span> ·{' '}
          <span className="text-destructive">{tally.again} chưa nhớ</span>
        </span>
      </div>

      {/* Nút chấm: máy tính nằm dưới thẻ, điện thoại ghim ở đáy màn hình */}
      <div className="hidden lg:block">{gradeBar}</div>
      <div className="h-20 lg:hidden" aria-hidden />
      {createPortal(
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_-12px_rgb(0_0_0/0.25)] backdrop-blur lg:hidden">
          {gradeBar}
        </div>,
        document.body,
      )}
    </div>
  )
}

export default function FlashcardPage() {
  useStore()
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const subject = getSubject(id)
  const scope = (params.get('scope') || 'all') as CardScope
  const [seed, setSeed] = useState(0)
  if (!subject) return <SubjectNotFound />

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/s/${id}`} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {subject.name}
        </Link>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold">Thẻ ghi nhớ</h1>
        <div className="flex items-center gap-2">
          <Select value={scope} onValueChange={(v) => setParams({ scope: v }, { replace: true })}>
            <SelectTrigger className="w-52" aria-label="Phạm vi thẻ">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CARD_SCOPE_LABEL).map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
              {subject.groups.map((g, i) => (
                <SelectItem key={g.id} value={`g:${g.id}`}>
                  Phần {i + 1}. {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => setSeed((s) => s + 1)} title="Trộn lại thứ tự thẻ" aria-label="Trộn thẻ">
            <Shuffle />
          </Button>
        </div>
      </div>
      <FlashcardSessionShuffled key={`${scope}-${seed}`} subject={subject} scope={scope} shuffled={seed > 0} />
    </div>
  )
}

/** Khi bấm "Trộn" thì dựng lại lượt với thứ tự ngẫu nhiên */
function FlashcardSessionShuffled({ subject, scope, shuffled }: { subject: Subject; scope: CardScope; shuffled: boolean }) {
  const subj = useMemo(
    () => (shuffled ? { ...subject, questions: shuffle(subject.questions) } : subject),
    [subject, shuffled],
  )
  return <FlashcardSession subject={subj} scope={scope} />
}
