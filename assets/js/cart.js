/* Cart page: line editing, totals, recommendations. */
(function (window, document) {
  'use strict';

  const { $, $$, productCard, initReveals, initStagger } = window.LG.ui;
  const { related, products } = window.LG.data;
  const { money, cart } = window.LG;

  const rows = $('[data-cart-rows]');
  if (!rows) return;

  function renderRecs() {
    const box = $('[data-cart-recs]');
    const lines = cart.lines;
    if (!lines.length) {
      box.hidden = true;
      return;
    }
    // Anchor on the most expensive piece in the bag, then bias the row toward
    // categories the bag doesn't already have — "goes well with" should
    // complete a look, not offer four more of the same thing.
    const anchor = lines.slice().sort((a, b) => b.unitPrice - a.unitPrice)[0];
    const inBag = new Set(lines.map((l) => l.handle));
    const bagCategories = new Set(lines.map((l) => l.product.category));
    const perCategory = {};
    const picks = related(anchor.handle, products.length)
      .filter((p) => !inBag.has(p.handle))
      .sort((a, b) => Number(bagCategories.has(a.category)) - Number(bagCategories.has(b.category)))
      .filter((p) => (perCategory[p.category] = (perCategory[p.category] || 0) + 1) <= 2)
      .slice(0, 4);
    if (!picks.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    $('[data-recs]').innerHTML = picks.map((p) => productCard(p)).join('');
    initStagger();
    initReveals();
  }

  function render() {
    const lines = cart.lines;
    $('[data-cart-layout]').hidden = !lines.length;
    $('[data-cart-empty]').hidden = !!lines.length;
    $('[data-cart-lede]').textContent = lines.length
      ? `${cart.count} item${cart.count === 1 ? '' : 's'} ready to go.`
      : 'Nothing in here yet.';

    if (lines.length) {
      rows.innerHTML = lines
        .map(
          (l) => `
<div class="cart-row" data-key="${l.key}">
  <a class="cart-row__media" href="product.html?handle=${l.handle}">
    <img src="${l.product.images[0]}" alt="${l.product.title}" loading="lazy" width="1000" height="1250">
  </a>
  <div>
    <h2 class="cart-row__title"><a href="product.html?handle=${l.handle}">${l.product.title}</a></h2>
    <p class="line-item__variant">${l.product.option ? l.product.option.name + ': ' + l.variant.title : l.product.categoryTitle} · ${money(l.unitPrice)} each</p>
    <div class="qty">
      <button type="button" data-qty="-1" aria-label="Decrease quantity of ${l.product.title}">−</button>
      <span aria-live="polite">${l.qty}</span>
      <button type="button" data-qty="1" aria-label="Increase quantity of ${l.product.title}">+</button>
    </div>
  </div>
  <p class="cart-row__price rupee">${money(l.lineTotal)}</p>
  <button class="icon-btn" type="button" data-remove aria-label="Remove ${l.product.title}">
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
  </button>
</div>`
        )
        .join('');

      const gap = cart.freeShippingGap();
      const target = cart.constants.FREE_SHIPPING_OVER;
      $('[data-ship-note]').innerHTML = gap
        ? `Add <strong class="rupee">${money(gap)}</strong> more for free delivery.`
        : 'Free delivery unlocked.';
      $('[data-ship-bar]').style.width = Math.min(100, (cart.subtotal / target) * 100) + '%';

      $('[data-sum-subtotal]').textContent = money(cart.subtotal);
      $('[data-sum-shipping]').textContent = cart.shipping ? money(cart.shipping) : 'Free';
      $('[data-sum-total]').textContent = money(cart.total('prepaid'));

      const savings = cart.savings;
      $('[data-sum-savings-row]').hidden = !savings;
      if (savings) $('[data-sum-savings]').textContent = '− ' + money(savings);
    }

    renderRecs();
  }

  rows.addEventListener('click', (e) => {
    const row = e.target.closest('[data-key]');
    if (!row) return;
    const key = row.dataset.key;
    if (e.target.closest('[data-remove]')) return cart.remove(key);
    const step = e.target.closest('[data-qty]');
    if (step) {
      const line = cart.lines.find((l) => l.key === key);
      if (line) cart.setQty(key, line.qty + Number(step.dataset.qty));
    }
  });

  $('[data-cart-clear]').addEventListener('click', () => cart.clear());

  cart.subscribe(render);
})(window, document);
