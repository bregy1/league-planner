# CR-0033 Reality check for the ticked accounts

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The reality check is worked out for every account on its own, and the page shows the ticked accounts together and says which they are.

## Why

The boss, 2026-12-31: "In the reality check section it is not clear if it is data of ALL accounts or just the one selected. So basically we still apply the logic, it calculates always for all but we can still see the data for a single account. So calculate each and merge all selected basically."

## What changes

1. The click still works everything out for all own accounts, but the numbers are kept for each account.
2. The page adds up the accounts that are ticked in the sidebar, as every other page of the area Solo does, and follows a tick at once without a new click.
3. The page names the accounts its numbers are from.

## Affected

- **IDs:** MODIFIED REAL-001, REAL-002, REAL-004
- **Screens:** SCR-reality

## Regression guards

- REAL-002.S3: a game of two own accounts SHALL CONTINUE TO count its time once.
- REAL-003.S2: the sentences SHALL CONTINUE TO stay the same until the next click, as long as the ticks stay.
- REAL-001.S5: every other page SHALL CONTINUE TO be usable while it is worked out.
- NFR-PERF-001: the page SHALL CONTINUE TO open in 200 ms.

## Risks

- A result that was kept before this change is not split by account. It is dropped, and the page offers the button again (A-156).

## Other spec updates

- `product/assumptions.md`: A-156.

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
