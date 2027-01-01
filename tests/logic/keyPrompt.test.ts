import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { createKeyPrompt } from '../../src/main/keyPrompt'

const folder = () => mkdtempSync(join(tmpdir(), 'ltp-key-prompt-'))

it('@spec SET-030.S1 nobody is asked before it was chosen, or when the choice cannot be read', () => {
  const home = folder()
  expect(createKeyPrompt(home).read()).toBe(false)
  for (const broken of ['', '{', 'null', '{"always":"yes"}']) {
    writeFileSync(join(home, 'key-prompt.json'), broken)
    expect(createKeyPrompt(home).read(), broken).toBe(false)
  }
})

it('@spec SET-030.S4 the choice is kept, and nothing half written is left', () => {
  const home = folder()
  for (const always of [true, false]) {
    createKeyPrompt(home).write(always)
    expect(createKeyPrompt(home).read()).toBe(always)
  }
  expect(readdirSync(home)).toEqual(['key-prompt.json'])
})
