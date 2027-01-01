// Step 2 of the tables: everything that is entered by hand, one row for each thing that is changed as a whole.
// How it works: spec/tech/sharing.md, "What is entered by hand". spec: TEAM-007, TEAM-013
import { before, rights, stamped, STAMPS, trigger } from './tables'

/** Who overtook whom, and what was there before, goes into the history; codes only read that. */
const keep = (row: 'old' | 'new', by: string) =>
  `insert into ltp.history (kind, row_key, old, replaced_by) values (old.kind, old.key, to_jsonb(${row}) - 'changed' - 'base'${
    row === 'new' ? ` || jsonb_build_object('written_by', session_user, 'written_at', now())` : ''
  }, ${by});`

/** A function, because `tables.ts` and this file need each other. */
export function entryTable(): string[] {
  return [
    // `base`: sent with a change, the version it was made on. The trigger reads and empties it.
    // The longest text is a note of 10,000 characters with its answers, the longest match has some twenty games.
    `create table ltp.entry (
      kind text not null check (kind in ('team', 'player', 'match', 'note', 'pool', 'label', 'ownLabel', 'rule', 'check')),
      key text not null check (key ~ '^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,199}$'),
      value jsonb not null check (jsonb_typeof(value) = 'object' and octet_length(value::text) <= 200000),
      version integer not null,
      base integer,
      made_at timestamptz not null check (isfinite(made_at)),
      deleted_at timestamptz,${STAMPS},
      primary key (kind, key)
    )`,
    'create index entry_changed on ltp.entry (changed, kind, key)',
    // There is one team of ours. An app that joins would take a second one for it.
    `create unique index entry_own_team on ltp.entry (kind) where kind = 'team' and value ->> 'kind' = 'own'`,

    // The last change counts. One that was made on the version that is there comes after it, whatever the clocks say.
    trigger(
      'last_change',
      `if new.made_at > now() then new.made_at := now(); end if;
      if tg_op = 'INSERT' then
        new.version := 1;
        if new.deleted_at is not null then new.deleted_at := now(); end if;
      elsif new.value = old.value and (new.deleted_at is null) = (old.deleted_at is null) then
        new := old;
      elsif new.kind = 'team' and new.value ->> 'kind' is distinct from old.value ->> 'kind' then
        -- No app makes our team an enemy, or the other way round.
        new := old;
      elsif new.base is distinct from old.version and new.made_at <= old.made_at then
        ${keep('new', 'old.written_by')}
        new := old;
      else
        ${keep('old', 'session_user')}
        new.version := old.version + 1;
        new.made_at := greatest(new.made_at, old.made_at);
        new.base := null;
        if new.deleted_at is not null then new.deleted_at := now(); end if;
      end if;`,
      // Runs with the rights of the owner, because no code may write into the history.
      'security definer',
    ),
    before('entry', 'a_last', 'insert or update', 'last_change'),
    stamped('entry'),

    ...rights('entry', {
      add: 'kind, key, value, base, made_at, deleted_at',
      change: 'value, base, made_at, deleted_at',
      // spec: TEAM-007.S3
      only: `kind <> 'pool' or split_part(key, '/', 1) = (select player from ltp.member where login = session_user)`,
    }),
  ]
}
