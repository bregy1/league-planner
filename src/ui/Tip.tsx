import { useId, useRef, type ReactNode, type SyntheticEvent } from 'react'

interface Props {
  text: string
  className?: string
  /** The name of a button that shows no text. */
  label?: string
  onClick?(): void
  children: ReactNode
}

/** A button that explains itself when pointed at or reached by keyboard. spec: STAT-003.S4 */
export function Tip({ text, className, label, onClick, children }: Props) {
  const id = useId()
  const tip = useRef<HTMLSpanElement>(null)
  const show = ({ currentTarget }: SyntheticEvent<HTMLElement>) =>
    tip.current?.togglePopover({ force: true, source: currentTarget })
  const hide = () => tip.current?.togglePopover(false)
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-describedby={id}
        onClick={onClick}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={(event) => event.key === 'Escape' && hide()}
      >
        {children}
      </button>
      <span ref={tip} id={id} role="tooltip" popover="manual" className="tip">
        {text}
      </span>
    </>
  )
}
