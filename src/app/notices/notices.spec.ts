import { describe, expect, it } from 'vite-plus/test';
import { Notices } from './notices';

describe('Notices progress handles', () => {
  it('keeps concurrent tasks independent when one finishes first', () => {
    const notices = new Notices();
    const first = notices.startProgress();
    const second = notices.startProgress();

    first.update(1, 5, 'First: 1 of 5');
    second.update(2, 10, 'Second: 2 of 10');
    expect(notices.progress()).toHaveLength(2);

    first.finish();
    expect(notices.progress()).toEqual([{ id: 2, text: 'Second: 2 of 10', done: 2, total: 10 }]);

    // Updates after finish are ignored.
    first.update(2, 5, 'Late update');
    expect(notices.progress()).toHaveLength(1);

    second.finish();
    expect(notices.progress()).toEqual([]);
  });
});
