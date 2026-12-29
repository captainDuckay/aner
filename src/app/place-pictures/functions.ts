import { Chapter, YearSpan } from '../life-chapters/models';
import { kmPerUnit, project } from '../projection/functions';
import { worldWidth } from '../world-map/constants';
import { picturePages, yearsWorth } from './constants';
import { PlacePicture } from './models';

const yearsBetween = (year: number, span: YearSpan | undefined): number =>
  span ? Math.max(span.from - year, (year - span.to) * yearsWorth.tooLate, 0) : 0;

const isWithinReach = (
  { at, reachKm = 0 }: PlacePicture,
  { place }: Pick<Chapter, 'place'>,
): boolean => {
  if (!at || !place?.point || place.isRegion) return false;
  const [latitude, longitude] = at;
  const { x, y } = project(longitude, latitude, worldWidth);
  const km = Math.hypot(place.point.x - x, place.point.y - y) * kmPerUnit(place.point, worldWidth);
  return km <= reachKm;
};

const distanceInYears = (picture: PlacePicture, chapter: Chapter): number | undefined => {
  const { countries, at, reachKm = 0 } = picture;
  if (at) {
    return isWithinReach(picture, chapter) ? reachKm * yearsWorth.km : undefined;
  }
  if (!countries) return yearsWorth.anywhere;
  return countries.split(' ').includes(chapter.place?.country ?? '')
    ? yearsWorth.country
    : undefined;
};

export const choosePicture = (
  pictures: readonly PlacePicture[],
  chapter: Chapter,
  taken: ReadonlySet<PlacePicture>,
): PlacePicture | undefined =>
  pictures
    .flatMap((picture) => {
      const distance = distanceInYears(picture, chapter);
      return distance === undefined
        ? []
        : {
            picture,
            cost:
              distance +
              yearsBetween(picture.year, chapter.span) +
              (taken.has(picture) ? yearsWorth.again : 0),
          };
    })
    .sort((first, second) => first.cost - second.cost)[0]?.picture;

export const choosePictures = (
  pictures: readonly PlacePicture[],
  chapters: readonly Chapter[],
): readonly (PlacePicture | undefined)[] =>
  chapters.reduce<readonly (PlacePicture | undefined)[]>((chosen, chapter) => {
    const taken = new Set(chosen.filter((picture) => picture !== undefined));
    return [...chosen, choosePicture(pictures, chapter, taken)];
  }, []);

export const linkToPicture = ({ site, file }: PlacePicture): string =>
  picturePages[site] + encodeURIComponent(file.replaceAll(' ', '_'));
