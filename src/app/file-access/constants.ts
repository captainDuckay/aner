import { FileTypeFilter } from './models';

export const gedcomFileTypes: readonly FileTypeFilter[] = [
  { description: 'GEDCOM family tree', accept: { 'text/vnd.familysearch.gedcom': ['.ged'] } },
];
