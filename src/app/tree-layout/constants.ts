import { CardSize } from './models';
import { Orientation } from './types';

export const cardSizes: Readonly<Record<Orientation, CardSize>> = {
  horizontal: { width: 232, height: 68 },
  vertical: { width: 176, height: 84 },
};

export const generationGap = 56;
export const siblingGap = 14;
export const partnerGap = 18;
export const chartPadding = 48;
export const cornerRadius = 8;
export const straightenWithin = 12;
export const mostCards = 1500;
