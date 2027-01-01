import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createLanguageNote } from '../../src/main/language'

const home = () => mkdtempSync(join(tmpdir(), 'ltp-language-'))

describe('the note of the language', () => {
  it('@spec SET-025.S1 is English before anything was chosen', () => {
    expect(createLanguageNote(home()).read()).toBe('en')
  })

  it('@spec SET-025.S3 keeps the choice, and leaves nothing half written behind', () => {
    const folder = home()
    createLanguageNote(folder).write('de')
    expect(createLanguageNote(folder).read()).toBe('de')
    createLanguageNote(folder).write('en')
    expect(createLanguageNote(folder).read()).toBe('en')
    expect(readdirSync(folder)).toEqual(['language.json'])
  })

  it('@spec SET-025.S7 is English when the note cannot be read, and the next choice replaces it', () => {
    for (const broken of ['', '{', 'null', '{"language":"fr"}', '{"folder":"de"}']) {
      const folder = home()
      writeFileSync(join(folder, 'language.json'), broken)
      const note = createLanguageNote(folder)
      expect(note.read(), broken).toBe('en')
      note.write('de')
      expect(JSON.parse(readFileSync(join(folder, 'language.json'), 'utf8'))).toEqual({ language: 'de' })
    }
  })
})
