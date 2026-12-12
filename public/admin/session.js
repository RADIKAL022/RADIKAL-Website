(() => {
  const panel = document.getElementById('admin-login');
  const message = document.getElementById('admin-login-message');
  const loading = document.querySelector('.admin-loading');

  const showLogin = (text) => {
    if (loading) loading.hidden = true;
    if (panel) panel.hidden = false;
    if (message) message.textContent = text;
  };

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target.closest('button, a') : null;
      if (!target) return;
      const label = [
        target.textContent,
        target.getAttribute('aria-label'),
        target.getAttribute('title'),
      ]
        .filter(Boolean)
        .join(' ')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
      if (/^(?:log ?out|sign ?out)$/.test(label)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        fetch('/api/cms/session', { method: 'DELETE', credentials: 'same-origin' }).finally(() =>
          window.location.assign('/admin'),
        );
      } else if (/^(?:log ?in|sign ?in)$/.test(label)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        window.location.assign('/api/auth?mode=storage');
      }
    },
    true,
  );

  fetch('/api/cms/session', { credentials: 'same-origin', cache: 'no-store' })
    .then(async (response) => {
      if (!response.ok) return false;
      const session = await response.json();
      return session.authenticated === true;
    })
    .then((authenticated) => {
      if (authenticated) {
        // Decap compares the next edit with its cached entry. Refresh that cache after publishing
        // through the proxy so a change back to the original text can be published immediately.
        window.CMS.getBackend('proxy').BackendClass.prototype.reloadEntriesAfterPersist = true;
        // The proxy backend has no token exchange; its auth gate is the HttpOnly server session.
        // Seed Decap's documented local auth store so it restores the user without a second click.
        localStorage.setItem('decap-cms-user', JSON.stringify({ backendName: 'proxy' }));
        window.CMS.init();
        return;
      }
      showLogin('Sign in with an authorised GitHub account to continue.');
    })
    .catch(() => showLogin('The editor session could not be checked. Try again or sign in.'));
})();
