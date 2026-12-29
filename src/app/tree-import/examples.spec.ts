import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';
import { exampleNames } from './constants';

const translatedTags = ['PLAC', 'PAGE', 'OCCU', 'NOTE', 'CONT', 'TITL', 'EDUC'];

const readShape = (name: string): readonly string[] =>
  readFileSync(`public/examples/${name}`, 'utf8')
    .split('\n')
    .map((line) => {
      const tag = translatedTags.find((name) => line.includes(` ${name} `));
      return tag ? line.slice(0, line.indexOf(tag) + tag.length) : line;
    });

describe('the example family', () => {
  it('is the same in every language', () => {
    expect(readShape(exampleNames.da)).toEqual(readShape(exampleNames.en));
  });
});
