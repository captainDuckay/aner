import { PhotoSource } from '../photo-archive/models';
import { GedcomRecords } from '../gedcom/types';

export interface UnpackedTree {
  readonly data: ArrayBuffer;
  photosFor(records: GedcomRecords): readonly PhotoSource[];
}
