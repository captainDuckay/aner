# A backup wraps GEDCOM instead of replacing it

Aner has a file format of its own, `.aner`, so a tree can be put away and come back whole years later. It is a zip file, and `aner.json` in it says which version of the format it is, and what every tree and every photo in it is called. The family itself is still GEDCOM, in the version the tree has, because the GEDCOM records are the only truth in Aner and already hold everything Aner can do. Anyone can rename the file to `.zip` and have a family tree that other programs open, also if Aner is gone.

The version belongs to the whole file. Opening an older one takes it through one step for each version since, so a step only has to know the version before it.

## Considered Options

- **A new format for the family too**, such as JSON with people and events. Rejected because it would have to copy everything GEDCOM can say, lose what Aner does not understand, and leave people with a file only Aner can read.
- **Only GEDCOM with photos**, as `.zip` and `.gdz`. It is still what other programs get, but it has no room for the name of the tree, its dates, more than one tree, or what a photo was called before it got a place in the file.
- **Opening a newer file as well as possible.** Rejected because saving into it again would drop what the older Aner did not know. Aner is a website, so a newer one is always at hand.

## Consequences

- Every version that was ever released has to open forever. One real file of each is in `src/app/backup/released/`, and a test opens them all.
- Opening a backup never replaces a tree. If the one here has changed since, the older one is put beside it.
- A backup has everything about the living in it. It is never what is published.
- The settings are not in it, because they belong to the browser and not to the family.
- An `.aner` file can hold 4 GB, like every other file Aner writes.
- Compressible attachments (such as PDFs) are deflated in the zip, and large still raster photos are packed into full-resolution AVIF inside the backup when that saves at least 10%. `tree.ged` and `aner.json` keep each photo's original `file` name while `aner.json` maps it to its `.avif` archive `path` and `image/avif` type, and an optional `packed.json` sidecar records each packed photo's original checksum and size so comparisons and linked-file reloads recognize it without altering the version 1 schema. Originals in browser storage stay untouched (including when reloading a linked `.aner` file).
