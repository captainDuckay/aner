import { typeOf } from '../photos/functions';
import { Tool } from './types';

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
