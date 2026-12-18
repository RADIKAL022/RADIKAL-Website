'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { Icon, type IconName } from '@/components/proto/Icon';
import { useToast } from '@/components/proto/SiteProviders';
import { isBagHref } from '@/lib/content/subscription-visibility';
import { cx } from '@/lib/cx';
import { cartCount, useCartItems } from '@/lib/demo/store';
import type { MenuItem, Site } from '@/types/content';

/** What the shop panel needs from the shop data. */
export interface ShopMenuData {
  categories: { id: string; label: string; count: number }[];
  brands: { id: string; label: string; count: number }[];
  total: number;
  lookbooks: { id: string; title: string; image: { src: string } }[];
  featured: { id: string; name: string; short: string; image: { src: string; alt: string } } | null;
}

const pathOf = (href: string | undefined) => (href ?? '').split(/[?#]/)[0] ?? '';

function isActive(item: MenuItem, pathname: string): boolean {
  if (item.kind === 'home') return pathname === '/';
  if (item.kind === 'shop') {
    return ['/shop', '/product', '/lookbook'].some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
  }
  if (item.activeOn.includes(pathname)) return true;
  const own = pathOf(item.href);
  // A link to a spot on another page (/#get-the-bag) does not make that page current.
  if (own && own === pathname && !(item.href ?? '').includes('#')) return true;
  if (item.children.some((c) => pathOf(c.href) === pathname)) return true;
  if (own === '/our-voice' && pathname.startsWith('/article')) return true;
  return false;
}

export function SiteHeader({ site, shop }: { site: Site; shop: ShopMenuData }) {
  const pathname = usePathname();
  const { openCart, lockScroll } = useToast();
  const items = useCartItems();
  const count = cartCount(items);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [searching, setSearching] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const mobilePanel = useRef<HTMLDivElement | null>(null);
  const menuButton = useRef<HTMLButtonElement | null>(null);
  const cartPage = pathname === '/cart' || pathname === '/checkout';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Close menus after navigating.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(null);
    setMobile(false);
    setSearching(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest('[data-menu-item]')) setOpen(null);
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
    };
  }, []);

  useEffect(() => {
    if (!mobile) return;
    lockScroll(true);
    const t = setTimeout(
      () => mobilePanel.current?.querySelector<HTMLElement>('a,button')?.focus(),
      60,
    );
    const onResize = () => {
      if (window.innerWidth > 1080) setMobile(false);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      lockScroll(false);
      window.removeEventListener('resize', onResize);
    };
  }, [mobile, lockScroll]);

  useEffect(() => {
    if (searching) setTimeout(() => searchInput.current?.focus(), 30);
  }, [searching]);

  const hoverable = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const enter = (key: string) => {
    if (!hoverable()) return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setOpen(key);
    }, 90);
  };
  const leave = () => {
    if (!hoverable()) return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setOpen(null);
    }, 160);
  };

  const trap = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setMobile(false);
      menuButton.current?.focus();
      return;
    }
    if (event.key !== 'Tab' || !mobilePanel.current) return;
    const focusable = Array.from(
      mobilePanel.current.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input,select,textarea',
      ),
    ).filter((el) => el.offsetParent !== null);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const shopKids = [
    { label: site.shopMenu.allProductsLabel, href: '/shop' },
    ...shop.categories.map((c) => ({ label: c.label, href: `/shop?category=${c.id}` })),
    ...shop.brands.map((b) => ({ label: b.label, href: `/shop?brand=${b.id}` })),
    { label: site.shopMenu.lookbooksTitle, href: '/lookbook' },
  ];

  return (
    <>
      <header className={cx('site-header', scrolled && 'is-scrolled')}>
        <div className="site-header__bar container">
          <button
            ref={menuButton}
            className="icon-btn menu-btn"
            type="button"
            aria-expanded={mobile}
            aria-controls="mobile-menu"
            aria-label="Open menu"
            onClick={() => {
              setMobile((v) => !v);
            }}
          >
            <Icon name="menu" />
          </button>
          <nav className="primary-nav" aria-label={site.ui.mainNavLabel}>
            <ul className="primary-nav__list">
              {site.menu.map((item) => {
                const active = isActive(item, pathname);
                if (item.kind === 'home') {
                  return (
                    <li key={item.label}>
                      <Link
                        className={cx('nav-home', active && 'is-active')}
                        href={item.href ?? '/'}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                      >
                        <Icon name="home" />
                      </Link>
                    </li>
                  );
                }
                const key = item.label;
                const hasPanel = item.kind === 'shop' || item.children.length > 0;
                const isOpen = open === key;
                return (
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover only opens the panel; keyboard users use the button inside
                  <li
                    key={key}
                    className={cx(
                      'nav-item',
                      item.kind === 'shop' && 'nav-item--mega',
                      isOpen && 'is-open',
                    )}
                    data-menu-item={hasPanel ? '' : undefined}
                    onMouseEnter={
                      hasPanel
                        ? () => {
                            enter(key);
                          }
                        : undefined
                    }
                    onMouseLeave={hasPanel ? leave : undefined}
                    onKeyDown={
                      hasPanel
                        ? (event) => {
                            if (event.key !== 'Escape') return;
                            // A pending hover timer would reopen the menu just closed.
                            clearTimeout(closeTimer.current);
                            setOpen(null);
                          }
                        : undefined
                    }
                    onBlur={
                      hasPanel
                        ? (event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null);
                          }
                        : undefined
                    }
                  >
                    <Link
                      className={cx('nav-link', active && 'is-active')}
                      href={item.href ?? '/'}
                      aria-current={active ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                    {hasPanel ? (
                      <button
                        className="nav-toggle"
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`menu-${key.replace(/\W+/g, '-').toLowerCase()}`}
                        onClick={() => {
                          clearTimeout(closeTimer.current);
                          setOpen(isOpen ? null : key);
                        }}
                      >
                        <span className="sr-only">{key} menu</span>
                        <Icon name="chevron" />
                      </button>
                    ) : null}
                    {item.kind === 'shop' ? (
                      <ShopMega
                        site={site}
                        shop={shop}
                        id={`menu-${key.replace(/\W+/g, '-').toLowerCase()}`}
                      />
                    ) : item.children.length > 0 ? (
                      <div
                        className="dropdown"
                        id={`menu-${key.replace(/\W+/g, '-').toLowerCase()}`}
                      >
                        <ul>
                          {item.children.map((child) => (
                            <li key={child.href + child.label}>
                              <Link href={child.href}>
                                {child.icon ? <Icon name={child.icon as IconName} /> : null}
                                <span>{child.label}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </nav>
          <Link className="logo-link" href="/" aria-label={`${site.name} — home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={site.logo.src} alt={site.logo.alt} width={101} height={84} />
          </Link>
          <div className="utilities">
            <button
              className="icon-btn"
              type="button"
              aria-expanded={searching}
              aria-controls="search-panel"
              aria-label="Search"
              onClick={() => {
                setSearching((v) => !v);
              }}
            >
              <Icon name="search" />
            </button>
            <Link
              className={cx(
                'icon-btn',
                (pathname === '/login' || pathname === '/account') && 'is-active',
              )}
              href="/login"
              aria-label="Login or my account"
              data-nav-key="login"
            >
              <Icon name="user" />
            </Link>
            <Link
              className="icon-btn"
              href="/cart"
              aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
              onClick={(event) => {
                if (!cartPage) {
                  event.preventDefault();
                  openCart();
                }
              }}
            >
              <Icon name="bag" />
              <span className={cx('cart-count', count === 0 && 'is-empty')}>{count}</span>
            </Link>
            {isBagHref(site.header.button.href) ? null : (
              <Link className="btn btn--solid btn--small header-cta" href={site.header.button.href}>
                {site.header.button.label}
              </Link>
            )}
          </div>
        </div>
        <div
          className="search-panel"
          id="search-panel"
          role="presentation"
          hidden={!searching}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSearching(false);
          }}
        >
          <form className="container" action="/shop" role="search">
            <label className="sr-only" htmlFor="site-search">
              Search products
            </label>
            <Icon name="search" />
            <input
              id="site-search"
              name="q"
              type="search"
              placeholder={site.header.searchPlaceholder}
              autoComplete="off"
              ref={searchInput}
            />
            <button className="btn btn--small" type="submit">
              Search
            </button>
            <button
              className="icon-btn"
              type="button"
              aria-label="Close search"
              onClick={() => {
                setSearching(false);
              }}
            >
              <Icon name="close" />
            </button>
          </form>
        </div>
      </header>
      <div
        className={cx('mobile-menu', mobile && 'is-open')}
        id="mobile-menu"
        role="presentation"
        hidden={!mobile}
        inert={mobile ? undefined : true}
        onKeyDown={trap}
        // A link to a spot on the page we are already on does not change the route, so close here.
        onClick={(event) => {
          const link = (event.target as HTMLElement).closest('a');
          if (link?.hash && link.pathname === window.location.pathname) setMobile(false);
        }}
      >
        <div
          className="mobile-menu__scrim"
          onClick={() => {
            setMobile(false);
          }}
          aria-hidden="true"
        />
        <div
          className="mobile-menu__panel"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          ref={mobilePanel}
        >
          <div className="mobile-menu__head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="logo-mobile"
              src={site.logo.src}
              alt={site.logo.alt}
              width={58}
              height={48}
            />
            <button
              className="icon-btn"
              type="button"
              aria-label="Close menu"
              onClick={() => {
                setMobile(false);
              }}
            >
              <Icon name="close" />
            </button>
          </div>
          <nav aria-label="Mobile">
            <ul className="m-list">
              {site.menu.map((item, i) => {
                const hasKids = item.kind === 'shop' || item.children.length > 0;
                if (item.kind === 'home') {
                  return (
                    <li key={item.label}>
                      <Link className="m-link" href={item.href ?? '/'}>
                        {item.label}
                      </Link>
                    </li>
                  );
                }
                if (!hasKids) {
                  return (
                    <li key={item.label}>
                      <Link className="m-link" href={item.href ?? '/'}>
                        {item.label}
                      </Link>
                    </li>
                  );
                }
                const kids =
                  item.kind === 'shop'
                    ? shopKids
                    : [
                        { label: 'Overview', href: item.href ?? '/', icon: undefined },
                        ...item.children,
                      ];
                return (
                  <MobileGroup key={item.label} id={`m-sub-${i}`} label={item.label} kids={kids} />
                );
              })}
            </ul>
          </nav>
          <div className="mobile-menu__foot">
            <Link href="/login">
              <Icon name="user" />
              Login / My Account
            </Link>
            <Link href="/cart">
              <Icon name="bag" />
              Cart ({count})
            </Link>
            {isBagHref(site.header.button.href) ? null : (
              <Link className="btn btn--solid" href={site.header.button.href}>
                {site.header.button.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function MobileGroup({
  id,
  label,
  kids,
}: {
  id: string;
  label: string;
  kids: { label: string; href: string; icon?: string | undefined }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className={open ? 'is-open' : undefined}>
      <button
        className="m-acc"
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((v) => !v);
        }}
      >
        {label}
        <Icon name="chevron" />
      </button>
      <div className="m-sub" id={id} inert={open ? undefined : true}>
        <ul>
          {kids.map((kid) => (
            <li key={kid.href + kid.label}>
              <Link href={kid.href}>
                {kid.icon ? <Icon name={kid.icon as IconName} /> : null}
                {kid.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function ShopMega({ site, shop, id }: { site: Site; shop: ShopMenuData; id: string }) {
  const m = site.shopMenu;
  return (
    <div className="mega" id={id}>
      <div className="mega__inner container">
        <div>
          <h3>{m.categoriesTitle}</h3>
          <ul>
            {shop.categories.map((c) => (
              <li key={c.id}>
                <Link href={`/shop?category=${c.id}`}>
                  {c.label}
                  <span>{c.count}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href="/shop">
                {m.allProductsLabel}
                <span>{shop.total}</span>
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3>{m.brandsTitle}</h3>
          <ul>
            {shop.brands.map((b) => (
              <li key={b.id}>
                <Link href={`/shop?brand=${b.id}`}>
                  {b.label}
                  <span>{b.count}</span>
                </Link>
              </li>
            ))}
          </ul>
          {m.brandsNote ? (
            <p className="field-hint" style={{ marginTop: 10 }}>
              {m.brandsNote}
            </p>
          ) : null}
        </div>
        <div>
          <h3>{m.lookbooksTitle}</h3>
          {shop.lookbooks.map((l) => (
            <Link className="mega__look" key={l.id} href={`/lookbook#${l.id}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.image.src} alt="" loading="lazy" />
              <span>{l.title}</span>
            </Link>
          ))}
        </div>
        {shop.featured ? (
          <Link className="mega__feature" href={`/product/${shop.featured.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="art"
              src={shop.featured.image.src}
              alt={shop.featured.image.alt}
              loading="lazy"
            />
            <div>
              <p className="mega__feature-title">{shop.featured.name}</p>
              <p>{shop.featured.short}</p>
              <span className="link-arrow">
                {m.featuredCta} <Icon name="arrow" />
              </span>
            </div>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
