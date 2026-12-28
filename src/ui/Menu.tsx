import { useId } from 'react'

interface Props {
  /** What the menu is for, because the button shows only a sign. */
  label: string
  items: { text: string; onClick(): void; disabled?: boolean }[]
}

/** A small menu for what is needed less often. */
export function Menu({ label, items }: Props) {
  const id = useId()
  return (
    <>
      <button className="more" type="button" popoverTarget={id} aria-label={label}>
        ⋮
      </button>
      <div id={id} popover="auto" className="menu">
        {items.map(({ text, onClick, disabled = false }) => (
          <button
            key={text}
            type="button"
            disabled={disabled}
            onClick={() => {
              // First, so that the focus is back on the button when a dialog opens.
              document.getElementById(id)?.hidePopover()
              onClick()
            }}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  )
}
