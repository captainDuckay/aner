import { describe, expect, it } from 'vite-plus/test';
import { Media } from '../family-tree/models';
import { listPhotos, nameSite, placeOnSite } from './functions';

const media = (file: string, crop?: Media['crop']): Media => ({
  key: file,
  ownerId: 'I1',
  index: 0,
  title: '',
  file,
  format: '',
  isPreferred: false,
  crop,
});

describe('listPhotos', () => {
  it('lists each photo once, with every part of it that is shown', () => {
    const face = { left: 1, top: 2, width: 3, height: 4 };
    const photos = listPhotos([
      media('a.jpg'),
      media('b.jpg'),
      media('a.jpg', face),
      media('a.jpg'),
    ]);
    expect(photos.map(({ file, crops }) => [file, crops.map(({ name }) => name)])).toEqual([
      ['a.jpg', ['a.jpg|', 'a.jpg|1,2,3,4']],
      ['b.jpg', ['b.jpg|']],
    ]);
  });
});

describe('nameSite', () => {
  it('writes the name as text, whatever is in it', () => {
    expect(nameSite('<title>Aner</title>', '<b>$& Søn</b>')).toBe(
      '<title>&lt;b&gt;$&amp; Søn&lt;/b&gt;</title>',
    );
  });
});

describe('placeOnSite', () => {
  it('puts the viewer at the top, beside the shared files', () => {
    expect(
      ['viewer/index.html', 'viewer/media/a.woff2', 'map/2/land.json'].map(placeOnSite),
    ).toEqual(['index.html', 'media/a.woff2', 'map/2/land.json']);
  });
});
