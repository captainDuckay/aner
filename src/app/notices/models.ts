export interface Notice {
  readonly text: string;
  readonly actionLabel: string | undefined;
  readonly act: (() => void) | undefined;
}
