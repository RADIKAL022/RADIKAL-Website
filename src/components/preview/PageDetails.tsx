import type { EditPageFieldMessage } from '@/lib/preview/protocol';
import type { Page, Site } from '@/types/content';

type Field = EditPageFieldMessage['field'];

/**
 * The page details that are not drawn on the page itself (page name, search result, share picture,
 * search visibility), shown as a card at the top of the preview so every field has a visible result.
 * Each row opens its field in the editor.
 */
export function PageDetails({
  page,
  site,
  onOpen,
}: {
  page: Page;
  site: Site;
  onOpen: (field: Field) => void;
}) {
  const shareImage = page.seo.image ?? site.seo.shareImage;
  const row = (field: Field, label: string, children: React.ReactNode) => (
    <button
      type="button"
      data-preview-ui
      onClick={() => {
        onOpen(field);
      }}
      className="block w-full rounded-control border border-moss/20 bg-white p-3 text-left hover:border-moss"
    >
      <span className="block text-[0.7rem] font-semibold tracking-wider text-moss/70 uppercase">
        {label}
      </span>
      {children}
    </button>
  );
  return (
    <aside
      data-preview-ui
      aria-label="Page details"
      className="border-b border-moss/20 bg-cream px-6 py-4 text-body"
    >
      <details open>
        <summary className="cursor-pointer text-[0.85rem] font-semibold text-moss">
          Page details (not shown on the page itself)
        </summary>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {row(
            'title',
            'Page name (breadcrumb)',
            <span className="block text-[0.95rem]">
              {site.ui.breadcrumbHome} / {page.title}
            </span>,
          )}
          {row(
            'seo.noindex',
            'Search engines',
            <span className="block text-[0.95rem]">
              {page.seo.noindex ? 'Hidden from search engines' : 'Visible in search engines'}
            </span>,
          )}
          {row(
            'seo.title',
            'Title in search results',
            <span className="block text-[0.95rem] text-moss">
              {site.seo.titleTemplate.replace('%s', page.seo.title)}
            </span>,
          )}
          {row(
            'seo.description',
            'Description in search results',
            <span className="block text-[0.9rem]">{page.seo.description}</span>,
          )}
          {row(
            'seo.image',
            page.seo.image ? 'Picture when shared' : 'Picture when shared (site default)',
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shareImage.src}
              alt={shareImage.alt}
              className="mt-1 block max-h-24 rounded-control"
            />,
          )}
        </div>
      </details>
    </aside>
  );
}
