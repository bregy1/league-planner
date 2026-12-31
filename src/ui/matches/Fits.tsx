// How the champions of a team go together, in the advice of the draft. spec: SYN-010, SYN-011
import { useTranslation } from 'react-i18next'
import type { DraftAdvice, Fit, Gap, Option, PairPart, RoleAdvice } from '../../core/advice'
import type { Role } from '../../core/match'
import type { Champion, OwnLabel } from '../../core/types'
import { decimal } from '../time'
import { points } from './words'

/** "with Jinx +0.6 (by labels)". spec: SYN-010.S4, SYN-010.S6 */
export function usePartWords(locale: string) {
  const { t } = useTranslation()
  return ({ champion, value, byLabels }: PairPart) => [t('advice.pair', { champion: champion.name, points: points(locale, value) }), byLabels && t('advice.pair.byLabels')].filter(Boolean).join(' ')
}

/** Under the row of a role: the points with each of our picks, what the first champion would bring, and what one further behind would. */
export function Together({ row, lead, named = false, own, locale }: { row: RoleAdvice; lead: Option | undefined; named?: boolean; own: OwnLabel[]; locale: string }) {
  const { t } = useTranslation()
  const part = usePartWords(locale)
  const name = (id: string) => own.find((each) => each.id === id)?.name ?? t(`label.${id}`)
  const names = (labels: string[]) => labels.map(name).join(t('advice.reason.and'))
  const reasons = lead
    ? [
        ...lead.gaps.map((gap) => t(`advice.gap.${gap}`)),
        // spec: SYN-010.S3 — where the rule is from, never that it was measured.
        ...lead.rules.map((rule) => t('advice.rule', { we: names(rule.we), they: names(rule.they), from: t(`syn.rule.from.${rule.from}`) })),
      ]
    : []
  const what = (gaps: Gap[]) => gaps.map((gap) => t(`advice.bring.${gap}`)).join(t('advice.reason.and'))
  const parts = lead?.together ?? []
  if (parts.length === 0 && reasons.length === 0 && !row.behind) return null
  return (
    <>
      {(parts.length > 0 || reasons.length > 0) && (
        <small className="fits">
          {/* A row that names no pick says whom this is about. */}
          {!named && <b>{lead!.champion.name}</b>}
          {reasons.map((reason) => (
            <span key={reason} className="reason">
              {reason}
            </span>
          ))}
          {parts.map((each) => (
            <span key={each.champion.id}>{part(each)}</span>
          ))}
        </small>
      )}
      {/* spec: SYN-010.S2, SYN-010.S7 */}
      {row.behind && <small className="fits">{t(row.close.some(({ champion }) => champion.id === row.behind!.champion.id) ? 'advice.beside' : 'advice.behind', { champion: row.behind.champion.name, what: what(row.behind.gaps), points: decimal(locale, row.behind.by, 1) })}</small>}
    </>
  )
}

/** Beside a champion they probably take. spec: SYN-011.S1 */
export function TheirFit({ fit, best, locale }: { fit: Fit | undefined; best: boolean; locale: string }) {
  const { t } = useTranslation()
  if (!fit || (fit.with === null && fit.into === null)) return null
  return (
    <small className="fits">
      {fit.with !== null && <span>{[t('advice.fit.with', { points: points(locale, fit.with) }), fit.byLabels && t('advice.pair.byLabels')].filter(Boolean).join(' ')}</span>}
      {fit.into !== null && <span>{t('advice.fit.into', { points: points(locale, fit.into) })}</span>}
      {best && <span className="tag">{t('advice.fit.best')}</span>}
    </small>
  )
}

export const fitOf = (likely: { champion: Champion; fit?: Fit }[], { id }: Champion) => likely.find(({ champion }) => champion.id === id)?.fit

/** What our picks lack, as remarks without points. spec: SYN-007 */
export function TeamLacks({ lacks, ours }: { lacks: DraftAdvice['lacks']; ours: DraftAdvice['places']['us'] }) {
  const { t } = useTranslation()
  if (lacks.length === 0) return null
  const roles = (list: Role[]) => list.map((role) => t(`role.${role}`)).join(', ')
  return (
    <section className="advice lacks" aria-label={t('lacks.title')}>
      <header>
        <h2>{t('lacks.title')}</h2>
      </header>
      <ul>
        {lacks.map(({ check, champions, kind, canStill }) => (
          <li key={check}>
            {kind ? (
              <b>{t(`lacks.damage.${kind}`, { count: champions.length, names: ours.flatMap(({ champion }) => (champion && champions.includes(champion.id) ? [champion.name] : [])).join(', ') })}</b>
            ) : (
              <>
                <b>{t(`lacks.${check}`)}</b> {canStill.length > 0 && <span>{t('lacks.canStill', { roles: roles(canStill) })}</span>}
              </>
            )}
          </li>
        ))}
      </ul>
      {/* spec: SYN-007.S4 */}
      <p className="hint">{t('lacks.noPoints')}</p>
    </section>
  )
}
