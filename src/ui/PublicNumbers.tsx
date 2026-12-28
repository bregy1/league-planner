import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { PublicState } from '../core/types'
import { ago, wholeNumber } from './time'
import { useNow } from './useNow'

/** For the top of a page: what is still on its way, or missing. Empty when all is there. spec: CNTR-001.S1, CNTR-012 */
export function publicHints(t: TFunction, { loading, loaded, wanted, sources }: PublicState, locale: string): string[] {
  const known = sources.filter(({ loadedAt }) => loadedAt !== null)
  const missing = sources.filter(({ loadedAt }) => loadedAt === null)
  const open = loading && loaded < wanted
  if (known.length === 0 && !open) return [t('counter.public.none')]
  const said = [
    open && t('sync.progress', { n: wholeNumber(locale, loaded), all: wholeNumber(locale, wanted) }),
    // While numbers are being loaded, a source may just not have had its turn yet.
    known.length === 1 && missing.some(({ failing }) => failing || !open) && t('counter.public.only', { name: t(`source.${known[0]!.source}`) }),
  ].filter((text) => text !== false)
  return said.length > 0 ? [t('counter.public.state', { state: said.join(', ') })] : []
}

interface Props {
  state: PublicState
  /** The current one. Numbers of another patch say so. */
  patch: string | null
}

/** Both sources with a link, and how old their numbers are. spec: CNTR-008.S2, CNTR-008.S3, CNTR-012 */
export function PublicSources({ state: { sources }, patch }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  return (
    <p className="foot">
      {t('counter.public.sources')}{' '}
      {sources.map((source, index) => (
        <span key={source.source}>
          {index > 0 && '; '}
          <button className="link" type="button" title={t('counter.public.open')} onClick={() => void window.api.openSource(source.source)}>
            {t(`source.${source.source}`)}
          </button>
          {source.loadedAt === null && t('counter.public.notYet')}
          {source.loadedAt !== null && otherPatch(t, source.patch, patch)}
          {source.loadedAt !== null && t('counter.public.loaded', { ago: ago(t, source.loadedAt, now) })}
          {source.failing && t('counter.public.failing')}
        </span>
      ))}
      {sources.every(({ loadedAt }) => loadedAt !== null) && <span className="merged">{t('counter.public.merged')}</span>}
    </p>
  )
}

/** Said only when it is not the current one. */
export function otherPatch(t: TFunction, patch: string | null, current: string | null): string {
  return patch !== null && patch !== current ? t('counter.public.patch', { patch }) : ''
}
