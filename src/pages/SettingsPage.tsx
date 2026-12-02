import { useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { InstallCard } from '@/components/PwaUI'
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
import { useStore } from '@/hooks/useStore'
import { useTheme } from '@/hooks/useTheme'
import { FONT_SCALE } from '@/hooks/useSettingsEffects'
import { clearAll, exportAll, getSettings, importAll, listSubjects, resetSettings, saveSettings, storageUsageKB } from '@/lib/storage'
import { feedbackCorrect, feedbackWrong } from '@/lib/feedback'
import type { Accent, FontScale, Settings } from '@/lib/types'
import { cn, downloadText } from '@/lib/utils'

/** Nhóm nút chọn một trong nhiều giá trị, có nền trượt theo lựa chọn */
function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  label: string
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div role="radiogroup" aria-label={label} className="relative inline-grid rounded-xl border bg-muted/60 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="absolute inset-y-1 rounded-lg bg-card shadow-sm ring-1 ring-primary/30 transition-[left] duration-300 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)]"
        style={{ left: `calc(${(i * 100) / options.length}% + 4px)`, width: `calc(${100 / options.length}% - 8px)` }}
      />
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative z-10 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
            o.value === value ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const ACCENTS: { id: Accent; label: string; c1: string; c2: string }[] = [
  { id: 'blue', label: 'Xanh dương (mặc định)', c1: 'hsl(217 91% 50%)', c2: 'hsl(199 89% 45%)' },
  { id: 'indigo', label: 'Chàm', c1: 'hsl(243 75% 59%)', c2: 'hsl(271 81% 56%)' },
  { id: 'mint', label: 'Xanh mint', c1: 'hsl(164 86% 26%)', c2: 'hsl(187 85% 40%)' },
  { id: 'rose', label: 'Hồng', c1: 'hsl(346 77% 49%)', c2: 'hsl(330 81% 58%)' },
  { id: 'amber', label: 'Cam', c1: 'hsl(21 90% 38%)', c2: 'hsl(43 96% 46%)' },
]

function Row({ title, desc, children }: { title: string; desc?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b px-5 py-4 last:border-0 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-6">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {desc && <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        {desc && <p className="text-muted-foreground">{desc}</p>}
      </div>
      <Card className="stagger overflow-hidden">{children}</Card>
    </section>
  )
}

export default function SettingsPage() {
  useStore()
  const s = getSettings()
  const { theme } = useTheme()
  const set = (patch: Partial<Settings>) => saveSettings(patch)
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<null | 'clear' | 'reset' | { restore: string }>(null)

  const onRestoreFile = async (f?: File) => {
    if (!f) return
    const text = await f.text()
    try {
      const obj = JSON.parse(text)
      if (obj?.kind !== 'trac-nghiem-backup') throw new Error()
      setConfirm({ restore: text })
    } catch {
      toast.error('File không phải bản sao lưu của web này.')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">Cài đặt</h1>
        <p className="mt-1 text-lg text-muted-foreground">Tuỳ chỉnh cách học cho phù hợp với bạn. Thay đổi được lưu ngay.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Ứng dụng</h2>
        <InstallCard variant="settings" />
      </section>

      <Section title="Học tập" desc="Áp dụng cho mọi môn học.">
        <Row title="Mục tiêu mỗi ngày" desc="Số câu bạn muốn làm mỗi ngày. Theo dõi ở trang Tổng quan.">
          <Segmented
            label="Mục tiêu mỗi ngày"
            value={s.dailyGoal}
            onChange={(v) => set({ dailyGoal: v })}
            options={[10, 20, 30, 50, 100].map((n) => ({ value: n, label: String(n) }))}
          />
        </Row>
        <Row title="Thứ tự câu khi luyện tập" desc="Mặc định khi bắt đầu luyện tập hoặc ôn một phần.">
          <Segmented
            label="Thứ tự câu"
            value={s.practiceOrder}
            onChange={(v) => set({ practiceOrder: v })}
            options={[
              { value: 'seq', label: 'Theo thứ tự' },
              { value: 'random', label: 'Ngẫu nhiên' },
            ]}
          />
        </Row>
        <Row title="Đảo thứ tự đáp án" desc="Tránh nhớ vị trí A/B/C/D thay vì nhớ nội dung.">
          <Switch checked={s.shuffleOptions} onCheckedChange={(v) => set({ shuffleOptions: v })} />
        </Row>
        <Row title="Hỏi lại câu làm sai" desc="Khi luyện tập, câu trả lời sai được hỏi lại một lần ở cuối lượt (không tính điểm).">
          <Switch checked={s.repeatWrong} onCheckedChange={(v) => set({ repeatWrong: v })} />
        </Row>
        <Row title="Hiện giải thích" desc="“Chỉ khi sai”: trả lời đúng thì giải thích được thu gọn, bấm để xem.">
          <Segmented
            label="Hiện giải thích"
            value={s.explanation}
            onChange={(v) => set({ explanation: v })}
            options={[
              { value: 'always', label: 'Luôn hiện' },
              { value: 'wrong', label: 'Chỉ khi sai' },
            ]}
          />
        </Row>
        <Row title="Tự sang câu tiếp" desc="Sau khi trả lời ĐÚNG khi luyện tập. Trả lời sai thì luôn dừng lại để đọc giải thích.">
          <Segmented
            label="Tự sang câu tiếp"
            value={s.autoNext}
            onChange={(v) => set({ autoNext: v })}
            options={[
              { value: 0, label: 'Tắt' },
              { value: 1, label: '1 giây' },
              { value: 2, label: '2 giây' },
              { value: 3, label: '3 giây' },
            ]}
          />
        </Row>
        <Row title="Hỏi lại trước khi nộp bài thi">
          <Switch checked={s.confirmSubmit} onCheckedChange={(v) => set({ confirmSubmit: v })} />
        </Row>
        <Row
          title="Phím tắt khi làm bài"
          desc={
            <>
              A–D / 1–4 chọn đáp án · ← → chuyển câu · Enter câu tiếp · M đánh dấu · H gợi ý
            </>
          }
        >
          <Switch checked={s.shortcuts} onCheckedChange={(v) => set({ shortcuts: v })} />
        </Row>
      </Section>

      <Section title="Hiển thị & phản hồi">
        <Row title="Màu chủ đạo" desc="Màu đúng (xanh lá) và sai (đỏ) luôn giữ nguyên để dễ nhận biết.">
          <div role="radiogroup" aria-label="Màu chủ đạo" className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={s.accent === a.id}
                aria-label={a.label}
                title={a.label}
                onClick={() => set({ accent: a.id, accentChosen: true })}
                className={cn(
                  'grid h-10 w-10 place-items-center rounded-full ring-offset-2 ring-offset-card transition-transform hover:scale-110',
                  s.accent === a.id && 'ring-2 ring-foreground/70',
                )}
                style={{ background: `linear-gradient(135deg, ${a.c2}, ${a.c1})` }}
              >
                {s.accent === a.id && (
                  <svg viewBox="0 0 24 24" className="h-5 w-5 animate-bounce-in text-white" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Giao diện">
          <Segmented
            label="Giao diện"
            value={s.theme ?? 'system'}
            onChange={(v) => set({ theme: v === 'system' ? undefined : (v as 'light' | 'dark') })}
            options={[
              { value: 'light', label: 'Sáng' },
              { value: 'dark', label: 'Tối' },
              { value: 'system', label: `Theo máy (${theme === 'dark' ? 'tối' : 'sáng'})` },
            ]}
          />
        </Row>
        <Row title="Cỡ chữ" desc={<span style={{ fontSize: `${FONT_SCALE[s.fontScale]}em` }}>Câu hỏi sẽ hiển thị với cỡ chữ như thế này.</span>}>
          <Segmented<FontScale>
            label="Cỡ chữ"
            value={s.fontScale}
            onChange={(v) => set({ fontScale: v })}
            options={[
              { value: 'sm', label: <span className="text-xs">A</span> },
              { value: 'md', label: <span className="text-sm">A</span> },
              { value: 'lg', label: <span className="text-base">A</span> },
              { value: 'xl', label: <span className="text-lg">A</span> },
            ]}
          />
        </Row>
        <Row title="Giảm hiệu ứng chuyển động" desc="Tắt các hiệu ứng trượt, nảy, pháo giấy và hiệu ứng đổi sáng/tối.">
          <Switch checked={s.reduceMotion} onCheckedChange={(v) => set({ reduceMotion: v })} />
        </Row>
        <Row title="Âm thanh khi trả lời" desc="Tiếng “ting” khi đúng, tiếng trầm khi sai.">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const prev = getSettings().sound
                saveSettings({ sound: true })
                feedbackCorrect()
                setTimeout(() => feedbackWrong(), 500)
                setTimeout(() => saveSettings({ sound: prev }), 900)
              }}
            >
              Nghe thử
            </Button>
            <Switch checked={s.sound} onCheckedChange={(v) => set({ sound: v })} />
          </div>
        </Row>
        <Row title="Rung khi trả lời" desc="Chỉ có tác dụng trên điện thoại hỗ trợ rung.">
          <Switch checked={s.haptics} onCheckedChange={(v) => set({ haptics: v })} />
        </Row>
      </Section>

      <Section title="Dữ liệu" desc={`Đang lưu ${listSubjects().length} môn học, dùng khoảng ${storageUsageKB()} KB bộ nhớ trình duyệt.`}>
        <Row title="Sao lưu" desc="Tải về một file chứa toàn bộ môn học, tiến độ và cài đặt — dùng để chuyển sang máy khác.">
          <Button
            variant="outline"
            onClick={() => {
              const d = new Date()
              const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
              downloadText(`trac-nghiem-sao-luu-${stamp}.json`, exportAll(), 'application/json')
            }}
          >
            Tải bản sao lưu
          </Button>
        </Row>
        <Row title="Khôi phục" desc="Nạp lại file sao lưu. Dữ liệu hiện tại sẽ bị thay thế.">
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            Chọn file sao lưu
          </Button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => (onRestoreFile(e.target.files?.[0]), (e.target.value = ''))} />
        </Row>
        <Row title="Đặt lại cài đặt" desc="Đưa mọi tuỳ chọn trên trang này về mặc định. Không ảnh hưởng môn học.">
          <Button variant="outline" onClick={() => setConfirm('reset')}>
            Đặt lại
          </Button>
        </Row>
        <Row title="Xoá toàn bộ dữ liệu" desc="Xoá mọi môn học, tiến độ, lịch sử thi và cài đặt khỏi trình duyệt.">
          <Button variant="destructive" onClick={() => setConfirm('clear')}>
            Xoá tất cả
          </Button>
        </Row>
      </Section>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === 'clear' ? 'Xoá toàn bộ dữ liệu?' : confirm === 'reset' ? 'Đặt lại cài đặt?' : 'Khôi phục từ bản sao lưu?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === 'clear'
                ? 'Mọi môn học và tiến độ sẽ bị xoá vĩnh viễn. Nên tải bản sao lưu trước.'
                : confirm === 'reset'
                  ? 'Các tuỳ chọn sẽ về mặc định. Môn học và tiến độ vẫn giữ nguyên.'
                  : 'Toàn bộ dữ liệu hiện tại sẽ được thay bằng dữ liệu trong file sao lưu.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              className={confirm === 'clear' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
              onClick={() => {
                if (confirm === 'clear') {
                  clearAll()
                  toast.success('Đã xoá toàn bộ dữ liệu')
                } else if (confirm === 'reset') {
                  resetSettings()
                  toast.success('Đã đặt lại cài đặt')
                } else if (confirm) {
                  try {
                    const n = importAll(confirm.restore)
                    toast.success(`Đã khôi phục ${n} môn học`)
                  } catch (e) {
                    toast.error('Không khôi phục được', { description: (e as Error).message })
                  }
                }
              }}
            >
              {confirm === 'clear' ? 'Xoá tất cả' : confirm === 'reset' ? 'Đặt lại' : 'Khôi phục'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
