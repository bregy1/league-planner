import { useContext, type MouseEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { QUEUES, RANK_QUEUES, ROLES } from '../core/match'
import { shownName } from '../core/rules'
import type { Account, Champion as ChampionData, RecentGame } from '../core/types'
import { Champion } from './Champion'
import { opensPlayer } from './comparison/openPlayers'
import { OpensTabs } from './comparison/PlayerName'
import type { OfProfile } from './PageBar'
import { OnlyAccount } from './profile/Combined'
import { RoleSymbol } from './RoleSymbol'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { day, decimal } from './time'
import { useNow } from './useNow'
import { colourOf, Gold, ScoreLine, show } from './values'

/** Games shown at first, and more with every click. */
export const PAGE = 20

interface Props {
  title: string
  /** Beside the title. */
  mark?: ReactNode
  /** At the end of the heading, and a line below it. */
  tools?: ReactNode
  note?: ReactNode
  games: RecentGame[]
  /** How many there are altogether. */
  all: number
  onMore(): void
  /**
   * Opens the page of the own champion. Without it, all games are with the same one and it is not listed, and the vision
   * stands in place of the LP (STAT-022).
   */
  onChampion?(champion: ChampionData): void
  /** The account of each game, whose name leads to it. False: all games are of the same one, and it is not named. */
  account?: false | ((id: string) => void)
  /** The player of a team whose games they are. Without it, those of the own accounts. */
  profile?: OfProfile
  accounts: Account[]
  attempt: string
  locale: string
}

/** A normal, ARAM or Arena game. */
const isAside = ({ queue }: RecentGame) => !(QUEUES as readonly string[]).includes(queue)

/** Arena has no two teams. spec: GAME-001.S5 */
const canOpen = ({ place }: RecentGame) => place === null

/** spec: STAT-005, STAT-022, STAT-034, STAT-045, GAME-001 */
export function GameList({ title, mark, tools, note, games, all, onMore, onChampion, profile, account, accounts, attempt, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const none = t('source.none')
  const openTab = useContext(OpensTabs)
  const list = games.filter(canOpen).map(({ id, champion, opponent, kills, deaths, assists }) => ({ id, champion: champion.name, enemy: opponent?.name ?? null, score: { kills, deaths, assists } }))
  /** spec: GAME-001.S1, GAME-001.S9 */
  const opens = (id: string) => opensPlayer((behind) => openTab({ id, list, of: profile ? { ...profile.of, name: profile.bar.name! } : null, from: null, nr: 0 }, behind))
  /** Anywhere on the row. What else can be clicked in it does its own. */
  const opensRow = (id: string) => {
    const { onClick, onAuxClick, onMouseDown } = opens(id)
    const only = (handler: (event: MouseEvent) => void) => (event: MouseEvent) => {
      if (!(event.target as Element).closest('button')) handler(event)
    }
    return { 'data-opens': true, onClick: only(onClick), onAuxClick: only(onAuxClick), onMouseDown: only(onMouseDown) }
  }
  const { sorted, by } = useSorting(
    {
      // The first place is like a win.
      result: ({ win, place }: RecentGame) => (place === null ? Number(win) : 1 / place),
      champion: ({ champion }) => champion.name,
      opponent: ({ opponent }) => opponent && opponent.name,
      role: ({ role }) => role && ROLES.indexOf(role),
      score: ({ kills }) => kills,
      kda: ({ kda }) => kda,
      cs: ({ cs }) => cs,
      gold: ({ gold }) => gold,
      // spec: STAT-045.S9
      lp: ({ lp }) => lp && lp.points / lp.games,
      vision: ({ vision }) => vision,
      queue: ({ queue }) => t(`queue.${queue}`),
      account: ({ accountId }) => shownName(accountId, accounts),
      when: ({ startedAt }) => startedAt,
    },
    { column: 'when', descending: true },
  )
  return (
    <>
      <section className="panel flush gameList" aria-label={title}>
        <header>
          <h2>{title}</h2>
          {mark}
          {tools}
        </header>
        {note}
        {games.length > 0 && (
          <Scroll rows={games.length} label={title}>
            <table className="games recent">
              <thead>
                <tr>
                  <SortHeading {...by} column="result" text={t('stat.recent.result')} />
                  {onChampion && <SortHeading {...by} column="champion" text={t('stat.recent.champion')} rising />}
                  <SortHeading {...by} column="opponent" text={t('stat.recent.opponent')} rising />
                  <SortHeading {...by} column="role" text={t('stat.recent.role')} rising />
                  <SortHeading {...by} column="score" text={t('stat.recent.score')} className="number" />
                  <SortHeading {...by} column="kda" text={t('stat.kda')} className="number" />
                  <SortHeading {...by} column="cs" text={t('stat.cs')} className="number" />
                  <SortHeading {...by} column="gold" text={t('stat.gold')} className="number" />
                  {onChampion ? <SortHeading {...by} column="lp" text={t('stat.lp')} className="number" /> : <SortHeading {...by} column="vision" text={t('stat.vision')} className="number" />}
                  <SortHeading {...by} column="queue" text={t('stat.recent.queue')} rising />
                  {account !== false && <SortHeading {...by} column="account" text={t('stat.recent.account')} rising />}
                  <SortHeading {...by} column="when" text={t('stat.recent.when')} className="number" />
                </tr>
              </thead>
              <tbody>
                {sorted(games).map((game) => (
                  <tr
                    key={game.id}
                    className={`${isAside(game) ? 'uncounted' : game.win ? 'won' : 'lost'}${canOpen(game) ? ' gd-opens' : ''}`}
                    // The button in it is for the keyboard.
                    {...(canOpen(game) && opensRow(game.id))}
                  >
                    <td data-column="result">
                      {canOpen(game) ? (
                        <button type="button" className="gd-open" title={t('game.open.hint')} aria-label={`${t(game.win ? 'stat.win' : 'stat.loss')}: ${t('game.open')}`} {...opens(game.id)}>
                          <Result game={game} />
                        </button>
                      ) : (
                        <Result game={game} />
                      )}
                    </td>
                    {onChampion && (
                      <td data-column="champion">
                        <Champion champion={game.champion} attempt={attempt} onOpen={onChampion} />
                      </td>
                    )}
                    <td data-column="opponent">{game.opponent ? <Champion champion={game.opponent} attempt={attempt} /> : none}</td>
                    <td data-column="role">{game.role ? <RoleSymbol role={game.role} /> : none}</td>
                    <td data-column="score" className="number score">
                      <ScoreLine score={game} locale={locale} />
                    </td>
                    <td data-column="kda" className="number">{show(t, locale, 'kda', game.kda)}</td>
                    <td data-column="cs" className="number">{show(t, locale, 'cs', game.cs)}</td>
                    <td data-column="gold" className="number">
                      <Gold value={game.gold} t={t} locale={locale} />
                    </td>
                    {onChampion ? (
                      <td data-column="lp" className="number">
                        <Lp game={game} locale={locale} other={profile?.other} />
                      </td>
                    ) : (
                      <td data-column="vision" className="number">{show(t, locale, 'vision', game.vision)}</td>
                    )}
                    <td data-column="queue">
                      {isAside(game) ? (
                        <abbr className="mode" title={t('profile.normals.not.this')}>
                          {t(`queue.${game.queue}`)}
                        </abbr>
                      ) : (
                        t(`queue.${game.queue}`)
                      )}
                    </td>
                    {account !== false && (
                      <td data-column="account" className="account" title={account ? undefined : shownName(game.accountId, accounts)}>
                        {account ? <OnlyAccount id={game.accountId} accounts={accounts} onOnly={account} /> : shownName(game.accountId, accounts)}
                      </td>
                    )}
                    <td data-column="when" className="number">{day(t, locale, game.startedAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        )}
      </section>
      {games.length < all && (
        <button className="showMore" type="button" onClick={onMore}>
          {t('stat.showMore', { n: PAGE })}
        </button>
      )}
    </>
  )
}

/** Most older games have none, so these are not underlined. spec: STAT-045.S3, STAT-045.S4, STAT-045.S8 */
function Lp({ game: { lp, queue }, other, locale }: { game: RecentGame; other?: boolean; locale: string }) {
  const { t } = useTranslation()
  if (!lp) return (RANK_QUEUES as readonly string[]).includes(queue) ? <span title={t('stat.lp.unknown', { context: other ? 'profile' : undefined })}>{t('source.none')}</span> : t('source.none')
  const n = decimal(locale, lp.points, 0, true)
  if (lp.games === 1) return <span className={colourOf(lp.points)}>{n}</span>
  return (
    <abbr className={colourOf(lp.points)} title={t('stat.lp.shared.meaning', { n, games: lp.games })}>
      {t('stat.lp.shared', { n, games: lp.games })}
    </abbr>
  )
}

/** Won or lost, or the place in Arena. */
function Result({ game }: { game: RecentGame }) {
  const { t } = useTranslation()
  const { win, place } = game
  if (place !== null) return <abbr className="result" title={t('stat.place', { n: place })}>{t('stat.place.short', { n: place })}</abbr>
  const colour = isAside(game) ? '' : win ? ' good' : ' bad'
  return <abbr className={`result${colour}`} title={t(win ? 'stat.win' : 'stat.loss')}>{t(win ? 'stat.win.short' : 'stat.loss.short')}</abbr>
}
