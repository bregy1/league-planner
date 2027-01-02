import { blocksOf, boldOf } from './blocks'

const Bold = ({ text }: { text: string }) => boldOf(text).map((part, i) => (part.isBold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>))

/** What an AI wrote. Never as HTML. spec: ASK-009.S2 */
export function Words({ text }: { text: string }) {
  return blocksOf(text).map((block, i) => {
    if (block.kind === 'text')
      return (
        <p key={i}>
          <Bold text={block.text} />
        </p>
      )
    const items = block.items.map((item, n) => (
      <li key={n}>
        <Bold text={item} />
      </li>
    ))
    return block.start === null ? (
      <ul key={i}>{items}</ul>
    ) : (
      <ol key={i} start={block.start}>
        {items}
      </ol>
    )
  })
}
