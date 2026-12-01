/*
 * Lưu trữ localStorage + store đơn giản (subscribe/version) để React re-render
 * qua useSyncExternalStore.
 *
 * Khoá:
 *  tn.subjects         SubjectSummary[]
 *  tn.subject.<id>     Subject
 *  tn.progress.<id>    Progress
 *  tn.session          Session đang làm dở
 *  tn.result           Session vừa nộp (để xem kết quả)
 *  tn.settings         Settings
 */
import type { ExamRecord, Progress, QStat, Session, Settings, Subject, SubjectSummary } from './types'

const K = {
  subjects: 'tn.subjects',
  subject: (id: string) => `tn.subject.${id}`,
  progress: (id: string) => `tn.progress.${id}`,
  session: 'tn.session',
  result: 'tn.result',
  settings: 'tn.settings',
}

// ---------- store ----------
const listeners = new Set<() => void>()
let version = 0
export function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export function getVersion() {
  return version
}
function emit() {
  version++
  listeners.forEach((l) => l())
}

// Đồng bộ giữa các tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith('tn.')) {
      cache.clear()
      emit()
    }
  })
}

export class StorageFullError extends Error {}

const cache = new Map<string, unknown>()

function read<T>(key: string, fallback: T): T {
  if (cache.has(key)) return cache.get(key) as T
  let v: T = fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw != null) v = JSON.parse(raw) as T
  } catch {
    v = fallback
  }
  cache.set(key, v)
  return v
}

function write(key: string, value: unknown) {
  try {
    if (value === undefined || value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    if (e instanceof DOMException && /quota/i.test(e.name + e.message)) {
      throw new StorageFullError('Bộ nhớ trình duyệt đã đầy. Hãy xoá bớt môn học không dùng.')
    }
    throw e
  }
  if (value === undefined || value === null) cache.delete(key)
  else cache.set(key, value)
  emit()
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

// ---------- settings ----------
export const DEFAULT_SETTINGS: Settings = {
  shuffleOptions: true,
  practiceOrder: 'seq',
  autoNext: 0,
  repeatWrong: true,
  explanation: 'always',
  confirmSubmit: true,
  shortcuts: true,
  dailyGoal: 20,
  sound: false,
  haptics: true,
  fontScale: 'md',
  reduceMotion: false,
  sidebarCollapsed: false,
  sidebarWidth: 272,
}
export function getSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) }
}
export function saveSettings(patch: Partial<Settings>) {
  write(K.settings, { ...getSettings(), ...patch })
}
export function resetSettings() {
  const { theme } = getSettings()
  write(K.settings, theme ? { theme } : {})
}

// ---------- sao lưu ----------
const BACKUP_KIND = 'trac-nghiem-backup'

/** Toàn bộ dữ liệu (môn học, tiến độ, cài đặt) thành một chuỗi JSON để tải về */
export function exportAll(): string {
  const data: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith('tn.')) data[k] = JSON.parse(localStorage.getItem(k) || 'null')
  }
  return JSON.stringify({ kind: BACKUP_KIND, version: 1, exportedAt: new Date().toISOString(), data }, null, 2)
}

/** Khôi phục từ bản sao lưu (ghi đè dữ liệu hiện tại). Trả về số môn học khôi phục được. */
export function importAll(json: string): number {
  const obj = JSON.parse(json)
  if (!obj || obj.kind !== BACKUP_KIND || typeof obj.data !== 'object') throw new Error('File không phải bản sao lưu của web này.')
  clearAll(false)
  for (const [k, v] of Object.entries(obj.data as Record<string, unknown>)) {
    if (k.startsWith('tn.')) localStorage.setItem(k, JSON.stringify(v))
  }
  cache.clear()
  emit()
  return listSubjects().length
}

/** Xoá toàn bộ dữ liệu của web trong trình duyệt */
export function clearAll(notify = true) {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith('tn.')) keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
  cache.clear()
  if (notify) emit()
}

/** Dung lượng đang dùng (KB) */
export function storageUsageKB() {
  let n = 0
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith('tn.')) n += k.length + (localStorage.getItem(k)?.length ?? 0)
  }
  return Math.round((n * 2) / 1024)
}

// ---------- subjects ----------
export function listSubjects(): SubjectSummary[] {
  return read<SubjectSummary[]>(K.subjects, [])
}

export function getSubject(id: string): Subject | null {
  return read<Subject | null>(K.subject(id), null)
}

function summarize(s: Subject): SubjectSummary {
  return {
    id: s.id,
    name: s.name,
    fileName: s.fileName,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    count: s.questions.length,
    groupCount: s.groups.length,
  }
}

export function addSubject(data: Omit<Subject, 'id' | 'createdAt' | 'updatedAt'>): Subject {
  const now = Date.now()
  const s: Subject = { ...data, id: uid(), createdAt: now, updatedAt: now }
  write(K.subject(s.id), s)
  write(K.subjects, [summarize(s), ...listSubjects()])
  return s
}

/** Thay nội dung môn (giữ id → giữ tiến độ các câu cùng qid) */
export function replaceSubject(id: string, data: Omit<Subject, 'id' | 'createdAt' | 'updatedAt' | 'name'>): Subject | null {
  const old = getSubject(id)
  if (!old) return null
  const s: Subject = { ...old, ...data, updatedAt: Date.now() }
  write(K.subject(id), s)
  write(
    K.subjects,
    listSubjects().map((x) => (x.id === id ? summarize(s) : x)),
  )
  // Bỏ thống kê/đánh dấu của câu không còn tồn tại
  const ids = new Set(s.questions.map((q) => q.qid))
  const p = getProgress(id)
  const stats: Progress['stats'] = {}
  for (const k of Object.keys(p.stats)) if (ids.has(k)) stats[k] = p.stats[k]
  saveProgress(id, { ...p, stats, marks: p.marks.filter((m) => ids.has(m)) })
  return s
}

export function renameSubject(id: string, name: string) {
  const s = getSubject(id)
  if (!s) return
  const n = { ...s, name, updatedAt: Date.now() }
  write(K.subject(id), n)
  write(
    K.subjects,
    listSubjects().map((x) => (x.id === id ? summarize(n) : x)),
  )
}

export function deleteSubject(id: string) {
  write(K.subject(id), null)
  write(K.progress(id), null)
  write(
    K.subjects,
    listSubjects().filter((x) => x.id !== id),
  )
  const sess = getSession()
  if (sess && sess.subjectId === id) write(K.session, null)
  const res = getResult()
  if (res && res.subjectId === id) write(K.result, null)
}

// ---------- progress ----------
const EMPTY_PROGRESS: Progress = { stats: {}, marks: [], exams: [] }
export function getProgress(id: string): Progress {
  return read<Progress>(K.progress(id), EMPTY_PROGRESS)
}
function saveProgress(id: string, p: Progress) {
  write(K.progress(id), p)
}

export function recordAnswers(subjectId: string, results: { qid: string; correct: boolean }[]) {
  if (!results.length) return
  const p = getProgress(subjectId)
  const stats = { ...p.stats }
  const t = Date.now()
  for (const r of results) {
    const old: QStat = stats[r.qid] || { c: 0, w: 0, last: 'c', t }
    stats[r.qid] = {
      c: old.c + (r.correct ? 1 : 0),
      w: old.w + (r.correct ? 0 : 1),
      last: r.correct ? 'c' : 'w',
      t,
    }
  }
  saveProgress(subjectId, { ...p, stats })
  logActivity(results.length, results.filter((r) => r.correct).length)
}

// ---------- nhật ký học theo ngày (cho trang Tổng quan) ----------
export type DayActivity = { n: number; c: number }
const ACTIVITY_KEY = 'tn.activity'

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function getActivity(): Record<string, DayActivity> {
  return read<Record<string, DayActivity>>(ACTIVITY_KEY, {})
}
function logActivity(n: number, c: number) {
  const a = { ...getActivity() }
  const k = dayKey()
  const cur = a[k] || { n: 0, c: 0 }
  a[k] = { n: cur.n + n, c: cur.c + c }
  write(ACTIVITY_KEY, a)
}

export function toggleMark(subjectId: string, qid: string): boolean {
  const p = getProgress(subjectId)
  const has = p.marks.includes(qid)
  saveProgress(subjectId, { ...p, marks: has ? p.marks.filter((m) => m !== qid) : [...p.marks, qid] })
  return !has
}

export function addExamRecord(subjectId: string, rec: ExamRecord) {
  const p = getProgress(subjectId)
  saveProgress(subjectId, { ...p, exams: [rec, ...p.exams].slice(0, 50) })
}

export function resetProgress(subjectId: string) {
  saveProgress(subjectId, EMPTY_PROGRESS)
}

// ---------- session ----------
export function getSession(): Session | null {
  return read<Session | null>(K.session, null)
}
export function saveSession(s: Session | null) {
  write(K.session, s)
}
export function getResult(): Session | null {
  return read<Session | null>(K.result, null)
}
export function saveResult(s: Session | null) {
  write(K.result, s)
}

export function newId() {
  return uid()
}
