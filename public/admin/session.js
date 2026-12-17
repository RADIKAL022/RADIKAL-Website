(() => {
  const panel = document.getElementById('admin-login');
  const message = document.getElementById('admin-login-message');
  const loading = document.querySelector('.admin-loading');

  const say = (text, tone) => {
    if (!message) return;
    message.textContent = text;
    if (tone) message.dataset.tone = tone;
    else delete message.dataset.tone;
    // Errors interrupt a screen reader; ordinary guidance waits its turn.
    message.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  };

  const showLogin = (text) => {
    if (loading) loading.hidden = true;
    if (panel) panel.hidden = false;
    say(text);
  };

  // The editor session lasts a few hours. When it ends, every editor request answers 401 and
  // Decap would only show "Sign in to the editor first" errors. Go back to the login instead.
  // The guard stops a reload loop if something else keeps answering 401.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await nativeFetch(...args);
    if (response.status === 401) {
      const input = args[0];
      const url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
      const last = Number(sessionStorage.getItem('rk-session-redirect') || 0);
      if (
        url.origin === window.location.origin &&
        url.pathname.startsWith('/api/cms/') &&
        url.pathname !== '/api/cms/session' &&
        Date.now() - last > 15000
      ) {
        // Only leave when the session itself is really gone. A 401 for another reason would
        // otherwise reload the editor over and over.
        const check = await nativeFetch('/api/cms/session', {
          credentials: 'same-origin',
          cache: 'no-store',
        }).catch(() => null);
        if (check && check.status === 401) {
          sessionStorage.setItem('rk-session-redirect', String(Date.now()));
          window.location.assign('/admin');
        }
      }
    }
    return response;
  };

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target.closest('button, a') : null;
      // Our own login form is not Decap's "Sign in" button, whatever its label says.
      if (!target || target.closest('#admin-login')) return;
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
  const step = document.getElementById('admin-login-step');
  const back = document.getElementById('admin-login-back');
  if (form && emailInput && codeRow && codeInput && submit) {
    let codeSent = false;
    const startOver = (focus) => {
      codeSent = false;
      codeRow.hidden = true;
      codeInput.value = '';
      submit.textContent = 'Email me a code';
      if (back) back.hidden = true;
      if (step) step.textContent = 'Step 1 of 2 · Your email';
      say('Enter your editor email and we will send you a sign-in code.');
      if (focus) emailInput.focus();
    };
    // A mistyped address gets no email, so changing it starts again.
    emailInput.addEventListener('input', () => {
      if (codeSent) startOver(false);
    });
    back?.addEventListener('click', () => {
      startOver(true);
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
          say(result.error || 'Something went wrong. Try again.', 'error');
        } else if (codeSent) {
          window.location.assign('/admin');
          return;
        } else {
          codeSent = true;
          codeRow.hidden = false;
          submit.textContent = 'Sign in with this code';
          say(result.message || 'Check your email for the code.');
          if (step) step.textContent = 'Step 2 of 2 · Your code';
          if (back) back.hidden = false;
          codeInput.focus();
        }
      } catch {
        say('Could not reach the server. Try again.', 'error');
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
