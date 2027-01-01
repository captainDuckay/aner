export const longestText = 600;
export const peoplePerAnswer = 25;
export const stepsPerAnswer = 10;
export const sourcesPerAnswer = 20;
export const pagesPerAnswer = 20;
export const peoplePerSource = 8;
export const archivesPerStep = 3;

export const eventTypes = {
  birth: 'BIRT',
  baptism: 'CHR',
  confirmation: 'CONF',
  residence: 'RESI',
  census: 'CENS',
  occupation: 'OCCU',
  education: 'EDUC',
  graduation: 'GRAD',
  emigration: 'EMIG',
  immigration: 'IMMI',
  naturalisation: 'NATU',
  religion: 'RELI',
  retirement: 'RETI',
  will: 'WILL',
  death: 'DEAT',
  burial: 'BURI',
  cremation: 'CREM',
  probate: 'PROB',
  engagement: 'ENGA',
  banns: 'MARB',
  marriage: 'MARR',
  divorce: 'DIV',
  other: 'EVEN',
} as const;
