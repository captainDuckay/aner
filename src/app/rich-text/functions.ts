import { TextPart } from './models';

const urlPattern = /(https?:\/\/[^\s<>"]*[^\s<>".,;:)\]])/;

export const describeUrl = (url: string): string =>
  URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : '';

export const splitLinks = (text: string): readonly TextPart[] =>
  text
    .split(urlPattern)
    .filter(Boolean)
    .map((part) =>
      urlPattern.test(part) && URL.canParse(part)
        ? { text: describeUrl(part), url: part }
        : { text: part, url: undefined },
    );
