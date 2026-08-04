/* Store locator cards. */
(function (window, document) {
  'use strict';

  const { $, initReveals, initStagger, waLink } = window.LG.ui;
  const { STORES } = window.LG.data;

  const wrap = $('[data-stores]');
  if (!wrap) return;

  wrap.innerHTML = STORES.map(
    (s) => `
<article class="store-card" data-reveal id="${s.id}">
  <div class="store-card__media">
    <img src="${s.image}" alt="${s.name} storefront" loading="lazy" width="1600" height="900">
  </div>
  <div class="store-card__body">
    <h2 style="font-size:var(--step-2)">${s.name.replace('Lotus Gold — ', '')}</h2>
    <p class="muted" style="font-size:var(--step--1)">${s.address}</p>
    <p style="font-size:var(--step--1);color:var(--ink-soft)">${s.note}</p>
    <div class="store-card__hours">
      ${s.hours.map(([d, h]) => `<div><span>${d}</span><span>${h}</span></div>`).join('')}
    </div>
    <p style="font-size:var(--step--1)"><a class="link" href="tel:${s.phone.replace(/\s/g, '')}">${s.phone}</a></p>
    <div class="store-card__actions">
      <a class="btn btn--sm" href="${s.maps}" target="_blank" rel="noopener">Get directions</a>
      <a class="btn btn--sm btn--wa" href="${waLink(s.whatsapp, `Hi Lotus Gold ${s.id}, I have a question.`)}" target="_blank" rel="noopener">WhatsApp</a>
    </div>
  </div>
</article>`
  ).join('');

  initStagger();
  initReveals();
})(window, document);
