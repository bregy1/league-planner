import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../core/match'
import { Choice } from './Choice'

/** The role of SCR-counter and SCR-bans, which share it. There is always one. spec: CNTR-005.S4 */
export function RoleChoice({ role, onChange }: { role: Role; onChange(role: Role): void }) {
  const { t } = useTranslation()
  return (
    <Choice label={t('filter.role')} value={role} options={ROLES.map((each) => [each, t(`role.${each}`)])} onChange={onChange} />
  )
}
