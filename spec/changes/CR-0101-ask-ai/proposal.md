# CR-0101 A section to chat with the own AI

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** The own AI can be asked anything from inside the app, with the numbers of the app already in the question.

## Why

The boss, 2027-01-01: "The AI section is a simple prompt connected to custom API. What it can do is set up the whole context for questions … Whenever clicked on that, a new tab opens with the AI section, with the prompt already filled in. Make a standardised data export which can be sent along … we have a history of chats, just listed below each other with date, and it can be chatted directly." Notes: `../../../notes/2027-01-01-ai-section.md`. Mockup: `../../design/mockups/ai-section.html`.

## Scope

ADDED ASK-009 to ASK-013. What the AI looks up by itself comes with the next change.

## Other spec updates

- `product/ai-analysis.md`: the sentence about what never goes into a prompt holds for every chat; "Analysis of a finished game" leaves "Out of scope".
- `product/features.md`: the AI section of REVW is now ASK.
- `product/assumptions.md`: A-419 to A-425.
- `design/screens.md`: SCR-ai.
- `tech/architecture.md`: the tables `ai_chat` and `ai_message`.

## Regression guards

- ASK-001 to ASK-008: the part "AI analysis" of SCR-facts SHALL CONTINUE TO work as it is, with and without an own AI.
- ASK-007.S6: the key SHALL CONTINUE TO be in no log, file or export.
- SCOUT-021.S4: the ticked accounts SHALL CONTINUE TO be shown only on pages that count them.
- SCOUT-023.S9: at most five tabs, the page included.

## Impact

- New: `src/core/chat.ts`, `src/core/aiData.ts`, `src/data/chats.ts`, `src/main/chats.ts`, `src/ui/pages/AskAi.tsx`, `src/ui/chat/*`.
- Changed: `src/sources/ownAi.ts` (several messages, the tokens), `src/data/schema.ts`, `src/ui/Shell.tsx`, `src/ui/comparison/Tabs.tsx`, the heads of SCR-game, SCR-overview, SCR-profile, SCR-teams, SCR-match and SCR-facts.

## History

- 2027-01-02 opened and approved: the boss asked for it on 2027-01-01 and saw the mockup
- 2027-01-02 verified
