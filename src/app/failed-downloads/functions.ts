const signsOfFailedDownload =
  /dynamically imported module|importing a module script failed|NG0750/i;

export const isFailedDownload = (error: unknown): boolean =>
  error instanceof Error && signsOfFailedDownload.test(error.message);
