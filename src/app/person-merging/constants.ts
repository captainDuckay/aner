export const partnerTags: readonly string[] = ['HUSB', 'WIFE'];
export const memberTags: readonly string[] = [...partnerTags, 'CHIL'];
export const linkTags: readonly string[] = [...memberTags, 'FAMC', 'FAMS'];

export const onceInLifeTags: readonly string[] = [
  'BIRT',
  'CHR',
  'BAPM',
  'DEAT',
  'BURI',
  'CREM',
  'MARR',
];

export const eventDetailTags: readonly string[] = [
  'PLAC',
  'TYPE',
  'AGE',
  'CAUS',
  'ADDR',
  'AGNC',
  'RELI',
];

export const singleTags: readonly string[] = [
  ...eventDetailTags,
  'SEX',
  'DATE',
  'RESN',
  'CHAN',
  'CREA',
  'RIN',
];
