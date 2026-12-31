import { usesVersion7 } from '../gedcom/functions';
import { GedcomRecords } from '../gedcom/types';
import { translate } from '../language/functions';
import { StoredTree } from './models';

export const hasUnsavedChanges = ({ changedAt, keptAt }: StoredTree): boolean => changedAt > keptAt;

export const hasUnsavedPhotos = ({ photosChangedAt = 0, photosKeptAt = 0 }: StoredTree): boolean =>
  photosChangedAt > photosKeptAt;

export const titleFromFileName = (fileName: string): string => {
  const label = fileName
    .replace(/\.(?:ged|gedcom|gdz|zip|txt)$/i, '')
    .replace(/^\d{4}-\d{2}-\d{2}[-_ ]?/, '')
    .replace(/(?:[-_+]|%20)+/g, ' ')
    .trim();
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : translate('common.familyTree');
};

export const fileNameFor = (title: string, extension = '.ged'): string => {
  const name = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${name || translate('common.familyTree')}${extension}`;
};

export const isPackage = (fileName: string): boolean => /\.(?:gdz|zip)$/i.test(fileName);

export const packageExtension = (records: GedcomRecords): string =>
  usesVersion7(records) ? '.gdz' : '.zip';
