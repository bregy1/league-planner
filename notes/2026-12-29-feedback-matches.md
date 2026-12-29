# Notes of the boss after trying the matches, the draft tool and the new pages (2026-12-29)

Word for word where it matters, shortened elsewhere. Input for the spec, not a decision by itself.

## Overview (Solo)
- Solo chosen: show the solo rank. Flex chosen: the flex rank. None chosen: the highest.
- Add ranked 5v5 and the tournament games, "just so we have all together".

## Counter pick
- "Looks very good, the flow". After a champion is chosen, the choice of the lane belongs next to "switch to another champion", not at the top right.
- Coming back from another page: keep the last state. Add a proper "Clear" button.
- A link to a known page for builds and guides, such as https://www.skill-capped.com/lol/guides: "just create the url the user can copy and open himself".

## Tables, on all pages
- Expanded tables scroll inside instead of growing all the way. Tables in general scroll.
- Every table can be sorted by each column.

## Settings
- When the connection to a source works, clear its last error.
- "What makes sense to get the log file actually."

## Teams
- Icons of the players of the own team, or a place to set custom ones in each profile. Not urgent, "let a subagent just do it in parallel maybe".
- Every team can be opened, with a small overview of its main players like in the matches. From there to the profiles of the players. It must be clear whose profile it is, with a clear return or X to close it.
- Editing a team without any change closes by itself when changing the page.
- Team overview: first choose the teams. At the start only the own team is chosen; two at most, and those two are compared. Both can be changed.
- Everything properly linked: the name of a player always leads to the profile, with proper returns.
- "Both teams play it" is far too long: scroll and expand there too.
- Facts grouped by the questions of the matches ("both play it" belongs to what we pick or ban). The tool is for high elo, Diamond and above.
- A team has a captain, "just a formal selection".
- Our team always comes first in the comparison, left or on top.

## Matches
- "Continue" is far to the right and hardly seen: open the match by clicking into it. Proper return buttons.
- Delete only one game of the series, with a question first.

## Draft tool
- Clearer which team is picking. The order follows the tournament draft of League.
- Picks stand in the order in which they were made, never sorted by role: "first pick is first pick". It happened that the pick landed in the third place.
- Undo button.
- "For champ selection use the exact same layout as the normal league tournament and soloq champ selection."
- Who opens a draft first is its admin and does all picks and bans; the normal order is still shown.
- **Recommended win condition**, "that is a big one": one champion that has to get strong; teamfight or split push; many countered lanes; volatile lanes; stack drakes; end early because their scaling is better; play towards top, because the champion counters them; towards bot, because of engage and being outscaled; "and many more, investigate online". Hints and answers during champion select, such as "we have a bad teamfight and need a split pusher" or "we are stronger early and have to get the first 2 drakes".

## Shared between the players
- The captain fills in the draft while drafting, or opens it beforehand, "and we all can watch it in the tool at live time". All players can add notes.

## AI analysis (new)
- No AI built in. Both teams loaded and compared, then "Export to prompt": a prepared prompt with the data of the teams, what the AI shall do, and the format of the answer. The answer (JSON) is imported and shown in a new tab "AI analysis". Stored on this PC only, nothing to share.

"I wrote down everything on the fly. So maybe I did talk about features which are already there, then don't bother. The app really goes into the right direction! Now a lot of detail work and we will be good."

# Second round, the same night (2026-12-29)

- "What they probably take": chances of 2 % or 3 % are useless. Show only 10 % and more. If nothing can be said, show their most played champions instead, "and that's why they maybe pick those".
- "Why" at a recommendation: natural language, precise, only what is important. There is little time in a draft, so it has to be read much faster.
- Blind picks: consider whether a champion is picked before its lane opponent is known. "Lots of champs are not blindpickable."
- Synergy: known synergies in a team, "but maybe that is gonna be hard to get right".
- **Focus: the static analysis of the teams, the part before the draft.** In the draft it would be nice to have an overview of the playable champions of each player, together with the recommendations: sorted by what you would pick.

# Third note, the same night

- "Is there any way you can actually do draft predictions, recommendations, picks and what else, and then you can actually verify with some data source? So we have our base data, and you analyse it and check the analysis against some analysis which exists statically already on other sites. Give it a think."
- Answered: yes, best with real games. Hide the result of stored matches, let the rules predict picks and winner, compare with simple guessing. Advice that does not beat guessing goes or stays silent. Other sites only as a second check, because much of the base data comes from them.
- Then: "I want you to actually do that, you do analysis with random created data and do predictions and then actually confirm the results! So do it iteratively for getting the math etc right. We don't want an AI but a predictable algorithm you can discover. This is really the core and the one feature which actually gives this app its speciality, something I couldn't find in other apps as specific."

# Fourth note, the page Teams (2026-12-29)

- After the mockup of the team analysis: "yeah looks fresh! build it".
- Our team: "The players should be more differentiated, I can barely see a visual difference. Add an icon instead of the lane text. Make the accounts text in gold a tiny bit smaller and probably cursive or something, a bit more subtle."
- "This whole teams section is hard to overview, all looks very similar and all is super bloated together."
- The new page Teams, after the mockup: "Build it".

# Fifth note, the docs (2026-12-29)

- "For the final docs we will make, we organise it against use cases. We just have a list of main use cases and then we show in a few words how to use it then." Solo: counter lane opponent, see my best champs, get overview. Teamplay: analyse upcoming match, get live help with draft. "Like this everyone knows where and how to begin."

# Sixth note, a feature for the very end (2026-12-29)

- "Another feature for super late, like v3 or whatever. Add it at the end of the list, and it stays there. A summary of estimated play time, similar to a website I have seen: an overview like pentakills, game time estimate, deaths, kills, turrets destroyed, gold collected, whatever makes sense and is a reality check." A tab for the own profile, "calculated by manual click", with the time of the last update. "It should add funny texts to it, like for deaths and things."
- Later the same day: "without needing extra numbers it is actually a kinda easy to build feature? Tomorrow, we just let a subagent do that, it is its own page, just uses existing data, doesn't write anything. Safe and easy feature in my eyes, so we squeeze it in, in parallel."

# Seventh note, mastery (2026-12-29)

- "To team and player overview, in team overview the list should be extended with champion mastery. Say I have 0 games ranked on Aatrox but I have 150k mastery, I would actually want to see that as an enemy. So I would append them to the list, and then add a filter by mastery if the user wants it. Default is games played."
