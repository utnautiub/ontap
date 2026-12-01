import { useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconSwap } from '@/components/IconSwap'
import { useTheme } from '@/hooks/useTheme'
import { useStore } from '@/hooks/useStore'
import { getSettings, saveSettings } from '@/lib/storage'
import { feedbackCorrect } from '@/lib/feedback'
import { cn } from '@/lib/utils'

const LINKS = [
  { to: '/', label: 'Tổng quan', end: true },
  { to: '/subjects', label: 'Môn học', end: false },
  { to: '/guide', label: 'Định dạng file', end: false },
  { to: '/settings', label: 'Cài đặt', end: false },
]

/** Menu có vạch chỉ báo trượt mượt sang mục đang chọn (ý tưởng từ chanhdai.com/components/line-nav) */
function LineNav() {
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const active = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]')
      setBar(active ? { left: active.offsetLeft, width: active.offsetWidth } : null)
    }
    measure()
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure)
    return () => window.removeEventListener('resize', measure)
  }, [pathname])

  return (
    <nav ref={navRef} className="relative flex items-center gap-4 overflow-x-auto sm:gap-5">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) => cn('whitespace-nowrap py-4 text-[15px] font-medium transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {l.label}
        </NavLink>
      ))}
      <span
        aria-hidden
        className={cn(
          'absolute bottom-0 h-0.5 rounded-full bg-primary transition-all duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)]',
          bar ? 'opacity-100' : 'opacity-0',
        )}
        style={{ left: bar?.left ?? 0, width: bar?.width ?? 0 }}
      />
    </nav>
  )
}

export function Header({ onOpenMenu }: { onOpenMenu?: () => void }) {
  useStore()
  const { theme, toggle } = useTheme()
  const sound = getSettings().sound

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="flex items-center gap-3 px-3 sm:gap-6 sm:px-5">
        <Button variant="ghost" size="icon" className="text-muted-foreground lg:hidden" onClick={onOpenMenu} aria-label="Mở menu môn học">
          <Menu className="h-5 w-5" />
        </Button>
        <Link to="/" className="group hidden py-3 text-lg font-bold sm:block">
          Ôn<span className="inline-block text-primary transition-transform group-hover:-rotate-3 group-hover:scale-110">Trắc</span>Nghiệm
        </Link>
        <LineNav />
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={() => {
              saveSettings({ sound: !sound })
              if (!sound) setTimeout(feedbackCorrect, 0)
            }}
            aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            title={sound ? 'Tắt âm thanh khi trả lời' : 'Bật âm thanh khi trả lời'}
          >
            <IconSwap on={sound} a={<VolumeX className="h-[18px] w-[18px]" />} b={<Volume2 className="h-[18px] w-[18px]" />} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            onClick={toggle}
            aria-label="Đổi giao diện sáng/tối"
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
          >
            <IconSwap on={theme === 'dark'} a={<Moon className="h-[18px] w-[18px]" />} b={<Sun className="h-[18px] w-[18px]" />} />
          </Button>
        </div>
      </div>
    </header>
  )
}
