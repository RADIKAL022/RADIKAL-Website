'use client';

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { NotFoundView } from '@/components/layout/NotFoundView';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PageDetails } from '@/components/preview/PageDetails';
import { ReadingView } from '@/components/preview/ReadingView';
import { SettingsInfo } from '@/components/preview/SettingsInfo';
import { CookieCard } from '@/components/proto/CookieCard';
import { ArticlePageView } from '@/components/sections/collection/ArticlePageView';
import { SectionRenderer } from '@/components/sections/SectionRenderer';
import { ProductPageView } from '@/components/shop/ProductPageView';
import { SECTION_BLOCKS } from '@/lib/cms/sections';
import { shopSchema, voiceSchema } from '@/lib/content/data-schemas';
import { describeIssues } from '@/lib/content/parse';
import { pageSchema, siteSchema } from '@/lib/content/schemas';
import { buildShopMenu } from '@/lib/content/shop-menu';
import {
  type FieldTarget,
  findImageField,
  findTextField,
  imagePathFromSrc,
  normalise,
  plainText,
} from '@/lib/preview/match';
import type {
  EditFieldMessage,
  EditSectionMessage,
  PreviewKind,
  PreviewReadyMessage,
} from '@/lib/preview/protocol';
import { isEditorMessage } from '@/lib/preview/protocol';
import type { Page, Section, Shop, Site, Voice } from '@/types/content';

interface LivePreviewProps {
  site: Site;
  shop: Shop;
  voice: Voice;
  /** The real page shown when the editor is changing shared data (prices, menu, articles...). */
  basePage?: Page | undefined;
  /** Which views the editor can switch between, e.g. ['page', 'products'] (see `viewOptions`). */
  views?: string[] | undefined;
  /** The view shown first ('page', 'products', 'defaults', 'articles', 'cookie'...). */
  start?: string | undefined;
  /** Public origin, for share links rendered inside sections. */
  origin: string;
}

/** Elements an editor can point at; hover and section outlines are in `globals.css`. */
const PICKABLE =
  'h1,h2,h3,h4,h5,p,ul,ol,blockquote,img,a,button,figcaption,span,[data-preview-pick]';

/**
 * The CMS live preview: renders the entry being edited with the real section components (inside
 * the real header and footer), updated on every keystroke. Like a page builder, pointing at any
 * heading, paragraph, button or picture outlines it, and clicking it opens that exact field in
 * the editor; each section also has an "Edit section" button (also reachable by keyboard).
 * Reading mode shows the page's text-first article view inside the same preview pane.
 * Content is validated with the same schema as the build; while a field is incomplete the last
 * valid version stays on screen with a note saying what to fix.
 */
export function LivePreview({
  site,
  shop,
  voice,
  basePage,
  views = ['page'],
  start = 'page',
  origin,
}: LivePreviewProps) {
  const [page, setPage] = useState<Page | null>(null);
  // Draft shared data, while an entry other than a page is being edited.
  const [draft, setDraft] = useState<{ site?: Site; shop?: Shop; voice?: Voice }>({});
  const [kind, setKind] = useState<PreviewKind>('page');
  // The view the editor picked in the switcher (shared-data previews only).
  const [pickedView, setPickedView] = useState<string | null>(null);
  const [issues, setIssues] = useState<{ path: string[]; text: string }[]>([]);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<'editing' | 'reading'>('editing');
  const rootRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef<Element | null>(null);
  const readingRef = useRef(false);
  const lastDraftMessage = useRef<string | null>(null);
  const swappedImages = useRef(new WeakMap<HTMLImageElement, SwappedImage>());

  /** Moves the pick ring to `element` (or removes it), wherever the last selection went. */
  const showPicked = useCallback((element: Element | null) => {
    pickedRef.current?.removeAttribute('data-preview-picked');
    pickedRef.current = element;
    element?.setAttribute('data-preview-picked', '');
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || !isEditorMessage(event.data)) return;
      const message = event.data;
      if (message.type === 'radikal:preview-data') {
        const signature = JSON.stringify([message.kind ?? 'page', message.page, message.assets]);
        if (signature === lastDraftMessage.current) return;
        lastDraftMessage.current = signature;
        const dataKind = message.kind ?? 'page';
        const result =
          dataKind === 'site'
            ? siteSchema.safeParse(message.page)
            : dataKind === 'shop'
              ? shopSchema.safeParse(message.page)
              : dataKind === 'voice'
                ? voiceSchema.safeParse(message.page)
                : pageSchema.safeParse(message.page);
        if (result.success) {
          setAssets(message.assets);
          setKind(dataKind);
          if (dataKind === 'page') setPage(result.data as Page);
          else setDraft((previous) => ({ ...previous, [dataKind]: result.data }));
          setIssues([]);
          window.parent.postMessage(
            { type: 'radikal:preview-issues', issues: [] },
            window.location.origin,
          );
        } else {
          const formatted = describeIssues(result.error.issues)
            .map(readablePath)
            .map(readableMessage);
          setIssues(
            result.error.issues.map((issue, idx) => ({
              path: issue.path.map(String),
              text: formatted[idx] ?? issue.message,
            })),
          );
          window.parent.postMessage(
            {
              type: 'radikal:preview-issues',
              issues: result.error.issues.map((issue) => ({
                path: issue.path.map(String),
                message: readableMessage(issue.message),
              })),
            },
            window.location.origin,
          );
        }
        return;
      }
      if (message.type === 'radikal:preview-mode') {
        const reading = message.mode === 'reading';
        if (readingRef.current === reading) return;
        readingRef.current = reading;
        setMode(message.mode);
        // The page underneath changes completely: the old ring no longer points at anything.
        setSelected(null);
        showPicked(null);
        return;
      }
      // Clicking a field in the form selects that section in the preview: scroll it into view
      // and draw the ring so the editor can see which part of the page they are editing. When
      // the field's text is found in the section, ring that exact element, not the whole section.
      setSelected(message.index);
      const sectionEl = rootRef.current?.querySelector(
        `[data-preview-section="${String(message.index)}"]`,
      );
      if (!sectionEl) return;
      const plain = message.field ? plainText(message.field.value) : '';
      const target = plain.length >= 2 ? pickTextElement(sectionEl, plain) : null;
      showPicked(target);
      const focusEl = target ?? sectionEl;
      const rect = focusEl.getBoundingClientRect();
      const inView = target
        ? rect.top >= 80 && rect.bottom <= window.innerHeight - 20
        : rect.bottom > 120 && rect.top < window.innerHeight - 80;
      if (!inView) {
        focusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
    window.addEventListener('message', onMessage);
    const ready: PreviewReadyMessage = { type: 'radikal:preview-ready' };
    window.parent.postMessage(ready, window.location.origin);

    // Header and footer links must not navigate the preview away from the page being edited.
    const keepOnPage = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a')) event.preventDefault();
    };
    document.addEventListener('click', keepOnPage, true);
    return () => {
      window.removeEventListener('message', onMessage);
      document.removeEventListener('click', keepOnPage, true);
    };
  }, [showPicked]);

  // Lets the stylesheet hide the live site's own cookie notice, which would cover the preview.
  useEffect(() => {
    document.body.dataset.cmsPreview = '';
    return () => {
      delete document.body.dataset.cmsPreview;
    };
  }, []);

  // Hovering a picture shows its description (alt text), which is otherwise only read aloud.
  useEffect(() => {
    rootRef.current?.querySelectorAll('img[alt]').forEach((img) => {
      const alt = img.getAttribute('alt');
      if (alt) img.setAttribute('title', `Description: ${alt}`);
      else img.removeAttribute('title');
    });
  });

  // Pictures uploaded in this session are not on the server yet: show their local copy.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || mode === 'reading') return;
    const originals = swappedImages.current;
    const swap = () => {
      swapUnsavedImages(root, assets, originals);
    };
    swap();
    if (Object.keys(assets).length === 0) return;
    const observer = new MutationObserver(swap);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  });

  const send = (message: EditSectionMessage | EditFieldMessage) => {
    setSelected(message.index);
    window.top?.postMessage(message, window.location.origin);
  };

  /** A click anywhere in a section: open the clicked element's field, or the whole section. */
  const pick = (event: ReactMouseEvent<HTMLElement>, section: Section, index: number) => {
    if (!(event.target instanceof Element) || event.target.closest('[data-preview-edit]')) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const found = locate(event.target, event.currentTarget, section);
    showPicked(found?.element ?? null);
    send(
      found
        ? { type: 'radikal:edit-field', index, field: found.field }
        : { type: 'radikal:edit-section', index },
    );
  };

  const live = {
    site: draft.site ?? site,
    shop: draft.shop ?? shop,
    voice: draft.voice ?? voice,
  };
  // Editing shared data: the page is a stand-in, so clicking it cannot open a field.
  const editable = kind === 'page';
  const options = editable ? [] : viewOptions(views, basePage, live);
  const view = chooseView(options, pickedView, start, live);
  const shown = editable ? page : (basePage ?? null);

  if (editable ? !shown : view === 'page' && !shown) {
    return (
      <div data-preview-mode={mode} className="px-6 py-16 text-center">
        {issues.length > 0 ? <IssueList issues={issues} /> : <p>Loading the preview…</p>}
      </div>
    );
  }

  return (
    <div ref={rootRef} data-preview-mode={mode}>
      {editable && shown ? (
        <PageDetails
          page={shown}
          site={live.site}
          onOpen={(field) => {
            window.top?.postMessage(
              { type: 'radikal:edit-page-field', field },
              window.location.origin,
            );
          }}
        />
      ) : null}
      {editable ? null : <OwnChrome part="header" kind={kind} live={live} />}
      {!editable && view !== 'page' ? (
        <ViewBody view={view} live={live} />
      ) : mode === 'reading' && shown ? (
        <ReadingView
          page={shown}
          assets={assets}
          shop={live.shop}
          voice={live.voice}
          wrap={(rendered, section, index) =>
            !editable ? (
              rendered
            ) : (
              <div
                key={`${section.type}-${index}`}
                data-preview-section={index}
                onClickCapture={(event) => {
                  pick(event, section, index);
                }}
                className={`reader__section ${selected === index ? 'outline-4 -outline-offset-4 outline-preview' : ''}`}
              >
                {rendered}
              </div>
            )
          }
        />
      ) : shown ? (
        <SectionRenderer
          sections={shown.sections}
          context={{
            ...live,
            pageUrl: origin,
            pageTitle: shown.title,
            previewing: true,
          }}
          wrap={(rendered, section, index) =>
            !editable ? (
              rendered
            ) : (
              // Clicks are a pointer shortcut (capture phase); keyboard users get the section button.
              <div
                data-preview-section={index}
                onClickCapture={(event) => {
                  pick(event, section, index);
                }}
                className={`group/edit cms-section-editing relative ${selected === index ? 'outline-4 -outline-offset-4 outline-preview' : ''}`}
              >
                {rendered}
                <button
                  type="button"
                  data-preview-edit
                  onClick={() => {
                    send({ type: 'radikal:edit-section', index });
                  }}
                  className={`absolute top-6 left-6 z-20 rounded-control bg-moss px-5 py-3 text-h3 text-white shadow-lg transition-opacity group-hover/edit:opacity-100 focus-visible:opacity-100 ${selected === index ? 'opacity-100' : 'opacity-0'}`}
                >
                  ✎ Edit section · {sectionLabel(section.type)}
                </button>
              </div>
            )
          }
        />
      ) : null}
      {editable ? null : <OwnChrome part="footer" kind={kind} live={live} />}
      {options.length > 1 ? (
        <ViewSwitcher options={options} value={view} onChange={setPickedView} />
      ) : null}
      {issues.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t-4 border-moss bg-cream px-6 py-4 shadow-lg">
          <IssueList issues={issues} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * The field behind the clicked element: walks up from the click target to the section, trying
 * each picture and text element on the way, so a click on a word inside a link finds the link's
 * label and a click beside a picture inside a tile finds the picture.
 */
function locate(
  target: Element,
  sectionElement: Element,
  section: Section,
): { element: Element; field: FieldTarget } | null {
  for (let el: Element | null = target; el && el !== sectionElement; el = el.parentElement) {
    const image = el instanceof HTMLImageElement ? el : onlyImageIn(el);
    if (image) {
      const path = image.dataset.previewPath ?? imagePathFromSrc(image.src, location.href);
      const field = path ? findImageField(section, path) : null;
      if (field) return { element: image, field };
    }
    if (el.matches(PICKABLE)) {
      const field = findTextField(section, visibleText(el));
      if (field) return { element: el, field };
    }
  }
  return null;
}

/** The single picture inside a small element (a post tile, a card image frame), if any. */
function onlyImageIn(el: Element): HTMLImageElement | null {
  const images = el.querySelectorAll('img');
  return images.length === 1 && !el.textContent.trim() ? (images[0] ?? null) : null;
}

/** Text a sighted visitor sees: screen-reader-only text excluded. */
function visibleText(el: Element): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest('.sr-only')) text += node.textContent ?? '';
  }
  return text;
}

function IssueList({ issues }: { issues: { path: string[]; text: string }[] }) {
  return (
    <div role="status" className="mx-auto max-w-prose text-left">
      <p className="font-semibold">Not shown yet. Please complete these fields:</p>
      <ul className="mt-2 list-disc pl-6 text-sm">
        {issues.slice(0, 5).map((issue) => (
          <li key={`${issue.path.join('.')}:${issue.text}`}>
            <button
              type="button"
              onClick={() => {
                window.top?.postMessage(
                  { type: 'radikal:edit-issue', path: issue.path },
                  window.location.origin,
                );
              }}
              className="cursor-pointer text-left underline decoration-1 underline-offset-2 hover:text-moss"
            >
              {issue.text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The element of `sectionEl` that shows `plain` (the visible text of the field the editor is
 * editing): the element whose text is equal wins, then the largest chunk of the field (one
 * paragraph of a longer Markdown body). Same comparison rules as `findTextField`, reversed.
 */
function pickTextElement(sectionEl: Element, plain: string): Element | null {
  const candidates = Array.from(sectionEl.querySelectorAll(PICKABLE))
    .map((el) => ({ el, text: normalise(visibleText(el)) }))
    .filter((candidate) => candidate.text.length >= 2);
  const exact = candidates.find((candidate) => candidate.text === plain);
  if (exact) return exact.el;
  const contained = candidates
    .filter((candidate) => plain.includes(candidate.text))
    .sort((a, b) => b.text.length - a.text.length);
  return contained[0]?.el ?? null;
}

/** "Text block (with optional photo and button)" → "Text block". */
function sectionLabel(type: Section['type']): string {
  return SECTION_BLOCKS[type].label.split(' (')[0] ?? type;
}

/** "sections[2].heading: …" → "Section 3 → heading: …". */
function readablePath(line: string): string {
  return line
    .replace(
      /^sections\[(\d+)\]\.?/,
      (_, index: string) => `Section ${String(Number(index) + 1)} → `,
    )
    .replace(/\[(\d+)\]/g, (_, index: string) => ` ${String(Number(index) + 1)}`);
}

/** zod's raw wording → what the editor should read, e.g. that a field was left empty. */
function readableMessage(line: string): string {
  return line
    .replace(
      /Invalid input: expected string, received (?:undefined|null)/i,
      'is empty — please fill it in',
    )
    .replace(/Invalid input: expected string, received number/i, 'must be text')
    .replace(
      /Invalid option: expected one of "[^"]*"/i,
      'has a value the dropdown does not offer — pick one of the choices',
    );
}

interface SwappedImage {
  src: string;
  srcset: string | null;
  blob: string;
  path: string;
}

/** Show draft images and restore the rendered URL when the draft is replaced or removed. */
function swapUnsavedImages(
  root: HTMLElement,
  assets: Record<string, string>,
  originals: WeakMap<HTMLImageElement, SwappedImage>,
): void {
  for (const image of root.querySelectorAll<HTMLImageElement>('img[src]')) {
    const src = image.getAttribute('src');
    if (!src) continue;
    const previous = originals.get(image);
    const current = src === previous?.blob ? previous : undefined;
    if (previous && !current) {
      originals.delete(image);
      delete image.dataset.previewPath;
    }
    const path = current?.path ?? imagePathFromSrc(src, location.href);
    const local = path && Object.hasOwn(assets, path) ? assets[path] : undefined;
    if (path && local?.startsWith('blob:')) {
      if (src === local) continue;
      originals.set(image, {
        src: current?.src ?? src,
        srcset: current ? current.srcset : image.getAttribute('srcset'),
        blob: local,
        path,
      });
      image.dataset.previewPath = path;
      image.removeAttribute('srcset');
      image.setAttribute('src', local);
    } else if (current) {
      if (current.srcset !== null) image.setAttribute('srcset', current.srcset);
      image.setAttribute('src', current.src);
      originals.delete(image);
      delete image.dataset.previewPath;
    }
  }
}

/**
 * While shared data is edited (menu, footer, prices...), the header and footer come from the
 * draft instead of the saved files: the page's own are hidden and these are drawn in their place.
 */
function OwnChrome({
  part,
  kind,
  live,
}: {
  part: 'header' | 'footer';
  kind: PreviewKind;
  live: { site: Site; shop: Shop; voice: Voice };
}) {
  useEffect(() => {
    if (part !== 'header') return;
    document.body.dataset.previewOwnChrome = kind;
    return () => {
      delete document.body.dataset.previewOwnChrome;
    };
  }, [part, kind]);
  return part === 'header' ? (
    <SiteHeader site={live.site} shop={buildShopMenu(live.shop, live.site)} />
  ) : (
    <SiteFooter site={live.site} />
  );
}

interface ViewOption {
  id: string;
  label: string;
}

/**
 * What the editor can look at while changing shared data. `views` lists tokens: 'page' (the stand-in
 * page), 'products' and 'articles' (one entry per draft item), 'cookie', 'notfound' and 'info'.
 */
function viewOptions(
  views: string[],
  basePage: Page | undefined,
  live: { site: Site; shop: Shop; voice: Voice },
): ViewOption[] {
  const options: ViewOption[] = [];
  for (const token of views) {
    if (token === 'page' && basePage) options.push({ id: 'page', label: `${basePage.title} page` });
    else if (token === 'products') {
      for (const product of live.shop.products) {
        options.push({ id: `product:${product.id}`, label: `Product page: ${product.name}` });
      }
    } else if (token === 'articles') {
      for (const article of live.voice.articles) {
        options.push({ id: `article:${article.id}`, label: `Article: ${article.title}` });
      }
    } else if (token === 'cookie') options.push({ id: 'cookie', label: 'Cookie notice' });
    else if (token === 'notfound') options.push({ id: 'notfound', label: 'Page not found' });
    else if (token === 'info') {
      options.push({ id: 'info', label: 'Search, contact and screen-reader labels' });
    }
  }
  return options;
}

/** The picked view while it still exists, otherwise the starting view, otherwise the first one. */
function chooseView(
  options: ViewOption[],
  picked: string | null,
  start: string,
  live: { shop: Shop; voice: Voice },
): string {
  const has = (id: string | null | undefined) => options.some((option) => option.id === id);
  if (picked && has(picked)) return picked;
  let first: string = start;
  if (start === 'products') first = `product:${live.shop.products[0]?.id ?? ''}`;
  else if (start === 'defaults') {
    // The product that shows the "Product page defaults" the most: a sample or one without text.
    const product =
      live.shop.products.find((item) => item.sample || !item.short) ?? live.shop.products[0];
    first = `product:${product?.id ?? ''}`;
  } else if (start === 'articles') first = `article:${live.voice.articles[0]?.id ?? ''}`;
  return has(first) ? first : (options[0]?.id ?? 'page');
}

/** Draws the chosen non-page view from the draft data, inside the real header and footer. */
function ViewBody({
  view,
  live,
}: {
  view: string;
  live: { site: Site; shop: Shop; voice: Voice };
}) {
  if (view.startsWith('product:')) {
    const product = live.shop.products.find((item) => item.id === view.slice('product:'.length));
    return product ? <ProductPageView product={product} shop={live.shop} site={live.site} /> : null;
  }
  if (view.startsWith('article:')) {
    return (
      <ArticlePageView
        articleId={view.slice('article:'.length)}
        site={live.site}
        voice={live.voice}
      />
    );
  }
  if (view === 'cookie') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-cream px-6 py-24">
        <CookieCard cookie={live.site.cookie} inFlow />
      </div>
    );
  }
  if (view === 'notfound') return <NotFoundView site={live.site} />;
  return <SettingsInfo site={live.site} />;
}

/** The "what am I looking at" picker, shown while editing shared data. */
function ViewSwitcher({
  options,
  value,
  onChange,
}: {
  options: ViewOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label
      data-preview-ui
      className="fixed right-4 bottom-4 z-[60] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-control bg-moss px-4 py-2 text-cream shadow-lg"
    >
      <span className="text-[1rem]">Showing</span>
      <select
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        // Inline: the site stylesheet makes every select inherit the label's colour.
        style={{ color: '#445d4a', background: '#fcf8ec' }}
        className="min-w-0 rounded-control px-2 py-1 text-[1rem]"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
