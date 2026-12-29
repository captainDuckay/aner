import { describe, expect, it } from 'vite-plus/test';
import { isFailedDownload } from './functions';

describe('isFailedDownload', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://aner.app/chunk-a.js',
    'error loading dynamically imported module: https://aner.app/chunk-a.js',
    'Importing a module script failed.',
    'NG0750',
  ])('knows the words of each browser: %s', (message) => {
    expect(isFailedDownload(new TypeError(message))).toBe(true);
  });

  it('leaves every other failure alone', () => {
    expect(isFailedDownload(new TypeError('x is not a function'))).toBe(false);
    expect(isFailedDownload('Failed to fetch dynamically imported module')).toBe(false);
  });
});
