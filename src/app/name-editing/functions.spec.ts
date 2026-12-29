import { describe, expect, it } from 'vite-plus/test';
import { parseRecords, writeGedcom } from '../gedcom/functions';
import { readNameDraft, saveName } from './functions';
import { NameDraft } from './models';

const fileIn = (version: string) =>
  parseRecords(
    [
      `0 HEAD\n1 GEDC\n2 VERS ${version}`,
      '0 @I1@ INDI\n1 NAME Karen /Lund/\n1 NAME Karen /Smed/\n2 TYPE Farm name\n2 SOUR @S1@\n1 SEX F',
    ].join('\n'),
  );

const married: NameDraft = { givenName: 'Karen', surname: 'Berg', kind: 'married', customKind: '' };

describe('saveName', () => {
  it.each([
    ['5.5.1', 'married'],
    ['7.0', 'MARRIED'],
  ])('puts a new name after the others, in the words of version %s', (version, type) => {
    const text = writeGedcom(saveName(fileIn(version), 'I1', undefined, married));
    expect(text).toContain(
      `2 SOUR @S1@\n1 NAME Karen /Berg/\n2 TYPE ${type}\n2 GIVN Karen\n2 SURN Berg\n1 SEX F`,
    );
  });

  it.each(['5.5.1', '7.0'])('reads and keeps a kind in own words in version %s', (version) => {
    const file = parseRecords(writeGedcom(fileIn(version)));
    const draft = readNameDraft(file, 'I1', 1);
    expect(draft).toMatchObject({ surname: 'Smed', kind: 'other', customKind: 'Farm name' });
    expect(writeGedcom(saveName(file, 'I1', 1, draft))).toBe(writeGedcom(file));
    const changed = writeGedcom(saveName(file, 'I1', 1, { ...draft, kind: '' }));
    expect(changed).not.toMatch(/TYPE|PHRASE/);
    expect(changed).toContain('2 SOUR @S1@');
  });
});
