interface Props {
  text: string
  meaning: string
  checked: boolean
  onChange(checked: boolean): void
}

export function Tick({ text, meaning, checked, onChange }: Props) {
  return (
    <label className="tick" title={meaning}>
      <input type="checkbox" checked={checked} onChange={({ target }) => onChange(target.checked)} />
      {text}
    </label>
  )
}
