/* Wholesale enquiry: validation and confirmation. */
(function (window, document) {
  'use strict';

  const { $, initValidation, waLink } = window.LG.ui;
  const { STORES } = window.LG.data;

  const form = $('[data-wholesale]');
  if (!form) return;

  initValidation(form, (values) => {
    // No backend in the prototype — the Shopify build posts this to the
    // enquiry endpoint and mirrors it into WhatsApp. The confirmation copy
    // and the hand-off link are the parts worth designing now.
    form.hidden = true;

    const success = $('[data-wholesale-success]');
    success.hidden = false;
    $('[data-wholesale-echo]').textContent =
      `Thanks ${values.name} — we've got the details for ${values.business}, ${values.city}. ` +
      `We'll be in touch on ${values.contactPreference.toLowerCase()} within one working day.`;

    $('[data-wholesale-wa]').href = waLink(
      STORES[0].whatsapp,
      [
        'Wholesale enquiry',
        `Business: ${values.business}`,
        `Contact: ${values.name} — ${values.phone}`,
        `Location: ${values.city}, ${values.state}`,
        `Type: ${values.businessType}`,
        `Quantity: ${values.quantity}`,
        values.message ? `Notes: ${values.message}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );

    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})(window, document);
