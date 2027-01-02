import { useTranslation } from 'react-i18next'
import { fightLabels, LANE_IDS, laneOf, type SynergyNumbers } from '../../core/synergy'
import { labelsOf } from '../../core/labels'
import type { Champion, LabelsPage } from '../../core/types'
import { Portrait } from '../Champion'
import { Difference } from '../values'
import { Tip } from '../Tip'
import { decimal } from '../time'
import type { SetView, View } from './view'

/** What every part of the page gets. */
export interface Shared {
  view: View
  onView: SetView
  locale: string
  attempt: string
  /** The champions with their labels and the own labels, as SCR-labels has them. */
  labels: LabelsPage
  /** Changes when the data did, so that a part asks again. */
  changes: unknown
}

/** A label by its name, whether it came with the app or is an own one. */
export function useLabelName(labels: LabelsPage) {
  const { t } = useTranslation()
  return (id: string) => labels.own.find((each) => each.id === id)?.name ?? t(`label.${id}`)
}

export function Chip({ name, byHand }: { name: string; byHand?: boolean }) {
  const { t } = useTranslation()
  return (
    <li className="chip">
      {name}
      {byHand && (
        <span className="byHand" title={t('labels.byHand')}>
          <span aria-hidden="true">✎</span>
          <span className="said">{t('labels.byHand')}</span>
        </span>
      )}
    </li>
  )
}

/** spec: SYN-002.S3 — the labels of a champion that count for the average, by name, with those given by hand marked. */
export function Labels({ champion, labels }: { champion: Champion; labels: LabelsPage }) {
  const { t } = useTranslation()
  const name = useLabelName(labels)
  const found = labels.champions.find((each) => each.id === champion.id)
  const all = found ? fightLabels(labelsOf(found)).sort((a, b) => name(a).localeCompare(name(b))) : []
  return (
    <ul className="chips" aria-label={t('labels.of', { champion: champion.name })}>
      {all.map((id) => (
        <Chip key={id} name={name(id)} byHand={found!.added.includes(id)} />
      ))}
    </ul>
  )
}

/** Both champions of a pair. */
export function Two({ a, b, attempt }: { a: Champion; b: Champion; attempt: string }) {
  return (
    <span className="two">
      <Portrait champion={a} attempt={attempt} lazy />
      <Portrait champion={b} attempt={attempt} lazy />
      <span>
        {a.name} + {b.name}
      </span>
    </span>
  )
}

export function Signed({ value, locale }: { value: number; locale: string }) {
  return <Difference value={value} digits={1} locale={locale} />
}

export function Percent({ value, locale, digits = 0 }: { value: number; locale: string; digits?: number }) {
  const { t } = useTranslation()
  return <span className="mono">{t('syn.percent', { n: decimal(locale, value, digits) })}</span>
}

/** spec: SYN-002.S8 — the head of the column says what the number is. */
export function TogetherHead() {
  const { t } = useTranslation()
  return (
    <Tip className="term" text={t('syn.column.together.meaning')}>
      {t('syn.column.together')}
    </Tip>
  )
}

/** Which two roles. */
export function LaneChoice({ view, onView }: Pick<Shared, 'view' | 'onView'>) {
  const { t } = useTranslation()
  return (
    <div className="choice lanes" role="group" aria-label={t('syn.lanes')}>
      {LANE_IDS.map((id) => (
        <button key={id} type="button" aria-pressed={view.lane === id} onClick={() => onView({ lane: id, champion: null, chosen: null, theirs: null, count: 10, answerCount: 10 })}>
          {laneOf(id)
            .map((role) => t(`role.${role}`))
            .join(' + ')}
        </button>
      ))}
    </div>
  )
}

/** All champions or only ours, and which two roles. The first decides what there is at all, so it looks like no filter. spec: SYN-002.S9 */
export function Filters({ view, onView }: Pick<Shared, 'view' | 'onView'>) {
  const { t } = useTranslation()
  return (
    <>
      <div className="whose" role="group" aria-label={t('syn.whose')}>
        {[false, true].map((ours) => (
          <button key={String(ours)} type="button" aria-pressed={view.ours === ours} onClick={() => onView({ ours, count: 10, answerCount: 10 })}>
            {t(ours ? 'syn.whose.ours' : 'syn.whose.all')}
          </button>
        ))}
      </div>
      <LaneChoice view={view} onView={onView} />
    </>
  )
}

/** spec: SYN-003.S2 to SYN-003.S4 — what is still to come and where the numbers are from. */
export function Numbers({ numbers }: { numbers: SynergyNumbers }) {
  const { t } = useTranslation()
  const { toCome, loading, patch, newest, failing } = numbers
  return (
    <div className="numbers">
      {toCome > 0 && <p role="status">{t(loading ? 'syn.toCome.loading' : 'syn.toCome.later', { count: toCome })}</p>}
      {failing && <p className="warn">{t('syn.refused')}</p>}
      {patch !== null && <p className="hint">{patch === newest ? t('syn.patch', { patch }) : t('syn.patches', { from: patch, to: newest })}</p>}
      {/* spec: SYN-002.S7 — what is in the lists at all. */}
      <p className="hint">{t('syn.listed')}</p>
    </div>
  )
}

/** Why a list has no row. `onlyBad`: there would be some without what the player of the app is bad at. */
export function emptyReason(numbers: SynergyNumbers, ours: boolean, onlyBad: boolean): string {
  // spec: POOL-012.S7
  if (onlyBad) return 'syn.empty.onlyBad'
  // spec: SYN-001.S4
  if (!numbers.entered) return 'syn.empty.nobody'
  if (ours && !numbers.team) return 'syn.empty.noTeam'
  if (numbers.wanted === 0) return 'syn.empty.notYet'
  if (numbers.toCome > 0) return 'syn.empty.toCome'
  return ours ? 'syn.empty.ours' : 'syn.empty.none'
}

export function More({ shown, total, locale, onMore }: { shown: number; total: number; locale: string; onMore(): void }) {
  const { t } = useTranslation()
  return (
    <p className="showMore">
      {total > shown && (
        <button type="button" onClick={onMore}>
          {t('syn.more')}
        </button>
      )}
      <span className="hint">{t('syn.shown', { shown: decimal(locale, shown, 0), total: decimal(locale, total, 0) })}</span>
    </p>
  )
}
