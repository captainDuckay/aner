// Every tag that version 7 knows. Others are kept as an extension, which starts with an underscore.
export const standardTags: ReadonlySet<string> = new Set(
  `ABBR ADDR ADOP ADR1 ADR2 ADR3 AGE AGNC ALIA ANCI ANUL ASSO AUTH BAPL BAPM BARM BASM BIRT BLES
  BURI CALN CAST CAUS CENS CHAN CHIL CHR CHRA CITY CONF CONL CONT COPR CORP CREA CREM CROP CTRY
  DATA DATE DEAT DESI DEST DIV DIVF DSCR EDUC EMAIL EMIG ENDL ENGA EVEN EXID FACT FAM FAMC FAMS FAX
  FCOM FILE FORM GEDC GIVN GRAD HEAD HEIGHT HUSB IDNO IMMI INDI INIL LANG LATI LEFT LONG MAP MARB
  MARC MARL MARR MARS MEDI MIME NAME NATI NATU NCHI NICK NMR NO NOTE NPFX NSFX OBJE OCCU ORDN PAGE
  PEDI PHON PHRASE PLAC POST PROB PROP PUBL QUAY REFN RELA RELI REPO RESI RESN RETI ROLE SCHMA SDATE
  SEX SLGC SLGS SNOTE SOUR SPFX SSN STAE STAT SUBM SURN TAG TEMP TEXT TIME TITL TOP TRAN TRLR TYPE
  UID VERS WIDTH WIFE WILL WWW`.split(/\s+/),
);

// These say that something happened. What else was written beside them becomes a note.
export const eventTags: ReadonlySet<string> = new Set(
  `ADOP ANUL BAPM BARM BASM BIRT BLES BURI CENS CHR CHRA CONF CREM DEAT DIV DIVF EMIG ENGA FCOM GRAD
  IMMI MARB MARC MARL MARR MARS NATU ORDN PROB RETI WILL`.split(/\s+/),
);

export const attributeTags: ReadonlySet<string> = new Set(
  'CAST DSCR EDUC EVEN FACT IDNO NATI NCHI NMR OCCU PROP RELI RESI SSN TITL'.split(' '),
);

export const contactTags: readonly string[] = ['ADDR', 'PHON', 'EMAIL', 'FAX', 'WWW'];

export const namePieceTags: readonly string[] = ['NPFX', 'GIVN', 'NICK', 'SPFX', 'SURN', 'NSFX'];

export const fileNumberTags: readonly string[] = ['RIN', 'AFN', 'RFN'];

export const media: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'AUDIO',
    'BOOK',
    'CARD',
    'ELECTRONIC',
    'FICHE',
    'FILM',
    'MAGAZINE',
    'MANUSCRIPT',
    'MAP',
    'NEWSPAPER',
    'PHOTO',
    'TOMBSTONE',
    'VIDEO',
    'OTHER',
  ].map((code) => [code.toLowerCase(), code]),
);

export const scripts: Readonly<Record<string, string>> = {
  hangul: 'ko-hang',
  kana: 'ja-hrkt',
  pinyin: 'und-Latn-pinyin',
  romaji: 'ja-Latn',
  wadegiles: 'zh-Latn-wadegile',
};

export const languageCodes: readonly string[] =
  `af sq ang ar hy as be bn bs bg my yue ca cs da nl en eo et fo fi fr ka de el gu haw he hi hu is id
  it ja kn kk km kok ko lo lv lt mk ml mr nb nn no or ps fa pl pt pa ro ru sa sr sk sl es sv tl ta te
  th bo tr uk ur vi cy wen yi zh ga gd fy lb se kl`.split(/\s+/);

export const months: Readonly<Record<string, readonly string[]>> = {
  GREGORIAN: 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '),
  FRENCH_R: 'VEND BRUM FRIM NIVO PLUV VENT GERM FLOR PRAI MESS THER FRUC COMP'.split(' '),
  HEBREW: 'TSH CSH KSL TVT SHV ADR ADS NSN IYR SVN TMZ AAV ELL'.split(' '),
};

export const ageWords: Readonly<Record<string, { readonly age: string; readonly word: string }>> = {
  CHILD: { age: '< 8y', word: 'Child' },
  INFANT: { age: '< 1y', word: 'Infant' },
  STILLBORN: { age: '0y', word: 'Stillborn' },
};
