import { Schema } from './models';

const kindOf = (value: unknown): string => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return Number.isInteger(value) ? 'integer' : typeof value;
};

const isOfType = (value: unknown, type: string): boolean =>
  type === 'number' ? typeof value === 'number' : kindOf(value) === type;

const checkValue = (name: string, value: unknown, schema: Schema): readonly string[] => {
  if (schema.enum && !schema.enum.includes(value)) {
    return [`${name} must be one of ${schema.enum.join(', ')}`];
  }
  if (schema.type && !isOfType(value, schema.type)) {
    return [`${name} must be of the type ${schema.type}`];
  }
  if (schema.pattern && !new RegExp(schema.pattern).test(String(value))) {
    return [`${name} must match ${schema.pattern}`];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      checkValue(`${name}[${index}]`, item, schema.items ?? {}),
    );
  }
  return schema.type === 'object' ? findSchemaProblems(schema, value as object, `${name}.`) : [];
};

export const findSchemaProblems = (
  { properties = {}, required = [] }: Schema,
  input: object,
  prefix = '',
): readonly string[] => {
  const given = Object.entries(input).filter(([, value]) => value !== undefined && value !== null);
  const names = given.map(([name]) => name);
  return [
    ...required
      .filter((name) => !names.includes(name))
      .map((name) => `${prefix}${name} is missing`),
    ...given.flatMap(([name, value]) =>
      Object.hasOwn(properties, name)
        ? checkValue(`${prefix}${name}`, value, properties[name])
        : [`${prefix}${name} is not known here`],
    ),
  ];
};
