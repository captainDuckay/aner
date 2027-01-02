import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { hasUnsavedPhotos } from '../tree-archive/functions';
import { StoredTree } from '../tree-archive/models';
import { savedEntryChange, timeAfter } from './functions';

describe('timeAfter', () => {
  afterEach(() => void vi.useRealTimers());

  it('is now, or later than everything that seems to have happened after now', () => {
    vi.useFakeTimers({ now: 1000 });
    expect(timeAfter()).toBe(1000);
    expect(timeAfter(400, undefined)).toBe(1000);
    expect(timeAfter(1000)).toBe(1001);
    expect(timeAfter(5000, 7000)).toBe(7001);
  });
});

describe('savedEntryChange', () => {
  afterEach(() => void vi.useRealTimers());

  it('does not mark photos saved when new photos were added while packing', () => {
    vi.useFakeTimers({ now: 5000 });
    const records = [{ id: '', tag: 'HEAD', value: '', children: [] }];
    const entry: StoredTree = {
      id: 'tree-1',
      title: 'Berg',
      fileName: 'berg.ged',
      file: undefined,
      peopleCount: 1,
      createdAt: 1000,
      changedAt: 2000,
      keptAt: 2000,
      photosChangedAt: 4000,
      photosKeptAt: 2000,
    };

    const duringPack = savedEntryChange(entry, records, {
      treeId: 'tree-1',
      records,
      photosChangedAt: 3000,
      includesPhotos: true,
    });
    expect(hasUnsavedPhotos({ ...entry, ...duringPack })).toBe(true);

    const upToDate = savedEntryChange(entry, records, {
      treeId: 'tree-1',
      records,
      photosChangedAt: 4000,
      includesPhotos: true,
    });
    expect(hasUnsavedPhotos({ ...entry, ...upToDate })).toBe(false);
  });
});
