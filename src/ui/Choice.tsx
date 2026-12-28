interface Props<T extends string> {
  label: string
  value: T
  options: readonly (readonly [value: T, text: string])[]
  onChange(value: T): void
  className?: string
}

export function Choice<T extends string>({ label, value, options, onChange, className }: Props<T>) {
  return (
    <select
      className={className}
      aria-label={label}
      title={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  )
}
