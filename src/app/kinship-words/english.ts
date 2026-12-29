import { capitalise } from '../text/functions';
import { bySex } from './functions';
import { KinshipWords } from './models';

const grandparents: Readonly<Record<string, string>> = {
  ff: 'Father’s father',
  fm: 'Father’s mother',
  mf: 'Mother’s father',
  mm: 'Mother’s mother',
};

const greats = (count: number): string => {
  if (count <= 0) return '';
  return count === 1 ? 'great-' : `${count}× great-`;
};

const ordinal = (value: number): string => {
  const suffixes: Readonly<Record<number, string>> = { 1: 'st', 2: 'nd', 3: 'rd' };
  const isTeen = value % 100 >= 11 && value % 100 <= 13;
  return `${value}${(!isTeen && suffixes[value % 10]) || 'th'}`;
};

const describeRemoval = (times: number): string => {
  const words: Readonly<Record<number, string>> = {
    0: '',
    1: ' once removed',
    2: ' twice removed',
  };
  return words[times] ?? ` ${times} times removed`;
};

const couples: Readonly<Record<string, string>> = {
  '0 1': 'father and daughter',
  '1 0': 'mother and son',
  '1 1': 'siblings',
  '1 2': 'uncle and niece',
  '2 1': 'nephew and aunt',
  '2 2': 'first cousins',
  '3 3': 'second cousins',
  '4 4': 'third cousins',
};

export const english: KinshipWords = {
  startPerson: 'Start person',
  describeAncestor: (sex, path) => {
    if (path.length === 1) return bySex(sex, 'Father', 'Mother', 'Parent');
    return (
      grandparents[path] ??
      capitalise(greats(path.length - 2) + bySex(sex, 'grandfather', 'grandmother', 'grandparent'))
    );
  },
  describeGeneration: (generation) =>
    generation === 1 ? 'Parents' : capitalise(`${greats(generation - 2)}grandparents`),
  describeRelative: (sex, { up, down }) => {
    if (up === 0) {
      return down === 1
        ? bySex(sex, 'Son', 'Daughter', 'Child')
        : capitalise(greats(down - 2) + bySex(sex, 'grandson', 'granddaughter', 'grandchild'));
    }
    if (up === 1 && down === 1) return bySex(sex, 'Brother', 'Sister', 'Sibling');
    if (up === 1) {
      return capitalise(greats(down - 2) + bySex(sex, 'nephew', 'niece', 'nephew or niece'));
    }
    if (down === 1) {
      return capitalise(greats(up - 2) + bySex(sex, 'uncle', 'aunt', 'uncle or aunt'));
    }
    return `${ordinal(Math.min(up, down) - 1)} cousin${describeRemoval(Math.abs(up - down))}`;
  },
  describeHalfSibling: (sex) => `Half-${bySex(sex, 'brother', 'sister', 'sibling')}`,
  describeStepSibling: (sex) => `Step${bySex(sex, 'brother', 'sister', 'sibling')}`,
  describeCouple: ({ fatherUp, motherUp, isHalf }) =>
    isHalf ? 'half-siblings' : (couples[`${fatherUp} ${motherUp}`] ?? ''),
  describePartner: (name) => `Partner of ${name}`,
};
