import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { CLEAR_LANE, helpAgainst, type Met } from '../../core/draft'
import type { Role } from '../../core/match'
import { heldLast } from '../../core/pool'
import type { Answer, BanValue, ComparisonPage, Lane, LanePlayer, OurChampion, TheirChampion } from '../../core/team'
import { TIE, type Champion as Data } from '../../core/types'
import { Champion } from '../Champion'
import { oneDecimal } from '../counters'
import { HeldMark } from '../HeldMark'
import { count, decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { balance, Difference, Points, points, show } from '../values'
import { RankName } from '../RankName'
import { allOf, laneOf, listed, whole, type Lanes } from './chosen'
import { Big, Named, Short } from './Panel'

/** What the parts below share. SCR-player shows them beside its table. spec: SCOUT-016, SCOUT-017, DRAFT-003 */
interface Part {
  lane: Lane
  attempt: string
  locale: string
}

/** What the value of a ban means. spec: SCOUT-015.S5 — one ban takes it away from all of them, so their values together decide (ADR-0007). */
function Worth({ page, ban, locale }: { page: Lanes; ban: BanValue; locale: string }) {
  const { t, i18n } = useTranslation()
  const { shared } = ban
  function together({ value, roles }: NonNullable<BanValue['shared']>) {
    const names = roles.map((role) => `${laneOf(page, role).them!.name} (${t(`role.${role}`)})`)
    return t(whole(value) < whole(ban.value) ? 'comparison.value.less' : 'comparison.value.others', {
      ...count(locale, roles.length),
      names: listed(i18n.language, names),
      all: allOf(t, roles.length + 1),
      value: decimal(locale, whole(value), 0, true),
    })
  }
  return (
    <>
      {shared && <em>{together(shared)}</em>}{' '}
      <b>{t(`comparison.${(shared ?? ban).verdict}`)}</b>
    </>
  )
}

type Pairing = OurChampion['against'][number]

/** Null when nothing is known about the pair. */
function kindOf({ matchup, known }: Pairing) {
  if (!known || matchup === null) return null
  const shown = oneDecimal(matchup)
  return shown >= CLEAR_LANE ? 'good' : shown <= -CLEAR_LANE ? 'hard' : 'even'
}

/** spec: SCOUT-017.S1 */
export function Good({ against, name, locale }: { against: Pairing[]; name: string | undefined; locale: string }) {
  const { t } = useTranslation()
  const good = against.filter((each) => kindOf(each) === 'good').length
  const numbers = { good: wholeNumber(locale, good), n: wholeNumber(locale, against.length) }
  return (
    <Big value={t('comparison.good', numbers)}>
      <b>{t('comparison.good.text', { ...numbers, name })}</b>
    </Big>
  )
}

interface TakesProps extends Part {
  page: Lanes
  share: number
  ban: BanValue
}

/** spec: SCOUT-014, SCOUT-016 */
export function Takes({ lane: { them, us }, page, share, ban, locale }: TakesProps) {
  const { t } = useTranslation()
  const rounded = (value: number) => <Difference value={whole(value)} digits={0} locale={locale} />
  return (
    <section className="part">
      <h3>{t('comparison.takes')}</h3>
      <p>
        <Worth {...{ page, ban, locale }} />
      </p>
      <dl>
        <dt>{t('comparison.takes.share')}</dt>
        <dd>{show(t, locale, 'winRate', 100 * share, 0)}</dd>
        <dt>{t('comparison.takes.better')}</dt>
        <dd>
          <Points value={ban.betterOnIt} locale={locale} />
        </dd>
        <dt>
          {us ? (
            <Tip className="term" text={t('comparison.takes.harder.meaning', { name: us.name })}>
              {t('comparison.takes.harder', { name: us.name })}
            </Tip>
          ) : (
            t('comparison.takes.harder.us')
          )}
        </dt>
        <dd>
          <Points value={us && ban.harderForUs} locale={locale} />
        </dd>
        <dt className="total">{t('comparison.takes.sum')}</dt>
        <dd className="total">{rounded(ban.value)}</dd>
        <dt>{t('comparison.takes.range')}</dt>
        <dd>
          {rounded(ban.low)} {t('comparison.takes.and')} {rounded(ban.high)}
        </dd>
      </dl>
      <p className="dim">
        {t('comparison.takes.points')} {them!.few && t('comparison.takes.few', { ...count(locale, them!.gamesInRole), name: them!.name })}
      </p>
    </section>
  )
}

interface AnswersProps extends Part {
  /** There is an own team. */
  own: boolean
  /** It is not known yet who of us plays here. */
  open: boolean
  their: TheirChampion
  onTeams(): void
}

/** spec: SCOUT-016.S1, SCOUT-016.S2 */
export function Answers({ lane: { them, us }, own, open, their: { champion: enemy, answers }, onTeams, attempt, locale }: AnswersProps) {
  const { t } = useTranslation()
  const title = us ? t('comparison.answers', { name: us.name }) : t('comparison.answers.us')
  if (answers.length === 0) {
    const waiting = [them!, us].find((player) => player?.stage === 'mastery')
    const missing = !own ? 'noOwn' : !us ? (open ? 'open' : 'nobody') : waiting ? 'wait' : us.stage === 'games' ? 'none' : 'nothing'
    return (
      <>
        <h3>{title}</h3>
        <p className="dim">{t(`comparison.answers.${missing}`, { name: (waiting ?? us)?.name })}</p>
        {!us && (
          <button type="button" className="small" onClick={onTeams}>
            {t('comparison.toTeams')}
          </button>
        )}
      </>
    )
  }
  // spec: POOL-012.S6
  const best = answers.find(({ held }) => !held)
  function about(answer: Answer) {
    const games = t('stat.games', count(locale, answer.games))
    if (answer.few) return t('comparison.games.few', { games })
    if (answer === best) return t('comparison.answers.best', { games })
    return answer.tie ? t('comparison.answers.tie', { games }) : games
  }
  return (
    <>
      <h3>{title}</h3>
      <Short
        list={answers}
        label={title}
        head={t('comparison.answers.ours')}
        name={({ champion }) => champion.name}
        columns={[
          { ...heading(t, 'own'), value: ({ own }) => own },
          { ...heading(t, 'matchup'), value: ({ matchup }) => matchup },
          { ...heading(t, 'total'), value: ({ total }) => total },
        ]}
        order={heldLast}
        row={(answer) => (
          <tr key={answer.champion.id}>
            <th scope="row">
              <Named champions={[answer.champion]} attempt={attempt}>
                {about(answer)} <HeldMark held={answer.held} />
              </Named>
            </th>
            <td>{decimal(locale, answer.own, 1)}</td>
            <td>
              <Matchup pair={answer} enemy={enemy} locale={locale} />
            </td>
            <td>{decimal(locale, answer.total, 1)}</td>
          </tr>
        )}
        foot={(shown) => <Unsure shown={shown} />}
        locale={locale}
      />
    </>
  )
}

interface HelpProps {
  page: Pick<ComparisonPage, 'lanes' | 'met'>
  role: Role
  foe: Data
  attempt: string
  locale: string
}

/** How our other players did in games with this champion on the other side. spec: DRAFT-003 */
export function Help({ page, role, foe, attempt, locale }: HelpProps) {
  const { t } = useTranslation()
  const rows = helpAgainst(page, role, foe.id)
  return (
    <>
      <h3>{t('draft.help')}</h3>
      {rows.length === 0 ? (
        <p className="dim">{t('draft.help.none')}</p>
      ) : (
        <>
          <p className="dim">{t('draft.help.about')}</p>
          <HelpTable {...{ rows, attempt, locale }} who={({ player, role }) => t('draft.help.who', { name: player, role: t(`role.${role}`) })} />
        </>
      )}
    </>
  )
}

interface HelpTableProps {
  rows: Met[]
  /** The player, as the page names them. */
  who(row: Met): string
  attempt: string
  locale: string
}

export function HelpTable({ rows, who, attempt, locale }: HelpTableProps) {
  const { t } = useTranslation()
  return (
    <Short
      list={rows}
      label={t('draft.help')}
      head={t('stat.by.champion')}
      name={({ champion }) => champion.name}
      columns={[{ text: t('draft.help.record'), value: ({ games, wins }) => balance({ wins, losses: games - wins }) }]}
      order={heldLast}
      row={(row) => (
        <tr key={`${row.role} ${row.champion.id}`}>
          <th scope="row">
            <Named champions={[row.champion]} attempt={attempt}>
              {who(row)} <HeldMark held={row.held} />
            </Named>
          </th>
          <td>{t('draft.help.won', { won: wholeNumber(locale, row.wins), n: wholeNumber(locale, row.games) })}</td>
        </tr>
      )}
      locale={locale}
    />
  )
}

/** Explains the "~" in a table, because a tip is easy to miss. spec: SCOUT-014.S4 */
function Unsure({ shown }: { shown: Pairing[] }) {
  const { t } = useTranslation()
  return shown.some(({ known, matchup }) => !known && matchup !== null) && <p className="dim">{t('comparison.unknown.line')}</p>
}

/** What the opponent changes. Without anything about the pair it says so. spec: SCOUT-014.S4 */
function Matchup({ pair: { matchup, known }, enemy: { name }, locale }: { pair: Pairing; enemy: Data; locale: string }) {
  const { t } = useTranslation()
  if (known) return <Points value={matchup} locale={locale} />
  const value = matchup === null ? t('source.none') : decimal(locale, matchup, 1, true)
  const text = t(matchup === null ? 'comparison.unknown.atAll' : 'comparison.unknown', { name })
  return (
    <Tip className="unsure" label={t('comparison.unknown.spoken', { value })} text={text}>
      {matchup === null ? value : `~ ${value}`}
    </Tip>
  )
}

const heading = (t: TFunction, name: 'own' | 'matchup' | 'total') => ({
  text: t(`comparison.answers.${name}`),
  meaning: t(`comparison.answers.${name}.meaning`, { n: TIE }),
})

/** spec: SCOUT-017 */
export function Against({ lane: { them }, use: { against, estimate }, attempt, locale }: Part & { use: OurChampion }) {
  const { t } = useTranslation()
  const name = them?.name
  if (!them) return null
  return (
    <section className="part">
      <h3>{t('comparison.versus', { name })}</h3>
      {against.length === 0 ? (
        <p className="dim">{t(them.stage === 'mastery' ? 'comparison.versus.wait' : 'comparison.versus.none', { name })}</p>
      ) : (
        <>
          <p className="dim">{t('comparison.estimate.of', { n: show(t, locale, 'winRate', estimate) })}</p>
          <Short
            list={against}
            label={t('comparison.versus', { name })}
            head={t('comparison.versus.theirs')}
            name={({ champion }) => champion.name}
            columns={[
              { ...heading(t, 'matchup'), value: ({ matchup }) => matchup },
              { ...heading(t, 'total'), value: ({ total }) => total },
              {
                text: t('comparison.versus.lane'),
                meaning: t('comparison.versus.lane.meaning', { n: CLEAR_LANE }),
                value: ({ known, matchup }) => (known ? matchup : null),
              },
            ]}
            row={(pair) => (
              <tr key={pair.champion.id}>
                <th scope="row">
                  <Champion champion={pair.champion} attempt={attempt} />
                </th>
                <td>
                  <Matchup pair={pair} enemy={pair.champion} locale={locale} />
                </td>
                <td>{decimal(locale, pair.total, 1)}</td>
                <td>
                  <Kind pair={pair} />
                </td>
              </tr>
            )}
            foot={(shown) => <Unsure shown={shown} />}
            locale={locale}
          />
        </>
      )}
    </section>
  )
}

function Kind({ pair }: { pair: Pairing }) {
  const { t } = useTranslation()
  const kind = kindOf(pair)
  if (!kind) return t('source.none')
  return <span className={{ good: 'good', hard: 'bad', even: undefined }[kind]}>{t(`comparison.versus.${kind}`)}</span>
}

/** spec: SCOUT-016.S3 */
export function Accounts({ player: { name, accounts } }: { player: LanePlayer }) {
  const { t } = useTranslation()
  return (
    <>
      <h3>{t('comparison.accounts', { name })}</h3>
      <ul className="accounts">
        {accounts.map((account) => (
          <li key={account.id}>
            <span className="mono">{`${account.name}#${account.tag}`}</span>
            <span>{account.notFound ? t('problem.notFound') : <RankName rank={account.rank} />}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
