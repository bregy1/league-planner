import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { ROLES } from '../../core/match'
import { highestRank, rankValue } from '../../core/rank'
import { durationParts } from '../../core/reality'
import { shownName } from '../../core/rules'
import { mainAccount, smurfOf } from '../../core/smurf'
import type { Account, AccountNumbers, Champion as ChampionData, Filters, Group, ProfileChoice, Rank, SideBySide, SyncState } from '../../core/types'
import { Champion, Portrait } from '../Champion'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { createKept } from '../kept'
import { RankName } from '../RankName'
import { RoleDrawing } from '../RoleSymbol'
import { Scroll } from '../Scroll'
import { SmurfLabel } from '../Smurf'
import { SortHeading, useSorting } from '../SortHeading'
import { count, date, day, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { balance, show } from '../values'
import { WinRate } from '../WinRate'
import { CombinedMark, ManySymbol, OnlyAccount } from './Combined'

/** Whose profile shows all accounts, by the ID of the player. The own one is ''. */
const opened = createKept<readonly string[]>([])

/** Whether this profile shows all accounts, and how to change that. */
export function useAllAccounts(player = '') {
  const open = opened.use()
  return [open.includes(player), (all: boolean) => opened.choose([...open.filter((each) => each !== player), ...(all ? [player] : [])])] as const
}

/** The strengths of a player stand in their profile. The own ones have an entry in the sidebar. */
export interface StrengthsView {
  shown: boolean
  show(shown: boolean): void
}

/** "Profile | All accounts | Strengths": what there is about one player, in one place. spec: STAT-038.S1, STAT-039.S4 */
export function ViewSwitch({ player, several, strengths }: { player?: string; several: boolean; strengths?: StrengthsView }) {
  const { t } = useTranslation()
  const [wantsAll, showAll] = useAllAccounts(player)
  if (!several && !strengths) return null
  const all = wantsAll && several
  const inStrengths = strengths?.shown ?? false
  function show(next: boolean) {
    showAll(next)
    strengths?.show(false)
  }
  return (
    <span className="toggle views" role="group" aria-label={t('profile.view')}>
      <button type="button" aria-pressed={!inStrengths && !all} onClick={() => show(false)}>
        {t('profile.view.profile')}
      </button>
      {several && (
        <button type="button" aria-pressed={!inStrengths && all} onClick={() => show(true)}>
          {t('profile.accounts')}
        </button>
      )}
      {strengths && (
        <button type="button" aria-pressed={inStrengths} onClick={() => strengths.show(true)}>
          {t('nav.strengths')}
        </button>
      )}
    </span>
  )
}

interface Props {
  accounts: Account[]
  sync: SyncState
  filters: Filters
  of?: ProfileChoice
  attempt: string
  locale: string
  onOnly(id: string): void
  onChampion(champion: ChampionData): void
}

/** Every account of a player side by side, and what each did on the champions played most. spec: STAT-038 */
export function AllAccounts({ accounts, sync, filters, of, attempt, locale, onOnly, onChampion }: Props) {
  const data = useAnswer(() => window.api.getSideBySide(filters, of), [filters, accounts, sync])
  if (!data) return null
  const ticked = accounts.filter(({ selected }) => selected)
  return (
    <>
      <Table {...{ accounts, ticked, data, attempt, locale, onOnly }} />
      {/* Other ticks are other columns, so the table begins anew. */}
      {data.champions.length > 0 && <Champions key={ticked.map(({ id }) => id).join()} {...{ accounts, ticked, attempt, locale, onChampion }} champions={data.champions} />}
    </>
  )
}

type Row = SideBySide['rows'][number] & { account: Account }

interface TableProps extends Pick<Props, 'accounts' | 'attempt' | 'locale' | 'onOnly'> {
  ticked: Account[]
  data: SideBySide
}

/** spec: STAT-038.S2 to STAT-038.S4 */
function Table({ accounts, ticked, data, attempt, locale, onOnly }: TableProps) {
  const { t } = useTranslation()
  const now = useNow()
  const { sorted, by } = useSorting({
    name: ({ id }: Row) => shownName(id, accounts),
    level: ({ account }) => account.level,
    solo: ({ account }) => account.ranks.solo ? rankValue(account.ranks.solo) : null,
    flex: ({ account }) => account.ranks.flex ? rankValue(account.ranks.flex) : null,
    peak: ({ peak }) => peak && rankValue(peak),
    games: ({ numbers }) => numbers && numbers.games,
    record: ({ numbers }) => numbers && balance(numbers),
    winRate: ({ numbers }) => numbers && numbers.winRate,
    kda: ({ numbers }) => numbers && numbers.kda,
    role: ({ numbers }) => numbers?.role ? ROLES.indexOf(numbers.role.role) : null,
    time: ({ numbers }) => numbers && numbers.seconds,
    last: ({ numbers }) => numbers && numbers.lastAt,
  })
  const rows = data.rows.flatMap((row): Row[] => {
    const account = accounts.find(({ id }) => id === row.id)
    return account ? [{ ...row, account }] : []
  })
  // spec: STAT-038.S3 — below the others in every order.
  const shown = [true, false].flatMap((on) => sorted(rows.filter(({ account }) => account.selected === on)))
  const main = mainAccount(accounts)
  const none = t('source.none')
  const all = data.combined?.games ?? 0
  return (
    <section className="panel flush" aria-label={t('profile.accounts')}>
      <header>
        <h2>{t('profile.accounts')}</h2>
      </header>
      <div className="sideBySide">
        <Scroll rows={rows.length} label={t('profile.accounts')}>
          <table className="games">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('stat.by.account')} rising />
                <SortHeading {...by} column="level" text={t('profile.accounts.level')} className="number" />
                <SortHeading {...by} column="solo" text={t('queue.solo')} />
                <SortHeading {...by} column="flex" text={t('queue.flex')} />
                <SortHeading {...by} column="peak" text={t('profile.peak', { queue: t('queue.solo') })} meaning={t('profile.accounts.peak.meaning')} />
                <SortHeading {...by} column="games" text={t('stat.games')} meaning={t('profile.accounts.games.meaning')} className="number" />
                <SortHeading {...by} column="record" text={t('stat.record')} meaning={t('stat.record.meaning')} className="number" />
                <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
                <SortHeading {...by} column="kda" text={t('stat.kda')} className="number" />
                <SortHeading {...by} column="role" text={t('profile.accounts.role')} rising />
                <th scope="col" data-column="champions">
                  {t('stat.mostPlayed')}
                </th>
                <SortHeading {...by} column="time" text={t('profile.accounts.time')} meaning={t('profile.accounts.time.meaning')} className="number" />
                <SortHeading {...by} column="last" text={t('profile.accounts.last')} className="number" />
              </tr>
            </thead>
            <tbody>
              {shown.map(({ id, account, peak, since, numbers }) => (
                <tr key={id} className={account.selected ? undefined : 'off'}>
                  <th scope="row" data-column="name">
                    <OnlyAccount {...{ id, accounts, onOnly }} />
                    <span className="which">
                      <WhichAccount account={account} main={account === main} />
                      {!account.selected && <small>{t('profile.accounts.off')}</small>}
                    </span>
                  </th>
                  <td data-column="level" className="number">
                    {account.level === null ? none : wholeNumber(locale, account.level)}
                  </td>
                  <RankCell column="solo" rank={account.ranks.solo} locale={locale} />
                  <RankCell column="flex" rank={account.ranks.flex} locale={locale} />
                  <td data-column="peak" title={since !== null ? t('seen.since', { date: date(locale, since) }) : peak?.at ? date(locale, peak.at) : undefined}>
                    {peak ? (
                      <>
                        {rankName(t, peak)}
                        <small>{t('profile.points', { n: wholeNumber(locale, peak.points) })}</small>
                      </>
                    ) : (
                      none
                    )}
                  </td>
                  <Numbers {...{ numbers, attempt, locale }} share={account.selected && numbers && all > 0 ? (100 * numbers.games) / all : null} />
                  <td data-column="last" className="number">
                    {numbers ? day(t, locale, numbers.lastAt, now) : none}
                  </td>
                </tr>
              ))}
            </tbody>
            {/* One account has nothing to add up. */}
            {ticked.length > 1 && (
              <tfoot>
                <tr>
                  <th scope="row" data-column="name">
                    <CombinedMark {...{ ticked, locale }} />
                  </th>
                  <td data-column="level" />
                  <RankCell column="solo" rank={highestRank(ticked, 'solo')?.rank} locale={locale} />
                  <RankCell column="flex" rank={highestRank(ticked, 'flex')?.rank} locale={locale} />
                  <td data-column="peak" />
                  <Numbers {...{ attempt, locale }} numbers={data.combined} share={null} />
                  <td data-column="last" />
                </tr>
              </tfoot>
            )}
          </table>
        </Scroll>
      </div>
    </section>
  )
}

/** A smurf account, or the main one. */
function WhichAccount({ account, main }: { account: Account; main: boolean }) {
  const { t } = useTranslation()
  const smurf = smurfOf(account)
  if (smurf) return <SmurfLabel smurf={smurf} />
  return main ? <small>{t('profile.accounts.main')}</small> : null
}

function RankCell({ column, rank, locale }: { column: string; rank: Rank | undefined; locale: string }) {
  const { t } = useTranslation()
  return (
    <td data-column={column}>
      {rank ? (
        <span className="rankCell">
          <Crest tier={rank.tier} />
          <span>
            <RankName rank={rank} />
            <small>{t('profile.points', { n: wholeNumber(locale, rank.points) })}</small>
          </span>
        </span>
      ) : (
        t('source.none')
      )}
    </td>
  )
}

interface NumbersProps extends Pick<Props, 'attempt' | 'locale'> {
  numbers: AccountNumbers | null
  /** Of the games of all ticked accounts, in percent. Null where it says nothing. */
  share: number | null
}

const COLUMNS = ['games', 'record', 'winRate', 'kda', 'role', 'champions', 'time']

/** What the games of a row add up to. Without a game each of them is "–". */
function Numbers({ numbers, share, attempt, locale }: NumbersProps) {
  const { t } = useTranslation()
  if (!numbers) {
    return COLUMNS.map((column) => (
      <td key={column} data-column={column} className={column === 'role' || column === 'champions' ? undefined : 'number'}>
        {t('source.none')}
      </td>
    ))
  }
  const { games, wins, losses, winRate, kda, role, champions, seconds } = numbers
  return (
    <>
      <td data-column="games" className="number">
        {wholeNumber(locale, games)}
        {share !== null && (
          <span className="share">
            <span aria-hidden="true">
              <i style={{ width: `${share}%` }} />
            </span>
            <small>{show(t, locale, 'winRate', share, 0)}</small>
          </span>
        )}
      </td>
      <td data-column="record" className="number">
        <span className="wins">{wholeNumber(locale, wins)}</span>–<span className="losses">{wholeNumber(locale, losses)}</span>
      </td>
      <td data-column="winRate" className="number">
        <WinRate value={winRate} games={games} locale={locale} />
      </td>
      <td data-column="kda" className="number">
        {show(t, locale, 'kda', kda)}
      </td>
      <td data-column="role">
        {role ? (
          <span className="roleName">
            <RoleDrawing role={role.role} />
            <span>
              {t(`role.${role.role}`)} <small>{show(t, locale, 'winRate', role.share, 0)}</small>
            </span>
          </span>
        ) : (
          t('source.none')
        )}
      </td>
      <td data-column="champions">
        <span className="faces">
          {champions.map(({ champion, games: played }) => {
            const text = `${champion.name}, ${t('stat.games', count(locale, played))}`
            return (
              <span key={champion.id} role="img" aria-label={text} title={text}>
                <Portrait champion={champion} attempt={attempt} />
                {wholeNumber(locale, played)}
              </span>
            )
          })}
        </span>
      </td>
      <td data-column="time" className="number">
        {duration(t, locale, seconds)}
      </td>
    </>
  )
}

/** The two largest units, as on the reality check, but short. spec: REAL-002.S5 */
const duration = (t: TFunction, locale: string, seconds: number) =>
  durationParts(seconds)
    .map(([unit, n]) => t(`profile.accounts.time.${unit}`, { n: wholeNumber(locale, n) }))
    .join(' ') || t('source.none')

type ChampionRow = SideBySide['champions'][number]
/** With more accounts than this a cell takes two lines in a small window. */
const MANY = 4

interface ChampionsProps extends Pick<Props, 'accounts' | 'attempt' | 'locale' | 'onChampion'> {
  ticked: Account[]
  champions: ChampionRow[]
}

/** spec: STAT-038.S5 */
function Champions({ accounts, ticked, champions, attempt, locale, onChampion }: ChampionsProps) {
  const { t } = useTranslation()
  const columns = Object.fromEntries(ticked.map(({ id }) => [id, ({ by }: ChampionRow) => by[id]?.games ?? null]))
  const { sorted, by } = useSorting<ChampionRow, string>(
    { ...columns, name: ({ champion }) => champion.name, all: ({ all }) => all.games },
    { column: 'all', descending: true },
  )
  const together = ticked.length > 1
  return (
    <section className="panel flush" aria-label={t('profile.accounts.champions')}>
      <header>
        <h2>{t('profile.accounts.champions')}</h2>
        <span className="hint">{t('profile.accounts.champions.what')}</span>
      </header>
      <div className={ticked.length > MANY ? 'byAccount many' : 'byAccount'}>
        <table className="games">
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
              {together && (
                <SortHeading
                  {...by}
                  column="all"
                  text={
                    <>
                      <ManySymbol />
                      {t('profile.combined.column')}
                    </>
                  }
                  className="number together"
                />
              )}
              {ticked.map(({ id }) => (
                <SortHeading key={id} {...by} column={id} text={shownName(id, accounts)} className="number" />
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted(champions).map(({ champion, all, by: of }) => (
              <tr key={champion.id}>
                <th scope="row">
                  <Champion champion={champion} attempt={attempt} onOpen={onChampion} />
                </th>
                {together && <Played className="number together" played={all} locale={locale} />}
                {ticked.map(({ id }) => (
                  <Played key={id} className="number" played={of[id]} locale={locale} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Played({ played, className, locale }: { played: Pick<Group, 'games' | 'winRate'> | undefined; className: string; locale: string }) {
  const { t } = useTranslation()
  return (
    <td className={className}>
      {played ? (
        <>
          <WinRate value={played.winRate} games={played.games} digits={0} locale={locale} /> <small>{wholeNumber(locale, played.games)}</small>
        </>
      ) : (
        t('source.none')
      )}
    </td>
  )
}
