'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { cx } from '@/lib/cx';
import { cartSubtotal, money2, store, useCartItems } from '@/lib/demo/store';
import type { Site } from '@/types/content';

import { CartLine } from './CartLine';
import { Icon } from './Icon';
import { PageEffects } from './PageEffects';

interface ToastAction {
  label: string;
  href: string;
}

interface UiContext {
  /** Shows a short message at the bottom of the screen. */
  toast: (message: ReactNode, action?: ToastAction) => void;
  openCart: () => void;
  closeCart: () => void;
  lockScroll: (on: boolean) => void;
}

const Ui = createContext<UiContext | null>(null);

export function useToast(): UiContext {
  const value = useContext(Ui);
  if (!value) throw new Error('useToast must be used inside SiteProviders');
  return value;
}

/** Toast, cart drawer, cookie notice and page effects shared by every page. */
export function SiteProviders({ site, children }: { site: Site; children: ReactNode }) {
  const [message, setMessage] = useState<{ body: ReactNode; action?: ToastAction } | null>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const locks = useRef(0);

  const toast = useCallback((body: ReactNode, action?: ToastAction) => {
    setMessage(action ? { body, action } : { body });
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setVisible(false);
    }, 4200);
  }, []);

  const lockScroll = useCallback((on: boolean) => {
    locks.current = Math.max(0, locks.current + (on ? 1 : -1));
    document.documentElement.classList.toggle('is-locked', locks.current > 0);
  }, []);

  const openCart = useCallback(() => {
    setCartOpen(true);
  }, []);
  const closeCart = useCallback(() => {
    setCartOpen(false);
  }, []);

  const value = useMemo(
    () => ({ toast, openCart, closeCart, lockScroll }),
    [toast, openCart, closeCart, lockScroll],
  );

  return (
    <Ui.Provider value={value}>
      {children}
      <CartDrawer open={cartOpen} />
      <CookieNotice site={site} />
      <div className={cx('toast', visible && 'is-visible')} role="status" aria-live="polite">
        {message ? (
          <>
            <p>{message.body}</p>
            {message.action ? (
              <Link className="toast__action" href={message.action.href}>
                {message.action.label}
              </Link>
            ) : null}
          </>
        ) : null}
      </div>
      <PageEffects />
    </Ui.Provider>
  );
}

function CartDrawer({ open }: { open: boolean }) {
  const { closeCart, lockScroll } = useToast();
  const items = useCartItems();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLElement | null>(null);
  const lastFocus = useRef<Element | null>(null);

  // The drawer is not used on the cart and checkout pages themselves.
  const disabled = pathname === '/cart' || pathname === '/checkout';

  useEffect(() => {
    if (open && !disabled) {
      lastFocus.current = document.activeElement;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMounted(true);
      lockScroll(true);
      const frame = requestAnimationFrame(() => {
        setShown(true);
        panel.current?.focus();
      });
      return () => {
        cancelAnimationFrame(frame);
        lockScroll(false);
      };
    }
    setShown(false);
    const t = setTimeout(() => {
      setMounted(false);
    }, 420);
    return () => {
      clearTimeout(t);
    };
  }, [open, disabled, lockScroll]);

  if (!mounted) return null;
  const close = () => {
    closeCart();
    if (lastFocus.current instanceof HTMLElement) lastFocus.current.focus();
  };
  return (
    <div
      className={cx('cart-drawer', shown && 'is-open')}
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <div className="cart-drawer__scrim" onClick={close} aria-hidden="true" />
      <aside
        className="cart-drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        ref={panel}
      >
        <header className="cart-drawer__head">
          <h2 id="drawer-title">Your Cart</h2>
          <button type="button" className="icon-btn" aria-label="Close cart" onClick={close}>
            <Icon name="close" />
          </button>
        </header>
        <ul className="cart-drawer__lines">
          {items.map((item) => (
            <CartLine key={item.key} item={item} compact />
          ))}
        </ul>
        {items.length === 0 ? (
          <div className="cart-drawer__empty">
            <p>Your cart is empty.</p>
            <Link className="btn" href="/shop" onClick={close}>
              Shop RADIKAL
            </Link>
          </div>
        ) : (
          <footer className="cart-drawer__foot">
            <p className="cart-drawer__sub">
              <span>Subtotal</span>
              <strong>{money2(cartSubtotal(items))}</strong>
            </p>
            <p className="cart-drawer__note">
              Shipping and taxes calculated at checkout. Demo cart — no order is placed.
            </p>
            <Link className="btn btn--solid" href="/cart" onClick={close}>
              View cart &amp; checkout
            </Link>
          </footer>
        )}
      </aside>
    </div>
  );
}

function CookieNotice({ site }: { site: Site }) {
  const c = site.cookie;
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const analytics = useRef<HTMLInputElement | null>(null);
  const marketing = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (store.get<object | null>('cookies', null)) return;
    const t = setTimeout(() => {
      setMounted(true);
      document.body.classList.add('has-cookie');
      requestAnimationFrame(() => {
        setVisible(true);
      });
    }, 1400);
    const reopen = () => {
      setMounted(true);
      document.body.classList.add('has-cookie');
      requestAnimationFrame(() => {
        setVisible(true);
      });
    };
    window.addEventListener('rk:cookies-reopen', reopen);
    return () => {
      clearTimeout(t);
      window.removeEventListener('rk:cookies-reopen', reopen);
    };
  }, []);

  const done = (all: boolean) => {
    store.set('cookies', {
      analytics: all || Boolean(analytics.current?.checked),
      marketing: all || Boolean(marketing.current?.checked),
      at: Date.now(),
    });
    setVisible(false);
    document.body.classList.remove('has-cookie');
    setTimeout(() => {
      setMounted(false);
    }, 400);
  };

  if (!mounted) return null;
  return (
    <section className={cx('cookie', visible && 'is-visible')} aria-label="Cookie preferences">
      <h2 className="cookie__title">{c.title}</h2>
      <p className="cookie__text">
        {c.text} <Link href={c.privacyLink.href}>{c.privacyLink.label}</Link>.
        {c.note ? (
          <>
            {' '}
            <em>{c.note}</em>
          </>
        ) : null}
      </p>
      <form
        className="cookie__form"
        onSubmit={(event) => {
          event.preventDefault();
          done(false);
        }}
      >
        <label className="check">
          <input type="checkbox" checked disabled readOnly />
          <span>{c.necessary}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="analytics" ref={analytics} />
          <span>{c.analytics}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="marketing" ref={marketing} />
          <span>{c.marketing}</span>
        </label>
        <div className="cookie__actions">
          <button type="submit" className="btn btn--ghost">
            {c.save}
          </button>
          <button
            type="button"
            className="btn btn--solid"
            onClick={() => {
              done(true);
            }}
          >
            {c.acceptAll}
          </button>
        </div>
      </form>
    </section>
  );
}
