# Matches and teams from the leagues (later)

Asked for by the boss on 2027-01-01: "getting the data from alpine and prime league? So for example we would get info in our app about matches, and the teams are automatically created". Specified in `spec/product/from-the-leagues.md`, not built yet.

## What was found (2027-01-01)

### Alpine League: possible

- **On the page of a match, without signing in:** both team names, date and time, best of how many, and for each team an OP.GG link with all its Riot IDs. Later the result and the line-up.
- **On the page of a team:** its next match, earlier results with the opponent, its place in the table, its members. The members stand there by their display names, without the tag of the Riot ID.
- **Not there:** the role of a player, who is a substitute, drafts.
- **May a program read it?** Its `robots.txt` allows everything except signing in and the own account. Terms, imprint and privacy page say nothing about programs; the imprint allows copies for private, non-commercial use. There is no API, calendar or export. Asking first is still right: the league is a small association and answers on Discord or by e-mail.

### Prime League: a program may not open it

- Its site turned programs away on 2026-12-28 (ADR-0006), so the app does not read it.
- The league does give its data to others: the free "PrimeBot" for Discord gets it, because the league entered the address of its server, with at most one request a second.
- Our app has no server, so there is no address that could be entered. What could work: a key of its own from the league, or the bot passing on what it has. Both have to be asked for.
- Until then: the names by hand or from a pasted OP.GG link, as today.

### Prime League: what a copied page holds (two pages, looked at on 2027-01-02)

The boss copied both while signed in. Only the German version was seen. Everything can be found by class names and `data-time`, so the language does not matter. No real names here.

**Page of a team** (`/{language}/leagues/prm/{season}/teams/{number}-{name}`):

- The page names itself in the classes of `body`: `body-leagues body-teams body-{number}-{name}`.
- Full name: first value in `ul.content-portrait-head-info`, a link to `/leagues/teams/{number}-`. Short name in `h1`.
- Members: `ul.content-portrait-grid-l > li` with the display name (`h3`), the role in the team (leader, captain, player) and `span.gameaccount-name`, which is the Riot ID. Names can have spaces, also before the "#", and umlauts in name and tag.
- An OP.GG link for the whole team, which the app can read already (SCOUT-002).
- The matches of the group: `ul.league-stage-matches > li` with `span.tztime[data-time]` (seconds since 1970), links to the matches, and the score.

**Page of a match** (`/{language}/leagues/matches/{number}-{names}`):

- `#league-match-content[data-match-id]`, `#league-match-time span.tztime[data-time]`, and "best of three" in the head.
- Both teams: `.content-match-head-team.side-1` and `.side-2` with a link that holds the number of the team, and the full name at the picture.
- Line-ups: `ul#league-match-lineup1` and `#league-match-lineup2`, in each `li` the display name and the Riot ID; the last one is the OP.GG link.
- Every played game: bans and picks in their real order with their side (`ul.submatch-lol-draft > li.draft-item`), the side of each team, Riot's own number of the game, and for ten players champion, score, gold and items.

**Traps:**

- The edge of the page shows the account of whoever is signed in and their teams. They are no members.
- Who stands in a line-up need not be on the page of the team any more: in the example none of the five were.
- A Riot ID in the line-up can be another one than in the games, after a change of name.
- The page holds a security token and the tickets of the person.

**To try when it is built:** whether copying the page itself (Ctrl+A, Ctrl+C) brings the same parts as its source (Ctrl+U). That would be one step less. And how the page looks before a line-up is handed in.

## Decided (boss, 2027-01-02)

- The pages of leagues and tournaments may be read (ADR-0016).
- The Prime League by pasting the page of a team and of a match.
- Both are only specified for now (`spec/product/from-the-leagues.md`) and built after the other features.

## Sources

- [robots.txt](https://www.alpineleague.gg/robots.txt), [terms](https://www.alpineleague.gg/terms), [imprint](https://www.alpineleague.gg/imprint) and [privacy page](https://www.alpineleague.gg/privacy) of the Alpine League
- [PrimeBot](https://github.com/random-rip/primebot_backend)
