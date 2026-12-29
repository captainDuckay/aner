// They tell where something was arranged, and not where somebody lived.
export const passingTags: readonly string[] = [
  'EMIG',
  'ENGA',
  'MARB',
  'MARC',
  'MARL',
  'MARS',
  'DIV',
  'DIVF',
  'ANUL',
  'ADOP',
  'PROB',
  'WILL',
  'BURI',
  'CREM',
];

// Somebody can go away for these and come home again.
export const visitTags: readonly string[] = ['MARR', 'CONF', 'FCOM', 'GRAD', 'ORDN', 'EVEN'];

export const birthTags: readonly string[] = ['BIRT', 'CHR', 'BAPM'];

export const longestGapYears = 15;
export const yearsUntilBaptism = 2;
