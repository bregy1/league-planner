import { useState, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'

interface Props {
  label: string
  /** The picture. Without one the ground stays plain. */
  face: Champion | null
  /** Above the title, in small. */
  about: ReactNode
  title: ReactNode
  /** Beside the title. */
  button?: ReactNode
  /** The one large number, a `Big`. */
  large: ReactNode
  onHold?(): void
  box: Ref<HTMLElement>
  children: ReactNode
  attempt: string
}

/** The box beside the board: a picture, one large number, and below it how that comes about. */
export function Panel({ label, face, about, title, button, large, onHold, box, children, attempt }: Props) {
  return (
    <aside ref={box} className="details" aria-label={label} onFocus={onHold}>
      <div className="shot">
        {face && <Artwork key={face.id} champion={face} attempt={attempt} />}
        <div className={face ? 'caption' : 'caption plain'}>
          <p>{about}</p>
          <div className="nameRow">
            {/* The keyboard goes on here when something was chosen inside the box, or on another page. */}
            <h2 tabIndex={-1}>{title}</h2>
            {button}
          </div>
          {large}
        </div>
      </div>
      {children}
    </aside>
  )
}

/** The one large number of the page. */
export function Big({ value, children }: { value: ReactNode; children: ReactNode }) {
  return (
    <p className="large">
      <strong>{value}</strong> <span>{children}</span>
    </p>
  )
}

/** Rows of a list that can be long. */
const MOST = 6

/** The first rows of a list that can be long, those that were asked for, and a button for all. */
export function Short<T>({ list, table, isAsked, locale }: { list: T[]; table(shown: T[]): ReactNode; isAsked?(row: T): boolean; locale: string }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  return (
    <>
      {table(all ? list : list.filter((row, i) => i < MOST || isAsked?.(row)))}
      {list.length > MOST && (
        <button type="button" className="small" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('stat.mostPlayed.fewer') : t('stat.mostPlayed.all', { n: wholeNumber(locale, list.length) })}
        </button>
      )}
    </>
  )
}

/** Picture, name, and what else is to say about it below. */
export function Named({ champions, children, attempt }: { champions: Champion[]; children?: ReactNode; attempt: string }) {
  return (
    <span className="ours">
      <span className="faces">
        {champions.map((champion) => (
          <Portrait key={champion.id} champion={champion} attempt={attempt} />
        ))}
      </span>
      <span>
        {champions.map(({ name }) => name).join(' + ')}
        {children !== undefined && <small>{children}</small>}
      </span>
    </span>
  )
}

/** The head of a column that explains itself. */
export function Column({ text, meaning }: { text: string; meaning: string }) {
  return (
    <th scope="col">
      <Tip className="term" text={meaning}>
        {text}
      </Tip>
    </th>
  )
}
