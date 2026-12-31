# How a draft really goes (from the boss, 2026-12-30)

Input for the draft tool. Nothing here is decided yet.

**First three bans**
- Usually champions that are too strong in the current patch, "so would be good to list those".
- Else bans against one player (target bans), or to protect our own first picks.

**First three picks**
- In most games jungle and ADC come first.

**Bans 4 and 5**
- They protect our blind pick: ban what counters it.
- Sometimes a champion that counters our whole team.
- "So in recommendations for bans that should steer out."

**The blind pick**
- "The draft cannot know what we are planning to pick, respectively pick blind, so maybe add a button."
- First pick (blue side): it should be clear which lane is picked blind.
- Second pick (red side): "we decide for one, which is selectable! So what lane is blind picked."

**Correction of the boss, 2026-12-31**
- "There are tons of junglers which can be first and blind picked. So bans should not be recommended by that, except exceptionally high counter rate. ADC is same."
- "Top, mid matter the most, and support can, depends."

**Research wanted**
- What professional teams do, "and apply the knowledge I just gave you". Numbers from the internet where they exist.
- "Are there any like team comparison sites or whatever already?"

## What the research found (2026-12-30)

In own words. No numbers from these pages go into the app; they only show which rules are worth testing with our own matches.

**Order of a draft** ([League wiki, Team drafting](https://wiki.leagueoflegends.com/en-us/Team_drafting)): three bans each in turns, blue picks 1, red 2, blue 2, red 1, then two bans each with red first, red 1, blue 2, red 1. So red has the last pick. Bans hit what is strong or popular, or what an opponent plays very well; the second round follows the roles that are still open. Teams hold back a role to answer in it.

**Rules of a scrim tool** ([lol-tracker.com](https://lol-tracker.com/blog/tournament-draft-lol-pick-and-ban-strategy-for-teams), a vendor, numbers from its own data, not checked):
- Bans 1 to 3: the worst matchup of the own planned first pick, or the one champion an opponent lives from.
- Bans 4 and 5: what breaks the own plan, now that their first three picks are known.
- First pick: the champion whose worst common matchup hurts least. This is what our blind-pick numbers say.
- Last pick: the lane in which the matchup changes most, if the player can play it.
- A team wants at least two champions with magic damage and at least one who stands in front.

**Not found:** numbers for "jungle and ADC first", and a page that says which lane professional teams pick blind. That rule comes from the boss.

**Sources that stay closed:** Leaguepedia refuses programs. Oracle's Elixir excludes AI crawlers. A list of professional drafts could only come from a file that the boss downloads by hand.

**Tools that exist:** [LoLProfile](https://lolprofile.net/clash) (Clash only: pools and a ban list), [Victory View](https://victoryview.gg/features) (scouting by Riot IDs, paid after a trial), [ProComps.gg](https://procomps.gg/) (bans and picks from own pool and tier list), [LoLDraftTool](https://github.com/IcaruzSoftware/LoLDraftTool) (offline, plain points, no licence). None of them puts two whole teams beside each other before a match.

## Proposal for the slice (written down as a draft in CR-0026)

1. **Bans 1 to 3:** strongest champions of the patch per role from the stored OP.GG numbers, beside the ban values we have. Each says which kind it is: strong this patch, target ban, protects our first pick.
2. **Which lane is blind:** first pick (blue): picks 4 and 5 come before red's last pick, and red's pick 4 shows one lane. We answer that one, so the other lane is blind. Second pick (red): our pick 4 is blind and pick 5 answers, so a button chooses which of the open lanes is picked blind.
3. **Bans 4 and 5:** what counters the champion we want to pick blind, and a champion that is good against several of our picks.
4. **To test first with the stored matches:** whether "good against several of ours" says anything about the result.
