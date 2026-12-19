# Design

Inbound is being redesigned screen by screen. The pictures here are the target; the tokens and building blocks that make them are in [`frontend/src/design`](../../frontend/src/design), and <http://localhost:3000/kit> shows every one of them.

| Screen | Picture | Today's page | Issue |
| --- | --- | --- | --- |
| Home | [home.png](home.png) | `/dashboard` | [#39](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/39) |
| Rounds and marks | [rounds-and-marks.png](rounds-and-marks.png) | `/season` | [#46](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/46) |
| Marking | [marking.png](marking.png) | `/assessment` | [#47](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/47) |
| Interviews | [interviews.png](interviews.png) | `/panels` | [#40](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/40) |
| Panel room | [panel-room.png](panel-room.png) | `/panel/:id` | [#41](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/41) |
| Phone call list and sign-in | [phone-and-sign-in.png](phone-and-sign-in.png) | `/information`, `/login` | [#42](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/42), [#20](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/20) |

Members and the team chat have no picture: redesign them with the building blocks and the rules below ([#43](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/43), [#44](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/44)).

The pictures are 2880 px wide, twice the 1440 px laptop screen they were drawn for. The phone picture is drawn at 390 px. Names and numbers in them are made up.

## Rules

- Take colours, sizes and radii from `src/design/tokens.js` or the theme, never as hex codes or pixel values in a component. If you need a value that isn't there, add it to the tokens and to `/kit` in the same pull request.
- Use the building blocks in `src/design/components.js` before restyling a MUI component in a screen.
- One accent colour, for main actions, links, focus and the page you're on. Green, amber and red mean a status (free or marked, waiting or over time, eliminated) and nothing else.
- Unmarked is its own state, shown with the dashed "Not marked" chip, never as 0.
- Cards have a 1 px border and no shadow. Only the floating selection bar has a shadow.
- Sentence case everywhere: "Rounds and marks", not "Rounds And Marks". Buttons say what they do ("Start marking"), and links say where they go ("Open marks grid"), never "Click here" or "View all".
- 13 px is the smallest text. Numbers use tabular figures, so columns line up.
- Every screen works in the dark theme and at 390 px wide.

## Font

The font is [Inter](https://rsms.me/inter/), under the SIL Open Font License. It comes from npm (`@fontsource/inter`, imported in `src/index.js`), so it works offline. Use only weights 400, 500 and 600, the ones that are loaded. The pictures above were drawn with a different font, so text in them is a little wider than in the app.
