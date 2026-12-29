import { Language } from '../language/types';
import { Place, Words } from './models';

export const seed = 1600;
export const firstYear = 1600;
export const lastBirthYear = 2008;
export const lastYearOnRecord = 2025;
export const peopleCount = 30_000;
export const founderCouples = 170;

export const houseName = 'Ravnsmark';
export const firstYearOfFixedSurnames = 1828;
export const firstYearOfOwnSurnames = 1900;

export const parishes: readonly Place[] = [
  { name: 'Fejø', region: 'Maribo', country: 'denmark' },
  { name: 'Femø', region: 'Maribo', country: 'denmark' },
  { name: 'Askø', region: 'Maribo', country: 'denmark' },
  { name: 'Birket', region: 'Maribo', country: 'denmark' },
  { name: 'Horslunde', region: 'Maribo', country: 'denmark' },
  { name: 'Vesterborg', region: 'Maribo', country: 'denmark' },
  { name: 'Halsted', region: 'Maribo', country: 'denmark' },
  { name: 'Sakskøbing', region: 'Maribo', country: 'denmark' },
];

export const cities: readonly Place[] = [
  { name: 'Copenhagen', region: '', country: 'denmark' },
  { name: 'Odense', region: '', country: 'denmark' },
  { name: 'Aarhus', region: '', country: 'denmark' },
];

export const settlements: readonly Place[] = [
  { name: 'Tyler', region: 'Minnesota', country: 'unitedStates' },
  { name: 'Askov', region: 'Minnesota', country: 'unitedStates' },
  { name: 'Racine', region: 'Wisconsin', country: 'unitedStates' },
  { name: 'Chicago', region: 'Illinois', country: 'unitedStates' },
];

const list = (names: string): readonly string[] => names.split(' ');

export const givenNames = [
  {
    from: 0,
    male: list(
      'Hans Peder Rasmus Niels Jens Jørgen Christen Anders Lars Morten Poul Knud Mads Ole Claus Henrik Erik Simon Mikkel Søren Jacob Laurids Bertel Oluf Povl',
    ),
    female: list(
      'Karen Maren Anne Kirsten Bodil Johanne Mette Ellen Margrethe Inger Dorthe Birgitte Sidsel Gertrud Else Marie Cathrine Barbara Apollone Magdalene Lisbeth Boel Karine Zidsel',
    ),
  },
  {
    from: 1790,
    male: list(
      'Hans Peder Rasmus Niels Jens Jørgen Christian Anders Lars Frederik Poul Knud Carl Ole Claus Henrik Johan Wilhelm Christoffer Søren Jacob Laurits August Julius Emil',
    ),
    female: list(
      'Karen Maren Anne Kirstine Bodil Johanne Mette Ellen Margrethe Inger Dorthea Caroline Sidsel Sophie Else Marie Cathrine Hansine Rasmine Juliane Emma Laura Petra Nielsine',
    ),
  },
  {
    from: 1900,
    male: list(
      'Svend Aage Knud Poul Viggo Ejner Holger Børge Arne Kaj Erik Verner Gunnar Harald Otto Orla Helge Bent Jørgen Finn Preben Leif Kurt Ib',
    ),
    female: list(
      'Ellen Gerda Ingrid Edith Astrid Karla Agnes Else Inger Ruth Tove Grethe Gudrun Vera Lilly Kirsten Birthe Jytte Lis Aase Bodil Ulla Rita Karen',
    ),
  },
  {
    from: 1955,
    male: list(
      'Michael Lars Thomas Henrik Søren Peter Jan Martin Jesper Morten Claus Torben Brian Kim Steen Mikkel Jonas Rasmus Kasper Anders Emil Mathias Magnus Frederik',
    ),
    female: list(
      'Mette Susanne Lene Hanne Charlotte Pia Camilla Louise Maria Tina Helle Anja Dorte Lone Trine Line Sofie Ida Emma Julie Katrine Freja Signe Astrid',
    ),
  },
] as const;

export const ownSurnames = list(
  'Askegaard Birkholm Damsgaard Egelund Fejmark Grønhøj Havgaard Kirkeby Lindegaard Møllebro Nørrevang Ravnkilde Skovbo Strandby Sølund Toftegaard Vestergade Vibholm',
);

export const occupations = [
  { from: 0, names: ['farmer', 'cottager', 'fisherman', 'blacksmith', 'weaver', 'skipper'] },
  {
    from: 1800,
    names: ['farmer', 'smallholder', 'fisherman', 'blacksmith', 'miller', 'skipper', 'teacher'],
  },
  {
    from: 1890,
    names: ['farmer', 'fruitGrower', 'fisherman', 'mechanic', 'teacher', 'sailor', 'nurse'],
  },
  { from: 1960, names: ['teacher', 'nurse', 'engineer', 'carpenter', 'shopkeeper', 'fruitGrower'] },
] as const;

export const estateOwner = 'estateOwner';

export const wordsIn: Readonly<Record<Language, Words>> = {
  en: {
    countries: { denmark: 'Denmark', unitedStates: 'USA' },
    occupations: {
      farmer: 'Farmer',
      cottager: 'Cottager',
      smallholder: 'Smallholder',
      fisherman: 'Fisherman',
      blacksmith: 'Blacksmith',
      weaver: 'Weaver',
      skipper: 'Skipper',
      miller: 'Miller',
      teacher: 'Teacher',
      fruitGrower: 'Fruit grower',
      mechanic: 'Mechanic',
      sailor: 'Sailor',
      nurse: 'Nurse',
      engineer: 'Engineer',
      carpenter: 'Carpenter',
      shopkeeper: 'Shopkeeper',
      estateOwner: 'Estate owner',
    },
    churchBook: 'Church book',
    civilRegister: 'Civil register',
    baptisms: 'Baptisms',
    page: 'page',
    introduction:
      'Everyone in this tree is invented. They lived on a few small islands for four hundred years, so nearly everybody married somebody they were already related to.',
  },
  da: {
    countries: { denmark: 'Danmark', unitedStates: 'USA' },
    occupations: {
      farmer: 'Gårdmand',
      cottager: 'Husmand',
      smallholder: 'Husmand med jord',
      fisherman: 'Fisker',
      blacksmith: 'Smed',
      weaver: 'Væver',
      skipper: 'Skipper',
      miller: 'Møller',
      teacher: 'Lærer',
      fruitGrower: 'Frugtavler',
      mechanic: 'Mekaniker',
      sailor: 'Sømand',
      nurse: 'Sygeplejerske',
      engineer: 'Ingeniør',
      carpenter: 'Tømrer',
      shopkeeper: 'Købmand',
      estateOwner: 'Godsejer',
    },
    churchBook: 'Kirkebog',
    civilRegister: 'Personregister',
    baptisms: 'Døbte',
    page: 'side',
    introduction:
      'Alle i dette træ er opdigtede. De boede på nogle få små øer i fire hundrede år, så næsten alle giftede sig med nogen, de allerede var i familie med.',
  },
};
