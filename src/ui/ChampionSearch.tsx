import { useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion as Data } from '../core/types'
import { Champion } from './Champion'

/** Champions offered at once. */
const MOST = 6

/** "kaisa" finds Kai'Sa, and "dr mundo" finds Dr. Mundo. */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export const championNamed = (champions: Data[], name: string) => champions.find((each) => plain(each.name) === plain(name))

/** Names that begin with the text first, then those that contain it. */
function search(champions: Data[], text: string): Data[] {
  const wanted = plain(text)
  if (!wanted) return []
  const found = champions.filter(({ name }) => plain(name).includes(wanted))
  const begins = (champion: Data) => Number(plain(champion.name).startsWith(wanted))
  return found.toSorted((a, b) => begins(b) - begins(a)).slice(0, MOST)
}

interface Props {
  id: string
  champions: Data[]
  value: string
  onChange(value: string): void
  onChoose(champion: Data): void
  /** Already in the learning plan, so not to be chosen again. */
  taken?: ReadonlySet<number>
  attempt: string
  autoFocus?: boolean
  /** The name of a field without a visible label. */
  label?: string
  placeholder: string
  invalid?: boolean
  describedBy?: string
}

const NONE: ReadonlySet<number> = new Set()

/** A field that offers the matching champions while a name is typed. spec: POOL-007.S1, CNTR-006.S1 */
export function ChampionSearch({ id, champions, value, onChange, onChoose, taken = NONE, attempt, label, ...field }: Props) {
  const { autoFocus, placeholder, invalid, describedBy } = field
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const found = open ? search(champions, value) : []
  const optionId = (champion?: Data) => champion && `${id}-${champion.id}`

  function choose(champion: Data) {
    if (taken.has(champion.id)) return
    onChoose(champion)
    setOpen(false)
  }
  function press(event: KeyboardEvent) {
    const { key } = event
    if (key === 'ArrowDown' && !open) return setOpen(true)
    if (found.length === 0) return
    if (key === 'Tab') return choose(found[at]!)
    if (key === 'ArrowDown') setAt((at + 1) % found.length)
    else if (key === 'ArrowUp') setAt((at + found.length - 1) % found.length)
    else if (key === 'Enter') choose(found[at]!)
    else if (key === 'Escape') setOpen(false)
    else return
    // Enter must not send the form yet, and Escape not close the dialog.
    event.preventDefault()
  }
  return (
    <div className="search">
      <input
        id={id}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={found.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={optionId(found[at])}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setAt(0)
          setOpen(true)
        }}
        onKeyDown={press}
        onBlur={() => setOpen(false)}
      />
      <ul id={`${id}-list`} role="listbox" aria-label={t('pool.dialog.champion')} hidden={found.length === 0}>
        {found.map((champion, index) => (
          <li
            key={champion.id}
            id={optionId(champion)}
            role="option"
            aria-selected={index === at}
            aria-disabled={taken.has(champion.id)}
            // The field keeps the focus.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(champion)}
          >
            <Champion champion={champion} attempt={attempt} />
            {taken.has(champion.id) && <small>{t('pool.dialog.inPlan')}</small>}
          </li>
        ))}
      </ul>
    </div>
  )
}
