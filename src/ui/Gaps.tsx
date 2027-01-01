import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ANSWER, COUNTS_FROM, EVEN, type GapOpponent, type GapsPage, type GapSuggestion } from '../core/gaps'
import type { Role } from '../core/match'
import { GOAL, PUBLIC_SOURCES, type Champion as ChampionData, type SourceStatus } from '../core/types'
import { Box } from './Box'
import { Champion, Portrait } from './Champion'
import { PublicSources } from './PublicNumbers'
import { RoleChoice } from './RoleChoice'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { decimal, wholeNumber } from './time'
import { Difference, show } from './values'

/** With more of them the rest is in the list. */
const CHIPS = 12

interface Props {
  page: GapsPage
  /** The chosen one, which may be ahead of `page`. */
  lane: Role
  onLane(lane: Role): void
  /** Without a game there is no page about a champion. */
  isPlayed(champion: ChampionData): boolean
  onChampion(champion: ChampionData): void
  sources: SourceStatus[]
  patch: string | null
  attempt: string
  locale: string
}

/** Which opponents of a lane nobody of the pool is good into, and who would close the gap. spec: POOL-014 to POOL-016 */
export function Gaps({ page, lane, onLane, isPlayed, onChampion, sources, patch, attempt, locale }: Props) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const { role, opponents, answered, open, unknown, openShare, counting, typical, suggestions, names } = page
  const number = (value: number) => wholeNumber(locale, value)
  const percent = (value: number) => show(t, locale, 'winRate', value, 1)
  const where = t(`role.${role}`)
  const labelName = (label: string) => names[label] ?? t(`label.${label}`)
  const openOnes = opponents.filter(({ state }) => state === 'open')
  const gamesOf = (games: number) => t('pool.gaps.games', { n: number(games), all: number(COUNTS_FROM) })
  const opens = (champion: ChampionData) => (isPlayed(champion) ? onChampion : undefined)

  return (
    <Box
      className="foes gaps"
      title={t('pool.gaps')}
      hint={t('pool.gaps.hint', { edge: decimal(locale, ANSWER, 1, true), even: show(t, locale, 'winRate', EVEN, 0) })}
      button={<RoleChoice role={lane} onChange={onLane} label={t('pool.gaps.lane')} />}
    >
      {opponents.length === 0 ? (
        <p className="note">{t('pool.gaps.noLane', { lane: where })}</p>
      ) : (
        <div className="gapLead">
          <p>
            {[
              counting === 0
                ? t('pool.gaps.nobodyCounts', { lane: where, n: number(COUNTS_FROM), all: number(opponents.length) })
                : open + unknown === 0
                  ? t('pool.gaps.closed', { lane: where, all: number(opponents.length) })
                  : t('pool.gaps.lead', { lane: where, n: number(answered), all: number(opponents.length) }),
              counting > 0 && open > 0 && t('pool.gaps.open', { n: number(open), share: percent(openShare) }),
              unknown > 0 && t('pool.gaps.unknown', { n: number(unknown) }),
            ]
              .filter(Boolean)
              .join(' ')}
          </p>
          {openOnes.length > 0 && (
            <ul className="gapFoes" aria-label={t('pool.gaps.without')}>
              {openOnes.slice(0, CHIPS).map(({ champion, share }) => (
                <li key={champion.id}>
                  <Portrait champion={champion} attempt={attempt} />
                  {champion.name} <span className="mono">{percent(share)}</span>
                </li>
              ))}
              {openOnes.length > CHIPS && <li className="more">{t('pool.gaps.more', { n: number(openOnes.length - CHIPS) })}</li>}
            </ul>
          )}
          {typical.length > 0 && (
            <p>
              {t('pool.gaps.typical')} <strong>{typical.map(labelName).join(', ')}</strong>
            </p>
          )}
        </div>
      )}
      <Missing page={page} sources={sources} />
      {open > 0 && suggestions.length === 0 && <p className="gapLine">{t('pool.gaps.none')}</p>}
      {suggestions.length > 0 && <Suggestions {...{ suggestions, attempt, gamesOf, opens, percent, labelName }} />}
      {opponents.length > 0 && (
        <p className="gapLine">
          <button className="link" type="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {t(all ? 'pool.gaps.hide' : 'pool.gaps.show', { n: number(opponents.length) })}
          </button>
        </p>
      )}
      {all && opponents.length > 0 && <Opponents {...{ opponents, attempt, locale, gamesOf, opens, percent }} />}
      <p className="foot">{t('pool.gaps.about', { n: number(COUNTS_FROM) })}</p>
      <PublicSources state={page.public} patch={patch} />
    </Box>
  )
}

/** How many of the open opponents that are looked up are there, and why no more. spec: POOL-016.S1, POOL-016.S3 */
function Missing({ page: { public: numbers, opponents }, sources }: { page: GapsPage; sources: SourceStatus[] }) {
  const { t } = useTranslation()
  const { loading, loaded, wanted } = numbers
  const offline = !loading && PUBLIC_SOURCES.every((name) => sources.some(({ source, state, lastError }) => source === name && state === 'failing' && lastError === 'offline'))
  const unknown = opponents.some(({ state }) => state === 'unknown')
  if (loaded === wanted && !(offline && (unknown || opponents.length === 0))) return null
  return (
    <p className="gapLine" role="status">
      {t(loaded === wanted ? 'pool.gaps.offline.all' : offline ? 'pool.gaps.offline' : 'pool.gaps.loading', { n: loaded, all: wanted })}
    </p>
  )
}

interface SuggestionsProps {
  suggestions: GapSuggestion[]
  attempt: string
  gamesOf(games: number): string
  opens(champion: ChampionData): ((champion: ChampionData) => void) | undefined
  percent(value: number): string
  labelName(label: string): string
}

/** Who would close the gap. At first in the order in which they were found. spec: POOL-015 */
function Suggestions({ suggestions, attempt, gamesOf, opens, percent, labelName }: SuggestionsProps) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting({
    name: ({ champion }: GapSuggestion) => champion.name,
    answers: ({ answers }) => answers.length,
    why: ({ points }) => points,
  })
  const why = ({ share, answers, brings, labels }: GapSuggestion) =>
    [
      ...(answers.length > 0 ? [t('pool.gaps.of', { share: percent(share) })] : []),
      ...brings.map((kind) => t('pool.gaps.brings', { kind: t(`label.damage-${kind}`) })),
      ...labels.map(labelName),
    ].join(' · ')

  return (
    <table className="games">
      <thead>
        <tr>
          <SortHeading {...by} column="name" text={t('pool.gaps.suggested')} rising />
          <SortHeading {...by} column="answers" text={t('pool.gaps.answers')} />
          <SortHeading {...by} column="why" text={t('pool.ideas.why')} />
          <td />
        </tr>
      </thead>
      <tbody>
        {sorted(suggestions).map((suggestion) => {
          const { champion, kind, inPlan, games, answers } = suggestion
          return (
            <tr key={champion.id}>
              <th scope="row">
                <Champion champion={champion} attempt={attempt} onOpen={opens(champion)} />
              </th>
              <td className="wrap">{answers.length > 0 ? answers.map((each) => each.champion.name).join(', ') : t('source.none')}</td>
              <td className="wrap">{why(suggestion)}</td>
              <td className="todo">
                {kind === 'new' ? (
                  <button className="small" type="button" aria-label={t('pool.gaps.learn', { name: champion.name })} onClick={() => void window.api.savePlan(champion.id, GOAL.standard, '')}>
                    {t('pool.ideas.learn')}
                  </button>
                ) : games < COUNTS_FROM ? (
                  t(inPlan ? 'pool.gaps.playMore.plan' : 'pool.gaps.playMore', { games: gamesOf(games) })
                ) : (
                  t('pool.gaps.takeIn')
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

interface OpponentsProps {
  opponents: GapOpponent[]
  attempt: string
  locale: string
  gamesOf(games: number): string
  opens(champion: ChampionData): ((champion: ChampionData) => void) | undefined
  percent(value: number): string
}

/** Every opponent of the lane. At first those without an answer, then the most played. spec: POOL-014.S5 */
function Opponents({ opponents, attempt, locale, gamesOf, opens, percent }: OpponentsProps) {
  const { t } = useTranslation()
  const nearlyOf = ({ nearly }: GapOpponent) => nearly.map(({ champion, games }) => `${champion.name} (${gamesOf(games)})`).join(', ')
  const { sorted, by } = useSorting({
    name: ({ champion }: GapOpponent) => champion.name,
    share: ({ share }) => share,
    best: ({ state, best }) => (state === 'answered' ? best!.champion.name : null),
    edge: ({ best }) => best?.edge ?? null,
    total: ({ best }) => best?.total ?? null,
    nearly: (opponent) => nearlyOf(opponent) || null,
  })
  return (
    <Scroll rows={opponents.length} label={t('pool.gaps.list')}>
      <table className="games gapList" aria-label={t('pool.gaps.list')}>
        <thead>
          <tr>
            <SortHeading {...by} column="name" text={t('stat.by.opponent')} rising />
            <SortHeading {...by} column="share" text={t('pool.gaps.share')} className="number" />
            <SortHeading {...by} column="best" text={t('pool.gaps.best')} rising />
            <SortHeading {...by} column="edge" text={t('pool.gaps.edge')} meaning={t('pool.gaps.edge.meaning', { edge: decimal(locale, ANSWER, 1, true) })} className="number" />
            <SortHeading {...by} column="total" text={t('pool.gaps.total')} meaning={t('pool.gaps.total.meaning')} className="number" />
            <SortHeading {...by} column="nearly" text={t('pool.gaps.nearly')} meaning={t('pool.gaps.nearly.meaning', { n: COUNTS_FROM })} rising />
          </tr>
        </thead>
        <tbody>
          {sorted(opponents).map((opponent) => {
            const { champion, share, state, best } = opponent
            return (
              <tr key={champion.id}>
                <th scope="row">
                  <Champion champion={champion} attempt={attempt} />
                </th>
                <td className="number">{percent(share)}</td>
                <td>
                  {state === 'answered' && best ? (
                    <Champion champion={best.champion} attempt={attempt} onOpen={opens(best.champion)} />
                  ) : state === 'unknown' ? (
                    <span className="dim">{t('pool.gaps.notKnown')}</span>
                  ) : (
                    <>
                      <span className="bad">{t('pool.gaps.noAnswer')}</span>
                      {best && <span className="dim"> · {t('pool.gaps.closest', { name: best.champion.name })}</span>}
                    </>
                  )}
                </td>
                <td className="number">{best ? <Difference value={best.edge} digits={1} locale={locale} /> : t('source.none')}</td>
                <td className="number">{best ? percent(best.total) : t('source.none')}</td>
                <td className="wrap">{nearlyOf(opponent)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Scroll>
  )
}
