import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getSessionByKey, saveSession } from '@/lib/storage'
import type { Session } from '@/lib/types'

/** Bài theo từng phần (luyện/thi một nhóm): quay lại thì làm tiếp chỗ đang dở */
export function isResumable(key: string) {
  return key.includes(':g:')
}

/** Bài đang dở thật sự: đã trả lời hoặc đã chuyển câu, và chưa nộp */
export function inProgress(s: Session | null): s is Session {
  return !!s && !s.finishedAt && s.items.length > 0 && (Object.keys(s.answers).length > 0 || s.idx > 0)
}

/**
 * Mở một bài làm. Mỗi phần/đề có chỗ lưu riêng nên KHÔNG cần hỏi "bỏ bài đang làm dở":
 * bài cũ vẫn được giữ nguyên, quay lại lúc nào cũng làm tiếp được.
 *  - Bài theo phần: nếu phần đó đang dở → mở lại đúng câu đang làm.
 *  - Bài khác (ôn câu sai, thi trộn...): tạo mới theo lựa chọn hiện tại.
 */
export function useSessionStarter() {
  const navigate = useNavigate()

  const start = (s: Session | null, emptyMsg = 'Không có câu hỏi nào phù hợp.', opts: { fresh?: boolean } = {}) => {
    if (!s) {
      toast.info(emptyMsg)
      return
    }
    const existing = getSessionByKey(s.key)
    if (!opts.fresh && isResumable(s.key) && inProgress(existing)) {
      saveSession(existing)
      toast(`Làm tiếp từ câu ${Math.min(existing.idx, existing.items.length - 1) + 1}/${existing.items.length}`, { duration: 1800 })
      navigate(`/s/${existing.subjectId}/quiz`)
      return
    }
    saveSession(s)
    navigate(`/s/${s.subjectId}/quiz`)
  }

  // Giữ API cũ (trước đây có hộp thoại xác nhận) để các trang không phải đổi
  return { start, dialog: null }
}
