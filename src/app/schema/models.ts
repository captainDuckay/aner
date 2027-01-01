export interface Schema {
  readonly type?: string;
  readonly enum?: readonly unknown[];
  readonly pattern?: string;
  readonly items?: object;
  readonly properties?: Readonly<Record<string, Schema>>;
  readonly required?: readonly string[];
}
