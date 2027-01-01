import { BackupProblemKind } from './types';

export class BackupProblem extends Error {
  constructor(readonly kind: BackupProblemKind) {
    super(`This backup is ${kind}`);
  }
}
