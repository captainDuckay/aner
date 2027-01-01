import { describe, expect, it } from 'vite-plus/test';
import { describePerson, findPerson } from '../agent-answers/functions';
import { openTree } from '../agent-answers/testing';
import { writeGedcom } from '../gedcom/functions';
import {
  planConnection,
  planEvent,
  planEventRemoval,
  planName,
  planNewPerson,
  planNote,
  planParentJudgement,
  planPersonFacts,
  planRemoval,
  planSearch,
} from './functions';
import { PlannedChange } from './models';

const family = [
  '0 @I1@ INDI\n1 NAME Karen /Lund/\n1 SEX F\n1 BIRT\n2 DATE 4 MAR 1840\n2 _KEEP this\n1 FAMS @F1@\n1 FAMS @F2@',
  '0 @I2@ INDI\n1 NAME Peder /Holm/\n1 SEX M\n1 FAMS @F1@',
  '0 @I3@ INDI\n1 NAME Jens /Dahl/\n1 SEX M\n1 FAMS @F2@',
  '0 @I4@ INDI\n1 NAME Anna /Holm/\n1 SEX F\n1 FAMC @F1@',
  '0 @I5@ INDI\n1 NAME Ole /Vang/\n1 SEX M',
  '0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 CHIL @I4@',
  '0 @F2@ FAM\n1 HUSB @I3@\n1 WIFE @I1@',
].join('\n');

const open = openTree(family);
const after = ({ change }: PlannedChange) => openTree(writeGedcom(change(open.records)));

describe('what an agent can change', () => {
  it('adds a child to the parents it names, and asks when there are several', () => {
    const facts = { givenName: 'Niels', surname: 'Dahl', birthDate: '2 May 1871' };
    const link = { personId: 'I1', relation: 'child' } as const;
    expect(() => planNewPerson(open, link, facts)).toThrow('otherParentId');
    const plan = planNewPerson(open, { ...link, otherParentId: 'I3' }, facts);
    const changed = after(plan);
    expect(describePerson(changed, findPerson(changed, plan.personId))).toMatchObject({
      name: 'Niels Dahl',
      father: { id: 'I3' },
      mother: { id: 'I1' },
    });
  });

  it('does not add anybody twice, or a second father', () => {
    const child = { personId: 'I2', relation: 'child' } as const;
    expect(() => planNewPerson(open, child, { givenName: 'Anna', surname: 'Holm' })).toThrow(
      'already in the tree',
    );
    const father = { personId: 'I4', relation: 'father' } as const;
    expect(() => planNewPerson(open, father, { givenName: 'Hans' })).toThrow('Peder Holm (I2)');
  });

  it('connects people, but nobody to their own child as a child', () => {
    const plan = planConnection(open, { personId: 'I4', relation: 'partner' }, 'I5');
    const changed = after(plan);
    expect(describePerson(changed, findPerson(changed, 'I5')).families).toEqual([
      { partner: { id: 'I4', name: 'Anna Holm' } },
    ]);
    expect(() =>
      planConnection(open, { personId: 'I4', relation: 'child', otherParentId: 'unknown' }, 'I1'),
    ).toThrow('cannot become');
  });

  it('says how certain the parents are, and why', () => {
    const judge = (answer: 'yes' | 'uncertain' | 'no', from = open, reason?: string) =>
      openTree(
        writeGedcom(planParentJudgement(from, 'I4', { answer, reason }).change(from.records)),
      );
    const describeAnna = (tree: typeof open) => describePerson(tree, findPerson(tree, 'I4'));
    const doubted = judge('uncertain', open, 'No baptism found');
    expect(describeAnna(doubted)).toMatchObject({
      father: { id: 'I2' },
      areParentsUncertain: true,
      noteAboutParents: 'No baptism found',
    });
    const disproved = judge('no', doubted);
    expect(describeAnna(disproved).father).toBeUndefined();
    expect(describeAnna(disproved).disprovedParents).toMatchObject([
      { parents: [{ id: 'I2' }, { id: 'I1' }], note: 'No baptism found' },
    ]);
    expect(describeAnna(judge('yes', disproved)).father?.id).toBe('I2');
    expect(() => planParentJudgement(open, 'I5', { answer: 'no' })).toThrow('no parents');
  });

  it('does not judge a family that only tells who the siblings are', () => {
    const facts = { givenName: 'Niels', surname: 'Vang' };
    const withSibling = after(planNewPerson(open, { personId: 'I5', relation: 'sibling' }, facts));
    expect(() => planParentJudgement(withSibling, 'I5', { answer: 'no' })).toThrow('no parents');
  });

  it('does not bring a new partner or child into a family with only a disproved child', () => {
    const lone = openTree(
      [
        '0 @I1@ INDI\n1 NAME Peder /Holm/\n1 SEX M\n1 FAMS @F1@',
        '0 @I2@ INDI\n1 NAME Anna /Holm/\n1 FAMC @F1@\n2 STAT disproven',
        '0 @F1@ FAM\n1 HUSB @I1@\n1 CHIL @I2@',
      ].join('\n'),
    );
    for (const relation of ['partner', 'child'] as const) {
      const plan = planNewPerson(lone, { personId: 'I1', relation }, { givenName: 'Karen' });
      const { tree } = openTree(writeGedcom(plan.change(lone.records)));
      expect(tree.families.get('F1')).toMatchObject({ motherId: undefined, childIds: [] });
      expect(tree.people.get('I1')?.partnerFamilyIds).toHaveLength(2);
    }
  });

  it('corrects only what it was told, and says when a date is not understood', () => {
    const changed = after(planPersonFacts(open, 'I1', { birthPlace: 'Skagen, Denmark' }));
    const { birth } = findPerson(changed, 'I1');
    expect([birth?.date?.text, birth?.place]).toEqual(['4 Mar 1840', 'Skagen, Denmark']);
    expect(writeGedcom(changed.records)).toContain('2 _KEEP this');
    expect(() => planPersonFacts(open, 'I1', { deathDate: 'some day' })).toThrow('not understood');
  });

  it('adds another name, of a kind it knows or in its own words', () => {
    const namesAfter = (kind: string) =>
      findPerson(after(planName(open, 'I1', { givenName: 'Karen', surname: 'Holm', kind })), 'I1')
        .otherNames;
    expect(namesAfter('married')).toMatchObject([{ name: 'Karen Holm', kind: 'Married name' }]);
    expect(namesAfter('Farm name')).toMatchObject([{ name: 'Karen Holm', kind: 'Farm name' }]);
    expect(() => planName(open, 'I1', {})).toThrow('at least');
  });

  it('writes an event with a source, corrects it and removes it', () => {
    const baptism = { type: 'baptism', date: '12 April 1840', sources: [{ title: 'Church book' }] };
    const changed = after(planEvent(open, 'I1', undefined, baptism as { type: 'baptism' }));
    const find = () =>
      describePerson(changed, findPerson(changed, 'I1')).events?.find(
        ({ type }) => type === 'baptism',
      );
    expect(find()).toMatchObject({ date: '12 Apr 1840', sources: [{ title: 'Church book' }] });

    const eventId = find()?.eventId ?? '';
    const corrected = openTree(
      writeGedcom(planEvent(changed, 'I1', eventId, { place: 'Skagen' }).change(changed.records)),
    );
    expect(
      describePerson(corrected, findPerson(corrected, 'I1')).events?.find(
        ({ type }) => type === 'baptism',
      ),
    ).toMatchObject({
      date: '12 Apr 1840',
      place: 'Skagen',
      sources: [{ title: 'Church book' }],
    });

    const removed = planEventRemoval(changed, 'I1', eventId).change(changed.records);
    expect(writeGedcom(removed)).not.toContain('CHR');
  });

  it('asks who a marriage was with, and does not write a second birth', () => {
    expect(() => planEvent(open, 'I1', undefined, { type: 'marriage' })).toThrow('partnerId');
    expect(() => planEvent(open, 'I5', undefined, { type: 'marriage' })).toThrow('no partner');
    expect(() => planEvent(open, 'I1', undefined, { type: 'birth' })).toThrow('already');
    const changed = after(planEvent(open, 'I1', undefined, { type: 'marriage', partnerId: 'I3' }));
    expect(findPerson(changed, 'I3').events.map(({ tag }) => tag)).toContain('MARR');
  });

  it('writes notes and searches, and removes a person', () => {
    const noted = after(planNote(open, 'I1', 'Was a midwife.'));
    expect(findPerson(noted, 'I1').notes.map(({ text }) => text)).toEqual(['Was a midwife.']);
    const searched = after(planSearch(open, 'I1', { place: 'Census 1880' }));
    expect(findPerson(searched, 'I1').searches[0]).toMatchObject({ place: 'Census 1880' });
    expect(after(planRemoval(open, 'I5')).tree.people.size).toBe(4);
    expect(() => planNote(open, 'I1', ' ')).toThrow('empty');
  });
});
