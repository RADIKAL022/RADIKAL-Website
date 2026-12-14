// Decap's built-in library only lists files inside media_folder. This library lets editors choose
// the site's existing public images as well as uploaded R2 images without copying either asset.
(() => {
  const cms = window.CMS;
  if (!cms?.registerMediaLibrary) return;

  cms.registerMediaLibrary({
    name: 'radikal',
    init({ handleInsert }) {
      const dialog = document.createElement('dialog');
      dialog.className = 'rk-media-dialog';
      dialog.setAttribute('aria-labelledby', 'rk-media-title');
      dialog.innerHTML = `
        <div class="rk-media-shell">
          <header class="rk-media-header">
            <h2 class="rk-media-title" id="rk-media-title">Choose an image</h2>
            <button class="rk-media-close" type="button" aria-label="Close">×</button>
          </header>
          <div class="rk-media-toolbar">
            <input class="rk-media-search" type="search" placeholder="Search images" aria-label="Search images">
            <label class="rk-media-upload">
              Upload image
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">
            </label>
            <span class="rk-media-count"></span>
          </div>
          <p class="rk-media-status" role="status" aria-live="polite"></p>
          <div class="rk-media-grid" aria-label="Images"></div>
          <footer class="rk-media-footer">
            <button class="rk-media-cancel" type="button">Cancel</button>
          </footer>
        </div>`;
      document.body.append(dialog);

      const search = dialog.querySelector('.rk-media-search');
      const upload = dialog.querySelector('input[type="file"]');
      const count = dialog.querySelector('.rk-media-count');
      const status = dialog.querySelector('.rk-media-status');
      const grid = dialog.querySelector('.rk-media-grid');
      let files = [];
      let controlId;

      const close = () => {
        if (dialog.open) dialog.close();
      };

      const showStatus = (message) => {
        status.textContent = message;
      };

      const draw = () => {
        const query = search.value.trim().toLowerCase();
        const matches = files.filter((file) =>
          `${file.name} ${file.path}`.toLowerCase().includes(query),
        );
        count.textContent = `${matches.length} ${matches.length === 1 ? 'image' : 'images'}`;
        grid.replaceChildren();
        if (matches.length === 0) {
          showStatus(query ? 'No images match that search.' : 'No images are available.');
          return;
        }
        showStatus('');
        for (const file of matches) {
          const card = document.createElement('button');
          card.className = 'rk-media-card';
          card.type = 'button';
          card.setAttribute('aria-label', `Choose ${file.name}`);
          const image = document.createElement('img');
          image.src = file.url;
          image.alt = '';
          image.loading = 'lazy';
          const name = document.createElement('span');
          name.className = 'rk-media-name';
          name.textContent = file.name;
          card.append(image, name);
          card.addEventListener('click', () => {
            if (controlId) handleInsert(file.path);
            close();
          });
          grid.append(card);
        }
      };

      async function loadCatalog() {
        showStatus('Loading images…');
        grid.replaceChildren();
        const response = await fetch('/api/cms/proxy', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'getMediaCatalog' }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load the image library.');
        files = Array.isArray(result) ? result : [];
        draw();
      }

      async function uploadFile(file) {
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) {
          showStatus('Images must be 8 MB or smaller.');
          return;
        }
        showStatus('Uploading image…');
        upload.disabled = true;
        try {
          const form = new FormData();
          form.set('file', file);
          const response = await fetch('/api/cms/media', {
            method: 'POST',
            credentials: 'same-origin',
            body: form,
          });
          const result = await response.json();
          if (!response.ok) {
            throw new Error(
              result.error ||
                'Image storage is unavailable. Existing images can still be selected.',
            );
          }
          const saved = {
            id: result.path,
            name: result.name || String(result.path).split('/').pop(),
            path: result.path,
            url: result.url,
            displayURL: result.url,
            size: result.size,
          };
          files = [saved, ...files.filter((item) => item.path !== saved.path)];
          if (controlId) handleInsert(saved.path);
          close();
        } catch (error) {
          showStatus(error instanceof Error ? error.message : 'Could not upload the image.');
        } finally {
          upload.disabled = false;
          upload.value = '';
        }
      }

      search.addEventListener('input', draw);
      upload.addEventListener('change', () => void uploadFile(upload.files?.[0]));
      dialog.querySelector('.rk-media-close').addEventListener('click', close);
      dialog.querySelector('.rk-media-cancel').addEventListener('click', close);
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        close();
      });
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) close();
      });

      const show = async ({ id } = {}) => {
        controlId = id;
        search.value = '';
        const standalone = !id;
        dialog.querySelector('.rk-media-title').textContent = standalone
          ? 'Media library'
          : 'Choose an image';
        if (!dialog.open) dialog.showModal();
        search.focus();
        try {
          await loadCatalog();
        } catch (error) {
          showStatus(error instanceof Error ? error.message : 'Could not load the image library.');
        }
      };

      return {
        show,
        hide: close,
        onClearControl: ({ id } = {}) => {
          if (id === controlId) close();
        },
        onRemoveControl: ({ id } = {}) => {
          if (id === controlId) close();
        },
        // This editor opens the library from image fields only. Returning false keeps Decap from
        // opening a second, unattached browse dialog when its standalone-library hook runs.
        enableStandalone: () => false,
      };
    },
  });
})();
