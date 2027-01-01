import { describe, expect, it } from 'vite-plus/test';
import { buildFamilyTree } from '../family-tree/functions';
import { parseRecords } from '../gedcom/functions';
import { averageGlyphWidth, fanAngle } from './constants';
import { drawFan, sectorOf, shorten } from './functions';

describe('sectorOf', () => {
  it('puts the father’s side left, the mother’s side right, and fills the fan', () => {
    expect(sectorOf('f')).toMatchObject({ startAngle: -fanAngle / 2, endAngle: 0 });
    expect(sectorOf('m')).toMatchObject({ startAngle: 0, endAngle: fanAngle / 2 });
    expect(sectorOf('mmm').endAngle).toBe(fanAngle / 2);
  });
});

describe('shorten', () => {
  it('cuts a name that does not fit and drops one that has no room at all', () => {
    expect(shorten('Margrethe Holm', 50, 10)).toBe('Margreth…');
    expect(shorten('Margrethe Holm', 5, 10)).toBe('');
  });

  it('keeps a text that fits exactly', () => {
    const text = 'c. 1894 – 1957';
    for (let room = 60; room < 120; room++) {
      expect(shorten(text, room, room / (text.length * averageGlyphWidth))).toBe(text);
    }
  });
});

describe('drawFan', () => {
  it('puts a question mark before parents that are uncertain', () => {
    const tree = buildFamilyTree(
      parseRecords(
        [
          '0 @I1@ INDI\n1 FAMC @F1@\n2 STAT challenged',
          '0 @I2@ INDI\n1 NAME Hans /Holm/\n1 FAMC @F2@\n0 @I3@ INDI\n1 NAME Jens /Holm/',
          '0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 @F2@ FAM\n1 HUSB @I3@\n1 CHIL @I2@',
        ].join('\n'),
      ),
    );
    const { segments } = drawFan(tree, tree.people.get('I1')!, 2);
    const shown = segments.filter(({ person }) => person);
    expect(shown.map(({ labels }) => labels[0].text)).toEqual(['? Hans', 'Jens']);
  });
});
