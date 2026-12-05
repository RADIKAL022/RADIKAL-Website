/* =====================================================================
   RADIKAL — Template 01 · Premium Haitian Editorial
   Template layer: header / mega-menu / footer markup and the card
   renderers. Behaviour lives in assets/js/core.js (shared).
   ===================================================================== */
(function () {
  'use strict';
  var RK = window.RK, D = RK.data, u = RK.url, ic = RK.icon, esc = RK.esc;

  /* ---------- palettes for drawn packaging (warm editorial) ---------- */
  RK.cfg.artPalettes = [
    { bg: '#E1E8DA', body: '#9DB39F', band: '#EEF0E1', ink: '#445D4A', leaf: '#9DB39F', lid: '#445D4A' },
    { bg: '#EEF0E1', body: '#445D4A', band: '#FCF8EC', ink: '#445D4A', leaf: '#445D4A', lid: '#445D4A' },
    { bg: '#E1E8DA', body: '#445D4A', band: '#EEF0E1', ink: '#445D4A', leaf: '#9DB39F', lid: '#445D4A' },
    { bg: '#EEF0E1', body: '#445D4A', band: '#E1E8DA', ink: '#445D4A', leaf: '#9DB39F', lid: '#445D4A' },
    { bg: '#E1E8DA', body: '#9DB39F', band: '#FCF8EC', ink: '#445D4A', leaf: '#445D4A', lid: '#445D4A' },
    { bg: '#EEF0E1', body: '#445D4A', band: '#FCF8EC', ink: '#445D4A', leaf: '#9DB39F', lid: '#445D4A' },
    { bg: '#E1E8DA', body: '#9DB39F', band: '#EEF0E1', ink: '#445D4A', leaf: '#445D4A', lid: '#445D4A' },
    { bg: '#EEF0E1', body: '#445D4A', band: '#E1E8DA', ink: '#445D4A', leaf: '#9DB39F', lid: '#445D4A' },
  ];
  RK.cfg.stagger = 110;

  /* Product stand-in until real packshots exist: a typographic label tile in brand colours
     (replaces the shared core's illustrated jars/bars, which read as clip art). */
  RK.art = function (p, opt) {
    opt = opt || {};
    // Real photographs first: the woven bag, then each product's ingredient photo. The label tile below is only the gallery's alternate view.
    if (p.art && p.art.shape === 'clutch') return '<img class="art" src="' + u('assets/img/ingredients/woven-handbag.jpg') + '" alt="Hand-woven straw bags (illustrative; photos of the RADIKAL bags to come)" loading="lazy">';
    if (p.img && !opt.bg) return '<img class="art' + (opt.zoom ? ' art--zoom' : '') + '" src="' + (/^(data:|https?:|blob:)/.test(p.img) ? p.img : u('assets/img/' + p.img)) + '" alt="' + esc(p.imgCaption || p.name) + '" loading="lazy">';
    var pals = RK.cfg.artPalettes, c = pals[((p.art && p.art.tone) || 0) % pals.length];
    var bg = opt.bg || c.bg, band = c.body, dark = RK.onColor(band) === '#FFFFFF';
    var words = String(p.name).split(' '), lines = [], cur = '';
    words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 13) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; });
    lines.push(cur.trim());
    var y0 = 230 - (lines.length - 1) * 21;
    var name = lines.map(function (l, i) { return '<text x="200" y="' + (y0 + i * 42) + '" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="34" font-weight="500" fill="' + c.ink + '">' + esc(l) + '</text>'; }).join('');
    var swatch = '';
    if (p.art && p.art.shape === 'clutch') {
      var w = opt.weave || ['#E1E8DA', '#445D4A'];
      for (var i = 0; i < 34; i++) swatch += '<rect x="' + (i * 12) + '" y="340" width="6" height="160" fill="' + w[1] + '"/>';
      for (var j = 0; j < 14; j++) swatch += '<rect x="0" y="' + (346 + j * 12) + '" width="400" height="4" fill="' + w[0] + '" opacity=".7"/>';
      band = w[0];
    }
    var zoom = opt.zoom ? ' transform="translate(-200 -180) scale(2)"' : '';
    return '<svg class="art" viewBox="0 0 400 500" role="img" aria-label="' + esc(opt.alt || (p.name + ' (product photography to come)')) + '" preserveAspectRatio="xMidYMid slice">' +
      '<rect width="400" height="500" fill="' + bg + '"/><g' + zoom + '>' +
      '<text x="200" y="120" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="13" letter-spacing="7" fill="' + c.ink + '">RADIKAL</text>' + name +
      '<rect x="0" y="340" width="400" height="160" fill="' + band + '"/>' + swatch +
      (swatch ? '' : '<text x="200" y="428" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="13" letter-spacing="4" fill="' + (dark ? '#FCF8EC' : '#445D4A') + '">' + esc(RK.category(p.category) ? RK.category(p.category).toUpperCase() : 'THE BAG') + '</text>') +
      '</g></svg>';
  };

  /* ---------- header ---------- */
  function dropdown(item) {
    return '<div class="dropdown" id="menu-' + item.key + '"><ul>' + item.children.map(function (c) {
      return '<li><a href="' + u(c.href) + '">' + (c.icon ? ic(c.icon) : '') + '<span>' + c.label + '</span></a></li>';
    }).join('') + '</ul></div>';
  }
  function mega() {
    var count = function (k, v) { return D.products.filter(function (p) { return p[k] === v; }).length; };
    var feat = RK.product('cocoa-butter-body-bar');
    return '<div class="mega" id="menu-shop"><div class="container mega__inner">' +
      '<div><h3>Categories</h3><ul>' + D.categories.map(function (c) { return '<li><a href="' + u('pages/shop.html?category=' + c.id) + '">' + c.label + '<span>' + count('category', c.id) + '</span></a></li>'; }).join('') +
        '<li><a href="' + u('pages/shop.html') + '">All products<span>' + D.products.length + '</span></a></li></ul></div>' +
      '<div><h3>Brands</h3><ul>' + D.brands.map(function (b) { return '<li><a href="' + u('pages/shop.html?brand=' + b.id) + '">' + b.label + '<span>' + count('brand', b.id) + '</span></a></li>'; }).join('') + '</ul>' +
        '<p class="field-hint" style="margin-top:10px">Partner names pending</p></div>' +
      '<div><h3>Lookbooks</h3>' + D.lookbooks.map(function (l) { return '<a class="mega__look" href="' + u('pages/lookbook.html#' + l.id) + '"><img src="' + RK.img(l.photo) + '" alt="" loading="lazy"><span>' + l.title + '</span></a>'; }).join('') + '</div>' +
      '<a class="mega__feature" href="' + u('pages/product.html?id=' + feat.id) + '">' + RK.art(feat) +
        '<div><p class="mega__feature-title">' + feat.name + '</p><p>' + esc(feat.short) + '</p><span class="link-arrow">Shop now ' + ic('arrow') + '</span></div></a>' +
      '</div></div>';
  }
  function header() {
    var nav = D.nav.map(function (n) {
      if (n.iconOnly) return '<li><a class="nav-home" href="' + u(n.href) + '" data-nav-key="' + n.key + '" aria-label="Home">' + ic('home') + '</a></li>';
      var has = n.children || n.mega;
      return '<li class="nav-item' + (n.mega ? ' nav-item--mega' : '') + '"' + (has ? ' data-menu-item' : '') + '>' +
        '<a class="nav-link" href="' + u(n.href) + '" data-nav-key="' + n.key + '">' + n.label + '</a>' +
        (has ? '<button class="nav-toggle" type="button" data-menu-trigger aria-expanded="false" aria-controls="menu-' + n.key + '"><span class="sr-only">' + n.label + ' menu</span>' + ic('chevron') + '</button>' : '') +
        (n.mega ? mega() : n.children ? dropdown(n) : '') + '</li>';
    }).join('');
    return '<div class="notice" data-notice><div class="container"><p>' + D.meta.prototypeNotice + '</p><button type="button" data-notice-close aria-label="Dismiss notice">' + ic('close') + '</button></div></div>' +
      '<header class="site-header" data-header><div class="container site-header__bar">' +
      '<button class="icon-btn menu-btn" type="button" data-menu-open aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">' + ic('menu') + '</button>' +
      '<nav class="primary-nav" aria-label="Main"><ul class="primary-nav__list">' + nav + '</ul></nav>' +
      '<a class="logo-link" href="' + u('index.html') + '" aria-label="RADIKAL — home"><img src="' + u('assets/img/logo.svg') + '" alt="RADIKAL" width="101" height="84"></a>' +
      '<div class="utilities">' +
        '<button class="icon-btn" type="button" data-search-open aria-expanded="false" aria-controls="search-panel" aria-label="Search">' + ic('search') + '</button>' +
        '<a class="icon-btn" href="' + u('pages/login.html') + '" aria-label="Login or my account" data-nav-key="login">' + ic('user') + '</a>' +
        '<a class="icon-btn" href="' + u('pages/cart.html') + '" data-cart-open data-cart-label aria-label="Cart">' + ic('bag') + '<span class="cart-count" data-cart-count>0</span></a>' +
        '<a class="btn btn--solid btn--small header-cta" href="' + u('pages/the-bag.html#subscribe') + '">Get the Bag</a>' +
      '</div></div>' +
      '<div class="search-panel" id="search-panel" data-search-panel hidden><form class="container" action="' + u('pages/shop.html') + '" role="search">' +
        '<label class="sr-only" for="site-search">Search products</label>' + ic('search') +
        '<input id="site-search" name="q" type="search" placeholder="Search cocoa butter, scrubs, masks…" autocomplete="off">' +
        '<button class="btn btn--small" type="submit">Search</button><button class="icon-btn" type="button" data-search-close aria-label="Close search">' + ic('close') + '</button></form></div>' +
      '</header>' + mobileMenu();
  }
  function mobileMenu() {
    var items = D.nav.map(function (n, i) {
      if (n.iconOnly) return '<li><a class="m-link" href="' + u(n.href) + '">Home</a></li>';
      if (!n.children && !n.mega) return '<li><a class="m-link" href="' + u(n.href) + '">' + n.label + '</a></li>';
      var kids = n.mega ? [{ label: 'All products', href: 'pages/shop.html' }].concat(D.categories.map(function (c) { return { label: c.label, href: 'pages/shop.html?category=' + c.id }; }))
        .concat(D.brands.map(function (b) { return { label: b.label, href: 'pages/shop.html?brand=' + b.id }; })).concat([{ label: 'Lookbooks', href: 'pages/lookbook.html' }])
        : [{ label: 'Overview', href: n.href }].concat(n.children);
      return '<li data-acc-item><button class="m-acc" type="button" data-acc-trigger aria-expanded="false" aria-controls="m-sub-' + i + '">' + n.label + ic('chevron') + '</button>' +
        '<div class="m-sub" id="m-sub-' + i + '"><ul>' + kids.map(function (c) { return '<li><a href="' + u(c.href) + '">' + (c.icon ? ic(c.icon) : '') + c.label + '</a></li>'; }).join('') + '</ul></div></li>';
    }).join('');
    return '<div class="mobile-menu" id="mobile-menu" data-mobile-menu><div class="mobile-menu__scrim" data-menu-close></div>' +
      '<div class="mobile-menu__panel" role="dialog" aria-modal="true" aria-label="Menu"><div class="mobile-menu__head"><img class="logo-mobile" src="' + u('assets/img/logo.svg') + '" alt="RADIKAL" width="58" height="48">' +
      '<button class="icon-btn" type="button" data-menu-close aria-label="Close menu">' + ic('close') + '</button></div>' +
      '<nav aria-label="Mobile"><ul class="m-list">' + items + '</ul></nav>' +
      '<div class="mobile-menu__foot"><a href="' + u('pages/login.html') + '">' + ic('user') + 'Login / My Account</a><a href="' + u('pages/cart.html') + '">' + ic('bag') + 'Cart (<span data-cart-count>0</span>)</a>' +
      '<a class="btn btn--solid" href="' + u('pages/the-bag.html#subscribe') + '">Get the Bag</a></div></div></div>';
  }

  /* ---------- footer ---------- */
  function footer() {
    var N = D.footer.newsletter;
    var groups = D.footer.groups.map(function (g) {
      if (g.big) return '<div><h3>' + g.title + '</h3><a class="foot-big" href="' + u(g.href) + '">My Account</a></div>';
      return '<div><h3>' + g.title + '</h3><ul>' + g.links.map(function (l) { return '<li><a href="' + u(l.href) + '">' + (l.icon ? ic(l.icon) : '') + l.label + '</a></li>'; }).join('') + '</ul></div>';
    }).join('');
    return '<footer class="site-footer"><div class="container">' +
      '<section class="loop" aria-labelledby="loop-title"><div><h2 id="loop-title">' + N.title + '</h2>' + N.body.map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>' +
      '<form class="loop__form" data-validate data-action="newsletter"><div class="field"><label class="sr-only" for="loop-email">Email address</label>' +
      '<input id="loop-email" name="email" type="email" required data-label="Email address" placeholder="' + N.placeholder + '" autocomplete="email"></div>' +
      '<button class="btn" type="submit">' + N.button + '</button></form></section>' +
      '<nav class="foot-groups" aria-label="Footer">' + groups + '</nav>' +
      '<div class="foot-logo"><img src="' + u('assets/img/logo-light.svg') + '" alt="RADIKAL" width="216" height="180" loading="lazy"></div>' +
      '<div class="foot-bottom"><div class="socials">' + RK.socialLinks() + '</div>' +
      '<p>' + D.meta.copyright + ' <span class="sep">|</span> Designed by ' + RK.designerCredit() + ' <span class="sep">|</span> <a href="' + u('pages/credits.html') + '">Photo credits</a></p>' +
      '<p data-contact-line></p></div></div></footer>';
  }

  /* ---------- renderers used by core ---------- */
  RK.cfg.productCard = function (p) {
    return '<article class="p-card" data-reveal>' +
      '<a class="p-card__media" href="' + u('pages/product.html?id=' + p.id) + '" tabindex="-1" aria-hidden="true">' + RK.art(p) + '' + '</a>' +
      '<div class="p-card__body"><p class="p-card__meta">' + RK.category(p.category) + ' · ' + RK.brand(p.brand) + '</p>' +
      '<h3 class="p-card__title"><a href="' + u('pages/product.html?id=' + p.id) + '">' + esc(p.name) + '</a></h3>' +
      '<div class="p-card__row"><p class="p-card__price">' + RK.money(p.price) + '</p>' +
      '<button class="p-card__add" type="button" data-add="' + p.id + '" aria-label="Add ' + esc(p.name) + ' to cart">Add ' + ic('plus') + '</button></div></div></article>';
  };
  var shapes = ['tall', 'wide', 'square', 'wide', 'tall', 'square'];
  RK.cfg.articleCard = function (a, i) {
    var cat = D.voiceCategories.find(function (c) { return c.id === a.cat; });
    return '<article class="a-card a-card--' + shapes[i % shapes.length] + '" data-reveal>' +
      '<a class="a-card__img" href="' + u('pages/article.html?id=' + a.id) + '" tabindex="-1" aria-hidden="true"><img src="' + RK.img(a.photo) + '" alt="" loading="lazy"></a>' +
      '<p class="a-card__cat">' + ic(cat.icon) + cat.label + '</p>' +
      '<h3><a href="' + u('pages/article.html?id=' + a.id) + '">' + esc(a.title) + '</a></h3>' +
      '<p>' + esc(a.excerpt) + '</p><p class="a-card__meta">' + RK.fmtDate(a.date) + ' · ' + a.read + ' min read' + (a.sample ? ' · <em>Sample</em>' : '') + '</p></article>';
  };
  RK.cfg.articleFeatured = function (a) {
    return '<div class="voice-featured__img" data-reveal><img src="' + RK.img(a.photo) + '" alt="' + esc(RK.caption(a.photo)) + '"></div>' +
      '<div data-reveal><h2><a href="' + u('pages/article.html?id=' + a.id) + '">' + esc(a.title) + '</a></h2>' +
      '<p class="lead">' + esc(a.excerpt) + '</p><a class="link-arrow" href="' + u('pages/article.html?id=' + a.id) + '">Read the story ' + ic('arrow') + '</a></div>';
  };
  RK.cfg.planCard = function (term, tier, price, i) {
    return '<article class="plan' + (i === 1 ? ' is-featured' : '') + '" data-reveal>' +
      '<p class="plan__ribbon">' + term.label + '*</p>' +
      (price != null ? '<p class="plan__price">' + RK.money(price) + '<span>/month</span></p>' : '<p class="plan__price plan__price--tbc">Price to be confirmed</p>') +
      '<p class="plan__billing">' + (price != null ? (term.billing || '') : '') + '</p>' +
      '<p class="plan__commit">' + term.commitment + '</p>' +
      '<button class="btn ' + (price != null ? 'btn--solid' : 'btn--ghost') + '" type="button" data-subscribe data-tier="' + tier.id + '" data-months="' + term.months + '">' + (price != null ? D.plans.cta : 'Register interest') + '</button>' +
      '<details class="plan__details"><summary>Subscription details</summary><ul>' +
      '<li>' + esc(tier.name) + ' bag: ' + esc(tier.contents) + ' in a ' + esc(tier.clutch) + '</li>' +
      '<li>A new bag every six weeks</li>' +
      '<li>' + esc(term.commitment) + (term.billing ? ' ' + esc(term.billing) : '') + '</li>' +
      '<li>Renewal and cancellation terms: pending RADIKAL confirmation</li></ul></details></article>';
  };

  /* ---------- page-specific blocks rendered from data ---------- */
  RK.cfg.afterBoot = function () {
    // testimonials
    var q = RK.$('[data-quotes]');
    if (q) {
      RK.$('[data-track]', q).innerHTML = D.testimonials.map(function (t) {
        return '<figure class="quotes__slide" data-slide><span class="quotes__mark" aria-hidden="true">“</span><blockquote class="quotes__text">' + esc(t.quote) + '</blockquote>' +
          '<figcaption class="quotes__who">' + esc(t.name) + '<span>' + esc(t.detail) + '</span></figcaption></figure>';
      }).join('');
      RK.carousel(q);
    }
    // featured products
    var fp = RK.$('[data-featured-products]');
    if (fp) fp.innerHTML = D.products.filter(function (p) { return p.featured; }).slice(0, 3).map(RK.cfg.productCard).join('');
    // instagram
    var ig = RK.$('[data-ig]');
    if (ig) ig.innerHTML = RK.igTiles(['market-pineapple-seated', 'limes-hand-bangles', 'hair-braiding', 'vendor-avocados-smile', 'rara-dancer-blue', 'basket-sweet-potatoes']);
    // impact pillars
    var pc = RK.$('[data-pillars]');
    if (pc) {
      RK.$('[data-track]', pc).innerHTML = D.impact.pillars.map(function (p) {
        return '<article class="pillar" data-slide><div class="pillar__fig"><div class="pillar__photo"><img src="' + RK.img(p.photo) + '" alt="' + esc(RK.caption(p.photo)) + '" loading="lazy"></div><span class="pillar__icon">' + ic(p.icon) + '</span></div>' +
          '<h3>' + p.title + '</h3><p>' + p.text + '</p></article>';
      }).join('');
      RK.carousel(pc);
    }
    // MAPOU
    var mp = RK.$('[data-mapou]');
    if (mp) mp.innerHTML = D.impact.mapou.map(function (m) { return '<li><span class="mapou__letter" aria-hidden="true">' + m.letter + '</span><span><span class="mapou__word">' + m.word + '</span><span class="mapou__text">' + m.text + '</span></span></li>'; }).join('');
    // SDGs
    var sg = RK.$('[data-sdgs]');
    // Set SDG_ICONS = true after adding the official UN icon files as assets/img/sdg/goal-1.png … goal-17.png (see EDITS_CHECKLIST.md)
    var SDG_ICONS = true;
    // Stand-in pictograms (simple generic icons, NOT the UN artwork) until the official icons are added.
    var SDG_STANDIN = { 1: 'heart', 2: 'leaf', 5: 'equity', 8: 'growth', 9: 'chain', 10: 'user', 11: 'home', 12: 'cycle', 17: 'globe' };
    if (sg) sg.innerHTML = D.impact.sdg.goals.map(function (g) {
      return '<li class="sdg" style="background:' + g.color + ';color:' + RK.onColor(g.color) + '" data-reveal><span class="sdg__n">' + g.n + '</span>' + ic(SDG_STANDIN[g.n] || 'globe', 'sdg__icon') + '<span class="sdg__name">' + g.name + '</span>' +
        (SDG_ICONS ? '<img src="' + RK.root + 'assets/img/sdg/goal-' + g.n + '.svg" alt="Sustainable Development Goal ' + g.n + ': ' + g.name + '">' : '') + '</li>';
    }).join('');
    var ph = RK.$('[data-pdp-hero-img]');
    if (ph) { var pr = RK.product(RK.params.get('id')) || D.products[0]; ph.innerHTML = '<img src="' + RK.img(pr.photo) + '" alt="">'; }

    // ---- Checkout (DESIGN DEMO: no payment, nothing is sent) ----
    var co = RK.$('[data-checkout-page]');
    if (co) {
      var cItems = RK.cart.items();
      RK.$('[data-co-empty]', co).hidden = cItems.length > 0;
      RK.$('[data-co-full]', co).hidden = cItems.length === 0;
      RK.$('[data-co-lines]', co).innerHTML = cItems.map(function (i) {
        return '<li class="co-line"><span>' + esc(i.name) + (i.qty > 1 ? ' × ' + i.qty : '') + (i.meta ? '<small>' + esc(i.meta) + '</small>' : '') + '</span><strong>' + RK.money2(i.price * i.qty) + '</strong></li>';
      }).join('');
      RK.$$('[data-co-subtotal]', co).forEach(function (e) { e.textContent = RK.money2(RK.cart.subtotal()); });
    }
    var orderHTML = function (o) {
      return '<ul class="co-lines">' + o.items.map(function (i) { return '<li class="co-line"><span>' + esc(i.name) + (i.qty > 1 ? ' × ' + i.qty : '') + '</span><strong>' + RK.money2(i.price * i.qty) + '</strong></li>'; }).join('') +
        '</ul><p class="co-total"><span>Subtotal</span><strong>' + RK.money2(o.subtotal) + '</strong></p>';
    };
    var oc = RK.$('[data-order-confirmation]');
    if (oc) {
      var found = (RK.store.get('orders', []) || []).filter(function (o) { return o.id === RK.params.get('id'); })[0];
      RK.$('[data-oc-found]', oc).hidden = !found; RK.$('[data-oc-missing]', oc).hidden = !!found;
      if (found) { RK.$('[data-oc-id]', oc).textContent = found.id; RK.$('[data-oc-date]', oc).textContent = RK.fmtDate(found.date); RK.$('[data-oc-items]', oc).innerHTML = orderHTML(found); }
    }
    var ol = RK.$('[data-orders]');
    if (ol) {
      var all = RK.store.get('orders', []) || [];
      ol.innerHTML = all.length ? all.map(function (o) { return '<article class="order"><header><h3>Demo order ' + esc(o.id) + '</h3><span class="muted">' + RK.fmtDate(o.date) + '</span></header>' + orderHTML(o) + '</article>'; }).join('')
        : '<div class="panel-card"><p class="order-empty">No orders yet. Orders placed through the demo checkout appear here.</p><a class="btn" href="' + u('pages/shop.html') + '">Shop RADIKAL</a></div>';
    }

    // Our Goals (Site Map, verbatim)
    var gl = RK.$('[data-goals]');
    if (gl) gl.innerHTML = D.impact.goals.items.map(function (t, i) { return '<li><span class="goals__n" aria-hidden="true">' + (i + 1) + '</span><p>' + t + '</p></li>'; }).join('');
    // Our Business Model (draft diagram from RADIKAL's wording)
    var md = RK.$('[data-model]');
    if (md) {
      md.innerHTML = D.impact.model.steps.map(function (s) { return '<li class="model__step"><span class="model__icon">' + ic(s.icon) + '</span><h3>' + s.h + '</h3><p>' + s.p + '</p></li>'; }).join('');
    }
    // Saradi, fair trade, MDGs, family of brands (client outline)
    var sa = RK.$('[data-saradi]');
    if (sa) { var S1 = D.impact.saradi; sa.innerHTML = '<h3>' + S1.title + '</h3><p>' + S1.text + '</p><p><a class="btn btn--solid" href="' + u(S1.href) + '">' + S1.cta + '</a></p>'; }
    var ft = RK.$('[data-fairtrade]');
    if (ft) { var F1 = D.impact.fairTrade; ft.innerHTML = '<h3>' + F1.title + '</h3><div class="fair">' + F1.groups.map(function (g) { return '<div><h4>' + g.h + '</h4><ul>' + g.items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</div>'; }
    var fb = RK.$('[data-family]');
    if (fb) { var B1 = D.meta.familyOfBrands; fb.innerHTML = '<h2 class="family__title">RADIKAL <span>|</span> ' + B1.title + '</h2><ul>' + B1.items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
    // Our Initiatives carousel
    var ini = RK.$('[data-initiatives]');
    if (ini) {
      RK.$('[data-track]', ini).innerHTML = D.impact.initiatives.items.map(function (it) {
        return '<article class="init" data-slide><div class="init__photo"><img src="' + RK.img(it.photo) + '" alt="' + esc(RK.caption(it.photo)) + '" loading="lazy"></div>' +
          '<div class="init__body"><h3>' + it.h + '</h3><p>' + it.p + '</p>' + (it.list ? '<ul class="init__list">' + it.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '<a class="btn btn--small" href="' + u(it.href) + '">' + it.cta + '</a></div></article>';
      }).join('');
    }
    // Our Voice: stacked automatic carousels, one per category (Site Map)
    var vc = RK.$('[data-voice-carousels]');
    if (vc) {
      var arrow = function (d) { return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="' + d + '"/></svg>'; };
      vc.innerHTML = D.voiceCategories.map(function (c) {
        var list = D.articles.filter(function (a) { return a.cat === c.id; });
        if (!list.length) return '';
        return '<section class="voice-row" aria-label="' + esc(c.label) + '"><h2 class="section-title">' + esc(c.label) + '</h2>' +
          '<div class="carousel" data-carousel data-autoplay="6500" aria-label="' + esc(c.label) + '"><div class="carousel__viewport" data-viewport><div class="carousel__track" data-track>' +
          list.map(function (a) { return '<article class="v-slide" data-slide><a class="v-slide__img" href="' + u('pages/article.html?id=' + a.id) + '" tabindex="-1" aria-hidden="true"><img src="' + RK.img(a.photo) + '" alt="" loading="lazy"></a>' +
            '<h3><a href="' + u('pages/article.html?id=' + a.id) + '">' + esc(a.title) + '</a></h3><p>' + esc(a.excerpt) + '</p><p class="a-card__meta">' + RK.fmtDate(a.date) + ' · ' + a.read + ' min read</p></article>'; }).join('') +
          '</div></div><div class="carousel__controls"><button class="ctrl" type="button" data-prev aria-label="Previous">' + arrow('M20 12H5m5-6-6 6 6 6') + '</button><button class="ctrl" type="button" data-next aria-label="Next">' + arrow('M4 12h15m-5-6 6 6-6 6') + '</button><button class="ctrl" type="button" data-play></button><div class="dots" data-dots></div></div></div></section>';
      }).join('');
    }
    // Our Squad: hover/click to open bio
    var sq = RK.$('[data-squad]');
    if (sq) {
      sq.innerHTML = D.impact.squad.members.map(function (m, i) {
        var id = 'squad-bio-' + i;
        return '<div class="squad__card" data-acc-item>' + (m.photo ? '<img class="squad__photo" src="' + RK.img(m.photo) + '" alt="' + esc(m.name) + '" loading="lazy">' : '<div class="squad__avatar" aria-hidden="true">' + esc(m.initials) + '</div>') + '<h3>' + esc(m.name) + '</h3><p class="squad__role">' + esc(m.role) + '</p>' +
          '<button class="btn btn--ghost btn--small" type="button" data-acc-trigger aria-expanded="false" aria-controls="' + id + '">Open bio</button>' +
          '<div class="acc__panel" id="' + id + '"><div><p class="pending">' + (m.bio ? esc(m.bio) : 'Bio pending: RADIKAL to supply.') + '</p></div></div></div>';
      }).join('');
      RK.accordion(sq);
    }
    var sb = RK.$('[data-sdg-body]');
    if (sb) sb.innerHTML = D.impact.sdg.body.replace('{link}', '<a href="' + D.meta.sdgUrl + '">' + D.impact.sdg.linkText + '</a>');
    // Get involved
    var gi = RK.$('[data-involve]');
    if (gi) gi.innerHTML = D.impact.getInvolved.items.map(function (g) {
      return '<article class="involve__card" data-reveal><div class="involve__photo"><img src="' + RK.img(g.photo) + '" alt="' + esc(RK.caption(g.photo)) + '" loading="lazy"></div>' +
        '<div class="involve__body"><h3>' + g.title + '</h3><p>' + g.text + '</p><a class="btn btn--solid btn--small" href="' + u(g.href) + '">' + g.cta + '</a></div></article>';
    }).join('');
    // lookbooks
    var lb = RK.$('[data-lookbooks]');
    if (lb) lb.innerHTML = D.lookbooks.map(function (l, i) {
      return '<article class="look' + (i % 2 ? ' look--flip' : '') + '" id="' + l.id + '"><div class="look__main" data-reveal><img src="' + RK.img(l.photo) + '" alt="' + esc(RK.caption(l.photo)) + '" loading="lazy"></div>' +
        '<div class="look__side" data-reveal><div class="look__second"><img src="' + RK.img(l.photo2) + '" alt="' + esc(RK.caption(l.photo2)) + '" loading="lazy"></div>' +
        '<h2 class="section-title">' + l.title + '</h2><p class="pending">' + l.text + '</p><ul class="look__products">' +
        l.products.map(function (id) { var p = RK.product(id); return '<li><a href="' + u('pages/product.html?id=' + id) + '">' + RK.art(p) + '<strong>' + p.name + '</strong><span>' + RK.money(p.price) + '</span></a></li>'; }).join('') + '</ul></div></article>';
    }).join('');
    RK.externalLinks();
    RK.$$('[data-socials]').forEach(function (el) { el.innerHTML = RK.socialLinks('social social--dark'); });
    // bag page "what's inside" products
    var bi = RK.$('[data-bag-inside]');
    if (bi) bi.innerHTML = D.products.filter(function (p) { return p.named; }).map(RK.cfg.productCard).join('');
  };

  /* ---------- mount ---------- */
  var h = document.getElementById('site-header'); if (h) h.outerHTML = header();
  var f = document.getElementById('site-footer'); if (f) f.outerHTML = footer();
  RK.boot();
})();
