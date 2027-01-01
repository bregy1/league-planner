# An AI section of its own (later)

Asked for by the boss on 2027-01-01. After the release and after all other features, above all after the details of a match (GAME), because "Analyse this match" needs them. Nothing is specified or built yet.

## The wish, in the boss's words

- "I like to integrate AI more. We stick to the custom API key in settings, but add somewhere in Analysis an AI section. The AI section is a simple prompt connected to the custom API. What it can do is set up the whole context for questions, like the profile, analysis data etc."
- "Features like 'analyse this match with AI'. Or analyse this profile with AI or analyse this team with AI, and the thing we already have. Whenever clicked on that, a new tab opens with the AI section, with the prompt already filled in. Make a standardised data export which can be sent along, and create nice prompts for analysing certain parts."
- "The AI section is made similar to the Claude interface: a history of chats, just listed below each other with date, and it can be chatted directly."
- "Is there a smarter way for the context? Should we build a connector or something? Or is plain API just easier, since it just works? I think I like API key."

## Answered

- **The key stays** (ADR-0012). A connector would bring the data into the Claude app: the chat would live there and not here, and each friend would have to install it. It could come later beside it.
- **Context in two steps.** First one standard export for a player, a team, a match or a comparison, sent along with the first question. Then the AI may ask the app for more by itself, such as the matchups of a champion or the last games of a team. That needs fewer words per question than sending everything.

## Rules that already hold

- No name of a player, account or team leaves the app, and no number from OP.GG or Lolalytics (ASK, ADR-0012).
- The text is shown in full before it is sent, and nothing is sent without a click.
- Chats stay on this PC, like everything that is not shared.

## To decide before it is specified

- Whether a question of the AI to the app (second step) also needs a click, or is only listed in the chat.
- A limit for the cost of a chat, or only the cost shown beside it.
- What happens to the part "AI analysis" on Face-off: it stays there and opens the section, or moves into it.
- Where it stands in the sidebar: in both areas, or in the library.
