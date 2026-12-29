import { globSync } from 'node:fs';
import { join } from 'node:path';

// IndexNow passes the addresses on to Bing, Yandex, Seznam, Naver and others. Google is not among
// them and reads the sitemap instead.
const service = 'https://api.indexnow.org/indexnow';
const pages = (process.env['PAGES'] ?? '').split(' ').filter(Boolean);
const [keyFile] = globSync('????????????????????????????????.txt', {
  cwd: join(import.meta.dirname, '../public'),
});

if (pages.length > 0) {
  const response = await fetch(service, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(pages[0]).host,
      key: keyFile.replace('.txt', ''),
      urlList: pages,
    }),
  });
  const outcome = `${response.status} for ${pages.length} pages: ${pages.join(' ')}`;
  console.log(response.ok ? outcome : `::warning::IndexNow answered ${outcome}`);
}
