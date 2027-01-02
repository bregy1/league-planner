# Can the app review a replay file?

The boss, 2027-01-02: "i like to actually analyse game files, is that a thing? So user can drop league match file and gets review of that!. With a table with most important moments where most gold swapped, or beginning of snowballing etc."

Read on the web on 2027-01-02. **Nothing of this was tried with a real file yet.**

## Short answer

Yes, for games that Riot's service knows. The file itself says only how the game ended. Its number leads to the minutes at Riot, and these have the moments.

## What is in a `.rofl` file

- **The game itself** is scrambled, and differently with every patch. Riot's terms do not allow to take that apart, so the app leaves it alone. What ADR-0005 says about the file holds for this part.
- **At the end** there is readable text (since patch 14.11): length, patch, and for each player champion, side, won or lost, kills, deaths, assists, CS, gold at the end, items and vision.
- **The number of the game** is not in the file, but in its name: `EUW1-123456.rofl` is the match `EUW1_123456`. A renamed file loses it.

## What can be built

| Step | What the player gets | What it needs |
|---|---|---|
| 1 | Drop the file, see the scoreboard | Nothing else |
| 2 | The table of moments: where the gold swung most, where the snowball began, the fights and objectives around it | The number in the name, a Riot key, and a game that is less than a year old |
| 3 | The same for custom games and scrims | To be tried: Riot's service has custom games only when they were started with a tournament code. The League client knows more about its own games, but Riot does not support reading it for that |
| 4 | The review in words | The own AI, with the same text that "Ask AI" on a game has already |

Step 2 is mostly there: the page of one game has the minutes, the kills and the objectives (GAME-001 to GAME-009), and the AI gets them (ASK-011). New would be the file as the way in, and the table of moments.

## What the boss wants with it

The boss, 2027-01-02, after the first look: a loaded file belongs to its game in the match history. The game gets a badge there, such as "Replay stored", and leads to the deeper analysis. The boss brings a file later.

For a ranked game the number in the name of the file is the link. A scrim is not in the match history, so it would need a place of its own.

## Before building

1. One real file of a normal ranked game: is the number in the name, and is the end readable?
2. One real file of a scrim without a tournament code: does the client offer a file at all, and does Riot's service know the game?

Without scrims the file brings nothing new, because every ranked and tournament game is found without it. So the second question decides whether this is worth building.

## Sources

- [The format, described by roflkit](https://github.com/RubenVP2/roflkit/blob/main/docs/ROFL_FORMAT.md)
- [roflxd, a reader for the end of the file](https://github.com/fraxiinus/roflxd.cs) (MIT)
- [Riot: general policies](https://developer.riotgames.com/policies/general) and [League of Legends](https://developer.riotgames.com/docs/lol)
- [Riot: questions about replays](https://support.riotgames.com/en-us/league-of-legends/gameplay/replays-faq-pro-tips)
- [Custom games are not in the match service](https://github.com/RiotGames/developer-relations/issues/831)
