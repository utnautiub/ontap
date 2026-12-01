import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, GraduationCap, PanelLeftClose, PanelLeftOpen, Plus, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useStore } from '@/hooks/useStore'
import { useSessionStarter } from '@/hooks/useSessionStarter'
import { getProgress, getSettings, getSubject, listSubjects, saveSettings } from '@/lib/storage'
import { createGroupExam, createGroupPractice } from '@/lib/quiz'
import type { SubjectSummary } from '@/lib/types'
import { cn, normalizeText } from '@/lib/utils'

export const SIDEBAR_MIN = 220
export const SIDEBAR_MAX = 460
export const SIDEBAR_DEFAULT = 272
const COLLAPSED = 64

function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '?') + (words[1]?.[0] ?? '')).toUpperCase()
}

function percentDone(s: SubjectSummary) {
  const done = Object.keys(getProgress(s.id).stats).length
  return s.count ? Math.min(100, Math.round((done / s.count) * 100)) : 0
}

/** Danh sách các phần (nhóm) của một môn: bấm để luyện ngay, nút "Thi" để thi riêng phần đó */
function GroupList({ subjectId, onStart }: { subjectId: string; onStart: (kind: 'practice' | 'exam', groupId: string) => void }) {
  const subject = getSubject(subjectId)
  if (!subject) return null
  const stats = getProgress(subjectId).stats
  return (
    <ul className="mb-1 ml-3 animate-fade-down space-y-px border-l pl-2">
      {subject.groups.map((g, i) => {
        const qs = subject.questions.filter((q) => q.group === g.id)
        const done = qs.filter((q) => stats[q.qid]).length
        const right = qs.filter((q) => stats[q.qid]?.last === 'c').length
        return (
          <li key={g.id} className="group/g relative">
            <button
              type="button"
              onClick={() => onStart('practice', g.id)}
              title={`Luyện tập: ${g.name} (${g.count} câu)`}
              className="flex w-full items-start gap-2 rounded-md py-1.5 pl-1.5 pr-2 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <span className="relative mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
                <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90">
                  <circle cx="12" cy="12" r="10" fill="none" strokeWidth="2.5" className="stroke-muted" />
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="stroke-primary transition-[stroke-dasharray] duration-700"
                    strokeDasharray={`${(right / Math.max(1, g.count)) * 62.8} 62.8`}
                  />
                </svg>
                <span className="text-[10px] font-semibold tabular-nums">{i + 1}</span>
              </span>
              {/* Tên phần dùng gần hết chiều ngang, tối đa 2 dòng; số câu nằm dòng dưới */}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 leading-snug">{g.name}</span>
                <span className="mt-0.5 block text-xs tabular-nums opacity-70">
                  đã làm {done}/{g.count}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onStart('exam', g.id)}
              title={`Thi thử riêng phần: ${g.name}`}
              className="absolute bottom-1 right-1 rounded border bg-background px-2 py-0.5 text-xs font-semibold text-primary opacity-0 shadow-sm transition-opacity hover:bg-primary hover:text-primary-foreground focus-visible:opacity-100 group-hover/g:opacity-100"
            >
              Thi
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function SidebarContent({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  useStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const activeId = /^\/s\/([^/]+)/.exec(pathname)?.[1] ?? null
  const subjects = listSubjects()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set(activeId ? [activeId] : []))
  const { start, dialog } = useSessionStarter()

  // Tự mở môn đang xem
  useEffect(() => {
    if (activeId) setOpen((o) => (o.has(activeId) ? o : new Set(o).add(activeId)))
  }, [activeId])

  const filtered = useMemo(() => {
    const t = normalizeText(query.trim())
    if (!t) return subjects
    return subjects.filter((s) => normalizeText(s.name + ' ' + s.fileName).includes(t))
  }, [subjects, query])

  const toggle = (id: string) =>
    setOpen((o) => {
      const n = new Set(o)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const startGroup = (subjectId: string) => (kind: 'practice' | 'exam', groupId: string) => {
    const subject = getSubject(subjectId)
    if (!subject) return
    const st = getSettings()
    const s =
      kind === 'practice'
        ? createGroupPractice(subject, groupId, { order: st.practiceOrder, shuffleOptions: st.shuffleOptions })
        : createGroupExam(subject, groupId, { shuffleOptions: st.shuffleOptions })
    onNavigate?.()
    start(s)
  }

  if (collapsed) {
    return (
      <div className="flex flex-1 flex-col items-center gap-2 overflow-y-auto py-3">
        {subjects.map((s) => (
          <Link
            key={s.id}
            to={`/s/${s.id}`}
            title={`${s.name} — ${s.count} câu`}
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-lg text-sm font-bold transition-all hover:scale-105',
              s.id === activeId ? 'bg-primary text-primary-foreground shadow' : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {initials(s.name)}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => navigate('/subjects', { state: { pick: Date.now() } })}
          title="Thêm môn học"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2 border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Plus className="h-4 w-4" />
        </button>
        {dialog}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 px-3 pb-2 pt-3">
        <p className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Môn học ({subjects.length})</p>
        {subjects.length > 4 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm môn…"
              className="h-9 w-full rounded-md border bg-transparent pl-8 pr-8 text-sm outline-none transition-colors focus:border-primary"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted" aria-label="Xoá tìm kiếm">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {filtered.length === 0 && (
          <p className="px-2 py-4 text-sm text-muted-foreground">{subjects.length ? 'Không tìm thấy môn nào.' : 'Chưa có môn học. Nạp file đề để bắt đầu.'}</p>
        )}
        <ul className="space-y-0.5">
          {filtered.map((s) => {
            const isOpen = open.has(s.id) || !!query
            const active = s.id === activeId
            const pct = percentDone(s)
            return (
              <li key={s.id}>
                <div
                  className={cn(
                    'group flex items-center rounded-md transition-colors',
                    active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    className="grid h-9 w-7 shrink-0 place-items-center text-muted-foreground"
                    aria-label={isOpen ? 'Thu gọn' : 'Mở các phần'}
                    aria-expanded={isOpen}
                  >
                    <ChevronRight className={cn('h-4 w-4 transition-transform duration-300', isOpen && 'rotate-90')} />
                  </button>
                  <Link
                    to={`/s/${s.id}`}
                    onClick={onNavigate}
                    title={s.name}
                    className={cn('min-w-0 flex-1 py-2 pr-2 text-sm', active ? 'font-semibold' : 'font-medium')}
                  >
                    <span className="block truncate">{s.name}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="text-[11px] tabular-nums text-muted-foreground">{pct}%</span>
                    </span>
                  </Link>
                </div>
                {isOpen && <GroupList subjectId={s.id} onStart={startGroup(s.id)} />}
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t p-3">
        <Button variant="outline" className="w-full justify-start" onClick={() => (onNavigate?.(), navigate('/subjects', { state: { pick: Date.now() } }))}>
          <Plus /> Thêm môn học
        </Button>
        <p className="mt-2 px-1 text-xs leading-snug text-muted-foreground">
          <GraduationCap className="mr-1 inline h-3.5 w-3.5" />
          Bấm vào một phần để luyện ngay, hoặc “Thi” để thi riêng phần đó.
        </p>
      </div>
      {dialog}
    </div>
  )
}

/** Thanh bên trên màn hình rộng: thu gọn được, kéo mép phải để đổi độ rộng */
export function AppSidebar() {
  useStore()
  const { sidebarCollapsed: collapsed, sidebarWidth } = getSettings()
  const [width, setWidth] = useState(sidebarWidth)
  const [resizing, setResizing] = useState(false)
  const startRef = useRef<{ x: number; w: number } | null>(null)

  useEffect(() => setWidth(sidebarWidth), [sidebarWidth])

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    startRef.current = { x: e.clientX, w: width }
    setResizing(true)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!startRef.current) return
    const w = Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, startRef.current.w + e.clientX - startRef.current.x)))
    setWidth(w)
  }
  const onPointerUp = () => {
    if (!startRef.current) return
    startRef.current = null
    setResizing(false)
    saveSettings({ sidebarWidth: Math.round(width) })
  }

  return (
    <aside
      className={cn(
        'sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-r bg-muted/20 lg:flex',
        !resizing && 'transition-[width] duration-300 ease-out',
      )}
      style={{ width: collapsed ? COLLAPSED : width }}
    >
      <div className={cn('flex items-center border-b px-2 py-1.5', collapsed ? 'justify-center' : 'justify-end')}>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground"
          onClick={() => saveSettings({ sidebarCollapsed: !collapsed })}
          title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </div>
      <SidebarContent collapsed={collapsed} />
      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi độ rộng menu"
          title="Kéo để đổi độ rộng · bấm đúp để đặt lại"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={() => saveSettings({ sidebarWidth: SIDEBAR_DEFAULT })}
          className={cn(
            'absolute -right-1.5 top-0 z-10 h-full w-3 cursor-col-resize after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-primary/60',
            resizing && 'after:bg-primary',
          )}
        />
      )}
    </aside>
  )
}
