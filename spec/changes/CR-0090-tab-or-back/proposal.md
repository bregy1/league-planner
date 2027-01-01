# CR-0090 Tab or "Back", and fewer buttons at the head

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** What opens, opens either in a tab or in the same place with "Back", and never both, and what there is about a player is chosen in one place.

## Why

The boss, 2027-01-01: "If we open a new tab, we dont add the navigate back button! It is either opening in same tab + button or opening new tab. It needs to be carefully balanced and decided where to use what. So when opening a profile from teams page always new tab, and in the profile have then details plus back button. I like a mix of tabs and back buttons." And: "the X button for closing a tab should not be its own box. It should just be in the tab itself, smaller and not outlined, like in browser tabs."

And on the head of a profile with "Back", "Teams › name" and "Profile | Strengths": "I like the fact that I can see strengths of a profile I look at, BUT in the top bar like in the image it gets really confusing. Way too many buttons, where could we also put those?" The profile already had a second switch, "Profile | All accounts", over the picture. Both become one there.

## Scope

SET-034 is new, SCOUT-023.S2, SCOUT-037.S8, STAT-038.S1 and STAT-039.S4 change. What opens where:

| Opened | How |
|---|---|
| A player: profile, strengths, details on Face-off | Tab |
| A champion of a profile, own or of a player | Same place, "Back" |
| A match in the list | Same place, "Back" |
| "Why a key?" at a field | Same place, "Back" |
| Counter pick against a champion, from Strengths, Synergies, Blind pick or a profile | Its page, with "Back" (new) |
| Another page of the sidebar by a button, such as "Face-off" on Teams | Its page, as with the sidebar |

## Found with it

A bug, no change of a rule: without a ticked account the head of a profile stays at the top; with one again it kept its distance and lay over the name.

## Regression guards

- SCOUT-023.S3, S9: tabs SHALL CONTINUE TO stay when another page is opened, at most four beside the page.
- SCOUT-037.S3: "Back" from a champion SHALL CONTINUE TO lead to the profile as it was left.
- SCOUT-052: the row of tabs SHALL CONTINUE TO be one line high.

## Impact

`stays.ts`, `PageName`, `Tabs`, `Profile`, `Player`, `CounterPick`, `App`, `Overview`, `Strengths`, `ProfileName`, `AllAccounts`, `comparison.css`; tests that press "Back" or the X in a tab.

## History

- 2027-01-01 opened and approved: asked for by the boss
- 2027-01-01 verified
