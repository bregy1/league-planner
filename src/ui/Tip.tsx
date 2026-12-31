import { useCallback, useEffect, useId, useRef, type ButtonHTMLAttributes, type SyntheticEvent } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  text: string
  /** The name of a button that shows no text. */
  label?: string
}

/** A button that explains itself when pointed at, pressed or reached by keyboard. spec: STAT-003.S4, SCOUT-049.S1 */
export function Tip({ text, label, children, onFocus, onClick, ...rest }: Props) {
  const id = useId()
  const tip = useRef<HTMLSpanElement>(null)
  // For the whole page, because the keyboard can be elsewhere while the mouse points here.
  const onEscape = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Escape') tip.current?.togglePopover(false)
  }, [])
  useEffect(() => () => removeEventListener('keydown', onEscape), [onEscape])
  const show = ({ currentTarget }: SyntheticEvent<HTMLElement>) => {
    tip.current?.togglePopover({ force: true, source: currentTarget })
    addEventListener('keydown', onEscape)
  }
  const hide = () => {
    tip.current?.togglePopover(false)
    removeEventListener('keydown', onEscape)
  }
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
        onClick={(event) => {
          show(event)
          onClick?.(event)
        }}
      >
        {children}
      </button>
      <span ref={tip} id={id} role="tooltip" popover="manual" className="tip">
        {text}
      </span>
    </>
  )
}
