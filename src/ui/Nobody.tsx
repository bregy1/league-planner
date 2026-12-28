import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'

interface Props {
  role: Role
  onPool(): void
}

/** The pool has no champion for this role. spec: CNTR-005.S3 */
export function Nobody({ role, onPool }: Props) {
  const { t } = useTranslation()
  return (
    <section className="panel">
      <h2>{t('counter.nobody.title', { role: t(`role.${role}`) })}</h2>
      <p>{t('counter.nobody')}</p>
      <button className="primary" type="button" onClick={onPool}>
        {t('counter.nobody.open')}
      </button>
    </section>
  )
}
