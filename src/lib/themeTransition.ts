/*
 * Hiệu ứng đổi sáng/tối "polygon gradient" (dựa theo chanhdai.com/components/theme-toggle-effect, MIT)
 * + dải sáng xanh mint dọc cạnh quét. Toàn bộ phần hình ảnh nằm trong index.css.
 *
 *  - Ảnh MỚI hiện qua mặt nạ tam giác (cạnh huyền mờ dần), phóng từ góc trên-phải tới 200vmax.
 *  - Ảnh CŨ bị khoét bởi một mặt nạ ngược, cùng hình học/thời gian nhưng "chậm" hơn một chút.
 *  - Khe giữa hai ảnh để lộ nền mint của ::view-transition-image-pair(root) → dải mint.
 *
 * Không thêm phần tử nào vào trang trước khi chụp ảnh (nếu có, trình duyệt có thể vẽ nó ra 1 khung → nháy).
 */
import { prefersReducedMotion } from './motion'

type VTDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> }
}

export function supportsViewTransition() {
  return typeof document !== 'undefined' && !!(document as VTDoc).startViewTransition
}

export function runThemeTransition(update: () => void) {
  const doc = document as VTDoc
  if (!doc.startViewTransition || prefersReducedMotion()) {
    update()
    return
  }
  doc.startViewTransition(update)
}
