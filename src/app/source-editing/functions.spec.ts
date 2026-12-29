import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import {
  countRepeatedSources,
  findTwins,
  joinRepeatedSources,
  readSourceDraft,
  removeUnusedSources,
  saveSource,
} from './functions';

const read = (sources: string) =>
  parseRecords(`0 HEAD
0 @I1@ INDI
1 NAME Anna /Holm/
1 BIRT
2 SOUR @S1@
3 PAGE p. 12
2 SOUR @S2@
3 PAGE p. 12
1 DEAT
2 SOUR @S2@
3 PAGE p. 80
${sources}
0 TRLR`);

const records = read(`0 @S1@ SOUR
1 TITL Church book, Ribe
1 AUTH Parish of Ribe
0 @S2@ SOUR
1 TITL Churchbook Ribe
1 PUBL National Archives
1 NOTE Scanned in 2010
0 @S3@ SOUR
1 TITL Old map`);

describe('saveSource', () => {
  it('corrects the source in one place, and leaves the rest of it alone', () => {
    const draft = { ...readSourceDraft(records, 'S2'), title: ' Church book ' };
    expect(writeGedcom(saveSource(records, 'S2', draft))).toBe(
      writeGedcom(records).replace('Churchbook Ribe', 'Church book'),
    );
  });

  it('makes two sources one when they get the same name', () => {
    const draft = { ...readSourceDraft(records, 'S2'), title: 'church book, Ribe' };
    expect(findTwins(records, 'S2', draft).map(({ id }) => id)).toEqual(['S1']);
    const text = writeGedcom(saveSource(records, 'S2', draft));
    expect(text).not.toContain('S1');
    expect(text).toContain('1 AUTH Parish of Ribe');
    expect(text).toContain('1 NOTE Scanned in 2010');
    expect(text.match(/2 SOUR @S2@/g)).toHaveLength(2);
  });

  it('keeps two sources apart when they say different things', () => {
    const draft = { title: 'Church book, Ribe', author: 'Parish of Varde', publisher: '' };
    expect(findTwins(records, 'S2', draft)).toEqual([]);
    expect(writeGedcom(saveSource(records, 'S2', draft))).toContain('0 @S1@ SOUR');
  });
});

describe('joinRepeatedSources', () => {
  it('merges only copies with the same details', () => {
    const repeated = read(`0 @S1@ SOUR
1 TITL Census
0 @S2@ SOUR
1 TITL Census
1 REFN 7
0 @S3@ SOUR
1 TITL Census
1 PUBL National Archives`);
    expect(countRepeatedSources(repeated)).toBe(1);
    const joined = joinRepeatedSources(repeated);
    expect(countRepeatedSources(joined)).toBe(0);
    const text = writeGedcom(joined);
    expect(text).toContain('0 @S1@ SOUR\n1 TITL Census\n1 REFN 7\n0 @S3@ SOUR');
    expect(text).toContain('1 DEAT\n2 SOUR @S1@\n3 PAGE p. 80');
  });

  it('leaves sources without a name alone', () => {
    expect(countRepeatedSources(read('0 @S1@ SOUR\n0 @S2@ SOUR'))).toBe(0);
  });
});

describe('removeUnusedSources', () => {
  it('removes only what nothing points to', () => {
    const text = writeGedcom(removeUnusedSources(records));
    expect(text).not.toContain('S3');
    expect(text).toContain('0 @S1@ SOUR');
    expect(removeUnusedSources(records, 'S1')).toHaveLength(records.length);
  });
});
