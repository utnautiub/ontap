import { useRef, useState } from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

/**
 * Thanh trượt "co giãn": kéo quá hai đầu thì thanh giãn ra như dây chun rồi bật về
 * (ý tưởng từ chanhdai.com/components/elastic-slider).
 */
export function ElasticSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  format = (v: number) => String(v),
  id,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  label: string
  format?: (v: number) => string
  id?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [stretch, setStretch] = useState(0) // px, âm = kéo quá bên trái
  const [dragging, setDragging] = useState(false)

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    let over = 0
    if (e.clientX > r.right) over = e.clientX - r.right
    else if (e.clientX < r.left) over = e.clientX - r.left
    // Càng kéo xa càng khó giãn (giống dây chun)
    const s = Math.sign(over) * Math.min(28, Math.sqrt(Math.abs(over)) * 3)
    setStretch(s)
  }
  const release = () => {
    setDragging(false)
    setStretch(0)
  }

  const scale = 1 + Math.abs(stretch) / 400
  const v = Math.min(max, Math.max(min, value))

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-base">
          {label}
        </label>
        <span key={v} className="animate-pop text-lg font-bold tabular-nums text-primary">
          {format(v)}
        </span>
      </div>
      <div
        ref={ref}
        onPointerDown={() => setDragging(true)}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        className="py-2"
      >
        <SliderPrimitive.Root
          id={id}
          value={[v]}
          min={min}
          max={max}
          step={step}
          onValueChange={([n]) => onChange(n)}
          className={cn(
            'relative flex h-5 w-full touch-none select-none items-center',
            !dragging && 'transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.8,0.64,1)]',
          )}
          style={{
            transform: `translateX(${stretch / 2}px) scaleX(${scale}) scaleY(${1 / Math.sqrt(scale)})`,
            transformOrigin: stretch >= 0 ? 'left center' : 'right center',
          }}
          aria-label={label}
        >
          <SliderPrimitive.Track className={cn('relative h-2 w-full grow overflow-hidden rounded-full bg-primary/15 transition-[height]', dragging && 'h-3')}>
            <SliderPrimitive.Range className="absolute h-full rounded-full bg-gradient-to-r from-primary/70 to-primary" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            className={cn(
              'block h-5 w-5 rounded-full border-2 border-primary bg-background shadow transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30',
              dragging ? 'scale-125' : 'hover:scale-110',
            )}
          />
        </SliderPrimitive.Root>
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  )
}
