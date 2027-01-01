# A highlight is a line in the tree, not a mark in the document

A source can be a PDF of 465 pages where a few lines on page 205 are what proves something. So a reference can have highlights: boxes or circles on a page of the copy that is kept with it. Each one is a single line under the link to the copy, and the document itself is never changed:

```
2 SOUR @S1@
3 OBJE
4 FILE documents/Register.pdf
4 _ANERHIGHLIGHT page=205&xywh=percent:12.1,30.4,40,8.5
```

The words are those of [Media Fragments](https://www.w3.org/TR/media-frags/), and `page` is how a link leads to a page in a PDF, so the line can be understood without Aner. A circle has `&shape=circle` at the end. A highlight without a page is on the first one, or on a picture.

An underline and an arrow are points instead, because writing in an old book is rarely straight. An underline is a smooth curve through all of its points. An arrow goes from the first point to the second, which is the place it points at:

```
4 _ANERHIGHLIGHT page=205&points=percent:12.1,31,30.5,30.2,48.9,30.6&shape=underline
4 _ANERHIGHLIGHT page=205&points=percent:70,40,52.3,31.5&shape=arrow
```

A highlighter goes through the middle of the writing, and also has a thickness. Like the height of a box, it is percent of the height of the page:

```
4 _ANERHIGHLIGHT page=205&points=percent:12.1,30,30.5,29.2,48.9,29.6&shape=highlighter&thickness=2.4
```

It has no colour, because there is only one. If there are more one day, the line gets a colour only when it is another one, so the lines from before keep their meaning.

It is under the reference and not with the file, because one book can prove many things on many pages. The book itself is then only kept once.

## Considered Options

- **Drawing in the PDF or the picture.** Rejected because it changes what the source said, takes a whole new copy of the file for every highlight, and cannot be undone.
- **Cutting the part out as a picture.** Rejected because the rest of the page is what makes it a proof, and because it takes far more room than 50 letters.
- **`CROP`, which GEDCOM 7 has.** Rejected because it counts in pixels and has no page, which says nothing about a PDF, and because other programs then show only that part.
- **`xywh` for a line as well, with the points after it.** Media Fragments has no lines, and a box around one would let other programs find it. Rejected because the same place would be written twice, and the two could say different things.
- **Keeping only the ends of an underline, and finding the writing again each time.** Rejected because it would move when the way of finding it changes, and nobody could correct it.
- **Pixels instead of percent.** Rejected because a page in a PDF has none, and because published photos are made smaller.

## Consequences

- Undo, backups, GEDCOM 7 and everything else that follows the tree works for highlights without knowing about them.
- Other programs may drop the line. The copy and the reference are then still there.
- If someone replaces the file with another scan, the highlight is where it was, and can be wrong.
- A line with anything else in it, such as another shape, was written by a newer version. It is not shown, and it is never changed or removed.
- A highlight is no news about the family, so it does not count as an addition or a correction.
