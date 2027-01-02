import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ENOUGH, USUAL, type ChampionGames } from '../../core/tournament'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { count, wholeNumber } from '../time'
import { percentText, type Column } from './words'

export interface ChampionProps {
  teams: Column[]
  champions: ReadonlyMap<number, Champion>
  attempt: string
  locale: string
}

/** What they pick and ban, and what is banned against them. spec: SCOUT-059.S1, SCOUT-059.S2 */
export function Lists({ teams, champions, attempt, locale }: ChampionProps) {
  const { t } = useTranslation()
  const n = (value: number) => wholeNumber(locale, value)
  return teams.map(({ id, name, own, look, stats: { games, picked, bans, against } }) => {
    const context = own ? 'own' : undefined
    const list = (title: string, rows: { championId: number; text: ReactNode }[], empty: string) => (
      <section aria-label={title}>
        <h3>{title}</h3>
        {rows.length === 0 ? (
          <p className="tn-none">{empty}</p>
        ) : (
          <ul>
            {rows.map(({ championId, text }) => {
              const champion = champions.get(championId)!
              return (
                <li key={championId}>
                  <Portrait champion={champion} attempt={attempt} />
                  <b>{champion.name}</b>
                  <span className="tn-num">{text}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    )
    const banned = ({ of, champions }: typeof bans) => champions.map(({ championId, games }) => ({ championId, text: t('tn.of', { n: n(games), all: n(of) }) }))
    return (
      <section key={id} className={`tn-box tn-${look} tn-champions`} aria-label={t('tn.champions', { name })}>
        <header>
          <h2>{name}</h2>
          <small>{t('tn.champions.about', count(locale, games))}</small>
        </header>
        <div className="tn-lists">
          {list(t('tn.picked'), picked.map(({ championId, games, won }) => ({ championId, text: t('tn.picked.value', { n: n(games), won: n(won) }) })), t('tn.noGame'))}
          {list(t('tn.bans', { context }), banned(bans), t('tn.bans.none'))}
          {list(t('tn.against', { context }), banned(against), t('tn.bans.none'))}
        </div>
      </section>
    )
  })
}

/** A box with half for each team. */
function Halves({ title, about, teams, children }: { title: string; about: string; teams: Column[]; children(team: Column): ReactNode }) {
  return (
    <section className="tn-box" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <small>{about}</small>
      </header>
      <div className="tn-halves">
        {teams.map((team) => (
          <section key={team.id} className={`tn-${team.look}`} aria-label={team.name}>
            <h3>{team.name}</h3>
            {children(team)}
          </section>
        ))}
      </div>
    </section>
  )
}

const best = <T,>(rows: readonly T[], value: (row: T) => number) => rows.reduce((most, row) => (value(row) > value(most) ? row : most))

/** spec: SCOUT-060 */
export function Splitpush({ teams, champions, attempt, locale }: ChampionProps) {
  const { t } = useTranslation()
  const n = (value: number) => wholeNumber(locale, value)
  const chips = (games: ChampionGames[]) => <Chips {...{ champions, attempt }} rows={games.map(({ championId, games }) => ({ championId, text: t('tn.chip.games', count(locale, games)) }))} />
  return (
    <Halves teams={teams} title={t('tn.split')} about={t('tn.split.about')}>
      {({ stats: { split }, summary }) => {
        if (split.of === 0) return <p className="tn-none">{t('tn.noGame')}</p>
        const found = summary?.split
        const row = found?.row ?? best(split.rows, ({ games }) => games)
        const values = { role: t(`role.${row.role}`), n: n(row.games), all: n(split.of), usual: percentText(t, locale, USUAL.alone[row.role]) }
        if (!found) return <p className="tn-none">{row.games === 0 ? t('tn.split.nobody', { all: n(split.of) }) : `${t('tn.few.role', { ...values, role: t(`role.${row.role}`) })} ${split.of < ENOUGH ? t('tn.few.rely') : ''}`}</p>
        return (
          <>
            {found.word === 'yes' ? (
              <p>
                <b>{t('tn.split.clear', values)}</b> {t('tn.split.turrets', { role: values.role, share: percentText(t, locale, row.turrets!), usual: percentText(t, locale, USUAL.turrets[row.role]) })}
              </p>
            ) : (
              <p className="tn-none">{t('tn.split.unclear', values)}</p>
            )}
            {chips(row.champions)}
          </>
        )
      }}
    </Halves>
  )
}

/** spec: SCOUT-061 */
export function Hypercarry({ teams, champions, attempt, locale }: ChampionProps) {
  const { t } = useTranslation()
  const n = (value: number) => wholeNumber(locale, value)
  return (
    <Halves teams={teams} title={t('tn.carry')} about={t('tn.carry.about')}>
      {({ stats: { carry }, summary }) => {
        if (carry.of === 0) return <p className="tn-none">{t('tn.noGame')}</p>
        const found = summary?.carry
        const often = best(carry.rows, ({ games }) => games)
        const row = found?.row ?? often
        const values = { role: t(`tn.role.${row.role}`), n: n(row.games), all: n(carry.of), share: percentText(t, locale, row.damage), usual: percentText(t, locale, USUAL.damage[row.role]) }
        const chips = often.champions.map(({ championId, games, won }) => ({ championId, text: t('tn.chip.won', { ...count(locale, games), won: n(won) }) }))
        return (
          <>
            {!found ? (
              <p className="tn-none">{often.games === 0 ? t('tn.carry.nobody', { all: n(carry.of) }) : `${t('tn.few.role', values)} ${carry.of < ENOUGH ? t('tn.few.rely') : ''}`}</p>
            ) : found.word === 'none' ? (
              <p className="tn-none">{t('tn.carry.spread', values)}</p>
            ) : (
              <p>
                <b>{t('tn.carry.clear', values)}</b> {t('tn.carry.damage', { ...values, won: n(row.won) })}
              </p>
            )}
            <Chips {...{ champions, attempt }} rows={chips} />
          </>
        )
      }}
    </Halves>
  )
}

function Chips({ rows, champions, attempt }: Pick<ChampionProps, 'champions' | 'attempt'> & { rows: { championId: number; text: string }[] }) {
  if (rows.length === 0) return null
  return (
    <ul className="tn-chips">
      {rows.map(({ championId, text }) => {
        const champion = champions.get(championId)!
        return (
          <li key={championId}>
            <Portrait champion={champion} attempt={attempt} />
            <b>{champion.name}</b> {text}
          </li>
        )
      })}
    </ul>
  )
}
