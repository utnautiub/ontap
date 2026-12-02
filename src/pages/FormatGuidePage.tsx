import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CopyButton } from '@/components/CopyButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FileDropzone } from '@/components/FileDropzone'
import { OptionButton } from '@/components/quiz/OptionButton'
import { ExplanationPanel } from '@/components/quiz/ExplanationPanel'
import { parseFiles, type FailedFile, type ParsedFile } from '@/lib/importFiles'
import { AI_PROMPT, TEMPLATE_FILENAME_JS, TEMPLATE_FILENAME_TS, TEMPLATE_JS, TEMPLATE_TS } from '@/lib/template'
import { parseQuizFile } from '@/lib/parser'
import type { Question } from '@/lib/types'
import { cn, DIFFICULTY, downloadText } from '@/lib/utils'

type Row = [field: string, type: string, desc: string]

const REQUIRED: Row[] = [
  ['q', 'string', 'Nội dung câu hỏi'],
  ['opts', 'string[]', 'Các phương án (ít nhất 2), không ghi "A.", "B." ở đầu'],
  ['answer', 'string', 'Chữ cái phương án đúng: "a", "b", "c"…'],
]

const LEARNING: Row[] = [
  ['explanation', 'string', 'Giải thích vì sao đáp án đúng. Hỗ trợ **in đậm**, `code`, \\n xuống dòng'],
  ['hint', 'string', 'Gợi ý — người học bấm "Cần gợi ý?" trước khi chọn. Không nên lộ đáp án'],
  ['optionNotes', 'string[]', 'Vì sao từng phương án đúng/sai, cùng thứ tự với opts. Hiện ngay dưới mỗi phương án sau khi trả lời'],
  ['tip', 'string', 'Mẹo ghi nhớ, hiện trong khung riêng sau khi trả lời'],
  ['difficulty', '1 | 2 | 3', 'Độ khó: 1 dễ, 2 trung bình, 3 khó. Dùng để lọc khi luyện tập'],
  ['tags', 'string[]', 'Từ khoá, giúp tìm kiếm ở trang Tra cứu'],
  ['source', 'string', 'Nguồn tham khảo: giáo trình, trang, điều khoản…'],
  ['image', 'string', 'Ảnh minh hoạ: đường dẫn https://… hoặc data:image/…'],
]

const ORGANIZE: Row[] = [
  ['qid', 'string', 'Mã câu không trùng nhau. Nên có để giữ tiến độ khi nạp lại file'],
  ['group / groupName', 'number / string', 'Nhóm (chương) của câu hỏi'],
  ['displayQid, number', 'string, number', 'Mã hiển thị và số thứ tự'],
]

const CARD_ROWS: Row[] = [
  ['type', '"card"', 'Đánh dấu mục này là thẻ ghi nhớ (không cần opts/answer)'],
  ['front', 'string', 'Mặt trước: thuật ngữ, từ vựng, câu hỏi ngắn. Viết khác: term, matTruoc, q'],
  ['back', 'string', 'Mặt sau: định nghĩa, nghĩa, đáp án. Viết khác: definition, matSau, answer'],
  ['tip, explanation…', 'string', 'Dùng chung các trường hỗ trợ học như câu trắc nghiệm'],
]

const SUBJECT_ROWS: Row[] = [
  ['SUBJECT.name', 'string', 'Tên môn — tự dùng làm tên khi nạp file'],
  ['SUBJECT.description', 'string', 'Mô tả ngắn, hiện ở trang môn học'],
  ['SUBJECT.exam.size', 'number', 'Số câu mặc định của đề thi thử'],
  ['SUBJECT.exam.minutes', 'number', 'Thời gian làm bài mặc định (phút)'],
  ['SUBJECT.exam.passPercent', 'number', '% đúng tối thiểu để tính là Đạt'],
  ['GROUPS', 'mảng', 'Tên và thứ tự các nhóm; câu thiếu group được xếp theo khoảng from–to'],
]

const DEMO: Question[] = parseQuizFile(TEMPLATE_TS, 'demo.ts').questions.filter((q) => q.kind !== 'card')

/** Liệt kê các trường hỗ trợ học mà câu này có, để người soạn đề thấy tác dụng */
function featuresOf(q: Question) {
  const f: string[] = []
  if (q.hint) f.push('gợi ý (hint)')
  if (q.optionNotes) f.push('giải thích từng phương án (optionNotes)')
  if (q.tip) f.push('mẹo ghi nhớ (tip)')
  if (q.source) f.push('nguồn (source)')
  if (q.tags) f.push('từ khoá (tags)')
  if (q.explanation) f.push('giải thích (explanation)')
  return f
}

/** Thử làm các câu trong file mẫu, có cả phím tắt như màn làm bài thật */
function DemoQuiz() {
  const [i, setI] = useState(0)
  const [choice, setChoice] = useState<number | null>(null)
  const [hint, setHint] = useState(false)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const q = DEMO[i]
  const answered = choice !== null

  const goTo = (n: number) => {
    const m = (n + DEMO.length) % DEMO.length
    setDir(n > i ? 'next' : 'prev')
    setI(m)
    setChoice(null)
    setHint(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if ((k === 'enter' || k === ' ') && (e.target as HTMLElement).closest('button')) return
    const letter = /^[a-j]$/.test(k) ? k.charCodeAt(0) - 97 : /^[1-9]$/.test(k) ? +k - 1 : -1
    if (letter >= 0 && letter < q.opts.length) {
      if (!answered) setChoice(letter)
    } else if (k === 'arrowright' || k === 'enter') goTo(i + 1)
    else if (k === 'arrowleft') goTo(i - 1)
    else if (k === 'h' && q.hint && !answered) setHint(true)
    else return
    e.preventDefault()
  }

  return (
    <Card className="animate-fade-up focus-within:ring-2 focus-within:ring-ring/40" tabIndex={0} onKeyDown={onKeyDown}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>Người học sẽ thấy gì?</CardTitle>
          <CardDescription>
            Làm thử {DEMO.length} câu trong file mẫu. Bấm vào khung này rồi dùng phím tắt: A–D chọn, ← → đổi câu, H xem gợi ý.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => goTo(i - 1)} aria-label="Câu trước">
            <ChevronLeft />
          </Button>
          <span className="w-14 text-center tabular-nums text-muted-foreground">
            {i + 1}/{DEMO.length}
          </span>
          <Button variant="outline" size="icon" onClick={() => goTo(i + 1)} aria-label="Câu tiếp">
            <ChevronRight />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div key={i} className={cn('space-y-4', dir === 'next' ? 'animate-slide-in' : 'animate-slide-in-left')}>
          <p className="text-sm text-muted-foreground">
            {q.groupName} · mã {q.qid}
            {q.difficulty && (
              <>
                {' · '}
                <span className={DIFFICULTY[q.difficulty].cls}>{DIFFICULTY[q.difficulty].label}</span>
              </>
            )}
          </p>
          <p className="text-lg font-semibold">{q.q}</p>
          {q.hint &&
            !answered &&
            (hint ? (
              <div className="animate-fade-down rounded-lg border border-dashed border-warning/60 bg-warning/5 px-5 py-3">
                <p className="text-sm font-bold uppercase tracking-wide text-warning">Gợi ý</p>
                <p className="mt-1">{q.hint}</p>
              </div>
            ) : (
              <button type="button" onClick={() => setHint(true)} className="font-medium text-warning hover:underline">
                Cần gợi ý? Bấm để xem (phím H)
              </button>
            ))}
          <div className="stagger space-y-2.5">
            {q.opts.map((o, j) => (
              <OptionButton
                key={`${i}-${j}`}
                index={j}
                text={o}
                state={!answered ? 'idle' : j === q.answer ? 'correct' : j === choice ? 'wrong' : 'dim'}
                onClick={() => setChoice(j)}
                disabled={answered}
                note={answered ? q.optionNotes?.[j] : undefined}
              />
            ))}
          </div>
          {answered && (
            <>
              <ExplanationPanel correct={choice === q.answer} correctIndex={q.answer} explanation={q.explanation} tip={q.tip} source={q.source} />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setChoice(null)}>
                  Làm lại câu này
                </Button>
                <Button onClick={() => goTo(i + 1)}>
                  Câu khác <ChevronRight />
                </Button>
              </div>
            </>
          )}
          <p className="border-t pt-3 text-sm text-muted-foreground">
            Câu này dùng: {featuresOf(q).join(', ') || 'chỉ 3 trường bắt buộc (q, opts, answer)'}.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function Code({ children }: { children: string }) {
  return (
    <div className="group relative">
      <pre className="max-h-[28rem] overflow-auto rounded-lg border bg-muted/50 p-4 text-sm leading-relaxed">
        <code>{children}</code>
      </pre>
      <CopyButton
        text={children}
        size="sm"
        variant="outline"
        className="absolute right-3 top-3 bg-background opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
      />
    </div>
  )
}

function FieldTable({ rows, tone }: { rows: Row[]; tone?: 'required' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <tbody className="stagger">
          {rows.map(([f, t, d]) => (
            <tr key={f} className="border-b last:border-0">
              <td className={cn('w-48 py-2.5 pr-4 align-top font-mono text-sm font-semibold', tone === 'required' && 'text-primary')}>{f}</td>
              <td className="w-36 py-2.5 pr-4 align-top font-mono text-sm text-muted-foreground">{t}</td>
              <td className="py-2.5">{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function featureCounts(qs: Question[]) {
  return [
    ['giải thích', qs.filter((q) => q.explanation).length],
    ['gợi ý', qs.filter((q) => q.hint).length],
    ['giải thích từng phương án', qs.filter((q) => q.optionNotes).length],
    ['mẹo nhớ', qs.filter((q) => q.tip).length],
    ['độ khó', qs.filter((q) => q.difficulty).length],
    ['nguồn', qs.filter((q) => q.source).length],
  ] as const
}

export default function FormatGuidePage() {
  const [checked, setChecked] = useState<{ ok: ParsedFile[]; failed: FailedFile[] } | null>(null)
  const [tab, setTab] = useState<'ts' | 'js'>('ts')

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold sm:text-4xl">Định dạng file bộ đề</h1>
        <p className="text-lg text-muted-foreground">
          Mỗi môn học là một file <code className="rounded bg-muted px-1">.ts</code>, <code className="rounded bg-muted px-1">.js</code> hoặc{' '}
          <code className="rounded bg-muted px-1">.json</code>. Chỉ cần 3 trường bắt buộc; càng điền thêm các trường hỗ trợ học, người học càng dễ hiểu bài.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="lg" className="shine" onClick={() => downloadText(TEMPLATE_FILENAME_TS, TEMPLATE_TS)}>
            Tải file mẫu .ts
          </Button>
          <Button size="lg" variant="outline" onClick={() => downloadText(TEMPLATE_FILENAME_JS, TEMPLATE_JS)}>
            Tải file mẫu .js
          </Button>
          <CopyButton text={AI_PROMPT} size="lg" variant="ghost" label="Sao chép prompt nhờ AI soạn đề" />
        </div>
      </div>

      <DemoQuiz />

      <Card>
        <CardHeader>
          <CardTitle>1. Trường bắt buộc</CardTitle>
          <CardDescription>
            File chỉ cần một mảng <code>QUESTIONS</code>, mỗi câu có đủ 3 trường sau.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldTable rows={REQUIRED} tone="required" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Trường giúp người học</CardTitle>
          <CardDescription>Tuỳ chọn, nhưng rất nên có. Câu nào thiếu thì web chỉ ẩn phần tương ứng.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldTable rows={LEARNING} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Thẻ ghi nhớ (ôn kiểu khác ngoài trắc nghiệm)</CardTitle>
          <CardDescription>
            Thêm vào cùng mảng <code>QUESTIONS</code>. Hợp với thuật ngữ – định nghĩa, từ vựng – nghĩa, công thức, câu hỏi tự luận ngắn. Thẻ được ôn ở chế độ
            “Thẻ ghi nhớ” (lật thẻ, tự chấm nhớ / chưa nhớ) và đi vào lịch “Ôn hôm nay”. Câu trắc nghiệm cũng ôn được dưới dạng thẻ.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FieldTable rows={CARD_ROWS} />
          <Code>{`{ "type": "card", "front": "PCM", "back": "Pulse Code Modulation — điều chế xung mã" }`}</Code>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Sắp xếp câu hỏi</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldTable rows={ORGANIZE} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Thông tin môn học và nhóm</CardTitle>
          <CardDescription>
            Khai báo <code>export const SUBJECT = {'{ … }'}</code> và <code>GROUPS</code> ở đầu file (tuỳ chọn).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldTable rows={SUBJECT_ROWS} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle>5. File mẫu đầy đủ</CardTitle>
          <div className="flex rounded-md border p-0.5">
            {(['ts', 'js'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn('rounded px-3 py-1 text-sm font-medium transition-colors', tab === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
              >
                .{t}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <Code key={tab}>{tab === 'ts' ? TEMPLATE_TS : TEMPLATE_JS}</Code>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>6. Các cách viết khác cũng đọc được</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Tên trường thay thế: <code>question</code> cho <code>q</code>; <code>options</code>/<code>choices</code> cho <code>opts</code>;{' '}
              <code>correct</code> cho <code>answer</code>; tên tiếng Việt như <code>cauHoi</code>, <code>goiY</code>, <code>meoNho</code>,{' '}
              <code>doKho</code>, <code>tuKhoa</code>, <code>nguon</code>.
            </li>
            <li>
              Phương án dạng <code>A</code>, <code>B</code>, <code>C</code>, <code>D</code> riêng lẻ, hoặc đối tượng{' '}
              <code>{'{ text, correct: true, note }'}</code>.
            </li>
            <li>Đáp án là số (tính từ 0 nếu có số 0, ngược lại từ 1), hoặc chính nội dung phương án đúng.</li>
            <li>
              <code>difficulty</code> nhận cả chữ: "dễ", "trung bình", "khó". <code>tags</code> nhận chuỗi ngăn cách bằng dấu phẩy.
            </li>
            <li>
              Xuất theo <code>export const</code>, <code>export default</code>, <code>module.exports</code>, hoặc file JSON.
            </li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            File được đọc ngay trong trình duyệt, không tải lên máy chủ. Hãy chỉ nạp file bạn tin tưởng.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>7. Kiểm tra file trước khi nạp</CardTitle>
          <CardDescription>Thả file vào đây để xem web đọc được gì. Không lưu lại.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FileDropzone compact title="Thả file cần kiểm tra" hint="Chỉ kiểm tra, không thêm vào danh sách môn" onFiles={async (files) => setChecked(await parseFiles(files))} />
          {checked && (
            <div className="stagger space-y-3">
              {checked.ok.map((f) => (
                <div key={f.fileName} className="rounded-lg border p-4">
                  <p className="font-semibold">
                    <span className="text-primary">Đọc được:</span> {f.fileName}
                    {f.result.meta.title && <span className="font-normal text-muted-foreground"> — {f.result.meta.title}</span>}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    <b className="text-foreground">{f.result.questions.length}</b> câu, {f.result.groups.length} nhóm
                    {f.result.meta.setSize ? `, đề thi ${f.result.meta.setSize} câu` : ''}
                    {f.result.meta.examMinutes ? ` / ${f.result.meta.examMinutes} phút` : ''}
                    {f.result.meta.passPercent ? `, đạt từ ${f.result.meta.passPercent}%` : ''}.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 @xl:grid-cols-3">
                    {featureCounts(f.result.questions).map(([label, n]) => {
                      const pct = (n / f.result.questions.length) * 100
                      return (
                        <div key={label} className="text-sm">
                          <div className="flex justify-between">
                            <span>{label}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {n}/{f.result.questions.length}
                            </span>
                          </div>
                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                            <div className="grow-x h-full bg-primary" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {f.result.groups.map((g) => (
                      <Badge key={g.id} variant="secondary">
                        {g.name} · {g.count}
                      </Badge>
                    ))}
                  </div>
                  {f.result.problems.length > 0 && (
                    <div className="mt-3 rounded-md border border-warning/40 bg-warning/10 p-3">
                      <p className="font-medium text-warning">{f.result.problems.length} câu có vấn đề</p>
                      <ul className="mt-1 list-disc pl-5 text-sm">
                        {f.result.problems.slice(0, 20).map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
              {checked.failed.map((f) => (
                <div key={f.fileName} className="animate-shake rounded-lg border border-destructive/40 bg-destructive/5 p-4">
                  <p className="font-semibold text-destructive">Không đọc được: {f.fileName}</p>
                  <p className="mt-1 text-muted-foreground">{f.error}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
