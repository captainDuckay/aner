// Version 7 points here when the record is not in the file.
export const voidPointer = '@VOID@';

export const fileNumberType = 'https://gedcom.io/terms/v7/';

export const nameTypes: Readonly<Record<string, string>> = {
  aka: 'AKA',
  birth: 'BIRTH',
  immigrant: 'IMMIGRANT',
  maiden: 'MAIDEN',
  married: 'MARRIED',
  professional: 'PROFESSIONAL',
  other: 'OTHER',
};

export const pedigrees: Readonly<Record<string, string>> = {
  adopted: 'ADOPTED',
  birth: 'BIRTH',
  foster: 'FOSTER',
  sealing: 'SEALING',
  other: 'OTHER',
};

export const linkStatuses: readonly string[] = ['challenged', 'disproven', 'proven'];

export const roles: Readonly<Record<string, string>> = {
  Child: 'CHIL',
  Clergy: 'CLERGY',
  Father: 'FATH',
  Friend: 'FRIEND',
  Godparent: 'GODP',
  Godfather: 'GODP',
  Godmother: 'GODP',
  Husband: 'HUSB',
  Mother: 'MOTH',
  Neighbour: 'NGHBR',
  Neighbor: 'NGHBR',
  Officiator: 'OFFICIATOR',
  Parent: 'PARENT',
  Spouse: 'SPOU',
  Wife: 'WIFE',
  Witness: 'WITN',
  Other: 'OTHER',
};
