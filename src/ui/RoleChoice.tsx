import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../core/match'
import { Choice } from './Choice'

interface Props {
  role: Role
  onChange(role: Role): void
  /** Where the page has another choice called "Role". */
  label?: string
}

/** The role of SCR-counter, and of the gaps on SCR-pool. There is always one. spec: CNTR-005.S4, POOL-014.S6 */
export function RoleChoice({ role, onChange, label }: Props) {
  const { t } = useTranslation()
  return (
    <Choice label={label ?? t('filter.role')} value={role} options={ROLES.map((each) => [each, t(`role.${each}`)])} onChange={onChange} />
  )
}
