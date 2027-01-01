type RequiredIn<S> = S extends { readonly required: readonly (infer Name)[] } ? Name : never;

type Fields<S, Properties> = {
  readonly [Name in keyof Properties as Name extends RequiredIn<S> ? Name : never]: FromSchema<
    Properties[Name]
  >;
} & {
  readonly [Name in keyof Properties as Name extends RequiredIn<S> ? never : Name]?: FromSchema<
    Properties[Name]
  >;
};

// What a value looks like when it follows a schema that is written "as const".
export type FromSchema<S> = S extends { readonly enum: readonly (infer Value)[] }
  ? Value
  : S extends { readonly type: 'string' }
    ? string
    : S extends { readonly type: 'integer' }
      ? number
      : S extends { readonly type: 'array'; readonly items: infer Item }
        ? readonly FromSchema<Item>[]
        : S extends { readonly type: 'object'; readonly properties: infer Properties }
          ? Fields<S, Properties>
          : never;
