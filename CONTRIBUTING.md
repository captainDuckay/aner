# Contributing

## What fits

Aner stays free, private and personal. Changes that need an account, a server, a database, tracking or requests to other sites do not fit, however useful they are.

**Never commit a real family tree**, not even a piece of one in a test or a bug report. Files hold details of living people. Invent a small example instead, as the tests do.

## Working on it

```bash
pnpm install
pnpm exec playwright install chromium webkit

pnpm start         # development server
vp check --fix     # formatting, linting and types
vp test            # unit tests
pnpm build
pnpm e2e           # browser tests, run against the last build
```

## How it is built

The GEDCOM records are the only truth. Everything else is worked out from them.

[GLOSSARY.md](GLOSSARY.md) has the words to use for all of it, in the code and in the texts, and [docs/adr/](docs/adr/) tells why a few things are the way they are.

| Step                                                        | Where                                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Bytes to text                                               | `encoding/`                                                                           |
| Text to records, and back                                   | `gedcom/`                                                                             |
| Records to people and families                              | `family-tree/`                                                                        |
| Changes, as functions from records to new records           | `tree-editing/`                                                                       |
| History, undo and automatic storage                         | `tree-document/`, `tree-archive/`                                                     |
| When something was added, and the list of it                | `change-dates/`, `additions/`                                                         |
| Opening and saving files                                    | `tree-import/`, `tree-export/`, `tree-package/`, `zip/`                               |
| Everything in one file of our own, and back                 | `backup/`, `schema/`                                                                  |
| Photos, kept beside the tree under the name the records use | `photos/`, `photo-archive/`, `photo-editing/`, `photo-import/`                        |
| Copies of what a source said, kept with the reference       | `source-copies/`, `copy-highlights/`, `writing-lines/`, `copy-viewer/`, `pdf/`        |
| Working out relations, lives, next steps and drawings       | `kinship/`, `life-story/`, `next-steps/`, `tree-layout/`, `fan-layout/`, `lifelines/` |
| Finding places and drawing the map                          | `gazetteer/`, `family-places/`, `world-map/`                                          |
| Telling about the time and the places of a life             | `life-chapters/`, `place-history/`, `world-events/`, `place-links/`                   |

These rules keep it that way:

- A change returns new records and leaves everything it does not understand alone. Saving a form without changing it must not change the file.
- Logic lives in pure functions in `functions.ts`, with tests next to it. Components only show things.
- What a person can do by clicking, an agent can do through a tool. See [AI agents](#ai-agents).
- Browser tests cover whole journeys. Everything smaller is a unit test.
- Icons come from `@captains-chest/material-symbols-rounded-icons`.

## The pages

`pnpm build` makes finished HTML for every address outside the tree, so the text is there before any code runs.

- **The front page** (`home/`) is built ahead of time and becomes interactive when the code arrives. Parts that never change are marked `hydrate never` and need no code at all.
- **The pages to read** (`gedcom-viewer/`, `move-your-tree/` and the others in `reading/reading.routes.ts`) contain no code but the small script of the settings. Write them as components, but with plain links, because nothing else in them will run.
- **The guide** (`guide/`) gathers them. An article has one place in a section and one or more tags. To add one, write the component and put it in `guide/sections.ts`, where the next one in the section would look for it. The address, the menu, the list on `/guide/`, the pages of its tags, the contents of the page and the sitemap follow from that. Add it to `public/llms.txt` as well, and change `updated` when you change what it says.
- **A tag** (`tagDetails` in `guide/constants.ts`) is a word that people look for and that goes across the sections. It has a page of its own, so give it a title and a sentence. A test checks that at least two articles have it.
- **The personal page** (`why-i-made-aner/`) is a page to read with a studio layout of its own, using bespoke artwork in Aner’s four grandparent colours (`story-art/`).
- **The tree** lives behind `#` in the address. The part after `#` is never sent to the host.

`scripts/finish-site.ts` runs after the build. It puts the styles into the pages, allows exactly the inline scripts that are there in the content security policy, removes the code from the pages to read, saves what each page says in the other languages, and writes `sitemap.xml`.

`src/offline.js` keeps the site working without a connection. It saves every file first and only then answers for the site, so a first visit never waits for it. The finish script fills in the list of files.

Prefer what the browser already does over code: a native `popover`, `<dialog>`, `<details>`, `:has()` or an anchored position before a library. Load a part with `@defer` when it is not needed to see the tree.

## The examples

There are three families to look around in, listed in `tree-import/constants.ts`. Each is there to show something, and to be tried whenever you change how a tree is read or drawn.

- **Linden** is an ordinary family, small enough to know by heart. Most browser tests use it.
- **Ravnsmark** has 30,000 people on a few islands, where relatives marry each other again and again. It shows what is slow, and what goes wrong when one person is an ancestor in more than one way. The file would be 8 MB, so `large-example/` makes it up on the device instead, in a fraction of a second. It uses the same dice every time, so everyone gets the same people.
- **Skywalker** is a family from a story. It has everything families can have at once: a father who is not known, step, foster and adoptive parents, people with several names, and years that are not counted from ours. It also holds several families that are not connected, so it opens on the page where you choose who the tree starts from (`welcome/`, with the families found in `start-person/`). Star Wars belongs to Lucasfilm. The example says so, and holds only names, years and our own words, never pictures, logos or text from the films.

A tree opens in Both ways (`defaultView` in `tree-route/constants.ts`), because it is the only chart that shows something for everyone: a grandmother has no parents in most files, and a child has no children.

A year is a number and an `Era` (`dates/`). Show it with `describeYear`, and never compare it with the year today, the map or the events of the world when the era is not `common`.

A chart shows as many generations as `mostCards` allows, and the book as many as `mostPeople`. When cousins marry, the cards grow far faster than the people.

## Settings

The settings are one dialog (`settings/`), opened from the front page, the pages to read and the menu of a tree. The small script in `src/index.html` remembers what is chosen in `localStorage`, and shows it before anything is drawn. It is on every page, so keep it small.

To add a setting, add a `fieldset` with inputs named `aner-…` to `settings.html`, and its name to `readSettings` in that script.

## AI agents

In browsers with [WebMCP](https://developer.chrome.com/docs/ai/webmcp), an agent can use Aner through the tools in `agent-tools/`. `agents/` loads them only when the browser has WebMCP and the person has not turned agents off.

The goal is that someone can let their agent do all the work on the site, and export the GEDCOM file when it is done. So **every feature is built twice: once to click on, and once as a tool.** A change that lets a person do something new is not finished before an agent can do the same.

- Both call the same function in `tree-editing/` or its neighbours, so they cannot drift apart.
- Extend a tool that is there before you add one. An id makes the difference between adding and correcting, as in `saveEvent`.
- What the page shows about a person, `getPerson` tells, with an id for everything that can be corrected or removed.
- Add the tool to the journeys in `e2e/agents.spec.ts` and to `public/llms.txt`. A new form does not pass `vp check` before it has a tool in `toolPerForm`.

Some things stay with the person. A browser only lets them choose a file with a click of their own, so `askForFiles` shows them a button for it, and everything after the click works as if they had found the button themselves. Use the same button (`Notices.ask`) for anything else that needs a click. Choosing where to save a file, publishing a tree and deleting one have no tools, on purpose.

How the tools are made:

- What the tools answer is made in `agent-answers/` and `agent-comparison/`, and what they change is planned in `agent-changes/`. All are plain functions on the same records as the rest of the app.
- Keep descriptions under 500 characters and answers small. The agent reads all of it, every time.
- When something is wrong, throw an `AgentProblem` that says what to do instead. The agent only ever sees that text.
- When an answer cuts a text short, a change may not replace that text before the agent has read all of it. `checkWasReadInFull` guards this.
- Every change goes through `AgentLog`, so the person can see it and undo it. A service that changes the tree itself, such as `PhotoImport`, takes the function to edit with (`EditTree`).
- Do not add a tool that sends anything anywhere. The agent already passes on what it reads. `exportTree` only downloads to the person's own computer.

`e2e/agents.spec.ts` uses the tools the way an agent does. To try them yourself, start Chrome with `--enable-features=WebMCP`.

Chrome is still trying WebMCP out, and gives it only to sites that have signed up. The `origin-trial` token in `src/index.html` is for aner.app alone, and works until 25 May 2027. The one who signed up can renew it under [Chrome Origin Trials](https://developer.chrome.com/origintrials/). When it has run out, the tools are gone and everything else works as before.

## The logo

The sign is a table to sit at, and the outline of a dolmen. It is drawn on a grid of 12 by 10 in `logo/` and in `public/icon.svg`. The `.png` icons are made from that file: with its round corners at 192 and 512, and filling the whole square at 180 and in the maskable one, where the device cuts the corners.

## The film

The film on the front page is made from the app itself. `scripts/film/` is a page that opens the examples, moves a camera over them and says what to show at every moment, and `scripts/make-film.ts` takes one picture for each frame. Run it again when the app looks different, so the film never shows something that is not there.

```bash
pnpm build
node e2e/serve.mjs                                        # in another window
node scripts/make-film.ts                                 # for the front page
node scripts/make-film.ts --shape tall --output films     # 4:5, for posts
node scripts/make-film.ts --stills 0,12.5 --output looks  # a few moments, to look at
```

It needs `ffmpeg`, and takes about a minute. The words are in `scripts/film/words.ts` in every language, and the music is made by `scripts/film/make-music.ts`, so nobody else has a right to it. Raise the number in `filmFolder` (`film/constants.ts`) whenever the film changes after a release, and delete the old folder.

The film is only fetched when someone presses play, and in one piece: Safari does not play a file from a host that cannot send a part of it.

The recording in `highlight-a-source/` is made the same way, with an invented parish register, by `node scripts/make-highlight-clip.ts`, and the one in `highlighter-for-old-books/` by `node scripts/make-marking-clip.ts`. The pages to read have no code to fetch a film with, so it is a moving picture (AVIF) inside a `<details>`, which the browser fetches when it is opened.

## The map

`scripts/make-map.ts` fetches place names and coastlines, and writes two small files to `public/map/`. The browser fetches them the first time someone opens "Places", and keeps them. They hold every place for every tree, on purpose: asking for one country at a time would tell the host where a family is from.

- Places are found by name in `gazetteer/`. The county or the country after the name decides between places that are called the same. When it is not clear, Aner says that a name is not on the map, rather than guess.
- To add a kind of place, such as the parishes of your country, add a query to `parishQueries` and run the script.
- Browsers keep the files for a year. Raise the number in `mapFolder` (`world-map/constants.ts`) whenever they change after a release, and delete the old folder.

## The time and the place

"What was it like back then?" on the page about a person divides the life into chapters, one for each place (`life-chapters/`). A chapter has three kinds of history and a picture, and each is easy to add to.

- **Figures about a place** come from `scripts/make-history.ts`, which writes one file to `public/history/`. As with the map, it holds every place on purpose. The Danish parishes and towns are read by `scripts/trap.ts` from the scanned third edition of _Trap Danmark_ (1898–1906), which is in the public domain. Figures that do not add up are left out, and the page links to the printed page so everyone can check. The first railway stations are from Wikidata. Raise the number in `historyFolder` (`place-history/constants.ts`) whenever the file changes after a release, and delete the old folder.
- **What happened in the world** is a list of years, countries and Wikidata items in `world-events/constants.ts`, with a sentence for each in `src/translations/history/`. Choose what changed everyday life, write it for someone who has never heard of it, and check it against the article. Southern Jutland has the code `SJ`, because it was German from 1864 to 1920.
- **Links to see and read more** are listed by country in `place-links/functions.ts`. A link may hold the name of the place, its position and the years, and never anything about a person. The site has to be free and open to everyone, and to accept a search in the address.

- **The picture behind a chapter** is listed in `place-pictures/constants.ts`, with where it is from, how far around it speaks for (`reachKm`) or its countries, and its year. Aner takes the one that is closest in place and time. To add one, find a picture that is in the public domain or CC0, also the photograph of a painting, at [SMK Open](https://open.smk.dk) or [Wikimedia Commons](https://commons.wikimedia.org), add it to the list, write its title in `src/translations/pictures/`, and run `node scripts/make-pictures.ts`, which needs `ffmpeg`. Leave out `by` when nobody knows the photographer, and use `trim` to cut off a frame. It packs all of them into one file in `public/scenes/` for phones and one for larger screens, because fetching a single picture would tell the host where a family is from. A blurred preview of each, 16 pixels wide, comes with the code (`previews.json`) and shows until the file has arrived. Choose a scan that is at least 2,560 pixels wide when there is one. Commons asks to wait after many downloads, and running the script again goes on from where it stopped. Raise the number in `pictureFolder` when the files change after a release, and delete the old folder.

The page `back-then/` tells visitors how all of this works and where it comes from, so change it along with the sources. A test checks that it names every site the links lead to.

Data can only be shipped with Aner when its licence allows it. That is why the censuses of Link-Lives and the figures of A Vision of Britain are not here.

## Versions of GEDCOM

Most programs write version 5.5.1, and some write 7.0. Aner reads both, and saves a file in the version it came in, so the program it came from can read it again. A new tree gets 5.5.1, because every program can open that.

- Inside Aner, write a record with the words of 5.5.1: `TYPE married`, `RELA Godparent`, `DATE (at harvest)`. `gedcom-versions/` turns them into what the version of the file asks for when it is saved, in both directions. That also covers what is taken from a file of the other version.
- How sure it is that a child belongs to its parents is `STAT` under `FAMC`, which means both parents at once, with the reason in a `NOTE`. Parents that are `disproven` are left out of `childIds` and `parentFamilyIds`, so no chart or relation has to think of them. Anything that guards private people has to look at `disprovedChildIds` and `disprovedFamilyIds` too.
- Read both forms. `dateOf` reads a date, also one that is told in words.
- "Download a copy as GEDCOM 7" changes the shape of an older file as well, such as photos and shared notes (`gedcom-upgrade/`). What version 7 has no place for becomes an extension: a tag that starts with `_`. There is no way back to 5.5.1, because the older version cannot hold everything.
- Whatever Aner does not know stays in the file. Never drop a line because it looks wrong.

## Backups

A backup is a file of our own, `.aner`, with one or more whole trees in it. [This is why](docs/adr/0004-a-backup-wraps-gedcom.md) it is a zip file around GEDCOM. People keep these files for years, so **a backup that could be opened once can always be opened**.

```
aner.json                     the version, and what each tree and photo is called
README.txt                    for someone who finds the file when Aner is gone
trees/1/tree.ged              the family, as it is stored
trees/1/photos/wedding.jpg    its photos, recordings and documents
```

`aner.json` has to follow the schema of its version, such as `backup/version-1.ts`. The type `BackupManifest` is worked out from the newest schema, so the code cannot drift away from it. `bringUpToDate` takes an older file one version forward at a time, and compares it with the schema after every step.

What the family looks like in GEDCOM is not part of this. A tree can also come from a browser or a `.ged` file that is just as old, so read every form Aner ever wrote there, as everywhere else.

To change the format:

1. Never touch a schema that is released, not even to add something. Write `version-2.ts` beside it, and let `BackupManifest` follow that one.
2. Add it to the end of `backupFormats` with an `upgrade`. It gets the contents of a file in the version before and returns them in the new one. It can change `aner.json` and every file in the backup.
3. Write the new version in `packBackup`.
4. Put a file made by the new version and its schema in `backup/released/`, with the trees from `testing.ts`. Keep the old ones. The tests do not pass without them.

`format` and `version` stay at the top of `aner.json` forever. They are how an older Aner knows that a file is too new for it, and says so instead of losing something.

To keep backups small without altering the copies stored in the browser, `packBackup` deflates compressible attachments (such as PDFs) and packs large still raster photos into full-resolution AVIF via the lazy worker pool in `photo-packing/` whenever that saves at least 10%. `aner.json` keeps the original `file` key and records the `.avif` `path` and `image/avif` `type`, so version 1 opens them unchanged. An optional `packed.json` sidecar maps each packed archive `path` to its original `{ checksum, size }` identity so tree comparisons and linked-file reloads still recognize packed copies as the same picture without changing the version 1 schema.

## Copies of sources

A copy is an `OBJE` under the reference (`SOUR`) it proves, as both versions of GEDCOM allow, so other programs find it too. The file is kept like a photo. Aner never fetches the page itself: that would be a request to another site, and most archives would not answer it.

- References with the same source, the same words and the same address on the web are to the same page. They get a copy together and lose it together (`findSameReferences`). Without an address nothing is shared, because "Birth certificate" can be said about anyone.
- Copies are left out when a tree is published, unless the owner chooses otherwise.
- The same file is only kept once, however many references it proves. `PhotoImport` compares a new copy with the ones that are here.
- A highlight is a line under the link to the copy, `_ANERHIGHLIGHT`, and [this is why](docs/adr/0005-a-highlight-is-a-line-in-the-tree.md). It is in people's files, so never change what a written line means. `readHighlight` leaves alone what it does not know.
- An underline finds its own place (`writing-lines/`). It looks for where the ink of the letters stops, close to where the hand drew, and reads no words. What it finds is saved as points that can be moved, and it never changes a line that is already there. When there is no clear writing, the line stays where it was drawn, only without the shaking.
- The writing lies on top of an underline. `drawRoom` makes one picture of the page that is empty at the ink and close to it, and every underline on the page has it as its mask. It is made from what the browser already shows, and is never saved.
- A highlighter is found the same way (`coverWriting`), from a stroke through the middle of the letters. It is as thick as they are tall, and its thickness is saved with it. It is multiplied with the page, so the ink stays dark. Paper that is grey is made brighter below it (`findLight`), or the yellow would be muddy.
- The agent tool says which shape fits what (`whenToUseShapes`). Agents give exact places, and nothing moves their lines to the writing. Change it in `public/llms.txt` as well.
- "Transparency" in the details is only for looking under the highlights. It belongs to the open viewer, so it is not in the file and not on the highlight.

PDF documents are shown with [PDF.js](https://mozilla.github.io/pdf.js/). It is as large as the rest of Aner, so the build puts it in `pdf/` as it is, and the browser fetches it the first time somebody opens a document. It reads only the parts of the file that the page needs. Nothing else may import `pdfjs-dist`, except for its types and its version.

## Latest additions

The file remembers when something was added, so nothing has to be stored beside it. `TreeDocument.edit` compares the records before and after every change, and `change-dates/` puts the day on what is new:

- `_ANERADDED` or `_ANERCORRECTED` under the fact, the source, the copy of it, the note or the photo itself, or under a new person. The day follows the fact: it goes when the fact goes, and when publishing leaves the fact out.
- `CHAN`, which every program knows, on the person, the family or the source.

Never write down what something said before, or what was removed. The file can be published, and it may have been removed for a reason. What a program keeps for itself, such as which photo is shown first, belongs in `bookkeepingTags`, so it does not count as news. Compare facts with `tellTheSame`, which does not look at the days.

## Languages

Every page has one address, whatever the language. The language is the one chosen in the settings, or else the first one the browser asks for that Aner has.

The pages are built in English. What they say in another language is saved beside them, such as `pages/da/free-archives-1a2b3c4d.txt`, and the script in `src/index.html` puts it into the page before it is shown. If it cannot be fetched, the page is shown in English.

Every text lives in one file for each language: [`src/translations/en.json`](src/translations/en.json) and [`src/translations/da.json`](src/translations/da.json). The `Translator` service loads the one that is needed, and changes the language on the spot.

- In a template: `{{ 'treeMenu.rename' | translate }}`. In code: `translate('treeMenu.rename')`. Call it inside a function or a `computed`, never in a constant, so the text follows the language.
- A text with something to fill in has the name in braces: `"Photo of {person}"`.
- A text that counts has two forms, `one` and `other`, and takes a `count`.
- A text with a link or marked words has the marks in it, `"Read <link>how</link>."`, and is shown with `app-phrase`.
- A misspelt name does not compile, and a test checks that all languages have the same texts.

To add a language:

1. Copy `en.json` to a file named with the language code, such as `de.json`, and translate it.
2. Add the code to `Language` in `src/app/language/types.ts`. The compiler then points to every list that needs the language, including the words for relatives in `kinship-words/`.
3. Add it to the list in the script in `src/index.html`, which chooses the language before anything is drawn.
4. Translate the example families in `public/examples/` and the words in `large-example/constants.ts`. A test checks that they are the same families.
5. Add it to `scripts/take-pictures.ts`, and run that script while `node e2e/serve.mjs` serves the built site. It takes every picture in the pages and in the README. Add the words of the film to `scripts/film/words.ts`, and make it again (see The film).
6. Translate the blank charts in `scripts/templates/`, name their files in `src/app/family-tree-template/constants.ts`, and run `node scripts/make-templates.ts`.

The pages in the new language are then built, and the language can be chosen in the settings.

## Publishing a family tree

The owner runs the website, and Aner hosts nothing. "Publish as a website" makes one of two files in the browser. `family.zip` has only the family, and the owner gives it to a Docker image that has the viewer in it, so the two can be updated without each other. `website.zip` has the viewer too, ready for Cloudflare or another host that only takes finished files.

- **`publishing/`** decides who is private and makes the public copy of the tree. It is the only thing between the living and the open internet. When in doubt it hides, and any change to it needs a test. Private people are left out, or kept as an empty "Private person" where they hold the family together. "Download without private people" and the family book use the same filter through `leaveOutPrivate`, and keep everyone's place. Who may be alive comes from `living/`, which birthdays, next steps and agents use too.
- **`site-package/`** draws the photos again without what the camera wrote in them, and puts the tree and the photos in the file. The preview shows the same, so what the owner approves is what the public gets.
- **`person-pages/`** writes a finished page for each person when the owner lets search engines in. They are made for whoever finds one in a search, and are written from the public copy only. The style is `viewer-image/people.css`, so it follows the image.
- **The viewer** (`viewer/`, `src/viewer.ts`) is a second Angular project that shows the tree with the same components as Aner. `pnpm build` builds both and puts the viewer in `dist/aner/browser/viewer`, where it shows the preview. With `pnpm start` there is no viewer, so try publishing on a finished build.
- **The image** (`viewer-image/`) is a small web server with the viewer. When it starts, `prepare.sh` unpacks the file, or fetches it from `TREE_URL`, and writes the name of the family and the address of the site into the pages. It refuses everything that is not made by Aner, because an ordinary GEDCOM file can tell about the living. Raise `siteFormat` in `published-site/constants.ts` and `known_format` in `prepare.sh` together, and only when an older viewer cannot read the file.
- **`finished-site/`** does in the browser what `prepare.sh` and `site.conf` do in the image: it writes the name and the address in the front page, the headers, `robots.txt` and the sitemap. Change both together. The files of the viewer come from `viewer/files.json`, which `scripts/finish-site.ts` makes. Cloudflare takes 1,000 files when they are dropped in its dashboard, and no file above 25 MiB.
- A component that can change the tree asks `Editor.canEdit` first. The viewer turns it off through `allowsEditing` in `editor/constants.ts`.

`node scripts/check-image.ts` builds the image and tries it. It needs Docker and a finished build. A release sends the image to `ghcr.io/captainduckay/aner-viewer`.

## Publishing aner.app

Publish a release on GitHub, with a tag such as `v0.2.0` on a commit in `main`. The [Publish workflow](.github/workflows/publish.yml) does the rest:

1. It checks and builds that commit.
2. It sends that same build to Cloudflare.
3. It waits until every file has reached Cloudflare's servers, and runs the browser tests against the live site.
4. It sends the image with the viewer to GitHub's registry.
5. It tells search engines which pages have new words, through [IndexNow](https://www.indexnow.org). The key in `public/` is meant to be public; it shows that the site is ours.

To go back to an earlier version, run the workflow of that release again.

The address is set in `cloudflare.config.ts` and the headers in `public/_headers`. The workflow signs in with two secrets in the `production` environment, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, which only tags that start with `v` can use. Four settings live only in Cloudflare:

- `http` goes to `https` (Always Use HTTPS).
- `www.aner.app` goes to `aner.app` (a redirect rule). Trees are stored per address, so there must only be one.
- Web Analytics is off (a configuration rule). Otherwise Cloudflare adds a script to every page for visitors outside the EU.
- Network Error Logging is off, so browsers do not report failed visits to Cloudflare.

The files with a code in their name are kept for a minute only, although they never change. Cloudflare sends a missing file with the same headers as one it has, so a visitor who came while a release was on its way would otherwise keep the "not found" for a year. The service worker keeps the files after the first visit.

Never publish a second address with the same site, such as `workers.dev`, for the same reason.

## Updating packages

[Dependabot](.github/dependabot.yml) looks for new versions every week, and waits until a version is seven days old. Security fixes do not wait.

- **Minor and patch versions** come in one pull request. When Check is green, the [Release updates workflow](.github/workflows/release-updates.yml) merges it and publishes the next patch version, such as `v0.2.1`. That release holds everything on `main`, so do not leave work there that is not ready for visitors. If publishing fails, an issue is opened.
- **Major versions** and new versions of the GitHub actions wait for someone to merge them.
- **Vite+** is updated by hand, because `vite` and `vite-plus` in `pnpm-workspace.yaml` have to be a pair that belongs together.
- **TypeScript** and `@types/node` get only the versions that Angular and our Node.js can use. Raise them by hand along with those.

## Adding a free archive

Archives are listed by country in [`src/app/archives/constants.ts`](src/app/archives/constants.ts). An archive belongs there when anyone can use it for free and it holds original records or an index to them.

1. Find the country, or add one with the names people write for it in a place, in lower case.
2. Add the `name`, the `url` and one short sentence about what it `holds`.
3. Run `vp test`.
