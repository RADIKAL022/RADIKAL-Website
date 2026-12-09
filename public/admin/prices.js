// @ts-check
/**
 * The "Prices" screen: two small table widgets, so every price on the site can be edited in one
 * place like the design's dashboard (instead of one nested form per price).
 *
 * - `priceTable` edits `plans` in content/shop.json: one row per bag, one price per plan length.
 *   An empty box removes that price, and a bag with no prices shows "register interest" on the site.
 * - `productPrices` edits `products`: one row per product with its price.
 *
 * Plain browser script (no build step) using the `CMS`, `h` and `createClass` globals of Decap.
 * Both widgets change only prices: every other key of the bag or product is passed through.
 */
(function () {
  const w = /** @type {any} */ (window);
  const CMS = w.CMS;
  const h = w.h;
  const createClass = w.createClass;
  if (!CMS || !h || !createClass) return;

  /** Decap hands over Immutable values; work on plain copies and hand back plain data. */
  const plain = (value) => {
    const data = value && typeof value.toJS === 'function' ? value.toJS() : value;
    return data ? JSON.parse(JSON.stringify(data)) : data;
  };

  /** Turns what was typed into a price, or null when the box is empty or not a price. */
  const parsePrice = (text) => {
    const trimmed = String(text).trim().replace(',', '.');
    if (!trimmed) return null;
    const number = Number(trimmed);
    return Number.isFinite(number) && number >= 0 ? number : null;
  };

  const priceInput = (key, current, onCommit, label) =>
    h(
      'span',
      { className: 'rk-price-box', key },
      h('span', { 'aria-hidden': 'true' }, '$'),
      h('input', {
        type: 'text',
        inputMode: 'decimal',
        defaultValue: current === undefined || current === null ? '' : String(current),
        placeholder: 'Not set',
        'aria-label': label,
        onChange: (event) => {
          onCommit(event.target.value);
        },
      }),
    );

  const PriceTableControl = createClass({
    render: function () {
      const plans = plain(this.props.value) || {};
      const terms = plans.terms || [];
      const tiers = plans.tiers || [];
      const onChange = this.props.onChange;
      const setPrice = (tierIndex, months, text) => {
        const next = plain(this.props.value) || {};
        const tier = next.tiers[tierIndex];
        const rest = (tier.prices || []).filter((entry) => entry.months !== months);
        const price = parsePrice(text);
        if (price !== null) rest.push({ months, price });
        rest.sort((a, b) => a.months - b.months);
        tier.prices = rest;
        onChange(next);
      };
      return h(
        'div',
        { className: 'rk-prices' },
        h(
          'table',
          null,
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, 'Bag'),
              terms.map((term) => h('th', { scope: 'col', key: term.months }, term.label)),
            ),
          ),
          h(
            'tbody',
            null,
            tiers.map((tier, tierIndex) => {
              const prices = tier.prices || [];
              return h(
                'tr',
                { key: tier.id || tierIndex },
                h(
                  'th',
                  { scope: 'row' },
                  h('strong', null, tier.name),
                  prices.length === 0
                    ? h(
                        'span',
                        { className: 'rk-price-note' },
                        'No price yet: shows \u201cregister interest\u201d',
                      )
                    : null,
                ),
                terms.map((term) => {
                  const found = prices.find((entry) => entry.months === term.months);
                  return h(
                    'td',
                    { key: term.months },
                    priceInput(
                      tier.id + term.months,
                      found && found.price,
                      (text) => {
                        setPrice(tierIndex, term.months, text);
                      },
                      tier.name + ', ' + term.label + ', price per month in US dollars',
                    ),
                  );
                }),
              );
            }),
          ),
        ),
        h(
          'p',
          { className: 'rk-prices-hint' },
          'Price per month in US dollars. Leave a box empty for no price.',
        ),
      );
    },
  });

  const ProductPricesControl = createClass({
    render: function () {
      const products = plain(this.props.value) || [];
      const onChange = this.props.onChange;
      return h(
        'div',
        { className: 'rk-prices' },
        h(
          'table',
          null,
          h(
            'thead',
            null,
            h('tr', null, h('th', { scope: 'col' }, 'Product'), h('th', { scope: 'col' }, 'Price')),
          ),
          h(
            'tbody',
            null,
            products.map((product, index) =>
              h(
                'tr',
                { key: product.id || index },
                h('th', { scope: 'row' }, product.name),
                h(
                  'td',
                  null,
                  priceInput(
                    product.id || String(index),
                    product.price,
                    (text) => {
                      const price = parsePrice(text);
                      if (price === null) return;
                      const next = plain(this.props.value) || [];
                      next[index].price = price;
                      onChange(next);
                    },
                    product.name + ', price in US dollars',
                  ),
                ),
              ),
            ),
          ),
        ),
        h(
          'p',
          { className: 'rk-prices-hint' },
          'Price in US dollars. A product always needs a price.',
        ),
      );
    },
  });

  CMS.registerWidget('priceTable', PriceTableControl);
  CMS.registerWidget('productPrices', ProductPricesControl);
})();
