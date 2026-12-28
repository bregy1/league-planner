import { Component, createRef, type MouseEvent, type ReactNode } from 'react'

interface Props {
  className: string
  children: ReactNode
}

/**
 * Keeps the half of the board under the mouse where it is when something above it gets higher or lower: the bans, the
 * line about players without a role, the details in a narrow window, or the champions of the enemy. The page scrolls by
 * the difference. At its very top it cannot, so the board gets some room above it until the mouse is gone.
 * A class, because hooks cannot look at the page right before it changes.
 */
export class Still extends Component<Props> {
  private box = createRef<HTMLDivElement>()
  /** The bar with the name above the champions. It stays when they change. */
  private part: Element | null = null
  private room = 0

  override getSnapshotBeforeUpdate(): number | null {
    return this.part && topOf(this.part)
  }

  override componentDidUpdate(_props: Props, _state: unknown, before: number | null) {
    if (!this.part || before === null) return
    this.part.closest('.page')!.scrollTop += topOf(this.part) - before
    this.leaveRoom(Math.max(0, this.room + before - topOf(this.part)))
  }

  override render() {
    return <div {...this.props} ref={this.box} onMouseOver={this.enter} onMouseLeave={this.leave} />
  }

  private enter = ({ target }: MouseEvent) => {
    const lane = target instanceof Element && target.closest('.lane')
    if (lane) this.part = lane.querySelector(target.closest('.us, .band') ? '.player.us' : '.player.them') ?? lane
  }

  private leave = () => {
    this.part = null
    this.leaveRoom(0)
  }

  private leaveRoom(room: number) {
    this.room = room
    this.box.current!.style.marginTop = room > 0 ? `${room}px` : ''
  }
}

const topOf = (part: Element) => part.getBoundingClientRect().top
