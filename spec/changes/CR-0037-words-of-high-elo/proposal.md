# CR-0037 Words of high elo

- **Type:** change · **Status:** verified · **Opened:** 2026-12-31
- **Intent:** The texts about the game speak like the people who use the app.

## Why

The boss, 2026-12-31: "The texts, and also texts in general, can be written for high elo players, so diamond and plus, for whom this tool is made. So use proper jargon, the proper words. Describe in clear and short terms, people using the tool understand the game to a good degree." And: "The Solo overview can be renamed profile, or something like that."

## What changes

1. 214 English and 239 German texts about the game are reworded by the rule "Written for diamond and above" in `design/direction.md`: the call first, the reason short, no explained basics. None says more than before.
2. German names things as players do: Top, Jungle, Mid, Bot, Support, and Winrate, Vision, Flex and Mastery instead of Siegquote, Sicht, Flexibel and Meisterschaft.
3. What a team brings has the names of the champion labels: Engage, Frontline, Pick threat, Long range, Splitpush, Peel. The filters say "Blindable" and "Counter picks", the marks "OTPs".
4. The first page of the area Solo is called "Profile", because it is the page that opens for every other player as well.
5. The symbol of the jungle is the one of the League client (the boss, 2026-12-31: "for the jungle icon, please use the same one as Riot does").

## Out of scope

- Setup, settings, accounts, loading, errors: they stay in plain words.

## Affected

- **IDs:** none, the behaviour stays as it is
- **Screens:** SCR-overview gets the name "Profile"

## Regression guards

- NFR-INTL-001: both languages SHALL CONTINUE TO have the same texts with the same placeholders.
- SET-013: the pages SHALL CONTINUE TO fit into 960 x 600.

## Impact

`src/ui/i18n`, tests that hold a text literally. Found by comparing the old texts with the tests; a text inside an unusual pattern shows when the tests run.

## Other spec updates

- `design/tokens.md`: the symbol of the jungle.
- `design/screens.md`: name of SCR-overview. `product/features.md`, `product/overview-and-graphs.md`: "Overview" stays as the name of the area STAT, the page is "Profile".

## History

- 2026-12-31 opened; the request of the boss is the approval
- 2026-12-31 verified
