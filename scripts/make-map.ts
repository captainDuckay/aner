import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { placeKey } from '../src/app/text/functions.ts';
import { mapFolder, worldWidth } from '../src/app/world-map/constants.ts';
import { project } from '../src/app/projection/functions.ts';

const downloads = join(tmpdir(), 'aner-map');
const output = join(import.meta.dirname, '../public', mapFolder);
const geoNames = 'https://download.geonames.org/export/dump';
const naturalEarth =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';

const parishQueries: Readonly<Record<string, string>> = {
  DK: '?place wdt:P2290 ?code',
  SE: '?place wdt:P31 wd:Q1523821',
  GB: '?place wdt:P31 wd:Q1115575',
};
const labelLanguages: Readonly<Record<string, string>> = { DK: 'da', SE: 'sv', GB: 'en' };

const smallestTown: Readonly<Record<string, number>> = Object.fromEntries([
  ...['DK', 'NO', 'SE', 'FI', 'IS', 'FO', 'GL', 'IE', 'GB'].map((country) => [country, 0] as const),
  ...['DE', 'NL', 'BE', 'LU', 'AT', 'CH', 'PL', 'CZ', 'EE', 'LV', 'LT'].map(
    (country) => [country, 1500] as const,
  ),
  ...['US', 'CA', 'AU', 'NZ'].map((country) => [country, 3000] as const),
  ...['FR', 'IT', 'ES', 'PT', 'HU', 'SK', 'SI', 'HR', 'GR', 'RO', 'UA'].map(
    (country) => [country, 5000] as const,
  ),
]);
const smallestTownElsewhere = 50_000;
const countriesWithDistricts = new Set(['US', 'GB', 'IE', 'NO', 'SE', 'FI', 'DE', 'NL', 'CA']);
const countriesWithOneName = new Set(['US', 'CA', 'AU', 'NZ', 'GB', 'IE']);
const countriesWithVillages = ['DK'];
const countriesWithLetterCodes = new Set(['US']);
const smallestTownWithOtherNames = 50_000;
const otherNamePattern = /^\p{Script=Latin}[\p{Script=Latin} .'-]{3,}$/u;

// Counties that newer borders have done away with, and parts of the country people still name.
const formerRegions: Readonly<Record<string, Readonly<Record<string, readonly [number, number]>>>> =
  {
    DK: {
      frederiksborg: [12.3, 55.95],
      bornholm: [14.92, 55.13],
      fyn: [10.4, 55.33],
      sjaelland: [11.8, 55.55],
      jylland: [9.2, 56.2],
      lolland: [11.4, 54.77],
      falster: [11.95, 54.8],
      amager: [12.6, 55.62],
    },
    NO: {
      hordaland: [6.2, 60.3],
      'sogn og fjordane': [6.4, 61.5],
      oppland: [9.6, 61.3],
      hedmark: [11.4, 61.2],
      'vest agder': [7.2, 58.4],
      'aust agder': [8.5, 58.7],
      'nord trondelag': [12.0, 64.4],
      'sor trondelag': [10.4, 63.0],
    },
    DE: { schleswig: [9.4, 54.6], holstein: [9.8, 54.1] },
  };

const tileWidth = 2_048;
const detailedArea = { left: -25, bottom: 47, right: 32, top: 72 };

type Point = readonly [x: number, y: number];

interface Position {
  readonly longitude: number;
  readonly latitude: number;
}

const download = async (name: string, address: string, accept = '*/*'): Promise<string> => {
  const file = join(downloads, name);
  if (!existsSync(file)) {
    const answer = await fetch(address, { headers: { accept, 'user-agent': 'Mozilla/5.0' } });
    if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
    writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  }
  return file;
};

const readLines = (file: string): readonly string[] =>
  readFileSync(file, 'utf8').split('\n').filter(Boolean);

const fetchArchive = async (name: string): Promise<readonly (readonly string[])[]> => {
  const archive = await download(`${name}.zip`, `${geoNames}/${name}.zip`);
  if (!existsSync(join(downloads, `${name}.txt`)))
    execFileSync('unzip', ['-oq', archive, `${name}.txt`, '-d', downloads]);
  return readLines(join(downloads, `${name}.txt`)).map((line) => line.split('\t'));
};

const fetchParishes = async (
  country: string,
): Promise<readonly (readonly [string, Position])[]> => {
  const query = `SELECT ?label ?point WHERE { ${parishQueries[country]} ; wdt:P625 ?point ; rdfs:label ?label FILTER(LANG(?label)="${labelLanguages[country]}") }`;
  const file = await download(
    `parishes-${country}.csv`,
    `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`,
    'text/csv',
  );
  return readLines(file)
    .slice(1)
    .flatMap((line) => {
      const [, label = '', longitude, latitude] =
        /^"?([^"]*?)"?,Point\((\S+) (\S+)\)/.exec(line) ?? [];
      return label
        ? [[label, { longitude: Number(longitude), latitude: Number(latitude) }] as const]
        : [];
    });
};

const reachOfFormerRegion = 300;

class Names {
  readonly #points = new Map<string, (readonly number[])[]>();

  add(name: string, position: Position, reach?: number): void {
    const key = placeKey(name);
    if (!key || /^\d+$/.test(key)) return;
    const { x, y } = project(position.longitude, position.latitude, worldWidth);
    const point = [x, y, ...(reach === undefined ? [] : [reach])].map(Math.round);
    const known = this.#points.get(key) ?? [];
    if (known.some(([left, top]) => Math.hypot(left - x, top - y) < 12)) return;
    this.#points.set(key, [...known, point]);
  }

  has(name: string): boolean {
    return this.#points.has(placeKey(name));
  }

  write(): string {
    return [...this.#points]
      .sort(([first], [second]) => (first < second ? -1 : 1))
      .map(([key, points]) => `${key} ${points.flat().join(' ')}`)
      .join('|');
  }
}

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const averageOf = (positions: readonly Position[]): Position => ({
  longitude: average(positions.map(({ longitude }) => longitude)),
  latitude: average(positions.map(({ latitude }) => latitude)),
});

const reachOf = (centre: Position, positions: readonly Position[]): number => {
  const middle = project(centre.longitude, centre.latitude, worldWidth);
  return positions.reduce((farthest, { longitude, latitude }) => {
    const { x, y } = project(longitude, latitude, worldWidth);
    return Math.max(farthest, Math.hypot(x - middle.x, y - middle.y));
  }, 0);
};

const writePlaces = async (): Promise<void> => {
  const towns = new Map<string, Names>();
  const regions = new Map<string, Names>();
  const members = new Map<string, Position[]>();
  const namesIn = (group: Map<string, Names>, country: string): Names => {
    const names = group.get(country) ?? new Names();
    group.set(country, names);
    return names;
  };

  const rows = (await fetchArchive('cities500'))
    .map((cells) => ({
      name: cells[1] ?? '',
      otherNames: cells[3]?.split(',') ?? [],
      position: { latitude: Number(cells[4]), longitude: Number(cells[5]) },
      country: cells[8] ?? '',
      region: `${cells[8]}.${cells[10]}`,
      district: `${cells[8]}.${cells[10]}.${cells[11]}`,
      population: Number(cells[14]),
    }))
    .sort((first, second) => second.population - first.population);

  for (const { name, position, country, region, district, population, otherNames } of rows) {
    for (const area of [region, district])
      members.set(area, (members.get(area) ?? []).concat(position));
    if (population < (smallestTown[country] ?? smallestTownElsewhere)) continue;
    const names = namesIn(towns, country);
    names.add(name, position);
    const hasOtherNames = country in smallestTown && !countriesWithOneName.has(country);
    if (hasOtherNames && population >= smallestTownWithOtherNames)
      otherNames
        .filter((other) => otherNamePattern.test(other))
        .forEach((other) => names.add(other, position));
  }

  for (const country of Object.keys(parishQueries))
    for (const [name, position] of await fetchParishes(country))
      namesIn(towns, country).add(name, position);

  for (const country of countriesWithVillages) {
    const names = namesIn(towns, country);
    const villages = (await fetchArchive(country)).filter(
      ([, name = '', , , , , kind]) => kind === 'P' && !names.has(name),
    );
    for (const [, name = '', , , latitude, longitude] of villages)
      names.add(name, { latitude: Number(latitude), longitude: Number(longitude) });
  }

  const areaFiles = [
    await download('admin1.txt', `${geoNames}/admin1CodesASCII.txt`),
    await download('admin2.txt', `${geoNames}/admin2Codes.txt`),
  ];
  const largeAreas = new Set<string>();
  for (const file of areaFiles)
    for (const line of readLines(file)) {
      const [code = '', name = ''] = line.split('\t');
      const [country = '', , district] = code.split('.');
      const positions = members.get(code);
      if (!positions || (district && !countriesWithDistricts.has(country))) continue;
      const position = averageOf(positions);
      const reach = reachOf(position, positions);
      const area = `${country} ${placeKey(name)}`;
      if (district && largeAreas.has(area)) continue;
      if (!district) largeAreas.add(area);
      namesIn(regions, country).add(name, position, reach);
      if (!district && countriesWithLetterCodes.has(country))
        namesIn(regions, country).add(code.split('.')[1] ?? '', position, reach);
    }
  for (const [country, areas] of Object.entries(formerRegions))
    for (const [name, [longitude, latitude]] of Object.entries(areas))
      if (!namesIn(regions, country).has(name))
        namesIn(regions, country).add(name, { longitude, latitude }, reachOfFormerRegion);

  const places = Object.fromEntries(
    [...towns.keys()]
      .sort()
      .map((country) => [
        country,
        [towns.get(country)?.write() ?? '', regions.get(country)?.write() ?? ''],
      ]),
  );
  save('places.json', JSON.stringify(places));
};

const distanceToLine = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const length = Math.hypot(dx, dy);
  return length ? Math.abs(dy * (x - ax) - dx * (y - ay)) / length : Math.hypot(x - ax, y - ay);
};

const [detailLeft, detailTop, detailRight, detailBottom] = (() => {
  const topLeft = project(detailedArea.left, detailedArea.top, worldWidth);
  const bottomRight = project(detailedArea.right, detailedArea.bottom, worldWidth);
  return [topLeft.x, topLeft.y, bottomRight.x, bottomRight.y];
})();

const isDetailed = ([x, y]: Point): boolean =>
  x > detailLeft && x < detailRight && y > detailTop && y < detailBottom;

const simplify = (points: readonly Point[], fine: number, coarse: number): readonly Point[] => {
  const kept = new Set([0, points.length - 1]);
  const open: (readonly [start: number, end: number])[] = [[0, points.length - 1]];
  for (let part = open.pop(); part; part = open.pop()) {
    const [start, end] = part;
    let [farthest, position] = [1, -1];
    for (let index = start + 1; index < end; index += 1) {
      const point = points[index];
      const distance =
        distanceToLine(point, points[start], points[end]) / (isDetailed(point) ? fine : coarse);
      if (distance > farthest) [farthest, position] = [distance, index];
    }
    if (position < 0) continue;
    kept.add(position);
    open.push([start, position], [position, end]);
  }
  return points.filter((_, index) => kept.has(index));
};

const areaOf = (points: readonly Point[]): number =>
  Math.abs(
    points.reduce((sum, [x, y], index) => {
      const [nextX, nextY] = points[(index + 1) % points.length];
      return sum + x * nextY - nextX * y;
    }, 0),
  ) / 2;

const writePath = (points: readonly Point[], end: string): string => {
  const rounded = points.map(([x, y]) => [Math.round(x), Math.round(y)] as const);
  const [first, ...rest] = rounded;
  let [lastX, lastY] = first;
  const steps = rest.flatMap(([x, y]) => {
    const step = [x - lastX, y - lastY] as const;
    [lastX, lastY] = [x, y];
    return step[0] || step[1] ? [`${step[0]} ${step[1]}`] : [];
  });
  return steps.length ? `M${first.join(' ')}l${steps.join(' ')}${end}`.replaceAll(' -', '-') : '';
};

interface Shape {
  readonly geometry: { readonly type: string; readonly coordinates: unknown };
}

const readShapes = async (name: string): Promise<readonly Shape[]> => {
  const file = await download(`${name}.json`, `${naturalEarth}/${name}.geojson`);
  return (JSON.parse(readFileSync(file, 'utf8')) as { readonly features: readonly Shape[] })
    .features;
};

const linesOf = ({ geometry: { type, coordinates } }: Shape): readonly (readonly Point[])[] => {
  if (type === 'LineString') return [coordinates as Point[]];
  if (type === 'MultiPolygon') return (coordinates as Point[][][]).flat();
  return coordinates as Point[][];
};

const placeOnPaper = (points: readonly Point[]): readonly Point[] =>
  points.map(([longitude, latitude]) => {
    const { x, y } = project(longitude, latitude, worldWidth);
    return [x, y];
  });

interface Edge {
  readonly isInside: (point: Point) => boolean;
  readonly cross: (from: Point, to: Point) => Point;
}

const crossAt =
  (axis: 0 | 1, limit: number) =>
  (from: Point, to: Point): Point => {
    const share = (limit - from[axis]) / (to[axis] - from[axis]);
    const other = axis === 0 ? 1 : 0;
    const crossing = from[other] + (to[other] - from[other]) * share;
    return axis === 0 ? [limit, crossing] : [crossing, limit];
  };

const clip = (points: readonly Point[], { isInside, cross }: Edge): readonly Point[] =>
  points.flatMap((point, index) => {
    const before = points.at(index - 1) ?? point;
    const crossing = isInside(before) === isInside(point) ? [] : [cross(before, point)];
    return isInside(point) ? [...crossing, point] : crossing;
  });

const clipToSide = (points: readonly Point[], axis: 0 | 1, from: number, to: number) =>
  clip(clip(points, { isInside: (point) => point[axis] >= from, cross: crossAt(axis, from) }), {
    isInside: (point) => point[axis] <= to,
    cross: crossAt(axis, to),
  });

const rangeOf = (values: readonly number[]): readonly [number, number] =>
  values.reduce<readonly [number, number]>(
    ([least, most], value) => [Math.min(least, value), Math.max(most, value)],
    [Infinity, -Infinity],
  );

// Land is cut into tiles so that a browser only draws the ones in sight.
// They overlap a little, or thin lines of sea would show between them.
const cutIntoTiles = (shapes: readonly (readonly Point[])[]): readonly string[] => {
  const tiles = new Map<string, string>();
  for (const shape of shapes) {
    const [left, right] = rangeOf(shape.map(([x]) => x));
    for (let column = Math.floor(left / tileWidth); column * tileWidth <= right; column += 1) {
      const strip = clipToSide(shape, 0, column * tileWidth, (column + 1) * tileWidth + 2);
      const [top, bottom] = rangeOf(strip.map(([, y]) => y));
      for (let row = Math.floor(top / tileWidth); row * tileWidth <= bottom; row += 1) {
        const piece = clipToSide(strip, 1, row * tileWidth, (row + 1) * tileWidth + 2);
        if (piece.length < 3) continue;
        const key = `${column} ${row}`;
        tiles.set(key, (tiles.get(key) ?? '') + writePath(piece, 'z'));
      }
    }
  }
  return [...tiles.values()].filter(Boolean);
};

const gatherInTiles = (lines: readonly (readonly Point[])[]): readonly string[] => {
  const tiles = new Map<string, string>();
  for (const line of lines) {
    const key = line[0].map((value) => Math.floor(value / tileWidth)).join(' ');
    tiles.set(key, (tiles.get(key) ?? '') + writePath(line, ''));
  }
  return [...tiles.values()].filter(Boolean);
};

const writeLand = async (): Promise<void> => {
  const shores = [
    ...(await readShapes('ne_10m_land')),
    ...(await readShapes('ne_10m_minor_islands')),
  ]
    .flatMap(linesOf)
    .map(placeOnPaper)
    .filter((points) => areaOf(points) > (points.some(isDetailed) ? 3 : 200))
    .map((points) => simplify(points, 1, 8));
  const borders = (await readShapes('ne_10m_admin_0_boundary_lines_land'))
    .flatMap(linesOf)
    .map(placeOnPaper)
    .map((points) => simplify(points, 2, 8));
  save(
    'land.json',
    JSON.stringify({ shores: cutIntoTiles(shores), borders: gatherInTiles(borders) }),
  );
};

const save = (name: string, content: string): void => {
  writeFileSync(join(output, name), content);
  const [size, packed] = [content, gzipSync(content)].map(({ length }) =>
    Math.round(length / 1000),
  );
  console.log(`${name}: ${size} kB, ${packed} kB when sent`);
};

mkdirSync(downloads, { recursive: true });
mkdirSync(output, { recursive: true });
await Promise.all([writePlaces(), writeLand()]);
