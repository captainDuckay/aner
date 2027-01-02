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

// These are large and not everyone opens them, so they are only kept once they have been used.
const largeFolders = ['map/', 'history/', 'scenes/', 'pdf/', 'avif/'];

const fetchAndKeep = async (cache, request) => {
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
};

const answer = async (request) => {
  const current = await caches.open(cacheName);
  const saved = (await current.match(request)) ?? (await caches.match(request));
  if (saved) return saved;
  return largeFolders.some((folder) => request.url.startsWith(registration.scope + folder))
    ? fetchAndKeep(current, request)
    : fetch(request);
};

// Danish had addresses of its own until version 0.13. Older files still answer to them.
const formerAddress = `${registration.scope}da/`;

addEventListener('install', (event) => event.waitUntil(save()));
addEventListener('activate', (event) => event.waitUntil(takeOver()));
addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method !== 'GET' || !url.startsWith(registration.scope)) return;
  event.respondWith(
    url.startsWith(formerAddress)
      ? Response.redirect(url.replace(formerAddress, registration.scope), 301)
      : answer(event.request),
  );
});
