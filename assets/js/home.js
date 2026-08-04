/* Home page: 3D hero, bestseller grid, store teaser. */
(function (window, document) {
  'use strict';

  const { $, $$, productCard, initReveals, initStagger, waLink } = window.LG.ui;
  const { products, STORES } = window.LG.data;

  /* --------------------------------------------------------- 3D hero */

  const canvas = $('[data-hero-canvas]');
  if (canvas && window.LG.gl) {
    const scene = window.LG.gl.mount(canvas, {
      stone: 'emerald',
      spin: true,
      parallax: true,
      dust: 220,
      exposure: 1.06,
      distance: 4.3,
      scale: 0.6,
    });
    // Only advertise the interaction if it actually mounted.
    if (scene && window.matchMedia('(hover: hover)').matches) {
      const hint = $('[data-hero-hint]');
      if (hint) hint.hidden = false;
    }
  }

  /* --------------------------------------------------- bestseller grid */

  const grid = $('[data-bestsellers]');
  if (grid) {
    const picks = products
      .filter((p) => p.collections.includes('bestsellers'))
      .sort((a, b) => b.reviews - a.reviews)
      .slice(0, 4);
    grid.innerHTML = picks.map((p) => productCard(p)).join('');
  }

  /* -------------------------------------------------------- store teaser */

  const teaser = $('[data-store-teaser]');
  if (teaser) {
    teaser.innerHTML = STORES.map(
      (s) => `
<article class="store-card" data-reveal>
  <div class="store-card__media">
    <img src="${s.image}" alt="${s.name} storefront" loading="lazy" width="1600" height="900">
  </div>
  <div class="store-card__body">
    <h3 style="font-size:var(--step-2)">${s.name.replace('Lotus Gold — ', '')}</h3>
    <p class="muted" style="font-size:var(--step--1)">${s.address}</p>
    <div class="store-card__hours">
      ${s.hours.map(([d, h]) => `<div><span>${d}</span><span>${h}</span></div>`).join('')}
    </div>
    <div class="store-card__actions">
      <a class="btn btn--sm btn--ghost" href="${s.maps}" target="_blank" rel="noopener">Get directions</a>
      <a class="btn btn--sm btn--wa" href="${waLink(s.whatsapp, `Hi Lotus Gold ${s.id}, I have a question.`)}" target="_blank" rel="noopener">WhatsApp</a>
    </div>
  </div>
</article>`
    ).join('');
  }

  // Cards were injected after the shared init ran — wire the new nodes up.
  initStagger();
  initReveals();
})(window, document);
