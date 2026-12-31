import { Look } from './models';

// Without an earlier visit nothing is new, because everything is.
export const startLook = (known: Look | undefined, publishedAt: number): Look =>
  known ?? { seenAt: publishedAt };

export const isUnseen = ({ seenAt }: Look, publishedAt: number): boolean => seenAt < publishedAt;

export const finishLook = (look: Look, publishedAt: number): Look =>
  isUnseen(look, publishedAt) ? { seenAt: publishedAt, seenBefore: look.seenAt } : look;

export const readLook = (text: string | null): Look | undefined => {
  try {
    const look: Partial<Look> | null = JSON.parse(text ?? 'null');
    return typeof look?.seenAt === 'number'
      ? { seenAt: look.seenAt, seenBefore: look.seenBefore }
      : undefined;
  } catch {
    return undefined;
  }
};
