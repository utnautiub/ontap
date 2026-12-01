import { parseQuizFile, type ParseOutput } from './parser'

export const ACCEPT = '.ts,.tsx,.js,.mjs,.cjs,.jsx,.json,.txt'
const MAX_SIZE = 8 * 1024 * 1024

export type ParsedFile = { fileName: string; name: string; result: ParseOutput }
export type FailedFile = { fileName: string; error: string }

export function baseName(fileName: string) {
  return fileName.replace(/\.(d\.)?[a-z]+$/i, '').replace(/[_-]+/g, ' ').trim() || fileName
}

export async function parseFiles(files: File[]): Promise<{ ok: ParsedFile[]; failed: FailedFile[] }> {
  const ok: ParsedFile[] = []
  const failed: FailedFile[] = []
  for (const f of files) {
    try {
      if (f.size > MAX_SIZE) throw new Error('File quá lớn (tối đa 8 MB).')
      const text = await f.text()
      const result = parseQuizFile(text, f.name)
      ok.push({ fileName: f.name, name: result.meta.title || baseName(f.name), result })
    } catch (e) {
      failed.push({ fileName: f.name, error: (e as Error).message })
    }
  }
  return { ok, failed }
}

export function parseText(text: string, name: string): ParsedFile {
  const result = parseQuizFile(text, '')
  return { fileName: name || 'dan-noi-dung.ts', name: name || result.meta.title || 'Bộ đề mới', result }
}
