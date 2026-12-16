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

  const PAGE_DATA_LINKS = {
    home: [{ label: 'Edit testimonials', collection: 'testimonials', entry: 'home' }],
    shop: [
      { label: 'Edit products', collection: 'products', entry: 'products' },
      { label: 'Edit shop categories', collection: 'shopCategories', entry: 'shopCategories' },
      { label: 'Edit partner brands', collection: 'brands', entry: 'brands' },
    ],
    'the-bag': [
      { label: 'Edit subscription bags', collection: 'bags', entry: 'bags' },
      { label: 'Edit products', collection: 'products', entry: 'products' },
    ],
    lookbook: [{ label: 'Edit lookbooks', collection: 'lookbooks', entry: 'lookbooks' }],
    'our-voice': [
      { label: 'Edit Our Voice articles', collection: 'voice', entry: 'voice' },
      { label: 'Edit article categories', collection: 'voiceCategories', entry: 'voiceCategories' },
    ],
  };

  function renderPageDataLinks() {
    const slug = /^#\/collections\/pages\/entries\/([^/]+)/.exec(window.location.hash)?.[1];
    const links =
      slug && Object.prototype.hasOwnProperty.call(PAGE_DATA_LINKS, slug)
        ? PAGE_DATA_LINKS[slug]
        : null;
    const existing = document.getElementById('rk-related-content');
    if (!links) {
      existing?.remove();
      return;
    }

    const pane = document.querySelector(
      '[class*="-ControlPaneContainer"]:not([class*="-PreviewPaneContainer"])',
    );
    if (!pane) return;
    const sectionLabel = Array.from(pane.querySelectorAll('[class*="-FieldLabel"]')).find(
      (element) => element.textContent?.includes('Page sections'),
    );
    const sectionControl = sectionLabel?.closest('[class*="-ControlContainer"]') ?? null;
    if (!sectionControl?.parentElement || existing?.dataset.rkPage === slug) return;
    existing?.remove();

    const panel = document.createElement('section');
    panel.id = 'rk-related-content';
    panel.dataset.rkPage = slug;
    panel.className = 'rk-related-content';
    panel.setAttribute('aria-label', 'Edit content shown on this page');

    const heading = document.createElement('p');
    heading.className = 'rk-related-content__title';
    heading.textContent = 'Edit content shown on this page';
    panel.append(heading);

    const actions = document.createElement('div');
    actions.className = 'rk-related-content__actions';
    for (const link of links) {
      const anchor = document.createElement('a');
      anchor.className = 'rk-related-content__link';
      anchor.href = `#/collections/${link.collection}/entries/${link.entry}`;
      anchor.textContent = link.label;
      actions.append(anchor);
    }
    panel.append(actions);
    sectionControl.parentElement.insertBefore(panel, sectionControl);
  }

  new MutationObserver(renderPageDataLinks).observe(document.body, {
    childList: true,
    subtree: true,
  });
  window.addEventListener('hashchange', renderPageDataLinks);

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('#rk-related-content a')) return;
      const unsaved = document.querySelector('[class*="-BackStatusChanged"]');
      if (
        unsaved &&
        !window.confirm('This page has unpublished changes. Leave without publishing them?')
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  /**
   * Sidebar groups keep the common editing tasks visible and the rest out of the way. Each group
   * gets a real button so it can be expanded with a mouse or keyboard.
   */
  const GROUPS = [
    ['Pages', ['pages', 'home', 'impact']],
    ['Shop', ['prices', 'bags', 'products', 'productDefaults', 'shopCategories', 'brands']],
    [
      'Stories & help',
      [
        'lookbooks',
        'testimonials',
        'voice',
        'voiceCategories',
        'faqs',
        'shipping',
        'legal',
        'careers',
        'contactTopics',
      ],
    ],
    ['Site setup', ['settings', 'nav', 'footer']],
  ];
  const folded = new Set(GROUPS.slice(1).map(([label]) => label));
  function openGroup(label) {
    folded.clear();
    GROUPS.forEach(([group]) => {
      if (group !== label) folded.add(group);
    });
  }

  function tagSidebar() {
    let ready = true;
    let sidebarList = null;
    const orderedItems = [];
    for (const [label, names] of GROUPS) {
      const groupItems = [];
      let groupHeading = null;
      names.forEach((name) => {
        const link = document.querySelector(
          `[class*="-SidebarNavLink"][href$="/collections/${name}"]`,
        );
        const item = link?.closest('li');
        const list = item?.parentElement;
        if (!link || !item || !list) {
          ready = false;
          return;
        }
        if (sidebarList && sidebarList !== list) {
          ready = false;
          return;
        }
        sidebarList = list;
        item.dataset.rkGroup = label;
        let heading = Array.from(list.children).find(
          (child) => child instanceof HTMLLIElement && child.dataset.rkGroupHeading === label,
        );
        if (!heading) {
          heading = document.createElement('li');
          heading.className = 'rk-sidebar-group-heading';
          heading.dataset.rkGroupHeading = label;
          const toggle = document.createElement('button');
          toggle.type = 'button';
          toggle.className = 'rk-sidebar-group-toggle';
          toggle.addEventListener('click', () => {
            if (folded.has(label)) openGroup(label);
            else folded.add(label);
            tagSidebar();
          });
          heading.append(toggle);
          list.insertBefore(heading, item);
        }
        groupHeading = heading;
        const toggle = heading.querySelector('.rk-sidebar-group-toggle');
        if (toggle) {
          if (toggle.textContent !== label) toggle.textContent = label;
          toggle.setAttribute('aria-expanded', String(!folded.has(label)));
        }
        const hide = folded.has(label) ? 'true' : 'false';
        if (item.dataset.rkFolded !== hide) item.dataset.rkFolded = hide;
        groupItems.push(item);
      });
      if (groupHeading) orderedItems.push(groupHeading, ...groupItems);
    }

    if (ready && sidebarList) {
      const currentItems = Array.from(sidebarList.children);
      if (
        currentItems.length !== orderedItems.length ||
        currentItems.some((item, index) => item !== orderedItems[index])
      ) {
        sidebarList.append(...orderedItems);
      }
    }
    return ready;
  }

  let lastCollection = '';
  let pagesGridApplied = false;
  let pagesGridTimer = 0;
  let pagesListObserver;
  let pagesSearchQuery = '';
  let sidebarObserver;
  let bootstrapObserver;
  function isPagesList() {
    return /^#\/collections\/pages\/?$/.test(window.location.hash);
  }
  function applyPagesGrid() {
    if (pagesGridApplied || !isPagesList()) return false;
    const gridButton = document.querySelector('button[aria-label="Grid view option"]');
    const cards = document.querySelector('[class*="-CardsGrid"]');
    const firstCard = Array.from(cards?.children ?? []).find(
      (card) => card instanceof HTMLElement && !card.hidden,
    );
    if (!(gridButton instanceof HTMLButtonElement) || !cards || !firstCard) return false;

    const listWidth = cards.getBoundingClientRect().width;
    const cardWidth = firstCard.getBoundingClientRect().width;
    if (listWidth <= 0 || cardWidth <= 0) return false;
    if (cardWidth >= listWidth - 24) gridButton.click();
    pagesGridApplied = true;
    return true;
  }
  function applyPagesSearch() {
    if (!isPagesList()) return false;
    const main = document.querySelector('main');
    const controls = main?.querySelector('[class*="-CollectionControlsContainer"]');
    const cards = main?.querySelector('[class*="-CardsGrid"]');
    if (!controls || !cards) return false;

    let search = controls.querySelector('.rk-pages-search');
    if (!search) {
      search = document.createElement('input');
      search.className = 'rk-pages-search';
      search.type = 'search';
      search.placeholder = 'Search pages';
      search.setAttribute('aria-label', 'Search pages');
      search.value = pagesSearchQuery;
      search.addEventListener('input', () => {
        pagesSearchQuery = search.value.trim().toLocaleLowerCase();
        applyPagesSearch();
      });
      controls.insertBefore(search, controls.firstChild);
    }

    const filterButton = Array.from(controls.querySelectorAll('[role="button"]')).find(
      (button) => button.textContent?.trim() === 'Filter by',
    );
    filterButton?.closest('[class*="-StyledWrapper"]')?.classList.add('rk-pages-filter-control');

    let visibleCards = 0;
    for (const card of cards.children) {
      if (!(card instanceof HTMLElement) || !card.matches('li')) continue;
      const matches =
        !pagesSearchQuery || card.textContent?.toLocaleLowerCase().includes(pagesSearchQuery);
      card.hidden = !matches;
      if (matches) visibleCards += 1;
    }

    let emptyMessage = main.querySelector('.rk-pages-empty');
    if (!emptyMessage) {
      emptyMessage = document.createElement('p');
      emptyMessage.className = 'rk-pages-empty';
      emptyMessage.setAttribute('role', 'status');
      emptyMessage.textContent = 'No pages match your search.';
      cards.insertAdjacentElement('afterend', emptyMessage);
    }
    emptyMessage.hidden = !pagesSearchQuery || visibleCards > 0;

    applyPagesGrid();
    if (!pagesListObserver) {
      pagesListObserver = new MutationObserver(applyPagesSearch);
      pagesListObserver.observe(main, { childList: true, subtree: true });
    }
    return true;
  }
  function schedulePagesListTools() {
    if (!isPagesList()) {
      if (pagesGridTimer) {
        window.clearInterval(pagesGridTimer);
        pagesGridTimer = 0;
      }
      pagesListObserver?.disconnect();
      pagesListObserver = undefined;
      document.querySelectorAll('.rk-pages-search, .rk-pages-empty').forEach((element) => {
        element.remove();
      });
      document.querySelectorAll('.rk-pages-filter-control').forEach((element) => {
        element.classList.remove('rk-pages-filter-control');
      });
      document.querySelectorAll('main [class*="-CardsGrid"] > li[hidden]').forEach((card) => {
        card.hidden = false;
      });
      pagesSearchQuery = '';
      return;
    }
    if (applyPagesSearch() || pagesGridTimer) return;
    let attempts = 0;
    pagesGridTimer = window.setInterval(() => {
      if (applyPagesSearch() || ++attempts >= 40 || !isPagesList()) {
        window.clearInterval(pagesGridTimer);
        pagesGridTimer = 0;
      }
    }, 250);
  }
  function updateAdminNavigation() {
    const collection = /^#\/collections\/([^/]+)/.exec(window.location.hash)?.[1] ?? '';
    if (collection !== lastCollection) {
      lastCollection = collection;
      const activeGroup = GROUPS.find(([, names]) => names.includes(collection))?.[0];
      if (activeGroup) openGroup(activeGroup);
    }

    tagSidebar();
    const root = document.getElementById('nc-root');
    if (root && !sidebarObserver) {
      sidebarObserver = new MutationObserver((records) => {
        const sidebarChanged = records.some((record) => {
          const target =
            record.target instanceof Element ? record.target : record.target.parentElement;
          if (target?.closest('[class*="-SidebarContainer"]')) return true;
          return Array.from(record.addedNodes).some(
            (node) =>
              node instanceof Element &&
              (node.matches('[class*="-SidebarContainer"]') ||
                node.querySelector('[class*="-SidebarContainer"]')),
          );
        });
        if (sidebarChanged) updateAdminNavigation();
      });
      sidebarObserver.observe(root, { childList: true, subtree: true });
      bootstrapObserver?.disconnect();
    }
    schedulePagesListTools();
  }

  bootstrapObserver = new MutationObserver(updateAdminNavigation);
  bootstrapObserver.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', updateAdminNavigation);
  updateAdminNavigation();
  renderPageDataLinks();

  let pagesListScrollPosition = null;
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !isPagesList()) return;
      const entryLink = target.closest('a[href^="#/collections/pages/entries/"]');
      if (entryLink) pagesListScrollPosition = window.scrollY;
    },
    true,
  );
  window.addEventListener('hashchange', (event) => {
    const before = new URL(event.oldURL).hash;
    const after = new URL(event.newURL).hash;
    if (
      pagesListScrollPosition === null ||
      !/^#\/collections\/pages\/entries\//.test(before) ||
      !/^#\/collections\/pages\/?$/.test(after)
    ) {
      return;
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      const cards = document.querySelector('main [class*="-CardsGrid"]');
      if (cards?.firstElementChild) {
        window.scrollTo(0, pagesListScrollPosition);
        if (
          Math.abs(window.scrollY - pagesListScrollPosition) < 2 ||
          window.scrollY + window.innerHeight >= document.documentElement.scrollHeight
        ) {
          pagesListScrollPosition = null;
          window.clearInterval(timer);
          return;
        }
      }
      if (++attempts >= 40) window.clearInterval(timer);
    }, 100);
  });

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
