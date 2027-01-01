import {
  hasUncertainParents,
  kindOfParent,
  parentFamiliesOf,
  parentKindsOf,
  parentsIn,
  parentsOf,
  partnershipsOf,
} from '../family-tree/functions';
import { FamilyTree, Person } from '../family-tree/models';
import { ancestorsOf, descendantsInOrder, lineOf } from '../kinship/functions';
import {
  cardSizes,
  chartPadding,
  cornerRadius,
  generationGap,
  mostCards,
  partnerGap,
  siblingGap,
  straightenWithin,
} from './constants';
import {
  Branch,
  CardToggle,
  Chart,
  ChartCard,
  ChartLink,
  ChartOptions,
  MissingParent,
  OtherParents,
  PlacedBranch,
} from './models';
import { ChartKind, Edge, Orientation } from './types';

interface AncestorSlot {
  readonly key: string;
  readonly path: string;
  readonly person: Person | undefined;
  readonly missing: MissingParent | undefined;
  readonly toggle: CardToggle | undefined;
  readonly otherParents: OtherParents | undefined;
}

interface ChildBond {
  readonly parentPosition: number;
  readonly isByBirth: boolean;
  readonly isUncertain: boolean;
}

interface Household extends ChildBond {
  readonly key: string;
  readonly people: readonly Person[];
  readonly toggle: CardToggle | undefined;
}

interface Axis {
  readonly orientation: Orientation;
  readonly direction: 1 | -1;
}

interface Part {
  readonly cards: readonly ChartCard[];
  readonly links: readonly ChartLink[];
}

interface Position {
  readonly breadth: number;
  readonly depth: number;
}

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

const spanOf = <T>(branch: Branch<T>): number => {
  const gaps = siblingGap * Math.max(branch.children.length - 1, 0);
  return Math.max(branch.breadth, sum(branch.children.map(spanOf)) + gaps);
};

export const placeBranch = <T>(branch: Branch<T>, start = 0, depth = 0): PlacedBranch<T> => {
  const span = spanOf(branch);
  const childSpans = branch.children.map(spanOf);
  const childrenSpan = sum(childSpans) + siblingGap * Math.max(childSpans.length - 1, 0);
  const childrenStart = start + (span - childrenSpan) / 2;
  const children = branch.children.map((child, index) =>
    placeBranch(
      child,
      childrenStart + sum(childSpans.slice(0, index)) + siblingGap * index,
      depth + 1,
    ),
  );
  const middle =
    children.length > 0
      ? (children[0].centre + children[children.length - 1].centre) / 2
      : start + span / 2;
  return {
    data: branch.data,
    depth,
    centre: clamp(middle, start + branch.breadth / 2, start + span - branch.breadth / 2),
    children,
  };
};

const flatten = <T>(branch: PlacedBranch<T>): readonly PlacedBranch<T>[] => [
  branch,
  ...branch.children.flatMap(flatten),
];

const cardBreadth = (orientation: Orientation): number =>
  orientation === 'horizontal' ? cardSizes.horizontal.height : cardSizes.vertical.width;

const cardDepth = (orientation: Orientation): number =>
  orientation === 'horizontal' ? cardSizes.horizontal.width : cardSizes.vertical.height;

const outerEdge = ({ orientation, direction }: Axis): Edge => {
  if (orientation === 'horizontal') return direction === 1 ? 'right' : 'left';
  return direction === 1 ? 'bottom' : 'top';
};

const toPoint = ({ orientation }: Axis, { breadth, depth }: Position): string =>
  orientation === 'horizontal' ? `${depth} ${breadth}` : `${breadth} ${depth}`;

const depthOf = ({ orientation, direction }: Axis, generation: number): number =>
  direction * generation * (cardDepth(orientation) + generationGap);

const drawLine = (axis: Axis, from: Position, to: Position): string =>
  `M${toPoint(axis, from)} L${toPoint(axis, to)}`;

const drawElbow = (axis: Axis, from: Position, to: Position): string => {
  const bend = to.depth - (axis.direction * generationGap) / 2;
  const offset = to.breadth - from.breadth;
  if (Math.abs(offset) < straightenWithin) {
    return drawLine(axis, from, { breadth: from.breadth, depth: to.depth });
  }
  const radius = Math.min(cornerRadius, Math.abs(offset) / 2);
  const point = (breadth: number, depth: number) => toPoint(axis, { breadth, depth });
  const side = Math.sign(offset) * radius;
  const along = axis.direction * radius;
  return [
    `M${point(from.breadth, from.depth)}`,
    `L${point(from.breadth, bend - along)}`,
    `Q${point(from.breadth, bend)} ${point(from.breadth + side, bend)}`,
    `L${point(to.breadth - side, bend)}`,
    `Q${point(to.breadth, bend)} ${point(to.breadth, bend + along)}`,
    `L${point(to.breadth, to.depth)}`,
  ].join(' ');
};

const drawBranch = (axis: Axis, from: Position, to: Position): string => {
  const side = Math.sign(to.breadth - from.breadth) * cornerRadius;
  const corner = toPoint(axis, { breadth: to.breadth, depth: from.depth });
  const beforeCorner = { breadth: to.breadth - side, depth: from.depth };
  const afterCorner = {
    breadth: to.breadth,
    depth: from.depth + axis.direction * cornerRadius,
  };
  return `${drawLine(axis, from, beforeCorner)} Q${corner} ${toPoint(axis, afterCorner)} L${toPoint(axis, to)}`;
};

const cardAt = (
  { orientation }: Axis,
  { breadth, depth }: Position,
): { readonly x: number; readonly y: number } => {
  const { width, height } = cardSizes[orientation];
  const [x, y] = orientation === 'horizontal' ? [depth, breadth] : [breadth, depth];
  return { x: x - width / 2, y: y - height / 2 };
};

const isOpen = (
  key: string,
  depth: number,
  { generations, toggledKeys }: Pick<ChartOptions, 'generations' | 'toggledKeys'>,
): boolean => depth < generations !== toggledKeys.has(key);

// The empty places for parents are offered at the start person. For others they are one click away.
const isOfferOpen = (
  key: string,
  path: string,
  { toggledKeys, offersParents = true }: ChartOptions,
): boolean => offersParents && (path === '') !== toggledKeys.has(key);

const findOtherParents = (
  tree: FamilyTree,
  person: Person,
  edge: Edge,
): OtherParents | undefined => {
  const next = parentFamiliesOf(tree, person).find(({ id }) => id !== person.parentFamilyIds[0]);
  return next && { childId: person.id, familyId: next.id, people: parentsIn(tree, next), edge };
};

const buildAncestorBranch = (
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
  edge: Edge,
  path = '',
  seen: readonly string[] = [],
): Branch<AncestorSlot> => {
  const key = `up:${path}`;
  const breadth = cardBreadth(options.orientation);
  const { father, mother } = parentsOf(tree, person);
  const isRepeat = seen.includes(person.id);
  const hasParents = Boolean(father ?? mother);
  const open =
    !isRepeat && (hasParents ? isOpen(key, path.length, options) : isOfferOpen(key, path, options));
  const nextSeen = [...seen, person.id];
  const { offersParents = true } = options;

  const slotFor = (parent: Person | undefined, step: string): Branch<AncestorSlot> => {
    const parentPath = path + step;
    return parent
      ? buildAncestorBranch(tree, parent, options, edge, parentPath, nextSeen)
      : {
          data: {
            key: `up:${parentPath}`,
            path: parentPath,
            person: undefined,
            missing: {
              childId: person.id,
              relation: step === 'f' ? 'father' : 'mother',
              familyId: person.parentFamilyIds[0],
            },
            toggle: undefined,
            otherParents: undefined,
          },
          breadth,
          children: [],
        };
  };

  return {
    data: {
      key,
      path,
      person,
      missing: undefined,
      toggle:
        isRepeat || !(hasParents || offersParents)
          ? undefined
          : {
              key,
              isOpen: open,
              hiddenCount: open ? 0 : ancestorsOf(tree, person).length - 1,
              addsParents: !hasParents,
              edge,
            },
      otherParents: open ? findOtherParents(tree, person, edge) : undefined,
    },
    breadth,
    children: open
      ? [
          ...(father || offersParents ? [slotFor(father, 'f')] : []),
          ...(mother || offersParents ? [slotFor(mother, 'm')] : []),
        ]
      : [],
  };
};

const countAppearances = (people: readonly (Person | undefined)[]): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  for (const person of people) {
    if (person) counts.set(person.id, (counts.get(person.id) ?? 0) + 1);
  }
  return counts;
};

const isParentByBirth = (child: Person | undefined, path: string): boolean => {
  if (!child) return true;
  const { father, mother } = parentKindsOf(child);
  return (path.endsWith('f') ? father : mother) === 'birth';
};

const drawAncestors = (
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
  axis: Axis,
): Part => {
  const placed = placeBranch(buildAncestorBranch(tree, person, options, outerEdge(axis)));
  const branches = flatten(placed);
  const half = (axis.direction * cardDepth(axis.orientation)) / 2;
  const appearances = countAppearances(branches.map(({ data }) => data.person));

  const cards = branches.map(({ data, centre, depth }): ChartCard => {
    const id = data.person?.id;
    return {
      key: data.key,
      person: data.person,
      missing: data.missing,
      ...cardAt(axis, { breadth: centre - placed.centre, depth: depthOf(axis, depth) }),
      role: depth === 0 ? 'centre' : 'relative',
      line: lineOf(data.path),
      toggles: data.toggle ? [data.toggle] : [],
      otherParents: data.otherParents,
      isRepeated: id !== undefined && (appearances.get(id) ?? 0) > 1,
    };
  });

  const links = branches
    .filter(({ children }) => children.length > 0)
    .flatMap(({ data, centre, depth, children }): readonly ChartLink[] => {
      const breadth = centre - placed.centre;
      const edge = depthOf(axis, depth) + half;
      const fork = { breadth, depth: edge + (axis.direction * generationGap) / 2 };
      return [
        ...children.map((child) => ({
          key: `link:${child.data.key}`,
          line: lineOf(child.data.path),
          isByBirth: isParentByBirth(data.person, child.data.path),
          isUncertain: data.person !== undefined && hasUncertainParents(data.person),
          path: drawBranch(axis, fork, {
            breadth: child.centre - placed.centre,
            depth: depthOf(axis, child.depth) - half,
          }),
        })),
        {
          key: `stem:${data.key}`,
          line: lineOf(data.path),
          isByBirth: true,
          isUncertain: false,
          path: drawLine(axis, { breadth, depth: edge }, fork),
        },
      ];
    });
  return { cards, links };
};

const topmost: ChildBond = { parentPosition: 0, isByBirth: true, isUncertain: false };

const householdBreadth = (orientation: Orientation, peopleCount: number): number =>
  peopleCount * cardBreadth(orientation) + (peopleCount - 1) * partnerGap;

const buildHousehold = (
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
  edge: Edge,
  bond: ChildBond = topmost,
  ancestry: readonly string[] = [],
): Branch<Household> => {
  const line = [...ancestry, person.id];
  const key = `down:${line.join('/')}`;
  const partnerships = partnershipsOf(tree, person);
  const partners = partnerships.flatMap(({ partner }) => (partner ? [partner] : []));
  const people = [person, ...partners];
  const hasChildren =
    partnerships.some(({ children }) => children.length > 0) && !ancestry.includes(person.id);
  const open = hasChildren && isOpen(key, ancestry.length, options);

  return {
    data: {
      key,
      people,
      ...bond,
      toggle: hasChildren
        ? {
            key,
            isOpen: open,
            hiddenCount: open ? 0 : descendantsInOrder(tree, person).size,
            addsParents: false,
            edge,
          }
        : undefined,
    },
    breadth: householdBreadth(options.orientation, people.length),
    children: open
      ? partnerships.flatMap(({ family, partner, children }) => {
          const parentPosition = partner ? people.indexOf(partner) : 0;
          return children.map((child) => {
            const childBond = {
              parentPosition,
              isByBirth: kindOfParent(child, family, person.id) === 'birth',
              isUncertain: hasUncertainParents(child, family.id),
            };
            return buildHousehold(tree, child, options, edge, childBond, line);
          });
        })
      : [],
  };
};

const drawDescendants = (
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
  axis: Axis,
): Part => {
  const { orientation } = axis;
  const placed = placeBranch(buildHousehold(tree, person, options, outerEdge(axis)));
  const step = cardBreadth(orientation) + partnerGap;
  const half = (axis.direction * cardDepth(orientation)) / 2;
  const personCentre = ({ centre, data }: PlacedBranch<Household>, position: number): number =>
    centre -
    householdBreadth(orientation, data.people.length) / 2 +
    cardBreadth(orientation) / 2 +
    position * step;
  const origin = personCentre(placed, 0);
  const households = flatten(placed);
  const appearances = countAppearances(households.flatMap(({ data }) => data.people));

  const cards = households.flatMap((household) =>
    household.data.people.map((member, position): ChartCard => ({
      key: position === 0 ? household.data.key : `${household.data.key}+${member.id}`,
      person: member,
      missing: undefined,
      ...cardAt(axis, {
        breadth: personCentre(household, position) - origin,
        depth: depthOf(axis, household.depth),
      }),
      role: position > 0 ? 'partner' : household.depth === 0 ? 'centre' : 'relative',
      line: undefined,
      toggles: position === 0 && household.data.toggle ? [household.data.toggle] : [],
      otherParents: undefined,
      isRepeated: (appearances.get(member.id) ?? 0) > 1,
    })),
  );

  const partnerLinks = households
    .filter(({ data }) => data.people.length > 1)
    .map((household): ChartLink => {
      const depth = depthOf(axis, household.depth);
      const ends = [0, household.data.people.length - 1].map(
        (position) =>
          `${toPoint(axis, { breadth: personCentre(household, position) - origin, depth })}`,
      );
      return {
        key: `pair:${household.data.key}`,
        line: undefined,
        isByBirth: true,
        isUncertain: false,
        path: `M${ends.join(' L')}`,
      };
    });

  const childLinks = households.flatMap((household) =>
    household.children.map((child): ChartLink => {
      const position = child.data.parentPosition;
      const depth = depthOf(axis, household.depth);
      const from =
        position > 0
          ? { breadth: personCentre(household, position) - step / 2 - origin, depth }
          : { breadth: personCentre(household, 0) - origin, depth: depth + half };
      return {
        key: `link:${child.data.key}`,
        line: undefined,
        isByBirth: child.data.isByBirth,
        isUncertain: child.data.isUncertain,
        path: drawElbow(axis, from, {
          breadth: personCentre(child, 0) - origin,
          depth: depthOf(axis, child.depth) - half,
        }),
      };
    }),
  );
  return { cards, links: [...partnerLinks, ...childLinks] };
};

const mergeFocusCards = (ancestors: Part, descendants: Part): Part => {
  const centreCard = ancestors.cards[0];
  return {
    cards: descendants.cards
      .map((card) =>
        card.role === 'centre'
          ? {
              ...card,
              toggles: [...card.toggles, ...centreCard.toggles],
              otherParents: centreCard.otherParents,
            }
          : card,
      )
      .concat(ancestors.cards.slice(1)),
    links: [...ancestors.links, ...descendants.links],
  };
};

const drawPart = (
  kind: ChartKind,
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
): Part => {
  const { orientation } = options;
  const forwards: Axis = { orientation, direction: 1 };
  const backwards: Axis = { orientation, direction: -1 };
  const isHorizontal = orientation === 'horizontal';
  const ancestorAxis = isHorizontal ? forwards : backwards;
  if (kind === 'ancestors') return drawAncestors(tree, person, options, ancestorAxis);
  if (kind === 'descendants') return drawDescendants(tree, person, options, forwards);
  return mergeFocusCards(
    drawAncestors(tree, person, options, ancestorAxis),
    drawDescendants(tree, person, options, isHorizontal ? backwards : forwards),
  );
};

export const drawChart = (
  kind: ChartKind,
  tree: FamilyTree,
  person: Person,
  options: ChartOptions,
): Chart => {
  const { cards, links } = drawPart(kind, tree, person, options);
  const { width, height } = cardSizes[options.orientation];
  const left = Math.min(...cards.map(({ x }) => x)) - chartPadding;
  const top = Math.min(...cards.map(({ y }) => y)) - chartPadding;
  const right = Math.max(...cards.map(({ x }) => x)) + width + chartPadding;
  const bottom = Math.max(...cards.map(({ y }) => y)) + height + chartPadding;
  return { cards, links, bounds: { left, top, width: right - left, height: bottom - top } };
};

type Crowd = ReadonlyMap<Person, number>;

const moveOn = (crowd: Crowd, relativesOf: (person: Person) => readonly Person[]): Crowd => {
  const next = new Map<Person, number>();
  for (const [person, times] of crowd) {
    for (const relative of relativesOf(person)) {
      next.set(relative, (next.get(relative) ?? 0) + times);
    }
  }
  return next;
};

const countCards = (crowd: Crowd, cardsFor: (person: Person) => number): number =>
  sum([...crowd].map(([person, times]) => times * cardsFor(person)));

// When cousins marry, the same people come back again and again, and the number of cards
// grows far faster than the number of people.
export const generationsThatFit = (
  kind: ChartKind,
  tree: FamilyTree,
  person: Person,
  mostGenerations: number,
): number => {
  const parentsIn = (child: Person): readonly Person[] => {
    const { father, mother } = parentsOf(tree, child);
    return [father, mother].filter((parent) => parent !== undefined);
  };
  const childrenIn = (parent: Person): readonly Person[] =>
    partnershipsOf(tree, parent).flatMap(({ children }) => children);
  const start: Crowd = new Map([[person, 1]]);
  let ancestors = kind === 'descendants' ? new Map<Person, number>() : start;
  let descendants = kind === 'ancestors' ? new Map<Person, number>() : start;
  let cards = 0;
  for (let generation = 1; generation <= mostGenerations; generation++) {
    cards += countCards(ancestors, (child) => (parentsIn(child).length > 0 ? 2 : 0));
    ancestors = moveOn(ancestors, parentsIn);
    descendants = moveOn(descendants, childrenIn);
    cards += countCards(descendants, ({ partnerFamilyIds }) => 1 + partnerFamilyIds.length);
    if (cards > mostCards) return Math.max(generation - 1, 1);
  }
  return mostGenerations;
};

const pathPrefixes = (path: string): readonly string[] =>
  path.split('').map((_, index) => path.slice(0, index));

export const revealAncestor = (
  tree: FamilyTree,
  start: Person,
  personId: string | undefined,
  options: Pick<ChartOptions, 'generations' | 'toggledKeys'>,
): ReadonlySet<string> => {
  const paths = ancestorsOf(tree, start).flatMap(({ person, path }) =>
    person.id === personId ? [path] : [],
  );
  const shortest = paths.sort((a, b) => a.length - b.length)[0] ?? '';
  const toggledKeys = new Set(options.toggledKeys);
  for (const prefix of pathPrefixes(shortest)) {
    const key = `up:${prefix}`;
    if (isOpen(key, prefix.length, { ...options, toggledKeys })) continue;
    if (!toggledKeys.delete(key)) toggledKeys.add(key);
  }
  return toggledKeys;
};
