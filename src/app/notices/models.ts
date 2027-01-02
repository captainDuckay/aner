export interface Notice {
  readonly text: string;
  readonly actionLabel: string | undefined;
  readonly act: (() => void) | undefined;
}

export interface ProgressItem {
  readonly id: number;
  readonly text: string;
  readonly done: number;
  readonly total: number;
}

export interface ProgressHandle {
  update(done: number, total: number, text: string): void;
  finish(): void;
}
