import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { IconSwap } from '@/components/IconSwap'
import { cn } from '@/lib/utils'

/** Nút sao chép: icon đổi sang dấu ✓ và chữ "Đã chép" trong 1,6 giây (ý tưởng từ chanhdai.com/components/copy-button) */
export function CopyButton({ text, label = 'Sao chép', className, ...props }: { text: string; label?: string } & Omit<ButtonProps, 'onClick'>) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setDone(false), 1600)
    return () => clearTimeout(t)
  }, [done])

  return (
    <Button
      {...props}
      className={cn(done && 'border-primary text-primary', className)}
      onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true))}
    >
      <IconSwap on={done} a={<Copy className="h-4 w-4" />} b={<Check className="h-4 w-4" strokeWidth={3} />} className="h-4 w-4" />
      <span key={String(done)} className="animate-fade-down">
        {done ? 'Đã chép' : label}
      </span>
    </Button>
  )
}
