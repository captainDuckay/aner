import { typeOf } from '../photos/functions';
import { Tool } from './types';

interface Property {
  readonly type?: string;
  readonly enum?: readonly unknown[];
  readonly items?: object;
  readonly properties?: Readonly<Record<string, Property>>;
  readonly required?: readonly string[];
}

const kindOf = (value: unknown): string => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return Number.isInteger(value) ? 'integer' : typeof value;
};

const checkValue = (name: string, value: unknown, property: Property): readonly string[] => {
  if (property.enum && !property.enum.includes(value)) {
    return [`${name} must be one of ${property.enum.join(', ')}`];
  }
  if (property.type && kindOf(value) !== property.type) {
    return [`${name} must be of the type ${property.type}`];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      checkValue(`${name}[${index}]`, item, property.items ?? {}),
    );
  }
  return property.type === 'object' ? findInputProblems(property, value as object, `${name}.`) : [];
};

// Browsers hand over what the agent wrote without comparing it to the schema.
export const findInputProblems = (
  { properties = {}, required = [] }: Property,
  input: object,
  prefix = '',
): readonly string[] => {
  const given = Object.entries(input).filter(([, value]) => value !== undefined);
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

export const describe = <const Schema extends object>(
  tool: WebMCP.ModelContextToolFromSchema<Schema>,
): Tool => tool as unknown as Tool;

const readBytes = (content: string): Uint8Array<ArrayBuffer> | undefined => {
  try {
    return Uint8Array.from(atob(content.replace(/^data:[^,]*,/, '')), (letter) =>
      letter.charCodeAt(0),
    );
  } catch {
    return undefined;
  }
};

export const readGivenFile = (fileName: string, content: string): File | undefined => {
  const bytes = readBytes(content);
  return bytes?.length ? new File([bytes], fileName, { type: typeOf(fileName) }) : undefined;
};
