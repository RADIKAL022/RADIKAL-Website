import type { Site } from '@/types/content';

/**
 * The parts of Site settings that are not drawn on a page, shown as the editor's draft: the browser
 * tab title and search result, the contact details, and the labels read out by screen readers.
 */
export function SettingsInfo({ site }: { site: Site }) {
  const { seo, contact, ui, header, share, social, footer, notFound } = site;
  const labels: [string, string][] = [
    ['Menu button', header.menuLabel],
    ['Close menu button', header.closeMenuLabel],
    ['Search box hint', header.searchPlaceholder],
    ['Skip link', ui.skipLink],
    ['Main menu', ui.mainNavLabel],
    ['Social links', ui.socialNavLabel],
    ['Gallery: close', ui.galleryClose],
    ['Gallery: previous', ui.galleryPrevious],
    ['Gallery: next', ui.galleryNext],
    ['Instagram post link', ui.postLink],
    ['Breadcrumb: home', ui.breadcrumbHome],
    ['Breadcrumb', ui.breadcrumbLabel],
    ['Share list', share.label],
    ['Share: Facebook', share.facebook],
    ['Share: X', share.x],
    ['Share: WhatsApp', share.whatsapp],
  ];
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-16 text-body">
      <section aria-labelledby="info-tab">
        <h2 id="info-tab" className="mb-3 text-h3">
          Browser tab and search results
        </h2>
        <p className="mb-2 text-[0.9rem] opacity-70">
          A page called &ldquo;About Us&rdquo; shows this in the browser tab:{' '}
          <strong>{seo.titleTemplate.replace('%s', 'About Us')}</strong>
        </p>
        <div className="rounded-control border border-moss/30 bg-white p-5">
          <p className="text-h3 text-moss">{seo.defaultTitle}</p>
          <p className="mt-1 text-[0.9rem]">{seo.defaultDescription}</p>
        </div>
        <p className="mt-3 text-[0.9rem] opacity-70">
          Organisation description for search engines: <strong>{site.tagline}</strong>
        </p>
        <p className="mt-2 text-[0.9rem] opacity-70">
          Browser tab of the &ldquo;Page not found&rdquo; page:{' '}
          <strong>{seo.titleTemplate.replace('%s', notFound.title)}</strong>
        </p>
        <p className="mt-3 text-[0.9rem] opacity-70">
          Picture shown when a link is shared:{' '}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={seo.shareImage.src}
            alt={seo.shareImage.alt}
            className="mt-2 block max-h-40 rounded-control"
          />
        </p>
      </section>
      <section aria-labelledby="info-contact">
        <h2 id="info-contact" className="mb-3 text-h3">
          Contact details
        </h2>
        <ul className="flex flex-col gap-1">
          <li>Phone: {contact.phone}</li>
          <li>Email: {contact.email ?? contact.emailNote}</li>
          <li>Location: {contact.location}</li>
          {social.map((link) => (
            <li key={link.label}>
              {link.label} ({link.platform}): {link.href ?? site.socialPending}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[0.9rem] opacity-70">
          Notice when an icon without an address is clicked: {site.socialPending}
        </p>
        <p className="mt-2 text-[0.9rem] opacity-70">
          Notice when &ldquo;Designed by&rdquo; has no link: {footer.designedBy.pending}
        </p>
      </section>
      <section aria-labelledby="info-labels">
        <h2 id="info-labels" className="mb-3 text-h3">
          Labels read out by screen readers
        </h2>
        <dl className="grid grid-cols-[minmax(10rem,auto)_1fr] gap-x-6 gap-y-1">
          {labels.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="opacity-70">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
