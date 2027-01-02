// What an own AI can ask the app for, and what an answer is made of. spec: ASK-014, ASK-009.S8
import { describe, expect, it } from 'vitest'
import { LOOK_UP_RULE, LOOK_UPS_OF_PLAYER, LOOK_UPS_OF_TEAM, lookedUp, lookUpLines, readLookUp, splitAnswer } from '../../src/core/lookUps'

describe('a look-up', () => {
  it.each([
    ['{"what":"champion","champion":" Ahri "}', { what: 'champion', champion: 'Ahri' }],
    ['{"what":"matchup","champion":"Ahri","enemy":"Zed"}', { what: 'matchup', champion: 'Ahri', enemy: 'Zed' }],
    ['{"what":"games"}', { what: 'games' }],
    ['{"what":"games","enemy":"Zed","count":900}', { what: 'games', enemy: 'Zed' }],
    ['{"what":"game","played":"2026-12-30 14:05"}', { what: 'game', played: '2026-12-30 14:05' }],
    ['{"what":"strengths","role":"middle"}', { what: 'strengths', role: 'MIDDLE' }],
    ['{"what":"profile"}', { what: 'profile' }],
    ['{"what":"pool","team":"Their","role":"TOP"}', { what: 'pool', team: 'their', role: 'TOP' }],
  ])('@spec ASK-014.S1 is read: %s', (text, lookUp) => expect(readLookUp(text)).toEqual(lookUp))

  it.each(['', '{', 'null', '[]', '"profile"', '{"what":"all"}', '{"what":"champion"}', '{"what":"champion","champion":7}', `{"what":"champion","champion":"${'x'.repeat(61)}"}`, '{"what":"matchup","champion":"Ahri"}', '{"what":"game"}', '{"what":"strengths","role":"MID LANE"}', '{"what":"pool","role":"TOP"}'])('@spec ASK-014.S3 is none: %s', (text) => expect(readLookUp(text)).toBeNull())

  it('@spec ASK-014.S1 is described with an example the app itself understands', () => {
    for (const kinds of [LOOK_UPS_OF_PLAYER, LOOK_UPS_OF_TEAM]) {
      const read = lookUpLines(kinds, 'my').flatMap((line) => (line.startsWith('LOOKUP ') ? [readLookUp(/\{.*?\}/.exec(line)![0])] : []))
      expect(read.map((each) => each?.what)).toEqual(kinds)
    }
  })

  it('@spec ASK-014.S3 ASK-014.S4 is answered with what was asked for, what is not stored, and how it goes on', () => {
    const found = [{ lookUp: { what: 'profile' as const }, text: 'Twelve games.' }, { lookUp: { what: 'champion' as const, champion: 'Zed' }, text: null }, { lookUp: null, text: null }]
    const text = lookedUp(found, false)
    expect(text).toContain('LOOKED UP {"what":"profile"}\nTwelve games.')
    expect(text).toContain('LOOKED UP {"what":"champion","champion":"Zed"}\nNothing is stored about it.')
    expect(text).toContain('The app does not know it.')
    expect(text).toMatch(/or look up more\.$/)
    expect(lookedUp(found, true)).toContain('There are no more look-ups')
    expect(lookedUp([{ lookUp: { what: 'profile' }, text: 'x'.repeat(100_000) }], false).length).toBeLessThan(LOOK_UP_RULE.length + 200)
  })
})

describe('an answer', () => {
  it('@spec ASK-009.S8 gives its next questions apart from its text, three at most', () => {
    const { text, next, lookUps } = splitAnswer('**Result:** the lanes.\n\nNEXT: Was my pick good?\n- **NEXT:** Where did I lose CS?\nNEXT: Was my pick good?\nNEXT: Three?\nNEXT: Four?')
    expect(text).toBe('**Result:** the lanes.')
    expect(next).toEqual(['Was my pick good?', 'Where did I lose CS?', 'Three?'])
    expect(lookUps).toEqual([])
  })

  it('@spec ASK-014.S2 gives its look-ups, also in a list or a block of code, five at most', () => {
    const line = 'LOOKUP {"what":"champion","champion":"Ahri"}'
    for (const answer of [line, `- ${line}`, `\`${line}\``, `\`\`\`\n${line}\n\`\`\``, `> **LOOKUP** {"what":"champion","champion":"Ahri"}`, `LOOK-UP: {"what":"champion","champion":"Ahri"}`]) {
      expect(splitAnswer(answer), answer).toEqual({ text: '', lookUps: [{ what: 'champion', champion: 'Ahri' }], next: [] })
    }
    expect(splitAnswer(Array.from({ length: 9 }, () => line).join('\r\n')).lookUps).toHaveLength(LOOK_UP_RULE.each)
    expect(splitAnswer(`Let me see.\n${line}\nLOOKUP {"what":"odd"}`)).toMatchObject({ text: 'Let me see.', lookUps: [{}, null] })
  })

  it('@spec ASK-009.S3 stays as it is without any of them', () => {
    for (const answer of ['  **One**\n\n- a\n- b  ', 'What to do next: ward.', 'The next: fight.', 'A LOOKUP is no word.', '```\ncode\n```']) expect(splitAnswer(answer)).toEqual({ text: answer, lookUps: [], next: [] })
  })
})
