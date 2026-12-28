import { Injectable, signal } from '@angular/core';
import { ChartKind, Orientation } from '../tree-layout/types';

type Generations = Readonly<Record<ChartKind | 'fan', number>>;

const generationsOnLargeScreens: Generations = {
  ancestors: 4,
  hourglass: 3,
  descendants: 4,
  fan: 7,
};
const generationsOnPhones: Generations = { ancestors: 2, hourglass: 1, descendants: 2, fan: 4 };

const isPhone = (): boolean => window.matchMedia?.('(max-width: 760px)').matches ?? false;

@Injectable({ providedIn: 'root' })
export class ChartSettings {
  readonly generations = signal<Generations>(
    isPhone() ? generationsOnPhones : generationsOnLargeScreens,
  );
  readonly orientations = signal<Readonly<Record<ChartKind, Orientation>>>({
    ancestors: isPhone() ? 'vertical' : 'horizontal',
    hourglass: 'vertical',
    descendants: 'vertical',
  });
  readonly fanColouring = signal<'line' | 'evidence'>('line');

  setGenerations(kind: ChartKind | 'fan', generations: number): void {
    this.generations.update((current) => ({ ...current, [kind]: generations }));
  }

  turn(kind: ChartKind): void {
    this.orientations.update((current) => ({
      ...current,
      [kind]: current[kind] === 'horizontal' ? 'vertical' : 'horizontal',
    }));
  }
}
