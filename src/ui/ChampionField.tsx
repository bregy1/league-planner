import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../core/match'
import type { Champion } from '../core/types'
import { ChampionSearch } from './ChampionSearch'
import { count } from './time'
import { useAnswer } from './useAnswer'

interface Props {
  id: string
  champions: Champion[]
  value: string
  onChange(value: string): void
  invalid: boolean
  describedBy: string
  attempt: string
  locale: string
}

/** The field of the dialog "Add champion", with the tabs of the roles. spec: POOL-011.S10, POOL-011.S11 */
export function ChampionField({ id, champions, value, onChange, invalid, describedBy, attempt, locale }: Props) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const playedIn = useAnswer(() => window.api.getPlayedIn(), []) ?? {}
  const [role, setRole] = useState<Role | null>(null)
  const inRole = (role && playedIn[role])?.flatMap((id) => champions.find((each) => each.id === id) ?? [])

  /** spec: POOL-011.S10 */
  function chooseRole(next: Role | null) {
    setRole(next)
    onChange('')
    const search = box.current!.querySelector('input')!
    search.focus()
    if (next) search.click()
  }

  return (
    <div ref={box}>
      <label htmlFor={id}>{t('pool.dialog.champion')}</label>
      {/* spec: POOL-011.S11 */}
      {Object.keys(playedIn).length > 0 && (
        <div className="roleTabs" role="group" aria-label={t('pool.dialog.role')}>
          {[null, ...ROLES].map((each) => (
            <button key={each} type="button" aria-pressed={each === role} onClick={() => chooseRole(each)}>
              {t(each ? `role.${each}` : 'filter.role.all')}
            </button>
          ))}
        </div>
      )}
      {inRole && <p className="hint">{t('pool.dialog.role.about', count(locale, inRole.length))}</p>}
      <ChampionSearch
        autoFocus
        placeholder={t('pool.dialog.search')}
        onChoose={(chosen) => onChange(chosen.name)}
        champions={inRole ?? champions}
        all={inRole !== undefined}
        {...{ id, value, onChange, invalid, describedBy, attempt }}
      />
    </div>
  )
}
