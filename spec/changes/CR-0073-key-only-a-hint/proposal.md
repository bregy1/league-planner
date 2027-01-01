# CR-0073 A Riot key that has ended is only a hint

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** When the Riot key has ended, the status bar says so in a few words; the field on every page comes only for whoever switches it on.

## Why

The boss, 2027-01-01: "For me it can always be shown to record it but for other people it is enough to have a hint "data is only from local db" or something and then they can add it in the settings", and then: "make it a setting, which is off per default. So in settings it can be allowed to "always ask me for riot key", so it would show the box always".

A development key ends every 24 hours, so a friend would see the field every day.

## Regression guards

- SET-002: a key SHALL CONTINUE TO be stored only after Riot has accepted it, wherever it is entered.
- SET-004: a new key SHALL CONTINUE TO keep all accounts and matches.
- SET-005: a source that does not work for another reason SHALL CONTINUE TO be named in the status bar.

## Impact

`src/main/note.ts` (new, also used for the language), `src/main/main.ts`, `src/ui/Shell.tsx`, `src/ui/App.tsx`, `src/ui/pages/Settings.tsx`, the texts in both languages. The choice is one small file in the Windows profile, beside the key. No migration.

## Other spec updates

- `design/screens.md`: SCR-shell "key expired", SCR-settings with the choice and the field.
- `product/team.md`: TEAM-014 says only what the hint says with an activation code.

## History

- 2027-01-01 opened and approved: the wish of the boss
- 2027-01-01 verified
