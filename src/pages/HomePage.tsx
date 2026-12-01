import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FileDropzone } from '@/components/FileDropzone'
import { SubjectCard } from '@/components/SubjectCard'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useStore } from '@/hooks/useStore'
import { addSubject, getSession, getSubject, listSubjects, replaceSubject, saveSession, StorageFullError } from '@/lib/storage'
import { parseFiles, parseText, type ParsedFile } from '@/lib/importFiles'
import { TEMPLATE_FILENAME_JS, TEMPLATE_FILENAME_TS, TEMPLATE_JS, TEMPLATE_TS } from '@/lib/template'
import { downloadText } from '@/lib/utils'
import type { SubjectSummary } from '@/lib/types'

type Conflict = { file: ParsedFile; existing: SubjectSummary }

export default function HomePage() {
  useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const openSignal = (location.state as { pick?: number } | null)?.pick
  const subjects = listSubjects()
  const session = getSession()
  const sessionSubject = session ? getSubject(session.subjectId) : null
  const [conflicts, setConflicts] = useState<Conflict[]>([])

  const save = (f: ParsedFile, mode: 'new' | 'replace', existingId?: string) => {
    try {
      const { questions, groups, meta } = f.result
      const s =
        mode === 'replace' && existingId
          ? replaceSubject(existingId, { fileName: f.fileName, questions, groups, meta })
          : addSubject({ name: f.name, fileName: f.fileName, questions, groups, meta })
      toast.success(`${mode === 'replace' ? 'Đã cập nhật' : 'Đã nạp'} "${s?.name ?? f.name}"`, {
        description: `${questions.length} câu hỏi · ${groups.length} nhóm`,
      })
      if (f.result.problems.length) {
        toast.warning(`${f.result.problems.length} câu có vấn đề`, {
          description: f.result.problems.slice(0, 3).join('\n') + (f.result.problems.length > 3 ? '\n…' : ''),
        })
      }
      return s
    } catch (e) {
      toast.error(e instanceof StorageFullError ? e.message : 'Không lưu được bộ đề', {
        description: e instanceof StorageFullError ? undefined : (e as Error).message,
      })
      return null
    }
  }

  const importParsed = (files: ParsedFile[]) => {
    const pending: Conflict[] = []
    let last: string | null = null
    let added = 0
    for (const f of files) {
      const existing = listSubjects().find((s) => s.fileName === f.fileName || s.name === f.name)
      if (existing) pending.push({ file: f, existing })
      else {
        const s = save(f, 'new')
        if (s) {
          last = s.id
          added++
        }
      }
    }
    if (pending.length) setConflicts((c) => [...c, ...pending])
    else if (added === 1 && files.length === 1 && last) navigate(`/s/${last}`)
  }

  const onFiles = async (files: File[]) => {
    const { ok, failed } = await parseFiles(files)
    failed.forEach((f) => toast.error(`Không đọc được "${f.fileName}"`, { description: f.error, duration: 8000 }))
    if (ok.length) importParsed(ok)
  }

  const onPaste = (text: string, name: string) => {
    try {
      importParsed([parseText(text, name)])
    } catch (e) {
      toast.error('Nội dung không hợp lệ', { description: (e as Error).message, duration: 8000 })
    }
  }

  const conflict = conflicts[0]
  const resolve = (mode: 'new' | 'replace' | 'skip') => {
    if (!conflict) return
    if (mode !== 'skip') save(conflict.file, mode, conflict.existing.id)
    setConflicts((c) => c.slice(1))
  }

  const answered = session ? Object.keys(session.answers).length : 0

  return (
    <div className="space-y-10">
      <section className="space-y-3 animate-fade-up">
        <h1 className="text-3xl font-bold sm:text-4xl">
          Ôn luyện <span className="text-mint-flow">trắc nghiệm</span>
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Mỗi môn học là một file đề. Nạp file vào là có thể luyện tập, thi thử có tính giờ, ôn lại câu sai và tra cứu đáp án.
        </p>
      </section>

      {session && sessionSubject && (
        <div className="flex animate-slide-in-left flex-col gap-4 rounded-lg border-l-4 border-primary bg-accent/60 px-5 py-4 @xl:flex-row @xl:items-center">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Bạn đang làm dở: {session.title}</p>
            <p className="text-muted-foreground">
              {sessionSubject.name} · đã trả lời {answered}/{session.items.length} câu
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => saveSession(null)}>
              Bỏ bài này
            </Button>
            <Button asChild className="shine">
              <Link to={`/s/${session.subjectId}/quiz`}>Làm tiếp</Link>
            </Button>
          </div>
        </div>
      )}

      <FileDropzone onFiles={onFiles} onPaste={onPaste} compact={subjects.length > 0} openSignal={openSignal} />

      <section>
        <div className="flex items-baseline justify-between gap-2 border-b pb-3">
          <h2 className="text-2xl font-bold">
            Môn học {subjects.length > 0 && <span className="font-normal text-muted-foreground">({subjects.length})</span>}
          </h2>
          <span className="text-muted-foreground">
            Tải file mẫu:{' '}
            <button className="text-primary hover:underline" onClick={() => downloadText(TEMPLATE_FILENAME_TS, TEMPLATE_TS)}>
              .ts
            </button>{' '}
            ·{' '}
            <button className="text-primary hover:underline" onClick={() => downloadText(TEMPLATE_FILENAME_JS, TEMPLATE_JS)}>
              .js
            </button>
          </span>
        </div>

        {subjects.length ? (
          <div className="stagger divide-y">
            {subjects.map((s) => (
              <SubjectCard key={s.id} s={s} />
            ))}
          </div>
        ) : (
          <div className="py-10">
            <p className="text-lg font-medium">Chưa có môn học nào.</p>
            <p className="mt-1 max-w-xl text-muted-foreground">
              Nạp file đề ở khung phía trên. Nếu chưa có file đúng định dạng, xem{' '}
              <Link to="/guide" className="text-primary underline underline-offset-4">
                hướng dẫn định dạng
              </Link>{' '}
              hoặc tải file mẫu về sửa lại.
            </p>
          </div>
        )}
      </section>

      <AlertDialog open={!!conflict} onOpenChange={(o) => !o && resolve('skip')}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Môn “{conflict?.existing.name}” đã tồn tại</AlertDialogTitle>
            <AlertDialogDescription>
              File “{conflict?.file.fileName}” ({conflict?.file.result.questions.length} câu) trùng tên với một môn đã nạp. Bạn muốn
              thay thế nội dung (giữ tiến độ của các câu có cùng mã) hay tạo môn mới?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Bỏ qua</AlertDialogCancel>
            <Button variant="outline" onClick={() => resolve('new')}>
              Tạo môn mới
            </Button>
            <Button onClick={() => resolve('replace')}>Thay thế</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
