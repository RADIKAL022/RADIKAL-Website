/* RADIKAL ADMIN runtime.
   Loaded on every page after data.js and before core.js.
   1. Applies content saved from the RADIKAL ADMIN dashboard (admin/index.html).
   2. Applies text and photo changes made directly on a page.
   3. When the admin is signed in, adds the on-page editing toolbar. */
(function () {
  var RK = window.RK = window.RK || {};
  var LS = window.localStorage;
  var K = { data: 'radikal:site:admin-data', pages: 'radikal:site:page-edits', session: 'radikal:site:admin-session' };
  RK.adminKeys = K;
  function read(k) { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

  /* ---------- 1. dashboard content ---------- */
  RK.defaults = RK.defaults || RK.data;
  var saved = read(K.data);
  if (saved && typeof saved === 'object') RK.data = saved;
  RK.normalizeData = function (d) {
    if (!d) return d;
    ((d.plans && d.plans.tiers) || []).forEach(function (t) {
      if (!t.prices) return;
      var any = false;
      Object.keys(t.prices).forEach(function (m) {
        var v = t.prices[m];
        if (v === '' || v == null || isNaN(Number(v))) t.prices[m] = null; else { t.prices[m] = Number(v); any = true; }
      });
      if (!any) t.prices = null;
    });
    (d.products || []).forEach(function (p) { if (typeof p.price === 'string') p.price = Number(p.price) || 0; });
    return d;
  };
  RK.normalizeData(RK.data);

  /* ---------- shared helpers ---------- */
  RK.adminSession = function () { var s = read(K.session); return !!(s && s.until > Date.now()); };
  RK.adminSignIn = function () { LS.setItem(K.session, JSON.stringify({ until: Date.now() + 12 * 3600 * 1000 })); };
  RK.adminSignOut = function () { LS.removeItem(K.session); };
  // Admin credentials are stored only as a SHA-256 hash of "USERNAME\nPASSWORD".
  var ADMIN_HASH = 'a7d579055023ff164555136568a6bd988c4782a119d3dc27f07b02c559d82c44';
  RK.adminUser = function (u) { return String(u || '').trim().split('@')[0].toUpperCase(); };
  RK.adminCheck = function (user, pass) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve(false);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(RK.adminUser(user) + '\n' + pass)).then(function (b) {
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('') === ADMIN_HASH;
    });
  };
  // The shop's customer login also recognises the RADIKAL ADMIN account and opens the dashboard.
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.matches || !form.matches('form[data-action="login"]')) return;
    var user = (form.querySelector('[name=email]') || {}).value || '', pass = (form.querySelector('[name=password]') || {}).value || '';
    if (RK.adminUser(user) !== 'RADIKAL-ADMIN') return;
    e.preventDefault(); e.stopImmediatePropagation();
    var msg = form.querySelector('.rk-admin-msg');
    if (!msg) { msg = document.createElement('p'); msg.className = 'field-error rk-admin-msg'; msg.setAttribute('role', 'alert'); form.appendChild(msg); }
    RK.adminCheck(user, pass).then(function (ok) {
      if (!ok) { msg.textContent = 'That RADIKAL ADMIN password is not right.'; return; }
      var s = read('radikal:site:session'); if (s && RK.adminUser(s.email) === 'RADIKAL-ADMIN') LS.removeItem('radikal:site:session');
      RK.adminSignIn(); msg.textContent = 'Signed in as RADIKAL ADMIN. Opening the dashboard…';
      location.href = (document.body.getAttribute('data-root') || '') + 'admin/index.html';
    });
  }, true);
  // Read an uploaded photo, shrink it to at most 1600px and return a data URL (kept small so the browser can store it).
  RK.adminReadImage = function (file, cb) {
    if (!file || !/^image\//.test(file.type)) { alert('Please choose a photo file (JPG, PNG, WebP or SVG).'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      if (file.type === 'image/svg+xml') { cb(fr.result); return; }
      var img = new Image();
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var ctx = c.getContext('2d');
        var png = file.type === 'image/png';
        if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        cb(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { alert('That photo could not be opened.'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  };
  RK.adminStore = function (key, value) {
    try { LS.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { alert('The browser storage is full, so this could not be saved. Use smaller photos, or export the content and publish it.'); return false; }
  };

  if (document.documentElement.hasAttribute('data-admin-dashboard')) return;

  /* ---------- 2. on-page text and photo edits ---------- */
  var page = location.pathname.replace(/^.*?radikal-site\//, '').replace(/^\//, '');
  if (!page || /\/$/.test(page)) page += 'index.html';
  RK.adminPage = page;
  var all = read(K.pages) || clone(RK.pageEdits) || {};
  var edits = all[page] || {};
  var main = document.getElementById('main');
  if (!main) return;

  var BLOCK = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,dt,dd,label,summary,td,th';
  var INLINE = 'a,button,.btn,.eyebrow';
  var ALLOWED = /^data-(reveal|reveal-group|parallax|parallax-layer)$/;
  function scripted(el) { // text that scripts fill or replace: edited from the dashboard instead
    for (var n = el; n && n !== main; n = n.parentElement) {
      for (var i = 0; i < n.attributes.length; i++) { var a = n.attributes[i].name; if (a.indexOf('data-') === 0 && !ALLOWED.test(a)) return true; }
    }
    return false;
  }
  function hasText(el) { return el.textContent.replace(/\s+/g, '').length > 0; }
  var blocks = Array.prototype.filter.call(main.querySelectorAll(BLOCK), function (el) { return hasText(el) && !el.querySelector(BLOCK) && !scripted(el); });
  var inlines = Array.prototype.filter.call(main.querySelectorAll(INLINE), function (el) {
    return hasText(el) && !scripted(el) && !blocks.some(function (b) { return b.contains(el) || el.contains(b); });
  });
  var texts = Array.prototype.filter.call(main.querySelectorAll('*'), function (el) { return blocks.indexOf(el) > -1 || inlines.indexOf(el) > -1; });
  var imgs = Array.prototype.filter.call(main.querySelectorAll('img'), function (el) { return !scripted(el) || el.closest('[data-parallax-layer]'); });
  function sig(s) { return String(s).replace(/\s+/g, ' ').trim().slice(0, 60); }
  var original = { t: texts.map(function (el) { return el.innerHTML; }), i: imgs.map(function (el) { return { src: el.getAttribute('src'), alt: el.getAttribute('alt') }; }) };
  texts.forEach(function (el, i) { var e = edits['t' + i]; if (e && e.orig === sig(el.textContent)) el.innerHTML = e.html; });
  imgs.forEach(function (el, i) {
    var e = edits['i' + i];
    if (e && e.orig === el.getAttribute('src')) { el.src = e.src; if (e.alt != null) el.alt = e.alt; el.removeAttribute('srcset'); }
  });

  if (!RK.adminSession()) return;

  /* ---------- 3. editing toolbar (signed-in admin only) ---------- */
  var root = document.body.getAttribute('data-root') || '';
  var css = document.createElement('style');
  css.textContent =
    '.rk-admin-bar{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:calc(100vw - 32px);padding:10px 12px;background:#445D4A;color:#fff;font:500 13px/1.3 Poppins,system-ui,sans-serif;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
    '.rk-admin-bar b{color:#fff;font-weight:600;letter-spacing:.06em;margin-right:4px}' +
    '.rk-admin-bar button,.rk-admin-bar a{font:inherit;color:#fff;background:transparent;border:1px solid rgba(255,255,255,.45);border-radius:999px;padding:7px 14px;cursor:pointer;text-decoration:none}' +
    '.rk-admin-bar .rk-primary{background:#445D4A;border-color:#445D4A}' +
    '.rk-admin-bar .rk-state{color:#E1E8DA;font-weight:400}' +
    'html.rk-editing [data-rk-edit]{outline:1px dashed rgba(139,34,37,.65);outline-offset:3px;cursor:text}' +
    'html.rk-editing [data-rk-edit]:hover,html.rk-editing [data-rk-edit]:focus{outline:2px solid #445D4A;background:rgba(244,231,190,.35)}' +
    'html.rk-editing [data-reveal]{opacity:1!important;transform:none!important}' +
    '.rk-photo-btn{position:absolute;z-index:2147482000;font:600 12px Poppins,system-ui,sans-serif;background:#445D4A;color:#fff;border:2px solid #fff;border-radius:999px;padding:7px 12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}';
  document.head.appendChild(css);

  var bar = document.createElement('div'); bar.className = 'rk-admin-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'RADIKAL ADMIN');
  bar.innerHTML = '<b>RADIKAL ADMIN</b><span class="rk-state" aria-live="polite"></span>' +
    '<button type="button" class="rk-primary" data-rk="toggle">Edit this page</button>' +
    '<button type="button" data-rk="save" hidden>Save page</button>' +
    '<button type="button" data-rk="cancel" hidden>Cancel</button>' +
    '<button type="button" data-rk="undo">Restore original page</button>' +
    '<a href="' + root + 'admin/index.html">Dashboard</a>';
  document.body.appendChild(bar);
  var state = bar.querySelector('.rk-state');
  var count = Object.keys(edits).length;
  state.textContent = count ? count + ' change' + (count === 1 ? '' : 's') + ' on this page' : '';
  if (!count) bar.querySelector('[data-rk="undo"]').hidden = true;

  var editing = false, dirty = false, layer = null;
  function btn(k) { return bar.querySelector('[data-rk="' + k + '"]'); }
  function block(e) {
    if (!editing || bar.contains(e.target) || (e.target.closest && e.target.closest('.rk-photo-btn'))) return;
    var t = e.target.closest && e.target.closest('a,button,summary,label,input[type=submit]');
    if (t) e.preventDefault();
  }
  document.addEventListener('click', block, true);
  document.addEventListener('submit', function (e) { if (editing) e.preventDefault(); }, true);
  document.addEventListener('keydown', function (e) { if (editing && e.key === 'Enter' && e.target.closest && e.target.closest('[data-rk-edit]') && !/^(P|LI|BLOCKQUOTE|DD)$/.test(e.target.tagName)) e.preventDefault(); }, true);

  function placePhotoButtons() {
    if (!layer) return;
    imgs.forEach(function (img, i) {
      var b = layer.children[i], r = img.getBoundingClientRect();
      var visible = r.width > 40 && r.height > 40 && getComputedStyle(img).visibility !== 'hidden';
      b.style.display = visible ? '' : 'none';
      var hd = document.querySelector('.site-header'), top = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0;
      b.style.top = (Math.max(r.top, top) + window.scrollY + 12) + 'px';
      b.style.left = (Math.max(r.left, 0) + window.scrollX + 12) + 'px';
    });
  }
  var raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; placePhotoButtons(); }); }

  function start() {
    editing = true; document.documentElement.classList.add('rk-editing');
    texts.forEach(function (el, i) {
      el.setAttribute('data-rk-edit', 't' + i); el.contentEditable = 'true'; el.spellcheck = true;
      el.addEventListener('input', markDirty);
    });
    layer = document.createElement('div');
    imgs.forEach(function (img, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rk-photo-btn'; b.textContent = 'Change photo';
      b.setAttribute('aria-label', 'Change photo ' + (i + 1) + (img.alt ? ': ' + img.alt : ''));
      b.addEventListener('click', function () {
        var f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
        f.onchange = function () {
          RK.adminReadImage(f.files[0], function (url) {
            img.src = url; img.removeAttribute('srcset');
            var alt = prompt('Describe this photo for people using screen readers (leave empty if it is decorative):', img.alt || '');
            if (alt !== null) img.alt = alt;
            img.setAttribute('data-rk-changed', '1'); markDirty(); schedule();
          });
        };
        f.click();
      });
      layer.appendChild(b);
    });
    document.body.appendChild(layer);
    placePhotoButtons();
    window.addEventListener('scroll', schedule, { passive: true }); window.addEventListener('resize', schedule);
    btn('toggle').hidden = true; btn('save').hidden = false; btn('cancel').hidden = false;
    state.textContent = 'Click any text to type. Use “Change photo” to upload.';
  }
  function markDirty() { dirty = true; state.textContent = 'Unsaved changes'; }
  function save() {
    var next = {};
    texts.forEach(function (el, i) {
      var html = el.innerHTML.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '');
      if (html !== original.t[i]) {
        var tmp = document.createElement('div'); tmp.innerHTML = original.t[i];
        next['t' + i] = { html: html, orig: sig(tmp.textContent) };
      }
    });
    imgs.forEach(function (img, i) {
      var prev = edits['i' + i];
      if (img.hasAttribute('data-rk-changed')) next['i' + i] = { src: img.getAttribute('src'), alt: img.getAttribute('alt'), orig: original.i[i].src };
      else if (prev) next['i' + i] = prev;
    });
    var copy = clone(all); if (Object.keys(next).length) copy[page] = next; else delete copy[page];
    if (!RK.adminStore(K.pages, copy)) return;
    dirty = false; location.reload();
  }
  btn('toggle').addEventListener('click', start);
  btn('save').addEventListener('click', save);
  btn('cancel').addEventListener('click', function () { if (!dirty || confirm('Discard the changes on this page?')) location.reload(); });
  btn('undo').addEventListener('click', function () {
    if (!confirm('Remove every text and photo change made on this page?')) return;
    var copy = clone(all); delete copy[page]; RK.adminStore(K.pages, copy); location.reload();
  });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
