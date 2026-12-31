# The GEDCOM file remembers what was added

People want to follow what is new in a tree, but Aner stores nothing beside the file. So the day something was added or corrected is written on the fact itself, in the owner's own GEDCOM file, and the list of latest additions is worked out from those days. The day follows its fact: undo takes it back, and when publishing leaves the fact out, the day goes with it.

## Considered Options

- **A full history of revisions**, with old values and what was removed. Rejected because the file would grow, and could publish something that had been corrected or removed for a reason.
- **Comparing with the version published before.** Rejected because the owner would have to keep the old file and open it every time.

## Consequences

- Other programs may drop the days. That history is then gone, and the family is untouched.
- Changes made to the file outside Aner are not listed as additions. Where the other program wrote when someone was last changed, only that shows.
