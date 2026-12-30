import { createHash } from 'node:crypto';
import {
  cpSync,
  globSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';

const site = join(import.meta.dirname, '../dist/aner/browser');
const treeSource = 'src/app/workspace/workspace.routes.ts';
const languages = globSync('*.json', { cwd: join(import.meta.dirname, '../src/translations') }).map(
  (file) => file.replace('.json', ''),
);
const otherLanguages = languages.filter((language) => language !== 'en');
const frontPage = 'index.html';
const translatedPages = 'pages';

const findMainFont = (folder: string): string =>
  globSync('media/familjen-grotesk-latin-wght-normal-*.woff2', { cwd: folder })[0];

interface OutputFile {
  readonly entryPoint?: string;
  readonly imports: readonly { readonly path: string; readonly kind: string }[];
}

const readOutputs = (folder: string): Readonly<Record<string, OutputFile>> =>
  (
    JSON.parse(readFileSync(join(folder, 'browser-stats.json'), 'utf8')) as {
      readonly outputs: Readonly<Record<string, OutputFile>>;
    }
  ).outputs;

const outputs = readOutputs(join(site, '..'));

const listTreeFiles = (): readonly string[] => {
  const files = Object.keys(outputs).filter((file) => outputs[file].entryPoint === treeSource);
  for (const file of files) {
    for (const { path, kind } of outputs[file]?.imports ?? []) {
      if (kind === 'import-statement' && !files.includes(path)) files.push(path);
    }
  }
  return files.filter((file) => outputs[file]?.entryPoint !== 'src/main.ts');
};

const listLanguageFiles = (built: Readonly<Record<string, OutputFile>>): Record<string, string> =>
  Object.fromEntries(
    languages.flatMap((language) =>
      Object.keys(built)
        .filter((file) => built[file]?.entryPoint === `src/translations/${language}.json`)
        .map((file) => [language, file]),
    ),
  );

// The pages to read are finished HTML, so the app has no use for their texts.
// The name follows the content, since browsers keep a file for as long as its name stays.
const keepAppTexts = async (folder: string, file: string): Promise<string> => {
  const scripts = globSync('{main,chunk}-*.js', { cwd: folder }).map((script) => ({
    script,
    code: readFileSync(join(folder, script), 'utf8'),
  }));
  const { default: texts } = (await import(join(folder, file))) as {
    readonly default: Readonly<Record<string, unknown>>;
  };
  const isUsed = (group: string) =>
    scripts.some(({ code }) => new RegExp(`["'\`]${group}\\.`).test(code));
  const used = Object.entries(texts).filter(([group]) => isUsed(group));
  const content = `export default ${JSON.stringify(Object.fromEntries(used))};`;
  const name = `chunk-${createHash('sha256').update(content).digest('hex').slice(0, 8)}.js`;

  rmSync(join(folder, file));
  writeFileSync(join(folder, name), content);
  for (const { script, code } of scripts) {
    if (script !== file && code.includes(file)) {
      writeFileSync(join(folder, script), code.replaceAll(file, name));
    }
  }
  return name;
};

const keepUsedTexts = async (
  folder: string,
  built: Readonly<Record<string, OutputFile>>,
): Promise<Record<string, string>> => {
  const files = listLanguageFiles(built);
  for (const language of languages) {
    files[language] = await keepAppTexts(folder, files[language]);
  }
  return files;
};

const languageFiles = await keepUsedTexts(site, outputs);

const withoutBrackets = (value: unknown): string => JSON.stringify(value).slice(1, -1);

const namePreloads = (
  html: string,
  treeFiles: readonly string[],
  textFiles: Readonly<Record<string, string>>,
): string =>
  html
    .replace('/* tree files */', () => withoutBrackets(treeFiles))
    .replace('/* language files */', () => withoutBrackets(textFiles));

const inlineStyles = (folder: string, html: string): string =>
  html.replace(
    /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
    (_, file: string) =>
      `<link rel="preload" href="${findMainFont(folder)}" as="font" type="font/woff2" crossorigin>` +
      `<style>${readFileSync(join(folder, file), 'utf8').trim()}</style>`,
  );

const hashOf = (script: string): string =>
  `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

// The development server runs the page as it is in src, so there every inline script is allowed.
const allowInlineScripts = (html: string): string => {
  const scripts = html.matchAll(
    /<script(?: id="settings-script"| type="text\/javascript"[^>]*)?>(.*?)<\/script>/gs,
  );
  const hashes = [...scripts].map(([, script = '']) => hashOf(script));
  return html.replace(
    "script-src 'self' 'unsafe-inline'",
    ["script-src 'self'", ...hashes].join(' '),
  );
};

const removeCode = (html: string): string =>
  html
    .replace(/\s*<script(?! id="settings-script").*?<\/script>/gs, '')
    .replace(/<link rel="modulepreload"[^>]*>/g, '')
    .replace(/ (?:ngh|jsaction|ng-version|ng-server-context)="[^"]*"/g, '');

// The state tells the app how to take over the front page, and is different in every language.
const removeRunningScripts = (html: string): string =>
  html.replace(/<script(?! id="ng-state").*?<\/script>/gs, '');

const nameOf = (page: string): string => page.replace(/(?:\/index)?\.html$/, '');

// Every page has one address. What it says in another language is a file that the page asks for.
const saveTranslation = (page: string, language: string): string => {
  const html = readFileSync(join(site, language, page), 'utf8');
  const [title = ''] = /<title>.*?<\/title>/s.exec(html) ?? [];
  const [body = ''] = /<body.*<\/body>/s.exec(html) ?? [];
  const content = title + (page === frontPage ? removeRunningScripts(body) : removeCode(body));
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 8);
  const file = `${translatedPages}/${language}/${nameOf(page)}-${hash}.txt`;
  writeFileSync(join(site, file), content);
  return file;
};

const nameTranslations = (page: string, html: string): string =>
  html.replace('/* translated pages */', () =>
    withoutBrackets(
      Object.fromEntries(
        otherLanguages.map((language) => [language, saveTranslation(page, language)]),
      ),
    ),
  );

const linkFrom = (page: string, html: string): string => {
  const root = relative(dirname(page), '.') || '.';
  return html.replace(/<base href="\/"\s*\/?>/, `<base href="${root}/">`);
};

const finish = (page: string, html: string): string => {
  const translated = nameTranslations(page, inlineStyles(site, html));
  if (page === frontPage) {
    const preloaded = namePreloads(translated, listTreeFiles(), languageFiles);
    return linkFrom(page, allowInlineScripts(preloaded));
  }
  const finished = allowInlineScripts(removeCode(translated)).replace(
    "script-src 'self' ",
    'script-src ',
  );
  return page === '404.html' ? finished : linkFrom(page, finished);
};

for (const folder of ['', ...otherLanguages]) {
  renameSync(join(site, folder, '404/index.html'), join(site, folder, '404.html'));
  rmdirSync(join(site, folder, '404'));
}
rmSync(join(site, 'index.csr.html'));

const isTranslated = (page: string): boolean =>
  otherLanguages.some((language) => page.startsWith(`${language}/`));
const pages = globSync('**/*.html', { cwd: site }).filter((page) => !isTranslated(page));
for (const language of otherLanguages) {
  mkdirSync(join(site, translatedPages, language), { recursive: true });
}
for (const page of pages) {
  const file = join(site, page);
  writeFileSync(file, finish(page, readFileSync(file, 'utf8')));
}
for (const language of otherLanguages) rmSync(join(site, language), { recursive: true });

const savedForOffline = [
  'main-*.js',
  'chunk-*.js',
  `${translatedPages}/*/index-*.txt`,
  'media/*',
  'examples/*',
  'icon.svg',
  'manifest.webmanifest',
];

const offlineFiles = globSync(savedForOffline, { cwd: site }).sort();
const version = createHash('sha256');
for (const file of [frontPage, ...offlineFiles]) version.update(readFileSync(join(site, file)));

writeFileSync(
  join(site, 'offline.js'),
  readFileSync(join(import.meta.dirname, '../src/offline.js'), 'utf8')
    .replace('/* version */', version.digest('hex').slice(0, 12))
    .replace('/* files */', () => ['./', ...offlineFiles].map((file) => `'${file}'`).join(', ')),
);

const addresses = pages
  .map((page) =>
    /<link rel="canonical" href="([^"]+)">/.exec(readFileSync(join(site, page), 'utf8')),
  )
  .flatMap((match) => match?.[1] ?? [])
  .sort();

writeFileSync(
  join(site, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...addresses.map((address) => `  <url><loc>${address}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n'),
);

// People who publish their tree get this viewer with it. It is a site of its own, without the
// parts that change a tree, and shares the large files with the rest of aner.app.
const viewerBuild = join(site, '../../viewer');
const viewer = join(site, 'viewer');
const sharedFolders = ['map', 'history', 'scenes'];

const finishViewer = (html: string, textFiles: Readonly<Record<string, string>>): string => {
  const onlyForAner =
    /\s*<(?:meta\s+(?:http-equiv="origin-trial"|name="description")|link rel="manifest")[^>]*>/g;
  const preloaded = namePreloads(html.replace(onlyForAner, ''), [], textFiles);
  return linkFrom(frontPage, allowInlineScripts(inlineStyles(viewer, preloaded)));
};

cpSync(join(viewerBuild, 'browser'), viewer, { recursive: true });
const viewerTexts = await keepUsedTexts(viewer, readOutputs(viewerBuild));
const viewerPage = join(viewer, frontPage);
writeFileSync(viewerPage, finishViewer(readFileSync(viewerPage, 'utf8'), viewerTexts));
for (const file of globSync('styles-*.css', { cwd: viewer })) rmSync(join(viewer, file));
cpSync(join(viewerBuild, '3rdpartylicenses.txt'), join(viewer, 'licences.txt'));

const listFilesIn = (folders: string): readonly string[] =>
  globSync(folders, { cwd: site, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(site, join(entry.parentPath, entry.name)))
    .sort();

writeFileSync(
  join(viewer, 'files.json'),
  JSON.stringify([
    ...listFilesIn('viewer/**'),
    ...sharedFolders.flatMap((folder) => listFilesIn(`${folder}/**`)),
  ]),
);
