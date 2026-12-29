import {
  childWithTag,
  createRecord,
  pointerTo,
  referencedId,
  usesVersion7,
} from '../gedcom/functions';
import { GedcomRecord } from '../gedcom/models';
import { GedcomRecords } from '../gedcom/types';
import {
  addChild,
  addRecord,
  changeRecord,
  findRecord,
  nextId,
  replaceChildAt,
  setChildValue,
  withChildren,
} from '../tree-editing/functions';
import { NewPhoto } from './models';

const formatOf = (file: string): string =>
  (/\.(\w+)$/.exec(file)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');

const linkPhoto = (records: GedcomRecords, ownerId: string, link: GedcomRecord): GedcomRecords =>
  changeRecord(records, ownerId, (owner) => addChild(owner, link));

const addPhoto = (
  records: GedcomRecords,
  ownerId: string,
  { file, type, title }: NewPhoto,
): GedcomRecords => {
  if (!usesVersion7(records)) {
    const content = createRecord('FILE', file, [createRecord('FORM', formatOf(file))]);
    return linkPhoto(
      records,
      ownerId,
      setChildValue(createRecord('OBJE', '', [content]), 'TITL', title ?? ''),
    );
  }
  const id = nextId(records, 'O');
  const content = setChildValue(
    createRecord('FILE', file, [createRecord('FORM', type)]),
    'TITL',
    title ?? '',
  );
  return linkPhoto(
    addRecord(records, createRecord('OBJE', '', [content], id)),
    ownerId,
    createRecord('OBJE', pointerTo(id)),
  );
};

export const addPhotos = (
  records: GedcomRecords,
  ownerId: string,
  photos: readonly NewPhoto[],
): GedcomRecords =>
  photos.reduce<GedcomRecords>((current, photo) => addPhoto(current, ownerId, photo), records);

const captionInFile = (media: GedcomRecord, caption: string): GedcomRecord => {
  const index = media.children.findIndex(({ tag }) => tag === 'FILE');
  return index < 0
    ? media
    : replaceChildAt(media, index, setChildValue(media.children[index], 'TITL', caption));
};

export const captionPhoto = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
  caption: string,
): GedcomRecords => {
  const link = findRecord(records, ownerId)?.children[index];
  if (!link) return records;
  const mediaId = referencedId(link.value);
  const isTitledHere = !mediaId || childWithTag(link, 'TITL') !== undefined;
  if (isTitledHere) {
    return changeRecord(records, ownerId, (owner) =>
      replaceChildAt(owner, index, setChildValue(link, 'TITL', caption)),
    );
  }
  return changeRecord(records, mediaId, (media) =>
    childWithTag(media, 'TITL')
      ? setChildValue(media, 'TITL', caption)
      : captionInFile(media, caption),
  );
};

const markPreferred = (link: GedcomRecord, isPreferred: boolean): GedcomRecord =>
  setChildValue(link, '_PRIM', isPreferred ? 'Y' : '');

export const preferPhoto = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
): GedcomRecords =>
  changeRecord(records, ownerId, (owner) => {
    const chosen = owner.children[index];
    const links = owner.children.filter(({ tag }) => tag === 'OBJE');
    const usesMark = links.some((link) => childWithTag(link, '_PRIM'));
    const ordered = [chosen, ...links.filter((link) => link !== chosen)].map((link) =>
      usesMark ? markPreferred(link, link === chosen) : link,
    );
    return withChildren(
      owner,
      owner.children.map((child) => (child.tag === 'OBJE' ? (ordered.shift() ?? child) : child)),
    );
  });

const mentions = (record: GedcomRecord, pointer: string): boolean =>
  record.value === pointer || record.children.some((child) => mentions(child, pointer));

export const removePhoto = (
  records: GedcomRecords,
  ownerId: string,
  index: number,
): GedcomRecords => {
  const link = findRecord(records, ownerId)?.children[index];
  const remaining = changeRecord(records, ownerId, (owner) =>
    replaceChildAt(owner, index, undefined),
  );
  const pointer = link?.value ?? '';
  const isStillUsed = !pointer || remaining.some((record) => mentions(record, pointer));
  return isStillUsed
    ? remaining
    : remaining.filter(({ id, tag }) => tag !== 'OBJE' || id !== referencedId(pointer));
};
