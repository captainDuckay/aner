import { Media } from '../family-tree/models';
import { describeCrop, thumbnailName } from '../photos/functions';
import { siteFile } from '../published-site/constants';
import { viewerFolder, viewerPage } from './constants';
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

const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const nameSite = (html: string, title: string): string =>
  html.replace(/<title>.*?<\/title>/s, () => `<title>${escapeHtml(title)}</title>`);

export const listContents = ({ site, photos }: PreparedSite): readonly SiteFile[] => [
  { path: siteFile, content: new Blob([JSON.stringify(site)], { type: 'application/json' }) },
  ...photos,
];

export const placeOnSite = (file: string): string => file.replace(viewerFolder, '');

export const isViewerPage = (file: string): boolean => file === `${viewerFolder}${viewerPage}`;
