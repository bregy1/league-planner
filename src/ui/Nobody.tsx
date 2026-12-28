import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'

interface Props {
  /** Null: the whole pool is empty. */
  role: Role | null
  onPool(): void
}

/** The pool has no champion to calculate with. spec: CNTR-005.S3 */
export function Nobody({ role, onPool }: Props) {
  const { t } = useTranslation()
  return (
    <section className="panel">
      <h2>{role ? t('counter.nobody.title', { role: t(`role.${role}`) }) : t('counter.nobody.atAll')}</h2>
      <p>{t('counter.nobody')}</p>
      <button className="primary" type="button" onClick={onPool}>
        {t('counter.nobody.open')}
      </button>
    </section>
  )
}
