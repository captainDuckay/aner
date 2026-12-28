import { SavedTree } from './models';

export const hasUnkeptChanges = ({ changedAt, keptAt }: SavedTree): boolean => changedAt > keptAt;

export const titleFromFileName = (fileName: string): string => {
  const label = fileName
    .replace(/\.(?:ged|gedcom|txt)$/i, '')
    .replace(/^\d{4}-\d{2}-\d{2}[-_ ]?/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : 'Family tree';
};

export const fileNameFor = (title: string): string => {
  const name = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${name || 'Family tree'}.ged`;
};
