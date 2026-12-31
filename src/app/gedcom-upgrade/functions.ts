import { fileNumberType, nameTypes, roles, voidPointer } from '../gedcom-versions/constants';
import { phraseTag, writeCode } from '../gedcom-versions/functions';
import {
  childWithTag,
  childrenWithTag,
  createRecord,
  pointerTo,
  referencedId,
  usesVersion7,
  valueOf,
} from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { createIds, withChildren } from '../tree-editing/functions';
import {
  attributeTags,
  contactTags,
  eventTags,
  fileNumberTags,
  media,
  namePieceTags,
  scripts,
  standardTags,
} from './constants';
import {
  Told,
  isExactDate,
  isPeriod,
  upgradeAge,
  upgradeDate,
  upgradeDegrees,
  upgradeFormat,
  upgradeLanguage,
  upgradePath,
} from './values';

interface Upgrade {
  readonly added: GedcomRecord[];
  readonly newId: (tag: string) => string;
  readonly newIds: ReadonlyMap<string, string>;
  readonly targets: ReadonlyMap<string, GedcomRecord>;
  readonly sources: Map<string, string>;
  readonly program: string;
}

const isPointer = (value: string): boolean => /^@[^@#\s][^@]*@$/.test(value.trim());

const isExtension = ({ tag }: GedcomRecord): boolean => tag.startsWith('_');

const asExtension = (record: GedcomRecord): GedcomRecord => ({ ...record, tag: `_${record.tag}` });

const without = (record: GedcomRecord, ...tags: readonly string[]): GedcomRecord =>
  withChildren(
    record,
    record.children.filter(({ tag }) => !tags.includes(tag)),
  );

const pick = (record: GedcomRecord, ...tags: readonly string[]): GedcomRecords =>
  record.children.filter(({ tag }) => tags.includes(tag));

const tell = (record: GedcomRecord, { value, phrase }: Told): GedcomRecord => ({
  ...record,
  value,
  children: [
    ...(phrase && !childWithTag(record, phraseTag) ? [createRecord(phraseTag, phrase)] : []),
    ...record.children,
  ],
});

const upgradeFile = (file: GedcomRecord, format: string): GedcomRecord => {
  const form = childWithTag(file, 'FORM');
  const kind = valueOf(form, 'TYPE') || valueOf(form, 'MEDI') || valueOf(file, 'TYPE');
  return {
    ...file,
    value: upgradePath(file.value),
    children: [
      createRecord(
        'FORM',
        upgradeFormat(file.value, form?.value.trim() || format),
        kind ? [writeCode(createRecord('MEDI', kind), media)] : [],
      ),
      ...without(file, 'FORM', 'TYPE').children,
    ],
  };
};

// Older files keep the name and the format beside the file. Version 7 keeps them with it.
const upgradeMedia = (object: GedcomRecord): GedcomRecord => {
  const files = childrenWithTag(object, 'FILE').filter(({ value }) => value.trim());
  const [title] = pick(object, 'TITL');
  return withChildren(without(object, 'FILE', 'FORM', 'TITL'), [
    ...files.map((file) => {
      const upgraded = upgradeFile(file, valueOf(object, 'FORM'));
      return title && !childWithTag(upgraded, 'TITL')
        ? withChildren(upgraded, [...upgraded.children, title])
        : upgraded;
    }),
    ...without(object, 'FILE', 'FORM', 'TITL').children,
  ]);
};

const hasFile = (object: GedcomRecord): boolean =>
  childrenWithTag(object, 'FILE').some(({ value }) => value.trim());

const giveName = (record: GedcomRecord): GedcomRecord =>
  valueOf(record, 'NAME')
    ? record
    : withChildren(record, [
        createRecord('NAME', translate('familyTree.nameUnknown')),
        ...without(record, 'NAME').children,
      ]);

const moveMediaOut = (link: GedcomRecord, upgrade: Upgrade): GedcomRecord => {
  if (!hasFile(link)) {
    return { ...withChildren(link, pick(link, 'TITL')), value: voidPointer };
  }
  const isAboutLink = (child: GedcomRecord) => child.tag === 'CROP' || isExtension(child);
  const id = upgrade.newId('OBJE');
  const object = withChildren(
    { ...link, value: '', id },
    link.children.filter((child) => !isAboutLink(child)),
  );
  upgrade.added.push(...upgradeRecord(object, undefined, upgrade));
  return { ...withChildren(link, link.children.filter(isAboutLink)), value: pointerTo(id) };
};

const moveSourceOut = (reference: GedcomRecord, upgrade: Upgrade): GedcomRecord => {
  const title = reference.value.trim();
  if (!title) return { ...reference, value: voidPointer };
  const known = upgrade.sources.get(title);
  const id = known ?? upgrade.newId('SOUR');
  if (!known) {
    upgrade.sources.set(title, id);
    upgrade.added.push(createRecord('SOUR', '', [createRecord('TITL', title)], id));
  }
  return { ...reference, value: pointerTo(id) };
};

const upgradeReference = (reference: GedcomRecord, upgrade: Upgrade): GedcomRecord => {
  const linked = isPointer(reference.value) ? reference : moveSourceOut(reference, upgrade);
  const texts = pick(linked, 'TEXT');
  if (texts.length === 0) return linked;
  const data = childWithTag(linked, 'DATA') ?? createRecord('DATA');
  return withChildren(linked, [
    ...without(linked, 'TEXT', 'DATA').children,
    withChildren(data, [...data.children, ...texts]),
  ]);
};

const splitPieces = (piece: GedcomRecord, name: string): GedcomRecords => {
  const parts = piece.value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return [piece];
  const isOnePiece =
    parts.every((part) => !part.includes(' ')) &&
    parts.filter((part) => name.includes(part)).length > 1;
  return (isOnePiece ? [parts.join(' ')] : parts).map((value) => ({ ...piece, value }));
};

const upgradeSpelling = (spelling: GedcomRecord): GedcomRecord => {
  const kind = valueOf(spelling, 'TYPE').toLowerCase();
  return {
    ...without(spelling, 'TYPE'),
    tag: 'TRAN',
    children: [createRecord('LANG', scripts[kind] ?? 'und'), ...without(spelling, 'TYPE').children],
  };
};

const upgradeNumber = (number: GedcomRecord, program: string): GedcomRecord => {
  const [, owner = '', value = number.value] =
    number.tag === 'RFN' ? (/^([^:]+):(.+)$/.exec(number.value) ?? []) : [];
  const issuer = number.tag === 'RIN' ? program : owner;
  const type = `${fileNumberType}${number.tag}${issuer && `#${encodeURIComponent(issuer)}`}`;
  return createRecord('EXID', value.trim(), [createRecord('TYPE', type)]);
};

const upgradeSex = (value: string): string => {
  const letter = value.trim().charAt(0).toUpperCase();
  return ['M', 'F', 'X'].includes(letter) ? letter : 'U';
};

const upgradeRestriction = (record: GedcomRecord): GedcomRecord => {
  const values = record.value.toUpperCase().split(/\s*,\s*/);
  const isKnown = values.every((value) => ['CONFIDENTIAL', 'LOCKED', 'PRIVACY'].includes(value));
  return isKnown ? { ...record, value: values.join(', ') } : asExtension(record);
};

const upgradePerson = (person: GedcomRecord): GedcomRecord => {
  const isOtherName = ({ tag, value }: GedcomRecord) => tag === 'ALIA' && !isPointer(value);
  const aliases = person.children
    .filter(isOtherName)
    .map(({ value, children }) =>
      createRecord('NAME', value, [createRecord('TYPE', nameTypes['aka']), ...children]),
    );
  // Version 7 has no contact details for a person, only for a place they lived.
  const contacts = pick(person, ...contactTags);
  const home = contacts.length > 0 ? [createRecord('RESI', '', contacts)] : [];
  const others = without(person, ...contactTags).children.filter((child) => !isOtherName(child));
  const end = others.findLastIndex(({ tag }) => tag === 'NAME') + 1;
  return withChildren(person, [...others.toSpliced(end, 0, ...aliases), ...home]);
};

const upgradeFamily = (family: GedcomRecord): GedcomRecord => {
  const husbands = pick(family, 'HUSB');
  if (husbands.length !== 2 || childWithTag(family, 'WIFE')) return family;
  return withChildren(
    family,
    family.children.map((child) => (child === husbands[1] ? { ...child, tag: 'WIFE' } : child)),
  );
};

const upgradeEvent = (event: GedcomRecord): GedcomRecord => {
  const value = event.value.trim();
  if (eventTags.has(event.tag) && value && value.toUpperCase() !== 'Y') {
    return withChildren({ ...event, value: '' }, [...event.children, createRecord('NOTE', value)]);
  }
  if (eventTags.has(event.tag)) return { ...event, value: value.toUpperCase() };
  const needsType = ['EVEN', 'FACT', 'IDNO'].includes(event.tag) && !valueOf(event, 'TYPE');
  const label = translate(event.tag === 'EVEN' ? 'common.event' : 'familyTree.fact');
  return needsType
    ? withChildren(event, [createRecord('TYPE', label), ...without(event, 'TYPE').children])
    : event;
};

const upgradeRoleInEvent = (role: GedcomRecord): GedcomRecord =>
  writeCode({ ...role, value: role.value.trim().replace(/^\((.*)\)$/, '$1') }, roles);

const upgradeCitedEvent = (event: GedcomRecord): GedcomRecord => {
  const tag = event.value.trim().toUpperCase();
  return eventTags.has(tag) || attributeTags.has(tag)
    ? { ...event, value: tag }
    : tell({ ...event, value: '' }, { value: 'EVEN', phrase: event.value.trim() });
};

const upgradePeriod = (date: GedcomRecord): GedcomRecord => {
  const { value } = upgradeDate(date);
  return isPeriod(value)
    ? { ...date, value }
    : tell(date, { value: '', phrase: date.value.trim() });
};

const upgradeRecordedEvents = (event: GedcomRecord): GedcomRecord => {
  const tags = event.value
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  return tags.length > 0 && tags.every((tag) => eventTags.has(tag) || attributeTags.has(tag))
    ? {
        ...event,
        value: tags.join(', '),
        children: event.children.map((child) =>
          child.tag === 'DATE' ? upgradePeriod(child) : child,
        ),
      }
    : asExtension(event);
};

const dayOfChange = (change: GedcomRecord): GedcomRecord => {
  const date = childWithTag(change, 'DATE');
  const value = date?.value.trim().toUpperCase().replace(/\s+/g, ' ') ?? '';
  if (!date || !isExactDate(value)) return asExtension(change);
  return withChildren(
    change,
    change.children.map((child) => (child === date ? { ...date, value } : child)),
  );
};

const upgradePosition = (map: GedcomRecord): GedcomRecord => {
  const [latitude, longitude] = [
    upgradeDegrees(valueOf(map, 'LATI'), 'NS'),
    upgradeDegrees(valueOf(map, 'LONG'), 'EW'),
  ];
  if (!latitude || !longitude) return asExtension(map);
  return withChildren(map, [
    createRecord('LATI', latitude),
    createRecord('LONG', longitude),
    ...without(map, 'LATI', 'LONG').children,
  ]);
};

const upgradeAssociate = (associate: GedcomRecord): GedcomRecord => {
  const kept = without(associate, 'TYPE');
  return pick(kept, 'RELA', 'ROLE').length > 0
    ? kept
    : withChildren(kept, [createRecord('RELA', 'Other'), ...kept.children]);
};

const upgradePointer = (record: GedcomRecord, upgrade: Upgrade): GedcomRecord | undefined => {
  const id = referencedId(record.value);
  const target = upgrade.targets.get(id);
  if (target?.tag === 'SUBN') return undefined;
  if (!target && isExtension(record)) return record;
  const isSharedNote = record.tag === 'NOTE' && target?.tag === 'NOTE';
  const newId = upgrade.newIds.get(id);
  return {
    ...record,
    tag: isSharedNote ? 'SNOTE' : record.tag,
    value: target && newId ? pointerTo(newId) : voidPointer,
  };
};

const isDated = (parentTag: string | undefined): boolean =>
  parentTag !== 'CHAN' && parentTag !== 'CREA' && parentTag !== 'HEAD';

const upgradeShape = (
  record: GedcomRecord,
  parent: GedcomRecord | undefined,
  upgrade: Upgrade,
): GedcomRecords => {
  const { tag, value } = record;
  const isInRecord = parent?.tag === 'INDI' || parent?.tag === 'FAM';
  if (parent && fileNumberTags.includes(tag)) return [upgradeNumber(record, upgrade.program)];
  if (isInRecord && (eventTags.has(tag) || attributeTags.has(tag))) return [upgradeEvent(record)];
  if (parent?.tag === 'NAME' && namePieceTags.includes(tag)) {
    return splitPieces(record, parent.value);
  }
  switch (parent ? `${parent.tag} ${tag}` : tag) {
    case 'INDI':
      return [upgradePerson(record)];
    case 'FAM':
      return [upgradeFamily(record)];
    case 'OBJE':
      return [hasFile(record) ? upgradeMedia(record) : asExtension(record)];
    case 'NOTE':
      return [{ ...record, tag: 'SNOTE' }];
    case 'REPO':
    case 'SUBM':
      return [giveName(record)];
    case 'SOUR EVEN':
      return [upgradeCitedEvent(record)];
    case 'EVEN ROLE':
      return [upgradeRoleInEvent(record)];
    case 'DATA EVEN':
      return [upgradeRecordedEvents(record)];
    case 'PLAC MAP':
      return [upgradePosition(record)];
    case 'FAMC STAT':
      return [{ ...record, value: value.toUpperCase() }];
    case 'CALN MEDI':
      return [writeCode(record, media)];
  }
  switch (parent && tag) {
    case 'OBJE':
      return [isPointer(value) ? record : moveMediaOut(record, upgrade)];
    case 'SOUR':
      return [parent?.tag === 'HEAD' ? record : upgradeReference(record, upgrade)];
    case 'REPO':
      return [value.trim() ? record : { ...record, value: voidPointer }];
    case 'ROMN':
    case 'FONE':
      return [upgradeSpelling(record)];
    case 'SEX':
      return [{ ...record, value: upgradeSex(value) }];
    case 'RESN':
      return [upgradeRestriction(record)];
    case 'QUAY':
      return [/^[0-3]$/.test(value.trim()) ? record : asExtension(record)];
    case 'AGE':
      return [tell(record, upgradeAge(value))];
    case 'CHAN':
    case 'CREA':
      return [dayOfChange(record)];
    case 'ASSO':
      return [upgradeAssociate(record)];
    case 'WAC':
      return [{ ...record, tag: 'INIL' }];
    case 'STAT':
      return [{ ...record, value: value.toUpperCase().replace(/[/-]/g, '_') }];
    case 'LANG': {
      const code = upgradeLanguage(value);
      return [code ? { ...record, value: code } : asExtension(record)];
    }
    case 'DATE':
      return [isDated(parent?.tag) ? tell(record, upgradeDate(record)) : record];
  }
  return [record];
};

const upgradeRecord = (
  record: GedcomRecord,
  parent: GedcomRecord | undefined,
  upgrade: Upgrade,
): GedcomRecords => {
  const pointed = isPointer(record.value) ? upgradePointer(record, upgrade) : record;
  if (!pointed) return [];
  const shaped = isExtension(pointed) ? [pointed] : upgradeShape(pointed, parent, upgrade);
  return shaped.map((shape) => {
    const known = standardTags.has(shape.tag) || isExtension(shape) ? shape : asExtension(shape);
    if (isExtension(known)) return upgradeExtension(known, upgrade);
    return withChildren(
      known,
      known.children.flatMap((child) => upgradeRecord(child, known, upgrade)),
    );
  });
};

const upgradeExtension = (record: GedcomRecord, upgrade: Upgrade): GedcomRecord => ({
  ...((isPointer(record.value) && upgradePointer(record, upgrade)) || record),
  children: record.children.map((child) => upgradeExtension(child, upgrade)),
});

const upgradeHead = (head: GedcomRecord, upgrade: Upgrade): GedcomRecord => {
  const kept = without(head, 'GEDC', 'CHAR', 'FILE', 'SUBN');
  return withChildren(head, [
    createRecord('GEDC', '', [createRecord('VERS', '7.0')]),
    ...kept.children.flatMap((child) => {
      if (child.tag !== 'DATE') return upgradeRecord(child, head, upgrade);
      const value = child.value.trim().toUpperCase();
      return isExactDate(value) ? [{ ...child, value }] : [];
    }),
  ]);
};

const chooseIds = (records: GedcomRecords): ReadonlyMap<string, string> => {
  const isAllowed = (id: string) => /^[A-Z0-9_]+$/.test(id) && id !== 'VOID';
  const ids = records.flatMap(({ id }) => id ?? []);
  const taken = new Set(ids.filter(isAllowed));
  return new Map(
    ids.map((id) => {
      if (isAllowed(id)) return [id, id];
      const plain = id.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      let [chosen, count] = [plain, 1];
      while (taken.has(chosen) || chosen === 'VOID') chosen = `${plain}_${++count}`;
      taken.add(chosen);
      return [id, chosen];
    }),
  );
};

export const upgradeToVersion7 = (records: GedcomRecords): GedcomRecords => {
  if (usesVersion7(records)) return records;
  const newIds = chooseIds(records);
  const head = records.find(({ tag }) => tag === 'HEAD') ?? createRecord('HEAD');
  const upgrade: Upgrade = {
    added: [],
    newId: createIds([...newIds.values()].map((id) => createRecord('', '', [], id))),
    newIds,
    targets: new Map(
      records.flatMap((record) =>
        record.id && (record.tag !== 'OBJE' || hasFile(record)) ? [[record.id, record]] : [],
      ),
    ),
    sources: new Map(),
    program: valueOf(head, 'SOUR'),
  };
  const upgraded = records
    .filter(({ tag }) => !['HEAD', 'SUBN', 'TRLR'].includes(tag))
    .flatMap((record) =>
      upgradeRecord({ ...record, id: newIds.get(record.id ?? '') }, undefined, upgrade),
    );
  return [upgradeHead(head, upgrade), ...upgraded, ...upgrade.added, createRecord('TRLR')];
};
