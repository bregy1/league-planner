import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react'
import { stays } from './stays'

interface Props<Part extends string> {
  label: string
  parts: readonly Part[]
  part: Part
  nameOf(part: Part): string
  onPart(part: Part): void
  /** What stands at the right end. */
  children?: ReactNode
}

/** The parts of a page, one at a time. They stay at the top while the page scrolls. spec: SCOUT-052 */
export function Parts<Part extends string>({ label, parts, part, nameOf, onPart, children }: Props<Part>) {
  const bar = useRef<HTMLDivElement>(null)
  const shown = useRef(part)
  const attach = useCallback((row: HTMLDivElement | null) => {
    bar.current = row
    return stays(row)
  }, [])
  /** spec: SCOUT-052.S4 */
  useLayoutEffect(() => {
    if (shown.current === part) return
    shown.current = part
    const row = bar.current!
    const first = row.nextElementSibling as HTMLElement | null
    if (!first) return
    const gap = parseFloat(getComputedStyle(row.parentElement!).rowGap) || 0
    // Where it stands on the page, also when it is a row that stays.
    first.style.position = 'relative'
    first.style.top = '0'
    const hidden = row.getBoundingClientRect().bottom + gap - first.getBoundingClientRect().top
    first.style.position = ''
    first.style.top = ''
    if (hidden > 0) row.closest('.page')!.scrollTop -= hidden
  }, [part])
  return (
    <div ref={attach} className="an-bar">
      <div className="an-parts" role="group" aria-label={label}>
        {parts.map((each) => (
          <button key={each} type="button" aria-pressed={part === each} onClick={() => onPart(each)}>
            {nameOf(each)}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
