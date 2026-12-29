import type en from './en.json';

export type Words = typeof en;

export interface Paper {
  readonly width: number;
  readonly height: number;
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Slot extends Box {
  readonly number: number;
  readonly fields: readonly string[];
}

const margin = 12;
const headerHeight = 17;
const footerHeight = 8;
const tallestField = 6.4;
const columnGap = 8;
const barWidth = 1.1;
const childCount = 8;
const childGap = 1.4;
const fanAngle = 230;
const fanRings = [0.14, 0.34, 0.53, 0.74, 1];
const familyColours = ['#257de0', '#008a17', '#f2a600', '#ee7fac'];
const neutralColour = '#9aa8a3';

const colourOf = (number: number): string =>
  number < 4
    ? neutralColour
    : (familyColours[Number.parseInt(number.toString(2).slice(1, 3), 2)] ?? '');

const line = (x1: number, y1: number, x2: number, y2: number, kind = 'rule'): string =>
  `<path class="${kind}" d="M${x1} ${y1}L${x2} ${y2}"/>`;

const text = (x: number, y: number, words: string, kind = 'label', anchor = 'start'): string =>
  `<text class="${kind}" x="${x}" y="${y}" text-anchor="${anchor}">${words}</text>`;

const field = ({ x, y, width, height }: Box, label: string): string =>
  text(x, y + height - 1.1, label) + line(x, y + height, x + width, y + height);

const fieldRow = (
  { x, y, width, height }: Box,
  fields: readonly { readonly label: string; readonly share: number }[],
): string => {
  const total = fields.reduce((sum, { share }) => sum + share, 0);
  const room = width - (fields.length - 1) * 4;
  let left = x;
  return fields
    .map(({ label, share }) => {
      const drawn = field({ x: left, y, width: (room * share) / total, height }, label);
      left += (room * share) / total + 4;
      return drawn;
    })
    .join('');
};

const drawSlot = ({ x, y, width, height, number, fields }: Slot): string => {
  const [indent, step] = [x + 7, height / fields.length];
  return [
    `<rect x="${x}" y="${y}" width="${barWidth}" height="${height}" rx="0.5" fill="${colourOf(number)}"/>`,
    text(x + 2.4, y + step - 1.1, String(number), 'number'),
    ...fields.map((label, index) =>
      field({ x: indent, y: y + index * step, width: x + width - indent, height: step }, label),
    ),
  ].join('');
};

const drawHeader = ({ width }: Paper, title: string, words: Words): string =>
  [
    text(margin, margin + 6, title, 'title'),
    fieldRow({ x: width * 0.55, y: margin, width: width * 0.45 - margin, height: 6 }, [
      { label: words.filledInBy, share: 3 },
      { label: words.date, share: 2 },
    ]),
  ].join('');

const drawFooter = ({ width, height }: Paper, words: Words, isNumbered: boolean): string => {
  const y = height - margin - 6;
  return [
    isNumbered
      ? fieldRow({ x: margin, y, width: 150, height: 6 }, [
          { label: words.chart, share: 2 },
          { label: words.continues, share: 3.4 },
          { label: words.onChart, share: 2.4 },
        ])
      : '',
    text(width - margin, height - margin - 1.1, words.credit, 'label', 'end'),
  ].join('');
};

const wrap = ({ width, height }: Paper, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">${content}</svg>`;

const fieldsFor = (number: number, spacing: number, words: Words): readonly string[] => {
  const { name, born, place, married, marriedTo, died, years } = words;
  if (number === 1) return [name, born, place, married, marriedTo, died, place];
  if (spacing > 6 * tallestField) {
    return [name, born, place, ...(number % 2 === 0 ? [married] : []), died, place];
  }
  return spacing > 16 ? [name, born, died] : [name, years];
};

export const drawAncestorChart = (paper: Paper, words: Words, generations: number): string => {
  const top = margin + headerHeight;
  const room = paper.height - top - footerHeight - margin - 2;
  const width = (paper.width - 2 * margin - (generations - 1) * columnGap) / generations;
  const slots = Array.from({ length: 2 ** generations - 1 }, (_, index): Slot => {
    const number = index + 1;
    const generation = Math.floor(Math.log2(number));
    const spacing = room / 2 ** generation;
    const fields = fieldsFor(number, spacing, words);
    const height = Math.min(fields.length * tallestField, spacing - 2);
    const middle = top + (number - 2 ** generation + 0.5) * spacing;
    const x = margin + generation * (width + columnGap);
    return { x, y: middle - height / 2, width, height, number, fields };
  });
  const middleOf = ({ y, height }: Slot): number => y + height / 2;
  const connectors = slots.slice(1).map((slot) => {
    const child = slots[Math.floor(slot.number / 2) - 1] ?? slot;
    const [start, bend] = [child.x + child.width, slot.x - columnGap / 2];
    return `<path class="connector" d="M${start + 1} ${middleOf(child)}H${bend}V${middleOf(slot)}H${slot.x - 1}"/>`;
  });
  return wrap(
    paper,
    [
      drawHeader(paper, words.ancestorChart, words),
      ...connectors,
      ...slots.map(drawSlot),
      drawFooter(paper, words, true),
    ].join(''),
  );
};

export const drawFanChart = (paper: Paper, words: Words): string => {
  const drop = Math.cos(((360 - fanAngle) / 2) * (Math.PI / 180));
  const room = paper.height - 2 * margin - headerHeight - 2;
  const radius = Math.min(room / (1 + drop), paper.width / 2 - margin);
  const centre = { x: paper.width / 2, y: margin + headerHeight + radius };
  const at = (distance: number, degrees: number): string => {
    const angle = (degrees * Math.PI) / 180;
    const [x, y] = [centre.x + distance * Math.sin(angle), centre.y - distance * Math.cos(angle)];
    return `${x.toFixed(3)} ${y.toFixed(3)}`;
  };
  const sectors = Array.from({ length: 2 ** fanRings.length - 2 }, (_, index) => {
    const number = index + 2;
    const generation = Math.floor(Math.log2(number));
    const angle = fanAngle / 2 ** generation;
    const start = (number - 2 ** generation) * angle - fanAngle / 2;
    const [inner, outer] = [
      radius * (fanRings[generation - 1] ?? 0),
      radius * (fanRings[generation] ?? 0),
    ];
    const label = { distance: outer - 4.4, degrees: start + (3.4 / outer) * (180 / Math.PI) };
    const [x = '', y = ''] = at(label.distance, label.degrees).split(' ');
    return [
      `<path class="sector" fill="${colourOf(number)}" d="M${at(outer, start)}A${outer} ${outer} 0 0 1 ${at(outer, start + angle)}L${at(inner, start + angle)}A${inner} ${inner} 0 0 0 ${at(inner, start)}Z"/>`,
      `<text class="number" text-anchor="middle" transform="translate(${x} ${y}) rotate(${label.degrees})">${number}</text>`,
    ].join('');
  });
  return wrap(
    paper,
    [
      drawHeader(paper, words.fanChart, words),
      ...sectors,
      `<circle class="middle" cx="${centre.x}" cy="${centre.y}" r="${radius * (fanRings[0] ?? 0) - 1}"/>`,
      text(centre.x, centre.y - radius * 0.14 + 6, '1', 'number', 'middle'),
      text(paper.width - margin, paper.height - margin - 1.1, words.credit, 'label', 'end'),
    ].join(''),
  );
};

export const drawFamilySheet = (paper: Paper, words: Words): string => {
  const [x, width, height] = [margin, paper.width - 2 * margin, 7.4];
  const { name, born, place, died, occupation, parents, marriedTo } = words;
  const parentRows = [
    [{ label: name, share: 1 }],
    [
      { label: born, share: 2 },
      { label: place, share: 3 },
    ],
    [
      { label: died, share: 2 },
      { label: place, share: 3 },
    ],
    [
      { label: occupation, share: 2 },
      { label: parents, share: 3 },
    ],
  ];
  const childRows = [
    [
      { label: name, share: 3 },
      { label: marriedTo, share: 3 },
    ],
    [
      { label: born, share: 1.4 },
      { label: place, share: 1.6 },
      { label: died, share: 1.4 },
      { label: place, share: 1.6 },
    ],
  ];
  const drawn: string[] = [];
  let y = margin + headerHeight;
  const addRows = (rows: typeof parentRows, indent: number, rowHeight = height): void => {
    for (const fields of rows) {
      drawn.push(fieldRow({ x: x + indent, y, width: width - indent, height: rowHeight }, fields));
      y += rowHeight;
    }
  };
  const addHeading = (heading: string, colour: string): void => {
    drawn.push(
      `<rect x="${x}" y="${y + 0.6}" width="${barWidth}" height="4.4" rx="0.5" fill="${colour}"/>`,
      text(x + 3, y + 4.2, heading, 'heading'),
    );
    y += 4.6;
  };
  for (const [heading, colour] of [
    [words.father, '#257de0'],
    [words.mother, '#ee7fac'],
  ] as const) {
    addHeading(heading, colour);
    addRows(parentRows, 3);
    y += 3.4;
  }
  addRows(
    [
      [
        { label: words.married, share: 2 },
        { label: place, share: 3 },
      ],
    ],
    3,
  );
  y += 4;
  addHeading(words.children, neutralColour);
  const sourceHeight = 4.6 + 3 * height + footerHeight + 4;
  const childHeight = Math.min((paper.height - margin - sourceHeight - y) / childCount, 14.6);
  for (let child = 1; child <= childCount; child += 1) {
    drawn.push(text(x + 3, y + 5.5, String(child), 'number'));
    addRows(childRows, 9, (childHeight - childGap) / 2);
    y += childGap;
  }
  y = paper.height - margin - sourceHeight + 2;
  addHeading(words.sources, neutralColour);
  addRows([[{ label: '', share: 1 }], [{ label: '', share: 1 }], [{ label: '', share: 1 }]], 3);
  return wrap(
    paper,
    [
      drawHeader(paper, words.familyGroupSheet, words),
      ...drawn,
      drawFooter(paper, words, false),
    ].join(''),
  );
};
