/* Shop page: filtering, sorting and URL state. */
(function (window, document) {
  'use strict';

  const { $, $$, productCard, initReveals, initStagger } = window.LG.ui;
  const { products, CATEGORIES, COLLECTIONS } = window.LG.data;
  const { money } = window.LG;

  const grid = $('[data-shop-grid]');
  if (!grid) return;

  const MAX_PRICE = Math.max(...products.map((p) => p.price));
  const MIN_PRICE = Math.min(...products.map((p) => p.price));

  /* State lives in the URL so filtered views are shareable and the back
     button behaves — the same contract Shopify collection pages have. */
  const state = { category: '', collection: '', max: MAX_PRICE, sort: 'featured' };

  function readUrl() {
    const q = new URLSearchParams(location.search);
    state.category = q.get('category') || '';
    state.collection = q.get('collection') || '';
    state.sort = q.get('sort') || 'featured';
    const max = Number(q.get('max'));
    state.max = max >= MIN_PRICE && max <= MAX_PRICE ? max : MAX_PRICE;
  }

  function writeUrl(push) {
    const q = new URLSearchParams();
    if (state.category) q.set('category', state.category);
    if (state.collection) q.set('collection', state.collection);
    if (state.sort !== 'featured') q.set('sort', state.sort);
    if (state.max < MAX_PRICE) q.set('max', state.max);
    const url = location.pathname + (q.toString() ? '?' + q : '');
    history[push ? 'pushState' : 'replaceState'](null, '', url);
  }

  /* ------------------------------------------------------------ compute */

  function matching() {
    return products.filter(
      (p) =>
        (!state.category || p.category === state.category) &&
        (!state.collection || p.collections.includes(state.collection)) &&
        p.price <= state.max
    );
  }

  const SORTS = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    new: (a, b) => Number(b.collections.includes('new')) - Number(a.collections.includes('new')),
    // Featured: bestsellers first, then by how much people talk about them.
    featured: (a, b) =>
      Number(b.collections.includes('bestsellers')) - Number(a.collections.includes('bestsellers')) ||
      b.reviews - a.reviews,
  };

  /* ------------------------------------------------------------- render */

  function countFor(fn) {
    return products.filter(fn).length;
  }

  function renderFilters() {
    const cats = $('[data-filter-categories]');
    cats.innerHTML =
      `<button type="button" data-cat="" aria-pressed="${!state.category}">All pieces <em>${products.length}</em></button>` +
      CATEGORIES.map(
        (c) =>
          `<button type="button" data-cat="${c.handle}" aria-pressed="${state.category === c.handle}">${c.title} <em>${countFor(
            (p) => p.category === c.handle
          )}</em></button>`
      ).join('');

    const cols = $('[data-filter-collections]');
    cols.innerHTML =
      `<button type="button" data-col="" aria-pressed="${!state.collection}">Any <em>${products.length}</em></button>` +
      COLLECTIONS.map(
        (c) =>
          `<button type="button" data-col="${c.handle}" aria-pressed="${state.collection === c.handle}">${c.title} <em>${countFor(
            (p) => p.collections.includes(c.handle)
          )}</em></button>`
      ).join('');

    $('[data-filter-price]').value = state.max;
    $('[data-price-label]').textContent = money(state.max);
    $('[data-sort]').value = state.sort;
  }

  function renderChips() {
    const chips = [];
    if (state.category) {
      const c = CATEGORIES.find((x) => x.handle === state.category);
      chips.push(['category', c ? c.title : state.category]);
    }
    if (state.collection) {
      const c = COLLECTIONS.find((x) => x.handle === state.collection);
      chips.push(['collection', c ? c.title : state.collection]);
    }
    if (state.max < MAX_PRICE) chips.push(['max', 'Under ' + money(state.max)]);

    $('[data-chips]').innerHTML = chips
      .map(
        ([key, label]) =>
          `<button class="chip" type="button" data-chip="${key}">${label}
             <svg width="9" height="9" viewBox="0 0 9 9" fill="none" aria-hidden="true"><path d="M1 1l7 7M8 1L1 8" stroke="currentColor" stroke-width="1.2"/></svg>
             <span class="sr-only">Remove filter</span>
           </button>`
      )
      .join('');
  }

  function renderHeading() {
    const cat = CATEGORIES.find((c) => c.handle === state.category);
    const col = COLLECTIONS.find((c) => c.handle === state.collection);
    const chosen = col || cat;
    $('[data-shop-title]').textContent = chosen ? chosen.title : 'All Designs';
    if (chosen && chosen.blurb) $('[data-shop-blurb]').textContent = chosen.blurb;
    $('[data-crumb]').textContent = chosen ? chosen.title : 'Shop';
    document.title = (chosen ? chosen.title : 'Shop All Designs') + ' — Lotus Gold Jewellery';
  }

  function render() {
    const found = matching().sort(SORTS[state.sort] || SORTS.featured);
    grid.innerHTML = found.map((p) => productCard(p)).join('');
    grid.hidden = !found.length;
    $('[data-shop-empty]').hidden = !!found.length;
    $('[data-shop-count]').textContent =
      found.length === products.length
        ? `${found.length} designs`
        : `${found.length} of ${products.length} designs`;

    renderFilters();
    renderChips();
    renderHeading();
    initStagger();
    initReveals();
  }

  function update(push) {
    writeUrl(push);
    render();
  }

  /* -------------------------------------------------------------- wire */

  $('[data-filter-categories]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    state.category = b.dataset.cat;
    update(true);
  });

  $('[data-filter-collections]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-col]');
    if (!b) return;
    state.collection = b.dataset.col;
    update(true);
  });

  $('[data-filter-price]').addEventListener('input', (e) => {
    state.max = Number(e.target.value);
    $('[data-price-label]').textContent = money(state.max);
    update(false);
  });

  $('[data-sort]').addEventListener('change', (e) => {
    state.sort = e.target.value;
    update(false);
  });

  $('[data-chips]').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip]');
    if (!chip) return;
    if (chip.dataset.chip === 'max') state.max = MAX_PRICE;
    else state[chip.dataset.chip] = '';
    update(true);
  });

  $$('[data-filter-clear]').forEach((b) =>
    b.addEventListener('click', () => {
      state.category = '';
      state.collection = '';
      state.max = MAX_PRICE;
      state.sort = 'featured';
      update(true);
    })
  );

  window.addEventListener('popstate', () => {
    readUrl();
    render();
  });

  /* Filters become a slide-over below 900px. */
  const panel = $('[data-filters]');
  const closeBtn = $('[data-filters-close]');
  const setPanel = (on) => {
    panel.classList.toggle('is-open', on);
    document.body.classList.toggle('is-locked', on);
    $('[data-scrim]').classList.toggle('is-open', on);
    closeBtn.style.display = on ? 'grid' : 'none';
  };
  $('[data-filters-open]').addEventListener('click', () => setPanel(true));
  closeBtn.addEventListener('click', () => setPanel(false));
  $('[data-scrim]').addEventListener('click', () => setPanel(false));

  readUrl();
  render();
})(window, document);
