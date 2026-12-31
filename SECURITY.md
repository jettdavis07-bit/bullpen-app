# Security

Please [report a weakness privately](https://github.com/jettdavis07-bit/bullpen/security/advisories/new) and not in a public issue. Say what you did, what happened, and what somebody could do with it. Fixes go into `main`, which is the only version there is.

What helps to know:

- Bullpen has no server and no accounts. What a person does is kept in their browser, or in their own Claude account when the page runs there.
- The app makes no network calls. The page loads its typefaces from Google Fonts.
- Text from an AI model, from storage or from an imported list is always shown as text and never as HTML, and only `https` addresses become links. A way around that is a weakness worth reporting.
