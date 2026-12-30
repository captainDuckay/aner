import { Media } from '../family-tree/models';
import { describeCrop, thumbnailName } from '../photos/functions';
import { TextFile } from '../person-pages/models';
import { siteFile } from '../published-site/constants';
import { PreparedSite, PublicPhoto, SiteFile } from './models';

// Each part of a photo that is shown gets a small picture, so a chart does not fetch the large ones.
export const listPhotos = (media: readonly Media[]): readonly PublicPhoto[] =>
  [...Map.groupBy(media, ({ file }) => file)].map(([file, uses]) => ({
    file,
    crops: [
      ...new Map(
        uses.map(({ crop }) => {
          const name = thumbnailName(file, describeCrop(crop));
          return [name, { name, crop }] as const;
        }),
      ).values(),
    ],
  }));

export const toFile = ({ path, text }: TextFile): SiteFile => ({ path, content: new Blob([text]) });

export const listContents = ({ site, photos }: PreparedSite): readonly SiteFile[] => [
  { path: siteFile, content: new Blob([JSON.stringify(site)], { type: 'application/json' }) },
  ...photos,
];
