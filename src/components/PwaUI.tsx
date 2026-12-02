import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, RefreshCw, Share, X } from 'lucide-react'
import { LogoMark } from '@/components/layout/Header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePWA } from '@/hooks/usePWA'
import { pwa } from '@/lib/pwa'

/** Thanh báo "có phiên bản mới" (ghim dưới header) */
export function UpdateBanner() {
  const { needRefresh, offlineReady } = usePWA()
  useEffect(() => {
    if (offlineReady) toast.success('Đã lưu web vào máy — giờ có thể ôn cả khi không có mạng.', { duration: 4000 })
  }, [offlineReady])
  if (!needRefresh) return null
  return (
    <div className="sticky top-14 z-30 flex animate-fade-down items-center gap-3 border-b bg-accent px-4 py-2 text-sm text-accent-foreground">
      <RefreshCw className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">Có phiên bản mới của web. Cập nhật để dùng tính năng mới (bài đang làm vẫn được giữ).</span>
      <Button size="sm" onClick={() => pwa.update()}>
        Cập nhật
      </Button>
      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => pwa.dismissUpdate()} aria-label="Để sau">
        <X />
      </Button>
    </div>
  )
}

const DISMISS_KEY = 'tn.installDismissed'

/**
 * Lời mời cài ứng dụng. variant="banner": thẻ nhỏ trên Tổng quan (bỏ qua được);
 * variant="settings": luôn hiện trạng thái trong Cài đặt.
 */
export function InstallCard({ variant = 'banner' }: { variant?: 'banner' | 'settings' }) {
  const { canInstall, installed, ios } = usePWA()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  if (variant === 'banner') {
    if (installed || dismissed || (!canInstall && !ios)) return null
  }

  const body = installed ? (
    <p className="text-muted-foreground">Đã cài trên thiết bị này. Mở từ biểu tượng “Ôn Tập” trên màn hình chính.</p>
  ) : canInstall ? (
    <p className="text-muted-foreground">Mở nhanh từ màn hình chính, toàn màn hình như ứng dụng, và ôn được cả khi không có mạng.</p>
  ) : ios ? (
    <p className="text-muted-foreground">
      Trên iPhone/iPad: bấm nút <Share className="mx-0.5 inline h-4 w-4 align-[-2px]" /> <b className="text-foreground">Chia sẻ</b> của Safari → chọn{' '}
      <b className="text-foreground">“Thêm vào MH chính”</b>.
    </p>
  ) : (
    <p className="text-muted-foreground">
      Mở web bằng Chrome hoặc Edge rồi chọn <b className="text-foreground">“Cài đặt ứng dụng”</b> trong menu trình duyệt. Web vẫn dùng được khi không có mạng sau lần mở đầu tiên.
    </p>
  )

  return (
    <Card className="flex flex-col gap-4 p-5 @xl:flex-row @xl:items-center">
      <LogoMark className="h-12 w-12 rounded-[14px]" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{installed ? 'Ứng dụng đã được cài' : 'Cài “Ôn Tập” như một ứng dụng'}</p>
        {body}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {canInstall && !installed && (
          <Button
            className="shine"
            onClick={async () => {
              const ok = await pwa.install()
              if (ok) toast.success('Đã cài ứng dụng')
            }}
          >
            <Download /> Cài ứng dụng
          </Button>
        )}
        {variant === 'banner' && (
          <Button
            size="icon"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="Ẩn lời mời cài"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, '1')
              setDismissed(true)
            }}
          >
            <X />
          </Button>
        )}
      </div>
    </Card>
  )
}
