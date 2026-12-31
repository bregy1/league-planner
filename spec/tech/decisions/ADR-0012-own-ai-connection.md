# ADR-0012 An AI of one's own, reached with one's own key

- **Status:** accepted · **Date:** 2026-12-31
- **Decided by:** the boss (own key, never a shared AI) · **Prepared by:** Claude (how it is connected)
- **Affected spec IDs:** ASK-001 to ASK-008, NFR-PRIV-001, NFR-SEC-001
- **Supersedes:** — · **Superseded by:** — · **Goes with:** ADR-0005

## Context

The boss, 2026-12-31: "I like to be able to put an API key and a model URL, or what it needs, in the settings … we never do a shared AI. User has to provide itself. If he doesn't provide an API key, we stick to the copy and paste thing!"

## Options

| Way | For | Against | Verdict |
|---|---|---|---|
| **Two plain web requests, no library:** the "chat completions" form that most makers and local programs understand, and Anthropic's own form for Claude | Address, model and key are all it needs; nothing new to keep up to date | The app has to read errors itself | **Use** |
| A library for each maker | Every feature of that maker | Several libraries for one text in and one text out | Not used |
| A service in between | One key for all makers | One more party that sees the text and the key | Not used |

## Decision

The first. Anthropic calls its own support of the general form a help for testing, so Claude is asked in its own form.

## Consequences

- The key is stored encrypted in a file of its own, like the Riot key, and sent only to the address the player entered.
- Only https, except on this PC. Nothing is sent without a click, and only the text that is shown.
- The text has no names and no number of OP.GG, Lolalytics or metabot.gg (ADR-0003), as with copy and paste.
- The costs are those of the player. The app says so.
- **Not verified:** a real answer of any maker through the app; to be tried by the boss with an own key.
