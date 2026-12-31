import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'

export interface Found {
  /** No heading: the group needs none. */
  heading?: string
  items: { key: string; content: ReactNode }[]
}

interface Props {
  id: string
  /** The name of the field, and of its list. */
  label: string
  value: string
  onChange(value: string): void
  groups: Found[]
  onPick(key: string): void
  /** The entry that is open on the page. */
  open?: string
  input?: Ref<HTMLInputElement>
}

/** A field with its matches below it, which the arrow keys go through and Enter picks, as in the search for a champion. spec: SCOUT-038.S2, SCOUT-040.S3 */
export function Finder({ id, label, value, onChange, groups, onPick, open, input }: Props) {
  const [marked, setAt] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const keys = groups.flatMap(({ items }) => items.map(({ key }) => key))
  // The list can have become shorter.
  const at = Math.min(marked, Math.max(0, keys.length - 1))
  const optionId = (key: string) => `${id}-${key}`
  useEffect(() => {
    setAt(0)
    list.current?.scrollTo({ top: 0 })
  }, [value])

  function goTo(index: number) {
    setAt(index)
    document.getElementById(optionId(keys[index]!))?.scrollIntoView({ block: 'nearest' })
  }
  function press(event: KeyboardEvent) {
    const { key } = event
    if (keys.length === 0) return
    if (key === 'ArrowDown') goTo((at + 1) % keys.length)
    else if (key === 'ArrowUp') goTo((at + keys.length - 1) % keys.length)
    else if (key === 'Enter') onPick(keys[at]!)
    else return
    event.preventDefault()
  }
  return (
    <div className="finder">
      <input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={keys.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={keys[at] === undefined ? undefined : optionId(keys[at])}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={press}
      />
      {/* The field keeps the focus, also when the list is scrolled with the mouse. */}
      <div ref={list} id={`${id}-list`} role="listbox" aria-label={label} tabIndex={-1} hidden={keys.length === 0} onMouseDown={(event) => event.preventDefault()}>
        {groups.map(
          ({ heading, items }) =>
            items.length > 0 && (
              <div key={heading ?? ''} role="group" aria-label={heading}>
                {heading && <h3 aria-hidden="true">{heading}</h3>}
                {items.map((item) => (
                  <div
                    key={item.key}
                    id={optionId(item.key)}
                    role="option"
                    aria-selected={item.key === keys[at]}
                    data-open={item.key === open || undefined}
                    onClick={() => {
                      setAt(keys.indexOf(item.key))
                      onPick(item.key)
                    }}
                  >
                    {item.content}
                  </div>
                ))}
              </div>
            ),
        )}
      </div>
    </div>
  )
}
