import { Sex } from '../family-tree/types';
import { capitalise } from '../text/functions';
import { bySex } from './functions';
import { BloodRelation, KinshipWords } from './models';

const grandparents: Readonly<Record<string, string>> = {
  ff: 'Farfar',
  fm: 'Farmor',
  mf: 'Morfar',
  mm: 'Mormor',
};

const generationsToGreatGreat = 2;

// Danish counts the generations as olde-, tipolde-, 2× tipolde- and so on.
const olde = (generations: number): string => {
  if (generations <= 0) return '';
  if (generations === 1) return 'olde';
  return generations === generationsToGreatGreat ? 'tipolde' : `${generations - 1}× tipolde`;
};

const describeChild = (sex: Sex, generations: number): string =>
  generations === 1 ? bySex(sex, 'søn', 'datter', 'barn') : `${olde(generations - 2)}barn`;

const describeDescendant = (sex: Sex, generations: number): string =>
  generations === 2 ? 'barnebarn' : describeChild(sex, generations);

const describeParentsSibling = (sex: Sex, side: string): string => {
  if (!side) return bySex(sex, 'Onkel', 'Tante', 'Onkel eller tante');
  return side === 'f'
    ? bySex(sex, 'Farbror', 'Faster', 'Fars søskende')
    : bySex(sex, 'Morbror', 'Moster', 'Mors søskende');
};

const nameParent = (sex: Sex, generations: number): string => {
  if (generations === 1) return bySex(sex, 'far', 'mor', 'forælder');
  return generations === 2
    ? bySex(sex, 'bedstefar', 'bedstemor', 'bedsteforælder')
    : olde(generations - 2) + bySex(sex, 'far', 'mor', 'forælder');
};

const sexOfSide: Readonly<Record<string, Sex>> = { f: 'male', m: 'female' };

const describeCousin = (sex: Sex, degree: number): string => {
  if (degree === 2) {
    return bySex(sex, 'grandfætter', 'grandkusine', 'grandfætter eller grandkusine');
  }
  const cousin = bySex(sex, 'fætter', 'kusine', 'fætter eller kusine');
  return degree === 1 ? cousin : `${cousin} i ${degree}. led`;
};

// Danish has no word for "once removed". It says whose cousin or child the person is.
const describeDistantCousin = (sex: Sex, { up, down, side }: BloodRelation): string => {
  const degree = Math.min(up, down) - 1;
  if (up === down) return describeCousin(sex, degree);
  if (down > up)
    return `${describeDescendant(sex, down - up)} af en ${describeCousin('unknown', degree)}`;
  const parent = nameParent(
    up - down === 1 ? (sexOfSide[side] ?? 'unknown') : 'unknown',
    up - down,
  );
  return `${parent}s ${describeCousin(sex, degree)}`;
};

const couples: Readonly<Record<string, string>> = {
  '0 1': 'far og datter',
  '1 0': 'mor og søn',
  '1 1': 'søskende',
  '1 2': 'onkel og niece',
  '2 1': 'nevø og tante',
  '2 2': 'fætter og kusine',
  '3 3': 'grandfætter og grandkusine',
  '4 4': 'fætter og kusine i 3. led',
};

export const danish: KinshipWords = {
  startPerson: 'Startperson',
  describeAncestor: (sex, path) => {
    return grandparents[path] ?? capitalise(nameParent(sex, path.length));
  },
  describeGeneration: (generation) => {
    if (generation === 1) return 'Forældre';
    return generation === 2 ? 'Bedsteforældre' : capitalise(`${olde(generation - 2)}forældre`);
  },
  describeRelative: (sex, relation) => {
    const { up, down, side } = relation;
    if (up === 0) return capitalise(describeDescendant(sex, down));
    if (up === 1 && down === 1) return bySex(sex, 'Bror', 'Søster', 'Søskende');
    if (up === 1 && down === 2) return bySex(sex, 'Nevø', 'Niece', 'Nevø eller niece');
    if (up === 1) return `Søskendes ${describeDescendant(sex, down - 1)}`;
    if (up === 2 && down === 1) return describeParentsSibling(sex, side);
    if (down === 1) {
      const prefix = up === 3 ? 'grand' : olde(up - 3);
      return capitalise(prefix + bySex(sex, 'onkel', 'tante', 'onkel eller tante'));
    }
    return capitalise(describeDistantCousin(sex, relation));
  },
  describeHalfSibling: (sex) => bySex(sex, 'Halvbror', 'Halvsøster', 'Halvsøskende'),
  describeStepSibling: (sex) => bySex(sex, 'Stedbror', 'Stedsøster', 'Stedsøskende'),
  describeCouple: ({ fatherUp, motherUp, isHalf }) =>
    isHalf ? 'halvsøskende' : (couples[`${fatherUp} ${motherUp}`] ?? ''),
  describePartner: (name) => `Partner til ${name}`,
};
