import { z } from 'zod';

import { chosen, imageSchema, markdown, opt, trimmed } from './schemas.ts';

/**
 * Shop and journal data: lists of products, plans, looks and articles that several pages share.
 * Edited in the CMS under "Shop & plans" and "Our Voice articles".
 */

const id = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]+$/, 'use lowercase letters, numbers and dashes');

export const planTermSchema = z.object({
  months: z.number().int().min(1).max(36),
  label: trimmed(40),
  /** e.g. "(billed monthly)". */
  billing: opt(trimmed(40)),
  commitment: trimmed(80),
});

export const planTierSchema = z.object({
  id,
  name: trimmed(40),
  contents: trimmed(160),
  clutch: trimmed(120),
  /** Sentence shown under the plan cards while this bag is selected. */
  note: trimmed(300),
  /** Monthly price per plan length. Leave empty while the price is still to be confirmed. */
  prices: z
    .array(z.object({ months: z.number().int().min(1).max(36), price: z.number().min(0) }))
    .default([]),
});

export const productSchema = z.object({
  id,
  name: trimmed(80),
  category: id,
  brand: id,
  price: z.number().min(0),
  /** Position in "Featured" sorting and "Newest" (higher is newer). */
  order: z.number().int().min(1),
  featured: z.boolean().default(false),
  /** A product named in RADIKAL's own copy (not a sample listing). */
  named: z.boolean().default(false),
  /** A placeholder listing that only shows how the shop handles a full catalogue. */
  sample: z.boolean().default(false),
  short: opt(trimmed(300)),
  /** Short note shown under Ingredients. */
  ingredientNote: opt(trimmed(200)),
  image: imageSchema,
  /** Lifestyle photograph shown third in the product gallery. */
  photo: imageSchema,
});

export const lookbookSchema = z.object({
  id,
  title: trimmed(80),
  photo: imageSchema,
  photo2: imageSchema,
  text: trimmed(400),
  products: z.array(id).min(1).max(6),
});

export const shopSchema = z
  .object({
    categories: z
      .array(z.object({ id, label: trimmed(40) }))
      .min(1)
      .max(12),
    brands: z
      .array(z.object({ id, label: trimmed(60) }))
      .min(1)
      .max(20),
    bagImage: imageSchema,
    plans: z.object({
      cadence: trimmed(40),
      cta: trimmed(40),
      interestLabel: trimmed(40),
      tbcLabel: trimmed(60),
      terms: z.array(planTermSchema).min(1).max(6),
      tiers: z.array(planTierSchema).min(1).max(4),
    }),
    products: z.array(productSchema).min(1).max(200),
    defaults: z.object({
      sizePending: trimmed(80),
      descriptionPending: trimmed(300),
      sampleListing: trimmed(300),
      uprootNote: trimmed(400),
      promises: z.array(trimmed(160)).max(8),
    }),
    lookbooks: z.array(lookbookSchema).max(12).default([]),
  })
  .superRefine((shop, ctx) => {
    const categories = new Set(shop.categories.map((c) => c.id));
    const brands = new Set(shop.brands.map((b) => b.id));
    const products = new Set(shop.products.map((p) => p.id));
    shop.products.forEach((p, index) => {
      if (!categories.has(p.category)) {
        ctx.addIssue({
          code: 'custom',
          path: ['products', index, 'category'],
          message: `unknown category "${p.category}"`,
        });
      }
      if (!brands.has(p.brand)) {
        ctx.addIssue({
          code: 'custom',
          path: ['products', index, 'brand'],
          message: `unknown brand "${p.brand}"`,
        });
      }
    });
    shop.lookbooks.forEach((look, index) => {
      look.products.forEach((productId, k) => {
        if (!products.has(productId)) {
          ctx.addIssue({
            code: 'custom',
            path: ['lookbooks', index, 'products', k],
            message: `unknown product "${productId}"`,
          });
        }
      });
    });
    if (new Set(shop.products.map((p) => p.id)).size !== shop.products.length) {
      ctx.addIssue({ code: 'custom', path: ['products'], message: 'product ids must be unique' });
    }
  });

export const voiceCategorySchema = z.object({
  id,
  label: trimmed(60),
  icon: chosen(['pen', 'sprout', 'news'], 'pen'),
});

export const articleSchema = z.object({
  id,
  cat: id,
  title: trimmed(160),
  /** YYYY-MM-DD. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'a date like 2020-10-12'),
  read: z.number().int().min(1).max(60),
  image: imageSchema,
  featured: z.boolean().default(false),
  sample: z.boolean().default(false),
  /** Where the text comes from, shown in the note under the article. */
  basedOn: opt(trimmed(200)),
  excerpt: trimmed(400),
  body: markdown(20000),
});

export const voiceSchema = z
  .object({
    categories: z.array(voiceCategorySchema).min(1).max(8),
    articles: z.array(articleSchema).min(1).max(200),
    sampleNote: trimmed(300),
    basedOnNote: trimmed(300),
  })
  .superRefine((voice, ctx) => {
    const cats = new Set(voice.categories.map((c) => c.id));
    voice.articles.forEach((a, index) => {
      if (!cats.has(a.cat)) {
        ctx.addIssue({
          code: 'custom',
          path: ['articles', index, 'cat'],
          message: `unknown category "${a.cat}"`,
        });
      }
    });
    if (new Set(voice.articles.map((a) => a.id)).size !== voice.articles.length) {
      ctx.addIssue({ code: 'custom', path: ['articles'], message: 'article ids must be unique' });
    }
  });
