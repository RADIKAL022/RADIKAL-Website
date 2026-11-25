// @ts-check
/**
 * Visual editing for Decap CMS, in the spirit of a page builder:
 *
 * - The preview pane shows the REAL page (`/cms-preview`, rendered by the site's own components,
 *   header and footer included), updated as the editor types.
 * - Desktop / Mobile switch: the page is laid out at 1280 px (scaled to fit) or at phone width.
 * - Click any section in the preview to open its fields in the editor; clicking into a section's
 *   fields highlights it in the preview.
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

  const LivePagePreview = createClass({
    getInitialState() {
      return { device: 'desktop', width: 0, height: 0 };
    },

    componentDidMount() {
      const frameWindow = this.root.ownerDocument.defaultView;
      this.onMessage = (/** @type {MessageEvent} */ event) => {
        const data = event.data;
        if (event.origin !== ORIGIN || !data || data.type !== 'radikal:preview-ready') return;
        if (this.frame && event.source === this.frame.contentWindow) this.send();
      };
      frameWindow.addEventListener('message', this.onMessage);
      this.observer = new frameWindow.ResizeObserver(() => this.measure());
      this.observer.observe(this.root);
      this.measure();
      activePreview = this;
    },

    componentDidUpdate() {
      this.send();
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

    send() {
      const target = this.frame && this.frame.contentWindow;
      if (!target) return;
      const data = this.props.entry.get('data');
      const page = data ? data.toJS() : {};
      target.postMessage(
        {
          type: 'radikal:preview-data',
          page,
          assets: unsavedAssets(page, this.props.getAsset, {}),
        },
        ORIGIN,
      );
    },

    /** Highlights section `index` in the preview. */
    focus(index) {
      const target = this.frame && this.frame.contentWindow;
      if (target) target.postMessage({ type: 'radikal:preview-focus', index }, ORIGIN);
    },

    render() {
      const phone = this.state.device === 'phone';
      const pageWidth = phone ? PHONE_WIDTH : DESKTOP_WIDTH;
      const available = Math.max(this.state.width - (phone ? 32 : 0), 1);
      const scale = Math.min(1, available / pageWidth);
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
            [deviceButton('desktop', '🖥  Desktop'), deviceButton('phone', '📱  Mobile')],
          ),
          h('p', { key: 'hint', className: 'rk-hint' }, 'Click any part of the page to edit it'),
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
            src: '/cms-preview',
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

  function openSection(index) {
    let { control, items } = sectionItems();
    if (!control) return;
    // The whole list may be collapsed: expand it first.
    if (
      items.length === 0 ||
      !items[index] ||
      !(/** @type {HTMLElement} */ (items[index]).offsetParent)
    ) {
      const expand = control.querySelector('button[aria-label="Expand"]');
      if (expand) /** @type {HTMLElement} */ (expand).click();
      items = sectionItems().items;
    }
    const item = /** @type {HTMLElement | undefined} */ (items[index]);
    if (!item) return;
    if (!isOpen(item)) {
      const toggle = item.querySelector('[class*="-StyledListItemTopBar"] button');
      if (toggle) /** @type {HTMLElement} */ (toggle).click();
    }
    window.setTimeout(() => {
      item.scrollIntoView({ behavior: 'smooth', block: 'start' });
      item.classList.remove('rk-flash');
      void item.offsetWidth; // restart the highlight animation
      item.classList.add('rk-flash');
    }, 60);
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (event.origin !== ORIGIN || !data || data.type !== 'radikal:edit-section') return;
    if (typeof data.index === 'number') openSection(data.index);
  });

  let lastFocused = -1;
  document.addEventListener('focusin', (event) => {
    if (!activePreview) return;
    const index = sectionItems().items.findIndex((item) =>
      item.contains(/** @type {Node} */ (event.target)),
    );
    if (index !== -1 && index !== lastFocused) {
      lastFocused = index;
      activePreview.focus(index);
    }
  });

  CMS.registerPreviewStyle('/admin/preview.css');
  CMS.registerPreviewTemplate('pages', LivePagePreview);
})();
