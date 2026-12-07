import { describe, expect, it } from 'vitest';

import { isEditorMessage } from './protocol';

describe('isEditorMessage', () => {
  it('accepts both preview modes', () => {
    expect(isEditorMessage({ type: 'radikal:preview-mode', mode: 'editing' })).toBe(true);
    expect(isEditorMessage({ type: 'radikal:preview-mode', mode: 'reading' })).toBe(true);
  });

  it('rejects an unsupported preview mode', () => {
    expect(isEditorMessage({ type: 'radikal:preview-mode', mode: 'presentation' })).toBe(false);
  });
});
