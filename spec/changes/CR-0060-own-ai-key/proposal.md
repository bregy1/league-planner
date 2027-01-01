# CR-0060 Ask an own AI directly

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** Who has an own key for an AI gets the analysis with one click; for everybody else copy and paste stays.

## Why

The boss, 2026-12-31: "I like to be able to put an API key and a model URL, or what it needs, in the settings … if the user wants he can connect his AI directly, but we never do a shared AI. User has to provide itself. If he doesn't provide an API key, we stick to the copy and paste thing!" Decision: ADR-0012.

## Regression guards

- ASK-001 to ASK-005: copy and paste SHALL CONTINUE TO work as before, with and without a key.
- NFR-PRIV-001: names of players, accounts and teams, and numbers from OP.GG or Lolalytics SHALL CONTINUE TO stay out of the prompt.
- NFR-SEC-001: the Riot key SHALL CONTINUE TO go only to Riot.

## Impact

New: `src/sources/ownAi.ts`, `src/main/aiStore.ts`, `src/ui/OwnAi.tsx`. Changed: `src/main/main.ts`, `src/main/preload.ts`, `src/main/ask.ts`, `src/ui/pages/Settings.tsx`, `src/ui/ask/Ask.tsx`, both languages. No change of the data file: address, model and key are in an encrypted file of their own.

## Risks

- Makers change their interfaces. Then the app says what the AI answered, and copy and paste still works.
- Not tried with a real key of the boss before it is published: only against a stand-in.

## Other spec updates

- `product/ai-analysis.md`: the introduction and "Out of scope" (a key for an AI is now in scope).
- `product/nfr.md`: NFR-PRIV-001 names the address of the own AI as one the app may ask, only on a click.
- `design/screens.md`: SCR-settings, SCR-facts.

## History

- 2026-12-31 opened and approved: asked for by the boss in the feedback after trying the app
- 2027-01-01 verified
