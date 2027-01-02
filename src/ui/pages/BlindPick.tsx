import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isGoodBlind, losesLeast } from '../../core/blindPick'
import { ROLES, type Role } from '../../core/match'
import { heldLast } from '../../core/pool'
import { MOST_PLAYED } from '../../core/strong'
import { PUBLIC_SOURCES, TIE, type BlindEnemy, type BlindPick as Answer, type BlindPickRow, type BlindVerdict, type Champion as ChampionData, type SourceStatus } from '../../core/types'
import { OFFERED, type BlindSlot, type BlindView } from '../blind'
import { Champion, Portrait } from '../Champion'
import { ChampionSearch } from '../ChampionSearch'
import { oneDecimal } from '../counters'
import { HeldMark } from '../HeldMark'
import { counteredShare } from '../matches/words'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { publicHints, PublicSources } from '../PublicNumbers'
import { RoleDrawing, RoleSymbol } from '../RoleSymbol'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { stays } from '../stays'
import { count, decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useAnswer } from '../useAnswer'
import { Difference, show } from '../values'
import { WinRate } from '../WinRate'

interface Props extends PageProps {
  view: BlindView
  onView(view: BlindView): void
  /** To the counter pick, for this lane and nothing else filled in. */
  onCounter(role: Role): void
}

/** SCR-blind. spec: CNTR-017 */
export function BlindPick({ view, onView, onCounter, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale } = page
  const picks = view.slots.flatMap(({ role, champion }) => (champion === null ? [] : [{ role, champion }]))
  const data = useAnswer(() => window.api.getBlindPick(view.role, picks), [view.role, JSON.stringify(picks), accounts, sync])
  const attempt = pictureAttempt(status, sync)
  const champions = useAnswer(() => window.api.getChampions(), [attempt]) ?? []
  // Asked for the same way as the numbers of an enemy on the counter pick (CNTR-001.S6).
  const missing = data?.kind === 'blind' && data.ask !== null ? `${data.ask} ${data.role}` : null
  useEffect(() => {
    if (data?.kind === 'blind' && data.ask !== null) void window.api.loadEnemy(data.ask, data.role)
  }, [missing])
  // spec: CNTR-018 — the most played of the lane, as long as "In general" is in front.
  const open = data?.kind === 'blind' && data.role === (view.role ?? data.role) && (view.tab === 'general' || !data.hasPool) ? data.role : null
  useEffect(() => {
    if (open === null) return
    void window.api.wantOnPage({ kind: 'lane', role: open })
    return () => void window.api.wantOnPage(null)
  }, [open])

  if (!data) return null
  if (data.kind === 'empty') {
    return (
      <>
        <PageBar {...page} page="blind" filterBy={[]} />
        <NoNumbers {...page} reason={data.reason} />
      </>
    )
  }
  const lane = view.role ?? data.role
  // spec: CNTR-017.S8
  const tab = data.hasPool ? view.tab : 'general'
  const rows = tab === 'mine' ? data.mine : data.general
  const best = rows.find(isGoodBlind)
  const shown = best ?? losesLeast(rows)
  // spec: POOL-012.S3 — there can be numbers, and still nobody to name.
  const nobody = rows.length > 0 && rows.every(({ held }) => held) ? t('pool.onlyBad') : t(`blindPick.noNumbers.${tab}`)
  const said = best
    ? t('blindPick.said', { name: best.champion.name, rate: show(t, locale, 'winRate', best.total), lane: t(`role.${data.role}`) })
    : shown
      ? t('blindPick.said.none', { lane: t(`role.${data.role}`) })
      : nobody
  return (
    <>
      <PageBar
        {...page}
        page="blind"
        hints={[t(data.picks.length > 0 ? 'blindPick.about.picks' : 'blindPick.about'), ...publicHints(t, data.public, locale)]}
        filterBy={[]}
        picture={shown?.champion}
      >
        <Setup {...{ lane, champions, view, onView, onCounter, attempt }} mainRole={data.mainRole} />
        <Lead {...{ data, tab, rows, best, nobody, attempt, locale }} onGeneral={() => onView({ ...view, tab: 'general' })} />
      </PageBar>
      <p className="said" role="status">
        {said}
      </p>
      <div ref={stays} className="an-bar">
        <div className="an-parts" role="group" aria-label={t('blindPick.tabs')}>
          {/* spec: CNTR-017.S8 — grey and empty, but the keyboard still gets there to hear why. */}
          {!data.hasPool && (
            <Tip className="noPool" text={t('blindPick.noPool', { lane: t(`role.${data.role}`) })} aria-pressed={false} aria-disabled>
              {t('blindPick.tab.mine')} <small>{t('blindPick.tab.empty')}</small>
            </Tip>
          )}
          {(data.hasPool ? (['mine', 'general'] as const) : (['general'] as const)).map((each) => (
            <button key={each} type="button" aria-pressed={tab === each} onClick={() => onView({ ...view, tab: each })}>
              {t(`blindPick.tab.${each}`)}
            </button>
          ))}
        </div>
        {tab === 'general' && (
          <div className="choice" role="group" aria-label={t('blindPick.only')}>
            {([false, true] as const).map((onlyPool) => (
              <button key={String(onlyPool)} type="button" aria-pressed={view.onlyPool === onlyPool} onClick={() => onView({ ...view, onlyPool })}>
                {t(onlyPool ? 'blindPick.only.pool' : 'blindPick.only.all', {
                  n: wholeNumber(locale, data.general.filter((row) => !onlyPool || row.pool).length),
                })}
              </button>
            ))}
          </div>
        )}
      </div>
      {!data.hasPool && (
        <p className="emptyPool">
          <span className="places" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            <strong>{t('blindPick.noPool.now', { lane: t(`role.${data.role}`) })}</strong> {t('blindPick.noPool', { lane: t(`role.${data.role}`) })}
          </span>
        </p>
      )}
      {tab === 'general' && <LaneLoad data={data} sources={status.sources} />}
      <Table {...{ data, tab, best, attempt, locale }} rows={tab === 'general' && view.onlyPool ? rows.filter((row) => row.pool) : rows} patch={status.patch} />
    </>
  )
}

/** How many of the most played champions of the lane are there, and why no more. spec: CNTR-018.S1, CNTR-018.S4 */
function LaneLoad({ data, sources }: { data: Answer; sources: SourceStatus[] }) {
  const { t } = useTranslation()
  const { loaded, wanted } = data.most
  const { loading } = data.public
  const offline = !loading && PUBLIC_SOURCES.every((name) => sources.some(({ source, state, lastError }) => source === name && state === 'failing' && lastError === 'offline'))
  if (wanted === 0 ? !offline : loaded === wanted) return null
  const key = wanted === 0 ? 'blindPick.most.unknown' : offline ? 'blindPick.most.offline' : loading ? 'blindPick.most' : 'blindPick.most.later'
  return (
    <p className="laneLoad" role="status">
      {t(key, { n: loaded, all: wanted, lane: t(`role.${data.role}`) })}
    </p>
  )
}

interface SetupProps {
  lane: Role
  mainRole: Role
  champions: ChampionData[]
  view: BlindView
  onView(view: BlindView): void
  onCounter(role: Role): void
  attempt: string
}

/** My lane and what is known of their picks. spec: CNTR-017.S1, CNTR-017.S2 */
function Setup({ lane, mainRole, champions, view, onView, onCounter, attempt }: SetupProps) {
  const { t } = useTranslation()
  const box = useRef<HTMLElement>(null)
  /** Where the keyboard goes once what had it is gone. */
  const next = useRef<string | null>(null)
  // Not `useEffect`: it could run after the next click, and take the wish of that click for a field that is not there yet.
  useLayoutEffect(() => {
    if (next.current) box.current!.querySelector<HTMLElement>(next.current)?.focus({ preventScroll: true })
    next.current = null
  })
  /** A pick for my own lane waits until another lane is chosen. */
  const waiting = view.slots.filter((slot) => slot.role === lane && slot.champion !== null)
  const entered = view.slots.filter((slot) => slot.role !== lane)
  const free = OFFERED.filter((role) => role !== lane && !entered.some((slot) => slot.role === role))
  const slots: BlindSlot[] = entered.length > 0 ? entered : [{ role: free[0]!, champion: null }]
  const taken = new Set(slots.map(({ champion }) => champion))
  const save = (changed: BlindSlot[]) => onView({ ...view, slots: [...waiting, ...changed] })
  const change = (index: number, slot: BlindSlot) => save(slots.map((each, i) => (i === index ? slot : each)))
  const counter = waiting[0] && champions.find(({ id }) => id === waiting[0]!.champion)
  return (
    <section ref={box} className="blindSetup" aria-label={t('blindPick.known')}>
      <h2>{t('blindPick.lane')}</h2>
      <div>
        <div className="choice lanes" role="group" aria-label={t('blindPick.lane')}>
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              aria-pressed={role === lane}
              onClick={() => onView({ ...view, role, slots: view.slots.filter((slot) => slot.champion !== null || slot.role !== role) })}
            >
              <RoleDrawing role={role} />
              {t(`role.${role}`)}
              {role === mainRole && <small> {t('blindPick.main')}</small>}
            </button>
          ))}
        </div>
      </div>
      <h2>{t('blindPick.picks')}</h2>
      <div className="slots">
        {slots.map(({ role, champion }, index) => {
          const found = champions.find(({ id }) => id === champion)
          const out = () => {
            next.current = '.addPick'
            save(slots.filter((_, i) => i !== index))
          }
          if (found) {
            return (
              <span key={index} className="slot">
                <RoleSymbol role={role} />
                <Portrait champion={found} attempt={attempt} />
                <strong>{found.name}</strong>
                <button className="out quiet" type="button" aria-label={t('blindPick.takeOut', { name: found.name, role: t(`role.${role}`) })} onClick={out}>
                  ✕
                </button>
              </span>
            )
          }
          return (
            <EmptySlot
              key={index}
              role={role}
              roles={ROLES.filter((each) => each === role || free.includes(each))}
              champions={champions.filter(({ id }) => !taken.has(id))}
              attempt={attempt}
              onRole={(changed) => change(index, { role: changed, champion: null })}
              onChoose={({ id }) => {
                next.current = slots.length < 4 ? '.addPick' : '.clearPicks'
                change(index, { role, champion: id })
              }}
              onOut={slots.length > 1 ? out : undefined}
            />
          )
        })}
        {slots.length < 4 && (
          <button
            className="addPick"
            type="button"
            onClick={() => {
              const role = free.find((each) => !slots.some((slot) => slot.role === each))!
              next.current = '.slot:last-of-type input'
              save([...slots, { role, champion: null }])
            }}
          >
            {t('blindPick.add')}
          </button>
        )}
        {slots.some(({ champion }) => champion !== null) && (
          <button
            className="quiet clearPicks"
            type="button"
            onClick={() => {
              next.current = '.slot input'
              save([])
            }}
          >
            {t('counter.clear')}
          </button>
        )}
      </div>
      <p className="known">
        <span>
          {counter ? t('blindPick.waiting', { lane: t(`role.${lane}`), name: counter.name }) : t('blindPick.counter', { lane: t(`role.${lane}`) })}
        </span>
        <button className="link" type="button" onClick={() => onCounter(lane)}>
          {t('nav.counter')}
        </button>
      </p>
    </section>
  )
}

interface EmptySlotProps {
  role: Role
  roles: Role[]
  champions: ChampionData[]
  attempt: string
  onRole(role: Role): void
  onChoose(champion: ChampionData): void
  onOut?(): void
}

function EmptySlot({ role, roles, champions, attempt, onRole, onChoose, onOut }: EmptySlotProps) {
  const { t } = useTranslation()
  const id = useId()
  const [text, setText] = useState('')
  return (
    <span className="slot empty">
      <RoleDrawing role={role} />
      <select aria-label={t('blindPick.role')} value={role} onChange={(event) => onRole(event.target.value as Role)}>
        {roles.map((each) => (
          <option key={each} value={each}>
            {t(`role.${each}`)}
          </option>
        ))}
      </select>
      <ChampionSearch
        id={id}
        label={t('blindPick.their', { role: t(`role.${role}`) })}
        placeholder={t('blindPick.notPicked')}
        value={text}
        onChange={setText}
        {...{ champions, onChoose, attempt }}
      />
      {onOut && (
        <button className="out quiet" type="button" aria-label={t('blindPick.remove', { role: t(`role.${role}`) })} onClick={onOut}>
          ✕
        </button>
      )}
    </span>
  )
}

const SIGNS: Record<BlindVerdict, string> = {
  blind: 'M4 13l5 5L20 6',
  ok: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0',
  wait: 'M5 5l14 14M19 5L5 19',
  few: '',
  none: '',
}

/** Word, sign and form say the same as the colour. spec: NFR-ACC-001 */
function Verdict({ verdict }: { verdict: BlindVerdict }) {
  const { t } = useTranslation()
  return (
    <span className={`verdict ${verdict}`}>
      {SIGNS[verdict] && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <path d={SIGNS[verdict]} />
        </svg>
      )}
      {t(`blindPick.verdict.${verdict}`)}
    </span>
  )
}

/** Nothing is loaded about this champion: a click asks for it. spec: CNTR-018.S3 */
function NotLoaded({ champion, isAsked }: { champion: ChampionData; isAsked: boolean }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      className="link verdict none"
      title={t('blindPick.load', { name: champion.name })}
      aria-disabled={isAsked}
      onClick={() => {
        if (!isAsked) void window.api.loadChampion(champion.id)
      }}
    >
      {t(isAsked ? 'blindPick.verdict.loading' : 'blindPick.verdict.none')}
    </button>
  )
}

/** Why, in a few words: how safe, into whom, how I play it. */
function useReasons(picks: BlindEnemy[], locale: string) {
  const { t } = useTranslation()
  return ({ chance, into, record }: BlindPickRow) => {
    const kinds = [
      ['good', (points: number | null) => points !== null && points >= 0.5],
      ['even', (points: number | null) => points !== null && Math.abs(points) < 0.5],
      ['bad', (points: number | null) => points !== null && points <= -0.5],
      ['unknown', (points: number | null) => points === null],
    ] as const
    return [
      ...(chance === null ? [] : [t('blindPick.reason.countered', { share: counteredShare(t, locale, chance) })]),
      ...kinds.flatMap(([kind, fits]) => {
        const names = picks.filter((_, i) => fits(into[i]!)).map(({ champion }) => champion.name)
        return names.length > 0 ? [t(`blindPick.reason.${kind}`, { names: names.join(', ') })] : []
      }),
      record
        ? t('blindPick.reason.record', { ...count(locale, record.games), rate: show(t, locale, 'winRate', (100 * record.wins) / record.games, 1) })
        : t('blindPick.reason.notPlayed'),
    ].join(' · ')
  }
}

interface LeadProps {
  data: Answer
  tab: BlindView['tab']
  rows: BlindPickRow[]
  best: BlindPickRow | undefined
  /** Why there is not even one that loses least. */
  nobody: string
  onGeneral(): void
  attempt: string
  locale: string
}

/** The recommendation, or why there is none. spec: CNTR-017.S4, CNTR-017.S5, CNTR-017.S8 */
function Lead({ data, tab, rows, best, nobody, onGeneral, attempt, locale }: LeadProps) {
  const { t } = useTranslation()
  const reasons = useReasons(data.picks, locale)
  const lane = t(`role.${data.role}`)
  const points = (value: number) => <Difference value={value} digits={1} locale={locale} />
  const general = tab === 'mine' && (
    <button type="button" onClick={onGeneral}>
      {t('blindPick.toGeneral')}
    </button>
  )
  if (!best) {
    // spec: CNTR-017.S5
    const least = losesLeast(rows)
    return (
      <section className="lead" aria-label={t('blindPick.recommendation')}>
        <div className="noBlind">
          {/* Without a number nothing speaks for picking late either. */}
          <strong>{least ? t(tab === 'mine' ? 'blindPick.none.mine' : 'blindPick.none.general', { lane }) : nobody}</strong>
          {least && (
            <p>
              <span>{t('blindPick.least')}</span> <Champion champion={least.champion} attempt={attempt} /> <Verdict verdict={least.verdict} />{' '}
              <span className="dim">
                {least.verdict !== 'wait'
                  ? t('blindPick.least.behind', { share: counteredShare(t, locale, least.chance!), points: decimal(locale, least.sum, 1, true) })
                  : reasons(least)}
              </span>
            </p>
          )}
          {general}
        </div>
      </section>
    )
  }
  const others = rows.filter((row) => row !== best && isGoodBlind(row)).slice(0, 2)
  const mine = tab === 'general' && !best.pool ? data.mine.find(isGoodBlind) : undefined
  const gap = (row: BlindPickRow) => {
    const less = oneDecimal(best.total! - row.total!)
    const n = decimal(locale, less, 1)
    return less === 0 ? t('blindPick.same') : t(less < TIE ? 'blindPick.tie' : 'blindPick.less', { n })
  }
  return (
    <section className="lead" aria-label={t('blindPick.recommendation')}>
      <div className="first">
        <Portrait champion={best.champion} attempt={attempt} />
        <p className="who1">
          <strong>{best.champion.name}</strong>
          <Verdict verdict={best.verdict} />
        </p>
        <p>{reasons(best)}</p>
      </div>
      <dl className="numbers">
        <div>
          <dt className="term">{t('blindPick.blind')}</dt>
          <dd>
            <strong>{show(t, locale, 'winRate', best.blind, 1)}</strong>
            <small>{t('blindPick.blind.note')}</small>
          </dd>
        </div>
        {best.own !== null && (
          <div>
            <dt className="term">{t('blindPick.own')}</dt>
            <dd>
              <strong>{points(best.own)}</strong>
              <small>{t('blindPick.own.note')}</small>
            </dd>
          </div>
        )}
        {data.picks.map(({ role, champion }, i) => (
          <div key={role}>
            <dt className="term">{t('blindPick.into', { name: champion.name })}</dt>
            <dd>
              <strong>{best.into[i] === null ? t('source.none') : points(best.into[i]!)}</strong>
              <small>{t(best.into[i] === null ? 'blindPick.into.unknown' : 'blindPick.into.note', { role: t(`role.${role}`) })}</small>
            </dd>
          </div>
        ))}
        <div className="sum">
          <dt className="term">{t('blindPick.total')}</dt>
          <dd>
            <strong>{show(t, locale, 'winRate', best.total, 1)}</strong>
            <small>{t('blindPick.total.note')}</small>
          </dd>
        </div>
      </dl>
      <div className="next">
        {others.length === 0 && <p>{t('blindPick.noSecond')}</p>}
        {others.map((row, i) => (
          <p key={row.champion.id}>
            {i === 0 && <span>{t('blindPick.next')}</span>}
            <Champion champion={row.champion} attempt={attempt} />
            <Verdict verdict={row.verdict} />
            <span className="dim">{gap(row)}</span>
          </p>
        ))}
        {mine && (
          <p>
            <span>{t('blindPick.bestMine')}</span>
            <Champion champion={mine.champion} attempt={attempt} />
          </p>
        )}
      </div>
    </section>
  )
}

type Column = 'name' | 'verdict' | 'chance' | 'blind' | 'into0' | 'into1' | 'into2' | 'into3' | 'own' | 'games' | 'winRate' | 'all' | 'total'
/** The safest first. The last two have no place in either direction. */
const SAFETY: Partial<Record<BlindVerdict, number>> = { blind: 3, ok: 2, wait: 1 }

interface TableProps {
  data: Answer
  tab: BlindView['tab']
  rows: BlindPickRow[]
  best: BlindPickRow | undefined
  patch: string | null
  attempt: string
  locale: string
}

/** spec: CNTR-017.S2, CNTR-017.S3, CNTR-017.S6, CNTR-017.S7 */
function Table({ data, tab, rows, best, patch, attempt, locale }: TableProps) {
  const { t } = useTranslation()
  const into = (i: number) => (row: BlindPickRow) => row.into[i] ?? null
  const { sorted, by } = useSorting<BlindPickRow, Column>(
    {
      name: ({ champion }) => champion.name,
      verdict: ({ verdict }) => SAFETY[verdict] ?? null,
      chance: ({ chance }) => chance,
      blind: ({ blind }) => blind,
      into0: into(0),
      into1: into(1),
      into2: into(2),
      into3: into(3),
      own: ({ own }) => own,
      games: ({ record }) => record?.games ?? null,
      winRate: ({ record }) => (record ? record.wins / record.games : null),
      all: ({ games }) => games || null,
      total: ({ total }) => total,
    },
    { column: 'total', descending: true },
  )
  const lane = t(`role.${data.role}`)
  const title = t(tab === 'mine' ? 'blindPick.list.mine' : 'blindPick.list.general', { lane })
  const isGeneral = tab === 'general'
  const notLoaded = rows.filter(({ verdict }) => verdict === 'none').length
  const heading = (column: Column, key: string, className = 'number') => (
    <SortHeading {...by} column={column} text={t(`blindPick.column.${key}`)} meaning={t(`blindPick.column.${key}.meaning`, { average: show(t, locale, 'winRate', data.average, 1) })} className={className} />
  )
  const unknown = <span className="dim">{t('source.none')}</span>
  return (
    <section className="panel flush champs blindList" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <span className="hint">{t('blindPick.limits')}</span>
      </header>
      {rows.length === 0 ? (
        <p className="note">{t('blindPick.empty', { lane })}</p>
      ) : (
        <Scroll rows={rows.length} label={title}>
          <table className="games">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('blind.name')} rising />
                {heading('verdict', 'verdict', '')}
                {heading('chance', 'chance')}
                {heading('blind', 'blind')}
                {data.picks.map(({ role, champion }, i) => {
                  const column = `into${i}` as Column
                  const named = { name: champion.name, role: t(`role.${role}`) }
                  return (
                    <SortHeading
                      key={role}
                      {...by}
                      column={column}
                      className="number"
                      text={
                        <span className="foe">
                          <RoleDrawing role={role} />
                          <Portrait champion={champion} attempt={attempt} />
                        </span>
                      }
                      label={t('blindPick.column.into', named)}
                      meaning={t('blindPick.column.into.meaning', named)}
                    />
                  )
                })}
                {!isGeneral && heading('own', 'own')}
                {heading('games', isGeneral ? 'yourGames' : 'games')}
                {heading('winRate', isGeneral ? 'yourRate' : 'rate')}
                {isGeneral && heading('all', 'all', 'number wide')}
                {heading('total', 'total')}
              </tr>
            </thead>
            <tbody>
              {/* spec: POOL-012.S3 */}
              {heldLast(sorted(rows)).map((row) => (
                <tr key={row.champion.id} className={isGeneral ? (row.pool ? 'pooled' : undefined) : row === best ? 'best' : undefined}>
                  <th scope="row">
                    <Champion champion={row.champion} attempt={attempt} />
                    {/* spec: CNTR-017.S6 */}
                    {isGeneral && row.pool && <span className="inPool">{t('blindPick.inPool')}</span>}
                    <HeldMark held={row.held} />
                  </th>
                  <td>
                    {isGeneral && row.verdict === 'none' ? <NotLoaded champion={row.champion} isAsked={data.asked.includes(row.champion.id)} /> : <Verdict verdict={row.verdict} />}
                  </td>
                  <td className="number">{row.chance === null ? unknown : counteredShare(t, locale, row.chance)}</td>
                  <td className="number">{row.blind === null ? unknown : show(t, locale, 'winRate', row.blind, 1)}</td>
                  {row.into.map((value, i) => (
                    <td key={i} className="number">
                      {value === null ? unknown : <Difference value={value} digits={1} locale={locale} />}
                    </td>
                  ))}
                  {!isGeneral && <td className="number">{row.own === null ? unknown : <Difference value={row.own} digits={1} locale={locale} />}</td>}
                  <td className="number">{row.record ? wholeNumber(locale, row.record.games) : unknown}</td>
                  <td className="number">
                    {row.record ? <WinRate value={(100 * row.record.wins) / row.record.games} games={row.record.games} digits={0} locale={locale} /> : unknown}
                  </td>
                  {isGeneral && <td className="number wide">{wholeNumber(locale, row.games)}</td>}
                  <td className="number estimate">{row.total === null ? unknown : show(t, locale, 'winRate', row.total, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      )}
      <p className="foot">{t(isGeneral ? 'blindPick.sumOf.general' : 'blindPick.sumOf.mine')}</p>
      {/* spec: CNTR-012 — which numbers are missing. */}
      {notLoaded > 0 && <p className="foot">{t(isGeneral ? 'blindPick.notLoaded.general' : 'blindPick.notLoaded', { ...count(locale, notLoaded), most: MOST_PLAYED })}</p>}
      <PublicSources state={data.public} patch={patch} />
    </section>
  )
}
