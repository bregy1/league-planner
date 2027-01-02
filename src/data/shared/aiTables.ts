// Step 3 of the tables: how the own AI of everybody is told to answer, and what they say about its answers. Nothing of what was
// asked or answered is here. How it works: spec/tech/sharing.md, "Prompts and ratings". spec: ASK-016, ASK-017, TEAM-013.S5
import { rights, stamped, STAMPS } from './tables'

/** A kind that an app does not know is left out there, so a new one needs no new step. */
const KIND = `kind text not null check (kind ~ '^[a-z]{1,20}$')`

/** A function, because `tables.ts` and this file need each other. */
export function aiTables(): string[] {
  return [
    // Each version stays, so that the ratings can be read next to what was asked.
    `create table ltp.prompt (
      ${KIND},
      version integer not null check (version between 1 and 99999),
      text text not null check (char_length(text) between 1 and 6000),${STAMPS},
      primary key (kind, version)
    )`,
    'create index prompt_changed on ltp.prompt (changed)',
    stamped('prompt'),
    ...rights('prompt'),

    `create table ltp.rating (
      id uuid primary key,
      ${KIND},
      version text not null check (version ~ '^([1-9][0-9]{0,4}|draft|old)$'),
      rating text not null check (rating in ('good', 'bad', 'none')),
      missing text not null default '' check (char_length(missing) <= 1000),
      wanted text not null default '' check (char_length(wanted) <= 1000),
      model text check (char_length(model) between 1 and 200),
      language text not null check (language in ('en', 'de')),
      app text not null check (char_length(app) between 1 and 32),
      look_ups jsonb not null default '[]' check (jsonb_typeof(look_ups) = 'array' and octet_length(look_ups::text) <= 1000),${STAMPS}
    )`,
    'create index rating_changed on ltp.rating (changed, id)',
    stamped('rating'),
    ...rights('rating', {
      add: 'id, kind, version, rating, missing, wanted, model, language, app, look_ups',
      change: 'rating, missing, wanted',
      own: 'written_by',
    }),
  ]
}
