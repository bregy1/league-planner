import type { KeyboardEvent } from 'react'

interface Props<T extends string> {
  label: string
  value: T
  options: readonly (readonly [value: T, text: string])[]
  onChange(value: T): void
  className?: string
  id?: string
  /** What the pointer gets, when it is not the name of the field. */
  title?: string
  /** For a choice that is stored: the keys open the list, where a closed one would take the next value at once. */
  opensFirst?: boolean
}

function openList(event: KeyboardEvent<HTMLSelectElement>) {
  const { key, ctrlKey, altKey, metaKey } = event
  if (ctrlKey || altKey || metaKey || !/^(Arrow.*|Page.*|Home|End|[^ ])$/.test(key)) return
  event.preventDefault()
  event.currentTarget.showPicker()
}

export function Choice<T extends string>({ label, value, options, onChange, className, id, title = label, opensFirst = false }: Props<T>) {
  return (
    <select
      id={id}
      className={className}
      aria-label={label}
      title={title}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      onKeyDown={opensFirst ? openList : undefined}
    >
      {options.map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  )
}
