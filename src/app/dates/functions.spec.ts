import { describe, expect, it } from 'vite-plus/test';
import { interpretDate, parseDate } from './functions';

describe('parseDate', () => {
  it.each([
    ['7 JUN 1994', '7 Jun 1994', '1994', 1994],
    ['07 JUN 1994', '7 Jun 1994', '1994', 1994],
    ['ABT 1829', 'about 1829', 'c. 1829', 1829],
    ['BEF 3 MAY 1850', 'before 3 May 1850', 'before 1850', 1850],
    ['BET 1820 AND 1830', '1820 – 1830', '1820–1830', 1820],
    ['FROM 1901 TO 1906', 'from 1901 to 1906', '1901–1906', 1901],
    ['BET 2 JAN 1780 AND ABT 1790', 'BET 2 JAN 1780 AND ABT 1790', 'c. 1780', 1780],
    ['@#DJULIAN@ 1 JAN 1700', '1 Jan 1700 (Julian)', '1700', 1700],
    ['@#DFRENCH R@ 2 PLUV 1', '21 Jan 1793 (2 Pluviôse I)', '1793', 1793],
    ['ABT @#DFRENCH R@ VEND 2', 'about 1793 (Vendémiaire II)', 'c. 1793', 1793],
    ['FRENCH_R 2 PLUV 1', '21 Jan 1793 (2 Pluviôse I)', '1793', 1793],
    ['@#DHEBREW@ 2 TVT 5758', '31 Dec 1997 (2 Tevet 5758)', '1997', 1997],
    ['INT 1812 (the year of the fire)', 'about 1812', 'c. 1812', 1812],
    ['(during the war)', 'during the war', 'during the war', undefined],
    ['1829ca', '1829ca', 'c. 1829', 1829],
    ['x', 'x', 'x', undefined],
    ['44 B.C.', '44 BC', '44 BC', -43],
    ['ABT 1200 BCE', 'about 1200 BC', 'c. 1200 BC', -1199],
    ['15 MAR 44 BC', '15 Mar 44 BC', '44 BC', -43],
    ['(41 BBY)', '41 BBY', '41 BBY', -41],
    ['(BEF 66 BBY)', 'before 66 BBY', 'before 66 BBY', -66],
    ['(BET 1 BBY AND 4 ABY)', '1 BBY – 4 ABY', '1 BBY–4 ABY', -1],
    ['0 BBY', '0 ABY', '0 ABY', 0],
  ])('reads %s', (raw, text, shortText, year) => {
    expect(parseDate(raw)).toMatchObject({ text, shortText });
    expect(parseDate(raw)?.year).toBe(year);
  });

  it('knows whose years they are', () => {
    expect(parseDate('4 ABY')?.era).toBe('galactic');
    expect(parseDate('44 BC')?.era).toBe('common');
  });

  it('sorts by day within a year', () => {
    const [early, late] = ['31 JAN 1900', '1 FEB 1900'].map((raw) => parseDate(raw)?.sortValue);
    expect(early).toBeLessThan(late ?? 0);
  });
});

describe('interpretDate', () => {
  it.each([
    ['1845', '1845'],
    ['12 March 1845', '12 MAR 1845'],
    ['12. marts 1845', '12 MAR 1845'],
    ['3. Mai 1850', '3 MAY 1850'],
    ['March 12, 1845', '12 MAR 1845'],
    ['1st May 1900', '1 MAY 1900'],
    ['12/3/1845', '12 MAR 1845'],
    ['3/25/1845', '25 MAR 1845'],
    ['12.03.1845', '12 MAR 1845'],
    ['1845-03-12', '12 MAR 1845'],
    ['okt. 1801', 'OCT 1801'],
    ['3/1845', 'MAR 1845'],
    ['ca. 1845', 'ABT 1845'],
    ['omkring 1845', 'ABT 1845'],
    ['før 1845', 'BEF 1845'],
    ['after 2 May 1850', 'AFT 2 MAY 1850'],
    ['1840-1845', 'BET 1840 AND 1845'],
    ['mellem 1840 og 1845', 'BET 1840 AND 1845'],
    ['from 1901 to 1906', 'FROM 1901 TO 1906'],
    ['BET 1820 AND 1830', 'BET 1820 AND 1830'],
    ['44 BC', '44 B.C.'],
    ['44 f.Kr.', '44 B.C.'],
    ['41 BBY', '(41 BBY)'],
    ['about 41 bby', '(ABT 41 BBY)'],
  ])('understands %s', (typed, value) => {
    expect(interpretDate(typed)).toMatchObject({ value, isUnderstood: true });
  });

  it.each(['31 Feb 1845', 'the winter of 1845', 'married 1845'])('keeps %s as written', (typed) => {
    expect(interpretDate(typed)).toEqual({ value: `(${typed})`, text: typed, isUnderstood: false });
  });

  it('understands its own output, so an edit of a stored date is safe', () => {
    for (const value of [
      'ABT MAR 1845',
      'BET 1840 AND 2 MAY 1845',
      'FROM 1901 TO 1906',
      'BEF 1700',
      '44 B.C.',
      '(ABT 41 BBY)',
      '(BET 1 BBY AND 4 ABY)',
    ]) {
      expect(interpretDate(parseDate(value)?.text ?? '').value).toBe(value);
    }
  });
});
