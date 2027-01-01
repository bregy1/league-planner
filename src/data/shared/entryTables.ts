// Step 2 of the tables: everything that is entered by hand, one row for each thing that is changed as a whole.
// And who writes a match at the moment. How it works: spec/tech/sharing.md, "What is entered by hand" and "Who writes a match".
// spec: TEAM-007, TEAM-008, TEAM-013
import { before, rights, stamped, STAMPS, trigger } from './tables'

/** Who overtook whom, and what was there before, goes into the history; codes only read that. */
const keep = (row: 'old' | 'new', by: string) =>
  `insert into ltp.history (kind, row_key, old, replaced_by) values (old.kind, old.key, to_jsonb(${row}) - 'changed' - 'base'${
    row === 'new' ? ` || jsonb_build_object('written_by', session_user, 'written_at', now())` : ''
  }, ${by});`

/** Somebody who was not heard of for so long does not write any more. spec: TEAM-008.S3, A-374 */
const SILENT = `interval '60 seconds'`
/** One person's changes that follow each other so closely are one for the history. spec: A-376 */
const AS_ONE = `interval '5 minutes'`

/** Of `w`, the row of a match: somebody else writes it right now. */
const WRITTEN_BY_OTHER = `w.held_by <> session_user and w.held_at > now() - ${SILENT}`

/** A function, because `tables.ts` and this file need each other. */
export function entryTable(): string[] {
  return [
    // `wish`: sent by the app, and the trigger makes of it who writes. `take`: when nobody else does. `over`: also then.
    // `keep`: still there. `leave`: no longer. `lost_by`: those who were overtaken and have not written since.
    `create table ltp.writer (
      match_id text primary key check (match_id ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,99}$'),
      wish text not null check (wish in ('take', 'over', 'keep', 'leave')),
      held_by text,
      held_at timestamptz,
      lost_by text[] not null default '{}'
    )`,
    trigger(
      'who_writes',
      `if tg_op = 'INSERT' then
        if new.wish in ('take', 'over') then
          new.held_by := session_user;
          new.held_at := now();
        end if;
      elsif old.held_by = session_user then
        new.held_at := now();
        if new.wish = 'leave' then new.held_by := null; end if;
      elsif new.wish = 'over' or (new.wish = 'take' and (old.held_by is null or old.held_at <= now() - ${SILENT})) then
        new.held_by := session_user;
        new.held_at := now();
        if old.held_by is not null then new.lost_by := array_append(array_remove(new.lost_by, old.held_by), old.held_by); end if;
        new.lost_by := array_remove(new.lost_by, session_user::text);
      end if;`,
    ),
    before('writer', 'a_who', 'insert or update', 'who_writes'),
    ...rights('writer', { add: 'match_id, wish', change: 'wish' }),

    // `base`: sent with a change, the version it was made on. The trigger reads and empties it.
    // The longest text is a note of 10,000 characters with its answers, the longest match has some twenty games.
    `create table ltp.entry (
      kind text not null check (kind in ('team', 'player', 'match', 'note', 'pool', 'label', 'ownLabel', 'rule', 'check', 'live')),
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
      elsif new.kind = 'note' and new.base <> old.version then
        -- Everybody writes at once: whoever sent it puts both together and sends that.
        new := old;
      elsif new.kind = 'match' and exists (
        select from ltp.writer w where w.match_id = new.key
          and ((${WRITTEN_BY_OTHER}) or (session_user::text = any(w.lost_by) and new.base is distinct from old.version))
      ) then
        -- Only whoever writes a match changes it, and what somebody entered who was overtaken meanwhile comes too late.
        ${keep('new', 'coalesce((select w.held_by from ltp.writer w where w.match_id = old.key), old.written_by)')}
        new := old;
      elsif new.base is distinct from old.version and new.made_at <= old.made_at then
        ${keep('new', 'old.written_by')}
        new := old;
      else
        if old.written_by <> session_user or old.written_at <= now() - ${AS_ONE} then ${keep('old', 'session_user')} end if;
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
