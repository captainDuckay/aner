const cacheName = 'aner-/* version */';
const files = [/* files */];
const versionsKept = 3;

const save = async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(
    files.map(
      (file) => new Request(file, { cache: /-\w{8}\./.test(file) ? 'default' : 'no-cache' }),
    ),
  );
  await skipWaiting();
};

// A tab can stay open while newer versions arrive, and still needs the files of its own.
const takeOver = async () => {
  const names = await caches.keys();
  const outdated = names.filter((name) => name.startsWith('aner-')).slice(0, -versionsKept);
  const fromBefore = names.filter((name) => name.startsWith('ngsw:'));
  await Promise.all([...outdated, ...fromBefore].map((name) => caches.delete(name)));
  await clients.claim();
};

const answer = async (request) => {
  const current = await caches.open(cacheName);
  return (await current.match(request)) ?? (await caches.match(request)) ?? fetch(request);
};

addEventListener('install', (event) => event.waitUntil(save()));
addEventListener('activate', (event) => event.waitUntil(takeOver()));
addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method === 'GET' && url.startsWith(registration.scope))
    event.respondWith(answer(event.request));
});
