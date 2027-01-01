import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { ENOUGH, TIE, type Champion as ChampionData, type MatchupRow } from '../../core/types'
import { BlindTable } from '../BlindTable'
import { Champion, Portrait } from '../Champion'
import { ChampionSearch } from '../ChampionSearch'
import { Lane } from '../counter/Lane'
import { FIRST_COUNTER_VIEW, oneDecimal, type CounterProps } from '../counters'
import { GeneralTable } from '../GeneralTable'
import { MatchupDetail } from '../MatchupDetail'
import { gamesOfAll, MatchupTable } from '../MatchupTable'
import { Nobody } from '../Nobody'
import { NoNumbers } from '../NoNumbers'
import { ResultsChoice } from '../OwnResults'
import { PageBar, pictureAttempt } from '../PageBar'
import { publicHints, PublicSources } from '../PublicNumbers'
import { RoleChoice } from '../RoleChoice'
import { stays } from '../stays'
import { decimal, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { show } from '../values'

/** Of the pool, at the top of the page. */
const BEST = 3

const TABS = ['mine', 'general', 'lane'] as const

/** SCR-counter. spec: CNTR-005, CNTR-006, CNTR-008 to CNTR-010, CNTR-012 to CNTR-016, CNTR-019 */
export function CounterPick({ view, onView, entries, onBack, onPool, ...page }: CounterProps) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale } = page
  // spec: CNTR-001.S6 — the numbers of the enemy are asked for only once its general counters are seen.
  const opened = view.tab === 'general' && view.enemy !== null && view.role !== null ? `${view.enemy} ${view.role}` : null
  const [asked, setAsked] = useState<string | null>(null)
  useEffect(() => {
    // Opened again, it is asked again: what failed may be due by then.
    setAsked(null)
    if (!opened) return
    let isLeft = false
    void window.api.loadEnemy(view.enemy!, view.role!).then(() => !isLeft && setAsked(opened))
    return () => void (isLeft = true)
  }, [opened])
  const data = useAnswer(
    () => entries.ask(async () => ({ ...(await window.api.getCounterPick(view.role, view.enemy, view.results)), askedFor: asked })),
    [...[view.role, view.enemy, view.results], ...[accounts, sync, asked]],
  )
  /** All pages scroll in the same place. */
  const top = useRef(0)
  // spec: CNTR-006.S5
  useLayoutEffect(() => {
    const scrolled = document.querySelector('.page')!
    scrolled.scrollTop = top.current
    const keep = () => (top.current = scrolled.scrollTop)
    scrolled.addEventListener('scroll', keep)
    return () => scrolled.removeEventListener('scroll', keep)
  }, [])
  const attempt = pictureAttempt(status, sync)
  // A new patch is known a little earlier than its champions, which arrive together with the pictures.
  const champions = useAnswer(() => window.api.getChampions(), [attempt]) ?? []
  if (!data) return null
  if (data.kind === 'empty') {
    return (
      <>
        <PageBar {...page} page="counter" onBack={onBack} filterBy={[]} />
        <NoNumbers {...page} reason={data.reason} />
      </>
    )
  }
  const { enemy, often, role, hasPool, results, public: state } = data
  const setRole = (next: Role) => onView({ ...view, role: next, answer: null })
  // Until somebody is chosen, the answer is about the one met most. That is not shown (CNTR-006.S3).
  if (!enemy || enemy.id !== view.enemy) {
    return (
      <>
        <PageBar key="choice" {...page} page="counter" onBack={onBack} filterBy={[]} />
        <Choose
          role={view.role ?? role}
          onRole={setRole}
          onChoose={({ id }) => onView({ ...view, tab: 'mine', role, enemy: id, answer: null })}
          {...{ often, champions, attempt }}
        />
        {hasPool ? <BlindTable title={t('blind.mine')} rows={data.blind} {...{ attempt, locale }} /> : <Nobody role={role} onPool={onPool} />}
      </>
    )
  }
  const rows = entries.over(data.rows, data.asked)
  const chosen = rows.find(({ champion }) => champion.id === view.answer) ?? rows[0]
  const isGeneral = view.tab === 'general'
  // spec: CNTR-019 — who is ahead in the lane, so nothing here is about the WR.
  const isLane = view.tab === 'lane'
  const general = data.general!
  // spec: CNTR-016.S4, POOL-012.S2
  const best = isLane ? [] : (isGeneral ? general.rows.filter((row) => gamesOfAll(row) >= ENOUGH) : rows).filter(({ total, held }) => total !== null && !held).slice(0, BEST)
  const onlyBad = rows.length > 0 && rows.every(({ held }) => held)
  const choose = (row: MatchupRow) => onView({ ...view, role, answer: row.champion.id })
  return (
    <>
      <PageBar
        key="answers"
        {...page}
        page="counter"
        onBack={onBack}
        hints={isLane ? [t('counter.lane.about')] : isGeneral ? [t('counter.everybody.about')] : [t('counter.about'), ...(hasPool && results !== 'mine' ? publicHints(t, state, locale) : [])]}
        filterBy={[]}
        // spec: CNTR-016.S6
        ownFilter={isGeneral || isLane ? undefined : <ResultsChoice results={view.results} onChange={(results) => onView({ ...view, results })} />}
        picture={enemy}
        takesFocus
      >
        <section className="lead" aria-label={t('counter.enemy')}>
          <div className="picked">
            <h2>{t('counter.enemy')}</h2>
            <p>
              <Portrait champion={enemy} attempt={attempt} />
              <span>
                <strong>{enemy.name}</strong>
                {/* In case nobody looked at the choice at the top right. */}
                {!isGeneral && !isLane && (
                  <small className="whose">
                    <span>{t(`counter.results.${results === 'with' ? 'all' : results}`)}</span>
                    {/* spec: CNTR-013.S8 */}
                    {results === 'with' && <span className="added">{t('counter.results.with')}</span>}
                  </small>
                )}
              </span>
            </p>
            <div className="row">
              <RoleChoice role={view.role ?? role} onChange={setRole} />
              <button type="button" onClick={() => onView({ ...view, enemy: null, answer: null })}>
                {t('counter.enemy.another')}
              </button>
              {/* spec: CNTR-006.S6 */}
              <button type="button" onClick={() => onView({ ...FIRST_COUNTER_VIEW, role: view.role ?? role })}>
                {t('counter.clear')}
              </button>
            </div>
          </div>
          {best.length > 0 && <Best rows={best} attempt={attempt} locale={locale} />}
          {/* spec: CNTR-013.S6 */}
          {!isGeneral && !isLane && rows.length > 0 && best.length === 0 && <p className="noGame">{onlyBad ? t('pool.onlyBad') : t('counter.mine.none', { name: enemy.name })}</p>}
          {isGeneral && general.rows.length > 0 && best.length === 0 && (
            <p className="noGame">{t('counter.everybody.few', { n: wholeNumber(locale, ENOUGH), name: enemy.name })}</p>
          )}
        </section>
      </PageBar>
      <div ref={stays} className="an-bar">
        <div className="an-parts" role="group" aria-label={t('counter.tabs')}>
          {TABS.map((tab) => (
            <button key={tab} type="button" aria-pressed={view.tab === tab} onClick={() => onView({ ...view, tab })}>
              {t(`counter.tab.${tab}`)}
            </button>
          ))}
        </div>
      </div>
      {isLane ? (
        <Lane
          key={`${enemy.id} ${view.role ?? role}`}
          role={view.role ?? role}
          onlyPool={view.onlyPool}
          onOnlyPool={(onlyPool) => onView({ ...view, onlyPool })}
          changes={[accounts, sync]}
          {...{ enemy, attempt, locale }}
        />
      ) : isGeneral ? (
        <GeneralTable {...general} isStale={data.askedFor !== opened} patch={status.patch} {...{ enemy, attempt, locale }} />
      ) : !hasPool ? (
        <Nobody role={role} onPool={onPool} />
      ) : !chosen ? (
        <section className="panel">
          <p>{t('counter.taken', { name: enemy.name })}</p>
        </section>
      ) : (
        <div className="pair withDetail">
          <MatchupTable
            title={t('counter.list', { name: enemy.name })}
            hint={t('counter.list.hint', { n: TIE })}
            onChoose={choose}
            {...{ rows, results, chosen, attempt, locale }}
          >
            {results !== 'mine' && <PublicSources state={state} patch={status.patch} />}
          </MatchupTable>
          <MatchupDetail row={chosen} role={role} patch={status.patch} onHold={() => choose(chosen)} {...{ results, entries, locale }} />
        </div>
      )}
    </>
  )
}

interface ChooseProps {
  role: Role
  onRole(role: Role): void
  /** Met most in this role. */
  often: ChampionData[]
  champions: ChampionData[]
  onChoose(champion: ChampionData): void
  attempt: string
}

/** The first step: whom to play against. spec: CNTR-006 */
function Choose({ role, onRole, often, champions, onChoose, attempt }: ChooseProps) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState('')
  return (
    <section className="panel choose" aria-labelledby={`${id}-question`}>
      <h2 id={`${id}-question`}>{t('counter.choose')}</h2>
      <p className="hint">{t('counter.choose.how')}</p>
      <div className="row">
        <RoleChoice role={role} onChange={onRole} />
        <ChampionSearch
          id={id}
          autoFocus
          label={t('counter.enemy.search')}
          placeholder={t('pool.dialog.search')}
          value={text}
          onChange={setText}
          {...{ champions, onChoose, attempt }}
        />
      </div>
      {often.length > 0 ? (
        <>
          <h3 id={`${id}-often`}>{t('counter.enemy.often', { role: t(`role.${role}`) })}</h3>
          <div className="often" role="group" aria-labelledby={`${id}-often`}>
            {often.map((champion) => (
              <button key={champion.id} type="button" onClick={() => onChoose(champion)}>
                <Portrait champion={champion} attempt={attempt} />
                <span>{champion.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>{t('counter.noEnemy')}</p>
      )}
    </section>
  )
}

/** Only with a win rate to expect. spec: CNTR-005.S1, CNTR-005.S2 */
function Best({ rows, attempt, locale }: { rows: MatchupRow[]; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const [first] = rows
  return (
    <div className="numbers three">
      {rows.map((row) => {
        const less = oneDecimal(first!.total! - row.total!)
        return (
          <div key={row.champion.id}>
            <Champion champion={row.champion} attempt={attempt} />
            <strong>{show(t, locale, 'winRate', row.total)}</strong>
            <small>
              {row === first
                ? t('counter.best.first')
                : less < TIE
                  ? t('counter.best.tie', { name: first!.champion.name })
                  : t('counter.best.less', { n: decimal(locale, less, 1) })}
            </small>
          </div>
        )
      })}
    </div>
  )
}
