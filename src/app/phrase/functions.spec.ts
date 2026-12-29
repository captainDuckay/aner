import { describe, expect, it } from 'vite-plus/test';
import { splitPhrase } from './functions';

describe('splitPhrase', () => {
  it('finds the marked words and keeps the spaces around them', () => {
    expect(
      splitPhrase('Aner is <link>open source</link> under the <strong>MIT</strong> licence.'),
    ).toEqual([
      { text: 'Aner is ', mark: '' },
      { text: 'open source', mark: 'link' },
      { text: ' under the ', mark: '' },
      { text: 'MIT', mark: 'strong' },
      { text: ' licence.', mark: '' },
    ]);
  });
});
