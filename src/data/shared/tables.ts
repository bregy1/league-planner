// The shared database: tables, rights and triggers, as numbered steps. How it works: spec/tech/sharing.md.
// A step that has reached a real database is never changed; what comes later is a new step at the end.
// To undo the first one: `drop schema ltp cascade`, then drop the logins and the group.
// spec: TEAM-012, TEAM-013
import { aiTables } from './aiTables'
import { entryTable } from './entryTables'

/** The group that holds all rights of the activation codes. */
export const GROUP = 'ltp_code'

export interface Step {
  /** The lowest number of steps an app must know to write into the database afterwards. */
  oldestApp: number
  statements: string[]
}

/** Every function has this, so that no path of a login decides what a name means. */
const PATH = 'set search_path = pg_catalog, pg_temp'

export const trigger = (name: string, body: string, options = '') =>
  `create function ltp.${name}() returns trigger language plpgsql ${options} ${PATH} as $$ begin ${body} return new; end $$`

export const before = (table: string, name: string, when: string, run: string) =>
  `create trigger ${name} before ${when} on ltp.${table} for each row execute function ltp.${run}()`

/**
 * Codes get rights only here. Deleting has none and no rule. Columns are named one by one: a right on a whole table
 * would also allow to lock it against all others. `own`: the column with the login whose rows they are. `only`: any other rule
 * about what may be added and changed.
 */
export function rights(table: string, { add, change, own, only }: { add?: string; change?: string; own?: string; only?: string } = {}): string[] {
  const rule = (operation: string, clause: string) => `create policy code_${operation} on ltp.${table} for ${operation} to ${GROUP} ${clause}`
  const mine = own ? `${own} = session_user` : (only ?? 'true')
  return [
    `alter table ltp.${table} enable row level security`,
    `grant select on ltp.${table} to ${GROUP}`,
    rule('select', 'using (true)'),
    ...(add ? [`grant insert (${add}) on ltp.${table} to ${GROUP}`, rule('insert', `with check (${mine})`)] : []),
    ...(change ? [`grant update (${change}) on ltp.${table} to ${GROUP}`, rule('update', `using (${mine}) with check (${mine})`)] : []),
  ]
}

/** Written by the triggers only. `changed` is the transaction, which the exchange asks by. */
export const STAMPS = `
  written_by text not null,
  written_at timestamptz not null,
  changed xid8 not null`

export const stamped = (table: string) => before(table, 'z_stamp', 'insert or update', 'stamp')

/**
 * So many connections a login may have: two for an app, two PCs, and some to spare. Without a limit one code could take all
 * there are, and nobody could get in to block it.
 */
const CONNECTIONS = 6

/** No app waits long for a row that somebody else holds. */
const GIVE_UP = `execute format('alter role %I set lock_timeout = ''5s''', p_login);`

/** Without SET, a connection that is open while its login is blocked cannot go on as the group. */
const JOIN = `grant ${GROUP} to %I with inherit true, set false`

/** Blocked or with a new password, an open connection is ended. Null when the database does not let the owner do that. */
const END_SESSIONS = `create function ltp.end_sessions(p_login text) returns integer language plpgsql ${PATH} as $$
begin
  return (select count(*) filter (where pg_terminate_backend(pid)) from pg_stat_activity where usename = p_login and pid <> pg_backend_pid());
exception when insufficient_privilege then
  return null;
end $$`

/** Only a login that was made here is ever touched. */
const CHECK_LOGIN = `create function ltp.check_login(p_login text) returns void language plpgsql ${PATH} as $$
begin
  if not exists (select from ltp.member where login = p_login) or p_login !~ '^friend_[a-z]{6,32}$' then
    raise exception 'not a login of a code' using errcode = '22023';
  end if;
end $$`

const CHECK_PASSWORD = `create function ltp.check_password(p_password text) returns void language plpgsql ${PATH} as $$
begin
  if p_password is null or p_password !~ '^[!-~]{32,128}$' then
    raise exception 'not a password for a code' using errcode = '22023';
  end if;
end $$`

// The password comes as a parameter, so that it is in no statement that is counted or listed. The statement that holds
// it is built in here, and an error of it is raised anew, without its text.
const MAKE_LOGIN = `create function ltp.make_login(p_login text, p_password text, p_name text, p_player text, p_accounts jsonb)
returns void language plpgsql ${PATH} as $$
begin
  if p_login is null or p_login !~ '^friend_[a-z]{6,32}$' then
    raise exception 'not a login of a code' using errcode = '22023';
  end if;
  perform ltp.check_password(p_password);
  insert into ltp.member (login, name, player, accounts) values (p_login, p_name, p_player, p_accounts);
  begin
    execute format('create role %I login connection limit ${CONNECTIONS} password %L', p_login, p_password);
    execute format('${JOIN}', p_login);
    ${GIVE_UP}
  exception when others then
    raise exception 'the login % could not be made', p_login using errcode = sqlstate;
  end;
end $$`

const NEW_PASSWORD = `create function ltp.new_password(p_login text, p_password text) returns integer language plpgsql ${PATH} as $$
begin
  perform ltp.check_login(p_login);
  perform ltp.check_password(p_password);
  begin
    execute format('alter role %I password %L', p_login, p_password);
  exception when others then
    raise exception 'the password of % could not be changed', p_login using errcode = sqlstate;
  end;
  -- A login may change its own settings, and one of them could make every trial of the new code fail.
  execute format('alter role %I reset all', p_login);
  execute format('alter role %I in database %I reset all', p_login, current_database());
  ${GIVE_UP}
  return ltp.end_sessions(p_login);
end $$`

const BLOCK = `create function ltp.block_login(p_login text) returns integer language plpgsql ${PATH} as $$
begin
  perform ltp.check_login(p_login);
  update ltp.member set blocked_since = coalesce(blocked_since, now()) where login = p_login;
  execute format('alter role %I nologin', p_login);
  execute format('revoke ${GROUP} from %I', p_login);
  if pg_has_role(p_login, '${GROUP}', 'member') then
    raise exception '% is still in the group', p_login;
  end if;
  return ltp.end_sessions(p_login);
end $$`

const UNBLOCK = `create function ltp.unblock_login(p_login text) returns void language plpgsql ${PATH} as $$
begin
  perform ltp.check_login(p_login);
  update ltp.member set blocked_since = null where login = p_login;
  execute format('alter role %I login', p_login);
  execute format('${JOIN}', p_login);
end $$`

// Large objects are a way to store that no table limits. Their functions belong to the database system, so an owner
// who is no superuser may not be able to take them away: then this does nothing.
const NO_LARGE_OBJECTS = `do $$
begin
  revoke execute on function pg_catalog.lo_creat(integer), pg_catalog.lo_create(oid), pg_catalog.lo_from_bytea(oid, bytea) from public;
exception when insufficient_privilege then
  null;
end $$`

/** What Riot calls an account, and when it said so. Of its own, because a new name must be known before the next whole look. */
const NAME = ['name', 'tag', 'named_at']
/** What one look at an account finds. Its peaks are not among it: the highest of all counts, whoever saw it. */
const LOOK = ['level', 'icon', 'ranks', 'mastery', 'listed_from', 'not_found', 'looked_at']

const FIRST: string[] = [
  // The default rights of everybody go first.
  `do $$ begin execute format('revoke temporary, create on database %I from public', current_database()); end $$`,
  'revoke all on schema public from public',
  NO_LARGE_OBJECTS,
  `do $$ begin
    if not exists (select from pg_roles where rolname = '${GROUP}') then create role ${GROUP} nologin; end if;
  end $$`,
  'create schema ltp',
  `grant usage on schema ltp to ${GROUP}`,

  `create table ltp.meta (
    one boolean primary key default true check (one),
    database_id uuid not null default gen_random_uuid(),
    version integer not null check (version >= 0),
    oldest_app integer not null check (oldest_app >= 0)
  )`,
  'insert into ltp.meta (version, oldest_app) values (0, 0)',

  `create table ltp.member (
    login text primary key check (login ~ '^friend_[a-z]{6,32}$'),
    name text not null check (char_length(name) between 1 and 40),
    player text check (char_length(player) between 1 and 64),
    accounts jsonb not null default '[]' check (jsonb_typeof(accounts) = 'array' and octet_length(accounts::text) <= 4000),
    created_at timestamptz not null default now(),
    blocked_since timestamptz
  )`,

  `create table ltp.seen (
    login text primary key default session_user,
    app text not null check (char_length(app) between 1 and 32),
    exchanged_at timestamptz not null
  )`,

  `create table ltp.account (
    id uuid primary key default gen_random_uuid(),
    region text not null check (region ~ '^[a-z0-9]{2,5}$'),
    name text not null check (char_length(name) between 1 and 32),
    tag text not null check (char_length(tag) between 1 and 16),
    level integer check (level between 0 and 100000),
    icon integer check (icon >= 0),
    ranks jsonb check (jsonb_typeof(ranks) = 'object' and octet_length(ranks::text) <= 2000),
    peaks jsonb check (jsonb_typeof(peaks) in ('object', 'array') and octet_length(peaks::text) <= 8000),
    mastery jsonb check (jsonb_typeof(mastery) in ('object', 'array') and octet_length(mastery::text) <= 16000),
    named_at timestamptz check (isfinite(named_at)),
    looked_at timestamptz check (isfinite(looked_at)),
    -- An app that cannot read it would pass over the account.
    listed_from timestamptz check (extract(epoch from listed_from) between 0 and 4102444800),
    not_found boolean not null default false,${STAMPS}
  )`,
  // A Riot ID is the same however it is written.
  'create unique index account_riot_id on ltp.account (region, lower(name), lower(tag))',
  'create index account_changed on ltp.account (changed, id)',

  `create table ltp.match_part (
    match_id text not null check (match_id ~ '^[A-Z0-9]{2,8}_[0-9]{1,20}$'),
    part text not null check (part in ('match', 'course', 'kills')),
    copy integer not null check (copy between 1 and 1000),
    form integer not null check (form between 1 and 1000),
    body bytea not null check (octet_length(body) between 1 and 65536),${STAMPS},
    primary key (match_id, part, copy)
  )`,
  'create index match_part_changed on ltp.match_part (changed, match_id, part, copy)',

  `create table ltp.match_account (
    match_id text not null check (match_id ~ '^[A-Z0-9]{2,8}_[0-9]{1,20}$'),
    account_id uuid not null references ltp.account (id) on delete cascade,
    player smallint not null check (player between 1 and 32),${STAMPS},
    primary key (match_id, account_id)
  )`,
  'create index match_account_account on ltp.match_account (account_id)',
  'create index match_account_changed on ltp.match_account (changed, match_id, account_id)',

  `create table ltp.request (
    account_id uuid primary key references ltp.account (id) on delete cascade,
    whole boolean not null default false,
    courses boolean not null default false,
    asked_at timestamptz not null,
    asked_by text not null,
    taken_by text,
    taken_until timestamptz,
    done_at timestamptz,${STAMPS}
  )`,
  'create index request_changed on ltp.request (changed, account_id)',

  `create table ltp.history (
    id bigint generated always as identity primary key,
    kind text not null,
    row_key text not null,
    old jsonb not null,
    replaced_by text not null,
    replaced_at timestamptz not null default now()
  )`,

  // A change that changes nothing keeps who and when, and is not handed out again.
  trigger(
    'stamp',
    `if tg_op = 'UPDATE' then
      if new is not distinct from old then return new; end if;
    end if;
    new.written_by := session_user;
    new.written_at := now();
    new.changed := pg_current_xact_id();`,
  ),
  stamped('account'),
  stamped('match_part'),
  stamped('match_account'),
  stamped('request'),

  // What a look at Riot found goes together, and only a newer look changes it. The app sends how long ago it was, counted back
  // from the clock of the database; a look cannot be in the future.
  trigger(
    'looked',
    `if new.looked_at > now() then new.looked_at := now(); end if;
    if new.named_at > now() then new.named_at := now(); end if;
    if tg_op = 'UPDATE' then
      if new.named_at is null or new.named_at <= old.named_at then
        ${NAME.map((column) => `new.${column} := old.${column};`).join(' ')}
      end if;
      if new.looked_at is null or new.looked_at <= old.looked_at then
        ${LOOK.map((column) => `new.${column} := old.${column};`).join(' ')}
      end if;
    end if;`,
  ),
  before('account', 'a_looked', 'insert or update', 'looked'),

  trigger(
    'asked_first',
    `new.asked_at := now();
    new.asked_by := session_user;
    new.taken_by := null;
    new.taken_until := null;
    new.done_at := null;`,
  ),
  before('request', 'a_first', 'insert', 'asked_first'),
  // Asked again only after it was answered: an open one stays as it is, and only ever wants more.
  trigger(
    'asked_again',
    `if old.done_at is null then
      new.asked_at := old.asked_at;
      new.whole := old.whole or new.whole;
      new.courses := old.courses or new.courses;
    else
      new.asked_at := now();
      new.asked_by := session_user;
      new.taken_by := null;
      new.taken_until := null;
      new.done_at := null;
    end if;`,
  ),
  before('request', 'b_asked', 'update of asked_at, whole, courses', 'asked_again'),
  // Any time written here means "mine for ten minutes", null gives it back. While somebody has it, nobody else gets it.
  trigger(
    'taken',
    `if old.taken_by <> session_user and old.taken_until > now() then
      new.taken_until := old.taken_until;
      new.taken_by := old.taken_by;
    elsif new.taken_until is null then
      new.taken_by := null;
    else
      new.taken_until := now() + interval '10 minutes';
      new.taken_by := session_user;
    end if;`,
  ),
  before('request', 'c_taken', 'update of taken_until', 'taken'),
  // Only whoever has it can say that it is done. Taking it and that may be one statement: the trigger above runs first.
  trigger(
    'answered',
    `if new.done_at is not null and new.taken_by = session_user then
      new.done_at := now();
      new.taken_until := null;
    else
      new.done_at := old.done_at;
    end if;`,
  ),
  before('request', 'd_answered', 'update of done_at', 'answered'),

  trigger('own_seen', `new.login := session_user;`),
  before('seen', 'a_own', 'insert', 'own_seen'),
  trigger('seen_now', `new.exchanged_at := now();`),
  before('seen', 'b_now', 'insert or update', 'seen_now'),

  // Runs with the rights of the owner, because no code may write into the history.
  trigger(
    'keep_history',
    `insert into ltp.history (kind, row_key, old, replaced_by)
    values (tg_table_name, to_jsonb(old) ->> 'id', to_jsonb(old) - 'mastery' - 'changed', session_user);`,
    'security definer',
  ),
  `create trigger history after update on ltp.account for each row
    when ((old.name, old.tag, old.peaks) is distinct from (new.name, new.tag, new.peaks))
    execute function ltp.keep_history()`,

  ...rights('meta'),
  ...rights('member'),
  ...rights('seen', { add: 'app', change: 'app', own: 'login' }),
  ...rights('account', {
    add: ['id', 'region', 'peaks', ...NAME, ...LOOK].join(', '),
    change: ['peaks', ...NAME, ...LOOK].join(', '),
  }),
  ...rights('match_part', { add: 'match_id, part, copy, form, body' }),
  ...rights('match_account', { add: 'match_id, account_id, player' }),
  ...rights('request', { add: 'account_id, whole, courses', change: 'asked_at, whole, courses, taken_until, done_at' }),
  ...rights('history'),

  END_SESSIONS,
  CHECK_LOGIN,
  CHECK_PASSWORD,
  MAKE_LOGIN,
  NEW_PASSWORD,
  BLOCK,
  UNBLOCK,
]

export const STEPS: Step[] = [
  { oldestApp: 1, statements: FIRST },
  // An app that only knows the matches can still give and take those.
  { oldestApp: 1, statements: entryTable() },
  // An app of before gives and takes all the rest.
  { oldestApp: 1, statements: aiTables() },
]
/** With fewer steps this app exchanges nothing at all. spec: TEAM-001.S8 */
export const NEEDED_STEPS = 2
/** With the prompts and the ratings. */
export const AI_STEP = 3
