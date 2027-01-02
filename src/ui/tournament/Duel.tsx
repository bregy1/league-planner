import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LANES } from '../../core/laning'
import { DECIDERS, ENOUGH, isHabit, isStrong, isTaken, OBJECTIVES, PALE, percent, type Advice, type LaneRecord, type Tally, type TournamentStats } from '../../core/tournament'
import { RoleDrawing } from '../RoleSymbol'
import { count, decimal, wholeNumber } from '../time'
import { gamesIn, percentText, type Column } from './words'

interface Row {
  id: string
  name: ReactNode
  value(stats: TournamentStats): ReactNode
  /** What follows for the own team. */
  so?: string
}

interface DuelProps {
  title: string
  about: string
  /** What the first column is called. */
  what: string
  teams: Column[]
  rows: Row[]
  /** There is a last column for what follows. spec: SCOUT-056.S4, SCOUT-057.S3, SCOUT-058.S4 */
  hasSo?: boolean
  children?: ReactNode
}

/** Both teams in columns beside each other, one line for each thing that is compared. */
export function Duel({ title, about, what, teams, rows, hasSo = false, children }: DuelProps) {
  const { t } = useTranslation()
  return (
    <section className="tn-box" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <small>{about}</small>
      </header>
      {children}
      <table className={hasSo ? 'tn-duel tn-with' : 'tn-duel'}>
        <thead>
          <tr>
            <th scope="col">{what}</th>
            {teams.map(({ id, name, look }) => (
              <th key={id} scope="col" className={`tn-${look}`}>
                {name}
              </th>
            ))}
            {hasSo && (
              <th scope="col" className="tn-so">
                {t('tn.so')}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, name, value, so }) => (
            <tr key={id} data-row={id}>
              <th scope="row">{name}</th>
              {teams.map(({ id, look, stats }) => (
                <td key={id} className={`tn-${look}`}>
                  {value(stats)}
                </td>
              ))}
              {hasSo && <td className={so ? 'tn-so' : 'tn-so tn-empty'}>{so}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

interface BoxProps {
  teams: Column[]
  /** Null: nothing follows, because one of the teams has too few games or none of them is the own one. */
  advice: Advice | null
  locale: string
}

/** Only then something is marked as what a team is known for. spec: SCOUT-055.S2 */
const isKnown = ({ games }: TournamentStats) => games >= ENOUGH
/** More squares would be too narrow to count. */
const SQUARES = 16

/** One square is one game, or with many games one bar with the same three parts. spec: SCOUT-056.S1 */
function Lane({ row, locale }: { row: LaneRecord; locale: string }) {
  const { t } = useTranslation()
  const { ahead, even, behind, gold } = row
  const all = gamesIn(row)
  if (all === 0) return <None />
  const parts = [['on', ahead], ['even', even], ['off', behind]] as const
  const n = (value: number) => wholeNumber(locale, value)
  return (
    <div className={isHabit(row) ? 'tn-v tn-top' : 'tn-v'}>
      <span className="tn-squares" role="img" aria-label={t('tn.lane.label', { ahead: n(ahead), even: n(even), behind: n(behind) })} title={t('tn.lane.label', { ahead: n(ahead), even: n(even), behind: n(behind) })}>
        {all <= SQUARES
          ? parts.flatMap(([kind, games]) => Array.from({ length: games }, (_, i) => <i key={`${kind}${i}`} className={`tn-${kind}`} />))
          : parts.map(([kind, games]) => games > 0 && <i key={kind} className={`tn-${kind}`} style={{ flexGrow: games }} />)}
      </span>
      <span className="tn-num">
        <b>{`${n(ahead)}/${n(all)}`}</b> <em>{decimal(locale, Math.round(gold! / 10) * 10, 0, true)}</em>
      </span>
    </div>
  )
}

const None = () => <span className="tn-none">{useTranslation().t('tn.noGame')}</span>
const Share = ({ value, title }: { value: number; title?: string }) => (
  <span className="tn-share" title={title}>
    <i style={{ width: `${value}%` }} />
  </span>
)

/** spec: SCOUT-056 */
export function Lanes({ teams, advice, locale, children }: BoxProps & { children: ReactNode }) {
  const { t } = useTranslation()
  const hasSquares = teams.some(({ stats }) => stats.known > 0 && stats.known <= SQUARES)
  return (
    <Duel
      {...{ teams, children }}
      title={t('tn.lanes')}
      about={[t('tn.lanes.about'), ...(hasSquares ? [t('tn.lanes.square')] : [])].join(' ')}
      what={t('tn.lane')}
      hasSo={advice !== null}
      rows={LANES.map((lane) => {
        const so = advice?.lanes[lane]
        return {
          id: lane,
          name: (
            <>
              <RoleDrawing role={lane} />
              {t(`role.${lane}`)}
            </>
          ),
          value: ({ lanes }) => <Lane row={lanes.find((row) => row.lane === lane)!} locale={locale} />,
          so: so && t(so === 'theirs' ? `tn.so.lane.theirs.${lane}` : `tn.so.lane.${so}`),
        }
      })}
    />
  )
}

/** spec: SCOUT-057 */
export function Objectives({ teams, advice, locale }: BoxProps) {
  const { t } = useTranslation()
  const n = (value: number) => wholeNumber(locale, value)
  return (
    <Duel
      teams={teams}
      title={t('tn.objectives')}
      about={t('tn.objectives.about')}
      what={t('tn.objective')}
      hasSo={advice !== null}
      rows={OBJECTIVES.map((objective) => {
        const so = advice?.objectives[objective]
        return {
          id: objective,
          name: t(`tn.objective.${objective}`),
          value(stats) {
            const share = stats.objectives.find((each) => each.objective === objective)!
            const { taken, all } = share
            if (all === 0) return <None />
            return (
              <div className={isKnown(stats) && isTaken(share) ? 'tn-v tn-half tn-top' : 'tn-v tn-half'}>
                <Share value={percent(taken, all)} />
                <span className="tn-num">
                  <b>{percentText(t, locale, percent(taken, all))}</b> <em>{t('tn.of', { n: n(taken), all: n(all) })}</em>
                </span>
              </div>
            )
          },
          so: so && t(`tn.so.${objective}.${so}`),
        }
      })}
    />
  )
}

/** spec: SCOUT-058.S1, SCOUT-058.S2, SCOUT-058.S3 */
export function Records({ teams, locale, title, about, rows }: Pick<BoxProps, 'teams' | 'locale'> & { title: string; about: string; rows: { id: string; name: string; of(stats: TournamentStats): Tally }[] }) {
  const { t } = useTranslation()
  return (
    <Duel
      {...{ teams, title, about }}
      what={t('tn.games.what')}
      rows={rows.map(({ id, name, of }) => ({
        id,
        name,
        value(stats) {
          const tally = of(stats)
          const { games, won } = tally
          if (games === 0) return <None />
          return (
            <div className={['tn-rec', isKnown(stats) && isStrong(tally) && 'tn-top', games < PALE && 'tn-thin'].filter(Boolean).join(' ')}>
              <Share value={percent(won, games)} />
              <span className="tn-num">
                <b>{`${wholeNumber(locale, won)}/${wholeNumber(locale, games)}`}</b>
              </span>
              <span className="tn-num">{percentText(t, locale, percent(won, games))}</span>
            </div>
          )
        },
      }))}
    />
  )
}

/** spec: SCOUT-058.S4, SCOUT-058.S5 */
export function Decides({ teams, advice, locale }: BoxProps) {
  const { t } = useTranslation()
  const n = (value: number) => wholeNumber(locale, value)
  const enemy = teams.find(({ own }) => !own)
  return (
    <Duel
      teams={teams}
      title={t('tn.decides')}
      about={t('tn.decides.about')}
      what={t('tn.decides.what')}
      hasSo={advice !== null}
      rows={DECIDERS.map((what) => {
        const so = advice?.decides[what]
        const without = enemy?.stats.decides.find((each) => each.what === what)!.without
        return {
          id: what,
          name: t(`tn.first.${what}`),
          value({ decides }) {
            const { with: got, without } = decides.find((each) => each.what === what)!
            if (got.games + without.games === 0) return <None />
            const numbers = { won: n(got.won), all: n(got.games), otherWon: n(without.won), otherAll: n(without.games) }
            return (
              <div className={got.games < PALE ? 'tn-v tn-both tn-thin' : 'tn-v tn-both'} title={t('tn.decides.label', numbers)}>
                <Share value={percent(got.won, got.games)} />
                <span className="tn-num">
                  <b>{`${numbers.won}/${numbers.all}`}</b> <em>{t('tn.else', { won: numbers.otherWon, all: numbers.otherAll })}</em>
                </span>
              </div>
            )
          },
          so: so && t(so === 'need' ? `tn.so.need.${what}` : 'tn.so.anyway', { won: n(without!.won), all: n(without!.games) }),
        }
      })}
    />
  )
}

/** Numbers beside each other, without a verdict. spec: SCOUT-059.S4 */
export function Fights({ teams, locale }: Pick<BoxProps, 'teams' | 'locale'>) {
  const { t } = useTranslation()
  const n = (value: number, digits = 1) => decimal(locale, value, digits)
  const row = (id: string, text: (fights: NonNullable<TournamentStats['fights']>, games: number) => string): Row => ({
    id,
    name: t(`tn.fights.${id}`),
    value: ({ fights, games }) => (fights ? <span className="tn-num">{text(fights, games)}</span> : <None />),
  })
  return (
    <Duel
      teams={teams}
      title={t('tn.fights')}
      about={t('tn.fights.about')}
      what={t('tn.fights.what')}
      rows={[
        row('kills', ({ kills, killsAgainst }) => t('tn.fights.kills.value', { n: n(kills, 0), other: n(killsAgainst, 0) })),
        row('pace', ({ pace }) => t('tn.fights.pace.value', { n: n(pace) })),
        row('vision', ({ vision, visionAgainst }) => t('tn.fights.vision.value', { n: n(vision), other: n(visionAgainst) })),
        row('champions', ({ champions }, games) => t('tn.fights.champions.value', { n: wholeNumber(locale, champions), ...count(locale, games, 'all') })),
      ]}
    />
  )
}
