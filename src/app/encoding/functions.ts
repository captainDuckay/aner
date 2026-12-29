import { anselAccents, anselCharacters } from './constants';

const newline = 0x0a;
const carriageReturn = 0x0d;
const space = 0x20;
const concTag = [0x43, 0x4f, 0x4e, 0x43];
const firstNonAsciiByte = 0x80;
const headerLength = 4096;

const isDigit = (byte: number) => byte >= 0x30 && byte <= 0x39;

const concPrefixLength = (bytes: Uint8Array, start: number): number => {
  let at = start;
  while (isDigit(bytes[at])) at++;
  if (at === start || bytes[at] !== space) return 0;
  at++;
  if (concTag.some((byte, index) => bytes[at + index] !== byte)) return 0;
  at += concTag.length;
  if (bytes[at] === space) return at + 1 - start;
  return at >= bytes.length || bytes[at] === newline || bytes[at] === carriageReturn
    ? at - start
    : 0;
};

// Some programs cut long values by byte count, so a CONC line can start in the middle of "ø".
// Joining after decoding would leave two broken characters. The parser joins all other lines.
export const joinSplitLines = (bytes: Uint8Array): Uint8Array => {
  const joined = new Uint8Array(bytes.length);
  let length = 0;
  let at = 0;
  while (at < bytes.length) {
    const end = joined[length - 1] === carriageReturn ? length - 1 : length;
    const canCutLetter = bytes[at] === newline && joined[end - 1] >= firstNonAsciiByte;
    const prefix = canCutLetter ? concPrefixLength(bytes, at + 1) : 0;
    if (prefix > 0) {
      length = end;
      at += 1 + prefix;
    } else {
      joined[length++] = bytes[at++];
    }
  }
  return joined.subarray(0, length);
};

const decodeAnsel = (bytes: Uint8Array): string => {
  const decoded: string[] = [];
  let accents = '';
  for (const byte of bytes) {
    const accent = anselAccents[byte];
    if (accent) {
      accents += accent;
      continue;
    }
    decoded.push(
      byte < firstNonAsciiByte ? String.fromCharCode(byte) : (anselCharacters[byte] ?? '\ufffd'),
      accents,
    );
    accents = '';
  }
  return decoded.join('').normalize('NFC');
};

const decodeUtf8 = (bytes: Uint8Array): string | undefined => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
};

const findUtf16Label = ([first, second]: Uint8Array): string | undefined => {
  if ((first === 0xff && second === 0xfe) || (first !== 0 && second === 0)) return 'utf-16le';
  if ((first === 0xfe && second === 0xff) || (first === 0 && second !== 0)) return 'utf-16be';
  return undefined;
};

const readDeclaredEncoding = (bytes: Uint8Array): string => {
  const header = new TextDecoder('windows-1252').decode(bytes.subarray(0, headerLength));
  return /^\s*1 CHAR (.+?)\s*$/m.exec(header)?.[1].toUpperCase() ?? '';
};

const legacyDecoders: Readonly<Record<string, (bytes: Uint8Array) => string>> = {
  ANSEL: decodeAnsel,
  MACINTOSH: (bytes) => new TextDecoder('macintosh').decode(bytes),
};

const decodeWindows = (bytes: Uint8Array): string => new TextDecoder('windows-1252').decode(bytes);

// Programs often declare one encoding and write another. Text that is valid UTF-8 is UTF-8,
// whatever the header says.
export const decodeGedcom = (data: ArrayBuffer): string => {
  const bytes = new Uint8Array(data);
  const utf16 = bytes.length > 1 ? findUtf16Label(bytes) : undefined;
  if (utf16) return new TextDecoder(utf16).decode(bytes);
  const joined = joinSplitLines(bytes);
  return (
    decodeUtf8(joined) ?? (legacyDecoders[readDeclaredEncoding(joined)] ?? decodeWindows)(joined)
  );
};
