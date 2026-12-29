import { describe, expect, it } from 'vite-plus/test';
import { emptyEvent, nameChangeTag } from '../tree-editing/constants';
import { applyChoice, chooseTag } from './functions';

describe('a name change', () => {
  it('is saved as a custom event, and found again when it is edited', () => {
    const saved = applyChoice({ ...emptyEvent, detail: 'Jens Dahl' }, nameChangeTag);
    expect(saved).toMatchObject({ tag: 'EVEN', customLabel: 'Name change', detail: 'Jens Dahl' });
    expect(chooseTag(saved)).toBe(nameChangeTag);
    expect(chooseTag({ ...saved, customLabel: 'Moved to the city' })).toBe('EVEN');
  });

  it('keeps the word of another language, and lets go of it when it becomes something else', () => {
    const danish = { ...emptyEvent, tag: 'EVEN', customLabel: 'Navneændring' };
    expect(applyChoice(danish, nameChangeTag).customLabel).toBe('Navneændring');
    expect(applyChoice(danish, 'RESI')).toMatchObject({ tag: 'RESI', customLabel: '' });
  });
});
