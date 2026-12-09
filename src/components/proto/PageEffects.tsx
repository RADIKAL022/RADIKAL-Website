'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const SEL = 'h1,h2,h3,p,ul,ol,dl,figure,form,blockquote,table,img,.carousel,.ig,.faq-list';
const SKIP =
  '[data-parallax-layer], .carousel__track, .mega, .dropdown, .mobile-menu, .cart-drawer, .toast, .cookie, [hidden], .sr-only, .gallery, .cart-line, .qty, .thumb, .site-footer .socials, .tabs, .pillar__photo, .ig-tile, .acc__panel, .faq__a, .m-sub';

const all = (selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

/** React attaches a fiber to every element it has hydrated; changing one before then breaks hydration. */
const isHydrated = (el: Element) => Object.keys(el).some((key) => key.startsWith('__reactFiber'));

/**
 * Scroll reveal and parallax, as in the design: every text block and picture fades in from the
 * closest side (or the centre) as it scrolls into view; header photos drift slightly.
 * Skipped in the CMS live preview, which shows every block at once.
 */
export function PageEffects() {
  const pathname = usePathname();

  useEffect(() => {
    if (document.querySelector('[data-preview-section]')) {
      document.documentElement.classList.add('reveal-fallback');
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.dataset.ready = '1';
    const seen = new WeakSet<Element>();

    const io =
      !reduce && 'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries, observer) => {
              for (const entry of entries) {
                if (entry.isIntersecting) {
                  entry.target.classList.add('is-in');
                  observer.unobserve(entry.target);
                }
              }
            },
            { rootMargin: '0px 0px -4% 0px', threshold: 0.05 },
          )
        : null;

    let retry = 0;
    let retries = 0;
    const tag = () => {
      let waiting = false;
      for (const scope of all('main, .site-footer')) {
        for (const el of all(SEL, scope)) {
          if (el.hasAttribute('data-reveal') || el.closest('[data-reveal]') || el.closest(SKIP))
            continue;
          // Suspense boundaries (catalog, feed, forms) hydrate a little later: wait for them.
          if (!isHydrated(el)) {
            waiting = true;
            continue;
          }
          el.setAttribute('data-reveal', '');
        }
        for (const el of all('[data-reveal]', scope)) {
          if (el.style.transitionDelay || el.hasAttribute('data-reveal-set')) continue;
          let i = 0;
          let sib = el.previousElementSibling;
          while (sib && i < 4) {
            if (sib.hasAttribute('data-reveal')) i++;
            sib = sib.previousElementSibling;
          }
          if (i) el.style.transitionDelay = `${i * 80}ms`;
        }
      }
      const vw = window.innerWidth;
      for (const el of all('[data-reveal]')) {
        if (seen.has(el) || el.classList.contains('is-in')) continue;
        seen.add(el);
        el.setAttribute('data-reveal-set', '');
        if (!el.getAttribute('data-reveal')) {
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const centred =
            getComputedStyle(el).textAlign === 'center' ||
            Math.abs(cx - vw / 2) < vw * 0.1 ||
            r.width > vw * 0.8;
          el.setAttribute('data-reveal', centred ? 'center' : cx < vw / 2 ? 'left' : 'right');
        }
        if (reduce || !io) {
          el.classList.add('is-in');
          continue;
        }
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top < window.innerHeight * 1.05)
          setTimeout(() => {
            el.classList.add('is-in');
          }, 60);
        else io.observe(el);
      }
      if (waiting && retries < 40) {
        retries += 1;
        window.clearTimeout(retry);
        retry = window.setTimeout(tag, 100);
      }
    };

    // Content flush with the very bottom of the page can never cross the observer line.
    const settle = () => {
      if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 4) return;
      for (const el of all('[data-reveal]:not(.is-in)')) {
        const r = el.getBoundingClientRect();
        if (r.height && r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
      }
    };

    tag();
    let queued = 0;
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(tag);
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', settle, { passive: true });
    window.addEventListener('resize', settle);

    // Parallax for header photos and the production band.
    let ticking = false;
    const parallax = () => {
      const vh = window.innerHeight;
      for (const el of all('[data-parallax]')) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const speed = parseFloat(el.getAttribute('data-parallax') ?? '') || 0.18;
        const shift = (r.top + r.height / 2 - vh / 2) * -speed;
        const layer = el.querySelector<HTMLElement>('[data-parallax-layer]');
        if (layer) layer.style.transform = `translate3d(0,${shift.toFixed(1)}px,0)`;
      }
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(parallax);
      }
    };
    if (!reduce) {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', parallax);
      parallax();
    }

    return () => {
      cancelAnimationFrame(queued);
      window.clearTimeout(retry);
      mutations.disconnect();
      io?.disconnect();
      window.removeEventListener('scroll', settle);
      window.removeEventListener('resize', settle);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', parallax);
    };
  }, [pathname]);

  return null;
}
