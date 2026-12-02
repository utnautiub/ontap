import { useDeferredValue, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { QuestionReview } from '@/components/quiz/QuestionReview'
import { BackLink, SubjectNotFound } from '@/pages/SubjectPage'
import { useStore } from '@/hooks/useStore'
import { getProgress, getSubject, toggleMark } from '@/lib/storage'
import { cn, DIFFICULTY, normalizeText } from '@/lib/utils'

const PAGE = 30

type Status = 'all' | 'wrong' | 'marked' | 'new'

export default function BrowsePage() {
  useStore()
  const { id = '' } = useParams()
  const subject = getSubject(id)
  const progress = getProgress(id)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('all')
  const [status, setStatus] = useState<Status>('all')
  const [limit, setLimit] = useState(PAGE)
  const dq = useDeferredValue(query)

  const index = useMemo(
    () => (subject ? subject.questions.map((q) => normalizeText([q.displayQid, q.q, ...q.opts, q.back ?? '', q.explanation, q.tip ?? '', ...(q.tags ?? [])].join(' '))) : []),
    [subject],
  )

  if (!subject) return <SubjectNotFound />

  const terms = normalizeText(dq).split(/\s+/).filter(Boolean)
  const marks = new Set(progress.marks)
  const list = subject.questions.filter((q, i) => {
    if (group !== 'all' && q.group !== group) return false
    const st = progress.stats[q.qid]
    if (status === 'wrong' && st?.last !== 'w') return false
    if (status === 'marked' && !marks.has(q.qid)) return false
    if (status === 'new' && st) return false
    return terms.every((t) => index[i].includes(t))
  })

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="space-y-3">
        <BackLink to={`/s/${id}`}>{subject.name}</BackLink>
        <h1 className="text-3xl font-bold">Tra cứu câu hỏi</h1>
      </div>

      <div className="sticky top-14 z-30 -mx-4 space-y-2 border-b bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:px-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(PAGE)
            }}
            placeholder="Tìm theo nội dung, đáp án, mã câu… (gõ không dấu cũng được)"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={group} onValueChange={(v) => (setGroup(v), setLimit(PAGE))}>
            <SelectTrigger className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả nhóm</SelectItem>
              {subject.groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name} ({g.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => (setStatus(v as Status), setLimit(PAGE))}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi trạng thái</SelectItem>
              <SelectItem value="wrong">Đang làm sai</SelectItem>
              <SelectItem value="marked">Đã đánh dấu</SelectItem>
              <SelectItem value="new">Chưa làm</SelectItem>
            </SelectContent>
          </Select>
          <span className="ml-auto self-center text-sm text-muted-foreground">{list.length} câu</span>
        </div>
      </div>

      <div className="stagger space-y-4">
        {list.slice(0, limit).map((q) => {
          const st = progress.stats[q.qid]
          const marked = marks.has(q.qid)
          return (
            <Card key={q.qid}>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-bold text-primary">Câu {q.displayQid}</span>
                  <span className="min-w-0 truncate text-muted-foreground">{q.groupName}</span>
                  {q.difficulty && <span className={cn('text-sm font-medium', DIFFICULTY[q.difficulty].cls)}>{DIFFICULTY[q.difficulty].label}</span>}
                  {st && (
                    <span className={cn('text-sm', st.last === 'w' ? 'text-destructive' : 'text-muted-foreground')}>
                      · đã làm: {st.c} đúng, {st.w} sai
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn('ml-auto h-8 w-8', marked && 'text-warning hover:text-warning')}
                    onClick={() => toggleMark(id, q.qid)}
                    title={marked ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                  >
                    {marked ? <BookmarkCheck /> : <Bookmark />}
                  </Button>
                </div>
                <p className="whitespace-pre-line text-lg font-semibold leading-relaxed">{q.q}</p>
                {q.tags && (
                  <div className="flex flex-wrap gap-1.5">
                    {q.tags.map((t) => (
                      <button key={t} type="button" onClick={() => setQuery(t)} className="rounded-full bg-muted px-2.5 py-0.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                        #{t}
                      </button>
                    ))}
                  </div>
                )}
                <QuestionReview q={q} />
              </CardContent>
            </Card>
          )
        })}
        {!list.length && <p className="py-16 text-center text-muted-foreground">Không tìm thấy câu nào phù hợp.</p>}
        {list.length > limit && (
          <div className="text-center">
            <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
              Xem thêm ({list.length - limit} câu)
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
