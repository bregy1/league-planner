import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { RANK_QUEUES, type QueueName } from '../core/match'
import { shownRank } from '../core/rank'
import { REGIONS } from '../core/regions'
import { rankShort } from '../core/rules'
import { smurfOf } from '../core/smurf'
import type { Account, AddResult, Rank } from '../core/types'
import { ADD_PROBLEM, type AddProblem } from './AddAccount'
import { isFocusLost } from './comparison/focus'
import { Dialog } from './Dialog'
import { LinkMenu } from './LinkMenu'
import { OldYear } from './RankName'
import { SmurfLabel } from './Smurf'
import { Tip } from './Tip'

interface Props {
  accounts: Account[]
  /** The queue filter of the page. Without one, the rank is the highest of any queue. spec: ACC-007 */
  queue: QueueName | null
  /** The account that was just added a second time (ACC-001.S4). */
  highlighted?: string | null
  onSelect(ids: string[]): void
  /** Only for the own accounts. Without it they cannot be added, removed or moved, as those of a profile (SCOUT-037). */
  onAdd?(): void
  /** Those of a guest, which can be added and taken out again. spec: LOOK-006 */
  ofGuest?: { onAdd(): void; onTakeOut(id: string): void }
}

/** The account boxes in the sidebar. spec: ACC-002 to ACC-007 */
export function Accounts({ accounts, queue, highlighted, onSelect, onAdd, ofGuest }: Props) {
  const { t } = useTranslation()
  const [dragged, setDragged] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Account | null>(null)
  const ticked = accounts.filter((account) => account.selected).map(({ id }) => id)
  const title = t(ofGuest ? 'guests.account.list' : 'account.list')
  // The box whose menu was used is gone.
  const adds = useRef<HTMLButtonElement>(null)
  const before = useRef(accounts.length)
  useEffect(() => {
    const fewer = accounts.length < before.current
    before.current = accounts.length
    if (fewer && isFocusLost()) adds.current?.focus({ preventScroll: true })
  }, [accounts.length])
  const again = accounts.find(({ id }) => id === highlighted)

  return (
    <section className="people" aria-label={title}>
      <header>
        <h2>{title}</h2>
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
            draggable={onAdd !== undefined && !account.notFound}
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
              queue={queue}
              onTick={(on) => onSelect(on ? [...ticked, account.id] : ticked.filter((id) => id !== account.id))}
              // spec: ACC-005
              onOnly={() => onSelect([account.id])}
              reconnect={onAdd ? window.api.reconnectAccount : ofGuest && window.api.correctRiotId}
              more={
                onAdd
                  ? [
                      { text: t('account.up'), onClick: () => void window.api.moveAccount(account.id, index - 1), disabled: index === 0 },
                      { text: t('account.down'), onClick: () => void window.api.moveAccount(account.id, index + 1), disabled: index === accounts.length - 1 },
                      { text: t('account.remove'), onClick: () => setRemoving(account) },
                    ]
                  : ofGuest && accounts.length > 1
                    ? [{ text: t('guests.account.remove'), onClick: () => ofGuest.onTakeOut(account.id) }]
                    : undefined
              }
            />
          </li>
        ))}
      </ul>
      {onAdd && (
        <>
          <p className="hint" role="status">
            {again && t('account.existed', { name: again.name })}
          </p>
          <button className="quiet" type="button" onClick={onAdd}>
            {t('account.add')}
          </button>
        </>
      )}
      {ofGuest && (
        <button ref={adds} className="quiet" type="button" onClick={ofGuest.onAdd}>
          {t('account.add')}
        </button>
      )}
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
  queue: QueueName | null
  onTick(on: boolean): void
  onOnly(): void
  /** In its menu, below the links. */
  more: Parameters<typeof LinkMenu>[0]['more']
  /** Takes the current Riot ID of an account that Riot does not find any more. */
  reconnect?(id: string, riotId: string): Promise<AddResult>
}

function Box({ account, queue, onTick, onOnly, more, reconnect }: BoxProps) {
  const { t } = useTranslation()
  const { id, name, tag, ranks } = account
  const region = REGIONS.find((each) => each.id === account.region)!.name
  const rank = shownRank(ranks, queue)?.rank ?? null
  const short = rankShort(rank)
  const inFull = (each: Rank, of: QueueName) => {
    const { division } = rankShort(each)
    const text = t(division ? 'account.rank' : 'account.rank.high', {
      // Riot may add a tier one day.
      tier: t(`rank.${each.tier}`, { defaultValue: each.tier }),
      division,
      points: each.points,
      queue: t(`queue.${of}`),
    })
    return each.year ? `${text} ${t('rank.old', { year: each.year })}` : text
  }
  // All of them can be read there. spec: ACC-007.S4
  const all = RANK_QUEUES.flatMap((each) => (ranks[each] ? [inFull(ranks[each], each)] : []))
  const fullRank = all.length > 0 ? all.join(' · ') : t('account.rank.none')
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
      <LinkMenu accountId={id} label={t('account.menu', { name })} more={more} />
      {/* spec: STAT-028 */}
      <span className="level" title={account.level === null ? t('profile.level.unknown') : undefined}>
        {t('profile.level', { level: account.level ?? t('source.none') })}
      </span>
      {/* Below the rank, so that the name keeps its room. spec: STAT-033.S5 */}
      {rank?.year && (
        <span className="seenIn mono">
          <OldYear rank={rank} />
        </span>
      )}
      <SmurfLabel smurf={smurfOf(account)} />
      {reconnect && account.notFound && <Reconnect id={id} name={`${name}#${tag}`} reconnect={reconnect} />}
    </>
  )
}

/** spec: SET-004.S2 */
function Reconnect({ id, name, reconnect }: { id: string; name: string; reconnect: NonNullable<BoxProps['reconnect']> }) {
  const { t } = useTranslation()
  const field = useId()
  const [riotId, setRiotId] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AddProblem>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const result = await reconnect(id, riotId).catch((): AddResult => ({ ok: false, reason: 'fault' }))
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
