import { describe, expect, it } from 'vite-plus/test';
import { PublishedSite } from '../published-site/models';
import { finishSite, readAddress } from './functions';

const site: PublishedSite = {
  format: 1,
  allowsSearch: true,
  title: '<Lind> & "$1"',
  description: 'A family',
  publishedAt: 0,
  gedcom: '0 HEAD',
  photos: [],
  thumbnails: {},
};

const finish = (address: string | undefined, allowsSearch = true): ReadonlyMap<string, string> =>
  new Map(
    finishSite({
      site: { ...site, allowsSearch },
      address,
      page: '<head><title>Aner</title></head><app-root></app-root>',
      personPages: allowsSearch ? ['people/index.html', 'people/ane-I1/index.html'] : [],
    }).map(({ path, text }) => [path, text]),
  );

describe('readAddress', () => {
  it.each([
    ['', ''],
    ['family.example.com', 'https://family.example.com/'],
    [' https://family.example.com ', 'https://family.example.com/'],
    ['http://example.com/family?a=1#b', 'http://example.com/family/'],
    ['slægten.dk', 'https://xn--slgten-qua.dk/'],
    ['the family', undefined],
    ['family', undefined],
    ['ftp://example.com', undefined],
    ['https://me:secret@example.com', undefined],
  ])('reads %j as %j', (written, address) => {
    expect(readAddress(written)).toBe(address);
  });
});

describe('finishSite', () => {
  it('writes the name and the address in the front page, and leaves the rest', () => {
    const page = finish('https://family.example/').get('index.html');
    expect(page).toContain('<title>&lt;Lind&gt; &amp; &quot;$1&quot;</title>');
    expect(page).toContain('<link rel="canonical" href="https://family.example/" />');
    expect(page).toContain('<app-root></app-root>');
    expect(page).not.toContain('noindex');
  });

  it('leads search engines to every page', () => {
    const files = finish('https://family.example/');
    expect(files.get('robots.txt')).toContain('Sitemap: https://family.example/sitemap.xml');
    expect(files.get('sitemap.xml')).toContain('<loc>https://family.example/people/ane-I1/</loc>');
    expect(files.get('_headers')).not.toContain('noindex');
  });

  it('keeps search engines out when the owner wants that', () => {
    const files = finish('https://family.example/', false);
    expect([...files.keys()]).toEqual(['index.html', '404.html', '_headers']);
    expect(files.get('index.html')).toContain('<meta name="robots" content="noindex" />');
    expect(files.get('_headers')).toContain('X-Robots-Tag: noindex');
  });

  it('leaves out what needs the address when it is not known', () => {
    const files = finish(undefined);
    expect(files.has('sitemap.xml')).toBe(false);
    expect([...files.values()].join()).not.toMatch(/canonical|og:url|Sitemap|undefined/);
  });
});
