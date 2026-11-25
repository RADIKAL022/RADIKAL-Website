// @ts-check
/**
 * Live preview for the Decap CMS editor: shows the page being edited, section by section, in the
 * site's colours and type, next to the form. It is an approximation (the real page is built by
 * Next.js); its job is to let editors see their text, pictures, order and colours as they type.
 *
 * Plain browser script (no build step): it uses the `CMS` and `h` globals that Decap provides.
 * It renders generically from the field names shared by the section types, so a new section
 * type still previews without changes here.
 */
(function () {
  /** @type {any} */
  const w = window;
  const CMS = w.CMS;
  const h = w.h;
  if (!CMS || !h) return;

  /** "callToAction" → "call to action" (the badge above each previewed section). */
  function humanize(type) {
    return String(type || '')
      .replace(/([A-Z])/g, ' $1')
      .toLowerCase();
  }

  /** Text fields shown as paragraphs, in this order. */
  const TEXT_KEYS = ['intro', 'body', 'description'];

  /** Very small Markdown subset: paragraphs and line breaks, **bold** and *italic* removed. */
  function paragraphs(text, key) {
    return String(text)
      .split(/\n\s*\n/)
      .map((block, index) =>
        h('p', { key: key + index, className: 'pv-text' }, block.replace(/(\*\*|__|\*|_)/g, '')),
      );
  }

  function picture(image, getAsset, className, key) {
    if (!image || !image.src) return null;
    return h('img', {
      key: key,
      className: className,
      src: String(getAsset(image.src)),
      alt: image.alt || '',
    });
  }

  function button(link, key) {
    if (!link || !link.label) return null;
    return h('span', { key: key, className: 'pv-button', title: link.href || '' }, link.label);
  }

  function items(section, getAsset) {
    const list = section.items || section.tiers;
    if (!Array.isArray(list) || list.length === 0) return null;
    return h(
      'div',
      { key: 'items', className: 'pv-cards' },
      list.map((item, index) =>
        h('div', { key: index, className: 'pv-card' }, [
          picture(item.image, getAsset, 'pv-card-image', 'img'),
          item.label || item.amount
            ? h('p', { key: 'label', className: 'pv-eyebrow' }, item.label || item.amount)
            : null,
          item.title || item.question
            ? h('h3', { key: 'title' }, item.title || item.question)
            : null,
          item.subtitle ? h('p', { key: 'sub', className: 'pv-muted' }, item.subtitle) : null,
          ...(item.body || item.answer || item.description
            ? paragraphs(item.body || item.answer || item.description, 'p')
            : []),
        ]),
      ),
    );
  }

  function grid(section, getAsset) {
    const posts = Array.isArray(section.posts) ? section.posts : [];
    const images = Array.isArray(section.images) ? section.images : [];
    if (posts.length === 0 && images.length === 0) return null;
    const visible = Number(section.visiblePosts) || posts.length;
    return h('div', { key: 'grid', className: 'pv-grid' }, [
      ...images.map((image, index) => picture(image, getAsset, 'pv-tile', 'i' + index)),
      ...posts.map((post, index) =>
        h(
          'div',
          {
            key: 'p' + index,
            className:
              'pv-post' +
              (post.large ? ' pv-post-large' : '') +
              (index >= visible ? ' pv-hidden' : ''),
            title: post.caption || '',
          },
          picture(post.image, getAsset, 'pv-tile', 'img'),
        ),
      ),
      posts.length > visible && section.loadMoreLabel
        ? h('p', { key: 'more', className: 'pv-muted pv-note' }, [
            button({ label: section.loadMoreLabel }, 'b'),
            ' ' + (posts.length - visible) + ' more post(s) appear after this button.',
          ])
        : null,
    ]);
  }

  function renderSection(section, index, getAsset) {
    const tone = section.tone || 'cream';
    const Heading = index === 0 ? 'h1' : 'h2';
    const statement = section.style === 'statement';
    const links = [section.button, ...(Array.isArray(section.links) ? section.links : [])];
    return h(
      'section',
      { key: index, className: 'pv-section pv-' + tone + (statement ? ' pv-statement' : '') },
      [
        h('p', { key: 'type', className: 'pv-type' }, index + 1 + ' · ' + humanize(section.type)),
        section.image && !statement && section.imagePosition !== 'bottom'
          ? picture(section.image, getAsset, 'pv-image', 'image')
          : null,
        statement ? picture(section.image, getAsset, 'pv-image', 'image') : null,
        section.eyebrow
          ? h('p', { key: 'eyebrow', className: 'pv-eyebrow' }, section.eyebrow)
          : null,
        section.heading ? h(Heading, { key: 'heading' }, section.heading) : null,
        section.subheading
          ? h('p', { key: 'sub', className: 'pv-muted' }, section.subheading)
          : null,
        section.name ? h('p', { key: 'name', className: 'pv-name' }, section.name) : null,
        ...TEXT_KEYS.flatMap((key) => (section[key] ? paragraphs(section[key], key) : [])),
        section.website
          ? h('p', { key: 'web', className: 'pv-link' }, section.website.label)
          : null,
        section.video && section.video.poster
          ? picture(section.video.poster, getAsset, 'pv-image', 'video')
          : null,
        items(section, getAsset),
        grid(section, getAsset),
        section.image && section.imagePosition === 'bottom'
          ? picture(section.image, getAsset, 'pv-image', 'image-bottom')
          : null,
        h(
          'div',
          { key: 'buttons', className: 'pv-buttons' },
          links.map((link, i) => button(link, 'l' + i)),
        ),
      ],
    );
  }

  /** @param {{ entry: any, getAsset: (path: string) => unknown }} props */
  function PagePreview(props) {
    const data = props.entry.get('data');
    const page = data ? data.toJS() : {};
    const sections = Array.isArray(page.sections) ? page.sections : [];
    return h('div', { className: 'pv-page' }, [
      h('header', { key: 'seo', className: 'pv-seo' }, [
        h(
          'p',
          { key: 't', className: 'pv-seo-title' },
          (page.seo && page.seo.title) || page.title || '',
        ),
        h(
          'p',
          { key: 'd', className: 'pv-seo-description' },
          (page.seo && page.seo.description) || '',
        ),
      ]),
      ...sections.map((section, index) => renderSection(section, index, props.getAsset)),
    ]);
  }

  CMS.registerPreviewStyle('/admin/preview.css');
  CMS.registerPreviewTemplate('pages', PagePreview);
})();
