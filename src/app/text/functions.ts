export const normaliseForSearch = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('ø', 'o')
    .replaceAll('æ', 'ae')
    .replaceAll('ß', 'ss')
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('aa', 'a');

export const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const placeKinds =
  /\b(?:sogne?|parish|socken|forsamling|amt|herred|birk|fylke|kommun[e]?|lan|county|province|provincia|township|twp|co)\b/g;

const shortForms: Readonly<Record<string, string>> = {
  sankt: 'st',
  skt: 'st',
  sct: 'st',
  saint: 'st',
  sdr: 'sonder',
  nr: 'norre',
  ndr: 'nordre',
  gl: 'gammel',
  ll: 'lille',
  beds: 'bedfordshire',
  berks: 'berkshire',
  bucks: 'buckinghamshire',
  cambs: 'cambridgeshire',
  derbys: 'derbyshire',
  glam: 'glamorgan',
  glos: 'gloucestershire',
  gloucs: 'gloucestershire',
  hants: 'hampshire',
  herts: 'hertfordshire',
  hunts: 'huntingdonshire',
  lancs: 'lancashire',
  leics: 'leicestershire',
  lincs: 'lincolnshire',
  middx: 'middlesex',
  northants: 'northamptonshire',
  notts: 'nottinghamshire',
  oxon: 'oxfordshire',
  salop: 'shropshire',
  staffs: 'staffordshire',
  warks: 'warwickshire',
  wilts: 'wiltshire',
  worcs: 'worcestershire',
  yorks: 'yorkshire',
  ala: 'alabama',
  ariz: 'arizona',
  calif: 'california',
  colo: 'colorado',
  conn: 'connecticut',
  ill: 'illinois',
  kans: 'kansas',
  mass: 'massachusetts',
  mich: 'michigan',
  minn: 'minnesota',
  neb: 'nebraska',
  okla: 'oklahoma',
  penn: 'pennsylvania',
  penna: 'pennsylvania',
  tenn: 'tennessee',
  tex: 'texas',
  wis: 'wisconsin',
};

export const placeKey = (name: string): string =>
  normaliseForSearch(name)
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .replace(placeKinds, ' ')
    .replace(/\b\p{Letter}+\b/gu, (word) => shortForms[word] ?? word)
    .replace(/\s+/g, ' ')
    .trim();
