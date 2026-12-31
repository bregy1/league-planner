# CR-0053 The page comes back after a crash

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** After a crash of the page the window is not blank until the next start: the page is loaded again by itself.

## Why

A blank window in the middle of a draft, with 27 seconds for a pick, is the worst moment for a restart. Found while the crash log was tested (CR-0036).

## Regression guards

- SET-016: every crash of the page SHALL CONTINUE TO have a file of its own and be told once.
- MATCH-006: every step of a draft SHALL CONTINUE TO be stored at once, so nothing is lost with the page.

## Impact

`src/main/main.ts`, `src/main/log.ts`; tests in `tests/app/log.spec.ts` and `tests/logic/log.test.ts`.

## Other spec updates

None.

## History

- 2026-12-31 opened and approved: small addition by Claude, reported to the boss
- 2026-12-31 verified
