import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
import type { SubjectSummary } from '@/lib/types'
import { deleteSubject, getProgress, renameSubject, replaceSubject, resetProgress } from '@/lib/storage'
import { ACCEPT, parseFiles } from '@/lib/importFiles'

/** Một hàng trong danh sách môn học */
export function SubjectCard({ s }: { s: SubjectSummary }) {
  const p = getProgress(s.id)
  const stats = Object.values(p.stats)
  const done = Math.min(s.count, stats.length)
  const c = stats.reduce((a, x) => a + x.c, 0)
  const w = stats.reduce((a, x) => a + x.w, 0)
  const acc = c + w ? Math.round((c / (c + w)) * 100) : null
  const pct = s.count ? (done / s.count) * 100 : 0

  const [renameOpen, setRenameOpen] = useState(false)
  const [name, setName] = useState(s.name)
  const [confirm, setConfirm] = useState<null | 'delete' | 'reset'>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const reload = async (files: FileList | null) => {
    if (!files?.length) return
    const { ok, failed } = await parseFiles([files[0]])
    if (failed.length) return toast.error('Không đọc được file', { description: failed[0].error })
    const r = ok[0]
    replaceSubject(s.id, { fileName: r.fileName, questions: r.result.questions, groups: r.result.groups, meta: r.result.meta })
    toast.success(`Đã cập nhật "${s.name}"`, { description: `${r.result.questions.length} câu, ${r.result.groups.length} nhóm` })
  }

  return (
    <div className="relative py-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <Link to={`/s/${s.id}`} className="text-xl font-semibold hover:text-primary hover:underline hover:underline-offset-4">
            {s.name}
          </Link>
          <p className="mt-1 text-muted-foreground">
            {s.count} câu · {s.groupCount} nhóm · đã làm {done}/{s.count}
            {acc !== null && <> · đúng {acc}%</>}
          </p>
        </div>
        <Button asChild className="shrink-0">
          <Link to={`/s/${s.id}`}>Ôn tập</Link>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label="Tuỳ chọn">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setRenameOpen(true)}>Đổi tên</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => fileRef.current?.click()}>Nạp lại file (giữ tiến độ)</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setConfirm('reset')}>Xoá tiến độ</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onSelect={() => setConfirm('delete')}>
              Xoá môn học
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => (reload(e.target.files), (e.target.value = ''))} />
      </div>
      <div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-muted">
        <div className="grow-x h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đổi tên môn học</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              renameSubject(s.id, name.trim())
              setRenameOpen(false)
            }}
            className="space-y-4"
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit">Lưu</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === 'delete' ? `Xoá môn "${s.name}"?` : 'Xoá toàn bộ tiến độ?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === 'delete'
                ? 'Bộ câu hỏi và toàn bộ tiến độ, lịch sử thi của môn này sẽ bị xoá khỏi trình duyệt. Không thể hoàn tác.'
                : 'Thống kê đúng/sai, câu đánh dấu và lịch sử thi của môn này sẽ được đặt lại.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirm === 'delete') {
                  deleteSubject(s.id)
                  toast.success(`Đã xoá "${s.name}"`)
                } else {
                  resetProgress(s.id)
                  toast.success('Đã xoá tiến độ')
                }
              }}
            >
              Xoá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
