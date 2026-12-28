import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion as Data } from '../core/types'
import { Champion } from './Champion'

/** Champions offered at once while a name is typed. */
const MOST = 6

/** "kaisa" finds Kai'Sa, and "dr mundo" finds Dr. Mundo. */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export const championNamed = (champions: Data[], name: string) => champions.find((each) => plain(each.name) === plain(name))

/** Names that begin with the text first, then those that contain it. */
function search(champions: Data[], text: string, all: boolean): Data[] {
  const wanted = plain(text)
  if (all) return champions.filter(({ name }) => plain(name).includes(wanted))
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
  /** Every champion is offered before anything is typed, and they keep their order. For a short list. */
  all?: boolean
  /** What stands behind a name. */
  about?(champion: Data): string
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

/** A field that offers the matching champions while a name is typed. spec: POOL-007.S1, POOL-007.S7, CNTR-006.S1, CNTR-007.S5 */
export function ChampionSearch({ id, champions, value, onChange, onChoose, all = false, about, taken = NONE, attempt, label, ...field }: Props) {
  const { autoFocus, placeholder, invalid, describedBy } = field
  const { t } = useTranslation()
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  /** A name that was chosen before does not narrow the list when it is opened again. */
  const [typed, setTyped] = useState(false)
  const [marked, setAt] = useState(0)
  /** The player went through the list with the arrow keys. */
  const [moved, setMoved] = useState(false)
  const found = open ? search(champions, all && !typed ? '' : value, all) : []
  // New numbers can make the list shorter.
  const at = Math.min(marked, Math.max(0, found.length - 1))
  const optionId = (champion?: Data) => champion && `${id}-${champion.id}`

  // The marked one is the first again, so it has to be in sight.
  useLayoutEffect(() => {
    if (open) list.current!.scrollTop = 0
  }, [open, value])

  function choose(champion: Data) {
    if (taken.has(champion.id)) return
    onChoose(champion)
    setOpen(false)
  }
  function show() {
    if (open) return
    setTyped(value !== '' && !championNamed(champions, value))
    setAt(0)
    setMoved(false)
    setOpen(true)
  }
  function goTo(index: number) {
    setAt(index)
    setMoved(true)
    list.current!.children[index]!.scrollIntoView({ block: 'nearest' })
  }
  function press(event: KeyboardEvent) {
    const { key } = event
    if (key === 'ArrowDown' && !open) return show()
    if (found.length === 0) return
    // Leaving a list that was only opened chooses nothing.
    if (key === 'Tab') return void ((moved || (typed && value !== '')) && choose(found[at]!))
    if (key === 'ArrowDown') goTo((at + 1) % found.length)
    else if (key === 'ArrowUp') goTo((at + found.length - 1) % found.length)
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
          setMoved(false)
          setTyped(true)
          setOpen(true)
        }}
        onClick={show}
        onKeyDown={press}
        onBlur={() => setOpen(false)}
      />
      {/* The field keeps the focus, also when the list is scrolled with the mouse. */}
      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label={t('pool.dialog.champion')}
        tabIndex={-1}
        hidden={found.length === 0}
        onMouseDown={(event) => event.preventDefault()}
      >
        {found.map((champion, index) => (
          <li
            key={champion.id}
            id={optionId(champion)}
            role="option"
            aria-selected={index === at}
            aria-disabled={taken.has(champion.id)}
            onClick={() => choose(champion)}
          >
            <Champion champion={champion} attempt={attempt} />
            {taken.has(champion.id) ? <small>{t('pool.dialog.inPlan')}</small> : about && <small>{about(champion)}</small>}
          </li>
        ))}
      </ul>
    </div>
  )
}
