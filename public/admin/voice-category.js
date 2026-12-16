// @ts-check
/**
 * Decap select widget for article categories, loaded from the shared Voice document so new
 * categories published in the Article categories collection are available without rebuilding CMS
 * config.
 */
(function () {
  const w = /** @type {any} */ (window);
  const CMS = w.CMS;
  const h = w.h;
  const createClass = w.createClass;
  if (!CMS || !h || !createClass) return;

  let categoriesRequest = null;
  function getCategories() {
    if (!categoriesRequest) {
      categoriesRequest = fetch('/api/cms/content?path=content%2Fvoice.json', {
        credentials: 'same-origin',
        cache: 'no-store',
      })
        .then(async (response) => {
          if (!response.ok) throw new Error(`Request failed (${response.status})`);
          const record = await response.json();
          if (!record || typeof record.raw !== 'string') {
            throw new Error('The Voice data was not returned.');
          }
          const content = JSON.parse(record.raw);
          if (!Array.isArray(content.categories)) {
            throw new Error('Article categories are missing from the Voice data.');
          }
          const categories = content.categories.filter(
            (category) =>
              category &&
              typeof category.id === 'string' &&
              typeof category.label === 'string' &&
              category.id.trim() &&
              category.label.trim(),
          );
          if (categories.length === 0) throw new Error('No article categories are available.');
          return categories;
        })
        .catch((error) => {
          categoriesRequest = null;
          throw error;
        });
    }
    return categoriesRequest;
  }

  const VoiceCategoryControl = createClass({
    getInitialState() {
      return { categories: [], loading: true, error: '' };
    },

    componentDidMount() {
      this.mounted = true;
      this.loadCategories();
    },

    componentWillUnmount() {
      this.mounted = false;
    },

    loadCategories() {
      this.setState({ loading: true, error: '' });

      getCategories()
        .then((categories) => {
          if (!this.mounted) return;
          this.setState({ categories, loading: false, error: '' });
        })
        .catch((error) => {
          if (!this.mounted) return;
          const detail = error instanceof Error ? error.message : String(error);
          this.setState({
            categories: [],
            loading: false,
            error: `Could not load article categories: ${detail}`,
          });
        });
    },

    render() {
      const value = String(this.props.value ?? '');
      const found = this.state.categories.some((category) => category.id === value);
      return h(
        'div',
        { className: 'rk-voice-category-widget', 'aria-busy': this.state.loading },
        h(
          'select',
          {
            id: this.props.forID,
            className: 'rk-voice-category-widget__select',
            value,
            disabled: this.state.loading || Boolean(this.state.error),
            onChange: (event) => this.props.onChange(event.target.value),
          },
          !value
            ? h(
                'option',
                { value: '' },
                this.state.loading ? 'Loading categories…' : 'Choose a category',
              )
            : null,
          value && !found ? h('option', { value }, `${value} (not in Article categories)`) : null,
          this.state.categories.map((category) =>
            h(
              'option',
              { key: category.id, value: category.id },
              `${category.label} (${category.id})`,
            ),
          ),
        ),
        this.state.loading
          ? h(
              'p',
              { className: 'rk-voice-category-widget__message', role: 'status' },
              'Loading article categories…',
            )
          : null,
        this.state.error
          ? h(
              'div',
              { className: 'rk-voice-category-widget__error', role: 'alert' },
              h('p', null, this.state.error),
              h('button', { type: 'button', onClick: () => this.loadCategories() }, 'Try again'),
            )
          : null,
      );
    },
  });

  CMS.registerWidget('voiceCategory', VoiceCategoryControl);
})();
