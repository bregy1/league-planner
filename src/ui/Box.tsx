import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  /** Its kind of colour. */
  className: string
  hint?: string
  button?: ReactNode
  children: ReactNode
}

/** A box whose rows can leave it with a click. The keyboard then goes on with the row that takes their place. spec: NFR-ACC-001.S1 */
export function Box({ title, className, hint, button, children }: Props) {
  const box = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  /** The row with the focus, or null when the focus is somewhere else. */
  const row = useRef<number | null>(null)
  const rows = () => [...box.current!.querySelectorAll('tbody tr')]
  useEffect(() => {
    if (row.current === null || document.activeElement !== document.body) return
    const all = rows()
    const at = Math.max(0, row.current)
    const next = [...all.slice(at), ...all.slice(0, at).reverse()].map((each) => each.querySelector('button')).find(Boolean)
    ;(next ?? heading.current)?.focus({ preventScroll: true })
  })
  return (
    <section
      ref={box}
      className={`panel flush ${className}`}
      aria-label={title}
      onFocus={({ target }) => (row.current = rows().indexOf(target.closest('tr')!))}
      onBlur={() => (row.current = null)}
    >
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {hint && <span className="hint">{hint}</span>}
        {button}
      </header>
      {children}
    </section>
  )
}
