import type { FilmWords } from './words.ts';

interface Camera {
  readonly at: number;
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

interface Scene {
  readonly from: number;
  readonly to: number;
  readonly element: HTMLElement;
  readonly app: HTMLIFrameElement;
  readonly path: readonly Camera[];
  readonly draw?: (time: number) => void;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

declare global {
  interface Window {
    readonly film: { readonly words: FilmWords; readonly linden: string; readonly large: string };
    isReady?: boolean;
    seek: (time: number) => void;
  }
}

const { words, linden, large } = window.film;
const crossfade = 0.45;
const cardWidth = 176;
const cardHeight = 84;
const isWide = innerWidth > innerHeight;
const area = isWide
  ? { left: 384, top: 0, width: innerWidth - 384, height: innerHeight }
  : { left: 0, top: 176, width: innerWidth, height: innerHeight - 176 };
const familyColors = ['#257de0', '#008a17', '#f2a600', '#ee7fac'];

const between = (time: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (time - from) / (to - from)));
const smooth = (part: number): number =>
  part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
const settle = (part: number): number => 1 - (1 - part) ** 4;
const spring = (part: number): number => 1 + 2.2 * (part - 1) ** 3 + 1.2 * (part - 1) ** 2;
const mix = (from: number, to: number, part: number): number => from + (to - from) * part;
const shown = (time: number, from: number, to: number, fade = crossfade): number =>
  Math.min(between(time, from, from + fade), 1 - between(time, to - fade, to));

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} is not on the stage`);
  return element;
};

const until = async <T>(look: () => T | null | undefined | false): Promise<T> => {
  const givenUpAt = performance.now() + 20_000;
  for (;;) {
    const found = look();
    if (found) return found;
    if (performance.now() > givenUpAt) throw new Error(`Never found: ${look.toString()}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

const openApp = (address: string, width: number, height: number): HTMLIFrameElement => {
  const scene = Object.assign(document.createElement('div'), { className: 'scene' });
  const app = document.createElement('iframe');
  app.width = `${width}`;
  app.height = `${height}`;
  app.src = `/${address}`;
  scene.append(app);
  find('.window').append(scene);
  return app;
};

const inApp = (app: HTMLIFrameElement, selector: string): HTMLElement[] => [
  ...(app.contentDocument?.querySelectorAll<HTMLElement>(selector) ?? []),
];

const withText = (app: HTMLIFrameElement, selector: string, text: string) =>
  until(() => inApp(app, selector).find((element) => element.textContent?.includes(text)));

const middleOf = (element: Element): Point => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
};

const cameraAt = (path: readonly Camera[], time: number): Camera => {
  const next = path.findIndex(({ at }) => at > time);
  if (next === 0) return path[0]!;
  if (next === -1) return path.at(-1)!;
  const from = path[next - 1]!;
  const to = path[next]!;
  const part = smooth(between(time, from.at, to.at));
  const zoom = from.zoom * (to.zoom / from.zoom) ** part;
  const travelled =
    Math.abs(to.zoom - from.zoom) < 0.01
      ? part
      : (1 / from.zoom - 1 / zoom) / (1 / from.zoom - 1 / to.zoom);
  return { at: time, zoom, x: mix(from.x, to.x, travelled), y: mix(from.y, to.y, travelled) };
};

const place = ({ x, y, zoom }: Camera): string =>
  `translate(${area.width / 2 - x * zoom}px, ${area.height / 2 - y * zoom}px) scale(${zoom})`;

const onStage = ({ x, y }: Point, camera: Camera): Point => ({
  x: area.left + area.width / 2 + (x - camera.x) * camera.zoom,
  y: area.top + area.height / 2 + (y - camera.y) * camera.zoom,
});

const splitWords = (text: string): readonly HTMLElement[] =>
  text.split(/(?<= )/).map((word) => {
    const span = Object.assign(document.createElement('span'), { className: 'word' });
    if (word.includes('{count}')) {
      const count = Object.assign(document.createElement('span'), { className: 'count' });
      span.append(count, word.replace('{count}', ''));
    } else span.textContent = word;
    return span;
  });

const rise = (parts: readonly HTMLElement[], time: number, from: number, gap = 0.055): void => {
  for (const [index, part] of parts.entries()) {
    const risen = settle(between(time, from + index * gap, from + index * gap + 0.6));
    part.style.opacity = `${risen}`;
    part.style.transform = `translateY(${(1 - risen) * 22}px)`;
  }
};

const longCaption = 40;
const captions = [
  { from: -5, to: 3, text: words.eight },
  { from: 3, to: 6, text: words.name },
  { from: 6.15, to: 9.6, text: words.whole },
  { from: 9.6, to: 15, text: words.aner },
  { from: 15, to: 21, text: words.story },
  { from: 21, to: 27, text: words.way },
  { from: 27, to: 33, text: words.world },
  { from: 33, to: 39, text: words.back },
  { from: 39, to: 40.9, text: words.years },
  { from: 40.9, to: 43.5, text: words.bring },
  { from: 43.5, to: 46.5, text: words.large },
  { from: 51.75, to: 55, text: words.missing },
].map((caption) => {
  const element = document.createElement('div');
  if (caption.text.length > longCaption) element.className = 'is-long';
  const line = document.createElement('span');
  const parts = splitWords(caption.text);
  line.append(...parts);
  element.append(line);
  find('.captions').append(element);
  return { ...caption, element, parts };
});

const promisesFrom = 46.5;
const promisesTo = 51.75;
const promises = words.promises.map((text) => {
  const element = document.createElement('div');
  const parts = splitWords(text);
  element.append(...parts);
  find('.promises').append(element);
  return { element, parts };
});

find('.file span').textContent = words.file;
find('.begin').textContent = words.begin;
find('.invented').textContent = words.invented;

const part = (className: string): HTMLElement =>
  Object.assign(document.createElement('div'), { className });

const cards = Array.from({ length: 8 }, (_, index) => {
  const element = Object.assign(document.createElement('div'), { className: 'card' });
  element.style.setProperty('--family', familyColors[Math.floor(index / 2)] ?? '');
  const [question, name, years] = [part('question'), part('name'), part('years')];
  question.textContent = '?';
  element.append(question, name, years);
  find('.cards').append(element);
  return { element, question, name, years };
});

const gridScale = isWide ? 1.36 : 1.3;
const gridGap = 12;
const gridPlace = (index: number): Point => {
  const width = cardWidth * gridScale;
  const height = cardHeight * gridScale;
  const column = index % 2;
  const row = Math.floor(index / 2);
  const left = area.left + (area.width - 2 * width - gridGap) / 2;
  const top = area.top + (area.height - 4 * height - 3 * gridGap) / 2;
  return { x: left + column * (width + gridGap), y: top + row * (height + gridGap) };
};

const buildTree = async (): Promise<Scene & { readonly tap: Point; readonly row: Element[] }> => {
  const app = openApp(`#/${linden}/hourglass/start`, 1700, 1500);
  const clara = await until(() => inApp(app, '[app-person-card].is-centre')[0]);
  const isTop = (element: Element) => element.getBoundingClientRect().top < topOfRow + 2;
  const all = inApp(app, '[app-person-card]');
  const topOfRow = Math.min(...all.map((element) => element.getBoundingClientRect().top));
  const row = all
    .filter(isTop)
    .sort((one, other) => one.getBoundingClientRect().x - other.getBoundingClientRect().x);
  const solveig = await withText(app, '[app-person-card]', 'Solveig Dahle');
  const start = middleOf(clara);
  const width = row.at(-1)!.getBoundingClientRect().right - row[0]!.getBoundingClientRect().left;
  const whole = { x: start.x, y: topOfRow + 330, zoom: (area.width - 28) / width };
  const tap = middleOf(solveig);
  const reveal = (time: number) => {
    const bottom = 1500 - mix(topOfRow + 60, 1400, smooth(between(time, 8.7, 11)));
    app.style.clipPath = `inset(${topOfRow - 22}px 0 ${bottom}px 0)`;
    app.style.opacity = `${between(time, 8.5, 9)}`;
  };
  return {
    from: 8.4,
    to: 15.2,
    app,
    element: app.parentElement!,
    path: [
      { at: 8, ...whole },
      { at: 11.4, ...whole },
      { at: 14, ...tap, zoom: 1.75 },
      { at: 15.4, ...tap, zoom: 1.95 },
    ],
    draw: reveal,
    tap,
    row,
  };
};

const phoneWidth = 560;
const phoneMargin = isWide ? 40 : 0;
const phoneZoom = (area.width - phoneMargin) / phoneWidth;
const onPhone = (at: number, y: number, zoom = phoneZoom): Camera => ({
  at,
  x: (area.width / 2 - phoneMargin) / zoom,
  y,
  zoom,
});

const buildStory = async (): Promise<Scene> => {
  const app = openApp(`#/${linden}/person/I5`, phoneWidth, 2600);
  const heading = middleOf(await until(() => inApp(app, 'h1')[0]));
  const note = await until(() =>
    inApp(app, 'main *, app-person-profile *').find(
      (element) => element.childElementCount === 0 && /sewing|symaskine/.test(element.textContent),
    ),
  );
  const line = middleOf(note);
  const top = heading.y - 40 + area.height / 2 / phoneZoom;
  note.style.background = 'linear-gradient(#ffd66b, #ffd66b) no-repeat';
  return {
    from: 15,
    to: 21.2,
    app,
    element: app.parentElement!,
    path: [
      onPhone(14.8, top),
      onPhone(16.4, top + 14),
      onPhone(18.6, line.y, phoneZoom * 1.2),
      onPhone(21.4, line.y + 4, phoneZoom * 1.26),
    ],
    draw: (time) => {
      note.style.backgroundSize = `${smooth(between(time, 18.3, 19.6)) * 100}% 100%`;
    },
  };
};

const buildWay = async (): Promise<Scene> => {
  const app = openApp(`#/${linden}/places/start?person=I5`, 1700, 1300);
  const journey = await until(() => inApp(app, '.journey')[0] as unknown as SVGPathElement);
  const bergen = middleOf(await withText(app, '[app-place-marker]', 'Bergen'));
  const ribe = middleOf(await withText(app, '[app-place-marker]', 'Ribe'));
  const length = journey.getTotalLength();
  journey.style.strokeDasharray = `${length}`;
  journey.style.stroke = '#008a17';
  const lineWidth = parseFloat(getComputedStyle(journey).strokeWidth);
  journey.style.strokeWidth = `${lineWidth * 3}`;
  const middle = { x: (bergen.x + ribe.x) / 2, y: (bergen.y + ribe.y) / 2 };
  return {
    from: 21,
    to: 27.2,
    app,
    element: app.parentElement!,
    path: [
      { at: 20.8, ...bergen, zoom: 2.1 },
      { at: 22.2, ...bergen, zoom: 2 },
      { at: 24.6, ...ribe, zoom: 1.7 },
      { at: 27.2, ...middle, zoom: 1.12 },
    ],
    draw: (time) => {
      journey.style.strokeDashoffset = `${length * (1 - smooth(between(time, 22.2, 24.6)))}`;
    },
  };
};

const buildWorld = async (): Promise<Scene> => {
  const app = openApp(`#/${linden}/times/I8`, 1160, 2100);
  const chapter = (await withText(app, 'section', 'Varde')).getBoundingClientRect();
  const titanic = (await withText(app, 'li', 'Titanic')).getBoundingClientRect();
  const picture = await until(() => inApp(app, 'app-chapter-picture img')[0] as HTMLImageElement);
  await picture.decode();
  const whole = area.width / 1160;
  const start = { x: 580, y: chapter.top - 30 + area.height / 2 / whole, zoom: whole };
  const near = (area.width - phoneMargin) / 690;
  const events = {
    x: titanic.left - 14 + (area.width / 2 - phoneMargin) / near,
    y: titanic.top + 110,
  };
  return {
    from: 27,
    to: 33.2,
    app,
    element: app.parentElement!,
    path: [
      { at: 26.8, ...start },
      { at: 28.4, ...start },
      { at: 30.8, ...events, zoom: near },
      { at: 33.4, ...events, y: events.y + 24, zoom: near },
    ],
  };
};

const generations = 7;
const generationTime = 0.62;
const fanFrom = 33.2;

const buildFan = async (): Promise<Scene> => {
  const app = openApp(`#/${large}/fan/start`, 1400, 1100);
  const segments = await until(() => {
    const found = inApp(app, '[app-fan-segment]');
    return found.length > 200 && found;
  });
  const center = (await until(() => inApp(app, '.centre')[0])).getBoundingClientRect();
  const start = { x: center.x + center.width / 2, y: center.y + center.height / 2 };
  const top = Math.min(...segments.map((segment) => segment.getBoundingClientRect().top));
  const radius = start.y - top;
  const inner = center.width / 2 + 3;
  const whole = (area.width - 20) / (2 * radius);
  return {
    from: 33,
    to: 39.2,
    app,
    element: app.parentElement!,
    path: [
      { at: 33, x: start.x, y: start.y - inner * 0.6, zoom: whole * 3 },
      { at: 38, x: start.x, y: start.y - radius * 0.3, zoom: whole },
      { at: 39.4, x: start.x, y: start.y - radius * 0.3, zoom: whole * 1.03 },
    ],
    draw: (time) => {
      const grown = smooth(between(time, fanFrom, fanFrom + generations * generationTime));
      app.style.clipPath = `circle(${mix(inner, radius + 4, grown)}px at ${start.x}px ${start.y}px)`;
    },
  };
};

const buildLarge = async (): Promise<Scene> => {
  const app = openApp(`#/${large}/timeline/start`, 760, 5200);
  await until(() => inApp(app, '[app-lifeline-row], app-lifeline-row').length > 60);
  const zoom = (area.width - phoneMargin) / 760;
  const x = (area.width / 2 - phoneMargin) / zoom;
  const half = area.height / 2 / zoom;
  return {
    from: 43.2,
    to: 46.5,
    app,
    element: app.parentElement!,
    path: [
      { at: 43, x, y: half, zoom },
      { at: 44, x, y: half + 6, zoom },
      { at: 46.8, x, y: half + 1700, zoom },
    ],
  };
};

const tree = await buildTree();
const scenes: readonly Scene[] = [
  tree,
  ...(await Promise.all([buildStory(), buildWay(), buildWorld(), buildFan(), buildLarge()])),
];
for (const { app } of scenes) await app.contentDocument?.fonts.ready;

for (const [index, card] of cards.entries()) {
  const real = tree.row[index]!;
  card.name.textContent = real.querySelector('.name')?.textContent ?? '';
  card.years.textContent = real.querySelector('.years')?.textContent ?? '';
}

const drawCards = (time: number): void => {
  const camera = cameraAt(tree.path, time);
  const isEnding = time > 30;
  for (const [index, { element, question, name, years }] of cards.entries()) {
    const home = gridPlace(index);
    const appears = isEnding ? 51.9 + index * 0.09 : index * 0.375 - 0.1;
    const arrived = spring(between(time, appears, appears + 0.5));
    const knownFrom = index < 2 ? 3.75 + index * 0.75 : 6.35 + index * 0.1;
    const known = isEnding ? 0 : settle(between(time, knownFrom, knownFrom + 0.5));
    const flight = isEnding ? 0 : smooth(between(time, 7.4 + index * 0.05, 8.8 + index * 0.05));
    const real = tree.row[index]!.getBoundingClientRect();
    const target = onStage({ x: real.x, y: real.y }, camera);
    const scale = mix(gridScale, (real.width / cardWidth) * camera.zoom, flight);
    const x = mix(home.x, target.x, flight);
    const y = mix(home.y, target.y, flight) + (1 - arrived) * 10;
    const leaves = isEnding ? between(time, 54.4, 54.8) : between(time, 9.15, 9.35);
    const pulse = known === 0 ? 0.62 + 0.38 * Math.cos((time - index * 0.12) * Math.PI * 1.333) : 1;
    element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    const outline = isEnding ? 0 : 0.3;
    element.style.opacity = `${mix(outline, 1, between(time, appears, appears + 0.25)) * (1 - leaves)}`;
    element.style.setProperty('--known', `${known}`);
    question.style.opacity = `${(1 - known) * mix(0.45, 1, pulse)}`;
    name.style.opacity = `${known}`;
    years.style.opacity = `${known}`;
  }
};

const drawCaptions = (time: number): void => {
  for (const { from, to, element, parts } of captions) {
    const isOn = time >= from && time < to;
    element.style.visibility = isOn ? 'visible' : 'hidden';
    if (!isOn) continue;
    element.style.opacity = `${1 - between(time, to - 0.2, to)}`;
    rise(parts, time, from + 0.05);
  }
  const grown = smooth(between(time, fanFrom, fanFrom + generations * generationTime));
  const generation = Math.min(generations, Math.max(1, Math.ceil(grown * generations)));
  find('.count').textContent = `${2 ** generation}`;
};

const drawPromises = (time: number): void => {
  const heights = promises.map(({ element }) => element.offsetHeight + 26);
  const total = heights.reduce((sum, height) => sum + height, -26);
  let top = (innerHeight - total) / 2;
  for (const [index, { element, parts }] of promises.entries()) {
    element.style.top = `${top}px`;
    element.style.opacity = `${1 - between(time, promisesTo - 0.35, promisesTo)}`;
    rise(parts, time, promisesFrom + index * 1.5);
    top += heights[index] ?? 0;
  }
};

const drawFile = (time: number): void => {
  const file = find('.file');
  const falls = spring(between(time, 39.2, 39.9));
  const opens = smooth(between(time, 42.9, 43.3));
  file.style.left = `${area.left + area.width / 2}px`;
  file.style.top = `${area.top + area.height / 2 - 100}px`;
  file.style.opacity = `${between(time, 39.2, 39.45) * (1 - between(time, 43, 43.25))}`;
  file.style.transform = `translateY(${(1 - falls) * -90}px) scale(${1 + opens * 0.35})`;
};

const drawTap = (time: number): void => {
  const tap = find('.tap');
  const { x, y } = onStage(tree.tap, cameraAt(tree.path, time));
  const press = between(time, 14.2, 14.95);
  tap.style.left = `${x}px`;
  tap.style.top = `${y}px`;
  tap.style.opacity = `${Math.sin(press * Math.PI)}`;
  tap.style.transform = `scale(${mix(1.5, 0.8, settle(press))})`;
};

const drawEnd = (time: number): void => {
  const end = find('.end');
  const parts = [find('.logo'), find('.begin'), find('.invented')];
  end.style.visibility = time > 54.7 ? 'visible' : 'hidden';
  rise(parts, time, 54.75, 0.5);
};

window.seek = (time) => {
  document.documentElement.style.setProperty('--day', `${smooth(between(time, 5.95, 6.4))}`);
  for (const { from, to, element, app, path, draw } of scenes) {
    const opacity = shown(time, from, to);
    element.style.visibility = opacity > 0 ? 'visible' : 'hidden';
    if (opacity === 0) continue;
    element.style.opacity = `${opacity}`;
    app.style.transform = place(cameraAt(path, time));
    draw?.(time);
  }
  drawCards(time);
  drawCaptions(time);
  drawPromises(time);
  drawFile(time);
  drawTap(time);
  drawEnd(time);
};

await document.fonts.load('700 40px "Familjen Grotesk"');
window.seek(0);
window.isReady = true;
