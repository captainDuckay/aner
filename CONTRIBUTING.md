# Contributing

## What fits

Aner stays free, private and personal. Changes that need an account, a server, a database, tracking or requests to other sites do not fit, however useful they are.

**Never commit a real family tree**, not even a piece of one in a test or a bug report. Files hold details of living people. Invent a small example instead, as the tests do.

## Working on it

```bash
npm install
npx playwright install chromium

npm start          # development server
npm test           # unit tests
npm run build
npm run e2e        # browser tests, run against the last build
npm run format
```

## How it is built

The GEDCOM records are the only truth. Everything else is worked out from them.

| Step                                                  | Where                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Bytes to text                                         | `encoding/`                                                                           |
| Text to records, and back                             | `gedcom/`                                                                             |
| Records to people and families                        | `family-tree/`                                                                        |
| Changes, as functions from records to new records     | `tree-editing/`                                                                       |
| History, undo and automatic storage                   | `tree-document/`, `tree-archive/`                                                     |
| Opening and saving files                              | `tree-import/`, `tree-export/`                                                        |
| Working out relations, lives, next steps and drawings | `kinship/`, `life-story/`, `next-steps/`, `tree-layout/`, `fan-layout/`, `lifelines/` |

These rules keep it that way:

- A change returns new records and leaves everything it does not understand alone. Saving a form without changing it must not change the file.
- Logic lives in pure functions in `functions.ts`, with tests next to it. Components only show things.
- Browser tests cover whole journeys. Everything smaller is a unit test.
- Icons come from `@captains-chest/material-symbols-rounded-icons`.

## Adding a free archive

Archives are listed by country in [`src/app/archives/constants.ts`](src/app/archives/constants.ts). An archive belongs there when anyone can use it for free and it holds original records or an index to them.

1. Find the country, or add one with the names people write for it in a place, in lower case.
2. Add the `name`, the `url` and one short sentence about what it `holds`.
3. Run `npm test`.
