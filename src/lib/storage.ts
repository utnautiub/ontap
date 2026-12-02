/*
 * Lưu trữ localStorage + store đơn giản (subscribe/version) để React re-render
 * qua useSyncExternalStore.
 *
 * Khoá:
 *  tn.subjects         SubjectSummary[]
 *  tn.subject.<id>     Subject
 *  tn.progress.<id>    Progress
 *  tn.sessions         { key: Session } các bài đang làm dở (mỗi phần/đề một chỗ)
 *  tn.activeSession    key của bài đang mở
 *  tn.result           Session vừa nộp (để xem kết quả)
 *  tn.settings         Settings
 */
import type { ExamRecord, Progress, QStat, Session, Settings, Subject, SubjectSummary } from './types'

const K = {
  subjects: 'tn.subjects',
  subject: (id: string) => `tn.subject.${id}`,
  progress: (id: string) => `tn.progress.${id}`,
  session: 'tn.session', // phiên bản cũ, chỉ dùng để chuyển dữ liệu
  sessions: 'tn.sessions',
  active: 'tn.activeSession',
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
  accent: 'blue',
  reduceMotion: false,
  sidebarCollapsed: false,
  sidebarWidth: 272,
}
export function getSettings(): Settings {
  const stored = read<Partial<Settings>>(K.settings, {})
  const s = { ...DEFAULT_SETTINGS, ...stored }
  // Chỉ giữ màu đã lưu nếu người dùng tự chọn; còn lại theo màu mặc định hiện hành (Xanh dương)
  if (!stored.accentChosen) s.accent = DEFAULT_SETTINGS.accent
  return s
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
  const all = getSessionMap()
  const kept = Object.fromEntries(Object.entries(all).filter(([, s]) => s.subjectId !== id))
  write(K.sessions, kept)
  if (!kept[read<string | null>(K.active, null) ?? '']) write(K.active, null)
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

const MIN = 60_000
const DAY = 24 * 60 * MIN
/** Khoảng cách ôn lại theo mức thuộc 0..5: 10 phút, 1, 3, 7, 14, 30 ngày */
export const REVIEW_INTERVALS = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY]

/** Thời điểm đến hạn ôn lại của một câu (tương thích dữ liệu cũ chưa có box/due) */
export function dueAt(st: QStat) {
  if (st.due) return st.due
  const box = st.box ?? (st.last === 'c' ? 1 : 0)
  return st.t + REVIEW_INTERVALS[box]
}

export function recordAnswers(subjectId: string, results: { qid: string; correct: boolean; hard?: boolean }[]) {
  if (!results.length) return
  const p = getProgress(subjectId)
  const stats = { ...p.stats }
  const t = Date.now()
  for (const r of results) {
    const old: QStat | undefined = stats[r.qid]
    // Ôn tập ngắt quãng (hộp Leitner): đúng → lên 1 mức, hẹn ôn xa hơn; sai → về mức 0, ôn lại sau 10 phút
    const prevBox = old ? (old.box ?? (old.last === 'c' ? 1 : 0)) : 0
    // "Hơi khó" (thẻ ghi nhớ): tính là nhớ nhưng không lên mức → vẫn được hẹn ôn sớm
    const box = !r.correct ? 0 : r.hard ? Math.max(1, prevBox) : Math.min(REVIEW_INTERVALS.length - 1, prevBox + 1)
    stats[r.qid] = {
      c: (old?.c ?? 0) + (r.correct ? 1 : 0),
      w: (old?.w ?? 0) + (r.correct ? 0 : 1),
      last: r.correct ? 'c' : 'w',
      t,
      box,
      due: t + REVIEW_INTERVALS[box],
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

// ---------- bài đang làm ----------
/*
 * Mỗi phạm vi (một phần, một đề thi, ôn câu sai...) có chỗ lưu riêng theo `key`, nên có thể
 * đang làm dở nhiều bài cùng lúc: chuyển sang phần khác không mất vị trí của phần cũ.
 * "Bài đang mở" (active) là bài trang làm bài hiển thị.
 */
function getSessionMap(): Record<string, Session> {
  return read<Record<string, Session> | null>(K.sessions, null) ?? {}
}

/** Chuyển dữ liệu từ phiên bản cũ (chỉ lưu 1 bài) — chạy 1 lần khi web khởi động, không chạy trong lúc vẽ */
function migrateLegacySession() {
  try {
    const raw = localStorage.getItem(K.session)
    if (!raw) return
    const legacy = JSON.parse(raw) as Session | null
    localStorage.removeItem(K.session)
    if (!legacy || !Array.isArray(legacy.items)) return
    const s = { ...legacy, key: legacy.key ?? legacy.id }
    const map = JSON.parse(localStorage.getItem(K.sessions) || '{}') as Record<string, Session>
    if (!map[s.key]) map[s.key] = s
    localStorage.setItem(K.sessions, JSON.stringify(map))
    if (!localStorage.getItem(K.active)) localStorage.setItem(K.active, JSON.stringify(s.key))
  } catch {
    /* dữ liệu cũ hỏng: bỏ qua */
  }
}
if (typeof window !== 'undefined') migrateLegacySession()

/** Bài đang mở */
export function getSession(): Session | null {
  const key = read<string | null>(K.active, null)
  return key ? (getSessionMap()[key] ?? null) : null
}

/** Lưu bài và đặt làm bài đang mở. null = xoá bài đang mở (đã nộp / bỏ). */
export function saveSession(s: Session | null) {
  const map = { ...getSessionMap() }
  if (!s) {
    const key = read<string | null>(K.active, null)
    if (key) delete map[key]
    write(K.sessions, map)
    write(K.active, null)
    return
  }
  map[s.key] = { ...s, updatedAt: Date.now() }
  write(K.sessions, map)
  if (read<string | null>(K.active, null) !== s.key) write(K.active, s.key)
}

export function getSessionByKey(key: string): Session | null {
  return getSessionMap()[key] ?? null
}

export function deleteSession(key: string) {
  const map = { ...getSessionMap() }
  delete map[key]
  write(K.sessions, map)
  if (read<string | null>(K.active, null) === key) write(K.active, null)
}

/** Các bài đang làm dở (đã trả lời ít nhất 1 câu), mới nhất trước */
export function listSessions(): Session[] {
  return Object.values(getSessionMap())
    .filter((s) => Object.keys(s.answers).length > 0 || s.idx > 0)
    .sort((a, b) => (b.updatedAt ?? b.startedAt) - (a.updatedAt ?? a.startedAt))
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
