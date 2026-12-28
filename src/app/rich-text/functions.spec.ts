import { expect, it } from 'vite-plus/test';
import { splitLinks } from './functions';

it('shows a link by its site and leaves the full stop outside', () => {
  const url = 'https://arkivalieronline.rigsarkivet.dk/da/billedviser?epid=1#2,3';
  expect(splitLinks(`Se ${url}.`)).toEqual([
    { text: 'Se ', url: undefined },
    { text: 'arkivalieronline.rigsarkivet.dk', url },
    { text: '.', url: undefined },
  ]);
});
