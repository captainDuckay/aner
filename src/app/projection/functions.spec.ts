import { describe, expect, it } from 'vite-plus/test';
import { kmPerUnit, project, unproject } from './functions';

const width = 65_536;

describe('unproject', () => {
  it('gives back the position that was projected', () => {
    const { longitude, latitude } = unproject(project(8.4807, 55.6211, width), width);
    expect(longitude).toBeCloseTo(8.4807, 6);
    expect(latitude).toBeCloseTo(55.6211, 6);
  });
});

describe('kmPerUnit', () => {
  it('follows how the map stretches towards the poles', () => {
    expect(kmPerUnit(project(0, 0, width), width)).toBeCloseTo(0.611, 3);
    expect(kmPerUnit(project(8, 60, width), width)).toBeCloseTo(0.306, 3);
  });
});
