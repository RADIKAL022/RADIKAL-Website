'use client';

import { useSyncExternalStore } from 'react';

/**
 * Browser-only storage for the shop demonstration: cart, demo orders, demo sign-in and cookie
 * choices. Nothing here is ever sent to a server.
 */
const NS = 'radikal:site:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(NS + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(NS + key, JSON.stringify(value));
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new CustomEvent('rk:store', { detail: key }));
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(NS + key);
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new CustomEvent('rk:store', { detail: key }));
}

export const store = { get: read, set: write, del: remove };

/** Live value of a stored key; the server render (and first client render) shows the fallback. */
function useStored<T>(key: string, fallback: T): T {
  return useSyncExternalStore(
    (notify) => {
      const onStore = () => {
        notify();
      };
      window.addEventListener('rk:store', onStore);
      window.addEventListener('storage', onStore);
      return () => {
        window.removeEventListener('rk:store', onStore);
        window.removeEventListener('storage', onStore);
      };
    },
    () => snapshot(key, fallback),
    () => fallback,
  );
}

const snapshots = new Map<string, { raw: string | null; value: unknown }>();
function snapshot<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(NS + key);
  } catch {
    /* storage blocked */
  }
  const known = snapshots.get(key);
  if (known?.raw === raw) return known.value as T;
  let value: T = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  snapshots.set(key, { raw, value });
  return value;
}

export interface CartItem {
  key: string;
  type: 'product' | 'subscription';
  id: string;
  name: string;
  price: number;
  qty: number;
  meta?: string;
  sample?: boolean;
  image?: { src: string; alt: string };
  href: string;
}

export interface DemoOrder {
  id: string;
  date: string;
  items: CartItem[];
  subtotal: number;
  email: string;
  name: string;
}

export interface DemoSession {
  email: string;
  name: string;
  since: string;
}

const EMPTY_CART: CartItem[] = [];
const EMPTY_ORDERS: DemoOrder[] = [];

const cents = (n: number) => Math.round(n * 100);

export function cartSubtotal(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + cents(item.price) * item.qty, 0) / 100;
}

export function cartCount(items: readonly CartItem[]): number {
  return items.reduce((n, item) => n + item.qty, 0);
}

export const cart = {
  items: (): CartItem[] => read<CartItem[]>('cart', EMPTY_CART),
  add(item: Omit<CartItem, 'key' | 'qty'> & { qty?: number }): void {
    // Subscriptions are retired: the cart takes products only.
    if (item.type === 'subscription') return;
    const items = cart.items();
    const key = `${item.type}:${item.id}`;
    const existing = items.find((i) => i.key === key);
    if (existing) existing.qty = Math.min(99, existing.qty + (item.qty ?? 1));
    else items.push({ ...item, key, qty: Math.max(1, Math.min(99, item.qty ?? 1)) });
    write('cart', items);
  },
  setQty(key: string, qty: number): void {
    const q = Math.trunc(qty);
    let items = cart.items();
    if (!q || q < 1) items = items.filter((i) => i.key !== key);
    else
      items.forEach((i) => {
        if (i.key === key) i.qty = i.type === 'subscription' ? 1 : Math.min(99, q);
      });
    write('cart', items);
  },
  remove(key: string): void {
    write(
      'cart',
      cart.items().filter((i) => i.key !== key),
    );
  },
  clear(): void {
    write('cart', []);
  },
  /** Refreshes stored product prices, so every view shows what the server will charge. */
  syncPrices(products: readonly { id: string; price: number }[]): void {
    const stored = cart.items();
    // Drops subscription lines saved before the bag was retired.
    const items = stored
      .filter((item) => item.type === 'product')
      .map((item) => {
        const current = products.find((product) => product.id === item.id);
        if (!current || current.price === item.price) return item;
        return { ...item, price: current.price };
      });
    if (items.length !== stored.length || items.some((item, index) => item !== stored[index]))
      write('cart', items);
  },
};

export function useCartItems(): CartItem[] {
  return useStored<CartItem[]>('cart', EMPTY_CART);
}

export function useOrders(): DemoOrder[] {
  return useStored<DemoOrder[]>('orders', EMPTY_ORDERS);
}

export function useSession(): DemoSession | null {
  return useStored<DemoSession | null>('session', null);
}

/** True once the page runs in the browser (false during the server render and hydration). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

export { formatDate, money, money2 } from './format';
