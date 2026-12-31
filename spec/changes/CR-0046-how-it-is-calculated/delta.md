# Delta of CR-0046

## ADDED

### SET-018 How it is calculated
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL explain on the page SCR-maths how it works out the champion pool, counters, blind picks, bans and the pick advice, each with the question it answers, the formula in words, one worked example, and what the number does not know.
- **Rationale:** The boss, 2026-12-31: "I really like to have an overview how counters are calculated for example. It has to be well structured, not bloated, but still with detail".
- **Scenarios:**
  - **S1** Given a topic is chosen, then only this one is there; when the player comes back to the page, then it is still chosen.
  - **S2** Given the worked example of a topic, then every step shows its numbers, and the results are worked out by the same functions as everywhere else in the app.
  - **S3** Given a window of 1366 x 768, then the question, the formula and the example of each topic are seen without scrolling.
  - **S4** Given no account, no team and no internet, then the page is complete all the same.
  - **S5** Given the examples, then their champions are real and their players and numbers are marked as invented.

### SET-019 The fixed numbers
- **Status:** approved · **Priority:** MVP · **Since:** CR-0046
- **Requirement:** THE SYSTEM SHALL list for each topic of SCR-maths the fixed numbers in the formula, with their value, what each one does, and how sure it is: measured with stored matches, from a study, or a judgement.
- **Rationale:** The boss: "maybe we could tweak numbers based of that later … I will work with my friends then together to enhance this". A number that is only a judgement is the first one to talk about.
- **Scenarios:**
  - **S1** Given a fixed number, then its value on the page is the one the app calculates with.
  - **S2** Given a number that was measured, then with how many matches and how sure it came out stands beside it, in one line.
  - **S3** Given a number that is a judgement, then the page says so in words and not only by a colour.

## MODIFIED

None.

## REMOVED

None.
