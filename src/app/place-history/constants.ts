export const historyFolder = 'history/1';

export const workKinds = [
  'farming',
  'fishing',
  'craft',
  'trade',
  'sea',
  'labour',
  'office',
  'means',
  'poor',
] as const;

export const sights = [
  'school',
  'inn',
  'mill',
  'dairy',
  'hall',
  'mission',
  'poorhouse',
  'brickworks',
  'station',
] as const;

export const yearOfWork = 1890;
export const yearOfSights = 1900;

export const reachKm = { named: 5, nearby: 3.5, station: 10, sameTown: 2 };

// These have grown over the parishes around them, so the nearest parish tells nothing about them.
export const placesWithoutFigures: readonly string[] = ['kobenhavn', 'kjobenhavn', 'copenhagen'];
