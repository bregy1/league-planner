import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type QueueName, type Role } from '../../core/match'
import type { RoleGames, StrengthMeasure, WorkOnFirst } from '../../core/strengths'
import type { Champion, Filters } from '../../core/types'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type OfProfile, type OpensChampions, type PageProps } from '../PageBar'
import { CombinedMark } from '../profile/Combined'
import { ProfileName, toTitle } from '../profile/ProfileName'
import { panelOf, QueueTabs } from '../profile/QueueTabs'
import { RoleDrawing } from '../RoleSymbol'
import { stays } from '../stays'
import { Against } from '../strengths/Against'
import { Compared } from '../strengths/Compared'
import { First } from '../strengths/First'
import { InWords } from '../strengths/InWords'
import { Killed } from '../strengths/Killed'
import { Measures } from '../strengths/Measures'
import { wordsFor } from '../strengths/words'
import { count, date, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

interface Props extends PageProps, OpensChampions {
  /** A player of a team, with the head of the page that goes with it. Without it, the own accounts. */
  profile?: OfProfile
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
}

/** SCR-strengths: the player against the lane opponents of the same games, in one role. spec: STAT-039 to STAT-044, STAT-007 */
export function Strengths({ profile, onCounter, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onFilters, onChampion } = page
  const tabs = useId()
  const [chosen, choose] = useState<StrengthMeasure | null>(null)
  /** Here and not in the box, which is away while a queue or a period has no games. spec: STAT-043.S5 */
  const [everyChampion, showEveryChampion] = useState(false)
  const measures = useRef<HTMLDivElement>(null)
  const data = useAnswer(() => window.api.getStrengths(filters, profile?.of), [filters, accounts, sync])
  const shown = data !== undefined
  useLayoutEffect(() => {
    if (shown) profile?.onShown?.()
  }, [shown])
  if (!data) return null

  const attempt = pictureAttempt(status, sync)
  const ticked = accounts.filter((account) => account.selected)
  const other = profile?.other ?? false
  const numbers = data.kind === 'numbers' ? data : null
  /** The role that is shown stays, also when it was not chosen: else the page would jump to another one. */
  const role = filters.role ?? numbers?.role ?? null
  const filter = (next: Filters) => onFilters({ ...next, role: next.role ?? role })
  const words = numbers && wordsFor(t, locale, numbers.role, other)
  /** The tabs and the roles count also what was not gone through yet, so both numbers are said. spec: STAT-040.S10 */
  const all = numbers && data.roles.find((each) => each.role === numbers.role)?.games
  const counted =
    numbers &&
    words &&
    (numbers.waiting > 0 && all ? t('strengths.gamesSoFar', { done: wholeNumber(locale, numbers.games), ...count(locale, all), role: words.role }) : t('strengths.gamesAs', { ...count(locale, numbers.games), role: words.role }))
  const measure = numbers && (numbers.measures.find((row) => row.measure === chosen)?.measure ?? firstOf(numbers.work) ?? numbers.measures[0]!.measure)
  const ofPage = { ...filters, role }
  const mark = <CombinedMark {...{ ticked, locale }} />

  /** From the call at the top to its row. */
  function lookAt(next: StrengthMeasure) {
    choose(next)
    const row = measures.current?.querySelector<HTMLElement>(`[data-measure="${next}"] button`)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center' })
  }
  return (
    <>
      <PageBar
        {...page}
        onFilters={filter}
        page="strengths"
        {...profile?.bar}
        scope={numbers ? { kind: 'numbers', accounts: numbers.accounts, games: numbers.games, since: numbers.since ?? 0 } : undefined}
        counted={counted ? [counted, numbers.since !== null && t('stat.since', { date: date(locale, numbers.since) })].filter(Boolean).join(' ') : undefined}
        // spec: STAT-040.S10
        hints={[...(profile?.bar.hints ?? []), ...(numbers && numbers.waiting > 0 ? [t('strengths.waiting', count(locale, numbers.waiting))] : [])]}
        picture={numbers?.mostPlayed}
        filterBy={['period']}
        tabs={
          ticked.length > 0 && (
            <div ref={stays} className="strengthsBar">
              <QueueTabs id={tabs} games={data.byQueue} {...{ queue: filters.queue, locale }} onQueue={(queue: QueueName | null) => filter({ ...filters, queue })} />
              <Roles roles={data.roles} chosen={role} locale={locale} onRole={(next) => onFilters({ ...filters, role: next })} />
            </div>
          )
        }
      >
        {/* In the same place as on the profile. spec: STAT-039.S4 */}
        {profile && (
          <ProfileName
            {...{ accounts, attempt, locale }}
            name={profile.bar.name}
            onOnly={(id) => {
              page.onSelectOnly(id)
              toTitle()
            }}
            player={profile.of.player}
            strengths={profile.strengths}
          />
        )}
        {numbers && words && (numbers.games > 0 || numbers.waiting === 0) && (
          <First
            page={numbers}
            {...{ words, mark, locale }}
            onMeasure={lookAt}
            onAll={() => onFilters({ ...ofPage, period: 'all' })}
            onRole={(next) => onFilters({ ...filters, role: next })}
          />
        )}
      </PageBar>
      {!numbers || !words || !measure || !counted ? (
        <div {...(ticked.length > 0 && panelOf(tabs, filters.queue))}>{data.kind === 'empty' && <NoNumbers {...page} reason={data.reason} ofProfile={profile !== undefined} />}</div>
      ) : numbers.games === 0 ? (
        <div {...panelOf(tabs, filters.queue)}>
          <section className="panel">
            <h2>{t('strengths.first.waiting')}</h2>
            <p>{t('strengths.waiting.nothing', count(locale, numbers.waiting))}</p>
          </section>
        </div>
      ) : (
        <div className="strengths" ref={measures} {...panelOf(tabs, filters.queue)}>
          <InWords page={numbers} title={words.title('said', profile?.bar.name ?? '')} {...{ words, mark, locale }} hasTips={!profile?.enemy} onMeasure={lookAt} />
          <Measures page={numbers} {...{ words, mark, locale, measure, counted }} onMeasure={choose} />
          <div className="two">
            <Against
              against={numbers.against}
              title={words.title('against', profile?.bar.name ?? '')}
              {...{ words, mark, attempt, locale }}
              onEnemy={(enemy) => onCounter(numbers.role, enemy.id)}
            />
            <Compared
              page={numbers}
              title={words.title('champions', profile?.bar.name ?? '')}
              {...{ words, mark, attempt, locale, measure }}
              every={everyChampion}
              onEvery={showEveryChampion}
              onMeasure={choose}
              onChampion={(champion) => onChampion(champion, ofPage)}
            />
          </div>
          <Killed
            kills={numbers.kills}
            jungle={numbers.role === 'JUNGLE'}
            {...{ mark, locale }}
            onLoad={() => void window.api.loadKills(ofPage, profile?.of)}
            onStop={() => void window.api.stopKills(ofPage, profile?.of)}
          />
        </div>
      )}
    </>
  )
}

/** What the page looks at first: what the player should work on, or what is closest to it. */
const firstOf = (work: WorkOnFirst): StrengthMeasure | null => (work.kind === 'weaknesses' ? work.measures[0]! : work.kind === 'none' ? work.lowest : null)

interface RolesProps {
  roles: RoleGames[]
  chosen: Role | null
  locale: string
  onRole(role: Role): void
}

/** One role at a time, with its games. The chosen one is there also without a game. spec: STAT-039.S1 */
function Roles({ roles, chosen, locale, onRole }: RolesProps) {
  const { t } = useTranslation()
  const gamesIn = (role: Role) => roles.find((each) => each.role === role)?.games ?? 0
  const offered = ROLES.filter((role) => role === chosen || gamesIn(role) > 0)
  return (
    <div className="toggle roles" role="group" aria-label={t('filter.role')}>
      {offered.map((role) => {
        const text = t('strengths.few.role', { role: t(`role.${role}`), ...count(locale, gamesIn(role)) })
        return (
          <button key={role} type="button" aria-pressed={role === chosen} aria-label={text} title={text} onClick={() => onRole(role)}>
            <RoleDrawing role={role} />
            <span>{t(`role.${role}`)}</span>
            <span className="mono">{wholeNumber(locale, gamesIn(role))}</span>
          </button>
        )
      })}
    </div>
  )
}
