import { describe, expect, it } from 'vite-plus/test';
import { readGivenFile } from './functions';

describe('readGivenFile', () => {
  it.each([['aGVq'], ['data:application/pdf;base64,aGVq']])('reads %s', async (content) => {
    const file = readGivenFile('letter.pdf', content);
    expect(file?.type).toBe('application/pdf');
    expect(await file?.text()).toBe('hej');
  });

  it('is nothing when the content is empty or not base64', () => {
    expect(readGivenFile('letter.pdf', '')).toBeUndefined();
    expect(readGivenFile('letter.pdf', '{"not": "base64"}')).toBeUndefined();
  });
});
