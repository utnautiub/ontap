import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookOpen, FileCode2, LayoutDashboard, Menu, Moon, Settings, Sun, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconSwap } from '@/components/IconSwap'
import { useTheme } from '@/hooks/useTheme'
import { useStore } from '@/hooks/useStore'
import { getSettings, saveSettings } from '@/lib/storage'
import { feedbackCorrect } from '@/lib/feedback'
import { cn } from '@/lib/utils'

/*
 * Điều hướng:
 *  - Điện thoại (< md): thanh tab cố định ở đáy màn hình (BottomNav), header chỉ còn menu môn học + logo + sáng/tối.
 *  - Máy tính: menu dạng "viên thuốc" có nền trượt theo mục đang chọn.
 *    Menu tự thu gọn theo chỗ trống đo thật (cỡ chữ lớn / cửa sổ hẹp):
 *    0 đầy đủ · 1 bỏ chữ logo · 2 "Định dạng" chữ ngắn · 3 Định dạng/Cài đặt thành icon · 4 ẩn nút âm thanh · 5 mọi mục thành icon
 */
const MAX_LEVEL = 5
const ICON = 'h-[18px] w-[18px]'

type Item = { to: string; end: boolean; label: string; short: string; icon: ReactNode; text: (level: number) => string | null }

/** Mục đang chọn: trang của từng môn (/s/...) thuộc mục "Môn học" */
export function isNavActive(to: string, pathname: string) {
  if (to === '/') return pathname === '/'
  if (to === '/subjects') return pathname.startsWith('/subjects') || pathname.startsWith('/s/')
  return pathname.startsWith(to)
}

export const NAV_ITEMS: Item[] = [
  { to: '/', end: true, label: 'Tổng quan', short: 'Tổng quan', icon: <LayoutDashboard className={ICON} />, text: (l) => (l >= 5 ? null : 'Tổng quan') },
  { to: '/subjects', end: false, label: 'Môn học', short: 'Môn học', icon: <BookOpen className={ICON} />, text: (l) => (l >= 5 ? null : 'Môn học') },
  { to: '/guide', end: false, label: 'Định dạng file', short: 'Định dạng', icon: <FileCode2 className={ICON} />, text: (l) => (l >= 3 ? null : l >= 2 ? 'Định dạng' : 'Định dạng file') },
  { to: '/settings', end: false, label: 'Cài đặt', short: 'Cài đặt', icon: <Settings className={ICON} />, text: (l) => (l >= 3 ? null : 'Cài đặt') },
]

/**
 * Logo "Ôn Tập": quyển sách mở, trang phải có dấu ✓ (đã ôn).
 * Nền gradient theo màu chủ đạo nên tự đổi khi đổi màu trong Cài đặt.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('block h-8 w-8 shrink-0 overflow-hidden rounded-[10px] bg-gradient-to-br from-[hsl(var(--brand-2))] to-primary shadow-sm shadow-primary/30', className)}>
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
        <path d="M10 15.5c4.5-2.2 9.2-2.2 13 0v18c-3.8-2.2-8.5-2.2-13 0z" fill="white" fillOpacity=".72" />
        <path d="M25 15.5c3.8-2.2 8.5-2.2 13 0v18c-4.5-2.2-9.2-2.2-13 0z" fill="white" />
        <path d="M28.6 24.6l2.6 2.6 4.6-5" fill="none" stroke="hsl(var(--primary))" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export function Header({ onOpenMenu }: { onOpenMenu?: () => void }) {
  useStore()
  const { theme, toggle } = useTheme()
  const sound = getSettings().sound
  const fontScale = getSettings().fontScale
  const { pathname } = useLocation()

  const rowRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const [level, setLevel] = useState(0)
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)

  // Đo bằng mép phải thật của các mục (không dùng scrollWidth vì nền trượt làm sai số đo)
  const overflowing = () => {
    const row = rowRef.current
    const nav = navRef.current
    const right = rightRef.current
    if (!row || !nav || !right) return false
    const rowRight = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight)
    const rightOverflow = right.getBoundingClientRect().right > rowRight + 1
    // Điện thoại: menu đã xuống đáy (ẩn ở đây) → chỉ cần cụm nút bên phải không bị đẩy ra ngoài
    if (nav.offsetParent === null) return rightOverflow
    const links = nav.querySelectorAll('a')
    const last = links[links.length - 1]
    const navRight = nav.getBoundingClientRect().right
    return (!!last && last.getBoundingClientRect().right > navRight + 1) || rightOverflow
  }

  // Sau mỗi lần vẽ: nếu tràn thì thu gọn thêm một bậc (chạy trước khi hiển thị → không chớp)
  useLayoutEffect(() => {
    if (level < MAX_LEVEL && overflowing()) setLevel((l) => l + 1)
  })

  // Khi độ rộng hoặc cỡ chữ đổi: thử lại từ bản đầy đủ (luôn ép vẽ lại, kể cả khi đang ở bậc 0)
  const [, forceRender] = useState(0)
  const refit = useCallback(() => {
    setLevel(0)
    forceRender((n) => n + 1)
  }, [])
  useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    let w = row.clientWidth
    const ro = new ResizeObserver(() => {
      if (Math.abs(row.clientWidth - w) > 1) {
        w = row.clientWidth
        refit()
      }
    })
    ro.observe(row)
    document.fonts?.ready.then(refit)
    return () => ro.disconnect()
  }, [refit])
  useLayoutEffect(refit, [fontScale, refit])

  // Nền "viên thuốc" trượt tới mục đang chọn
  useLayoutEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]')
    setPill(active ? { left: active.offsetLeft, width: active.offsetWidth } : null)
  }, [pathname, level, fontScale])

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
      <div ref={rowRef} className={cn('flex h-14 items-center overflow-hidden', level >= 3 ? 'gap-2 px-2' : 'gap-3 px-3 sm:gap-5 sm:px-5')}>
        <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground lg:hidden" onClick={onOpenMenu} aria-label="Mở menu môn học">
          <Menu className="h-5 w-5" />
        </Button>
        <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Ôn Tập — Tổng quan">
          <LogoMark className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105" />
          {/* Chữ logo ẩn khi chật (cửa sổ hẹp / chữ rất to) */}
          <span className={cn('text-[17px] font-bold tracking-tight', level >= 1 && 'hidden')}>
            Ôn <span className="text-primary">Tập</span>
          </span>
        </Link>
        <nav ref={navRef} className="relative ml-2 hidden min-w-0 items-center gap-1 md:flex">
          <span
            aria-hidden
            className={cn(
              'absolute top-1/2 h-9 -translate-y-1/2 rounded-lg bg-accent transition-all duration-500 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)]',
              pill ? 'opacity-100' : 'opacity-0',
            )}
            style={{ left: pill?.left ?? 0, width: pill?.width ?? 0 }}
          />
          {NAV_ITEMS.map((l) => {
            const text = l.text(level)
            return (
              <Link
                key={l.to}
                to={l.to}
                aria-label={l.label}
                title={l.label}
                aria-current={isNavActive(l.to, pathname) ? 'page' : undefined}
                className={cn(
                  'relative z-10 flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[15px] font-medium transition-colors',
                  text ? 'px-3' : 'w-9',
                  isNavActive(l.to, pathname) ? 'text-accent-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {text ?? l.icon}
              </Link>
            )
          })}
        </nav>
        <div ref={rightRef} className="ml-auto flex shrink-0 items-center gap-0.5">
          {level < 4 && (
            <Button
              variant="ghost"
              size="icon"
              className="hidden text-muted-foreground sm:inline-flex"
              onClick={() => {
                saveSettings({ sound: !sound })
                if (!sound) setTimeout(feedbackCorrect, 0)
              }}
              aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
              title={sound ? 'Tắt âm thanh khi trả lời' : 'Bật âm thanh khi trả lời'}
            >
              <IconSwap on={sound} a={<VolumeX className={ICON} />} b={<Volume2 className={ICON} />} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={toggle}
            aria-label="Đổi giao diện sáng/tối"
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
          >
            <IconSwap on={theme === 'dark'} a={<Moon className={ICON} />} b={<Sun className={ICON} />} />
          </Button>
        </div>
      </div>
    </header>
  )
}

/** Các trang có thanh nút riêng ở đáy (làm bài, thẻ ghi nhớ) thì ẩn thanh tab */
export function useBottomNavVisible() {
  const { pathname } = useLocation()
  return !/\/(quiz|cards)$/.test(pathname)
}

/** Thanh tab ở đáy màn hình trên điện thoại */
export function BottomNav() {
  const visible = useBottomNavVisible()
  const { pathname } = useLocation()
  if (!visible) return null
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      {NAV_ITEMS.map((l) => {
        const active = isNavActive(l.to, pathname)
        return (
          <Link
            key={l.to}
            to={l.to}
            aria-current={active ? 'page' : undefined}
            className={cn('group flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium transition-colors', active ? 'text-primary' : 'text-muted-foreground')}
          >
            <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-all duration-300', active ? 'scale-100 bg-accent' : 'scale-90')}>{l.icon}</span>
            {l.short}
          </Link>
        )
      })}
    </nav>
  )
}
