import { useSyncExternalStore } from 'react'
import { Toaster as Sonner } from 'sonner'
import { useTheme } from '@/hooks/useTheme'

type ToasterProps = React.ComponentProps<typeof Sonner>

export function Toaster(props: ToasterProps) {
  const { theme } = useTheme()
  const mobile = useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia('(max-width: 767px)')
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia('(max-width: 767px)').matches,
  )
  return (
    <Sonner
      theme={theme}
      // Điện thoại: hiện ở dưới, ngay trên thanh "Câu trước/Câu tiếp", không che đầu màn hình
      position={mobile ? 'bottom-center' : 'top-center'}
      mobileOffset={{ bottom: 88 }}
      duration={2200}
      richColors
      closeButton
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: 'group toast !pr-10 text-base group-[.toaster]:border-border group-[.toaster]:shadow-lg',
          description: 'group-[.toast]:text-muted-foreground',
          // Nút X của thông báo: to hơn mặc định (20px → 28px)
          closeButton: '!left-auto !right-1 !top-1 !h-7 !w-7 !translate-x-0 !translate-y-0 !border-0 !bg-transparent hover:!bg-muted [&>svg]:!h-4 [&>svg]:!w-4',
        },
      }}
      {...props}
    />
  )
}
