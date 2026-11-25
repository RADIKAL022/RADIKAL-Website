'use client';

import { useEffect, useRef, useState } from 'react';

import { SectionRenderer } from '@/components/sections/SectionRenderer';
import { SECTION_BLOCKS } from '@/lib/cms/sections';
import { describeIssues } from '@/lib/content/parse';
import { pageSchema } from '@/lib/content/schemas';
import type { EditSectionMessage, PreviewReadyMessage } from '@/lib/preview/protocol';
import { isEditorMessage } from '@/lib/preview/protocol';
import type { Page, Site } from '@/types/content';

interface LivePreviewProps {
  site: Site;
  /** Public origin, for share links rendered inside sections. */
  origin: string;
}

/**
 * The CMS live preview: renders the entry being edited with the real section components (inside
 * the real header and footer), updated on every keystroke. Each section gets an "Edit" overlay;
 * clicking it opens that section's fields in the editor, like selecting an element in a visual
 * page builder. Content is validated with the same schema as the build; while a field is
 * incomplete the last valid version stays on screen with a note saying what to fix.
 */
export function LivePreview({ site, origin }: LivePreviewProps) {
  const [page, setPage] = useState<Page | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [assets, setAssets] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || !isEditorMessage(event.data)) return;
      const message = event.data;
      if (message.type === 'radikal:preview-data') {
        const result = pageSchema.safeParse(message.page);
        if (result.success) {
          setPage(result.data);
          setIssues([]);
        } else {
          setIssues(describeIssues(result.error.issues).map(readablePath));
        }
        setAssets(message.assets);
        return;
      }
      setSelected(message.index);
      rootRef.current
        ?.querySelector(`[data-preview-section="${String(message.index)}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
  }, []);

  // Pictures uploaded in this session are not on the server yet: show their local copy.
  useEffect(() => {
    swapUnsavedImages(rootRef.current, assets);
  });

  const edit = (index: number) => {
    setSelected(index);
    const message: EditSectionMessage = { type: 'radikal:edit-section', index };
    window.top?.postMessage(message, window.location.origin);
  };

  if (!page) {
    return (
      <div className="px-6 py-16 text-center">
        {issues.length > 0 ? <IssueList issues={issues} /> : <p>Loading the preview…</p>}
      </div>
    );
  }

  return (
    <div ref={rootRef}>
      <SectionRenderer
        sections={page.sections}
        context={{ site, pageUrl: origin }}
        wrap={(rendered, section, index) => (
          <div data-preview-section={index} className="group/edit relative">
            {rendered}
            <button
              type="button"
              onClick={() => {
                edit(index);
              }}
              aria-label={`Edit section ${String(index + 1)}: ${sectionLabel(section.type)}`}
              className={`absolute inset-0 z-10 cursor-pointer -outline-offset-8 outline-moss outline-dashed hover:outline-4 focus-visible:outline-4 ${selected === index ? 'outline-8 outline-solid' : 'outline-0'}`}
            >
              {/* Large on purpose: the editor shows the page scaled down to fit beside the form. */}
              <span
                className={`absolute top-6 left-6 rounded-control bg-moss px-5 py-3 text-h3 text-cream shadow-lg transition-opacity group-hover/edit:opacity-100 ${selected === index ? 'opacity-100' : 'opacity-0'}`}
              >
                ✎ Edit · {sectionLabel(section.type)}
              </span>
            </button>
          </div>
        )}
      />
      {issues.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t-4 border-moss bg-cream px-6 py-4 shadow-lg">
          <IssueList issues={issues} />
        </div>
      ) : null}
    </div>
  );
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

/** "Text block (with optional photo and button)" → "Text block". */
function sectionLabel(type: Page['sections'][number]['type']): string {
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

/** Points images whose file is not uploaded yet at the editor's local (blob:) copy. */
function swapUnsavedImages(root: HTMLElement | null, assets: Record<string, string>): void {
  if (!root || Object.keys(assets).length === 0) return;
  for (const image of root.querySelectorAll('img')) {
    const raw = image.getAttribute('src') ?? '';
    const path = raw.startsWith('/_next/image')
      ? new URL(raw, window.location.href).searchParams.get('url')
      : raw;
    const local = path ? assets[path] : undefined;
    if (local && image.src !== local) {
      image.removeAttribute('srcset');
      image.src = local;
    }
  }
}
