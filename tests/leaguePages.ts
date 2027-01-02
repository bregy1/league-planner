// Pages of the Prime League and the Alpine League as they are built, with invented names. Nothing in them is from a real page.

const person = (name: string, riotId: string | null, region = 'euw') => `<li>
	<a href="https://www.primeleague.gg/de/leagues/prm/1-test/users/11-x" class="img-container "><div class="img-back"><img src="https://cdn.example/1.jpg" alt="${name}"></div></a>
	<a href="https://www.primeleague.gg/de/leagues/prm/1-test/users/11-x"><h3>${name}</h3></a>
	<div class="txt-subtitle">Spieler</div>
	<div class="txt-info">${
    riotId === null
      ? ''
      : `<span class="gameaccount" title="League of Legends » LoL Riot ID (EU West)">
	<span class="gameaccount-name">${riotId}</span>
	<a class="gameaccount-icon" href="https://www.op.gg/summoners/${region}/${riotId.replace('#', '-')}" target="_blank"><img src="https://cdn.example/opgg.webp"></a></span>`
  }<span class="txt-status-pending">Keine Wechselslots übrig</span></div>
</li>`

/** What stands on every page for somebody who is signed in. None of it may be taken. spec: IMP-006 */
export const SECRET = 'f00dfeedtoken'
const around = (body: string, inside: string, lang: string) => `<!DOCTYPE html><html lang="${lang}"><head><title>Prime League</title>
<script>window.csrf = "${SECRET}"; document.write('<ul class="content-portrait-grid-l"><li><h3>Evil</h3></li></ul>')</script></head>
<body class="${body}"><input type="hidden" name="csrf_token" value="${SECRET}">
<div class="widget"><h3>${lang === 'de' ? 'Mein Account' : 'My account'}</h3><span class="gameaccount"><span class="gameaccount-name">Signed In#ME1</span></span>
<ul class="my-teams"><li><a href="https://www.primeleague.gg/de/leagues/teams/999-my-other-team">My other team</a></li></ul></div>
<div id="page-content">${inside}</div></body></html>`

export interface FakePerson {
  name: string
  riotId: string | null
}
export const people = (...riotIds: string[]): FakePerson[] => riotIds.map((riotId) => ({ name: `nick ${riotId.split('#')[0]}`, riotId }))

export function primeTeamPage({ number = 501, name = 'Gletscherwölfe', members, lang = 'de' }: { number?: number; name?: string; members: FakePerson[]; lang?: 'de' | 'en' }): string {
  return around(
    `body-leagues body-prm body-teams body-${number}-x`,
    `<section><div class="section-block mixed content-portrait-head"><ul class="content-portrait-head-info quick-info">
<li><div class="qi-label">Team:</div><div class="qi-value"><a href="https://www.primeleague.gg/${lang}/leagues/teams/${number}-x">${name.replace(/&/g, '&amp;')}</a></div></li>
<li><div class="qi-label">Land:</div><div class="qi-value">Schweiz</div></li></ul></div>
<ul class="section-block mixed content-portrait-grid-l">${members.map(({ name, riotId }) => person(name, riotId)).join('\n')}</ul>
<a href="https://www.op.gg/multisearch/euw?summoners=${members.flatMap(({ riotId }) => (riotId ? riotId.replace('#', '%23') : [])).join('%2C')}">op.gg</a></section>`,
    lang,
  )
}

export interface FakeSide {
  number: number
  name: string
  short?: string
  /** Undefined: not handed in yet. */
  five?: string[]
}
/** `at`: when it begins, in milliseconds. */
export function primeMatchPage({ number = 7001, at, best = 'three', sides, lang = 'de' }: { number?: number; at: number; best?: string; sides: [FakeSide, FakeSide]; lang?: 'de' | 'en' }): string {
  const head = ({ number, name, short = name.slice(0, 3).toUpperCase() }: FakeSide, i: number) => `<div class="content-match-head-team side-${i + 1}">
<a href="https://www.primeleague.gg/${lang}/leagues/prm/1-test/teams/${number}-x" class="img-container "><div class="img-front"><img src="https://cdn.example/${number}.jpg" alt="${name}"></div></a>
<div class="content-match-head-team-titles"><a href="https://www.primeleague.gg/${lang}/leagues/prm/1-test/teams/${number}-x"><h2>${short}</h2></a><div class="txt-subtitle">Schweiz</div></div></div>`
  const line = ({ five }: FakeSide, i: number) =>
    !five
      ? ''
      : `<ul class="content-match-lineup side-${i + 1}" id="league-match-lineup${i + 1}">${five
          .map(
            (riotId) => `<li class="status-positive"><div class="content-match-lineup-txt"><span class="txt-info content-match-lineup-nick">nick</span>
<span class="gameaccount" title="League of Legends » LoL Riot ID (EU West)"><span class="gameaccount-name">${riotId}</span><a class="gameaccount-icon" href="https://www.op.gg/summoners/euw/${riotId.replace('#', '-')}"></a></span></div></li>`,
          )
          .join('')}<li class="wide"><a href="https://www.op.gg/multisearch/euw?summoners=x">op.gg</a></li></ul>`
  return around(
    `body-leagues body-matches body-${number}-x-vs-y`,
    `<section class="league-match-head"><div class="txt-subtitle" id="league-match-time"><span class="tztime" data-time="${at / 1000}" data-show-time="1">…</span></div>
<div class="section-block content-match-head">${head(sides[0], 0)}
<div class="content-match-head-score"><div class="content-match-head-status" id="league-match-status"><span class="txt-score">0:0</span></div><div class="txt-info">best of ${best}</div></div>
${head(sides[1], 1)}</div><div class="section-block content-match-lineups">${sides.map(line).join('')}</div></section>
<div class="page-block" id="league-match-content" data-match-id="${number}"></div>`,
    lang,
  )
}

// ---- the Alpine League

export interface FakeAlpineTeam {
  slug: string
  name: string
  /** Everybody who is registered, as in its link to OP.GG. */
  riotIds: string[]
}
export interface FakeAlpineMatch {
  id: string
  /** When it begins, in milliseconds. */
  at: number
  /** Without the second one, the opponent is not known yet. */
  sides: [FakeAlpineTeam, FakeAlpineTeam?]
  best?: number
  isOver?: boolean
}
const ALPINE = 'https://www.alpineleague.gg'
export const ALPINE_RULES = `User-Agent: *
Allow: /
Disallow: /dashboard
Disallow: /auth/

Sitemap: ${ALPINE}/sitemap.xml
`
export const alpineMatchPath = (id: string) => `/tournament/test-cup/match/${id}`
const moment = (at: number, text: string) => `<time dateTime="${new Date(at).toISOString()}">${text}</time>`
const alpinePage = (path: string, body: string) => `<!DOCTYPE html><html lang="en"><head><title>Alpine League</title><link rel="canonical" href="${ALPINE}${path}"/></head>
<body><nav><a href="/teams">Teams</a><a href="/auth/login">Login</a></nav><main>${body}</main><script>self.push("<a href=\\"/team/evil\\"><span>Evil</span></a>")</script></body></html>`

export function alpineTeamPage({ slug, name }: FakeAlpineTeam, matches: FakeAlpineMatch[]): string {
  const upcoming = matches.filter(({ isOver }) => !isOver).map(({ id, at, sides: [, enemy] }) => `<a href="${alpineMatchPath(id)}"><div>Test Cup</div><div><span>AF<img src="/x.png" alt="${enemy?.name ?? 'TBD'}"/></span><span>${enemy?.name ?? 'TBD'}</span></div><span>${moment(at, 'SA 12:00')}</span></a>`)
  const results = matches.filter(({ isOver }) => isOver).map(({ id, at }) => `<a href="${alpineMatchPath(id)}"><div><div>Loss</div><div>${moment(at, '18.12.2026')}</div></div><span>BO<!-- -->3</span></a>`)
  return alpinePage(
    `/team/${slug}`,
    `<h1>${name}</h1><span>${name.slice(0, 3).toUpperCase()}</span><div>Founded ${moment(Date.UTC(2025, 0, 1), '2025')}</div><ul><li><span>somebody</span></li></ul>
<span>MATCHES</span><div><div>Upcoming</div><div>${upcoming.join('')}</div><div>Results</div><div>${results.join('')}</div></div>`,
  )
}

export function alpineMatchPage({ id, at, sides, best = 3, isOver }: FakeAlpineMatch): string {
  const teams = sides.filter((side) => side !== undefined)
  const names = [0, 1].map((i) => sides[i]?.name ?? 'TBD')
  const head = teams.map(({ slug, name }) => `<a href="/team/${slug}"><div><span>AF<img src="/x.png" alt="${name}"/></span><span>${name}</span></div></a>`)
  const people = teams.map(
    ({ slug, name, riotIds }) =>
      `<a href="/team/${slug}"><span>${name}</span></a><a href="https://op.gg/lol/multisearch/euw?summoners=${riotIds.map(encodeURIComponent).join('%2C')}" target="_blank">OP.GG <svg><path d="M0"/></svg></a><div>${isOver ? '<a href="/profile/1">somebody</a>' : 'Lineup not submitted yet'}</div>`,
  )
  return alpinePage(
    alpineMatchPath(id),
    `<h1>${names.join(' vs ')} - Test Cup</h1><span>League of Legends</span><span>${isOver ? 'Completed' : 'Upcoming'}</span><span>BO<!-- -->${best}</span>${head.join(moment(at, '12:00'))}
<h2>Scheduled</h2>${moment(at, '12:00')}<h2>Lineups</h2>${people.join('')}`,
  )
}
