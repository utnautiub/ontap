import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GroupFilter } from '@/components/GroupFilter'
import { ResumeList } from '@/components/ResumeList'
import { ElasticSlider } from '@/components/ElasticSlider'
import { useStore } from '@/hooks/useStore'
import { useCountUp } from '@/hooks/useCountUp'
import { useSessionStarter } from '@/hooks/useSessionStarter'
import { getProgress, getSettings, getSubject, listSessions, saveSettings } from '@/lib/storage'
import {
  isMcq,
  createExamSession,
  createGroupExam,
  createGroupPractice,
  createListSession,
  createPracticeSession,
  createReviewSession,
  dueQuestions,
  filterByGroups,
  masteredCount,
  subjectStats,
} from '@/lib/quiz'
import type { Session } from '@/lib/types'
import { cn, formatDate, formatDuration } from '@/lib/utils'

export function SubjectNotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-2xl font-semibold">Không tìm thấy môn học</h1>
      <p className="mt-2 text-muted-foreground">Môn học có thể đã bị xoá khỏi trình duyệt.</p>
      <Button asChild className="mt-6">
        <Link to="/subjects">Về danh sách môn</Link>
      </Button>
    </div>
  )
}

export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> {children}
    </Link>
  )
}

function SwitchRow({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="text-base font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function Stat({ label, value, suffix = '', tone }: { label: string; value: number | null; suffix?: string; tone?: 'red' }) {
  const n = useCountUp(value ?? 0)
  return (
    <div className="px-5 py-4">
      <div className={cn('text-3xl font-bold tabular-nums', tone === 'red' && 'text-destructive')}>
        {value === null ? '–' : n}
        {value !== null && suffix}
      </div>
      <div className="mt-0.5 text-muted-foreground">{label}</div>
    </div>
  )
}

function SubjectPageInner() {
  useStore()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const subject = getSubject(id)
  const settings = getSettings()

  const [groups, setGroups] = useState<Set<string>>(() => new Set(subject?.groups.map((g) => g.id) ?? []))
  const [order, setOrder] = useState<'seq' | 'random'>(() => getSettings().practiceOrder)
  const [onlyNew, setOnlyNew] = useState(false)
  const [difficulty, setDifficulty] = useState<'0' | '1' | '2' | '3'>('0')
  const defaultCount = subject?.meta.setSize || 20
  const [examCount, setExamCount] = useState(String(defaultCount))
  const [examMinutes, setExamMinutes] = useState(String(subject?.meta.examMinutes ?? Math.ceil(defaultCount * 1.5)))
  const [balanced, setBalanced] = useState(true)
  const { start, dialog } = useSessionStarter()

  if (!subject) return <SubjectNotFound />
  const progress = getProgress(id)
  const st = subjectStats(subject, progress)
  const shuffleOptions = settings.shuffleOptions
  const poolSize = filterByGroups(subject, groups).length

  const begin = (s: Session | null, emptyMsg: string) => start(s, emptyMsg)
  const openCards = (scope: string) => navigate(`/s/${id}/cards?scope=${encodeURIComponent(scope)}`)
  // Phần chỉ có thẻ ghi nhớ (không có câu trắc nghiệm) → mở chế độ thẻ thay vì luyện trắc nghiệm
  const groupHasMcq = (gid: string) => subject.questions.some((q) => q.group === gid && isMcq(q))
  const practiceGroup = (gid: string) =>
    !groupHasMcq(gid) ? openCards(`g:${gid}`) : begin(createGroupPractice(subject, gid, { order, shuffleOptions }), 'Phần này chưa có câu hỏi.')
  const examGroup = (gid: string) => begin(createGroupExam(subject, gid, { shuffleOptions }), 'Phần này chưa có câu hỏi.')

  const startPractice = () =>
    begin(
      createPracticeSession(subject, progress, { groups, order, onlyNew, shuffleOptions, difficulty: +difficulty as 0 | 1 | 2 | 3 }),
      groups.size ? 'Không còn câu nào phù hợp với bộ lọc.' : 'Hãy chọn ít nhất một nhóm.',
    )

  const startExam = () => {
    const count = parseInt(examCount, 10)
    const minutes = parseFloat(examMinutes)
    if (!(count > 0)) return toast.error('Số câu không hợp lệ')
    begin(
      createExamSession(subject, { groups, count, minutes: minutes > 0 ? minutes : 0, balanced, shuffleOptions }),
      'Hãy chọn ít nhất một nhóm.',
    )
  }

  const hasDifficulty = subject.questions.some((q) => q.difficulty)
  // Phần đang làm dở → nút "Làm tiếp câu N"
  const resumeAt: Record<string, number> = {}
  for (const s of listSessions()) {
    const m = /:practice:g:(.+)$/.exec(s.key)
    if (s.subjectId === id && m) resumeAt[m[1]] = Math.min(s.idx, s.items.length - 1) + 1
  }
  // Bắt đầu nhanh: ôn câu đến hạn · học phần tiếp theo · thi thử nhanh
  const due = dueQuestions(subject, progress).length
  const mastered = masteredCount(subject, progress)
  const nextGroupStat =
    st.groupStats.find((g) => resumeAt[g.id]) ?? st.groupStats.find((g) => g.done < g.count) ?? st.groupStats.find((g) => g.right < g.count) ?? null
  const nextIdx = nextGroupStat ? st.groupStats.indexOf(nextGroupStat) + 1 : 0
  const quickExam = () =>
    begin(
      createExamSession(subject, {
        groups: new Set(subject.groups.map((g) => g.id)),
        count: defaultCount,
        minutes: subject.meta.examMinutes ?? Math.ceil(defaultCount * 1.5),
        balanced: true,
        shuffleOptions,
      }),
      'Chưa có câu hỏi.',
    )
  const wrongQids = subject.questions.filter((q) => progress.stats[q.qid]?.last === 'w').map((q) => q.qid)
  const markQids = subject.questions.filter((q) => progress.marks.includes(q.qid)).map((q) => q.qid)

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <BackLink to="/subjects">Môn học</BackLink>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="animate-fade-up text-3xl font-bold sm:text-4xl">{subject.name}</h1>
            {subject.meta.description && <p className="mt-2 max-w-2xl text-lg">{subject.meta.description}</p>}
            <p className="mt-1 text-muted-foreground">
              {subject.questions.length} câu hỏi, {subject.groups.length} nhóm · file {subject.fileName}
              {subject.meta.author && <> · soạn bởi {subject.meta.author}</>}
              {subject.meta.version && <> · phiên bản {subject.meta.version}</>}
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link to={`/s/${id}/browse`}>Tra cứu câu hỏi</Link>
          </Button>
        </div>

        {/* Bắt đầu nhanh: 1 chạm là vào học, không phải tìm */}
        <Card className="stagger grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3 p-4 @xl:p-5">
          {due > 0 && (
            <Button size="lg" className="shine h-auto flex-col items-start gap-0.5 py-3 text-left" onClick={() => begin(createReviewSession(subject, progress, shuffleOptions), 'Không có câu đến hạn.')}>
              <span className="text-sm font-normal opacity-90">Ôn hôm nay</span>
              <span>{due} câu đến hạn ôn lại</span>
            </Button>
          )}
          {nextGroupStat && (
            <Button
              size="lg"
              variant={due > 0 ? 'outline' : 'default'}
              className={cn('h-auto flex-col items-start gap-0.5 py-3 text-left', due === 0 && 'shine')}
              onClick={() => practiceGroup(nextGroupStat.id)}
            >
              <span className="text-sm font-normal opacity-80">
                {resumeAt[nextGroupStat.id] ? `Làm tiếp câu ${resumeAt[nextGroupStat.id]}` : nextGroupStat.done ? 'Học tiếp' : 'Bắt đầu học'} · Phần {nextIdx}
              </span>
              <span className="line-clamp-2">{nextGroupStat.name}</span>
            </Button>
          )}
          <Button size="lg" variant="outline" className="h-auto flex-col items-start gap-0.5 py-3 text-left" onClick={() => openCards(due > 0 ? 'due' : 'all')}>
            <span className="text-sm font-normal opacity-80">Thẻ ghi nhớ</span>
            <span>{due > 0 ? `${due} thẻ đến hạn` : `${subject.questions.length} thẻ · lật để tự kiểm tra`}</span>
          </Button>
          <Button size="lg" variant="outline" className="h-auto flex-col items-start gap-0.5 py-3 text-left" onClick={quickExam}>
            <span className="text-sm font-normal opacity-80">Thi thử nhanh</span>
            <span>
              {Math.min(defaultCount, subject.questions.length)} câu · {subject.meta.examMinutes ?? Math.ceil(defaultCount * 1.5)} phút
            </span>
          </Button>
        </Card>
        <Card className="stagger grid grid-cols-2 gap-px overflow-hidden bg-border @2xl:grid-cols-4 [&>*]:bg-card">
          <Stat label="câu đã làm" value={st.done} suffix={`/${st.total}`} />
          <Stat label="câu đã thuộc chắc" value={mastered} />
          <Stat label="câu đang sai" value={st.wrongNow} tone={st.wrongNow ? 'red' : undefined} />
          <Stat label="trả lời đúng" value={st.accuracy} suffix="%" />
        </Card>
      </div>

      <ResumeList subjectId={id} max={4} />

      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold">1. Học theo từng phần</h2>
          <p className="mt-1 text-muted-foreground">Mỗi phần có thể học hoặc thi riêng. Tích chọn nhiều phần để ôn chung ở mục 2.</p>
        </div>
        <GroupFilter groups={st.groupStats} selected={groups} onChange={setGroups} onPractice={practiceGroup} onExam={examGroup} onCards={(gid) => openCards(`g:${gid}`)} resumeAt={resumeAt} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold">2. Ôn nhiều phần cùng lúc</h2>
          <p className="mt-1 text-muted-foreground">Dùng các phần đang được tích chọn ở mục 1.</p>
        </div>
        <div className="stagger grid items-start gap-5 @3xl:grid-cols-2">
          <Card className="flex flex-col p-6">
            <h3 className="text-xl font-semibold">Luyện tập</h3>
            <p className="mt-1 text-muted-foreground">Chọn đáp án là biết ngay đúng hay sai, có giải thích.</p>
            <div className="mt-5 flex-1 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <Label className="text-base font-normal">Thứ tự câu hỏi</Label>
                <Select value={order} onValueChange={(v) => setOrder(v as 'seq' | 'random')}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seq">Theo thứ tự</SelectItem>
                    <SelectItem value="random">Ngẫu nhiên</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {hasDifficulty && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <Label className="text-base font-normal">Độ khó</Label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as typeof difficulty)}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Tất cả</SelectItem>
                      <SelectItem value="1">Dễ</SelectItem>
                      <SelectItem value="2">Trung bình</SelectItem>
                      <SelectItem value="3">Khó</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <SwitchRow id="only-new" label="Chỉ câu chưa làm" checked={onlyNew} onChange={setOnlyNew} />
              <SwitchRow id="shuffle-1" label="Đảo thứ tự đáp án" checked={shuffleOptions} onChange={(v) => saveSettings({ shuffleOptions: v })} />
            </div>
            <Button size="lg" className="shine mt-6 w-full" onClick={startPractice} disabled={!poolSize}>
              Bắt đầu luyện tập · {poolSize} câu
            </Button>
          </Card>

          <Card className="flex flex-col p-6">
            <h3 className="text-xl font-semibold">Thi thử</h3>
            <p className="mt-1 text-muted-foreground">
              Đề ngẫu nhiên, có tính giờ, nộp bài xong mới chấm.
              {subject.meta.passPercent ? ` Đạt khi đúng từ ${subject.meta.passPercent}%.` : ''}
            </p>
            <div className="mt-5 flex-1 space-y-4">
              <ElasticSlider
                id="exam-count"
                label="Số câu"
                value={Math.min(Number(examCount) || 1, Math.max(1, poolSize))}
                min={1}
                max={Math.max(1, poolSize)}
                onChange={(v) => setExamCount(String(v))}
                format={(v) => `${v} câu`}
              />
              <ElasticSlider
                id="exam-min"
                label="Thời gian"
                value={Number(examMinutes) || 0}
                min={0}
                max={180}
                step={5}
                onChange={(v) => setExamMinutes(String(v))}
                format={(v) => (v === 0 ? 'Không giới hạn' : `${v} phút`)}
              />
              <SwitchRow id="balanced" label="Chia đều câu cho các nhóm" checked={balanced} onChange={setBalanced} />
              <SwitchRow id="shuffle-2" label="Đảo thứ tự đáp án" checked={shuffleOptions} onChange={(v) => saveSettings({ shuffleOptions: v })} />
            </div>
            <Button size="lg" className="mt-6 w-full" onClick={startExam} disabled={!poolSize}>
              Bắt đầu thi thử
            </Button>
          </Card>
        </div>

        <div className="stagger grid gap-5 @2xl:grid-cols-2">
          <Card className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-lg font-semibold">Ôn lại câu sai</h3>
              <p className="text-muted-foreground">{wrongQids.length ? `${wrongQids.length} câu lần gần nhất làm sai` : 'Chưa có câu sai'}</p>
            </div>
            <Button
              variant="outline"
              disabled={!wrongQids.length}
              onClick={() => begin(createListSession(subject, wrongQids, 'Ôn câu sai', shuffleOptions), 'Chưa có câu sai nào.')}
            >
              Ôn ngay
            </Button>
          </Card>
          <Card className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-lg font-semibold">Câu đã đánh dấu</h3>
              <p className="text-muted-foreground">{markQids.length ? `${markQids.length} câu` : 'Chưa đánh dấu câu nào'}</p>
            </div>
            <Button
              variant="outline"
              disabled={!markQids.length}
              onClick={() => begin(createListSession(subject, markQids, 'Câu đã đánh dấu', shuffleOptions, false), 'Chưa đánh dấu câu nào.')}
            >
              Ôn ngay
            </Button>
          </Card>
        </div>
      </section>

      {progress.exams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-bold">Các lần thi thử</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b text-sm text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Thời điểm</th>
                  <th className="py-2 pr-4 font-medium">Bài</th>
                  <th className="py-2 pr-4 font-medium">Thời gian làm</th>
                  <th className="py-2 text-right font-medium">Điểm</th>
                </tr>
              </thead>
              <tbody className="stagger">
                {progress.exams.slice(0, 10).map((e, i) => {
                  const pct = Math.round((e.correct / e.total) * 100)
                  return (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-2.5 pr-4 text-muted-foreground">{formatDate(e.at)}</td>
                      <td className="py-2.5 pr-4">{e.title}</td>
                      <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">{formatDuration(e.durationSec)}</td>
                      <td className={cn('py-2.5 text-right font-semibold tabular-nums', pct < 50 ? 'text-destructive' : 'text-primary')}>
                        {e.correct}/{e.total} ({pct}%)
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {dialog}
    </div>
  )
}

export default function SubjectPage() {
  const { id = '' } = useParams()
  return <SubjectPageInner key={id} />
}
