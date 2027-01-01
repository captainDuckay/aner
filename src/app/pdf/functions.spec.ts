import { describe, expect, it } from 'vite-plus/test';
import { mostPixels } from './constants';
import { widthToDraw } from './functions';

describe('widthToDraw', () => {
  it('is what was asked for, until the canvas would be too large to show', () => {
    expect(widthToDraw(2000, 1.4)).toBe(2000);
    const widest = widthToDraw(9000, 1.4);
    expect(widest * widest * 1.4).toBeLessThanOrEqual(mostPixels);
    expect(widest).toBeGreaterThan(3000);
  });
});
