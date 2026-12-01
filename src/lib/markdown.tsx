import { Fragment, type ReactNode } from 'react'

/** Render inline: **đậm**, *nghiêng*, `code` — React tự escape nên an toàn */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\*([^*\s][^*]*?)\*/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1] !== undefined) out.push(<strong key={`${keyBase}-${k++}`} className="font-semibold text-foreground">{m[1]}</strong>)
    else if (m[2] !== undefined)
      out.push(
        <code key={`${keyBase}-${k++}`} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {m[2]}
        </code>,
      )
    else out.push(<em key={`${keyBase}-${k++}`}>{m[3]}</em>)
    last = re.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.replace(/\r\n/g, '\n').split(/\n{2,}/)
  return (
    <div className={className}>
      {paragraphs.map((p, i) => {
        const lines = p.split('\n')
        // Một dòng chỉ gồm **Tiêu đề** => hiển thị như tiêu đề nhỏ
        return (
          <p key={i} className="mb-2 last:mb-0">
            {lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {/^\s*[-•]\s+/.test(line) ? <>• {inline(line.replace(/^\s*[-•]\s+/, ''), `${i}-${j}`)}</> : inline(line, `${i}-${j}`)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
