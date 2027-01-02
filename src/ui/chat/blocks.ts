// The answer of an AI in parts: paragraphs, lists and bold words. Everything else in it is plain text. spec: ASK-009.S2
export type Block = { kind: 'text'; text: string } | { kind: 'list'; start: number | null; items: string[] }

const POINT = /^\s*[-*•]\s+(.*)$/
const NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/
const HEADING = /^#{1,6}\s+(.*?)\s*#*$/

export function blocksOf(answer: string): Block[] {
  const blocks: Block[] = []
  /** After an empty line a list can go on, and everything else begins anew. */
  let isNew = true
  for (const line of answer.split(/\r?\n/)) {
    const last = blocks.at(-1)
    if (line.trim() === '') {
      isNew = true
      continue
    }
    const number = NUMBER.exec(line)
    const item = number ? number[2]! : POINT.exec(line)?.[1]
    const heading = HEADING.exec(line)?.[1]
    if (item !== undefined) {
      const isSame = last?.kind === 'list' && (last.start === null) === (number === null)
      if (isSame) last.items.push(item)
      else blocks.push({ kind: 'list', start: number && Number(number[1]), items: [item] })
    } else if (heading) blocks.push({ kind: 'text', text: `**${heading.replaceAll('**', '')}**` })
    else if (last?.kind === 'list' && /^\s/.test(line)) last.items.push(`${last.items.pop()}\n${line.trim()}`)
    else if (last?.kind === 'text' && !isNew) last.text += `\n${line}`
    else blocks.push({ kind: 'text', text: line })
    isNew = heading !== undefined
  }
  return blocks
}

/** The bold words of a text, and what stands between them. */
export const boldOf = (text: string): { text: string; isBold: boolean }[] =>
  text.split(/\*\*(?=\S)([^*]+?)\*\*/).flatMap((part, i) => (part === '' ? [] : [{ text: part, isBold: i % 2 === 1 }]))
