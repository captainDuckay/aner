import { describe, expect, it } from 'vite-plus/test';
import { decodeGedcom, joinSplitLines } from './functions';

const encode = (text: string) => new TextEncoder().encode(text);

const joinBytes = (...parts: Uint8Array[]) => new Uint8Array(parts.flatMap((part) => [...part]));

const toLatin = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));

describe('decodeGedcom', () => {
  it('repairs a letter that is split across a CONC line', () => {
    const [first, second] = encode('ø');
    const file = joinBytes(
      encode('1 NOTE S'),
      new Uint8Array([first]),
      encode('\n2 CONC '),
      new Uint8Array([second]),
      encode('ren\n1 SEX M\n'),
    );
    expect(decodeGedcom(file.buffer)).toBe('1 NOTE Søren\n1 SEX M\n');
  });

  it('trusts valid UTF-8 over what the header claims', () => {
    const text = '0 HEAD\n1 CHAR ANSI\n0 @I1@ INDI\n1 NAME Søren //\n';
    expect(decodeGedcom(encode(text).buffer)).toBe(text);
  });

  it('reads an old Windows file', () => {
    const text = '0 HEAD\n1 CHAR ANSI\n0 @I1@ INDI\n1 NAME Søren Ærø //\n';
    expect(decodeGedcom(toLatin(text).buffer)).toBe(text);
  });

  it('reads ANSEL, where the accent comes before the letter', () => {
    const bytes = toLatin('0 HEAD\n1 CHAR ANSEL\n1 NOTE S\u00b2ren M\u00e8uller \u00eaAse\n');
    expect(decodeGedcom(bytes.buffer)).toContain('1 NOTE Søren Müller Åse');
  });

  it('reads UTF-16 with a byte order mark', () => {
    const text = '\ufeff0 HEAD\n1 NOTE Søren';
    const bytes = new Uint8Array(Uint16Array.from(text, (c) => c.charCodeAt(0)).buffer);
    expect(decodeGedcom(bytes.buffer)).toBe('0 HEAD\n1 NOTE Søren');
  });
});

describe('joinSplitLines', () => {
  it('joins a line only where a letter can have been cut', () => {
    const joined = joinSplitLines(
      encode('1 NOTE ø\r\n2 CONC  a\r\n2 CONC b\r\n1 NOTE\r\n2 CONC c'),
    );
    expect(new TextDecoder().decode(joined)).toBe('1 NOTE ø a\r\n2 CONC b\r\n1 NOTE\r\n2 CONC c');
  });
});
