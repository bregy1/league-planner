import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChampionUse, LanePlayer, OnlyMastery, OurChampion, PlayedElsewhere, TheirChampion } from '../../core/team'
import type { Held } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import { called, isOpen, usesOf } from '../comparison/chosen'
import { Accounts, Against, Answers, Good, Help, Takes } from '../comparison/Details'
import { isFocusLost } from '../comparison/focus'
import { sortUses, USE_COLUMNS, type UseColumn } from '../comparison/sortUses'
import { useAbout } from '../comparison/Ten'
import { bothMeaning, withoutUse } from '../comparison/Use'
import { usePlayer, type PlayerPage } from '../comparison/useAnalysis'
import { HeldMark } from '../HeldMark'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { RoleSymbol } from '../RoleSymbol'
import { Scroll } from '../Scroll'
import type { TeamPage } from '../Shell'
import { sortedBy, SortHeading, type Sorting } from '../SortHeading'
import { stays } from '../stays'
import type { OpenPlayer, TeamProps } from '../teams'
import { ownName } from '../teams/ownName'
import { ago, count, day, wholeNumber } from '../time'
import { useNow } from '../useNow'
import { useShowing } from '../useShowing'
import { points, Points, show } from '../values'
import { WinRate } from '../WinRate'

interface Props extends TeamProps {
  /** Above which its tab is. */
  page: TeamPage
  open: OpenPlayer
  /** Another champion of the player was chosen. */
  onOpen(open: OpenPlayer): void
  /** The tab goes. */
  onClose(): void
}

/** SCR-player: everything one player plays, and what we have against it. spec: SCOUT-013 to SCOUT-017, SCOUT-023 */
export function Player({ page, open, onOpen, onClose, ...props }: Props) {
  const { t } = useTranslation()
  const { status, sync, locale, onPage } = props
  const found = usePlayer(props, open)
  // spec: SCOUT-008.S1
  useShowing([], [open.player])
  const clock = useNow()
  const [said, say] = useState('')
  const attempt = pictureAttempt(status, sync)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    document.querySelector('.page')?.scrollTo({ top: 0 })
  }, [])
  // What was clicked is gone, so the keyboard goes on from the title.
  useEffect(() => {
    if (isFocusLost()) heading.current?.focus({ preventScroll: true })
  }, [])

  const now = found?.lane[open.side]
  // The role can have changed since the tab was opened.
  const { name: title, role } = found && now ? { name: now.name, role: found.lane.role } : open
  const name = called(t, { name: title, role })
  const isOurs = open.side === 'us'
  const nameOf = (ours: boolean) => found?.page.teams.find(({ own }) => own === ours)?.name
  const enemy = nameOf(false)
  const team = isOurs ? ownName(t, nameOf(true)) : enemy
  // The tab says the same.
  useEffect(() => {
    if (title !== open.name || role !== open.role) onOpen({ ...open, name: title, role })
  }, [title, role])
  return (
    <div className="comparison">
      <header ref={stays} className="bar">
        <div className="top">
          <PageName {...{ page, name, heading }} />
        </div>
      </header>
      <p className="said" role="status">
        {said}
      </p>
      {found === null && (
        <section className="panel">
          <h2>{t('player.gone.title')}</h2>
          <p>{t('player.gone')}</p>
          <button className="primary" type="button" onClick={onClose}>
            {t('player.close')}
          </button>
        </section>
      )}
      {found && now && (
        <header className={`pl-head ${open.side}`}>
          <RoleSymbol role={role} />
          <div>
            <p className="pl-name">{title}</p>
            <p>
              {/* Told apart by the word and the frame, not only by the colour. spec: SCOUT-023.S5 */}
              <b className="pl-team">{team}</b>
              <b>{t(`role.${role}`)}</b>
              {isOurs && enemy && <span>{t('player.against', { name: enemy })}</span>}
              {/* spec: SCOUT-008.S6 */}
              {now.lookedAt !== null && <span>{t('teams.box.checked', { ago: ago(t, now.lookedAt, clock) })}</span>}
            </p>
          </div>
        </header>
      )}
      {found && now && (
        <Shown
          {...{ found, open, attempt, locale }}
          player={now}
          onTeams={() => onPage('teams')}
          onChoose={({ id, name }) => {
            say(t('comparison.said.chosen', { name }))
            onOpen({ ...open, champion: id })
          }}
        />
      )}
    </div>
  )
}

interface ShownProps {
  found: PlayerPage
  open: OpenPlayer
  player: LanePlayer
  onTeams(): void
  onChoose(champion: ChampionUse['champion']): void
  attempt: string
  locale: string
}

function Shown({ found: { page, lane }, open: { side, champion }, player, onTeams, onChoose, attempt, locale }: ShownProps) {
  const { t } = useTranslation()
  const uses = usesOf(lane, side)
  const only: OnlyMastery | PlayedElsewhere | undefined = [...player.onlyMastery, ...player.elsewhere].find((each) => each.champion.id === champion)
  // The one that was chosen can have gone, for example with another role. spec: SCOUT-023.S1
  const use = only ? undefined : (uses.find((each) => each.champion.id === champion) ?? uses[0])
  const rows = [...uses, ...player.onlyMastery]
  const byMastery = player.stage === 'mastery'
  const hasOwn = page.teams.some(({ own }) => own)
  const their = side === 'them' ? (use as TheirChampion | undefined) : undefined
  const our = side === 'us' ? (use as OurChampion | undefined) : undefined
  const parts = { lane, attempt, locale }
  return (
    <div className="pl-work">
      <div className={`pl-main ${side}`}>
        {use && <Large {...{ use, player, byMastery, attempt, locale }} />}
        {only && <LargeByMastery {...{ only, attempt, locale }} />}
        {byMastery && <p className="pl-line">{t(use ? 'player.follow' : 'comparison.nothing.yet')}</p>}
        {player.stage === 'nothing' && uses.length === 0 && <p className="pl-line">{t('comparison.nothing')}</p>}
        {player.also && (
          <p className="pl-line">
            {t('player.also', { ...count(locale, player.also.games), role: t(`role.${player.also.role}`), champion: player.also.champion.name })}
          </p>
        )}
        {rows.length > 0 && <Champions {...{ rows, chosen: only ?? use, player, byMastery, onChoose, attempt, locale }} />}
      </div>
      <div className="pl-beside">
        {their && (
          <>
            {their.ban ? (
              <Takes {...parts} page={page} share={their.share} ban={their.ban} />
            ) : (
              <section className="part">
                <h3>{t('comparison.takes')}</h3>
                <p>{t(byMastery ? 'player.ban.follows' : 'comparison.tooFew')}</p>
              </section>
            )}
            <section className="part">
              <Answers {...parts} own={hasOwn} open={isOpen(page, lane, 'us')} their={their} onTeams={onTeams} />
              {hasOwn && !byMastery && <Help {...{ page, attempt, locale }} role={lane.role} foe={their.champion} />}
            </section>
          </>
        )}
        {our && !lane.them && (
          <section className="part">
            <p className="dim">{t(page.teams.length === 1 ? 'player.noEnemy' : isOpen(page, lane, 'them') ? 'comparison.open.text' : 'comparison.nobody.text')}</p>
          </section>
        )}
        {our && (
          <>
            {our.against.length > 0 && (
              <section className="part">
                <Good against={our.against} name={lane.them?.name} locale={locale} />
              </section>
            )}
            <Against {...parts} use={our} />
          </>
        )}
        <section className="part">
          <Accounts player={player} />
        </section>
      </div>
    </div>
  )
}

interface UseProps {
  use: ChampionUse
  player: LanePlayer
  /** The games are still to come (SCOUT-013). */
  byMastery: boolean
  attempt: string
  locale: string
}

/** A champion without a ranked game: only its points are known. spec: SCOUT-012.S14, SCOUT-023.S6 */
function LargeByMastery({ only, attempt, locale }: { only: OnlyMastery | PlayedElsewhere; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const { champion, mastery, held } = only
  const elsewhere = 'games' in only && only.games > 0 ? only : undefined
  return (
    <div className="pl-shot">
      <Artwork key={champion.id} champion={champion} attempt={attempt} />
      <div>
        <h2>
          {champion.name} <HeldMark held={held} />
        </h2>
        <p>{[withoutUse(t, elsewhere, locale), mastery !== null && t('comparison.use.mastery', { n: points(t, locale, mastery) })].filter(Boolean).join(' · ')}</p>
        <p className="pl-about">{t(elsewhere ? 'only.elsewhere.meaning' : 'only.meaning')}</p>
      </div>
    </div>
  )
}

/** The chosen champion with its picture. */
function Large({ use, player, byMastery, attempt, locale }: UseProps) {
  const { t } = useTranslation()
  const about = useAbout(use, byMastery, locale)
  const { champion, games, winRate, mastery } = use
  const played = t('player.played', { ...count(locale, player.gamesInRole), games: wholeNumber(locale, games) })
  const won = t('comparison.use.won', { share: show(t, locale, 'winRate', winRate, 0) })
  return (
    <div className="pl-shot">
      <Artwork key={champion.id} champion={champion} attempt={attempt} />
      <div>
        <h2>
          {champion.name} <Marks use={use} locale={locale} />
        </h2>
        <p>{[!byMastery && played, !byMastery && won, mastery !== null && t('comparison.use.mastery', { n: points(t, locale, mastery) })].filter(Boolean).join(' · ')}</p>
        <p className="pl-about">{about}</p>
      </div>
    </div>
  )
}

function Marks({ use: { oneTrick, isNew, both, held }, locale }: { use: ChampionUse & { held?: Held }; locale: string }) {
  const { t } = useTranslation()
  return (
    <>
      {/* spec: POOL-012.S6 */}
      <HeldMark held={held} />
      {oneTrick && <span className="ov-tag solid">{t('over.otp')}</span>}
      {isNew && <span className="ov-tag">{t('comparison.mark.new')}</span>}
      {both === 'sure' && (
        <span className="ov-tag" role="img" aria-label={bothMeaning(t, both, locale)}>
          ⇄
        </span>
      )}
    </>
  )
}

interface ChampionsProps extends Omit<UseProps, 'use'> {
  /** Those that were played first. */
  rows: (ChampionUse | OnlyMastery)[]
  chosen: ChampionUse | OnlyMastery | PlayedElsewhere | undefined
  onChoose: ShownProps['onChoose']
}

/** spec: SCOUT-023.S4, SCOUT-023.S6 */
function Champions({ rows, chosen, player, byMastery, onChoose, attempt, locale }: ChampionsProps) {
  const { t } = useTranslation()
  const now = useNow()
  const [chosenSorting, sort] = useState<Sorting<UseColumn> | null>(null)
  const by = sortedBy(chosenSorting, sort, { column: byMastery ? 'mastery' : 'games', descending: true })
  const heading = (column: UseColumn, className: string) => (
    <SortHeading key={column} rising={column === 'name'} {...by} {...{ column, className }} text={t(`player.${column}`)} meaning={t(`player.${column}.meaning`)} />
  )
  const none = t('source.none')
  return (
    <Scroll rows={rows.length} label={t('player.champions', { name: player.name })}>
      <table className="games pl-table" aria-label={t('player.champions', { name: player.name })}>
        <thead>
          <tr>
            {heading('name', '')}
            {USE_COLUMNS.map((column) => heading(column, 'number'))}
          </tr>
        </thead>
        <tbody>
          {sortUses(rows, by.sorting!).map((row) => {
            const { champion, mastery } = row
            const isChosen = row === chosen
            const name = (
              <button type="button" className="champion" aria-current={isChosen || undefined} onClick={() => onChoose(champion)}>
                <Portrait champion={champion} attempt={attempt} />
                <span>{champion.name}</span>
              </button>
            )
            if (!('games' in row)) {
              return (
                <tr key={champion.id} data-chosen={isChosen || undefined} data-few data-only>
                  <th scope="row">
                    {name}
                    <HeldMark held={row.held} />
                  </th>
                  <td colSpan={USE_COLUMNS.indexOf('mastery')}>{t('only.none')}</td>
                  <td className="number">{points(t, locale, mastery)}</td>
                  <td colSpan={USE_COLUMNS.length - USE_COLUMNS.indexOf('mastery') - 1} />
                </tr>
              )
            }
            const { games, share, winRate, plays, last14Days, lastPlayedAt, few } = row
            return (
              <tr key={champion.id} data-chosen={isChosen || undefined} data-few={(few && !byMastery) || undefined}>
                <th scope="row">
                  {name}
                  <Marks use={row} locale={locale} />
                </th>
                <td className="number">{byMastery ? none : wholeNumber(locale, games)}</td>
                <td className="number">{byMastery ? none : show(t, locale, 'winRate', 100 * share, 0)}</td>
                <td className="number">{byMastery ? none : <WinRate value={winRate} games={games} digits={0} locale={locale} />}</td>
                <td className="number">
                  <Points value={plays} locale={locale} />
                </td>
                <td className="number">{points(t, locale, mastery)}</td>
                <td className="number">{byMastery ? none : wholeNumber(locale, last14Days)}</td>
                <td className="number">{lastPlayedAt === null ? none : day(t, locale, lastPlayedAt, now)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Scroll>
  )
}
