import { describe, expect, it } from 'vitest';

import { findImageField, findTextField, imagePathFromSrc, normalise, plainText } from './match';

const textBlock = {
  type: 'textBlock',
  tone: 'cream',
  eyebrow: 'About',
  heading: 'Rooting Livelihoods.',
  body: 'First **bold** paragraph with a [link](/x).\n\nSecond paragraph about Haiti.',
  image: { src: '/images/a.jpg', alt: 'Two women' },
  button: { label: 'Learn More', href: '/invest' },
};

describe('findTextField', () => {
  it('matches a heading exactly', () => {
    expect(findTextField(textBlock, 'Rooting Livelihoods.')).toMatchObject({
      kind: 'text',
      value: 'Rooting Livelihoods.',
    });
  });

  it('finds the Markdown field a clicked paragraph belongs to', () => {
    const hit = findTextField(textBlock, 'Second paragraph about Haiti.');
    expect(hit?.value).toBe(textBlock.body);
    expect(hit?.plain).toContain('first bold paragraph with a link.');
  });

  it('matches a button label with a small decoration beside it', () => {
    expect(findTextField(textBlock, 'Learn More →')?.value).toBe('Learn More');
  });

  it('does not mistake a short field inside a longer text for the clicked one', () => {
    // "About" (the eyebrow) appears inside the paragraph, but the paragraph is the body field.
    expect(findTextField(textBlock, 'Second paragraph about Haiti.')?.value).toBe(textBlock.body);
  });

  it('never returns settings, links or alt text', () => {
    expect(findTextField(textBlock, 'cream')).toBeNull();
    expect(findTextField(textBlock, '/invest')).toBeNull();
    expect(findTextField(textBlock, 'Two women')).toBeNull();
    expect(findTextField(textBlock, 'x')).toBeNull();
  });

  it('matches captions with separator lines and hashtags', () => {
    const caption = 'Enjoy! 🎧\n__________\n#podcast #haiti';
    expect(
      findTextField({ posts: [{ caption }] }, 'Enjoy! 🎧 __________ #podcast #haiti')?.value,
    ).toBe(caption);
  });

  it('searches nested lists (posts, cards, FAQ answers)', () => {
    const feed = { posts: [{ caption: 'The solution is in the roots.' }, { caption: 'Other' }] };
    expect(findTextField(feed, 'the solution is in the roots.')?.value).toBe(
      'The solution is in the roots.',
    );
  });
});

describe('findImageField', () => {
  it('finds the picture by its file path, at any depth', () => {
    expect(findImageField(textBlock, '/images/a.jpg')).toMatchObject({ kind: 'image' });
    expect(
      findImageField({ posts: [{ image: { src: '/images/p.jpg' } }] }, '/images/p.jpg'),
    ).toBeTruthy();
    expect(findImageField(textBlock, '/images/missing.jpg')).toBeNull();
  });
});

describe('helpers', () => {
  it('imagePathFromSrc unwraps next/image URLs', () => {
    expect(imagePathFromSrc('/_next/image?url=%2Fimages%2Fa.jpg&w=640&q=60', 'http://x')).toBe(
      '/images/a.jpg',
    );
    expect(imagePathFromSrc('/images/b.png', 'http://x')).toBe('/images/b.png');
  });

  it('plainText drops Markdown; normalise straightens quotes and spaces', () => {
    expect(plainText('## Title\n> **Quote** [here](/a)')).toBe('title quote here');
    expect(normalise('  “A tree’s”\n beauty ')).toBe('"a tree\'s" beauty');
  });
});
