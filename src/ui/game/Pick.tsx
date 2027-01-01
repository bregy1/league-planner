interface Props<Option extends string> {
  label: string
  options: readonly Option[]
  now: Option
  textOf(option: Option): string
  onPick(option: Option): void
}

/** One of several, side by side. */
export function Pick<Option extends string>({ label, options, now, textOf, onPick }: Props<Option>) {
  return (
    <div className="gd-choice" role="group" aria-label={label}>
      {options.map((each) => (
        <button key={each} type="button" aria-pressed={each === now} onClick={() => onPick(each)}>
          {textOf(each)}
        </button>
      ))}
    </div>
  )
}
