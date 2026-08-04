/* Checkout: totals that react to the payment method, then a mock confirmation. */
(function (window, document) {
  'use strict';

  const { $, $$, initValidation, waLink } = window.LG.ui;
  const { STORES } = window.LG.data;
  const { money, cart } = window.LG;

  const form = $('[data-checkout-form]');
  if (!form) return;

  const method = () => $('input[name="payment"]:checked')?.dataset.payment || 'prepaid';

  function renderTotals() {
    const cod = method() === 'cod';
    $('[data-sum-subtotal]').textContent = money(cart.subtotal);
    $('[data-sum-shipping]').textContent = cart.shipping ? money(cart.shipping) : 'Free';
    $('[data-cod-row]').hidden = !cod;
    $('[data-sum-cod]').textContent = money(cart.constants.COD_FEE);
    $('[data-cod-fee]').textContent = money(cart.constants.COD_FEE);
    const total = cart.total(cod ? 'cod' : 'prepaid');
    $('[data-sum-total]').textContent = money(total);
    $('[data-btn-total]').textContent = money(total);
  }

  function render() {
    const lines = cart.lines;
    const done = !$('[data-order-success]').hidden;
    // Once the order is placed the cart is emptied — don't flip to the empty state.
    $('[data-checkout]').hidden = !lines.length || done;
    $('[data-checkout-empty]').hidden = !!lines.length || done;
    if (!lines.length) return;

    $('[data-order-lines]').innerHTML = lines
      .map(
        (l) => `
<div class="order-line">
  <img src="${l.product.images[0]}" alt="" loading="lazy" width="1000" height="1250">
  <span>${l.product.title}<em>${l.product.option ? l.product.option.name + ': ' + l.variant.title + ' · ' : ''}Qty ${l.qty}</em></span>
  <span class="rupee">${money(l.lineTotal)}</span>
</div>`
      )
      .join('');

    renderTotals();
  }

  $$('input[name="payment"]').forEach((r) => r.addEventListener('change', renderTotals));

  initValidation(form, (values) => {
    const cod = method() === 'cod';
    const total = cart.total(cod ? 'cod' : 'prepaid');
    const ref = 'LG' + Date.now().toString().slice(-8);
    const summary = cart.lines.map((l) => `${l.qty} × ${l.product.title}`).join('\n');

    $('[data-checkout]').hidden = true;
    const success = $('[data-order-success]');
    success.hidden = false;
    $('[data-order-echo]').textContent =
      `Thanks ${values.name}. Reference ${ref} — ${money(total)} ${cod ? 'payable on delivery' : 'paid'}, ` +
      `heading to ${values.city} ${values.pin}. We'll message ${values.phone} when it ships.`;

    $('[data-order-wa]').href = waLink(
      STORES[1].whatsapp,
      `Hi Lotus Gold, I've just placed order ${ref}.\n${summary}\nTotal ${money(total)} (${cod ? 'COD' : 'prepaid'})`
    );

    cart.clear();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  cart.subscribe(render);
})(window, document);
