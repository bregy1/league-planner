import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TIE, type Champion as ChampionData, type CounterPick as Data, type MatchupRow } from '../../core/types'
import { Champion, Portrait } from '../Champion'
import { ChampionSearch } from '../ChampionSearch'
import { oneDecimal, type CounterProps } from '../counters'
import { MatchupDetail } from '../MatchupDetail'
import { MatchupTable } from '../MatchupTable'
import { Nobody } from '../Nobody'
import { NoNumbers } from '../NoNumbers'
import { OwnResults } from '../OwnResults'
import { PageBar, pictureAttempt } from '../PageBar'
import { publicHints, PublicSources } from '../PublicNumbers'
import { RoleChoice } from '../RoleChoice'
import { decimal } from '../time'
import { useAnswer } from '../useAnswer'
import { show } from '../values'

/** Of the pool, at the top of the page. */
const BEST = 3

/** SCR-counter. spec: CNTR-005, CNTR-006, CNTR-008 to CNTR-010, CNTR-012, CNTR-013 */
export function CounterPick({ view, onView, entries, onPool, ...page }: CounterProps) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale } = page
  const data = useAnswer(() => entries.ask(() => window.api.getCounterPick(view.role, view.enemy, view.ownResults)), [
    ...[view.role, view.enemy, view.ownResults],
    ...[accounts, sync],
  ])
  const attempt = pictureAttempt(status, sync)
  // A new patch is known a little earlier than its champions, which arrive together with the pictures.
  const champions = useAnswer(() => window.api.getChampions(), [attempt]) ?? []
  if (!data) return null
  const title = t('counter.title')
  if (data.kind === 'empty') {
    return (
      <>
        <PageBar {...page} title={title} filterBy={[]} />
        <NoNumbers {...page} reason={data.reason} />
      </>
    )
  }
  const { enemy, role, hasPool, ownResults, public: state } = data
  const rows = entries.over(data.rows, data.asked)
  const chosen = rows.find(({ champion }) => champion.id === view.answer) ?? rows[0]
  const choose = (row: MatchupRow) => onView({ ...view, role, enemy: row.opponent.id, answer: row.champion.id })
  return (
    <>
      <PageBar
        {...page}
        title={title}
        hints={[t(ownResults ? 'counter.about' : 'counter.onlyPublic'), ...(hasPool ? publicHints(t, state, locale) : [])]}
        filterBy={[]}
        ownFilter={
          <>
            <OwnResults view={view} onView={onView} />
            <RoleChoice role={view.role ?? role} onChange={(next) => onView({ ...view, role: next, answer: null })} />
          </>
        }
        picture={enemy}
      >
        <section className="lead" aria-label={t('counter.enemy')}>
          <Enemy
            {...{ data, champions, attempt }}
            chosen={view.enemy ?? enemy?.id}
            onChoose={({ id }) => onView({ ...view, role, enemy: id, answer: null })}
          />
          {rows.length > 0 && <Best rows={rows.slice(0, BEST)} attempt={attempt} locale={locale} />}
        </section>
      </PageBar>
      {!hasPool ? (
        <Nobody role={role} onPool={onPool} />
      ) : !enemy || !chosen ? (
        <section className="panel">
          <p>{enemy ? t('counter.taken', { name: enemy.name }) : t('counter.noEnemy')}</p>
        </section>
      ) : (
        <div className="pair withDetail">
          <MatchupTable
            title={t('counter.list', { name: enemy.name })}
            hint={t('counter.list.hint', { n: TIE })}
            by="champion"
            groups={[{ rows }]}
            drawn={({ total, parts }) => total - parts.average}
            onChoose={choose}
            {...{ ownResults, chosen, attempt, locale }}
          >
            <PublicSources state={state} patch={status.patch} />
          </MatchupTable>
          <MatchupDetail row={chosen} patch={status.patch} onHold={() => choose(chosen)} {...{ ownResults, entries, locale }} />
        </div>
      )}
    </>
  )
}

interface EnemyProps {
  data: Data
  champions: ChampionData[]
  /** Ahead of the answer, so that a click shows at once. */
  chosen: number | undefined
  onChoose(champion: ChampionData): void
  attempt: string
}

/** spec: CNTR-006 */
function Enemy({ data: { enemy, often, role }, champions, chosen, onChoose, attempt }: EnemyProps) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState('')
  return (
    <div className="pick">
      <h2>{t('counter.enemy')}</h2>
      <p className="now" aria-live="polite">
        {enemy?.name}
      </p>
      <ChampionSearch
        id={id}
        label={t('counter.enemy.search')}
        placeholder={t(enemy ? 'counter.enemy.another' : 'pool.dialog.search')}
        value={text}
        onChange={setText}
        onChoose={(champion) => {
          setText('')
          onChoose(champion)
        }}
        {...{ champions, attempt }}
      />
      {often.length > 0 && (
        <div className="often" role="group" aria-label={t('counter.enemy.often', { role: t(`role.${role}`) })}>
          {often.map((champion) => (
            <button
              key={champion.id}
              type="button"
              title={champion.name}
              aria-label={champion.name}
              aria-pressed={champion.id === chosen}
              onClick={() => onChoose(champion)}
            >
              <Portrait champion={champion} attempt={attempt} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** spec: CNTR-005.S1, CNTR-005.S2 */
function Best({ rows, attempt, locale }: { rows: MatchupRow[]; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const [first] = rows
  return (
    <div className="numbers three">
      {rows.map((row) => {
        const less = oneDecimal(first!.total - row.total)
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
