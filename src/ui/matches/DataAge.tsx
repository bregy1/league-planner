import { useTranslation } from 'react-i18next'
import type { ComparisonPage } from '../../core/team'
import type { Status } from '../../core/types'
import { publicHints, PublicSources } from '../PublicNumbers'
import { ago } from '../time'
import { useNow } from '../useNow'

/** How old everything is that the advice stands on, and what is still to come. */
export function DataAge({ page, status, locale }: { page: ComparisonPage; status: Status; locale: string }) {
  const { t } = useTranslation()
  const now = useNow()
  const { loading, loadedAt } = page
  const said = [
    loading && t('match.data.loading'),
    loadedAt !== null && t('match.data.asOf', { ago: ago(t, loadedAt, now) }),
    ...publicHints(t, page.public, locale),
  ].filter((text) => text !== false)
  return (
    <div className="age">
      {said.length > 0 && <p>{said.join(' · ')}</p>}
      <PublicSources state={page.public} patch={status.patch} />
    </div>
  )
}
