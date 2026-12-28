import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ComparisonPage } from '../../core/team'
import type { Champion } from '../../core/types'
import { ChampionSearch } from '../ChampionSearch'
import { laneOf, usesIn, type Chosen } from './chosen'

interface Props {
  page: ComparisonPage
  /** Every champion of the game. */
  champions: Champion[]
  /** Null: neither team shows a champion with this name. */
  onFind(chosen: Chosen | null, name: string): void
  fieldId: string
  attempt: string
}

/** The quick way to a champion they picked. spec: SCOUT-019 */
export function Find({ page, champions, onFind, fieldId, attempt }: Props) {
  const { t } = useTranslation()
  const said = useId()
  const [text, setText] = useState('')
  const [missing, setMissing] = useState<string | null>(null)
  // Theirs first, because the field is about their pick, and each champion where it is played most. The others are named beside it.
  const places = new Map<number, Chosen & { name: string; of: string }>()
  for (const { side, role, champion, use } of [...usesIn(page, 'them').toSorted((a, b) => b.use.share - a.use.share), ...usesIn(page, 'us')]) {
    const of = t(`comparison.who.${side}`, { role: t(`role.${role}`), name: laneOf(page, role)[side]?.name })
    const first = places.get(champion)
    if (first) first.of += ` · ${of}`
    else places.set(champion, { side, role, champion, name: use.champion.name, of })
  }
  const shown = [...places].map(([id, { name }]) => ({ id, name }))
  function find(champion: Champion | null, name: string) {
    const place = champion && places.get(champion.id)
    setText('')
    setMissing(place ? null : name)
    onFind(place ? { side: place.side, role: place.role, champion: place.champion } : null, name)
  }
  return (
    <form
      className="find"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        if (text.trim()) find(null, text.trim())
      }}
    >
      <label htmlFor={fieldId}>{t('comparison.find')}</label>
      <ChampionSearch
        id={fieldId}
        champions={[...shown, ...champions.filter(({ id }) => !places.has(id))]}
        about={({ id }) => places.get(id)?.of ?? t('comparison.find.nowhere')}
        placeholder={t('pool.dialog.search')}
        value={text}
        onChange={(value) => {
          setText(value)
          setMissing(null)
        }}
        onChoose={(champion) => find(champion, champion.name)}
        describedBy={said}
        attempt={attempt}
      />
      <span id={said} className="missed">
        {missing !== null && t('comparison.find.none', { name: missing })}
      </span>
    </form>
  )
}
