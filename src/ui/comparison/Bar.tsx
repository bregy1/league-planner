import { useId, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { ComparisonPage } from '../../core/team'
import type { Champion } from '../../core/types'
import { ChampionSearch } from '../ChampionSearch'
import { Choice } from '../Choice'
import { ago, date, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { laneOf, usesIn, type Chosen } from './chosen'

interface Props {
  page: ComparisonPage
  /** Every champion of the game. */
  champions: Champion[]
  gone: number
  onTeam(id: string): void
  /** Null: neither team shows a champion with this name. */
  onFind(chosen: Chosen | null, name: string): void
  onReset(): void
  onRenew(): void
  heading: Ref<HTMLHeadingElement>
  /** Of the field "If they pick". */
  fieldId: string
  attempt: string
  locale: string
}

/** Who, when, how old the data is, and the quick way to a champion. spec: SCOUT-012.S6, SCOUT-018.S2, SCOUT-019 */
export function Bar({ page, champions, gone, onTeam, onFind, onReset, onRenew, heading, fieldId, attempt, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { team, teams, loadedAt, loading } = page
  const several = teams.length > 1
  const nameOf = ({ name, matchDay }: (typeof teams)[number]) => (matchDay ? `${name}, ${date(locale, noon(matchDay))}` : name)
  return (
    <header className="bar">
      <div className="top">
        <h1 ref={heading} tabIndex={-1}>
          {t('comparison.title')}
        </h1>
        <span className="versus">
          {t('comparison.against')}{' '}
          {several ? (
            <Choice label={t('comparison.team')} value={team.id} options={teams.map((each) => [each.id, nameOf(each)])} onChange={onTeam} />
          ) : (
            <b>{team.name}</b>
          )}
        </span>
        {/* The rules of the other leagues are not known (A-75). */}
        {team.league === 'alpine' && (
          <Tip className="format" text={t('comparison.format.meaning')}>
            {t('comparison.format')}
          </Tip>
        )}
        {team.matchDay && <When matchDay={team.matchDay} daysLeft={team.daysLeft} locale={locale} />}
        <Find key={team.id} {...{ page, champions, onFind, fieldId, attempt }} />
        <span className="end">
          {gone > 0 && (
            <span className="count">
              <b>{t('comparison.gone.count', { n: wholeNumber(locale, gone) })}</b>
              <Tip text={t('comparison.gone.reset.meaning')} onClick={onReset}>
                {t('comparison.gone.reset')}
              </Tip>
            </span>
          )}
          <span className="hint">
            {loadedAt === null
              ? t(loading ? 'comparison.games.follow' : 'comparison.checked.never')
              : t(loading ? 'comparison.checked.more' : 'comparison.checked', { ago: ago(t, loadedAt, now) })}
          </span>
          <Tip text={t('comparison.renew.meaning')} onClick={onRenew}>
            {t('comparison.renew')}
          </Tip>
        </span>
      </div>
    </header>
  )
}

/** Noon by the clock of this PC, so that no time zone moves the day. */
const noon = (day: string) => new Date(`${day}T12:00`).getTime()

function When({ matchDay, daysLeft, locale }: { matchDay: string; daysLeft: number | null; locale: string }) {
  const { t } = useTranslation()
  const left = (days: number) => {
    if (days === 0) return t('day.today')
    if (days === 1) return t('comparison.tomorrow')
    if (days === -1) return t('day.yesterday')
    return days > 0 ? t('comparison.inDays', { n: wholeNumber(locale, days) }) : t('time.days', { n: wholeNumber(locale, -days) })
  }
  return (
    <span className="when">
      {date(locale, noon(matchDay))}
      {daysLeft !== null && (
        <>
          , <b>{left(daysLeft)}</b>
        </>
      )}
    </span>
  )
}

/** spec: SCOUT-019 */
function Find({ page, champions, onFind, fieldId, attempt }: Pick<Props, 'page' | 'champions' | 'onFind' | 'fieldId' | 'attempt'>) {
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
