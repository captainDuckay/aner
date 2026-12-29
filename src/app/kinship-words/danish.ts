import { Sex } from '../family-tree/types';
import { capitalise } from '../text/functions';
import { bySex } from './functions';
import { KinshipWords } from './models';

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

const describeParentsSibling = (sex: Sex, side: string): string =>
  side === 'f'
    ? bySex(sex, 'Farbror', 'Faster', 'Fars søskende')
    : bySex(sex, 'Morbror', 'Moster', 'Mors søskende');

const describeCousin = (sex: Sex, degree: number): string => {
  const cousin = bySex(sex, 'fætter', 'kusine', 'fætter eller kusine');
  if (degree === 1) return capitalise(cousin);
  if (degree === 2) {
    return capitalise(bySex(sex, 'grandfætter', 'grandkusine', 'grandfætter eller grandkusine'));
  }
  return `${capitalise(cousin)} i ${degree}. led`;
};

const describeShift = (generations: number): string => {
  if (generations === 0) return '';
  return `, forskudt ${generations} ${generations === 1 ? 'generation' : 'generationer'}`;
};

export const danish: KinshipWords = {
  startPerson: 'Startperson',
  describeAncestor: (sex, path) => {
    if (path.length === 1) return bySex(sex, 'Far', 'Mor', 'Forælder');
    return (
      grandparents[path] ?? capitalise(olde(path.length - 2) + bySex(sex, 'far', 'mor', 'forælder'))
    );
  },
  describeGeneration: (generation) => {
    if (generation === 1) return 'Forældre';
    return generation === 2 ? 'Bedsteforældre' : capitalise(`${olde(generation - 2)}forældre`);
  },
  describeRelative: (sex, { up, down, side }) => {
    if (up === 0) return capitalise(describeDescendant(sex, down));
    if (up === 1 && down === 1) return bySex(sex, 'Bror', 'Søster', 'Søskende');
    if (up === 1 && down === 2) return bySex(sex, 'Nevø', 'Niece', 'Nevø eller niece');
    if (up === 1) return `Søskendes ${describeDescendant(sex, down - 1)}`;
    if (up === 2 && down === 1) return describeParentsSibling(sex, side);
    if (down === 1) {
      const prefix = up === 3 ? 'grand' : olde(up - 3);
      return capitalise(prefix + bySex(sex, 'onkel', 'tante', 'onkel eller tante'));
    }
    return describeCousin(sex, Math.min(up, down) - 1) + describeShift(Math.abs(up - down));
  },
  describeHalfSibling: (sex) => bySex(sex, 'Halvbror', 'Halvsøster', 'Halvsøskende'),
  describePartner: (name) => `Partner til ${name}`,
};
