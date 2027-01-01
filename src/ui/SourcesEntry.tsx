import { useTranslation } from 'react-i18next'
import type { SourceStatus } from '../core/types'

/** So many sources are named; from one more on the bar says how many there are. spec: SET-005.S4 */
const NAMED = 2

/**
 * One entry for all sources in the status bar, which names only those that do not work. A click shows what is known about
 * each of them. spec: SET-005
 */
export function SourcesEntry({ sources: all, withoutRiot, onOpen }: { sources: SourceStatus[]; withoutRiot: boolean; onOpen(): void }) {
  const { t } = useTranslation()
  const sources = withoutRiot ? all.filter(({ source }) => source !== 'riot') : all
  const names = sources.filter(({ state }) => state === 'failing').map(({ source }) => t(`source.${source}`))
  const isMany = names.length > NAMED
  const failing = isMany
    ? t('status.sources.many', { count: names.length })
    : names.length > 0 &&
      t('status.sources.failing', { names: names.length === 1 ? names[0] : t('status.sources.two', { first: names[0], second: names[1] }) })
  // Only where some do work, there are "others".
  const others = sources.some(({ state }) => state === 'working')
  return (
    <button
      type="button"
      className="sources source"
      data-state={failing ? 'failing' : 'working'}
      title={isMany ? names.join(', ') : undefined}
      onClick={onOpen}
    >
      {!failing ? t(withoutRiot ? 'status.sources.rest' : 'status.sources.ok') : others ? t('status.sources.others', { failing }) : failing}
      {isMany && <span className="unseen"> ({names.join(', ')})</span>}
    </button>
  )
}
