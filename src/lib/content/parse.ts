import type { z } from 'zod';

/**
 * Validates `data` against `schema` and throws an error that names the file and the exact
 * field that is wrong, so a bad CMS edit fails the build with a message an editor can act on.
 */
export function parseContent<T extends z.ZodType>(
  schema: T,
  data: unknown,
  source: string,
): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const details = result.error.issues
    .map((issue) => `  - ${formatPath(issue.path)}: ${issue.message}`)
    .join('\n');
  throw new Error(`Content error in ${source}:\n${details}`);
}

function formatPath(issuePath: readonly PropertyKey[]): string {
  if (issuePath.length === 0) return '(root)';
  return issuePath
    .map((part, index) => {
      if (typeof part === 'number') return `[${part}]`;
      const key = String(part);
      return index === 0 ? key : `.${key}`;
    })
    .join('');
}
