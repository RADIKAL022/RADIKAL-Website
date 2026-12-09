'use client';

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ReadingView } from '@/components/preview/ReadingView';
import { SectionRenderer } from '@/components/sections/SectionRenderer';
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
  /** Public origin, for share links rendered inside sections. */
  origin: string;
}

/** Elements an editor can point at; hover and section outlines are in `globals.css`. */
const PICKABLE = 'h1,h2,h3,h4,h5,p,li,blockquote,img,a,button,figcaption,span';

/**
 * The CMS live preview: renders the entry being edited with the real section components (inside
 * the real header and footer), updated on every keystroke. Like a page builder, pointing at any
 * heading, paragraph, button or picture outlines it, and clicking it opens that exact field in
 * the editor; each section also has an "Edit section" button (also reachable by keyboard).
 * Reading mode shows the page's text-first article view inside the same preview pane.
 * Content is validated with the same schema as the build; while a field is incomplete the last
 * valid version stays on screen with a note saying what to fix.
 */
export function LivePreview({ site, shop, voice, basePage, origin }: LivePreviewProps) {
  const [page, setPage] = useState<Page | null>(null);
  // Draft shared data, while an entry other than a page is being edited.
  const [draft, setDraft] = useState<{ site?: Site; shop?: Shop; voice?: Voice }>({});
  const [kind, setKind] = useState<PreviewKind>('page');
  const [issues, setIssues] = useState<string[]>([]);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<'editing' | 'reading'>('editing');
  const rootRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef<Element | null>(null);
  const readingRef = useRef(false);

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
          setKind(dataKind);
          if (dataKind === 'page') setPage(result.data as Page);
          else setDraft((previous) => ({ ...previous, [dataKind]: result.data }));
          setIssues([]);
        } else {
          setIssues(describeIssues(result.error.issues).map(readablePath).map(readableMessage));
        }
        setAssets(message.assets);
        return;
      }
      if (message.type === 'radikal:preview-mode') {
        readingRef.current = message.mode === 'reading';
        setMode(message.mode);
        if (readingRef.current) {
          setSelected(null);
          showPicked(null);
        }
        return;
      }
      if (readingRef.current) return;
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
      (target ?? sectionEl).scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  // Pictures uploaded in this session are not on the server yet: show their local copy.
  useEffect(() => {
    swapUnsavedImages(rootRef.current, assets);
  });

  const send = (message: EditSectionMessage | EditFieldMessage) => {
    setSelected(message.index);
    window.top?.postMessage(message, window.location.origin);
  };

  /** A click anywhere in a section: open the clicked element's field, or the whole section. */
  const pick = (event: ReactMouseEvent<HTMLElement>, section: Section, index: number) => {
    if (
      mode === 'reading' ||
      !(event.target instanceof Element) ||
      event.target.closest('[data-preview-edit]')
    ) {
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

  const shown = kind === 'page' ? page : (basePage ?? null);
  const live = {
    site: draft.site ?? site,
    shop: draft.shop ?? shop,
    voice: draft.voice ?? voice,
  };
  // Editing shared data: the page is a stand-in, so clicking it cannot open a field.
  const editable = kind === 'page';

  if (!shown) {
    return (
      <div className="px-6 py-16 text-center">
        {issues.length > 0 ? <IssueList issues={issues} /> : <p>Loading the preview…</p>}
      </div>
    );
  }

  return (
    <div ref={rootRef} data-preview-mode={mode}>
      {editable ? null : <OwnChrome part="header" kind={kind} live={live} />}
      {mode === 'reading' ? (
        <ReadingView page={shown} />
      ) : (
        <SectionRenderer
          sections={shown.sections}
          context={{ ...live, pageUrl: origin, pageTitle: shown.title }}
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
                className={`group/edit cms-section-editing relative ${selected === index ? 'outline-4 -outline-offset-4 outline-gold' : ''}`}
              >
                {rendered}
                <button
                  type="button"
                  data-preview-edit
                  onClick={() => {
                    send({ type: 'radikal:edit-section', index });
                  }}
                  className={`absolute top-6 left-6 z-20 rounded-control bg-moss px-5 py-3 text-h3 text-cream shadow-lg transition-opacity group-hover/edit:opacity-100 focus-visible:opacity-100 ${selected === index ? 'opacity-100' : 'opacity-0'}`}
                >
                  ✎ Edit section · {sectionLabel(section.type)}
                </button>
              </div>
            )
          }
        />
      )}
      {editable ? null : <OwnChrome part="footer" kind={kind} live={live} />}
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

function IssueList({ issues }: { issues: string[] }) {
  return (
    <div role="status" className="mx-auto max-w-prose text-left">
      <p className="font-semibold">Not shown yet. Please complete these fields:</p>
      <ul className="mt-2 list-disc pl-6 text-sm">
        {issues.slice(0, 5).map((issue) => (
          <li key={issue}>{issue}</li>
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

/**
 * Points images whose file is not uploaded yet at the editor's local (blob:) copy, remembering
 * the real path so a click still finds the field.
 */
function swapUnsavedImages(root: HTMLElement | null, assets: Record<string, string>): void {
  if (!root || Object.keys(assets).length === 0) return;
  for (const image of root.querySelectorAll('img')) {
    const path = image.dataset.previewPath ?? imagePathFromSrc(image.src, location.href);
    const local = path ? assets[path] : undefined;
    if (path && local && image.src !== local) {
      image.dataset.previewPath = path;
      image.removeAttribute('srcset');
      image.src = local;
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
