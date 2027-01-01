import { describe, expect, it } from 'vite-plus/test';
import { findInputProblems, readGivenFile } from './functions';

const schema = {
  type: 'object',
  properties: {
    personId: { type: 'string' },
    sex: { type: 'string', enum: ['male', 'female'] },
    offset: { type: 'integer' },
    sources: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
    },
  },
  required: ['personId'],
};

describe('findInputProblems', () => {
  it('accepts what follows the schema', () => {
    const input = { personId: 'I1', sex: 'male', offset: 25, sources: [{ title: 'Census' }] };
    expect(findInputProblems(schema, input)).toEqual([]);
    expect(findInputProblems(schema, { personId: 'I1', sex: undefined })).toEqual([]);
  });

  it('does not take null for something left out', () => {
    expect(findInputProblems(schema, { personId: null, sex: null, sources: [null] })).toEqual([
      'personId must be of the type string',
      'sex must be one of male, female',
      'sources[0] must be of the type object',
    ]);
  });

  it('tells about everything that does not', () => {
    const input = { sex: 'man', offset: '25', name: 'Anna', sources: [{}, 'Census'] };
    expect(findInputProblems(schema, input)).toEqual([
      'personId is missing',
      'sex must be one of male, female',
      'offset must be of the type integer',
      'name is not known here',
      'sources[0].title is missing',
      'sources[1] must be of the type object',
    ]);
  });
});

describe('readGivenFile', () => {
  it.each([['aGVq'], ['data:application/pdf;base64,aGVq']])('reads %s', async (content) => {
    const file = readGivenFile('letter.pdf', content);
    expect(file?.type).toBe('application/pdf');
    expect(await file?.text()).toBe('hej');
  });

  it('is nothing when the content is empty or not base64', () => {
    expect(readGivenFile('letter.pdf', '')).toBeUndefined();
    expect(readGivenFile('letter.pdf', '{"not": "base64"}')).toBeUndefined();
  });
});
