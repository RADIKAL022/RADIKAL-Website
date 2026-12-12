// This must run before Decap's bundle so it waits for the server-backed session check.
window.CMS_MANUAL_INIT = true;

(() => {
  const revisionsKey = 'radikal-cms-revisions';
  const readRevisions = () => {
    try {
      const value = JSON.parse(sessionStorage.getItem(revisionsKey) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  };
  const saveRevisions = (revisions) => {
    try {
      sessionStorage.setItem(revisionsKey, JSON.stringify(revisions));
    } catch {
      // Publishing still fails safely if the browser cannot retain the original revision.
    }
  };
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const requestUrl = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    if (requestUrl.pathname !== '/api/cms/proxy' || typeof init?.body !== 'string') {
      return originalFetch(input, init);
    }

    let payload;
    try {
      payload = JSON.parse(init.body);
    } catch {
      return originalFetch(input, init);
    }
    const revisions = readRevisions();
    if (payload.action === 'persistEntry' && Array.isArray(payload.params?.dataFiles)) {
      payload.params.dataFiles = payload.params.dataFiles.map((file) => ({
        ...file,
        revision: Object.hasOwn(revisions, file.path) ? revisions[file.path] : null,
      }));
      init = { ...init, body: JSON.stringify(payload) };
    }

    const response = await originalFetch(input, init);
    if (!response.ok) return response;

    try {
      const result = await response.clone().json();
      const observed = readRevisions();
      const remember = (entry, refresh = false) => {
        const path = entry?.file?.path || entry?.path;
        if (
          typeof path === 'string' &&
          (Number.isSafeInteger(entry?.revision) || entry?.revision === null) &&
          (refresh || !Object.hasOwn(observed, path))
        ) {
          observed[path] = entry.revision;
        }
      };
      if (Array.isArray(result)) result.forEach(remember);
      if (result && Array.isArray(result.entries)) result.entries.forEach(remember);
      if (result && Array.isArray(result.files)) result.files.forEach(remember);
      if (result && Array.isArray(result.revisions)) result.revisions.forEach(remember);
      if (payload.action === 'getEntry') remember(result, true);
      if (payload.action === 'persistEntry') {
        (result.files || []).forEach((entry) => remember(entry, true));
        if (result.path && Number.isInteger(result.revision)) remember(result, true);
      }
      saveRevisions(observed);
    } catch {
      // Leave the response untouched; the API enforces revision checks on every write.
    }
    return response;
  };
})();
