interface Props {
  text: string
  meaning: string
  checked: boolean
  onChange(checked: boolean): void
  className?: string
}

export function Tick({ text, meaning, checked, onChange, className = '' }: Props) {
  return (
    <label className={`tick ${className}`} title={meaning}>
      <input type="checkbox" checked={checked} onChange={({ target }) => onChange(target.checked)} />
      {text}
    </label>
  )
}
