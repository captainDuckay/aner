import { Crop, FamilyTree } from '../family-tree/models';
import { PublishedSite } from '../published-site/models';

export interface SiteFile {
  readonly path: string;
  readonly content: Blob;
}

export interface PreparedSite {
  readonly site: PublishedSite;
  readonly tree: FamilyTree;
  readonly photos: readonly SiteFile[];
}

export interface PublicPhoto {
  readonly file: string;
  readonly crops: readonly PublicCrop[];
}

export interface PublicCrop {
  readonly name: string;
  readonly crop: Crop | undefined;
}

export interface SiteChoices {
  readonly title: string;
  readonly allowsSearch: boolean;
}
