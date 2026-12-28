import { Component, type MouseEvent, type ReactNode } from 'react'

interface Props {
  className: string
  children: ReactNode
}

/**
 * Keeps the half of the board under the mouse where it is when something above it gets higher or lower: the bans, the
 * details in a narrow window, or the champions of the enemy. The page scrolls by the difference.
 * A class, because hooks cannot look at the page right before it changes.
 */
export class Still extends Component<Props> {
  /** The bar with the name above the champions. It stays when they change. */
  private part: Element | null = null

  override getSnapshotBeforeUpdate(): number | null {
    return this.part && topOf(this.part)
  }

  override componentDidUpdate(_props: Props, _state: unknown, before: number | null) {
    if (this.part && before !== null) this.part.closest('.page')!.scrollTop += topOf(this.part) - before
  }

  override render() {
    return <div {...this.props} onMouseOver={this.enter} onMouseLeave={this.leave} />
  }

  private enter = ({ target }: MouseEvent) => {
    const lane = target instanceof Element && target.closest('.lane')
    if (lane) this.part = lane.querySelector(target.closest('.us, .band') ? '.player.us' : '.player.them') ?? lane
  }

  private leave = () => {
    this.part = null
  }
}

const topOf = (part: Element) => part.getBoundingClientRect().top
