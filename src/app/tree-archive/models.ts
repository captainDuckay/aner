export interface SavedTree {
  readonly id: string;
  readonly title: string;
  readonly fileName: string;
  readonly peopleCount: number;
  readonly createdAt: number;
  readonly changedAt: number;
  readonly keptAt: number;
  readonly file: LinkedFile | undefined;
}

export interface LinkedFile {
  readonly handle: FileSystemFileHandle;
  readonly modifiedAt: number;
}

export interface OpenedTree {
  readonly entry: SavedTree;
  readonly gedcom: string;
}

export interface ArchiveChange {
  readonly treeId: string;
  readonly isRemoved: boolean;
}
