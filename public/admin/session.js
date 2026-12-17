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
        window.location.assign('/admin');
      }
    },
    true,
  );

  // Email-code login: first ask for a code, then swap it for the editor session cookie.
  const form = document.getElementById('admin-login-form');
  const emailInput = document.getElementById('admin-login-email');
  const codeRow = document.getElementById('admin-login-code-row');
  const codeInput = document.getElementById('admin-login-code');
  const submit = document.getElementById('admin-login-submit');
  if (form && emailInput && codeRow && codeInput && submit) {
    let codeSent = false;
    // A mistyped address gets no email, so changing it starts again.
    emailInput.addEventListener('input', () => {
      if (!codeSent) return;
      codeSent = false;
      codeRow.hidden = true;
      codeInput.value = '';
      submit.textContent = 'Email me a code';
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const response = await fetch('/api/admin-login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            codeSent
              ? { action: 'verify_code', email: emailInput.value, code: codeInput.value.trim() }
              : { action: 'request_code', email: emailInput.value },
          ),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (message) message.textContent = result.error || 'Something went wrong. Try again.';
        } else if (codeSent) {
          window.location.assign('/admin');
          return;
        } else {
          codeSent = true;
          codeRow.hidden = false;
          submit.textContent = 'Sign in';
          if (message) message.textContent = result.message || 'Check your email for the code.';
          codeInput.focus();
        }
      } catch {
        if (message) message.textContent = 'Could not reach the server. Try again.';
      } finally {
        submit.disabled = false;
      }
    });
  }

  // Only the development server says yes to this; hosted sites never show the button.
  function offerLocalSignIn() {
    if (!form || document.getElementById('admin-login-local')) return;
    fetch('/api/admin-login/local', { cache: 'no-store' })
      .then((response) => response.json())
      .then((result) => {
        if (!result.available) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'admin-login-local';
        button.textContent = 'Sign in on this computer (no email)';
        button.addEventListener('click', async () => {
          button.disabled = true;
          const response = await fetch('/api/admin-login/local', {
            method: 'POST',
            credentials: 'same-origin',
          });
          if (response.ok) window.location.assign('/admin');
          else button.disabled = false;
        });
        form.append(button);
      })
      .catch(() => {});
  }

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
      showLogin('Enter your editor email and we will send you a sign-in code.');
      offerLocalSignIn();
    })
    .catch(() => showLogin('The editor session could not be checked. Try again or sign in.'));
})();
