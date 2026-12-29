import { TranslationKey } from '../language/types';
import { Sight, WorkKind } from '../place-history/types';

export const reachOfFiguresYears = 35;
export const reachOfCountsYears = 20;
export const longestWaitForRailwayYears = 60;
export const smallestShareOfWork = 0.01;
export const mostKindsOfWork = 6;

export const workNames: Readonly<Record<WorkKind, TranslationKey>> = {
  farming: 'placeFacts.farming',
  fishing: 'placeFacts.fishing',
  craft: 'placeFacts.craft',
  trade: 'placeFacts.trade',
  sea: 'placeFacts.sea',
  labour: 'placeFacts.labour',
  office: 'placeFacts.office',
  means: 'placeFacts.means',
  poor: 'placeFacts.poor',
};

export const sightNames: Readonly<Record<Sight, TranslationKey>> = {
  school: 'placeFacts.school',
  inn: 'placeFacts.inn',
  mill: 'placeFacts.mill',
  dairy: 'placeFacts.dairy',
  hall: 'placeFacts.hall',
  mission: 'placeFacts.mission',
  poorhouse: 'placeFacts.poorhouse',
  brickworks: 'placeFacts.brickworks',
  station: 'placeFacts.station',
};
