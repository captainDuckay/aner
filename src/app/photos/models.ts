import { Crop } from '../family-tree/models';

export interface Picture {
  readonly file: string;
  readonly crop?: Crop;
  readonly isSmall?: boolean;
}
