'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Icon } from '@/components/proto/Icon';
import { brandLabel, categoryLabel, ProductCard } from '@/components/proto/ProductCard';
import { cx } from '@/lib/cx';
import { money } from '@/lib/demo/store';
import type { Product, Shop } from '@/types/content';

const SORTS = [
  ['featured', 'Featured'],
  ['price-asc', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['name', 'Name: A–Z'],
  ['newest', 'Newest'],
] as const;

interface Filters {
  cats: string[];
  brands: string[];
  q: string;
  sort: string;
  max: number;
}

const list = (value: string | null) => (value ?? '').split(',').filter(Boolean);

function fromParams(params: URLSearchParams, maxPrice: number): Filters {
  return {
    cats: list(params.get('category')),
    brands: list(params.get('brand')),
    q: params.get('q') ?? '',
    sort: params.get('sort') ?? 'featured',
    max: parseInt(params.get('max') ?? '', 10) || maxPrice,
  };
}

function toQuery(f: Filters, maxPrice: number): string {
  const sp = new URLSearchParams();
  if (f.cats.length) sp.set('category', f.cats.join(','));
  if (f.brands.length) sp.set('brand', f.brands.join(','));
  if (f.q) sp.set('q', f.q);
  if (f.sort !== 'featured') sp.set('sort', f.sort);
  if (f.max < maxPrice) sp.set('max', String(f.max));
  return sp.toString();
}

function filterProducts(shop: Shop, f: Filters): Product[] {
  const q = f.q.toLowerCase();
  const result = shop.products.filter((p) => {
    if (f.cats.length && !f.cats.includes(p.category)) return false;
    if (f.brands.length && !f.brands.includes(p.brand)) return false;
    if (p.price > f.max) return false;
    if (q) {
      const haystack = `${p.name} ${p.short ?? ''} ${categoryLabel(shop, p.category)} ${brandLabel(shop, p.brand)}`;
      if (!haystack.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  const by: Record<string, (a: Product, b: Product) => number> = {
    featured: (a, b) => Number(b.named) - Number(a.named) || a.order - b.order,
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => b.order - a.order,
  };
  return result.sort(by[f.sort] ?? by.featured ?? (() => 0));
}

/** The shop: category tabs, filters (category, brand, price), search, sorting and the product grid. */
export function Catalog({
  shop,
  title,
  headingId,
}: {
  shop: Shop;
  title: string;
  headingId: string;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const maxPrice = useMemo(() => Math.max(...shop.products.map((p) => p.price)), [shop.products]);
  const [filters, setFilters] = useState<Filters>(() =>
    fromParams(new URLSearchParams(params.toString()), maxPrice),
  );
  const [query, setQuery] = useState(filters.q);
  const [panel, setPanel] = useState(false);
  const written = useRef(toQuery(filters, maxPrice));

  // Links from the menu change the address while this page stays open: follow them.
  useEffect(() => {
    const current = params.toString();
    if (current === written.current) return;
    written.current = current;
    const next = fromParams(new URLSearchParams(current), maxPrice);

    setFilters(next);
    setQuery(next.q);
  }, [params, maxPrice]);

  const update = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const qs = toQuery(next, maxPrice);
    written.current = qs;
    window.history.replaceState(null, '', pathname + (qs ? `?${qs}` : ''));
    setFilters(next);
  };

  // Typing in the search box applies after a short pause.
  useEffect(() => {
    if (query.trim() === filters.q) return;
    const t = setTimeout(() => {
      update({ q: query.trim() });
    }, 160);
    return () => {
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const results = useMemo(() => filterProducts(shop, filters), [shop, filters]);
  const reset = () => {
    setQuery('');
    update({ cats: [], brands: [], q: '', max: maxPrice });
  };
  const toggle = (key: 'cats' | 'brands', id: string) => {
    update({
      [key]: filters[key].includes(id)
        ? filters[key].filter((x) => x !== id)
        : [...filters[key], id],
    });
  };

  const chips: { kind: string; value: string; label: string }[] = [
    ...filters.cats.map((v) => ({ kind: 'cat', value: v, label: categoryLabel(shop, v) })),
    ...filters.brands.map((v) => ({ kind: 'brand', value: v, label: brandLabel(shop, v) })),
    ...(filters.q ? [{ kind: 'q', value: filters.q, label: `“${filters.q}”` }] : []),
    ...(filters.max < maxPrice
      ? [{ kind: 'max', value: String(filters.max), label: `Up to ${money(filters.max)}` }]
      : []),
  ];
  const removeChip = (kind: string, value: string) => {
    if (kind === 'cat') update({ cats: filters.cats.filter((x) => x !== value) });
    else if (kind === 'brand') update({ brands: filters.brands.filter((x) => x !== value) });
    else if (kind === 'q') {
      setQuery('');
      update({ q: '' });
    } else update({ max: maxPrice });
  };

  const heading =
    filters.cats.length === 1
      ? categoryLabel(shop, filters.cats[0] ?? '')
      : filters.brands.length === 1
        ? brandLabel(shop, filters.brands[0] ?? '')
        : filters.q
          ? `Results for “${filters.q}”`
          : title;
  const count = `${results.length} ${results.length === 1 ? 'product' : 'products'}`;
  const quick = [{ id: '', label: 'All' }, ...shop.categories];

  const group = (
    name: string,
    key: 'cats' | 'brands',
    options: { id: string; label: string }[],
  ) => (
    <fieldset className="filter-group">
      <legend>{name}</legend>
      {options.map((o) => {
        const n = shop.products.filter(
          (p) => (key === 'cats' ? p.category : p.brand) === o.id,
        ).length;
        return (
          <label className="check" key={o.id}>
            <input
              type="checkbox"
              checked={filters[key].includes(o.id)}
              onChange={() => {
                toggle(key, o.id);
              }}
            />
            <span>{o.label}</span>
            <span className="check__count">{n}</span>
          </label>
        );
      })}
    </fieldset>
  );

  return (
    <>
      <div className="shop-tabs" role="group" aria-label="Quick category filter">
        {quick.map((c) => (
          <button
            key={c.id}
            className="tab-chip"
            type="button"
            aria-pressed={
              c.id ? filters.cats.length === 1 && filters.cats[0] === c.id : !filters.cats.length
            }
            onClick={() => {
              update({ cats: c.id ? [c.id] : [] });
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="shop-layout">
        <aside className={cx('filters', panel && 'is-open')} id="filters" aria-label="Filters">
          <h2 className="sr-only">Filters</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            {group('Category', 'cats', shop.categories)}
            {group('Brand', 'brands', shop.brands)}
            <fieldset className="filter-group">
              <legend>Price</legend>
              <label className="range">
                <span>
                  Up to <output>{money(filters.max)}</output>
                </span>
                <input
                  type="range"
                  min={5}
                  max={maxPrice}
                  step={1}
                  value={filters.max}
                  aria-label="Maximum price"
                  onChange={(event) => {
                    update({ max: parseInt(event.target.value, 10) });
                  }}
                />
              </label>
            </fieldset>
          </form>
          <button
            className="btn btn--ghost btn--small"
            type="button"
            style={{ marginTop: 18 }}
            onClick={reset}
          >
            Clear all filters
          </button>
        </aside>
        <div>
          <div className="shop-toolbar">
            <h2 className="section-title" id={headingId}>
              {heading}
            </h2>
            <p className="shop-count" aria-live="polite">
              {count}
            </p>
          </div>
          <div className="shop-toolbar">
            <form
              className="shop-toolbar__search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
              }}
            >
              <label className="sr-only" htmlFor="shop-search">
                Search products
              </label>
              <Icon name="search" />
              <input
                className="input"
                id="shop-search"
                type="search"
                placeholder="Search products"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </form>
            <div className="btn-row">
              <button
                className="btn btn--ghost btn--small filters-toggle"
                type="button"
                aria-expanded={panel}
                aria-controls="filters"
                onClick={() => {
                  setPanel((value) => !value);
                }}
              >
                Filters
              </button>
              <label className="sr-only" htmlFor="shop-sort">
                Sort by
              </label>
              <select
                id="shop-sort"
                value={filters.sort}
                onChange={(event) => {
                  update({ sort: event.target.value });
                }}
              >
                {SORTS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {chips.length ? (
            <div className="chips">
              {chips.map((chip) => (
                <button
                  key={`${chip.kind}-${chip.value}`}
                  type="button"
                  className="chip"
                  onClick={() => {
                    removeChip(chip.kind, chip.value);
                  }}
                >
                  {chip.label} <Icon name="close" />
                  <span className="sr-only"> — remove filter</span>
                </button>
              ))}
            </div>
          ) : null}
          <div className="p-grid shop-grid">
            {results.map((product) => (
              <ProductCard key={product.id} product={product} shop={shop} />
            ))}
          </div>
          {results.length === 0 ? (
            <div className="empty-state">
              <h2>Nothing matches yet.</h2>
              <p>Try another word or clear the filters.</p>
              <button className="btn" type="button" onClick={reset}>
                Clear filters
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
