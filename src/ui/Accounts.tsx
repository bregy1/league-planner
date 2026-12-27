import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { REGIONS } from '../core/regions'
import { rankShort } from '../core/rules'
import type { Account, AddResult } from '../core/types'
import { ADD_PROBLEM, type AddProblem } from './AddAccount'
import { Dialog } from './Dialog'
import { Tip } from './Tip'

interface Props {
  accounts: Account[]
  /** The account that was just added a second time (ACC-001.S4). */
  highlighted: string | null
  onSelect(ids: string[]): void
  onAdd(): void
}

/** The account boxes in the sidebar. spec: ACC-002 to ACC-007 */
export function Accounts({ accounts, highlighted, onSelect, onAdd }: Props) {
  const { t } = useTranslation()
  const [dragged, setDragged] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Account | null>(null)
  const ticked = accounts.filter((account) => account.selected).map(({ id }) => id)
  const again = accounts.find(({ id }) => id === highlighted)

  return (
    <section className="people" aria-label={t('account.list')}>
      <header>
        <h2>{t('account.list')}</h2>
        {accounts.length > 0 && (
          <button className="quiet" type="button" onClick={() => onSelect(accounts.map(({ id }) => id))}>
            {t('account.all')}
          </button>
        )}
      </header>
      <ul>
        {accounts.map((account, index) => (
          <li
            key={account.id}
            className="who"
            data-off={!account.selected || undefined}
            data-over={over === account.id || undefined}
            data-highlighted={highlighted === account.id || undefined}
            draggable={!account.notFound}
            onDragStart={() => setDragged(account.id)}
            onDragEnd={() => {
              setDragged(null)
              setOver(null)
            }}
            onDragOver={(event) => {
              if (dragged === null) return
              event.preventDefault()
              setOver(account.id)
            }}
            onDrop={(event) => {
              event.preventDefault()
              if (dragged !== null && dragged !== account.id) void window.api.moveAccount(dragged, index)
            }}
          >
            <Box
              account={account}
              index={index}
              count={accounts.length}
              onTick={(on) => onSelect(on ? [...ticked, account.id] : ticked.filter((id) => id !== account.id))}
              // spec: ACC-005
              onOnly={() => onSelect([account.id])}
              onRemove={() => setRemoving(account)}
            />
          </li>
        ))}
      </ul>
      <p className="hint" role="status">
        {again && t('account.existed', { name: again.name })}
      </p>
      <button className="quiet" type="button" onClick={onAdd}>
        {t('account.add')}
      </button>
      {removing && (
        <Dialog title={t('account.remove.title', { name: removing.name })} onClose={() => setRemoving(null)}>
          {(close) => (
            <>
              <p>{t('account.remove.text')}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    void window.api.removeAccount(removing.id)
                    close()
                  }}
                >
                  {t('account.remove')}
                </button>
                <button type="button" onClick={close}>
                  {t('account.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  )
}

interface BoxProps {
  account: Account
  index: number
  count: number
  onTick(on: boolean): void
  onOnly(): void
  onRemove(): void
}

function Box({ account, index, count, onTick, onOnly, onRemove }: BoxProps) {
  const { t } = useTranslation()
  const menu = useId()
  const { id, name, tag, rank } = account
  const region = REGIONS.find((each) => each.id === account.region)!.name
  const short = rankShort(rank)
  const fullRank = rank
    ? t(short.division ? 'account.rank' : 'account.rank.high', {
        // Riot may add a tier one day.
        tier: t(`rank.${rank.tier}`, { defaultValue: rank.tier }),
        division: short.division,
        points: rank.points,
      })
    : t('account.rank.none')
  const item = (text: string, onClick: () => void, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        // First, so that the focus is back on the box when a dialog opens.
        document.getElementById(menu)?.hidePopover()
        onClick()
      }}
    >
      {text}
    </button>
  )
  return (
    <>
      <input
        type="checkbox"
        checked={account.selected}
        onChange={(event) => onTick(event.target.checked)}
        aria-label={t('account.tick', { name })}
      />
      <Tip className="name" text={t('account.about', { riotId: `${name}#${tag}`, region, rank: fullRank })} onClick={onOnly}>
        {name}
      </Tip>
      <span className="mono">{rank ? short.text : t('source.none')}</span>
      <button className="more" type="button" popoverTarget={menu} aria-label={t('account.menu', { name })}>
        ⋮
      </button>
      <div id={menu} popover="auto" className="menu">
        {item(t('account.up'), () => void window.api.moveAccount(id, index - 1), index === 0)}
        {item(t('account.down'), () => void window.api.moveAccount(id, index + 1), index === count - 1)}
        {item(t('account.remove'), onRemove)}
      </div>
      {account.notFound && <Reconnect id={id} name={`${name}#${tag}`} />}
    </>
  )
}

/** spec: SET-004.S2 */
function Reconnect({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation()
  const field = useId()
  const [riotId, setRiotId] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AddProblem>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const result = await window.api.reconnectAccount(id, riotId).catch((): AddResult => ({ ok: false, reason: 'fault' }))
    setBusy(false)
    setProblem(result.ok ? undefined : result)
  }

  return (
    <form className="reconnect" onSubmit={(event) => void submit(event)}>
      <label htmlFor={field}>{t('account.notFound', { name })}</label>
      <input
        id={field}
        autoComplete="off"
        placeholder={t('account.add.example')}
        value={riotId}
        onChange={(event) => setRiotId(event.target.value)}
        aria-describedby={`${field}-error`}
      />
      <button type="submit" disabled={busy}>
        {t(busy ? 'account.add.busy' : 'account.reconnect')}
      </button>
      <p className="error" id={`${field}-error`} role="alert">
        {problem && t(ADD_PROBLEM[problem.reason], { n: problem.seconds })}
      </p>
    </form>
  )
}
