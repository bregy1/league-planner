import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  onClose(): void
  /** Then Escape does not close it either. */
  busy?: boolean
  /** Gets a function that closes the dialog and gives the focus back. */
  children(close: () => void): ReactNode
}

export function Dialog({ title, onClose, busy = false, children }: Props) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby={id} closedby={busy ? 'none' : 'closerequest'} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      {children(() => dialog.current?.close())}
    </dialog>
  )
}
