# CR-0068 Choose the language

- **Type:** change · **Status:** verified · **Opened:** 2027-01-01
- **Intent:** The player chooses English or German in the settings, and the whole app speaks it at once.

## Why

Planned from the start: "English, German ready" (boss, 2026-12-27), MVP in the feature map, due "once the German texts are complete" (A-21). They are. So far only the tests can show them.

## Regression guards

- NFR-INTL-001: every text SHALL CONTINUE TO come from the language files, and both languages have the same keys.
- SET-011: a missing storage folder SHALL CONTINUE TO be told before any data is open, now in the chosen language.
- SET-017: the log for an AI SHALL CONTINUE TO be in English.
- ASK-001 to ASK-008: the question for an AI SHALL CONTINUE TO say the same.

## Impact

`src/ui/i18n/index.ts`, `src/ui/main.tsx`, `src/ui/pages/Settings.tsx`, a small note beside `storage.json` in the Windows profile, `src/main/main.ts` and `preload.ts`, every place that keeps a finished text or sorts by one, the helper `showGerman` of the tests. No migration.

## Other spec updates

- `product/setup-and-settings.md`: the line "Language choice" leaves "Out of scope".
- `design/screens.md`: SCR-settings gets "Language" as its first box.
- `product/assumptions.md`: A-325, A-328, A-329.

## History

- 2027-01-01 opened and approved: part of the plan the boss accepted on 2026-12-27, and "just keep going and do all planned things you can do without questions" (boss, 2027-01-01)
- 2027-01-01 verified
