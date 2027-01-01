import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { openTree } from './testing';
import {
  describePerson,
  describeTree,
  explainRelation,
  findEvent,
  findPerson,
  listLine,
  listNextSteps,
  searchPeople,
  searchSources,
} from './functions';

const open = openTree(readFileSync('public/examples/linden-family.ged', 'utf8'));

describe('what an agent can read', () => {
  it('describes the tree and where it starts', () => {
    const { people, livingPeople, startPerson, knownAncestors } = describeTree(open);
    expect(people).toBe(49);
    expect(livingPeople).toBeGreaterThan(0);
    expect(startPerson).toMatchObject({ isLiving: true });
    expect(knownAncestors?.[0]).toMatchObject({ known: 2, possible: 2 });
  });

  it('finds people by every word, one page at a time', () => {
    const first = searchPeople(open, '', 0);
    expect(first).toMatchObject({ total: 49, nextOffset: 25 });
    const second = searchPeople(open, '', 25);
    expect(second.people).toHaveLength(24);
    expect(second.nextOffset).toBeUndefined();
    expect(searchPeople(open, 'nobody at all', 0).people).toEqual([]);
  });

  it('tells how to go on when an id is not there', () => {
    expect(() => findPerson(open, 'I999')).toThrow('Use findPeople');
  });

  it('describes a person with relatives, and events that can be found again', () => {
    const start = open.start!;
    const described = describePerson(open, start);
    expect(described.father?.id).toBeTruthy();
    const [event] = described.events ?? [];
    expect(findEvent(open, start, event.eventId ?? '')).toBe(start.events[0]);
  });

  it('tells about everyone who brought a child up', () => {
    const skywalker = openTree(readFileSync('public/examples/skywalker-family.ged', 'utf8'));
    const luke = [...skywalker.tree.people.values()].find(({ name }) => name === 'Luke Skywalker')!;
    expect(describePerson(skywalker, luke).otherParents).toMatchObject([
      { parents: [{ kind: 'foster' }, { kind: 'foster' }] },
    ]);
  });

  it('does not find an event that was changed since it was read', () => {
    const start = open.start!;
    const [event] = describePerson(open, start).events ?? [];
    const changed = openTree(open.gedcom.replaceAll(/^2 DATE .*$/gm, '2 DATE 1700'));
    expect(() => findEvent(changed, findPerson(changed, start.id), event.eventId ?? '')).toThrow(
      'Use getPerson',
    );
  });

  it('lists a line by generation', () => {
    const { people } = listLine(open, open.start!, 'ancestors', 2, 0);
    expect(people.map(({ generation }) => generation)).toEqual([1, 1, 2, 2, 2, 2]);
    const { of } = listLine(open, open.start!, 'descendants', 4, 0);
    expect(of.id).toBe(open.start!.id);
  });

  it('explains a relation, finds sources and lists what to do next', () => {
    const father = findPerson(open, describePerson(open, open.start!).father?.id ?? '');
    expect(explainRelation(open, open.start!, father).otherPersonIs).toBe('Father');
    expect(searchSources(open, '', 0).sources.length).toBeGreaterThan(0);
    const [step] = listNextSteps(open, 0).steps;
    expect(step.question).toBeTruthy();
  });

  it('keeps each answer small', () => {
    const answers = [
      describeTree(open),
      searchPeople(open, '', 0),
      searchSources(open, '', 0),
      listNextSteps(open, 0),
      ...[...open.tree.people.values()].map((person) => describePerson(open, person)),
    ];
    expect(Math.max(...answers.map((answer) => JSON.stringify(answer).length))).toBeLessThan(8000);
  });
});
