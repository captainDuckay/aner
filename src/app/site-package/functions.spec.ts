import { describe, expect, it } from 'vite-plus/test';
import { Media } from '../family-tree/models';
import { listPhotos } from './functions';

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
