import { FileTypeFilter } from './models';

export const gedcomType = 'text/vnd.familysearch.gedcom';

export const gedcomFileTypes: readonly FileTypeFilter[] = [
  { description: 'GEDCOM family tree', accept: { [gedcomType]: ['.ged'] } },
];

export const treeFileTypes: readonly FileTypeFilter[] = [
  {
    description: 'Family tree',
    accept: {
      [gedcomType]: ['.ged', '.gedcom'],
      'application/zip': ['.zip', '.gdz'],
    },
  },
];

export const packageFileTypes: readonly FileTypeFilter[] = [
  { description: 'Family tree with photos', accept: { 'application/zip': ['.zip', '.gdz'] } },
];

export const treeExtensions: readonly string[] = ['.ged', '.gedcom', '.gdz', '.zip'];
