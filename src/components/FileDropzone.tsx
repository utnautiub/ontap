import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ACCEPT } from '@/lib/importFiles'
import { cn } from '@/lib/utils'

type Props = {
  onFiles: (files: File[]) => void
  onPaste?: (text: string, name: string) => void
  compact?: boolean
  /** Đổi giá trị này để tự mở hộp chọn file (vd. bấm "Thêm môn học" ở menu) */
  openSignal?: number
  title?: string
  hint?: string
}

export function FileDropzone({ onFiles, onPaste, compact, title, hint, openSignal }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!openSignal) return
    boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    inputRef.current?.click()
  }, [openSignal])
  const [drag, setDrag] = useState(false)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [text, setText] = useState('')
  const [name, setName] = useState('')

  const handle = (list: FileList | null) => {
    const files = list ? Array.from(list) : []
    if (files.length) onFiles(files)
  }

  return (
    <>
      <div
        ref={boxRef}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          handle(e.dataTransfer.files)
        }}
        className={cn(
          'flex cursor-pointer flex-col gap-4 rounded-2xl border-2 border-dashed transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @xl:flex-row @xl:items-center @xl:justify-between',
          compact ? 'px-5 py-5' : 'px-6 py-8',
          drag ? 'scale-[1.015] border-primary bg-accent' : 'border-border bg-card/60 hover:border-primary/60 hover:bg-accent/40',
        )}
      >
        <div className="space-y-1">
          <p className="text-lg font-semibold">{drag ? 'Thả file vào đây' : title ?? 'Kéo thả file bộ đề vào đây'}</p>
          <p className="text-muted-foreground">{hint ?? 'File .ts, .js hoặc .json. Mỗi file là một môn học, chọn được nhiều file một lúc.'}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
          <Button size="lg" onClick={() => inputRef.current?.click()}>
            Chọn file
          </Button>
          {onPaste && (
            <Button size="lg" variant="outline" onClick={() => setPasteOpen(true)}>
              Dán nội dung
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            handle(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {onPaste && (
        <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Dán nội dung bộ đề</DialogTitle>
              <DialogDescription>Dán toàn bộ nội dung file .ts / .js / .json vào ô bên dưới.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="paste-name">Tên môn học</Label>
              <Input id="paste-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Tổng đài & chuyển mạch" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="paste-text">Nội dung</Label>
              <Textarea
                id="paste-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="h-64 font-mono text-xs"
                placeholder={'export const QUESTIONS = [\n  { "q": "...", "opts": ["...", "..."], "answer": "a" }\n]'}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPasteOpen(false)}>
                Huỷ
              </Button>
              <Button
                disabled={!text.trim()}
                onClick={() => {
                  onPaste(text, name.trim())
                  setPasteOpen(false)
                  setText('')
                  setName('')
                }}
              >
                Nạp bộ đề
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
