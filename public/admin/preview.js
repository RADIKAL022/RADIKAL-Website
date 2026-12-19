// @ts-check
/**
 * Visual editing for Decap CMS, in the spirit of a page builder:
 *
 * - The preview pane shows the REAL page (`/cms-preview`, rendered by the site's own components,
 *   header and footer included), updated as the editor types.
 * - Desktop / Mobile switch: the page is laid out at 1280 px (scaled to fit) or at phone width.
 * - Reading mode shows a text-first article view inside the preview pane.
 * - In edit mode, clicking a heading, paragraph, button or picture opens that exact field in the
 *   form (its group is expanded, it is scrolled into view, focused and flashes); "Edit section"
 *   opens a whole section. Clicking into a section's fields frames it in the preview.
 *
 * Plain browser script (no build step) using the `CMS`, `h` and `createClass` globals Decap
 * provides. Message types must match `src/lib/preview/protocol.ts`. Every message is sent to and
 * accepted from this origin only.
 */
(function () {
  /** @type {any} */
  const w = window;
  const CMS = w.CMS;
  const h = w.h;
  const createClass = w.createClass;
  if (!CMS || !h || !createClass) return;

  const ORIGIN = window.location.origin;
  const DESKTOP_WIDTH = 1280;
  const PHONE_WIDTH = 390;

  /**
   * What each sidebar entry previews. Pages are shown as they are; shared data (prices, menu,
   * footer, articles...) is poured into a real page: `base` is that page's file name.
   */
  const PREVIEWS = {
    pages: { kind: 'page' },
    home: { kind: 'page' },
    testimonials: { kind: 'page' },
    impact: { kind: 'page' },
    faqs: { kind: 'page' },
    shipping: { kind: 'page' },
    legal: { kind: 'page' },
    careers: { kind: 'page' },
    contactTopics: { kind: 'page' },
    prices: { kind: 'shop', base: 'shop', views: 'page,products' },
    bags: { kind: 'shop', base: 'the-bag' },
    products: { kind: 'shop', base: 'shop', views: 'products,page', start: 'products' },
    productDefaults: { kind: 'shop', base: 'shop', views: 'products,page', start: 'defaults' },
    shopCategories: { kind: 'shop', base: 'shop', views: 'page,products' },
    brands: { kind: 'shop', base: 'shop', views: 'page,products' },
    lookbooks: { kind: 'shop', base: 'lookbook' },
    voice: { kind: 'voice', base: 'our-voice', views: 'page,articles' },
    voiceCategories: { kind: 'voice', base: 'our-voice', views: 'page,articles' },
    settings: { kind: 'site', base: 'home', views: 'page,cookie,notfound,info' },
    nav: { kind: 'site', base: 'home', views: 'page,info' },
    footer: { kind: 'site', base: 'home', views: 'page,info' },
  };

  /** The address of the preview page for the collection being edited. */
  function previewUrl(props) {
    const preview = previewOf(props);
    if (!preview.base) return '/cms-preview';
    const query = ['base=' + preview.base];
    if (preview.views) query.push('views=' + preview.views);
    if (preview.start) query.push('start=' + preview.start);
    return '/cms-preview?' + query.join('&');
  }

  /** The preview of the collection being edited. */
  function previewOf(props) {
    const name = props.collection && props.collection.get('name');
    return PREVIEWS[name] || { kind: 'page' };
  }

  /** The preview currently on screen (Decap shows one editor at a time). */
  /** @type {any} */
  let activePreview = null;

  /** `/images/x.jpg` → `blob:` URL, for pictures uploaded in this session (not saved yet). */
  function unsavedAssets(value, getAsset, found) {
    if (typeof value === 'string') {
      if (value.startsWith('/images/') && !(value in found)) {
        const asset = getAsset(value);
        const url = asset ? String(asset) : '';
        if (url.startsWith('blob:')) found[value] = url;
      }
    } else if (Array.isArray(value)) {
      value.forEach((item) => unsavedAssets(item, getAsset, found));
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach((item) => unsavedAssets(item, getAsset, found));
    }
    return found;
  }

  function sameAssets(left, right) {
    const leftKeys = Object.keys(left || {});
    const rightKeys = Object.keys(right || {});
    return (
      leftKeys.length === rightKeys.length && leftKeys.every((key) => left[key] === right[key])
    );
  }

  const LivePagePreview = createClass({
    getInitialState() {
      return { device: 'desktop', mode: 'editing', width: 0, height: 0 };
    },

    componentDidMount() {
      const frameWindow = this.root.ownerDocument.defaultView;
      this.onMessage = (/** @type {MessageEvent} */ event) => {
        const data = event.data;
        if (event.origin !== ORIGIN || !data) return;
        if (data.type === 'radikal:preview-issues' && Array.isArray(data.issues)) {
          latestIssues = data.issues;
          highlightIssues(latestIssues);
          return;
        }
        if (data.type !== 'radikal:preview-ready') return;
        if (this.frame && event.source === this.frame.contentWindow) {
          // A newly navigated preview iframe needs the draft even when Decap's data did not
          // change since the previous document was mounted.
          this.send(true);
          this.sendMode(true);
        }
      };
      frameWindow.addEventListener('message', this.onMessage);
      this.observer = new frameWindow.ResizeObserver(() => this.measure());
      this.observer.observe(this.root);
      this.measure();
      activePreview = this;
    },

    componentDidUpdate() {
      this.send();
      this.sendMode();
    },

    componentWillUnmount() {
      this.root.ownerDocument.defaultView.removeEventListener('message', this.onMessage);
      this.observer.disconnect();
      if (activePreview === this) activePreview = null;
    },

    measure() {
      const box = this.stage.getBoundingClientRect();
      if (box.width !== this.state.width || box.height !== this.state.height) {
        this.setState({ width: box.width, height: box.height });
      }
    },

    send(force) {
      const target = this.frame && this.frame.contentWindow;
      if (!target) return;
      const data = this.props.entry && this.props.entry.get('data');
      const kind = previewOf(this.props).kind;
      const unchangedData =
        data === this.lastEntryData ||
        (data &&
          this.lastEntryData &&
          typeof data.equals === 'function' &&
          data.equals(this.lastEntryData));
      const page = data ? data.toJS() : {};
      const assets = unsavedAssets(page, this.props.getAsset, {});
      if (
        !force &&
        unchangedData &&
        kind === this.lastKind &&
        sameAssets(assets, this.lastAssets)
      ) {
        return;
      }
      this.lastEntryData = data;
      this.lastKind = kind;
      this.lastAssets = assets;
      target.postMessage(
        {
          type: 'radikal:preview-data',
          kind,
          page,
          assets,
        },
        ORIGIN,
      );
    },

    sendMode(force) {
      const target = this.frame && this.frame.contentWindow;
      if (target && (force || this.lastSentMode !== this.state.mode)) {
        this.lastSentMode = this.state.mode;
        target.postMessage({ type: 'radikal:preview-mode', mode: this.state.mode }, ORIGIN);
      }
    },

    /** Highlights section `index` in the preview, ideally the exact element of `field`. */
    focus(index, field) {
      const target = this.frame && this.frame.contentWindow;
      if (target) target.postMessage({ type: 'radikal:preview-focus', index, field }, ORIGIN);
    },

    render() {
      const phone = this.state.device === 'phone';
      const editable = previewOf(this.props).kind === 'page';
      const reading = editable && this.state.mode === 'reading';
      const available = Math.max(this.state.width - (phone ? 32 : 0), 1);
      const pageWidth = phone
        ? PHONE_WIDTH
        : reading
          ? Math.max(Math.floor(available), 1)
          : DESKTOP_WIDTH;
      const scale = reading && !phone ? 1 : Math.min(1, available / pageWidth);
      const height = Math.max(this.state.height - (phone ? 32 : 0), 1) / scale;
      const deviceButton = (device, label) =>
        h(
          'button',
          {
            type: 'button',
            className: 'rk-device' + (this.state.device === device ? ' is-active' : ''),
            'aria-pressed': this.state.device === device,
            onClick: () => this.setState({ device }),
          },
          label,
        );

      return h('div', { className: 'rk-preview', ref: (el) => (this.root = el) }, [
        h('div', { key: 'bar', className: 'rk-bar' }, [
          h(
            'div',
            {
              key: 'devices',
              className: 'rk-devices',
              role: 'group',
              'aria-label': 'Preview size',
            },
            [deviceButton('desktop', 'Desktop'), deviceButton('phone', 'Mobile')],
          ),
          // The text-first reader only exists for pages; shared data has no reading view.
          editable &&
            h(
              'button',
              {
                key: 'reading-mode',
                type: 'button',
                className: 'rk-mode' + (reading ? ' is-active' : ''),
                'aria-pressed': reading,
                title: reading ? 'Click to return to edit mode' : 'Open the simplified reader view',
                onClick: () => this.setState({ mode: reading ? 'editing' : 'reading' }),
              },
              'Reading mode',
            ),
          h(
            'p',
            { key: 'hint', className: 'rk-hint' },
            !editable
              ? 'Your draft in the real site. Use "Showing" below to switch what is shown.'
              : reading
                ? 'Simplified, text-first view'
                : 'Click any part of the page to edit it',
          ),
        ]),
        h(
          'div',
          {
            key: 'stage',
            className: 'rk-stage' + (phone ? ' is-phone' : ''),
            ref: (el) => (this.stage = el),
          },
          h('iframe', {
            title: 'Live preview of the page',
            src: previewUrl(this.props),
            ref: (el) => (this.frame = el),
            className: 'rk-frame',
            style: {
              width: pageWidth + 'px',
              height: height + 'px',
              transform: 'scale(' + scale + ')',
            },
          }),
        ),
      ]);
    },
  });

  // ---- Editor side: open a section's fields, and tell the preview which section is focused ----

  /** The "Page sections" list in the editor, and its top-level items. */
  function sectionItems() {
    const label = Array.from(document.querySelectorAll('label')).find((el) =>
      /Page sections/.test(el.textContent || ''),
    );
    const control = label && label.closest('[class*="-ControlContainer"]');
    if (!control) return { control: null, items: [] };
    const items = Array.from(control.querySelectorAll('[class*="-SortableListItem"]')).filter(
      (item) => {
        const outer =
          item.parentElement && item.parentElement.closest('[class*="-SortableListItem"]');
        return !outer || !control.contains(outer);
      },
    );
    return { control, items };
  }

  function isOpen(item) {
    const field = item.querySelector('[class*="-ControlContainer"]');
    return Boolean(field && /** @type {HTMLElement} */ (field).offsetParent);
  }

  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const visible = (/** @type {Element} */ el) => el.getClientRects().length > 0;

  /** Restarts the green flash on `el` so the eye finds it. */
  /** The element that scrolls `el` (Decap's form pane), or the page. */
  function scrollParent(el) {
    for (let node = el.parentElement; node; node = node.parentElement) {
      const { overflowY } = window.getComputedStyle(node);
      if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
    }
    return document.scrollingElement || document.documentElement;
  }

  /**
   * Glides the form to `el` (eased, about half a second, longer for long distances) so the eye
   * can follow where the field is, instead of jumping. Resolves when the movement ends.
   */
  function glideTo(el, align = 'start') {
    const scroller = scrollParent(el);
    const box = el.getBoundingClientRect();
    const frame =
      scroller === document.scrollingElement
        ? { top: 0, height: window.innerHeight }
        : scroller.getBoundingClientRect();
    const offset =
      align === 'center'
        ? box.top - frame.top - (frame.height - box.height) / 2
        : box.top - frame.top - 16;
    const from = scroller.scrollTop;
    const to = Math.max(0, Math.min(from + offset, scroller.scrollHeight - scroller.clientHeight));
    const distance = to - from;
    if (Math.abs(distance) < 2) return Promise.resolve();
    const duration = Math.min(900, 380 + Math.abs(distance) * 0.25);
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        scroller.scrollTop = from + distance * ease(t);
        if (t < 1) window.requestAnimationFrame(step);
        else resolve(undefined);
      };
      window.requestAnimationFrame(step);
    });
  }

  function flash(el) {
    el.classList.remove('rk-flash');
    void (/** @type {HTMLElement} */ (el).offsetWidth); // restart the animation
    el.classList.add('rk-flash');
  }

  /** Opens section `index` in the form (expanding the list and the item) and returns it. */
  async function openSection(index) {
    let { control, items } = sectionItems();
    if (!control) return null;
    // The whole list may be collapsed: expand it first.
    if (!items[index] || !visible(items[index])) {
      const expand = control.querySelector('button[aria-label="Expand"]');
      if (expand) /** @type {HTMLElement} */ (expand).click();
      await wait(80);
      items = sectionItems().items;
    }
    const item = /** @type {HTMLElement | undefined} */ (items[index]);
    if (!item) return null;
    if (!isOpen(item)) {
      const toggle = item.querySelector('[class*="-StyledListItemTopBar"] button');
      if (toggle) /** @type {HTMLElement} */ (toggle).click();
      await wait(80);
    }
    return item;
  }

  /** Same rule as `normalise` in src/lib/preview/match.ts. */
  function normalise(text) {
    return String(text || '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /** The input, text area, rich-text editor or picture that holds `field` inside `item`. */
  function findControl(item, field) {
    if (field.kind === 'image') {
      const image = Array.from(item.querySelectorAll('img')).find((img) => {
        const src = img.getAttribute('src') || '';
        return src === field.value || decodeURIComponent(src).endsWith(field.value);
      });
      return image ? image.closest('[class*="-ControlContainer"]') : null;
    }
    const inputs = Array.from(
      item.querySelectorAll('input[type="text"], input:not([type]), textarea'),
    );
    const exact = inputs.find(
      (input) => /** @type {HTMLInputElement} */ (input).value === field.value,
    );
    if (exact) return exact;
    // Rich-text (Markdown) fields show formatted text: compare the visible words.
    const words = normalise(field.plain).slice(0, 60).replace(/\s+/g, '');
    if (!words) return null;
    return (
      Array.from(item.querySelectorAll('[contenteditable="true"]')).find((editor) =>
        normalise(editor.textContent).replace(/\s+/g, '').includes(words),
      ) || null
    );
  }

  /**
   * Decap keeps the fields of collapsed groups in the page but hides them. Opens, from the
   * outside in, each collapsed group around `el` by clicking its toggle.
   */
  async function reveal(el) {
    for (let round = 0; round < 8 && !visible(el); round += 1) {
      let hidden = el;
      while (hidden.parentElement && !visible(hidden.parentElement)) hidden = hidden.parentElement;
      const parent = hidden.parentElement;
      if (!parent) return;
      const toggles = Array.from(
        parent.querySelectorAll(
          'button[aria-label="Expand"], [class*="-StyledListItemTopBar"] > button:first-child',
        ),
      ).filter(
        (button) =>
          visible(button) &&
          Boolean(button.compareDocumentPosition(hidden) & Node.DOCUMENT_POSITION_FOLLOWING),
      );
      const toggle = toggles[toggles.length - 1];
      if (!toggle) return;
      /** @type {HTMLElement} */ (toggle).click();
      await wait(80);
    }
  }

  /**
   * Keeps the form where the editor was looking while groups open: Decap jumps the form when a
   * section or list expands, which would hide the movement. Returns a function that releases the
   * pin and glides from the original position to `target`.
   */
  function pinScroll() {
    const anchor = sectionItems().control;
    const scroller = anchor ? scrollParent(anchor) : null;
    if (!scroller)
      return async (/** @type {Element} */ target, align = 'start') => glideTo(target, align);
    const before = scroller.scrollTop;
    const hold = () => {
      if (scroller.scrollTop !== before) scroller.scrollTop = before;
    };
    scroller.addEventListener('scroll', hold);
    return async (/** @type {Element} */ target, align = 'start') => {
      scroller.removeEventListener('scroll', hold);
      scroller.scrollTop = before;
      await glideTo(target, align);
    };
  }

  async function editSection(index) {
    const release = pinScroll();
    const item = await openSection(index);
    if (!item) return void release(document.body);
    await release(item);
    flash(item);
  }

  async function editField(index, field) {
    const release = pinScroll();
    const item = await openSection(index);
    if (!item) return void release(document.body);
    let control = findControl(item, field);
    // Collapsed lists (e.g. posts) do not render their items at all: open the collapsed groups
    // of this section one at a time until the field appears.
    for (let round = 0; !control && round < 12; round += 1) {
      const expand = Array.from(item.querySelectorAll('button[aria-label="Expand"]')).find(visible);
      if (!expand) break;
      /** @type {HTMLElement} */ (expand).click();
      await wait(80);
      control = findControl(item, field);
    }
    if (!control) {
      await release(item);
      flash(item);
      return;
    }
    await reveal(control);
    const box = control.closest('[class*="-ControlContainer"]') || control;
    if (field.kind === 'text') {
      lastFocusedKey = index + ':' + (field.value || '');
      suppressFocusEcho = true;
      /** @type {HTMLElement} */ (control).focus({ preventScroll: true });
      suppressFocusEcho = false;
    }
    await release(box, 'center');
    flash(box);
  }

  /** The page-level labels (not inside any section) the preview's page details card can open. */
  const PAGE_LABELS = {
    title: 'Page name',
    'seo.title': 'Browser tab and search title',
    'seo.description': 'Description in search results',
    'seo.image': 'Picture when shared on social media',
    'seo.noindex': 'Hide this page from search engines',
  };

  async function editPageField(which) {
    const text = PAGE_LABELS[which];
    if (!text) return;
    const release = pinScroll();
    const find = () => {
      const label = Array.from(document.querySelectorAll('label')).find(
        (el) => (el.textContent || '').trim() === text,
      );
      if (!label) return null;
      const box = label.closest('[class*="-ControlContainer"]') || label.parentElement;
      return {
        label,
        box,
        input:
          (label.htmlFor && document.getElementById(label.htmlFor)) ||
          (box && box.querySelector('input, textarea, [contenteditable="true"]')),
      };
    };
    let found = find();
    if (!found || !visible(found.label)) {
      const group = Array.from(document.querySelectorAll('button[aria-label="Expand"]')).find((b) =>
        /Search engines and sharing/.test(
          (b.closest('[class*="-ObjectControl"]') || b.parentElement || document.body)
            .textContent || '',
        ),
      );
      if (group) /** @type {HTMLElement} */ (group).click();
      await wait(150);
      found = find();
    }
    if (!found || !found.box) return void release(document.body);
    await reveal(found.label);
    if (found.input && 'focus' in found.input)
      /** @type {HTMLElement} */ (found.input).focus({ preventScroll: true });
    await release(found.box, 'center');
    flash(found.box);
  }

  /** Validation issues from the preview, mirrored onto matching form fields. */
  let latestIssues = [];

  function topLevelListItems(container) {
    return Array.from(container.querySelectorAll('[class*="-SortableListItem"]')).filter((item) => {
      const outer =
        item.parentElement && item.parentElement.closest('[class*="-SortableListItem"]');
      return !outer || !container.contains(outer);
    });
  }

  function findFieldContainer(scope, key) {
    const controls = Array.from(scope.querySelectorAll('[class*="-ControlContainer"]'));
    return (
      controls.find((ctrl) => {
        const label = ctrl.querySelector(
          ':scope > [class*="-ControlTopbar"] label, :scope > label',
        );
        const forId = label && label.getAttribute('for');
        if (forId && forId.startsWith(key + '-field-')) return true;
        const prefix =
          (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(key) : key) + '-field-';
        return Boolean(ctrl.querySelector('[id^="' + prefix + '"]'));
      }) || null
    );
  }

  function highlightIssues(issues) {
    const pane = document.querySelector('[class*="-ControlPaneContainer"]');
    if (!pane) return;
    pane
      .querySelectorAll('[data-rk-invalid]')
      .forEach((el) => el.removeAttribute('data-rk-invalid'));
    pane.querySelectorAll('[data-rk-error]').forEach((el) => el.removeAttribute('data-rk-error'));
    pane
      .querySelectorAll('[data-rk-has-invalid]')
      .forEach((el) => el.removeAttribute('data-rk-has-invalid'));
    const messages = new Map();
    for (const issue of issues) {
      const path = Array.isArray(issue.path) ? issue.path : [];
      if (!path.length) continue;
      let scope = pane;
      let matched = null;
      for (let i = 0; i < path.length; i += 1) {
        const seg = String(path[i]);
        if (/^\d+$/.test(seg)) {
          const item = topLevelListItems(scope)[Number(seg)];
          if (!item) break;
          item.setAttribute('data-rk-has-invalid', 'true');
          scope = item;
          matched = item;
        } else {
          const fieldCtrl = findFieldContainer(scope, seg);
          if (!fieldCtrl) break;
          scope = fieldCtrl;
          matched = fieldCtrl;
        }
      }
      if (matched) {
        const message = String(issue.message || '').trim();
        messages.set(matched, [...(messages.get(matched) || []), message].filter(Boolean));
      }
    }
    for (const [matched, errors] of messages) {
      matched.setAttribute('data-rk-invalid', 'true');
      if (errors.length) matched.setAttribute('data-rk-error', [...new Set(errors)].join('; '));
    }
  }

  async function editIssue(path) {
    const pane = document.querySelector('[class*="-ControlPaneContainer"]');
    if (!pane || !Array.isArray(path) || path.length === 0) return;
    const release = pinScroll();
    let scope = pane;
    let matched = null;
    for (let i = 0; i < path.length; i += 1) {
      const segment = String(path[i]);
      if (/^\d+$/.test(segment)) {
        let item = topLevelListItems(scope)[Number(segment)];
        if (!item) {
          const expand = Array.from(scope.querySelectorAll('button[aria-label="Expand"]')).find(
            visible,
          );
          if (expand) /** @type {HTMLElement} */ (expand).click();
          await wait(100);
          item = topLevelListItems(scope)[Number(segment)];
        }
        if (!item) break;
        scope = item;
        matched = item;
      } else {
        let field = findFieldContainer(scope, segment);
        if (!field && scope.matches('[class*="-SortableListItem"]') && !isOpen(scope)) {
          const toggle = scope.querySelector('[class*="-StyledListItemTopBar"] button');
          if (toggle) /** @type {HTMLElement} */ (toggle).click();
          await wait(100);
          field = findFieldContainer(scope, segment);
        }
        if (!field) break;
        scope = field;
        matched = field;
      }
    }
    if (!matched) return void release(document.body);
    await reveal(matched);
    const control = matched.matches('input, select, textarea, [contenteditable="true"]')
      ? matched
      : matched.querySelector(
          'input:not([type="file"]), select, textarea, [contenteditable="true"]',
        );
    if (control && !control.hasAttribute('disabled')) {
      /** @type {HTMLElement} */ (control).focus({ preventScroll: true });
    }
    await release(matched, 'center');
    flash(matched);
  }

  let issueRaf = 0;
  new MutationObserver(() => {
    if (!latestIssues.length) return;
    if (issueRaf) cancelAnimationFrame(issueRaf);
    issueRaf = requestAnimationFrame(() => highlightIssues(latestIssues));
  }).observe(document.body, { childList: true, subtree: true });

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (
      event.origin === ORIGIN &&
      data &&
      data.type === 'radikal:edit-issue' &&
      Array.isArray(data.path)
    ) {
      void editIssue(data.path);
      return;
    }
    if (event.origin === ORIGIN && data && data.type === 'radikal:edit-page-field') {
      void editPageField(String(data.field));
      return;
    }
    if (event.origin !== ORIGIN || !data || typeof data.index !== 'number') return;
    if (data.type === 'radikal:edit-section') void editSection(data.index);
    if (data.type === 'radikal:edit-field' && data.field) void editField(data.index, data.field);
  });

  /**
   * The text value of the control the editor focused (input, text area or rich-text editor), so
   * the preview can outline the exact element instead of just the whole section.
   */
  function focusedValue(target) {
    if (!(target instanceof Element)) return null;
    const editor = target.closest('[contenteditable="true"]');
    if (editor) return editor.textContent;
    if (target instanceof HTMLTextAreaElement) return target.value;
    if (target instanceof HTMLInputElement && (target.type === 'text' || !target.type)) {
      return target.value;
    }
    return null;
  }

  let lastFocusedKey = '';
  let suppressFocusEcho = false;
  document.addEventListener('focusin', (event) => {
    if (!activePreview || suppressFocusEcho) return;
    const index = sectionItems().items.findIndex((item) =>
      item.contains(/** @type {Node} */ (event.target)),
    );
    if (index === -1) return;
    const value = focusedValue(/** @type {Element} */ (event.target));
    const field = value && value.trim().length >= 2 ? { kind: 'text', value } : null;
    const key = index + ':' + (field ? field.value : '');
    if (key === lastFocusedKey) return;
    lastFocusedKey = key;
    activePreview.focus(index, field);
  });

  CMS.registerPreviewStyle('/admin/preview.css');
  /*
   * Decap looks a template up by the collection name for folder collections but by the FILE name
   * for file collections (e.g. "faq" in FAQs, "terms" in Terms & privacy), so both are registered.
   */
  const FILE_NAMES = ['settings', 'our-impact', 'faq', 'terms', 'privacy', 'contact'];
  Object.keys(PREVIEWS)
    .concat(FILE_NAMES)
    .forEach((name) => CMS.registerPreviewTemplate(name, LivePagePreview));
})();
