# CR-0108 Face-off asks the own AI directly

- **Type:** change · **Status:** verified · **Opened:** 2027-01-02
- **Intent:** with an own AI connected, the part "AI analysis" is one button; copying the prompt is only the fallback.

## Why

The boss, 2027-01-02: "if AI is connected it directly asked without the user needing to copy prompt, we keep as fallback". It could be asked before, but the button stood between the prompt, "Copy prompt" and the field for an answer.

## Affected

- MODIFIED ASK-006 (CR-0057), ASK-008 (CR-0060).

## Regression guards

- ASK-008.S2: exactly the text that can be read SHALL CONTINUE TO be sent, once, and only on the click.
- ASK-001, ASK-003: without an own AI the part SHALL CONTINUE TO work by copy and paste.

## Impact

- `src/ui/ask/{Ask.tsx,ask.css}`, texts in both languages; tests: `ownAi.spec`, `ask.spec`.

## History

- 2027-01-02 opened and approved: the boss asked for it
- 2027-01-02 verified
