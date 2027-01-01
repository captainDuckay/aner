import { describe, expect, it } from 'vite-plus/test';
import { findSchemaProblems } from './functions';

const schema = {
  type: 'object',
  properties: {
    personId: { type: 'string' },
    sex: { type: 'string', enum: ['male', 'female'] },
    offset: { type: 'integer' },
    day: { type: 'string', pattern: String.raw`^\d{4}-\d\d$` },
    sources: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
    },
  },
  required: ['personId'],
};

describe('findSchemaProblems', () => {
  it('accepts what follows the schema', () => {
    const input = { personId: 'I1', sex: 'male', offset: 25, sources: [{ title: 'Census' }] };
    expect(findSchemaProblems(schema, input)).toEqual([]);
    expect(findSchemaProblems(schema, { personId: 'I1', sex: undefined })).toEqual([]);
  });

  it('tells about everything that does not', () => {
    const input = {
      sex: 'man',
      offset: '25',
      day: 'June',
      name: 'Anna',
      sources: [{}, 'Census', null],
    };
    expect(findSchemaProblems(schema, input)).toEqual([
      'personId is missing',
      'sex must be one of male, female',
      'offset must be of the type integer',
      String.raw`day must match ^\d{4}-\d\d$`,
      'name is not known here',
      'sources[0].title is missing',
      'sources[1] must be of the type object',
      'sources[2] must be of the type object',
    ]);
  });

  it.each([[10], [12.5]])('takes %d for a number', (left) => {
    expect(findSchemaProblems({ properties: { left: { type: 'number' } } }, { left })).toEqual([]);
  });
});
