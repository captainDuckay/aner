// @vitest-environment jsdom
import { describe, expect, it } from 'vite-plus/test';
import { areSameRecords, parseRecords, toPlainText, writeGedcom } from './functions';

const roundTrip = (text: string) => writeGedcom(parseRecords(text));

describe('parseRecords', () => {
  it('adds CONT lines and lines without a level to the value above', () => {
    const [record] = parseRecords('0 @N1@ NOTE One\n1 CONT Two\n<p>Three</p>\n1 CHAN\n2 DATE x');
    expect(record.value).toBe('One\nTwo\n<p>Three</p>');
    expect(record.children[0].children[0]).toMatchObject({ tag: 'DATE', value: 'x' });
  });

  it.each([
    ['a note that starts with an empty line', '0 @N1@ NOTE\n1 CONC One', 'One'],
    ['an empty line inside a note', '0 @N1@ NOTE\n1 CONT\n2 CONC One', '\nOne'],
    ['a cut inside a doubled sign', '0 @N1@ NOTE a@\n1 CONC @b', 'a@b'],
    ['a level that is one too low', '0 @N1@ NOTE On\n0 CONC e', 'One'],
    ['a space that belongs to the text', '0 @N1@ NOTE 28. januar\n1 CONC  1945', '28. januar 1945'],
  ])('joins CONC lines to the line above: %s', (_, text, value) => {
    const records = parseRecords(`0 @F1@ FAM\n1 HUSB @I1@\n${text}\n0 TRLR`);
    expect(records.map(({ tag }) => tag)).toEqual(['FAM', 'NOTE', 'TRLR']);
    expect(records[0].children).toHaveLength(1);
    expect(records[1].value).toBe(value);
  });

  it('does not mistake a sentence that starts with a number for a record', () => {
    const [record] = parseRecords('0 @N1@ NOTE One\n1845 was a cold year\n12 MARCH too');
    expect(record.value).toBe('One\n1845 was a cold year\n12 MARCH too');
  });
});

describe('writeGedcom', () => {
  it.each([
    ['unknown tags', '0 HEAD\n1 _OWN 1\n2 _DEEP x\n0 @I1@ INDI\n1 NAME A /B/\n0 TRLR\n'],
    ['empty lines in a note', '0 @N1@ NOTE One\n1 CONT\n1 CONT  indented\n'],
    ['an email and a pointer', '0 @I1@ INDI\n1 EMAIL a@@b.dk\n1 FAMS @F1@\n'],
    ['a calendar escape', '0 @I1@ INDI\n1 BIRT\n2 DATE @#DJULIAN@ 1 JAN 1700\n'],
    ['version 7', '0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 EMAIL a@b.dk\n1 NOTE @@me\n'],
  ])('writes %s back exactly', (_, text) => {
    expect(roundTrip(text)).toBe(text);
  });

  it('cuts long values inside a word and never inside an emoji', () => {
    const value = Array.from({ length: 120 }, (_, index) => `ord${index} 😀@`).join(' ');
    const records = parseRecords('0 @I1@ INDI\n1 NOTE x');
    const long = [{ ...records[0], children: [{ ...records[0].children[0], value }] }];
    const lines = writeGedcom(long).split('\n');
    expect(Math.max(...lines.map(({ length }) => length))).toBeLessThan(256);
    expect(lines.some((line) => /^2 CONC\s\s|\s$/.test(line))).toBe(false);
    expect(parseRecords(lines.join('\n'))).toEqual(long);
  });
});

describe('toPlainText', () => {
  it('reads letter codes, and leaves an ordinary & and < alone', () => {
    expect(toPlainText('<b>S&#248;ren</b> &amp; Ane &AElig;r&oslash;')).toBe('Søren & Ane Ærø');
    expect(toPlainText('Holm & Son, aged < 5')).toBe('Holm & Son, aged < 5');
  });

  it('turns markup into lines and keeps the address of a link', () => {
    expect(
      toPlainText(
        '<p>F&oslash;dt i K&oslash;ge</p></p><p>Se <a href="https://a.dk/1">bogen</a></p>',
      ),
    ).toBe('Født i Køge\nSe bogen https://a.dk/1');
  });
});

describe('areSameRecords', () => {
  it('compares what the records say, down to the deepest line', () => {
    const text = '0 @I1@ INDI\n1 BIRT\n2 DATE 1845';
    expect(areSameRecords(parseRecords(text), parseRecords(text))).toBe(true);
    expect(areSameRecords(parseRecords(text), parseRecords(`${text}6`))).toBe(false);
    expect(areSameRecords(parseRecords(text), parseRecords(`${text}\n1 SEX F`))).toBe(false);
  });
});
