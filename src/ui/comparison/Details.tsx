import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { bestAnswer, CLEAR_LANE, helpAgainst, isHopeless } from '../../core/draft'
import type { Role } from '../../core/match'
import type { Answer, BanValue, ChampionUse, ComparisonPage, Lane, LanePlayer, OurChampion, TheirChampion } from '../../core/team'
import { TIE, type Champion as Data } from '../../core/types'
import { Champion } from '../Champion'
import { oneDecimal } from '../counters'
import { count, day, decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { Difference, Points, points, show } from '../values'
import { allOf, isOpen, laneOf, listed, rankName, whole, type Chosen } from './chosen'
import { Big, Column, Named, Panel, Short } from './Panel'

interface Props {
  page: ComparisonPage
  chosen: Chosen
  onGone(place: Chosen, name: string): void
  onTeams(): void
  /** The player is working here, so this champion has to stay, whatever new numbers say. */
  onHold(): void
  box: Ref<HTMLElement>
  attempt: string
  locale: string
}

interface Part {
  lane: Lane
  attempt: string
  locale: string
}

/** Everything about the chosen champion. For one of theirs it is the answer to "How do we counter it?". spec: SCOUT-016, SCOUT-017, DRAFT-003 */
export function Details({ page, chosen, onGone, onTeams, onHold, box, attempt, locale }: Props) {
  const { t } = useTranslation()
  const lane = laneOf(page, chosen.role)
  const { champion: id, side } = chosen
  const their = side === 'them' ? lane.theirs.find(({ champion }) => champion.id === id) : undefined
  const our = side === 'us' ? lane.ours.find(({ champion }) => champion.id === id) : undefined
  const use = (their ?? our)!
  const player = lane[side]!
  const { champion, gone } = use
  const byMastery = player.stage === 'mastery'
  const parts = { lane, attempt, locale }
  const best = their && bestAnswer(their)
  return (
    <Panel
      {...{ box, onHold, attempt }}
      label={t('comparison.details', { name: champion.name })}
      face={champion}
      about={t(`comparison.who.${side}`, { role: t(`role.${lane.role}`), name: player.name })}
      title={champion.name}
      button={
        <Tip
          label={t(gone ? 'comparison.gone.back' : 'comparison.gone.mark', { name: champion.name })}
          text={t(gone ? 'comparison.gone.back.meaning' : 'comparison.gone.mark.meaning')}
          data-champion={id}
          onClick={() => onGone(chosen, champion.name)}
        >
          {t(gone ? 'comparison.gone.back.short' : 'comparison.gone.mark.short')}
        </Tip>
      }
      large={
        gone ? (
          <Big value={t('comparison.mark.gone')}>{t('comparison.gone.meaning')}</Big>
        ) : byMastery ? (
          <Big value={points(t, locale, use.mastery)}>
            {t('comparison.record.mastery')}
            <b>{t('comparison.games.follow')}</b>
          </Big>
        ) : best ? (
          <Best answer={best} hard={isHopeless(their!)} name={lane.us!.name} locale={locale} />
        ) : their ? (
          <Verdict page={page} use={their} locale={locale} />
        ) : our!.against.length > 0 ? (
          <Good against={our!.against} name={lane.them?.name} locale={locale} />
        ) : (
          <Big value={show(t, locale, 'winRate', our!.estimate)}>{t('comparison.estimate')}</Big>
        )
      }
    >
      {their && !gone && (
        <section className="part">
          <Answers {...parts} own={page.own !== null} open={isOpen(page, lane, 'us')} their={their} onTeams={onTeams} />
          {page.own && !byMastery && <Help {...{ page, attempt, locale }} role={lane.role} foe={champion} />}
        </section>
      )}
      {their?.ban && <Takes {...parts} {...{ page }} share={their.share} ban={their.ban} alone={best !== undefined} />}
      {/* The large number is about our answer, so this stands here. spec: SCOUT-014.S5 */}
      {best && !their.ban && !gone && (
        <section className="part">
          <h3>{t('comparison.takes')}</h3>
          <p>{t('comparison.tooFew')}</p>
        </section>
      )}
      {our && !gone && <Against {...parts} use={our} />}
      <section className="part">
        {!byMastery && <Record use={use} locale={locale} />}
        <Accounts player={player} />
      </section>
    </Panel>
  )
}

/** spec: SCOUT-016.S1 */
function Best({ answer, hard, name, locale }: { answer: Answer; hard: boolean; name: string; locale: string }) {
  const { t } = useTranslation()
  const { champion, matchup, known } = answer
  return (
    <Big value={champion.name}>
      <b>{t(hard ? 'draft.counter.least' : 'draft.counter.best', { name })}</b>
      {known && (
        <>
          <Points value={matchup} locale={locale} /> {t('draft.counter.lane')}
        </>
      )}
    </Big>
  )
}

/** What the value of a ban means. spec: SCOUT-015.S5 — one ban takes it away from all of them, so their values together decide (ADR-0007). */
function Worth({ page, ban, locale }: { page: ComparisonPage; ban: BanValue; locale: string }) {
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

function Verdict({ page, use: { ban, share }, locale }: { page: ComparisonPage; use: TheirChampion; locale: string }) {
  const { t } = useTranslation()
  if (!ban) {
    return (
      <Big value={show(t, locale, 'winRate', 100 * share, 0)}>
        {t('comparison.takes.share')}
        <b>{t('comparison.tooFew')}</b>
      </Big>
    )
  }
  return (
    <Big value={<Difference value={whole(ban.value)} digits={0} locale={locale} />}>
      {t('comparison.value')}
      <Worth {...{ page, ban, locale }} />
    </Big>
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
function Good({ against, name, locale }: { against: Pairing[]; name: string | undefined; locale: string }) {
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
  page: ComparisonPage
  share: number
  ban: BanValue
  /** The large number is about something else, so the verdict stands here. */
  alone: boolean
}

/** spec: SCOUT-014, SCOUT-016 */
function Takes({ lane: { them, us }, page, share, ban, alone, locale }: TakesProps) {
  const { t } = useTranslation()
  const rounded = (value: number) => <Difference value={whole(value)} digits={0} locale={locale} />
  return (
    <section className="part">
      <h3>{t('comparison.takes')}</h3>
      {alone && (
        <p className="worth">
          <Worth {...{ page, ban, locale }} />
        </p>
      )}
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
function Answers({ lane: { them, us }, own, open, their: { champion: enemy, answers }, onTeams, attempt, locale }: AnswersProps) {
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
  function about({ games: n, few, tie }: Answer, index: number) {
    const games = t('stat.games', count(locale, n))
    if (few) return t('comparison.games.few', { games })
    if (index === 0) return t('comparison.answers.best', { games })
    return tie ? t('comparison.answers.tie', { games }) : games
  }
  return (
    <>
      <h3>{title}</h3>
      <Short
        list={answers}
        locale={locale}
        table={(shown) => (
          <Pairs shown={shown}>
            <thead>
              <tr>
                <th scope="col">{t('comparison.answers.ours')}</th>
                <Heading name="own" />
                <Heading name="matchup" />
                <Heading name="total" />
              </tr>
            </thead>
            <tbody>
              {shown.map((answer, index) => (
                <tr key={answer.champion.id}>
                  <th scope="row">
                    <Named champions={[answer.champion]} attempt={attempt}>
                      {about(answer, index)}
                    </Named>
                  </th>
                  <td>{decimal(locale, answer.own, 1)}</td>
                  <td>
                    <Matchup pair={answer} enemy={enemy} locale={locale} />
                  </td>
                  <td>{decimal(locale, answer.total, 1)}</td>
                </tr>
              ))}
            </tbody>
          </Pairs>
        )}
      />
    </>
  )
}

interface HelpProps {
  page: ComparisonPage
  role: Role
  foe: Data
  attempt: string
  locale: string
}

/** How our other players did in games with this champion on the other side. spec: DRAFT-003 */
function Help({ page, role, foe, attempt, locale }: HelpProps) {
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
          <Short
            list={rows}
            locale={locale}
            table={(shown) => (
              <table className="answers" aria-label={t('draft.help')}>
                <tbody>
                  {shown.map(({ role, player, champion, games, wins }) => (
                    <tr key={`${role} ${champion.id}`}>
                      <th scope="row">
                        <Named champions={[champion]} attempt={attempt}>
                          {t('draft.help.who', { name: player, role: t(`role.${role}`) })}
                        </Named>
                      </th>
                      <td>{t('draft.help.won', { won: wholeNumber(locale, wins), n: wholeNumber(locale, games) })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          />
        </>
      )}
    </>
  )
}

/** A table with a line that explains the "~" in it, because a tip is easy to miss. spec: SCOUT-014.S4 */
function Pairs({ shown, children }: { shown: Pairing[]; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <>
      <table className="answers">{children}</table>
      {shown.some(({ known, matchup }) => !known && matchup !== null) && <p className="dim">{t('comparison.unknown.line')}</p>}
    </>
  )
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

function Heading({ name }: { name: 'own' | 'matchup' | 'total' }) {
  const { t } = useTranslation()
  return <Column text={t(`comparison.answers.${name}`)} meaning={t(`comparison.answers.${name}.meaning`, { n: TIE })} />
}

/** spec: SCOUT-017 */
function Against({ lane: { them }, use: { against, estimate }, attempt, locale }: Part & { use: OurChampion }) {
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
            locale={locale}
            table={(shown) => (
              <Pairs shown={shown}>
                <thead>
                  <tr>
                    <th scope="col">{t('comparison.versus.theirs')}</th>
                    <Heading name="matchup" />
                    <Heading name="total" />
                    <th scope="col">
                      <Tip className="term" text={t('comparison.versus.lane.meaning', { n: CLEAR_LANE })}>
                        {t('comparison.versus.lane')}
                      </Tip>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((pair) => (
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
                  ))}
                </tbody>
              </Pairs>
            )}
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
function Record({ use: { games, winRate, last14Days, lastPlayedAt, mastery }, locale }: { use: ChampionUse; locale: string }) {
  const { t } = useTranslation()
  const now = useNow()
  return (
    <>
      <h3>{t('comparison.record')}</h3>
      <dl>
        <dt>{t('comparison.record.games')}</dt>
        <dd>{wholeNumber(locale, games)}</dd>
        <dt>
          <Tip className="term" text={t('comparison.record.winRate.meaning')}>
            {t('stat.winRate')}
          </Tip>
        </dt>
        <dd>{show(t, locale, 'winRate', winRate, 0)}</dd>
        <dt>{t('comparison.record.recent')}</dt>
        <dd>{wholeNumber(locale, last14Days)}</dd>
        <dt>{t('comparison.record.last')}</dt>
        <dd>{lastPlayedAt === null ? t('source.none') : day(t, locale, lastPlayedAt, now)}</dd>
        <dt>
          <Tip className="term" text={t('comparison.record.mastery.meaning')}>
            {t('comparison.record.mastery')}
          </Tip>
        </dt>
        <dd>{mastery === null ? t('source.none') : wholeNumber(locale, mastery)}</dd>
      </dl>
    </>
  )
}

function Accounts({ player: { name, accounts } }: { player: LanePlayer }) {
  const { t } = useTranslation()
  return (
    <>
      <h3>{t('comparison.accounts', { name })}</h3>
      <ul className="accounts">
        {accounts.map((account) => (
          <li key={account.id}>
            <span className="mono">{`${account.name}#${account.tag}`}</span>
            <span>{account.notFound ? t('problem.notFound') : rankName(t, account.rank)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
