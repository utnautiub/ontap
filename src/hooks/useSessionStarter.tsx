import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
import { getSession, saveSession } from '@/lib/storage'
import type { Session } from '@/lib/types'

/**
 * Bắt đầu một lượt làm bài. Nếu đang có bài làm dở (đã trả lời ít nhất 1 câu) thì hỏi trước.
 * Trả về hàm start() và phần hộp thoại cần render.
 */
export function useSessionStarter() {
  const navigate = useNavigate()
  const [pending, setPending] = useState<Session | null>(null)

  const go = (s: Session) => {
    saveSession(s)
    navigate(`/s/${s.subjectId}/quiz`)
  }

  const start = (s: Session | null, emptyMsg = 'Không có câu hỏi nào phù hợp.') => {
    if (!s) {
      toast.info(emptyMsg)
      return
    }
    const cur = getSession()
    if (cur && cur.id !== s.id && Object.keys(cur.answers).length > 0) setPending(s)
    else go(s)
  }

  const dialog = (
    <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Bỏ bài đang làm dở?</AlertDialogTitle>
          <AlertDialogDescription>
            Bạn đang có một bài làm dở. Bắt đầu bài mới sẽ huỷ bài đó (kết quả các câu đã trả lời khi luyện tập vẫn được giữ).
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <Button
            variant="outline"
            onClick={() => {
              const cur = getSession()
              setPending(null)
              if (cur) navigate(`/s/${cur.subjectId}/quiz`)
            }}
          >
            Làm tiếp bài cũ
          </Button>
          <AlertDialogAction onClick={() => pending && go(pending)}>Bắt đầu bài mới</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { start, dialog }
}
