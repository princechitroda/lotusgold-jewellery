/* =========================================================================
   Lotus Gold Jewellery — cart state
   -------------------------------------------------------------------------
   A tiny observable cart persisted to localStorage. In the Shopify build this
   is replaced by /cart.js AJAX calls; the surface (add/setQty/remove/totals +
   subscribe) is kept deliberately close to Shopify's cart object so the swap
   touches this file only.

   Exposes window.LG.cart
   ========================================================================= */
(function (window) {
  'use strict';

  const KEY = 'lg-cart-v1';
  const FREE_SHIPPING_OVER = 999;
  const SHIPPING_FLAT = 49;
  const COD_FEE = 30;

  const listeners = new Set();
  let lines = load();

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      // Drop anything whose product no longer exists in the catalog.
      return raw.filter((l) => l && window.LG.data.byHandle[l.handle] && l.qty > 0);
    } catch (e) {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch (e) {
      /* private mode — cart simply won't persist */
    }
    listeners.forEach((fn) => fn(api));
    window.dispatchEvent(new CustomEvent('lg:cart', { detail: api }));
  }

  const keyOf = (handle, variantId) => handle + '::' + variantId;

  /** Hydrate a stored line with live product data. */
  function expand(line) {
    const product = window.LG.data.byHandle[line.handle];
    const variant = product.variants.find((v) => v.id === line.variantId) || product.variants[0];
    return {
      key: keyOf(line.handle, line.variantId),
      handle: line.handle,
      variantId: line.variantId,
      qty: line.qty,
      product,
      variant,
      unitPrice: variant.price,
      lineTotal: variant.price * line.qty,
    };
  }

  const api = {
    get lines() {
      return lines.map(expand);
    },
    get count() {
      return lines.reduce((n, l) => n + l.qty, 0);
    },
    get subtotal() {
      return api.lines.reduce((n, l) => n + l.lineTotal, 0);
    },
    get savings() {
      return api.lines.reduce((n, l) => {
        const c = l.product.compareAt;
        return n + (c ? (c - l.unitPrice) * l.qty : 0);
      }, 0);
    },
    get shipping() {
      if (!lines.length) return 0;
      return api.subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FLAT;
    },
    /** @param {'prepaid'|'cod'} method */
    total(method) {
      return api.subtotal + api.shipping + (method === 'cod' ? COD_FEE : 0);
    },
    freeShippingGap() {
      return Math.max(0, FREE_SHIPPING_OVER - api.subtotal);
    },

    add(handle, variantId, qty) {
      const product = window.LG.data.byHandle[handle];
      if (!product) return null;
      const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
      if (!variant.available) return null;

      const k = keyOf(handle, variant.id);
      const existing = lines.find((l) => keyOf(l.handle, l.variantId) === k);
      if (existing) existing.qty = Math.min(99, existing.qty + (qty || 1));
      else lines.push({ handle, variantId: variant.id, qty: Math.min(99, qty || 1) });
      save();
      return expand(lines.find((l) => keyOf(l.handle, l.variantId) === k));
    },

    setQty(key, qty) {
      const i = lines.findIndex((l) => keyOf(l.handle, l.variantId) === key);
      if (i < 0) return;
      if (qty <= 0) lines.splice(i, 1);
      else lines[i].qty = Math.min(99, qty);
      save();
    },

    remove(key) {
      lines = lines.filter((l) => keyOf(l.handle, l.variantId) !== key);
      save();
    },

    clear() {
      lines = [];
      save();
    },

    subscribe(fn) {
      listeners.add(fn);
      fn(api);
      return () => listeners.delete(fn);
    },

    constants: { FREE_SHIPPING_OVER, SHIPPING_FLAT, COD_FEE },
  };

  /* Keep tabs in sync — a cart edited in one tab shouldn't be stale here. */
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    lines = load();
    listeners.forEach((fn) => fn(api));
    window.dispatchEvent(new CustomEvent('lg:cart', { detail: api }));
  });

  window.LG = window.LG || {};
  window.LG.cart = api;

  /** ₹1,299 — Indian digit grouping, no decimals (all prices are whole rupees). */
  window.LG.money = function money(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  };
})(window);
