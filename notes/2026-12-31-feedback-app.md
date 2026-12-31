# Feedback after trying the app, 2026-12-31

In the words of the boss, sorted. What comes of it is decided in the change requests CR-0057 and up.

## Profile

- Bloated. The four boxes KDA, CS/min, GD@15 and Vision go. The ranks move to the left.
- Small tabs with the ranked queues for an easy switch, like League of Graphs. The tournament queue there is "really good", and so is "All".
- The choice of accounts stays at the bottom left.
- Past seasons stand there too, instead of today's box.
- The box with the games by week goes: the graphic is verbose. The main number is simply "502-450", wins green, losses red.
- The box "Best champions" goes. "Most played" gets a choice for the highest mastery points instead, as in other places.
- The queue tabs filter "Most played" and "Highest mastery" too: what somebody plays in solo, in flex, or only in tournaments.
- Match history: an option such as "Show normals" with normals, ARAM and Arena. It shows them if they are loaded and otherwise offers to load them, with a hint that it takes a while.
- All of it also for the profiles of team and enemy players: the same component.

## Statistics

- "A bit useless", and much of it stands in the profile already. For now: a setting to show or hide the page.
- To be redesigned, with proposals to choose from in the chat. Away from tables, towards "what do you struggle against the most" or strengths and weaknesses: "ward score is low", "you get ganked a lot", "you get solo killed a lot", "struggles in lane", "struggles late". A player looks at it and sees what to improve.

## Counter pick and blind pick

- "All players" becomes "Official statistics", and it shows, small and precise, that the own results are added.
- Blind pick: when "My pool" is empty, make it grey, with the reason on hover. No text needed.
- "Enemy picks so far" becomes "Enemy picks", so that it also works for just trying things.

## Face-off

- AI analysis: make it clear at a glance that something was generated, with an icon or a preview. The copy button stays. The analysis itself is improved later.
- In the settings: an own API key and the address of a model. The app can then ask the AI directly. Never a shared AI, everybody brings their own. Without a key, copy and paste stays.
- "Players" becomes the first tab.

## Synergies

- "This is OP in this patch": champions such as mid Cassiopeia, and pairs such as Yunara and Lulu or Lucian and Milio at Worlds. With a choice of the patch, but only if there is data of past patches.

## Library

- Champion labels: good as it is. A question mark, mild but visible, explains that this is the managed library the analysis works with.
- "How it is calculated" becomes "Maths" or similar.

## Champion pool

- A player can say "I suck at this". Example: a champion with a decent number of games that simply does not work out.

## After that

"After those changes we can start sharing, I think we added all features from the list?"

## Later the same day: where the data is

"For the user it has to be clear that his profile is NOT stored online. So basically inform them when opening the empty app about this, and which folder they need to back up etc. Usually not the biggest, since most data comes from online anyways."

## Later the same day: the open decisions

- Past ranks from OP.GG: "Sure", for every player whose profile is opened.
- metabot.gg for lane counters (ADR-0011): "sure".
- Blind picks "In general", the 15 most played champions of the lane, and the main champions of the next enemy team for synergies: "sure".
- Neon: the boss creates the account and says so. "The db key gets baked into the app!" Answered with the risk (whoever has the file can read it out and delete everything) and the proposal that each friend pastes a code once.
- Installer without a certificate: "sure". Updates come from the public GitHub releases; the first file is handed out by the boss. No server.
- Annie, and "Parked" is never named in the draft: "sure".
- Leftover test folders: deleted.
- Synergies: "fine for now, I will need other users' input to improve that".
