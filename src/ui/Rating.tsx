import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'

const STEPS = [1, 2, 3, 4, 5]
const MOVES: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }

interface Props {
  /** Of which champion. */
  name: string
  value: number | null
  onChange(value: number | null): void
}

/** One stop for the Tab key; the arrow keys move, Enter and Space choose. spec: POOL-005 */
export function Rating({ name, value, onChange }: Props) {
  const { t } = useTranslation()
  function move(event: KeyboardEvent<HTMLElement>) {
    const step = MOVES[event.key]
    if (!step) return
    event.preventDefault()
    const boxes = [...event.currentTarget.querySelectorAll('button')]
    boxes[boxes.indexOf(event.target as HTMLButtonElement) + step]?.focus()
  }
  return (
    <span className="rating" role="radiogroup" aria-label={t('pool.rating.of', { name })} onKeyDown={move}>
      {STEPS.map((step) => (
        <button
          key={step}
          type="button"
          role="radio"
          className={value !== null && step <= value ? 'on' : undefined}
          aria-checked={step === value}
          aria-label={t('pool.rating.value', { n: step })}
          tabIndex={step === (value ?? 1) ? 0 : -1}
          // The chosen one again takes the rating away.
          onClick={() => onChange(step === value ? null : step)}
        />
      ))}
    </span>
  )
}
