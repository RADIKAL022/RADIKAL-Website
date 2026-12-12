// @ts-check
/**
 * Small behaviour fixes for the Decap CMS interface (plain browser script, no build step).
 *
 * Search: the box says "Search all", but Decap pre-selects the collection you are in, so pressing
 * Enter searched only that collection (e.g. "Site settings", which never matches page text).
 * Enter now searches every collection, unless the editor chose a collection in the list with the
 * arrow keys first; clicking a collection in the list works as before.
 *
 * Removing: the × on a section or a post removed it at once (the only way back was discarding
 * every unsaved change). It now asks first, naming what will be removed.
 *
 * Unsaved changes: the browser tab title starts with "● " while there are unpublished edits, so
 * they are visible even from another tab.
 */
(function () {
  /*
   * Single-file collections (Prices, Products, Site settings...) open straight in the editor when
   * chosen in the sidebar, as in the design's dashboard, instead of a list with one entry.
   */
  const SINGLE_FILE = {
    prices: 'prices',
    settings: 'settings',
    home: 'home',
    bags: 'bags',
    products: 'products',
    productDefaults: 'productDefaults',
    shopCategories: 'shopCategories',
    brands: 'brands',
    lookbooks: 'lookbooks',
    testimonials: 'home',
    impact: 'our-impact',
    voice: 'voice',
    voiceCategories: 'voiceCategories',
    faqs: 'faq',
    shipping: 'shipping',
    careers: 'careers',
    contactTopics: 'contact',
    nav: 'nav',
    footer: 'footer',
  };

  /**
   * Sidebar groups, as in the design's dashboard: collapsible headings over the collections. Each
   * sidebar item is tagged with its group; the heading is drawn by the CSS on the group's first
   * item, and clicking it folds the group.
   */
  const GROUPS = [
    ['Quick', ['prices', 'pages', 'settings']],
    ['Home & shop', ['home', 'bags', 'products', 'productDefaults', 'shopCategories', 'brands']],
    ['Stories & impact', ['lookbooks', 'testimonials', 'impact', 'voice', 'voiceCategories']],
    ['Help & legal', ['faqs', 'shipping', 'legal', 'careers', 'contactTopics']],
    ['Structure', ['nav', 'footer']],
  ];
  const folded = new Set();
  function tagSidebar() {
    for (const [label, names] of GROUPS) {
      names.forEach((name, index) => {
        const link = document.querySelector(
          `[class*="-SidebarNavLink"][href$="/collections/${name}"]`,
        );
        const item = link?.closest('li');
        if (!item) return;
        const first = index === 0;
        if (item.dataset.rkGroup !== label) item.dataset.rkGroup = label;
        if (first && item.dataset.rkFirst !== 'true') item.dataset.rkFirst = 'true';
        const hide = folded.has(label) ? 'true' : 'false';
        if (item.dataset.rkFolded !== hide) item.dataset.rkFolded = hide;
      });
    }
  }
  new MutationObserver(tagSidebar).observe(document.body, { childList: true, subtree: true });
  document.addEventListener(
    'click',
    (event) => {
      const item = event.target;
      // A click on the heading (drawn on the li itself) lands on the li, not on its link.
      if (!(item instanceof HTMLElement) || item.tagName !== 'LI' || !item.dataset.rkFirst) return;
      const label = item.dataset.rkGroup ?? '';
      if (folded.has(label)) folded.delete(label);
      else folded.add(label);
      tagSidebar();
    },
    true,
  );
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      const link = target instanceof Element ? target.closest('[class*="-SidebarNavLink"]') : null;
      const match = /#\/collections\/([A-Za-z]+)\/?$/.exec(link?.getAttribute('href') ?? '');
      const name = match?.[1] ?? '';
      if (!Object.prototype.hasOwnProperty.call(SINGLE_FILE, name)) return;
      event.preventDefault();
      event.stopPropagation();
      window.location.hash = '#/collections/' + name + '/entries/' + SINGLE_FILE[name];
    },
    true,
  );

  /*
   * Decap keeps the open entry mounted when only the address changes from one entry to another
   * (typed address, back and forward), so the form and preview would show the previous entry under
   * the new title. Reloading puts the right entry on screen. Moving through the sidebar goes via
   * the collection list, which is not affected.
   */
  const ENTRY = /^#\/collections\/[^/]+\/entries\//;
  window.addEventListener('hashchange', (event) => {
    const before = new URL(event.oldURL).hash;
    const after = new URL(event.newURL).hash;
    if (ENTRY.test(before) && ENTRY.test(after) && before !== after) window.location.reload();
  });

  let choseWithArrows = false;

  document.addEventListener(
    'keydown',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.closest('[class*="-SearchContainer"]')) {
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        choseWithArrows = true;
        return;
      }
      if (event.key !== 'Enter') {
        if (event.key.length === 1 || event.key === 'Backspace') choseWithArrows = false;
        return;
      }
      if (choseWithArrows || !input.value.trim()) return;
      event.preventDefault();
      event.stopPropagation();
      input.blur();
      window.location.hash = '#/search/' + encodeURIComponent(input.value.trim());
    },
    true,
  );

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('[class*="-StyledListItemTopBar"] > button:last-child');
      if (!button) return;
      const item = button.closest('[class*="-SortableListItem"]');
      const kind = item?.querySelector(':scope > [class*="-FieldLabel"]')?.textContent?.trim();
      const name = item?.querySelector('[class*="-NestedObjectLabel"]')?.textContent?.trim();
      const what = [kind, name ? `"${name.slice(0, 60)}"` : ''].filter(Boolean).join(' ');
      const question = `Remove ${what || 'this item'}?\n\nIt disappears from the page when you publish.`;
      if (!window.confirm(question)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  const baseTitle = document.title;
  const markUnsaved = () => {
    const unsaved = Boolean(document.querySelector('[class*="-BackStatusChanged"]'));
    const title = unsaved ? `● ${baseTitle}` : baseTitle;
    if (document.title !== title) document.title = title;
  };
  new MutationObserver(markUnsaved).observe(document.body, { childList: true, subtree: true });

  /**
   * Collapsed sections: Decap stores which list items are expanded in the entry's metadata, so an
   * entry that was never opened (or a freshly added section) shows everything expanded, even
   * though the list is configured collapsed. When an editor opens, collapse the top-level
   * "Page sections" items once, so the editor sees the page structure first and expands only
   * what they work on.
   */
  let collapsedOnOpen = false;
  /** Finds the CMS list for page sections and returns only its top-level section cards. */
  function sectionItems() {
    const label = Array.from(document.querySelectorAll('[class*="-FieldLabel"]')).find(
      (element) => element.textContent?.trim() === 'Page sections (top to bottom)',
    );
    const control = label?.closest('[class*="-ControlContainer"]') ?? null;
    const items = control
      ? Array.from(control.querySelectorAll('[class*="-SortableListItem"]')).filter(
          (item) => !item.parentElement?.closest('[class*="-SortableListItem"]'),
        )
      : [];
    return { control, items };
  }

  /** A section card is expanded unless its toggle is labelled "Expand". */
  function isOpen(item) {
    const toggle = item.querySelector('[class*="-StyledListItemTopBar"] button');
    const expanded = toggle?.getAttribute('aria-expanded');
    if (expanded !== null && expanded !== undefined) return expanded === 'true';
    const label = `${toggle?.getAttribute('aria-label') ?? ''} ${toggle?.textContent ?? ''}`;
    return label.toLowerCase().includes('collapse');
  }

  new MutationObserver(() => {
    const { control, items } = sectionItems();
    if (!control || items.length === 0) {
      collapsedOnOpen = false; // a new editor will open: collapse its sections too
      return;
    }
    if (collapsedOnOpen) return;
    collapsedOnOpen = true;
    for (const item of items) {
      if (!isOpen(item)) continue;
      const toggle = item.querySelector('[class*="-StyledListItemTopBar"] button');
      if (toggle) /** @type {HTMLElement} */ (toggle).click();
    }
  }).observe(document.body, { childList: true, subtree: true });

  /**
   * Alt text from the file name: choosing a picture pre-fills the still-empty description field
   * with its name ("sunset-beach.jpg" → "Sunset beach"), so the editor only adjusts the wording.
   * The description is required for every photo; this saves most of the typing.
   */

  /** "…/sunset-beach.jpg" → "Sunset beach"; empty when there is nothing usable. */
  function altFromName(value) {
    const base = (String(value).split('/').pop() || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    return base ? base[0].toUpperCase() + base.slice(1) : '';
  }

  /** The photo object's box: the nearest ancestor that also holds the sibling fields. */
  function objectBox(el) {
    let node = el.closest('[class*="-ControlContainer"]');
    for (let up = 0; node && up < 5; up += 1) {
      node = node.parentElement;
      if (node && node.querySelector('input[type="text"], input:not([type])')) return node;
    }
    return null;
  }

  /** Fills the first visible empty text input in `box` with `suggested`, if it yields a name. */
  function fillEmptyAlt(box, suggested) {
    const value = altFromName(suggested);
    if (!box || !value) return;
    const empty = Array.from(box.querySelectorAll('input[type="text"], input:not([type])')).find(
      (input) => !input.disabled && input.offsetParent && !input.value,
    );
    if (!empty) return;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setValue.call(empty, value);
    empty.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Uploads ("Choose different image" → pick a file): the file input knows the name.
  document.addEventListener(
    'change',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
      const file = input.files && input.files[0];
      if (file) fillEmptyAlt(objectBox(input), file.name);
    },
    true,
  );

  // Media-library picks: the control shows the picture, and its src carries the real path.
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        const img = node.matches('img') ? node : node.querySelector('img');
        if (!img) continue;
        const path = decodeURIComponent(new URL(img.src, location.href).pathname);
        if (!path.startsWith('/images/')) continue; // blob: and other previews have no name yet
        fillEmptyAlt(objectBox(img), path);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  /**
   * Decap checks for a hosted "deploy preview" when an editor opens, a feature this site does not
   * use, and sometimes reports it as a red "Failed to load preview" toast. Our own live preview is
   * unaffected, so that one message is hidden.
   */
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('.Toastify__toast, [role="alert"]')) {
      if (!(el instanceof HTMLElement) || el.hidden) continue;
      if (/^\s*Failed to load preview/.test(el.textContent || '') && el.children.length < 6) {
        el.hidden = true;
        el.style.display = 'none';
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
