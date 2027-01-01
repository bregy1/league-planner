# Live game: what can be read, and what Riot allows

Looked up on 2027-01-01, without a key and without a running game. Nothing here was tried. "Riot" means a page or post of Riot, "user" means somebody reported it.

## A. Overview once the game has started

- **Riot API, spectator-v5** is available. It was switched off for four days in October 2025 and came back with respect for the streamer mode (Riot: https://x.com/LeagueOfLegends/status/1980434309736771638).
  - Gives for each player: team, champion, spells, runes, and the ID, which is empty when the player is anonymous; also bans, queue and start time (Riot: https://developer.riotgames.com/api-details/spectator-v5).
  - It has no role. That is guessed from Smite and play rates.
  - Open reports that it finds nothing for some games: Flex in EUW since June 2026 (user: https://github.com/RiotGames/developer-relations/issues/1162), Solo in Taiwan (issue 1203). The own streamer mode may hide the own game as well (issue 1131).
- **The running game on the PC** (`127.0.0.1:2999`, "Live Client Data") needs no key and lists all players with champion, position, spells, runes and score, as long as a game runs (Riot: https://developer.riotgames.com/docs/lol). Its certificate is signed by Riot itself. Players with the streamer mode have no name there.

## B. Champion select in the app

- The League client answers on the PC (address and password in its lockfile). One address gives champions, hovers, bans, own positions and the timer, and can send each change by itself. This is known from the community, Riot does not support it (https://hextechdocs.dev/getting-started-with-the-lcu-api/).
- In Solo the team mates are "Ally 1 to 5" since patch 12.22 (Riot). An app must not find out who they are.
- **Riot's rules:** register the app and say which addresses it uses (https://developer.riotgames.com/docs/lol; https://www.riotgames.com/en/DevRel/changes-to-the-lcu-api-policy, 2019, with an approved list that is no longer published). Nothing is done on behalf of the player, such as picking (https://support.riotgames.com/en-us/riot/events/third-party-applications).
- **Vanguard:** apps that use these addresses "are still expected to work" (Riot FAQ, 2024: https://www.riotgames.com/en/DevRel/vanguard-faq). Reading the memory of the game is blocked since October 2026; the app never does that.
- A new League client is announced for 2027. What happens to these addresses then is not known, so this part has to be easy to replace.

## To try in one real Solo game

- How soon after champion select each of the two sources answers, whether the loading screen counts, and which IDs are missing.
- What champion select gives about the enemy, and when. A saved answer is deleted afterwards, because it holds passwords of the chat.
- The same once in Flex, and once with the streamer mode on.
