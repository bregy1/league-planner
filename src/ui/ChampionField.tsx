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
  taken?: ReadonlySet<number>
  attempt: string
  locale: string
}

/** The field of a dialog that chooses a champion, with the tabs of the roles. spec: POOL-007.S1, POOL-007.S7, POOL-007.S8, POOL-011 */
export function ChampionField({ id, champions, value, onChange, invalid, describedBy, taken, attempt, locale }: Props) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const playedIn = useAnswer(() => window.api.getPlayedIn(), []) ?? {}
  const [role, setRole] = useState<Role | null>(null)
  const inRole = (role && playedIn[role])?.flatMap((id) => champions.find((each) => each.id === id) ?? [])

  /** spec: POOL-007.S7 */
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
      {/* spec: POOL-007.S8 */}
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
        {...{ id, value, onChange, invalid, describedBy, taken, attempt }}
      />
    </div>
  )
}
