import { useId, useRef, type ButtonHTMLAttributes, type SyntheticEvent } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  text: string
  /** The name of a button that shows no text. */
  label?: string
}

/** A button that explains itself when pointed at or reached by keyboard. spec: STAT-003.S4 */
export function Tip({ text, label, children, onFocus, ...rest }: Props) {
  const id = useId()
  const tip = useRef<HTMLSpanElement>(null)
  const show = ({ currentTarget }: SyntheticEvent<HTMLElement>) =>
    tip.current?.togglePopover({ force: true, source: currentTarget })
  const hide = () => tip.current?.togglePopover(false)
  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-describedby={id}
        {...rest}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={(event) => {
          show(event)
          onFocus?.(event)
        }}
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
