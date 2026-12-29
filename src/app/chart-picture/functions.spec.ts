import { describe, expect, it } from 'vite-plus/test';
import { longestPictureSide, mostPicturePixels } from './constants';
import { findCoverCrop, isReadableAsPicture, measurePicture } from './functions';

describe('measurePicture', () => {
  it('draws a small chart at three times its size, with room around it', () => {
    expect(measurePicture({ width: 968, height: 468 })).toEqual({
      width: 3000,
      height: 1500,
      scale: 3,
    });
  });

  it('stays within what browsers can draw', () => {
    for (const bounds of [
      { width: 9000, height: 9000 },
      { width: 60_000, height: 800 },
    ]) {
      const { width, height } = measurePicture(bounds);
      expect(width * height).toBeLessThanOrEqual(mostPicturePixels);
      expect(Math.max(width, height)).toBeLessThanOrEqual(longestPictureSide);
    }
  });
});

describe('isReadableAsPicture', () => {
  it('refuses a chart whose names would be too small to read', () => {
    expect(isReadableAsPicture({ left: 0, top: 0, width: 20_000, height: 1500 })).toBe(true);
    expect(isReadableAsPicture({ left: 0, top: 0, width: 900_000, height: 1500 })).toBe(false);
  });
});

describe('findCoverCrop', () => {
  it('takes the middle of a wide photo for a tall frame', () => {
    expect(findCoverCrop({ width: 400, height: 200 }, { width: 50, height: 100 })).toEqual([
      150, 0, 100, 200,
    ]);
  });
});
