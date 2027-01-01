# Matches and teams from the leagues (later)

Asked for by the boss on 2027-01-01: "getting the data from alpine and prime league? So for example we would get info in our app about matches, and the teams are automatically created". Nothing is specified or built yet.

## What was found (2027-01-01)

### Alpine League: possible

- **On the page of a match, without signing in:** both team names, date and time, best of how many, and for each team an OP.GG link with all its Riot IDs. Later the result and the line-up.
- **On the page of a team:** its next match, earlier results with the opponent, its place in the table, its members. The members stand there by their display names, without the tag of the Riot ID.
- **Not there:** the role of a player, who is a substitute, drafts.
- **May a program read it?** Its `robots.txt` allows everything except signing in and the own account. Terms, imprint and privacy page say nothing about programs; the imprint allows copies for private, non-commercial use. There is no API, calendar or export. Asking first is still right: the league is a small association and answers on Discord or by e-mail.

### Prime League: only with its permission

- Its site turned programs away on 2026-12-28 (ADR-0006), so the app does not read it.
- The league does give its data to others: the free "PrimeBot" for Discord gets it, because the league entered the address of its server, with at most one request a second.
- Our app has no server, so there is no address that could be entered. What could work: a key of its own from the league, or the bot passing on what it has. Both have to be asked for.
- Until then: the names by hand or from a pasted OP.GG link, as today.

## How it could work in the app

1. The link of our team at the Alpine League is entered once, on Teams.
2. Once a day, and with "Update", the app looks at the page of our team. A new match appears on Matches with date, time, best of three and league.
3. The opponent is created as a team from the OP.GG link, or found again when it exists. Its games load by themselves as for every team with a match day.
4. Changed date or names: the app shows what is new. What somebody typed in is never overwritten.
5. With the shared database one person's look is enough for all five.

Two or three pages a day, one after the other, with the neutral sender.

## To decide

- Reading the pages of the Alpine League at all. Today the app reads no page of a league (A-83, ADR-0006), so this needs an entry in the decisions.
- Before or after the AI section.
- Whether a match appears by itself or is offered with "Take over".

## Sources

- [robots.txt](https://www.alpineleague.gg/robots.txt), [terms](https://www.alpineleague.gg/terms), [imprint](https://www.alpineleague.gg/imprint) and [privacy page](https://www.alpineleague.gg/privacy) of the Alpine League
- [PrimeBot](https://github.com/random-rip/primebot_backend)
