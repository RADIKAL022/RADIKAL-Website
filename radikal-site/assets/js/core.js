/* =====================================================================
   RADIKAL — shared behaviour core (identical in all three templates)
   ---------------------------------------------------------------------
   Vanilla JS, no dependencies, works from file:// and any static server.
   Each template's script.js sets RK.cfg (markup renderers + palette)
   and then calls RK.boot(). Everything here is presentation-agnostic:
   it binds behaviour to data-* hooks and lets the template own the look.
   ===================================================================== */
(function () {
  'use strict';
  var RK = (window.RK = window.RK || {});
  var D = RK.data;
  var doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  RK.$ = $; RK.$$ = $$;

  /* ---------------- utilities ---------------- */
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  RK.reduceMotion = function () { return mqReduce.matches; };
  RK.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  RK.money = function (n) { return n == null ? 'TBC' : '$' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0); };
  RK.money2 = function (n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); };
  RK.root = (doc.body && doc.body.getAttribute('data-root')) || './';
  RK.url = function (p) { return /^(https?:|mailto:|tel:|#)/.test(p) ? p : RK.root + p; };
  RK.img = function (name) { name = String(name || ''); if (/^(data:|https?:|blob:)/.test(name)) return name; return RK.root + 'assets/img/' + name + (/\.(jpe?g|png|webp|svg|gif)$/i.test(name) ? '' : '.jpg'); };
  RK.caption = function (name) { return (D.photos && D.photos[name]) || ''; };
  RK.params = new URLSearchParams(location.search);
  RK.product = function (id) { return D.products.find(function (p) { return p.id === id; }); };
  RK.brand = function (id) { var b = D.brands.find(function (x) { return x.id === id; }); return b ? b.label : ''; };
  RK.category = function (id) { var c = D.categories.find(function (x) { return x.id === id; }); return c ? c.label : ''; };
  RK.fmtDate = function (iso) {
    try { return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); } catch (e) { return iso; }
  };
  // readable text colour for a coloured tile (WCAG relative luminance)
  RK.onColor = function (hex) {
    var c = hex.replace('#', ''); var rgb = [0, 2, 4].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    var L = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    return (1.05 / (L + 0.05)) >= 4.5 ? '#FFFFFF' : '#1F140C';
  };
  RK.emit = function (name, detail) { doc.dispatchEvent(new CustomEvent('rk:' + name, { detail: detail })); };
  RK.on = function (name, fn) { doc.addEventListener('rk:' + name, function (e) { fn(e.detail); }); };
  RK.cfg = RK.cfg || {};

  /* ---------------- persistent storage (per template) ---------------- */
  var NS = 'radikal:' + (doc.documentElement.getAttribute('data-template') || 'tpl') + ':';
  RK.store = {
    get: function (k, fb) { try { var v = localStorage.getItem(NS + k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } },
    set: function (k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
    del: function (k) { try { localStorage.removeItem(NS + k); } catch (e) {} },
  };

  /* ---------------- icons (stroke icons, currentColor) ---------------- */
  var ICONS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    bag: '<path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>',
    arrow: '<path d="M4 12h15m-5-6 6 6-6 6"/>',
    arrowLeft: '<path d="M20 12H5m5-6-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    home: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19 13 11"/>',
    box: '<path d="M4 8 12 4l8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10C19.5 15.4 12 20 12 20z"/>',
    pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="m14 7 3 3"/>',
    news: '<path d="M5 5h11v14H6a1 1 0 0 1-1-1z"/><path d="M16 9h3v9a1 1 0 0 1-1 1h-2M8 9h5M8 12h5M8 15h3"/>',
    sprout: '<path d="M12 20v-8"/><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 10c0-3 2.5-5 6-5 0 3.5-2.5 5-6 5z"/>',
    mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3.5"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="1"/><path d="m4 6.5 8 6 8-6"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17.5h2"/>',
    instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>',
    facebook: '<path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.5L17 11h-3V9a.5.5 0 0 1 .5-.5z"/>',
    linkedin: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 10.5V16M8 7.8v.2M11.5 16v-5.5M11.5 13c0-2 4.5-3 4.5 0v3"/>',
    equity: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 19c.8-3 2.7-4.5 5-4.5s4.2 1.5 5 4.5M11 19c.8-3 2.7-4.5 5-4.5s4.2 1.5 5 4.5"/>',
    growth: '<path d="M4 19h16M7 16v-3M11 16v-6M15 16V8M19 16V5"/>',
    cycle: '<path d="M19 9a7.5 7.5 0 0 0-13.5-1.5M5 15a7.5 7.5 0 0 0 13.5 1.5"/><path d="M5 4v4h4M19 20v-4h-4"/>',
    root: '<path d="M12 3v9M12 12c-3 0-5 2-6 5M12 12c3 0 5 2 6 5M12 12v8M9 16l-2 4M15 16l2 4"/>',
    chain: '<rect x="3" y="9" width="9" height="6" rx="3"/><rect x="12" y="9" width="9" height="6" rx="3"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.3 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.3-3.5-8.5s1-6 3.5-8.5z"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    quote: '<path d="M10 7H6.5A1.5 1.5 0 0 0 5 8.5V12h4v5H5M19 7h-3.5A1.5 1.5 0 0 0 14 8.5V12h4v5h-4"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  };
  RK.icon = function (name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  };

  /* ---------------- product illustrations (drawn packaging, no photography yet) ---------------- */
  // Palettes come from RK.cfg.artPalettes (template-specific). Each: { bg, body, band, ink, leaf, lid }
  RK.art = function (p, opt) {
    opt = opt || {};
    var pals = RK.cfg.artPalettes || [{ bg: '#efe4d3', body: '#7a4a2f', band: '#e8d6b5', ink: '#3b2418', leaf: '#6f7d4c', lid: '#3b2418' }];
    var c = pals[(p.art && p.art.tone || 0) % pals.length];
    var shape = (p.art && p.art.shape) || 'jar';
    var label = RK.esc((p.label || p.name).toUpperCase());
    var zoom = opt.zoom ? ' transform="translate(-200 -260) scale(2)"' : '';
    var bg = opt.bg || c.bg;
    var t = '<text x="200" y="{y}" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="{s}" letter-spacing="{ls}" fill="' + c.ink + '" font-weight="{w}">{txt}</text>';
    var txt = function (y, s, ls, w, v) { return t.replace('{y}', y).replace('{s}', s).replace('{ls}', ls).replace('{w}', w).replace('{txt}', v); };
    var g = '';
    var shadow = '<ellipse cx="200" cy="{y}" rx="{rx}" ry="12" fill="' + c.ink + '" opacity=".12"/>';
    var sh = function (y, rx) { return shadow.replace('{y}', y).replace('{rx}', rx); };
    if (shape === 'bar') {
      g = '<path d="M95 330c40-120 130-170 230-190-60 40-120 110-150 200z" fill="' + c.leaf + '" opacity=".85"/>' + sh(372, 130) +
        '<rect x="90" y="250" width="220" height="118" rx="26" fill="' + c.body + '"/><rect x="90" y="250" width="220" height="30" rx="15" fill="#fff" opacity=".12"/>' +
        '<rect x="150" y="246" width="100" height="126" fill="' + c.band + '"/>' + txt(300, 13, 3, 600, 'RADIKAL') + txt(322, 10, 1.5, 400, label);
    } else if (shape === 'jar') {
      g = sh(378, 110) + '<rect x="118" y="196" width="164" height="44" rx="10" fill="' + c.lid + '"/><rect x="104" y="236" width="192" height="140" rx="26" fill="' + c.body + '"/>' +
        '<rect x="104" y="284" width="192" height="62" fill="' + c.band + '"/>' + txt(312, 14, 3, 600, 'RADIKAL') + txt(334, 10, 1.5, 400, label) +
        '<rect x="118" y="198" width="164" height="12" rx="6" fill="#fff" opacity=".15"/>';
    } else if (shape === 'pouch') {
      g = sh(398, 112) + '<path d="M118 150h164l10 230c0 10-6 16-16 16H124c-10 0-16-6-16-16z" fill="' + c.body + '"/>' +
        '<path d="M118 150h164v20H118z" fill="' + c.ink + '" opacity=".18"/><circle cx="200" cy="280" r="58" fill="' + c.band + '"/>' +
        txt(276, 13, 3, 600, 'RADIKAL') + txt(296, 9, 1.2, 400, label) + '<path d="M130 160h140" stroke="' + c.band + '" stroke-width="2" stroke-dasharray="4 5"/>';
    } else if (shape === 'bottle') {
      g = sh(392, 80) + '<rect x="186" y="106" width="28" height="44" rx="12" fill="' + c.lid + '"/><rect x="178" y="146" width="44" height="34" rx="4" fill="' + c.lid + '"/>' +
        '<path d="M150 200c0-14 12-24 26-24h48c14 0 26 10 26 24v176c0 8-6 14-14 14H164c-8 0-14-6-14-14z" fill="' + c.body + '"/>' +
        '<rect x="150" y="262" width="100" height="74" fill="' + c.band + '"/>' + txt(292, 12, 2.5, 600, 'RADIKAL') + txt(314, 9, 1.2, 400, label);
    } else if (shape === 'tube') {
      g = sh(396, 70) + '<path d="M150 130h100l-8 210H158z" fill="' + c.body + '"/><rect x="146" y="120" width="108" height="16" rx="3" fill="' + c.ink + '" opacity=".25"/>' +
        '<rect x="160" y="338" width="80" height="56" rx="8" fill="' + c.lid + '"/><rect x="156" y="210" width="88" height="70" fill="' + c.band + '"/>' + txt(240, 11, 2, 600, 'RADIKAL') + txt(260, 9, 1, 400, label);
    } else if (shape === 'tin') {
      g = sh(352, 120) + '<rect x="90" y="250" width="220" height="96" rx="20" fill="' + c.body + '"/><rect x="84" y="222" width="232" height="50" rx="22" fill="' + c.lid + '"/>' +
        '<ellipse cx="200" cy="300" rx="70" ry="26" fill="' + c.band + '"/>' + txt(298, 12, 3, 600, 'RADIKAL') + txt(316, 9, 1, 400, label);
    } else if (shape === 'candle') {
      g = sh(382, 96) + '<path d="M200 150c10 14 12 26 0 38-12-12-10-24 0-38z" fill="#e7a63c"/><path d="M200 190v22" stroke="' + c.ink + '" stroke-width="3"/>' +
        '<rect x="116" y="206" width="168" height="172" rx="18" fill="' + c.body + '"/><rect x="116" y="206" width="168" height="26" rx="13" fill="#fff" opacity=".16"/>' +
        '<rect x="116" y="272" width="168" height="62" fill="' + c.band + '"/>' + txt(300, 13, 3, 600, 'RADIKAL') + txt(320, 9, 1.2, 400, label);
    } else if (shape === 'clutch') {
      var w1 = (opt.weave && opt.weave[0]) || '#f4efe6', w2 = (opt.weave && opt.weave[1]) || '#2f5d8a';
      var stripes = '';
      for (var i = 0; i < 11; i++) stripes += '<rect x="' + (86 + i * 21) + '" y="210" width="10" height="160" fill="' + w2 + '" opacity=".85"/>';
      for (var j = 0; j < 7; j++) stripes += '<rect x="80" y="' + (222 + j * 22) + '" width="240" height="6" fill="' + w1 + '" opacity=".6"/>';
      g = sh(386, 140) + '<rect x="80" y="200" width="240" height="176" rx="20" fill="' + w1 + '"/>' + stripes +
        '<path d="M80 216c0-10 8-16 18-16h204c10 0 18 6 18 16l-120 74z" fill="' + w1 + '" stroke="' + w2 + '" stroke-width="3"/><circle cx="200" cy="286" r="11" fill="' + w2 + '"/>';
    }
    return '<svg class="art" viewBox="0 0 400 500" role="img" aria-label="' + RK.esc(opt.alt || (p.name + ' — packaging illustration (product photography pending)')) + '" preserveAspectRatio="xMidYMid slice">' +
      '<rect width="400" height="500" fill="' + bg + '"/><g' + zoom + '>' + g + '</g></svg>';
  };
  RK.bagArt = function (tierId, opt) {
    var tier = D.plans.tiers.find(function (t) { return t.id === tierId; }) || D.plans.tiers[0];
    opt = opt || {};
    return RK.art({ name: tier.name + ' Bag', label: tier.name, art: { shape: 'clutch', tone: opt.tone || 0 } }, { weave: tier.colors, bg: opt.bg, alt: tier.name + ' bag — ' + tier.clutch + ' (illustration; bag photography pending)' });
  };

  /* ---------------- toast (live region) ---------------- */
  var toastEl, toastTimer;
  RK.toast = function (msg, opts) {
    opts = opts || {};
    if (!toastEl) {
      toastEl = doc.createElement('div');
      toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
      doc.body.appendChild(toastEl);
    }
    toastEl.innerHTML = '<p>' + msg + '</p>' + (opts.action ? ' <a class="toast__action" href="' + opts.action.href + '">' + opts.action.label + '</a>' : '');
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, opts.duration || 4200);
  };

  /* ---------------- cart ---------------- */
  var cents = function (n) { return Math.round(n * 100); };
  RK.cart = {
    items: function () { return RK.store.get('cart', []); },
    save: function (items) { RK.store.set('cart', items); RK.emit('cart', items); },
    add: function (item) {
      var items = this.items();
      var key = item.key || item.type + ':' + item.id;
      if (item.type === 'subscription') { // one subscription per order
        items = items.filter(function (i) { return i.type !== 'subscription'; });
        items.push(Object.assign({}, item, { key: key, qty: 1 }));
      } else {
        var ex = items.find(function (i) { return i.key === key; });
        if (ex) ex.qty = Math.min(99, ex.qty + (item.qty || 1));
        else items.push(Object.assign({}, item, { key: key, qty: Math.max(1, Math.min(99, item.qty || 1)) }));
      }
      this.save(items);
    },
    setQty: function (key, q) {
      q = parseInt(q, 10);
      var items = this.items();
      if (!q || q < 1) items = items.filter(function (i) { return i.key !== key; });
      else items.forEach(function (i) { if (i.key === key) i.qty = i.type === 'subscription' ? 1 : Math.min(99, q); });
      this.save(items);
    },
    remove: function (key) { this.save(this.items().filter(function (i) { return i.key !== key; })); },
    clear: function () { this.save([]); },
    count: function () { return this.items().reduce(function (n, i) { return n + i.qty; }, 0); },
    subtotal: function () { return this.items().reduce(function (s, i) { return s + cents(i.price) * i.qty; }, 0) / 100; },
  };
  RK.addProduct = function (id, qty) {
    var p = RK.product(id);
    if (!p) return;
    RK.cart.add({ type: 'product', id: p.id, name: p.name, price: p.price, qty: qty || 1, sample: !!p.sample, meta: RK.category(p.category) + ' · ' + RK.brand(p.brand) });
    RK.toast('<strong>' + RK.esc(p.name) + '</strong> added to your cart.', { action: { href: RK.url('pages/cart.html'), label: 'View cart' } });
    RK.drawer.open();
  };
  RK.addSubscription = function (tierId, months) {
    var tier = D.plans.tiers.find(function (t) { return t.id === tierId; });
    var term = D.plans.terms.find(function (t) { return t.months === Number(months); });
    if (!tier || !term) return;
    if (!tier.prices) {
      var list = RK.store.get('interest', []);
      if (list.indexOf(tier.id + '-' + term.months) < 0) list.push(tier.id + '-' + term.months);
      RK.store.set('interest', list);
      RK.toast('Interest noted for the <strong>' + tier.name + ' ' + term.label + '</strong>. Pricing is still to be confirmed — this prototype stores the choice on this device only.');
      return;
    }
    var price = tier.prices[term.months];
    RK.cart.add({ type: 'subscription', id: tier.id + '-' + term.months, name: tier.name + ' Bag — ' + term.label, price: price, qty: 1,
      meta: RK.money(price) + '/month, billed monthly · ' + term.commitment + ' · A new bag ' + D.plans.cadence });
    RK.toast('<strong>' + tier.name + ' Bag, ' + term.label + '</strong> added. Example pricing — pending confirmation.', { action: { href: RK.url('pages/cart.html'), label: 'View cart' } });
    RK.drawer.open();
  };
  function syncCount() {
    var n = RK.cart.count();
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; el.classList.toggle('is-empty', n === 0); });
    $$('[data-cart-label]').forEach(function (el) { el.setAttribute('aria-label', 'Cart, ' + n + (n === 1 ? ' item' : ' items')); });
  }

  /* ---------------- cart line markup (shared by drawer + cart page) ---------------- */
  RK.lineThumb = function (i) {
    if (i.type === 'subscription') return RK.bagArt(i.id.split('-')[0], { bg: (RK.cfg.artPalettes || [{}])[0].bg });
    var p = RK.product(i.id); return p ? RK.art(p) : '';
  };
  RK.lineHref = function (i) { return i.type === 'subscription' ? RK.url('pages/the-bag.html#subscribe') : RK.url('pages/product.html?id=' + encodeURIComponent(i.id)); };
  function lineHTML(i, compact) {
    var sub = i.type === 'subscription';
    var qty = sub ? '<p class="cart-line__fixed">Qty 1</p>' :
      '<div class="qty" role="group" aria-label="Quantity for ' + RK.esc(i.name) + '">' +
      '<button type="button" class="qty__btn" data-qty-step="-1" data-key="' + RK.esc(i.key) + '" aria-label="Decrease quantity">' + RK.icon('minus') + '</button>' +
      '<input class="qty__input" type="number" inputmode="numeric" min="1" max="99" value="' + i.qty + '" data-qty-input data-key="' + RK.esc(i.key) + '" aria-label="Quantity">' +
      '<button type="button" class="qty__btn" data-qty-step="1" data-key="' + RK.esc(i.key) + '" aria-label="Increase quantity">' + RK.icon('plus') + '</button></div>';
    return '<li class="cart-line' + (compact ? ' cart-line--compact' : '') + '">' +
      '<a class="cart-line__media" href="' + RK.lineHref(i) + '" tabindex="-1" aria-hidden="true">' + RK.lineThumb(i) + '</a>' +
      '<div class="cart-line__info"><a class="cart-line__name" href="' + RK.lineHref(i) + '">' + RK.esc(i.name) + '</a>' +
      '<p class="cart-line__meta">' + RK.esc(i.meta || '') + (i.sample ? ' · Sample listing' : '') + '</p>' +
      '<p class="cart-line__unit">' + (sub ? RK.money2(i.price) + '/month' : RK.money2(i.price) + ' each') + '</p></div>' +
      qty + '<p class="cart-line__total">' + RK.money2(i.price * i.qty) + '</p>' +
      '<button type="button" class="cart-line__remove" data-remove="' + RK.esc(i.key) + '">' + RK.icon('trash') + '<span>Remove</span></button></li>';
  }
  RK.lineHTML = lineHTML;

  /* ---------------- cart drawer ---------------- */
  RK.drawer = {
    el: null,
    build: function () {
      if (this.el || doc.body.hasAttribute('data-no-drawer')) return;
      var el = doc.createElement('div');
      el.className = 'cart-drawer'; el.setAttribute('data-cart-drawer', ''); el.hidden = true;
      el.innerHTML = '<div class="cart-drawer__scrim" data-drawer-close></div>' +
        '<aside class="cart-drawer__panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" tabindex="-1">' +
        '<header class="cart-drawer__head"><h2 id="drawer-title">Your Cart</h2><button type="button" class="icon-btn" data-drawer-close aria-label="Close cart">' + RK.icon('close') + '</button></header>' +
        '<ul class="cart-drawer__lines" data-drawer-lines></ul>' +
        '<div class="cart-drawer__empty" data-drawer-empty><p>Your cart is empty.</p><a class="btn" href="' + RK.url('pages/shop.html') + '">Shop RADIKAL</a></div>' +
        '<footer class="cart-drawer__foot" data-drawer-foot><p class="cart-drawer__sub"><span>Subtotal</span><strong data-drawer-subtotal></strong></p>' +
        '<p class="cart-drawer__note">Shipping and taxes calculated at checkout. Demo cart — no order is placed.</p>' +
        '<a class="btn btn--solid" href="' + RK.url('pages/cart.html') + '">View cart &amp; checkout</a></footer></aside>';
      doc.body.appendChild(el);
      this.el = el;
      var self = this;
      el.addEventListener('click', function (e) { if (e.target.closest('[data-drawer-close]')) self.close(); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Escape') self.close(); trapTab(e, $('.cart-drawer__panel', el)); });
      this.render();
      RK.on('cart', function () { self.render(); });
    },
    render: function () {
      if (!this.el) return;
      var items = RK.cart.items();
      $('[data-drawer-lines]', this.el).innerHTML = items.map(function (i) { return lineHTML(i, true); }).join('');
      $('[data-drawer-empty]', this.el).hidden = items.length > 0;
      $('[data-drawer-foot]', this.el).hidden = items.length === 0;
      $('[data-drawer-subtotal]', this.el).textContent = RK.money2(RK.cart.subtotal());
    },
    open: function () {
      if (!this.el) return;
      this.lastFocus = doc.activeElement;
      this.el.hidden = false;
      lockScroll(true);
      var el = this.el;
      requestAnimationFrame(function () { el.classList.add('is-open'); $('.cart-drawer__panel', el).focus(); });
    },
    close: function () {
      if (!this.el || this.el.hidden) return;
      var el = this.el; el.classList.remove('is-open'); lockScroll(false);
      setTimeout(function () { el.hidden = true; }, RK.reduceMotion() ? 0 : 420);
      if (this.lastFocus && this.lastFocus.focus) this.lastFocus.focus();
    },
  };
  var scrollLocks = 0;
  function lockScroll(on) {
    scrollLocks = Math.max(0, scrollLocks + (on ? 1 : -1));
    doc.documentElement.classList.toggle('is-locked', scrollLocks > 0);
  }
  RK.lockScroll = lockScroll;
  function trapTab(e, container) {
    if (e.key !== 'Tab' || !container) return;
    var f = $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])', container).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  RK.trapTab = trapTab;

  /* global delegated clicks: add-to-cart, qty, remove, subscriptions, pending links */
  doc.addEventListener('click', function (e) {
    var t = e.target.closest('[data-add]');
    if (t) { e.preventDefault(); var q = t.getAttribute('data-qty-from'); RK.addProduct(t.getAttribute('data-add'), q ? parseInt(($(q) || {}).value, 10) || 1 : 1); return; }
    t = e.target.closest('[data-subscribe]');
    if (t) { e.preventDefault(); RK.addSubscription(t.getAttribute('data-tier') || RK.sub.tier, t.getAttribute('data-months')); return; }
    t = e.target.closest('[data-qty-step]');
    if (t) {
      var key = t.getAttribute('data-key'); var it = RK.cart.items().find(function (i) { return i.key === key; });
      if (it) RK.cart.setQty(key, it.qty + parseInt(t.getAttribute('data-qty-step'), 10));
      var again = $('[data-qty-step="' + t.getAttribute('data-qty-step') + '"][data-key="' + CSS.escape(key) + '"]');
      if (again) again.focus();
      return;
    }
    t = e.target.closest('[data-remove]');
    if (t) { var nm = (RK.cart.items().find(function (i) { return i.key === t.getAttribute('data-remove'); }) || {}).name; RK.cart.remove(t.getAttribute('data-remove')); RK.toast(RK.esc(nm || 'Item') + ' removed from your cart.'); return; }
    t = e.target.closest('[data-pending]');
    if (t) { e.preventDefault(); RK.toast(t.getAttribute('data-pending')); return; }
    t = e.target.closest('[data-cart-open]');
    if (t && RK.drawer.el) { e.preventDefault(); RK.drawer.open(); }
  });
  doc.addEventListener('change', function (e) {
    var t = e.target.closest('[data-qty-input]');
    if (t) RK.cart.setQty(t.getAttribute('data-key'), t.value);
  });

  /* ---------------- section-title colours: warm palette, no colour repeated on a page ---------------- */
  RK.TITLE_COLORS = ['#445D4A']; // brand colours; orange and amber darkened one step so 40px titles keep 3:1 on tan
  RK.BLACK_TITLES = /^(Mission,? Vision (&|and) Values|Our History)$/i; // black on request
  RK.titleColors = function () {
    $$('main .section-title').forEach(function (el) {
      if (el.closest('.section--cocoa')) return;
      el.style.setProperty('--tc', RK.BLACK_TITLES.test(el.textContent.replace(/\s+/g, ' ').trim()) ? '#000' : RK.TITLE_COLORS[0]);
    });
  };

  /* ---------------- scroll reveal: fade, from closest side (or centre), quart easing ---------------- */
  RK.reveal = {
    io: null,
    /* Tag every image and text block so ALL of them animate in (client edit: "animate all images and text blocks"). */
    autotag: function (root) {
      var scopes = root ? [root] : $$('main, .site-footer');
      var SEL = 'h1,h2,h3,p,ul,ol,dl,figure,form,blockquote,table,img,.carousel,.ig,.faq-list';
      var SKIP = '[data-parallax-layer], .carousel__track, .mega, .dropdown, .mobile-menu, .cart-drawer, .toast, .cookie, [hidden], .sr-only, .gallery, .cart-line, .qty, .thumb, .site-footer .socials, .tabs, .pillar__photo, .ig-tile, .acc__panel, .faq__a, .m-sub';
      scopes.forEach(function (sc) {
        $$(SEL, sc).forEach(function (el) {
          if (el.hasAttribute('data-reveal') || el.closest('[data-reveal]') || el.closest(SKIP)) return;
          el.setAttribute('data-reveal', '');
        });
        // cascade siblings a little (heading, then text, then picture)
        $$('[data-reveal]', sc).forEach(function (el) {
          if (el.style.transitionDelay || el.hasAttribute('data-reveal-set')) return;
          var i = 0, s = el.previousElementSibling;
          while (s && i < 4) { if (s.hasAttribute('data-reveal')) i++; s = s.previousElementSibling; }
          if (i) el.style.transitionDelay = i * 80 + 'ms';
        });
      });
    },
    init: function (root) {
      this.autotag(root);
      var els = $$('[data-reveal]', root).filter(function (el) { return !el.classList.contains('is-in') && !el.hasAttribute('data-reveal-set'); });
      if (!els.length) return;
      if (RK.reduceMotion() || !('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('is-in'); }); return; }
      var vw = window.innerWidth;
      els.forEach(function (el) {
        el.setAttribute('data-reveal-set', '');
        if (!el.getAttribute('data-reveal')) {
          var r = el.getBoundingClientRect();
          var cx = r.left + r.width / 2;
          var centred = getComputedStyle(el).textAlign === 'center' || Math.abs(cx - vw / 2) < vw * 0.1 || r.width > vw * 0.8;
          el.setAttribute('data-reveal', centred ? 'center' : cx < vw / 2 ? 'left' : 'right');
        }
      });
      // stagger siblings inside a group
      $$('[data-reveal-group]', root).forEach(function (g) {
        $$('[data-reveal]', g).forEach(function (el, i) { if (!el.style.transitionDelay) el.style.transitionDelay = Math.min(i, 6) * (RK.cfg.stagger || 90) + 'ms'; });
      });
      if (!this.io) {
        this.io = new IntersectionObserver(function (entries, obs) {
          entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); } });
        }, { rootMargin: '0px 0px -4% 0px', threshold: 0.05 });
        // Content flush against the very bottom of the page can never cross the observer line, so reveal whatever is on screen once the bottom is reached.
        var settle = function () {
          if (window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 4) return;
          $$('[data-reveal]:not(.is-in)').forEach(function (el) { var r = el.getBoundingClientRect(); if (r.height && r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in'); });
        };
        window.addEventListener('scroll', settle, { passive: true });
        window.addEventListener('resize', settle);
      }
      var io = this.io;
      els.forEach(function (el) {
        var t = el.getBoundingClientRect().top + window.scrollY;
        if (t < window.innerHeight * 1.05) { setTimeout(function () { el.classList.add('is-in'); }, 60); return; } // first screen: always show
        io.observe(el);
      });
    },
  };

  /* ---------------- parallax for sections with image backgrounds ---------------- */
  RK.parallax = {
    init: function () {
      var els = $$('[data-parallax]');
      if (!els.length || RK.reduceMotion()) return;
      var ticking = false;
      var update = function () {
        var vh = window.innerHeight;
        els.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) return;
          var speed = parseFloat(el.getAttribute('data-parallax')) || 0.18;
          var shift = (r.top + r.height / 2 - vh / 2) * -speed;
          var layer = $('[data-parallax-layer]', el) || el.firstElementChild;
          if (layer) layer.style.transform = 'translate3d(0,' + shift.toFixed(1) + 'px,0)';
        });
        ticking = false;
      };
      window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      window.addEventListener('resize', update);
      update();
    },
  };

  /* ---------------- carousel (auto-rotating, pausable, swipeable, accessible) ---------------- */
  RK.carousel = function (root) {
    if (root.__carousel) return root.__carousel;
    var track = $('[data-track]', root);
    var viewport = $('[data-viewport]', root) || track.parentElement;
    var slides = $$('[data-slide]', root);
    var prev = $('[data-prev]', root), next = $('[data-next]', root), dotsBox = $('[data-dots]', root), playBtn = $('[data-play]', root);
    var status = $('[data-status]', root);
    var delay = parseInt(root.getAttribute('data-autoplay'), 10) || 6500;
    var index = 0, timer = null, userPaused = RK.reduceMotion(), hoverPaused = false;
    root.setAttribute('role', 'region'); root.setAttribute('aria-roledescription', 'carousel');
    slides.forEach(function (s, i) { s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', (i + 1) + ' of ' + slides.length); });
    function perView() {
      if (!slides.length) return 1;
      var w = slides[0].getBoundingClientRect().width;
      return Math.max(1, Math.round(viewport.getBoundingClientRect().width / Math.max(1, w)));
    }
    function maxIndex() { return Math.max(0, slides.length - perView()); }
    function go(i, fromUser) {
      var m = maxIndex();
      index = i > m ? 0 : i < 0 ? m : i;
      var offset = slides[index] ? slides[index].offsetLeft - slides[0].offsetLeft : 0;
      track.style.transform = 'translate3d(' + -offset + 'px,0,0)';
      var pv = perView();
      slides.forEach(function (s, k) {
        var vis = k >= index && k < index + pv;
        s.classList.toggle('is-active', vis);
        if (vis) s.removeAttribute('inert'); else s.setAttribute('inert', '');
        s.setAttribute('aria-hidden', vis ? 'false' : 'true');
      });
      if (dotsBox) $$('button', dotsBox).forEach(function (d, k) { d.setAttribute('aria-current', k === index ? 'true' : 'false'); });
      if (status) status.textContent = (index + 1) + ' / ' + (m + 1);
      if (fromUser) restart();
    }
    function buildDots() {
      if (!dotsBox) return;
      var m = maxIndex();
      dotsBox.innerHTML = '';
      for (var k = 0; k <= m; k++) {
        var b = doc.createElement('button'); b.type = 'button'; b.className = 'dot';
        b.setAttribute('aria-label', 'Show slide ' + (k + 1)); b.setAttribute('data-go', k);
        dotsBox.appendChild(b);
      }
    }
    function playing() { return !userPaused && !hoverPaused; }
    function restart() {
      clearInterval(timer);
      viewport.setAttribute('aria-live', playing() ? 'off' : 'polite');
      if (playing() && slides.length > 1) timer = setInterval(function () { go(index + 1); }, delay);
    }
    function setPlayUI() {
      if (!playBtn) return;
      playBtn.innerHTML = userPaused ? RK.icon('play') : RK.icon('pause');
      playBtn.setAttribute('aria-label', userPaused ? 'Play automatic rotation' : 'Pause automatic rotation');
    }
    if (prev) prev.addEventListener('click', function () { go(index - 1, true); });
    if (next) next.addEventListener('click', function () { go(index + 1, true); });
    if (dotsBox) dotsBox.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) go(parseInt(b.getAttribute('data-go'), 10), true); });
    if (playBtn) playBtn.addEventListener('click', function () { userPaused = !userPaused; setPlayUI(); restart(); });
    root.addEventListener('mouseenter', function () { hoverPaused = true; restart(); });
    root.addEventListener('mouseleave', function () { hoverPaused = false; restart(); });
    root.addEventListener('focusin', function () { hoverPaused = true; restart(); });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { hoverPaused = false; restart(); } });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(index + 1, true); } else if (e.key === 'ArrowLeft') { go(index - 1, true); }
    });
    var sx = null, sy = null;
    viewport.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; }, { passive: true });
    viewport.addEventListener('pointerup', function (e) {
      if (sx == null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1), true);
    });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) clearInterval(timer); else restart(); });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { buildDots(); go(Math.min(index, maxIndex())); }, 150); });
    buildDots(); setPlayUI(); go(0); restart();
    root.__carousel = { go: go, get index() { return index; } };
    return root.__carousel;
  };

  /* ---------------- accordion (also used for mobile sub-menus) ---------------- */
  RK.accordion = function (root) {
    $$('[data-acc-trigger]', root).forEach(function (btn) {
      if (btn.__acc) return; btn.__acc = true;
      var panel = doc.getElementById(btn.getAttribute('aria-controls'));
      var item = btn.closest('[data-acc-item]') || btn.parentElement;
      var set = function (open) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        item.classList.toggle('is-open', open);
        if (panel) panel.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (panel) { if (open) panel.removeAttribute('inert'); else panel.setAttribute('inert', ''); }
      };
      set(btn.getAttribute('aria-expanded') === 'true');
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') !== 'true';
        if (root.hasAttribute('data-acc-single') && open) $$('[data-acc-trigger][aria-expanded="true"]', root).forEach(function (o) { if (o !== btn) o.click(); });
        set(open);
      });
    });
  };

  /* ---------------- tabs ---------------- */
  RK.tabs = function (root) {
    var tabs = $$('[role="tab"]', root);
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        var p = doc.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
      if (root.hasAttribute('data-tabs-hash')) history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      });
    });
    var initial = location.hash && tabs.find(function (t) { return '#' + t.getAttribute('aria-controls') === location.hash; });
    select(initial || tabs.find(function (t) { return t.getAttribute('aria-selected') === 'true'; }) || tabs[0]);
    RK.tabs.select = select;
  };

  /* ---------------- forms: validation + honest demo submissions ---------------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function fieldError(input) {
    var v = (input.value || '').trim();
    var label = input.getAttribute('data-label') || 'This field';
    if (input.type === 'checkbox' && input.required && !input.checked) return 'Please tick this box to continue.';
    if (input.required && !v) return label + ' is required.';
    if (v && input.type === 'email' && !EMAIL.test(v)) return 'Enter an email address like name@example.com.';
    var min = parseInt(input.getAttribute('minlength') || input.getAttribute('data-minlength'), 10);
    if (v && min && v.length < min) return label + ' needs at least ' + min + ' characters.';
    var match = input.getAttribute('data-match');
    if (match && v !== (($(match) || {}).value || '')) return 'Passwords do not match.';
    return '';
  }
  function showError(input, msg) {
    var id = (input.id || input.name) + '-error';
    var err = doc.getElementById(id);
    if (!err) {
      err = doc.createElement('p'); err.className = 'field-error'; err.id = id;
      var host = input.closest('.field') || input.parentElement;
      host.appendChild(err);
    }
    err.textContent = msg; err.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    var db = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
    if (db.indexOf(id) < 0) { db.push(id); input.setAttribute('aria-describedby', db.join(' ')); }
    var f = input.closest('.field'); if (f) f.classList.toggle('has-error', !!msg);
  }
  var ACTIONS = {
    newsletter: function (form) { return 'Thank you! This is a prototype, so your address was not stored — sign-ups will connect to RADIKAL’s email platform at launch.'; },
    invest: function (form) { return 'Thank you. This is a design prototype, so nothing was charged or stored. Secure payments will connect to the payment platform at launch.'; },
    contact: function () { return 'Thanks for reaching out. Prototype only: the message was not sent. The form will connect to RADIKAL’s inbox at launch.'; },
    login: function (form) {
      var email = ($('[type=email]', form) || {}).value || '';
      RK.store.set('session', { email: email, name: email.split('@')[0], since: new Date().toISOString().slice(0, 10), demo: true });
      setTimeout(function () { location.href = RK.url('pages/account.html'); }, 900);
      return 'Demo sign-in — no password was checked and no real account exists. Opening your demo account…';
    },
    register: function (form) {
      var email = ($('[type=email]', form) || {}).value || '';
      var name = ($('[name=name]', form) || {}).value || email.split('@')[0];
      RK.store.set('session', { email: email, name: name, since: new Date().toISOString().slice(0, 10), demo: true });
      setTimeout(function () { location.href = RK.url('pages/account.html'); }, 900);
      return 'Demo account created on this device only — nothing was sent to a server. Opening your account…';
    },
    reset: function () { return 'Prototype: no email was sent. Password reset will be handled by the e-commerce platform at launch.'; },
    checkout: function (form) {
      // DESIGN DEMO: records a sample order on this device only. No payment is taken and nothing is sent or shipped.
      var items = RK.cart.items();
      if (!items.length) return 'Your cart is empty, so there is nothing to order.';
      var id = 'DEMO-' + String(Date.now()).slice(-6);
      var orders = RK.store.get('orders', []);
      orders.unshift({ id: id, date: new Date().toISOString().slice(0, 10), items: items, subtotal: RK.cart.subtotal(), email: ($('[name=email]', form) || {}).value || '', name: ($('[name=name]', form) || {}).value || '' });
      RK.store.set('orders', orders);
      RK.cart.clear();
      setTimeout(function () { location.href = RK.url('pages/order-confirmation.html?id=' + id); }, 800);
      return 'Demo order ' + id + ' created. No payment was taken. Opening your confirmation…';
    },
    details: function (form) {
      var s = RK.store.get('session', null); if (s) { s.name = ($('[name=name]', form) || {}).value || s.name; RK.store.set('session', s); }
      return 'Saved on this device (demo).';
    },
  };
  RK.forms = {
    init: function (root) {
      $$('form[data-validate]', root).forEach(function (form) {
        if (form.__v) return; form.__v = true;
        form.setAttribute('novalidate', '');
        var inputs = function () { return $$('input,select,textarea', form).filter(function (i) { return !i.disabled && i.type !== 'hidden' && i.type !== 'submit'; }); };
        inputs().forEach(function (i) {
          i.addEventListener('blur', function () { if (i.value || i.getAttribute('aria-invalid') === 'true') showError(i, fieldError(i)); });
          i.addEventListener('input', function () { if (i.getAttribute('aria-invalid') === 'true') showError(i, fieldError(i)); });
        });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var firstBad = null;
          inputs().forEach(function (i) { var m = fieldError(i); showError(i, m); if (m && !firstBad) firstBad = i; });
          var status = $('[data-form-status]', form);
          if (!status) { status = doc.createElement('p'); status.className = 'form-status'; status.setAttribute('data-form-status', ''); status.setAttribute('role', 'status'); form.appendChild(status); }
          if (firstBad) { firstBad.focus(); status.textContent = ''; status.className = 'form-status'; return; }
          var act = ACTIONS[form.getAttribute('data-action')];
          var msg = act ? act(form) : 'Submitted (prototype — nothing was sent).';
          status.innerHTML = RK.icon('check') + '<span>' + msg + '</span>';
          status.className = 'form-status is-success';
          if (!form.hasAttribute('data-keep')) form.reset();
        });
      });
    },
  };

  /* ---------------- navigation: mega-menu, dropdowns, mobile drawer, search ---------------- */
  RK.nav = {
    init: function () {
      var header = $('[data-header]');
      // active state
      var key = doc.body.getAttribute('data-nav');
      $$('[data-nav-key]').forEach(function (a) { if (a.getAttribute('data-nav-key') === key) { a.classList.add('is-active'); if (a.tagName === 'A') a.setAttribute('aria-current', 'page'); } });
      // scrolled state
      if (header) {
        var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
        window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
      }
      // desktop menus
      var items = $$('[data-menu-item]');
      var closeAll = function (except) {
        items.forEach(function (it) {
          if (it === except) return;
          var b = $('[data-menu-trigger]', it); if (b) b.setAttribute('aria-expanded', 'false');
          it.classList.remove('is-open');
        });
        if (header) header.classList.toggle('has-open-menu', !!except);
      };
      var hoverable = window.matchMedia('(hover: hover) and (pointer: fine)');
      items.forEach(function (it) {
        var btn = $('[data-menu-trigger]', it); var panel = btn && doc.getElementById(btn.getAttribute('aria-controls'));
        if (!btn || !panel) return;
        var open = function () { closeAll(it); btn.setAttribute('aria-expanded', 'true'); it.classList.add('is-open'); if (header) header.classList.add('has-open-menu'); };
        var close = function () { btn.setAttribute('aria-expanded', 'false'); it.classList.remove('is-open'); if (header) header.classList.remove('has-open-menu'); };
        btn.addEventListener('click', function () { btn.getAttribute('aria-expanded') === 'true' ? close() : open(); });
        var t;
        it.addEventListener('mouseenter', function () { if (!hoverable.matches) return; clearTimeout(t); t = setTimeout(open, 90); });
        it.addEventListener('mouseleave', function () { if (!hoverable.matches) return; clearTimeout(t); t = setTimeout(close, 160); });
        it.addEventListener('focusout', function (e) { if (!it.contains(e.relatedTarget)) close(); });
        it.addEventListener('keydown', function (e) { if (e.key === 'Escape' && it.classList.contains('is-open')) { close(); btn.focus(); } });
      });
      doc.addEventListener('click', function (e) { if (!e.target.closest('[data-menu-item]')) closeAll(); });

      // mobile drawer
      var drawer = $('[data-mobile-menu]');
      var openers = $$('[data-menu-open]');
      if (drawer) {
        var setOpen = function (on) {
          drawer.classList.toggle('is-open', on);
          openers.forEach(function (o) { o.setAttribute('aria-expanded', on ? 'true' : 'false'); });
          if (on) { drawer.hidden = false; drawer.removeAttribute('inert'); lockScroll(true); setTimeout(function () { var f = $('a,button', drawer); if (f) f.focus(); }, 60); }
          else { drawer.setAttribute('inert', ''); lockScroll(false); setTimeout(function () { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, 450); if (openers[0]) openers[0].focus(); }
        };
        drawer.hidden = true; drawer.setAttribute('inert', '');
        openers.forEach(function (o) { o.addEventListener('click', function () { setOpen(!drawer.classList.contains('is-open')); }); });
        $$('[data-menu-close]', drawer).forEach(function (c) { c.addEventListener('click', function () { setOpen(false); }); });
        drawer.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); trapTab(e, drawer); });
        drawer.addEventListener('click', function (e) { var a = e.target.closest('a[href*="#"]'); if (a && a.pathname === location.pathname) setOpen(false); });
        RK.accordion(drawer);
        window.addEventListener('resize', function () { if (window.innerWidth > 1080 && drawer.classList.contains('is-open')) setOpen(false); });
      }

      // search panel
      var sp = $('[data-search-panel]');
      if (sp) {
        var sOpen = function (on) {
          sp.hidden = !on; sp.classList.toggle('is-open', on);
          $$('[data-search-open]').forEach(function (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
          if (on) { var i = $('input', sp); if (i) setTimeout(function () { i.focus(); }, 30); }
        };
        $$('[data-search-open]').forEach(function (b) { b.addEventListener('click', function () { sOpen(sp.hidden); }); });
        $$('[data-search-close]', sp).forEach(function (b) { b.addEventListener('click', function () { sOpen(false); $('[data-search-open]').focus(); }); });
        sp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { sOpen(false); var o = $('[data-search-open]'); if (o) o.focus(); } });
      }

      // smooth anchors (respecting reduced motion), offset handled in CSS via scroll-margin-top
      doc.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        var target = doc.getElementById(a.getAttribute('href').slice(1));
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: RK.reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        history.replaceState(null, '', a.getAttribute('href'));
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    },
  };

  /* ---------------- external links → new window; pending socials ---------------- */
  RK.externalLinks = function (root) {
    $$('a[href^="http"]', root).forEach(function (a) {
      if (a.host === location.host && location.protocol !== 'file:') return;
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (!$('.sr-only', a)) a.insertAdjacentHTML('beforeend', '<span class="sr-only"> (opens in a new window)</span>');
    });
  };
  RK.socialLinks = function (cls) {
    return D.meta.social.map(function (s) {
      var inner = RK.icon(s.id) + '<span class="sr-only">' + s.label + '</span>';
      return s.url ? '<a class="' + (cls || 'social') + '" href="' + s.url + '">' + inner + '</a>'
        : '<a class="' + (cls || 'social') + '" href="#" data-pending="' + s.label + ' link pending — RADIKAL to confirm the account before launch.">' + inner + '</a>';
    }).join('');
  };
  RK.designerCredit = function () {
    var d = D.meta.designer;
    return d.linkedin ? '<a href="' + d.linkedin + '">' + d.name + '</a>' : '<a href="#" data-pending="EN Consulting’s LinkedIn URL is pending.">' + d.name + '</a>';
  };
  RK.contactLine = function () {
    var c = D.meta.contact;
    return [c.phone ? '<a href="tel:' + c.phone.replace(/[^+\d]/g, '') + '">' + c.phone + '</a>' : '<span>' + c.phoneNote + '</span>',
      c.email ? '<a href="mailto:' + c.email + '">' + c.email + '</a>' : '<span>' + c.emailNote + '</span>'].join('<span class="sep" aria-hidden="true"> | </span>');
  };

  /* ---------------- cookie consent (sitemap: "pop up w/ check box") ---------------- */
  RK.cookies = {
    init: function () {
      if (RK.store.get('cookies', null) || doc.body.hasAttribute('data-no-cookie')) return;
      var el = doc.createElement('section');
      el.className = 'cookie'; el.setAttribute('aria-label', 'Cookie preferences');
      el.innerHTML = '<h2 class="cookie__title">Cookies</h2><p class="cookie__text">We use cookies to run the shop and, with your permission, to understand how the site is used. <a href="' + RK.url('pages/privacy.html') + '">Privacy &amp; Cookies</a>. <em>Prototype: no tracking cookies are set.</em></p>' +
        '<form class="cookie__form"><label class="check"><input type="checkbox" checked disabled><span>Necessary</span></label>' +
        '<label class="check"><input type="checkbox" name="analytics"><span>Analytics</span></label>' +
        '<label class="check"><input type="checkbox" name="marketing"><span>Marketing</span></label>' +
        '<div class="cookie__actions"><button type="submit" class="btn btn--ghost" value="save">Save choices</button><button type="button" class="btn btn--solid" data-accept-all>Accept all</button></div></form>';
      var done = function (all) {
        var f = $('form', el);
        RK.store.set('cookies', { analytics: all || f.analytics.checked, marketing: all || f.marketing.checked, at: Date.now() });
        el.classList.remove('is-visible'); doc.body.classList.remove('has-cookie'); setTimeout(function () { el.remove(); }, 400);
      };
      $('form', el).addEventListener('submit', function (e) { e.preventDefault(); done(false); });
      $('[data-accept-all]', el).addEventListener('click', function () { done(true); });
      setTimeout(function () { doc.body.appendChild(el); doc.body.classList.add('has-cookie'); requestAnimationFrame(function () { el.classList.add('is-visible'); }); }, 1400);
    },
  };

  /* ---------------- prototype notice bar ---------------- */
  RK.notice = function () {
    var bar = $('[data-notice]');
    if (!bar) return;
    if (RK.store.get('noticeHidden', false)) { bar.remove(); return; }
    var btn = $('[data-notice-close]', bar);
    if (btn) btn.addEventListener('click', function () { RK.store.set('noticeHidden', true); bar.remove(); });
  };

  /* ---------------- subscription builder ---------------- */
  RK.sub = {
    tier: 'essential',
    init: function () {
      var roots = $$('[data-sub]');
      if (!roots.length || !RK.cfg.planCard) return;
      var self = this;
      var saved = RK.params.get('tier');
      if (saved && D.plans.tiers.some(function (t) { return t.id === saved; })) this.tier = saved;
      roots.forEach(function (root) {
        $$('[data-tier-option]', root).forEach(function (inp) {
          if (inp.value === self.tier) inp.checked = true;
          inp.addEventListener('change', function () { if (inp.checked) { self.tier = inp.value; self.render(); } });
        });
      });
      this.render();
    },
    render: function () {
      var tier = D.plans.tiers.find(function (t) { return t.id === RK.sub.tier; });
      $$('[data-sub]').forEach(function (root) {
        $$('[data-tier-option]', root).forEach(function (inp) { inp.checked = inp.value === tier.id; });
        var cards = $('[data-sub-cards]', root);
        if (cards) cards.innerHTML = D.plans.terms.map(function (term, i) { return RK.cfg.planCard(term, tier, tier.prices ? tier.prices[term.months] : null, i); }).join('');
        RK.reveal.init(root);
      });
      $$('[data-tier-detail]').forEach(function (el) {
          var f = el.getAttribute('data-tier-detail');
          if (f === 'art') el.innerHTML = RK.bagArt(tier.id, { bg: el.getAttribute('data-bg') || undefined });
          else el.textContent = f === 'name' ? tier.name : f === 'contents' ? tier.contents : f === 'clutch' ? tier.clutch : f === 'note' ? (tier.prices ? D.plans.exampleNote : 'Luxe pricing has not been supplied yet — choose a plan to register interest.') : '';
        });
    },
  };

  /* ---------------- shop: filter, sort, search ---------------- */
  RK.shop = {
    state: { cats: [], brands: [], q: '', sort: 'featured', max: null },
    init: function () {
      var grid = $('[data-shop-grid]');
      if (!grid) return;
      var st = this.state, self = this;
      var p = RK.params;
      st.cats = (p.get('category') || '').split(',').filter(Boolean);
      st.brands = (p.get('brand') || '').split(',').filter(Boolean);
      st.q = p.get('q') || ''; st.sort = p.get('sort') || 'featured';
      var maxPrice = Math.max.apply(null, D.products.map(function (x) { return x.price; }));
      st.max = parseInt(p.get('max'), 10) || maxPrice;
      var fbox = $('[data-shop-filters]');
      if (fbox) {
        var group = function (title, name, list) {
          return '<fieldset class="filter-group"><legend>' + title + '</legend>' + list.map(function (o) {
            var n = D.products.filter(function (x) { return x[name === 'cat' ? 'category' : 'brand'] === o.id; }).length;
            return '<label class="check"><input type="checkbox" name="' + name + '" value="' + o.id + '"><span>' + o.label + '</span><span class="check__count">' + n + '</span></label>';
          }).join('') + '</fieldset>';
        };
        fbox.innerHTML = group('Category', 'cat', D.categories) + group('Brand', 'brand', D.brands) +
          '<fieldset class="filter-group"><legend>Price</legend><label class="range"><span>Up to <output data-price-out>' + RK.money(st.max) + '</output></span>' +
          '<input type="range" min="5" max="' + maxPrice + '" step="1" value="' + st.max + '" data-price-range aria-label="Maximum price"></label></fieldset>';
        $$('input[name=cat]', fbox).forEach(function (i) { i.checked = st.cats.indexOf(i.value) > -1; });
        $$('input[name=brand]', fbox).forEach(function (i) { i.checked = st.brands.indexOf(i.value) > -1; });
        fbox.addEventListener('change', function () {
          st.cats = $$('input[name=cat]:checked', fbox).map(function (i) { return i.value; });
          st.brands = $$('input[name=brand]:checked', fbox).map(function (i) { return i.value; });
          self.render();
        });
        var range = $('[data-price-range]', fbox);
        range.addEventListener('input', function () { st.max = parseInt(range.value, 10); $('[data-price-out]', fbox).textContent = RK.money(st.max); self.render(); });
      }
      var sort = $('[data-shop-sort]');
      if (sort) {
        sort.innerHTML = [['featured', 'Featured'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['name', 'Name: A–Z'], ['newest', 'Newest']]
          .map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
        sort.value = st.sort;
        sort.addEventListener('change', function () { st.sort = sort.value; self.render(); });
      }
      var search = $('[data-shop-search]');
      if (search) {
        search.value = st.q;
        var t; search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { st.q = search.value.trim(); self.render(); }, 160); });
        var sf = search.closest('form'); if (sf) sf.addEventListener('submit', function (e) { e.preventDefault(); st.q = search.value.trim(); self.render(); });
      }
      $$('[data-shop-clear]').forEach(function (b) { b.addEventListener('click', function () { self.reset(); }); });
      var chips = $('[data-shop-chips]');
      if (chips) chips.addEventListener('click', function (e) {
        var c = e.target.closest('[data-chip]'); if (!c) return;
        var kind = c.getAttribute('data-chip'), v = c.getAttribute('data-value');
        if (kind === 'cat') st.cats = st.cats.filter(function (x) { return x !== v; });
        if (kind === 'brand') st.brands = st.brands.filter(function (x) { return x !== v; });
        if (kind === 'q') { st.q = ''; if (search) search.value = ''; }
        if (kind === 'max') st.max = maxPrice;
        self.syncInputs(); self.render();
      });
      var ft = $('[data-filters-toggle]'), panel = $('[data-filters-panel]');
      if (ft && panel) ft.addEventListener('click', function () { var on = !panel.classList.contains('is-open'); panel.classList.toggle('is-open', on); ft.setAttribute('aria-expanded', on ? 'true' : 'false'); });
      $$('[data-quick-cat]').forEach(function (b) {
        b.addEventListener('click', function () { var v = b.getAttribute('data-quick-cat'); st.cats = v ? [v] : []; self.syncInputs(); self.render(); });
      });
      this.maxPrice = maxPrice;
      this.render();
    },
    reset: function () { var st = this.state; st.cats = []; st.brands = []; st.q = ''; st.max = this.maxPrice; var s = $('[data-shop-search]'); if (s) s.value = ''; this.syncInputs(); this.render(); },
    syncInputs: function () {
      var st = this.state;
      $$('[data-shop-filters] input[name=cat]').forEach(function (i) { i.checked = st.cats.indexOf(i.value) > -1; });
      $$('[data-shop-filters] input[name=brand]').forEach(function (i) { i.checked = st.brands.indexOf(i.value) > -1; });
      var r = $('[data-price-range]'); if (r) { r.value = st.max; $('[data-price-out]').textContent = RK.money(st.max); }
    },
    results: function () {
      var st = this.state, q = st.q.toLowerCase();
      var list = D.products.filter(function (p) {
        if (st.cats.length && st.cats.indexOf(p.category) < 0) return false;
        if (st.brands.length && st.brands.indexOf(p.brand) < 0) return false;
        if (p.price > st.max) return false;
        if (q && (p.name + ' ' + (p.short || '') + ' ' + RK.category(p.category) + ' ' + RK.brand(p.brand)).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var by = {
        featured: function (a, b) { return (b.named ? 1 : 0) - (a.named ? 1 : 0) || a.order - b.order; },
        'price-asc': function (a, b) { return a.price - b.price; }, 'price-desc': function (a, b) { return b.price - a.price; },
        name: function (a, b) { return a.name.localeCompare(b.name); }, newest: function (a, b) { return b.order - a.order; },
      };
      return list.sort(by[st.sort] || by.featured);
    },
    render: function () {
      var st = this.state, list = this.results();
      var grid = $('[data-shop-grid]');
      grid.innerHTML = list.map(function (p, i) { return RK.cfg.productCard(p, i); }).join('');
      var count = $('[data-shop-count]'); if (count) count.textContent = list.length + (list.length === 1 ? ' product' : ' products');
      var empty = $('[data-shop-empty]'); if (empty) empty.hidden = list.length > 0;
      $$('[data-quick-cat]').forEach(function (b) { var v = b.getAttribute('data-quick-cat'); b.setAttribute('aria-pressed', (v ? st.cats.length === 1 && st.cats[0] === v : !st.cats.length) ? 'true' : 'false'); });
      var chips = $('[data-shop-chips]');
      if (chips) {
        var c = [];
        st.cats.forEach(function (v) { c.push(['cat', v, RK.category(v)]); });
        st.brands.forEach(function (v) { c.push(['brand', v, RK.brand(v)]); });
        if (st.q) c.push(['q', st.q, '“' + st.q + '”']);
        if (st.max < this.maxPrice) c.push(['max', st.max, 'Up to ' + RK.money(st.max)]);
        chips.innerHTML = c.map(function (x) { return '<button type="button" class="chip" data-chip="' + x[0] + '" data-value="' + RK.esc(x[1]) + '">' + RK.esc(x[2]) + ' ' + RK.icon('close') + '<span class="sr-only"> — remove filter</span></button>'; }).join('');
        chips.hidden = !c.length;
      }
      var sp = new URLSearchParams();
      if (st.cats.length) sp.set('category', st.cats.join(','));
      if (st.brands.length) sp.set('brand', st.brands.join(','));
      if (st.q) sp.set('q', st.q);
      if (st.sort !== 'featured') sp.set('sort', st.sort);
      if (st.max < this.maxPrice) sp.set('max', st.max);
      history.replaceState(null, '', location.pathname + (sp.toString() ? '?' + sp : ''));
      var title = $('[data-shop-title]');
      if (title) title.textContent = st.cats.length === 1 ? RK.category(st.cats[0]) : st.brands.length === 1 ? RK.brand(st.brands[0]) : st.q ? 'Results for “' + st.q + '”' : 'All Products';
      RK.reveal.init(grid);
    },
  };

  /* ---------------- product detail ---------------- */
  RK.pdp = {
    init: function () {
      var root = $('[data-pdp]');
      if (!root) return;
      var p = RK.product(RK.params.get('id')) || D.products[0];
      doc.title = p.name + ' — RADIKAL';
      var fill = function (k, v, html) { $$('[data-pdp-field="' + k + '"]', root).forEach(function (el) { if (html) el.innerHTML = v; else el.textContent = v; }); };
      fill('name', p.name); fill('price', RK.money(p.price)); fill('category', RK.category(p.category)); fill('brand', RK.brand(p.brand));
      fill('short', p.sample ? D.productDefaults.sampleListing : p.short);
      fill('size', D.productDefaults.sizePending);
      fill('description', p.sample ? D.productDefaults.sampleListing : (p.short + ' ' + D.productDefaults.descriptionPending));
      fill('ingredients', p.ingredientNote ? p.ingredientNote + ' — full ingredient list pending.' : 'Ingredient list pending — RADIKAL to supply.');
      fill('howto', 'Directions pending — RADIKAL to supply.');
      fill('maker', RK.brand(p.brand) + ' — a women-owned enterprise in Haiti. Partner name and story pending.');
      fill('promises', D.productDefaults.promises.map(function (x) { return '<li>' + RK.icon(x.icon) + '<span>' + x.text + '</span></li>'; }).join(''), true);
      $$('[data-pdp-field="crumb-cat"]', root).forEach(function (a) { a.textContent = RK.category(p.category); a.href = RK.url('pages/shop.html?category=' + p.category); });
      $$('[data-pdp-sample]', root).forEach(function (el) { el.hidden = !p.sample; });
      $$('[data-pdp-named]', root).forEach(function (el) { el.hidden = !!p.sample; });
      var add = $('[data-pdp-add]', root); if (add) { add.setAttribute('data-add', p.id); add.setAttribute('data-qty-from', '#pdp-qty'); }
      // qty stepper (local, not cart)
      var qi = $('#pdp-qty');
      $$('[data-pdp-step]', root).forEach(function (b) { b.addEventListener('click', function () { qi.value = Math.max(1, Math.min(99, (parseInt(qi.value, 10) || 1) + parseInt(b.getAttribute('data-pdp-step'), 10))); }); });
      // gallery
      var views = [
        { html: RK.art(p), label: p.imgCaption || p.name },
        { html: RK.art(p, { zoom: true, alt: p.name + ', detail' }), label: 'Detail' },
        { html: '<img src="' + RK.img(p.photo) + '" alt="' + RK.esc(RK.caption(p.photo)) + '" loading="lazy">', label: RK.caption(p.photo) || 'Photograph' },
        { html: RK.art(p, { bg: (RK.cfg.artPalettes[(p.art.tone + 3) % RK.cfg.artPalettes.length] || {}).bg, alt: p.name + ' label' }), label: 'Label' },
      ];
      var main = $('[data-gallery-main]', root), thumbs = $('[data-gallery-thumbs]', root), cap = $('[data-gallery-caption]', root);
      var show = function (i) {
        main.innerHTML = views[i].html;
        if (cap) cap.textContent = views[i].label;
        if (thumbs) $$('button', thumbs).forEach(function (b, k) { b.setAttribute('aria-current', k === i ? 'true' : 'false'); });
        main.setAttribute('data-index', i);
      };
      if (thumbs) {
        thumbs.innerHTML = views.map(function (v, i) { return '<button type="button" class="thumb" aria-label="Show ' + RK.esc(v.label) + '">' + v.html.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"').replace(/alt="[^"]*"/, 'alt=""') + '</button>'; }).join('');
        thumbs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show($$('button', thumbs).indexOf(b)); });
      }
      $$('[data-gallery-step]', root).forEach(function (b) { b.addEventListener('click', function () { show((parseInt(main.getAttribute('data-index'), 10) + parseInt(b.getAttribute('data-gallery-step'), 10) + views.length) % views.length); }); });
      show(0);
      // related
      var rel = $('[data-related]');
      if (rel) {
        var list = D.products.filter(function (x) { return x.id !== p.id && x.category === p.category; })
          .concat(D.products.filter(function (x) { return x.id !== p.id && x.category !== p.category; })).slice(0, 4);
        rel.innerHTML = list.map(function (x, i) { return RK.cfg.productCard(x, i); }).join('');
      }
      RK.accordion(root);
    },
  };

  /* ---------------- Our Voice + article ---------------- */
  RK.voice = {
    init: function () {
      var grid = $('[data-voice-grid]');
      if (!grid) return;
      var cat = RK.params.get('cat') || 'all';
      var filters = $('[data-voice-filters]');
      var cats = [{ id: 'all', label: 'All stories' }].concat(D.voiceCategories);
      var render = function () {
        var list = D.articles.filter(function (a) { return cat === 'all' || a.cat === cat; });
        grid.innerHTML = list.map(function (a, i) { return RK.cfg.articleCard(a, i); }).join('');
        if (filters) $$('button', filters).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cat') === cat ? 'true' : 'false'); });
        var c = $('[data-voice-count]'); if (c) c.textContent = list.length + (list.length === 1 ? ' story' : ' stories');
        history.replaceState(null, '', location.pathname + (cat === 'all' ? '' : '?cat=' + cat));
        RK.reveal.init(grid);
      };
      if (filters) {
        filters.innerHTML = cats.map(function (c) {
          var n = c.id === 'all' ? D.articles.length : D.articles.filter(function (a) { return a.cat === c.id; }).length;
          return '<button type="button" class="filter-chip" data-cat="' + c.id + '" aria-pressed="false">' + (c.icon ? RK.icon(c.icon) : '') + '<span>' + c.label + '</span><span class="filter-chip__n">' + n + '</span></button>';
        }).join('');
        filters.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (b) { cat = b.getAttribute('data-cat'); render(); } });
      }
      var feat = $('[data-voice-featured]');
      if (feat && RK.cfg.articleFeatured) feat.innerHTML = RK.cfg.articleFeatured(D.articles.find(function (a) { return a.featured; }) || D.articles[0]);
      render();
    },
  };
  RK.catLabel = function (id) { var c = D.voiceCategories.find(function (x) { return x.id === id; }); return c ? c.label : ''; };
  RK.mdBody = function (paras) {
    return paras.map(function (p) {
      var inline = function (s) { return RK.esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); };
      if (p.indexOf('## ') === 0) return '<h2>' + inline(p.slice(3)) + '</h2>';
      if (p.indexOf('> ') === 0) return '<blockquote><p>' + inline(p.slice(2)) + '</p></blockquote>';
      return '<p>' + inline(p) + '</p>';
    }).join('');
  };
  RK.article = {
    init: function () {
      var root = $('[data-article]');
      if (!root) return;
      var list = D.articles;
      var i = Math.max(0, list.findIndex(function (a) { return a.id === RK.params.get('id'); }));
      var a = list[i];
      doc.title = a.title + ' — Our Voice — RADIKAL';
      var fill = function (k, v, html) { $$('[data-art="' + k + '"]', root).forEach(function (el) { if (html) el.innerHTML = v; else el.textContent = v; }); };
      fill('title', a.title); fill('cat', RK.catLabel(a.cat)); fill('date', RK.fmtDate(a.date)); fill('read', a.read + ' min read');
      fill('body', RK.mdBody(a.body), true); fill('excerpt', a.excerpt);
      fill('note', a.sample ? 'Sample article — placeholder content for layout review. RADIKAL to supply the final text and images.' : 'Built from RADIKAL’s own copy (' + a.basedOn + '). Final article to be reviewed by RADIKAL.');
      $$('[data-art="note-box"]', root).forEach(function (el) { el.classList.toggle('is-sample', !!a.sample); });
      $$('[data-art="img"]', root).forEach(function (el) { el.innerHTML = '<img src="' + RK.img(a.photo) + '" alt="' + RK.esc(RK.caption(a.photo)) + '">'; });
      $$('[data-art="caption"]', root).forEach(function (el) { el.textContent = RK.caption(a.photo); });
      $$('[data-art="cat-link"]', root).forEach(function (el) { el.href = RK.url('pages/our-voice.html?cat=' + a.cat); el.textContent = RK.catLabel(a.cat); });
      var prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length];
      $$('[data-art="prev"]', root).forEach(function (el) { el.href = RK.url('pages/article.html?id=' + prev.id); $('[data-t]', el).textContent = prev.title; });
      $$('[data-art="next"]', root).forEach(function (el) { el.href = RK.url('pages/article.html?id=' + next.id); $('[data-t]', el).textContent = next.title; });
      var rel = $('[data-art-related]');
      if (rel) rel.innerHTML = list.filter(function (x) { return x.id !== a.id; }).sort(function (x, y) { return (y.cat === a.cat) - (x.cat === a.cat); }).slice(0, 3).map(function (x, k) { return RK.cfg.articleCard(x, k); }).join('');
    },
  };

  /* ---------------- cart page ---------------- */
  RK.cartPage = {
    init: function () {
      var lines = $('[data-cart-lines]');
      if (!lines) return;
      var render = function () {
        var items = RK.cart.items();
        lines.innerHTML = items.map(function (i) { return lineHTML(i, false); }).join('');
        $$('[data-cart-empty]').forEach(function (e) { e.hidden = items.length > 0; });
        $$('[data-cart-full]').forEach(function (e) { e.hidden = items.length === 0; });
        var sub = RK.cart.subtotal();
        $$('[data-cart-subtotal]').forEach(function (e) { e.textContent = RK.money2(sub); });
        $$('[data-cart-items]').forEach(function (e) { var n = RK.cart.count(); e.textContent = n + (n === 1 ? ' item' : ' items'); });
        var hasSub = items.some(function (i) { return i.type === 'subscription'; });
        $$('[data-cart-subnote]').forEach(function (e) { e.hidden = !hasSub; });
      };
      render(); RK.on('cart', render);
      $$('[data-cart-clear]').forEach(function (b) { b.addEventListener('click', function () { RK.cart.clear(); RK.toast('Cart cleared.'); }); });
      $$('[data-checkout]').forEach(function (b) { b.addEventListener('click', function () { location.href = RK.url('pages/checkout.html'); }); });
    },
  };

  /* ---------------- account (demo session) ---------------- */
  RK.account = {
    init: function () {
      var root = $('[data-account]');
      if (!root) return;
      var s = RK.store.get('session', null);
      $$('[data-signed-in]', root).forEach(function (el) { el.hidden = !s; });
      $$('[data-signed-out]', root).forEach(function (el) { el.hidden = !!s; });
      if (!s) return;
      $$('[data-acc="name"]', root).forEach(function (el) { el.textContent = s.name || 'friend'; });
      $$('[data-acc="email"]', root).forEach(function (el) { el.textContent = s.email; if (el.tagName === 'INPUT') el.value = s.email; });
      $$('input[data-acc="name-input"]', root).forEach(function (el) { el.value = s.name || ''; });
      $$('[data-acc="since"]', root).forEach(function (el) { el.textContent = RK.fmtDate(s.since); });
      var items = RK.cart.items(), sub = items.find(function (i) { return i.type === 'subscription'; });
      $$('[data-acc="subscription"]', root).forEach(function (el) {
        el.innerHTML = sub ? '<p><strong>' + RK.esc(sub.name) + '</strong></p><p>' + RK.esc(sub.meta) + '</p><p class="muted">In your cart — not yet purchased (demo).</p><a class="btn" href="' + RK.url('pages/cart.html') + '">Go to cart</a>'
          : '<p>No active subscription.</p><a class="btn btn--solid" href="' + RK.url('pages/the-bag.html#subscribe') + '">Choose a bag</a>';
      });
      $$('[data-logout]', root).forEach(function (b) { b.addEventListener('click', function () { RK.store.del('session'); RK.toast('Signed out of the demo account.'); setTimeout(function () { location.reload(); }, 700); }); });
      var t = $('[data-tabs]', root); if (t) RK.tabs(t);
    },
  };

  /* ---------------- FAQs, shipping, legal, careers (rendered from data) ---------------- */
  RK.content = {
    init: function () {
      var faq = $('[data-faqs]');
      if (faq) {
        var groups = [];
        D.faqs.forEach(function (f) { if (groups.indexOf(f.group) < 0) groups.push(f.group); });
        faq.innerHTML = groups.map(function (g, gi) {
          return '<section class="faq-group" data-reveal><h2 class="faq-group__title">' + g + '</h2><div class="faq-list" data-accordion>' +
            D.faqs.filter(function (f) { return f.group === g; }).map(function (f, i) {
              var id = 'faq-' + gi + '-' + i;
              return '<div class="faq" data-acc-item><h3 class="faq__q"><button type="button" data-acc-trigger aria-expanded="false" aria-controls="' + id + '"><span>' + f.q + '</span>' + RK.icon('plus', 'faq__icon') + '</button></h3>' +
                '<div class="faq__a" id="' + id + '"><div><p' + (f.pending ? ' class="is-pending"' : '') + '>' + f.a + '</p>' + (f.list ? '<ul>' + f.list.map(function (li) { return '<li>' + li + '</li>'; }).join('') + '</ul>' : '') + (f.after ? '<p>' + f.after + '</p>' : '') + '</div></div></div>';
            }).join('') + '</div></section>';
        }).join('');
        $$('[data-accordion]', faq).forEach(RK.accordion);
      }
      var ship = $('[data-shipping]');
      if (ship) ship.innerHTML = D.shipping.map(function (s) { return '<section class="doc-section" data-reveal><h2>' + s.h + '</h2>' + s.p.map(function (p) { return '<p' + (s.pending ? ' class="is-pending"' : '') + '>' + p + '</p>'; }).join('') + '</section>'; }).join('');
      $$('[data-legal]').forEach(function (el) {
        var L = D.legal[el.getAttribute('data-legal')];
        el.innerHTML = '<p class="doc-intro is-pending">' + L.intro + '</p>' + L.sections.map(function (h, i) {
          return '<section class="doc-section" id="s' + (i + 1) + '" data-reveal><h2>' + h + '</h2><p class="is-pending">Copy pending.</p></section>';
        }).join('');
        var toc = $('[data-toc]');
        if (toc) toc.innerHTML = L.sections.map(function (h, i) { return '<li><a href="#s' + (i + 1) + '">' + h + '</a></li>'; }).join('');
      });
      var topic = RK.params.get('topic');
      var sel = $('select[name=topic]');
      if (sel) {
        sel.innerHTML = D.contactTopics.map(function (t) { return '<option value="' + t.id + '">' + t.label + '</option>'; }).join('');
        if (topic) sel.value = topic;
      }
      $$('[data-contact-line]').forEach(function (el) { el.innerHTML = RK.contactLine(); });
    },
  };

  /* ---------------- Instagram placeholder grid ---------------- */
  RK.igTiles = function (names) {
    return names.map(function (n) {
      return '<a class="ig-tile" href="#" data-pending="Instagram handle pending — once RADIKAL confirms the account, this grid becomes a live feed of RADIKAL posts and customer tags."><img src="' + RK.img(n) + '" alt="' + RK.esc(RK.caption(n)) + '" loading="lazy"><span class="ig-tile__icon">' + RK.icon('instagram') + '</span></a>';
    }).join('');
  };

  /* ---------------- boot ---------------- */
  RK.boot = function () {
    doc.documentElement.classList.add('js');
    if (RK.cfg.beforeBoot) RK.cfg.beforeBoot();
    RK.drawer.build();
    RK.nav.init();
    RK.notice();
    syncCount(); RK.on('cart', syncCount);
    RK.sub.init();
    RK.shop.init();
    RK.pdp.init();
    RK.voice.init();
    RK.article.init();
    RK.cartPage.init();
    RK.account.init();
    RK.content.init();
    RK.forms.init();
    $$('[data-accordion]').forEach(function (a) { RK.accordion(a); });
    $$('[data-tabs]').forEach(function (t) { if (!t.closest('[data-account]')) RK.tabs(t); });
    if (RK.cfg.afterBoot) RK.cfg.afterBoot();
    $$('[data-carousel]').forEach(function (c) { if ($$('[data-slide]', c).length) RK.carousel(c); });
    RK.externalLinks();
    RK.titleColors();
    RK.reveal.init();
    RK.parallax.init();
    RK.cookies.init();
    window.addEventListener('storage', function (e) { if (e.key === NS + 'cart') { RK.emit('cart', RK.cart.items()); } });
  };
})();
