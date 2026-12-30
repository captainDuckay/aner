import { translate } from '../language/functions';
import { TextFile } from '../person-pages/models';
import { escapeHtml } from '../text/functions';
import { frontPage, mostAddressesInSitemap } from './constants';
import { FinishedSiteInput } from './models';

// Reads an address the way people write it. It is empty when nothing is written, and missing when it
// is not an address.
export const readAddress = (written: string): string | undefined => {
  const text = written.trim();
  if (!text) return '';
  const address = URL.parse(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  if (!address || !/^https?:$/.test(address.protocol) || !address.hostname.includes('.')) {
    return undefined;
  }
  if (address.username || address.password) return undefined;
  return `${address.origin}${address.pathname.replace(/\/*$/, '/')}`;
};

const writeFrontPage = ({ site, address, page }: FinishedSiteInput): string => {
  const title = escapeHtml(site.title);
  const description = escapeHtml(site.description);
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    address && `<meta property="og:url" content="${escapeHtml(address)}" />`,
    address && `<link rel="canonical" href="${escapeHtml(address)}" />`,
    !site.allowsSearch && '<meta name="robots" content="noindex" />',
  ].filter(Boolean);
  return page.replace(/<title>[^<]*<\/title>/, () => head.join('\n    '));
};

// Like viewer-image/site.conf, in the form that Cloudflare and Netlify read. A file can be missing for
// a moment while a new version spreads, and these headers follow that answer too, so it is not kept.
const writeHeaders = (allowsSearch: boolean): string => {
  const isKept = '  Cache-Control: public, max-age=60, stale-while-revalidate=31536000';
  return [
    '/*',
    '  Referrer-Policy: no-referrer',
    '  X-Content-Type-Options: nosniff',
    ...(allowsSearch ? [] : ['  X-Robots-Tag: noindex']),
    ...['chunk-', 'main-', 'media/', 'map/', 'history/', 'scenes/'].flatMap((start) => [
      `/${start}*`,
      isKept,
    ]),
    '/people/*',
    "  Content-Security-Policy: default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'",
    '',
  ].join('\n');
};

const writeSitemap = (address: string, personPages: readonly string[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...['', ...personPages.map((path) => path.replace(/index\.html$/, ''))]
      .slice(0, mostAddressesInSitemap)
      .map((path) => `<url><loc>${escapeHtml(address + path)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

// Without this page, Cloudflare answers with the front page wherever there is nothing.
const writeNotFound = (title: string, address: string | undefined): string => {
  const root = address ? new URL(address).pathname : '/';
  return [
    '<!doctype html>',
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(title)}</title>`,
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<meta name="robots" content="noindex" />',
    `<link rel="stylesheet" href="${escapeHtml(root)}people.css" />`,
    `<h1>${escapeHtml(translate('finishedSite.notHere'))}</h1>`,
    `<p><a class="button" href="${escapeHtml(root)}">${escapeHtml(translate('personPages.openTree'))}</a></p>`,
    '',
  ].join('\n');
};

// What the image in viewer-image/ does when it starts, for hosts that only take finished files.
export const finishSite = (input: FinishedSiteInput): readonly TextFile[] => {
  const { site, address, personPages } = input;
  const files = [
    { path: frontPage, text: writeFrontPage(input) },
    { path: '404.html', text: writeNotFound(site.title, address) },
    { path: '_headers', text: writeHeaders(site.allowsSearch) },
  ];
  if (!site.allowsSearch) return files;
  const sitemap = address ? `Sitemap: ${address}sitemap.xml\n` : '';
  files.push({ path: 'robots.txt', text: `User-agent: *\nAllow: /\n${sitemap}` });
  if (address) files.push({ path: 'sitemap.xml', text: writeSitemap(address, personPages) });
  return files;
};
