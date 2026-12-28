export interface PermissionRequest {
  readonly mode: 'read' | 'readwrite';
}

export interface PermittedHandle extends FileSystemFileHandle {
  queryPermission(request: PermissionRequest): Promise<PermissionState>;
  requestPermission(request: PermissionRequest): Promise<PermissionState>;
}

export interface FileTypeFilter {
  readonly description: string;
  readonly accept: Readonly<Record<string, readonly string[]>>;
}

export interface FilePickerWindow {
  showOpenFilePicker(options: {
    readonly types: readonly FileTypeFilter[];
  }): Promise<readonly FileSystemFileHandle[]>;
  showSaveFilePicker(options: {
    readonly suggestedName: string;
    readonly types: readonly FileTypeFilter[];
  }): Promise<FileSystemFileHandle>;
}
