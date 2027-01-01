# Aner

A family tree that stays with you. Open the GEDCOM file you already have, or start with yourself. It runs in the browser, with no account and no server behind it.

_Aner_ is Danish for ancestors.

**Use it at [aner.app](https://aner.app).**

![The tree of an invented family, with ancestors above and descendants below](docs/tree.png)

## What it is for

Family tree services keep your tree on their servers, compare it with everyone else's, and charge you to see the result. Aner does none of that. It is about your own journey: what you know, what you can find out next, and the lives you put together on the way.

- **Your file stays yours.** Everything happens in your browser. The site makes no requests to other servers, and its content security policy forbids them.
- **The host never sees your tree.** aner.app is served by Cloudflare, which can see that you visited, as any web host can. Your family is not part of what is sent.
- **Only an AI agent you ask can pass it on.** If you use an agent in your browser, what it reads goes to the company behind it. Aner tells you when that happens, and agents can be turned off under Settings.
- **Nobody is matched with anybody.** There are no accounts, no shared database and no tracking. You can compare your tree with a file you have been given, and that happens in your browser too.
- **You can always leave.** The GEDCOM file is the tree. Details that Aner does not show are kept and written back.
- **Free, for good.** MIT licensed, with no paid version.

## What it does

- **Tree views:** ancestors, descendants, both ways, and a fan. Zoom, pinch, fold branches in and out, and print on one sheet with empty boxes for the people you are missing.
- **Timeline:** see who was alive at the same time.
- **Map:** where everyone was born, married and lived, in the colour of the line they belong to. Choose a person to see their way from place to place. The map is drawn on your device, so no map service learns where your family is from.
- **Life story:** each person's life in order, with what happened in the family around them, and the source behind each event.
- **The time and the place:** read a life through the places it was lived in. For Danish parishes and towns: how many lived there and what from, when the railway came, and whether there was a school, an inn or a dairy. For ten countries: what happened while they were alive, and how old they were. And straight to old maps, newspapers from those years and pictures of the place. The links tell those sites where the place is and sometimes the years, and never who you are looking for. [How it works, and where it comes from](https://aner.app/what-was-it-like-back-then/).
- **How you are related:** from a cousin or a great-aunt up to the ancestors you share and down again, with what each person on the way is to you. Or how any two people in the tree are related, by blood or through a marriage.
- **Adoption, foster and step families:** say how a child belongs to each parent. The tree shows it with a dashed line, the life story puts it into words, and birth parents and adoptive parents can both be there.
- **Every name a person had:** a maiden name, a married name, a name taken after emigrating, or one in your own words. A change of name can be an event with a date. Searching for any of them finds the person.
- **Godparents and witnesses:** add the people who stood by, such as the godparents at a baptism. They are often relatives, and lead you further. Each of them gets a page, with the godchild on it.
- **Pictures:** save any chart as a picture for the family chat, or print it. It is drawn on your own device.
- **Family book:** every ancestor's life and sources, generation by generation, with a fan on the cover and an index of names. Or everyone who descends from a couple, numbered the way genealogists do it, for the next family reunion. Print it or save it as a PDF.
- **Next steps:** how far each generation is, what looks wrong, which parents are missing, and where to look in free archives. A name can tell what the father was called: Karen Jensdatter was the daughter of a Jens.
- **Research log:** write down where you have looked, also when you found nothing, so you never go through the same church book twice. It is kept with the person and saved in the file, where other programs show it as a note.
- **Photos:** add them to a person, write who is in them, and see them in the tree. Voice recordings and PDF documents can be kept with a person too, and recordings play on the page. Saving puts the tree and all of it in one file, a `.gdz` (GEDZIP) for GEDCOM 7 and otherwise a `.zip`.
- **Comparing:** open a file someone in the family sent you beside your own tree. See which people and details it has that you lack, where the two disagree, and take over what you believe, with the sources behind it.
- **Editing:** add relatives straight from the tree, type dates the way you say them ("about 1845", "12. marts 1845"), undo everything.
- **The family in numbers:** how long people lived, the longest marriage, the most common names. Birthdays and round anniversaries in the coming month are shown next to your next steps, and the birthdays of the living can be put in your own calendar.
- **Sources:** every source in one list, with everything it tells about the family. Correct a name once, merge copies and remove the ones nothing uses.
- **Copies of sources:** a page on the web can disappear. Keep a PDF or a picture of it with the reference, saved in the same file as the tree, and see which references have nothing but a link. Look at it in Aner, and draw a box or a circle around the lines that matter: a book of 465 pages then opens on page 205, right where they are.
- **Latest additions:** what was added or corrected, day by day. The dates are kept in your own file, and a published tree shows the family what is new since they last looked.
- **Sharing:** download the whole tree, or a copy without details about living people. Files are saved in the version of GEDCOM they came in, and a copy can be made as GEDCOM 7 for newer programs. On an iPhone, iPad or Mac, Safari can also send it on to another device or person.
- **Backup:** put one tree or all of them in one file, with every photo, name and date. Open it again on any device, also years later: a newer Aner always reads the files of an older one, and never replaces a tree you have. It is an ordinary zip file with GEDCOM in it, so the family is not lost even if Aner is.
- **Publishing:** make a website of the tree without anyone who may be alive or died recently. You see who is hidden and look at a preview first, choose whether search engines may find it, and put it on Cloudflare or run it yourself with Docker. [This is how](https://aner.app/publish-your-tree/).
- **AI agents:** in browsers with [WebMCP](https://developer.chrome.com/docs/ai/webmcp), an agent can work in your tree with you: find people, explain how they are related, look for what is missing, write down facts with their sources, add photos and documents, take what is new from another tree, tidy up, and download the finished GEDCOM file. You see everything it changes, and can undo it.
- **English and Danish:** Aner follows the language of your browser. Change it under Settings, without losing your place. Dates, relations (_morfar_, _farmor_) and the life stories follow along.
- **Merge:** finds people who are in the tree twice, shows them side by side, and makes them one person without losing anything known about either.
- **Offline:** after the first visit it works without a connection. Install it from Chrome or Edge on a computer, and `.ged` and `.aner` files open in it with a double click.
- **For everyone:** works with the keyboard alone, at 400% zoom and in high contrast, and every part has a name a screen reader can read. Every change is checked with [axe](https://github.com/dequelabs/axe-core).
- **Quick:** the front page is finished HTML, and a file with 30,000 people opens in about a second on a laptop. One with 200,000 takes six.
- **Files from any program:** tried on 154 public files, from Family Tree Maker and PAF in the 1990s to Gramps and MyHeritage today, with every fact still there after saving. Old letters, dates from the French Revolution and the Hebrew calendar are read too.

![A fan chart with seven generations](docs/fan.png)
![A map of where the family lived](docs/places.png)
![A person's life story](docs/life-story.png)
![The years a person lived in Varde, with how many lived in the town and what they lived from](docs/time-and-place.png)
![The first page of a family book](docs/family-book.png)
![Next steps, with progress for each generation](docs/next-steps.png)

The family in the pictures is invented. You can open it from the front page.

## Where your tree is kept

Aner stores the tree in the browser while you work. **Browsers can clear what they store**, and Safari does so after seven days without a visit, so save the file when you are done, or download a backup of all your trees from the front page. The header shows when there are changes that are only in the browser.

In Chrome and Edge, Aner saves straight into the file you opened. If another program changes that file, Aner picks up the new version, and asks first if you have changes of your own. In other browsers you download the file instead.

## Run it yourself

You need Node.js 24 or newer.

```bash
pnpm install
pnpm start       # http://localhost:4200
```

`pnpm build` puts the finished site in `dist/aner/browser`. It is plain files with relative links, so it can be served from any static host or folder. The host must use HTTPS for offline use and saving to work.

## Helping

See [CONTRIBUTING.md](CONTRIBUTING.md). Adding a free archive for your country, or translating Aner to your language, is a good first change.

## Licence

[MIT](LICENSE)

The map is made from open data: place names from [GeoNames](https://www.geonames.org) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [Wikidata](https://www.wikidata.org) (CC0), and coastlines and borders from [Natural Earth](https://www.naturalearthdata.com) (public domain). The pictures behind the chapters of a life are in the public domain, CC0 or without known restrictions, from [the National Gallery of Denmark](https://open.smk.dk) and [Wikimedia Commons](https://commons.wikimedia.org).
