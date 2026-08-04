/* Product detail: gallery, 3D preview, variants, add to cart. */
(function (window, document) {
  'use strict';

  const { $, $$, ICON, toast, stars, productCard, openDrawer, initReveals, initStagger, waLink } = window.LG.ui;
  const { byHandle, related, STORES } = window.LG.data;
  const { money, cart } = window.LG;

  const handle = new URLSearchParams(location.search).get('handle');
  const product = handle ? byHandle[handle] : null;

  if (!product) {
    $('[data-pdp-missing]').hidden = false;
    return;
  }
  $('[data-pdp]').hidden = false;

  /* The ring model is a real ring; showing it for a necklace would be a lie.
     Bangles reuse the same band with the stone setting removed. */
  const PIECE_3D = { rings: 'ring', bangles: 'band' }[product.category] || null;

  let variant = product.variants.find((v) => v.available) || product.variants[0];
  let qty = 1;

  /* ------------------------------------------------------------ header */

  document.title = `${product.title} — Lotus Gold Jewellery`;
  $('[data-crumb-title]').textContent = product.title;
  $('[data-crumb-shop]').href = `shop.html?category=${product.category}`;
  $('[data-crumb-shop]').textContent = product.categoryTitle;
  $('[data-p-category]').textContent = product.categoryTitle;
  $('[data-p-title]').textContent = product.title;
  $('[data-p-blurb]').textContent = product.blurb;
  $('[data-p-rating]').innerHTML = `${stars(product.rating)} <span>${product.rating} · ${product.reviews} reviews</span>`;
  $('[data-p-guarantee]').textContent = product.collections.includes('premium-anti-tarnish')
    ? '12-month anti-tarnish guarantee on this piece'
    : 'Anti-tarnish finish · nickel-free and lead-free';

  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
  $('[data-p-price]').innerHTML =
    `<span class="rupee">${money(product.price)}</span>` +
    (product.compareAt ? `<del class="rupee">${money(product.compareAt)}</del>` : '') +
    (off ? `<span class="badge badge--sale">Save ${off}%</span>` : '');

  /* ----------------------------------------------------------- gallery */

  const VIEW_LABELS = ['Front', 'Angled', 'Detail', 'Worn'];
  const stage = $('[data-gallery-stage]');
  const thumbs = $('[data-gallery-thumbs]');

  const panels = product.images
    .map(
      (src, i) => `
<div class="gallery__panel${i === 0 ? ' is-on' : ''}" data-panel="${i}" role="tabpanel" aria-label="${VIEW_LABELS[i]} view">
  <img src="${src}" alt="${product.title} — ${VIEW_LABELS[i].toLowerCase()} view" ${i === 0 ? '' : 'loading="lazy"'} width="1000" height="1250">
</div>`
    )
    .join('');

  stage.innerHTML =
    panels +
    (PIECE_3D
      ? `<div class="gallery__panel" data-panel="3d" role="tabpanel" aria-label="Interactive 3D preview">
           <canvas data-3d-canvas></canvas>
           <span class="badge gallery__spin-hint">Drag to turn</span>
         </div>`
      : '');

  thumbs.innerHTML =
    product.images
      .map(
        (src, i) => `
<button class="thumb" type="button" role="tab" data-thumb="${i}" aria-selected="${i === 0}" aria-label="${VIEW_LABELS[i]} view">
  <img src="${src}" alt="" loading="lazy" width="1000" height="1250">
</button>`
      )
      .join('') +
    (PIECE_3D
      ? `<button class="thumb thumb--360" type="button" role="tab" data-thumb="3d" aria-selected="false">
           <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><ellipse cx="9" cy="9" rx="8" ry="4" stroke="currentColor" stroke-width="1.2"/><path d="M9 1a8 8 0 010 16A8 8 0 019 1z" stroke="currentColor" stroke-width="1.2"/></svg>
           360°
         </button>`
      : '');

  let viewer = null;

  function showPanel(key) {
    $$('[data-panel]', stage).forEach((p) => p.classList.toggle('is-on', p.dataset.panel === key));
    $$('[data-thumb]', thumbs).forEach((t) => t.setAttribute('aria-selected', String(t.dataset.thumb === key)));

    if (key === '3d') {
      // Mount on first open so a page view that never touches 3D never pays for it.
      if (!viewer && window.LG.gl) {
        viewer = window.LG.gl.mount($('[data-3d-canvas]'), {
          stone: product.stone,
          piece: PIECE_3D,
          spin: true,
          drag: true,
          dust: 60,
          exposure: 1.04,
          distance: 4.3,
          scale: 0.78,
        });
        if (!viewer) $('.gallery__spin-hint').textContent = '3D preview unavailable';
      }
      viewer?.setSpin(true);
    } else {
      viewer?.setSpin(false);
    }
  }

  thumbs.addEventListener('click', (e) => {
    const t = e.target.closest('[data-thumb]');
    if (t) showPanel(t.dataset.thumb);
  });

  /* ---------------------------------------------------------- variants */

  function renderVariants() {
    if (!product.option) return;
    const box = $('[data-p-options]');
    box.hidden = false;
    $('[data-p-option-label]').textContent = `${product.option.name}: ${variant.title}`;
    $('[data-p-option-hint]').textContent = product.option.hint;
    $('[data-p-swatches]').innerHTML = product.variants
      .map(
        (v) =>
          `<button class="swatch" type="button" data-variant="${v.id}" aria-pressed="${v.id === variant.id}" ${
            v.available ? '' : 'disabled aria-label="' + v.title + ' — out of stock"'
          }>${v.title}</button>`
      )
      .join('');
  }

  $('[data-p-swatches]')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-variant]');
    if (!b || b.disabled) return;
    variant = product.variants.find((v) => v.id === b.dataset.variant);
    renderVariants();
    renderBuy();
  });

  /* -------------------------------------------------------------- buy */

  function renderBuy() {
    $('[data-p-qty-value]').textContent = qty;
    const add = $('[data-p-add]');
    add.textContent = variant.available ? 'Add to bag' : 'Out of stock';
    add.toggleAttribute('disabled', !variant.available);

    const label = product.option ? ` (${product.option.name}: ${variant.title})` : '';
    $('[data-p-whatsapp]').href = waLink(
      STORES[0].whatsapp,
      `Hi Lotus Gold, I'd like to order:\n${product.title}${label}\nSKU ${product.sku} — ${money(product.price)}\nQuantity: ${qty}`
    );
  }

  $$('[data-p-qty]').forEach((b) =>
    b.addEventListener('click', () => {
      qty = Math.max(1, Math.min(99, qty + Number(b.dataset.pQty)));
      renderBuy();
    })
  );

  $('[data-p-add]').addEventListener('click', () => {
    const line = cart.add(product.handle, variant.id, qty);
    if (!line) return toast('That size is out of stock right now.');
    toast(`${product.title} added to your bag.`);
    openDrawer();
  });

  /* -------------------------------------------------------- accordions */

  const sizeGuide =
    product.category === 'rings'
      ? `<p>Indian ring sizes run from 12 to 20 here. To measure: wrap a strip of paper round the finger, mark where it meets, and match the length below.</p>
         <table class="tier-table" style="margin-top:.8rem">
           <tr><th>Size</th><th>Inner circumference</th></tr>
           <tr><td>12</td><td>51.8 mm</td></tr>
           <tr><td>14</td><td>54.4 mm</td></tr>
           <tr><td>16</td><td>57.0 mm</td></tr>
           <tr><td>18</td><td>59.5 mm</td></tr>
           <tr><td>20</td><td>62.1 mm</td></tr>
         </table>`
      : null;

  const sections = [
    ['Product details', `<ul>${product.details.map((d) => `<li>${d}</li>`).join('')}</ul>`],
    ['Care instructions', `<ul>${product.care.map((d) => `<li>${d}</li>`).join('')}</ul>`],
    [
      'Delivery &amp; returns',
      `<ul>
         <li>Dispatched from Banswara within 2 working days</li>
         <li>Delivery in 3–7 working days across India</li>
         <li>Free delivery over ₹999, otherwise ₹49</li>
         <li>Cash on delivery available (+₹30)</li>
         <li>7-day returns on unworn pieces in original packaging</li>
       </ul>`,
    ],
  ];
  if (sizeGuide) sections.splice(1, 0, ['Size guide', sizeGuide]);

  $('[data-p-accordion]').innerHTML = sections
    .map(
      ([title, body], i) => `
<div class="accordion__item">
  <button class="accordion__btn" type="button" aria-expanded="${i === 0}">
    ${title}
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
  </button>
  <div class="accordion__panel" data-open="${i === 0}"><div>${body}</div></div>
</div>`
    )
    .join('');

  $$('[data-p-accordion] .accordion__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const panel = btn.nextElementSibling;
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.dataset.open = String(!open);
    });
  });

  /* ---------------------------------------------------------- related */

  const rel = related(product.handle, 4);
  if (rel.length) {
    $('[data-related-section]').hidden = false;
    $('[data-related]').innerHTML = rel.map((p) => productCard(p)).join('');
  }

  /* ------------------------------------------------------- rich result */

  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.blurb,
    sku: product.sku,
    image: product.images,
    brand: { '@type': 'Brand', name: 'Lotus Gold Jewellery' },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviews,
    },
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'INR',
      availability: product.variants.some((v) => v.available)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  });
  document.head.appendChild(ld);

  renderVariants();
  renderBuy();
  initStagger();
  initReveals();
})(window, document);
