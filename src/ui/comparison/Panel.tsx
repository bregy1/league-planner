import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'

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

/** The first rows of a list that can be long, and a button for all. */
export function Short<T>({ list, table, locale }: { list: T[]; table(shown: T[]): ReactNode; locale: string }) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  return (
    <>
      {table(all ? list : list.slice(0, MOST))}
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
