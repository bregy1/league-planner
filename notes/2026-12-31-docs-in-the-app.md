# The docs live inside the app

The boss, 2026-12-31: "The docs we create should be integrated into the app itself. I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail … Maybe we could tweak numbers based of that later. I will work with my friends then together to enhance this!"

Two parts:

1. **How it is calculated.** One short page per topic: counters, blind picks, bans, pick advice, champion pool. Each with the formula, one worked example, the fixed numbers in it (such as "200 games" or "2.5 points") and how sure each of them is (measured, from a study, or judgement). Built early, because the five want to improve the numbers together.
2. **How to use it**, by use case (solo: counter the lane opponent, see my best champions, get an overview; team: analyse a match, live help with the draft). Stays at the very end.

Later: the fixed numbers can be changed on these pages, and with the shared database everybody has the same ones.

To keep in mind while building: a fixed number should stand in one place in the code, with a name, so that a page can show it.
