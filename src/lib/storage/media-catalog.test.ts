import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import bundledImages from './bundled-media.json';

describe('bundled media catalog', () => {
  it('contains only present images accepted by editable image fields', () => {
    expect(bundledImages.length).toBeGreaterThan(0);
    for (const imagePath of bundledImages) {
      expect(imagePath).toMatch(/^\/images\/[\w\-./]+\.(?:jpe?g|png|webp|avif|gif|svg)$/i);
      expect(existsSync(`public${imagePath}`)).toBe(true);
    }
  });

  it('indexes nested media so selecting it can preserve the complete path', () => {
    expect(bundledImages).toContain('/images/ingredients/woven-handbag.jpg');
    expect(bundledImages).toContain('/images/sdg/goal-1.svg');
  });
});
