export const gedcomType = 'text/vnd.familysearch.gedcom';

export const packageTypes = { 'application/zip': ['.zip', '.gdz'] };

export const backupExtension = '.aner';

export const backupTypes = { 'application/vnd.aner.backup+zip': [backupExtension] };

export const treeExtensions: readonly string[] = [
  '.ged',
  '.gedcom',
  '.gdz',
  '.zip',
  backupExtension,
];
