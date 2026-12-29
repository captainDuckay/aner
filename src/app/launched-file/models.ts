export interface Launch {
  readonly files: readonly FileSystemFileHandle[];
}

export interface LaunchWindow {
  readonly launchQueue?: { setConsumer(consume: (launch: Launch) => void): void };
}
