import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useStore } from '@/hooks/useStore'
import { deleteSession, getSubject, listSessions, saveSession } from '@/lib/storage'
import { formatDate } from '@/lib/utils'

/** Danh sách các bài đang làm dở (mỗi phần/đề một bài) — bấm để làm tiếp đúng chỗ đang dừng */
export function ResumeList({ max = 3, subjectId }: { max?: number; subjectId?: string }) {
  useStore()
  const navigate = useNavigate()
  const all = listSessions().filter((s) => !subjectId || s.subjectId === subjectId)
  if (!all.length) return null
  const shown = all.slice(0, max)

  return (
    <section className="animate-slide-in-left rounded-lg border-l-4 border-primary bg-accent/60 px-4 py-3 @xl:px-5">
      <p className="mb-1 font-semibold">{all.length === 1 ? 'Bạn đang làm dở' : `Bạn đang làm dở ${all.length} bài`}</p>
      <ul className="divide-y divide-primary/15">
        {shown.map((s) => {
          const subj = getSubject(s.subjectId)
          const done = Object.keys(s.answers).length
          const pos = Math.min(s.idx, s.items.length - 1) + 1
          return (
            <li key={s.key} className="flex flex-col gap-2 py-2.5 @xl:flex-row @xl:items-center @xl:gap-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={s.title}>
                  {s.title}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {subj?.name ?? 'Môn đã xoá'} · đang ở câu {pos}/{s.items.length} · đã trả lời {done}
                  {s.updatedAt ? ` · ${formatDate(s.updatedAt)}` : ''}
                </p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-primary/15">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(done / Math.max(1, s.items.length)) * 100}%` }} />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  className="shine flex-1 @xl:flex-none"
                  onClick={() => {
                    saveSession(s)
                    navigate(`/s/${s.subjectId}/quiz`)
                  }}
                >
                  Làm tiếp
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => deleteSession(s.key)} aria-label={`Bỏ bài ${s.title}`} title="Bỏ bài này">
                  <X />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      {all.length > max && <p className="pt-1 text-sm text-muted-foreground">và {all.length - max} bài khác — xem trong menu bên trái.</p>}
    </section>
  )
}
