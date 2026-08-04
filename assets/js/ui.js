/* =========================================================================
   Lotus Gold Jewellery — shared UI
   -------------------------------------------------------------------------
   Behaviour used on every page: scroll reveals, sticky header, mobile nav,
   the cart drawer, toasts, accordions, and the product-card renderer that
   the home / shop / product pages all share.

   Exposes window.LG.ui
   ========================================================================= */
(function (window, document) {
  'use strict';

  const { money } = window.LG;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const ICON = {
    arrow: '<svg width="14" height="10" viewBox="0 0 14 10" fill="none" aria-hidden="true"><path d="M9 1l4 4-4 4M13 5H1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    star: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l1.6 3.9 4.4.3-3.4 2.8 1.1 4.1L6 8.9 2.3 11l1.1-4L0 4.2l4.4-.3z" fill="currentColor"/></svg>',
  };

  /* ------------------------------------------------------------ reveals */

  function initReveals() {
    const items = $$('[data-reveal]:not(.is-in)');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const pending = new Set(items);

    function show(el) {
      el.classList.add('is-in');
      io.unobserve(el);
      pending.delete(el);
      if (!pending.size) stop();
    }

    function stop() {
      window.removeEventListener('scroll', onScroll);
      clearInterval(sweeper);
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) show(e.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    /* Safety net. A fast flick can outrun IntersectionObserver's delivery, and
       a reveal that never fires leaves content permanently invisible — the one
       failure mode of scroll animation that is genuinely unacceptable. Sweep on
       scroll until nothing is pending, then detach. */
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const limit = window.innerHeight * 0.94;
        pending.forEach((el) => {
          if (el.getBoundingClientRect().top < limit) show(el);
        });
      });
    }

    /* Belt and braces: scroll events can be coalesced away under load, so poll
       briefly as well. Stops the moment everything is in, or after 20s. */
    let ticks = 0;
    const sweeper = setInterval(() => {
      if (!pending.size || ++ticks > 40) stop();
      else onScroll();
    }, 500);

    items.forEach((el) => io.observe(el));
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /** Stagger children of [data-reveal-group] without hand-written delays. */
  function initStagger() {
    $$('[data-reveal-group]').forEach((group) => {
      const step = Number(group.dataset.revealGroup) || 70;
      $$('[data-reveal]', group).forEach((el, i) => {
        el.style.setProperty('--reveal-delay', Math.min(i, 8) * step + 'ms');
      });
    });
  }

  /* ------------------------------------------------------------- header */

  function initHeader() {
    const header = $('[data-header]');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    // Mega panel opens under the header wherever it happens to sit.
    const setTop = () => {
      const r = header.getBoundingClientRect();
      document.documentElement.style.setProperty('--mega-top', Math.max(0, r.bottom) + 'px');
    };
    setTop();
    window.addEventListener('scroll', setTop, { passive: true });
    window.addEventListener('resize', setTop);

    // Mark the active nav item from the URL.
    const here = location.pathname.split('/').pop() || 'index.html';
    $$('[data-nav] a[href]').forEach((a) => {
      const target = a.getAttribute('href').split('?')[0].split('/').pop();
      if (target === here) a.setAttribute('aria-current', 'page');
    });
  }

  function initMobileNav() {
    const nav = $('[data-mobile-nav]');
    const open = $('[data-nav-open]');
    if (!nav || !open) return;
    const close = $('[data-nav-close]', nav);
    const toggle = (on) => {
      nav.classList.toggle('is-open', on);
      document.body.classList.toggle('is-locked', on);
      open.setAttribute('aria-expanded', String(on));
      if (on) $('a', nav)?.focus();
      else open.focus();
    };
    open.addEventListener('click', () => toggle(true));
    close?.addEventListener('click', () => toggle(false));
    $$('a', nav).forEach((a) => a.addEventListener('click', () => toggle(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) toggle(false);
    });
  }

  /* ------------------------------------------------------- announcement */

  function initAnnounce() {
    const items = $$('[data-announce] .announce__item');
    if (items.length < 2) return;
    let i = 0;
    // Stage the next message below the bar so it rises in as the current one
    // leaves upward, instead of the two dissolving through each other.
    items[(i + 1) % items.length].classList.add('is-next');
    setInterval(() => {
      items[i].classList.remove('is-on', 'is-next');
      i = (i + 1) % items.length;
      items[i].classList.add('is-on');
      items[i].classList.remove('is-next');
      items[(i + 1) % items.length].classList.add('is-next');
    }, 4600);
  }

  /* ------------------------------------------------------------- toasts */

  function toast(message, opts) {
    const stack = $('[data-toasts]');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${ICON.check}<span>${message}</span>`;
    if (opts && opts.action) {
      const a = document.createElement('a');
      a.className = 'link';
      a.style.marginLeft = 'auto';
      a.href = opts.action.href;
      a.textContent = opts.action.label;
      a.style.pointerEvents = 'auto';
      el.appendChild(a);
    }
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-out');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, opts && opts.duration ? opts.duration : 3200);
  }

  /* -------------------------------------------------------- product card */

  function stars(rating) {
    return `<span class="stars" aria-label="Rated ${rating} out of 5">${ICON.star.repeat(
      Math.round(rating)
    )}</span>`;
  }

  /**
   * @param {object} product
   * @param {{priority?:boolean, showRating?:boolean}} [opts] priority skips lazy-loading (above the fold)
   */
  function productCard(product, opts) {
    const o = opts || {};
    const url = `product.html?handle=${encodeURIComponent(product.handle)}`;
    const premium = product.collections.includes('premium-anti-tarnish');
    const isNew = product.collections.includes('new');
    const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;
    const needsChoice = !!product.option;
    const loading = o.priority ? '' : ' loading="lazy" decoding="async"';

    return `
<article class="product-card" data-reveal>
  <div class="product-card__media">
    <a href="${url}" tabindex="-1" aria-hidden="true">
      <img src="${product.images[0]}" alt=""${loading} width="1000" height="1250">
      <img src="${product.images[1]}" alt=""${loading} width="1000" height="1250">
    </a>
    <div class="product-card__flags">
      ${premium ? '<span class="badge badge--premium">Anti-Tarnish</span>' : ''}
      ${off ? `<span class="badge badge--sale">${off}% off</span>` : ''}
      ${isNew && !off ? '<span class="badge">New</span>' : ''}
    </div>
    <div class="product-card__quick">
      ${
        needsChoice
          ? `<a class="btn btn--sm btn--block" href="${url}">Choose ${product.option.name.toLowerCase()}</a>`
          : `<button class="btn btn--sm btn--block" data-add="${product.handle}" data-variant="${product.variants[0].id}">Add to bag</button>`
      }
    </div>
  </div>
  <div class="product-card__body">
    <p class="product-card__meta">${product.categoryTitle}</p>
    <h3 class="product-card__name"><a href="${url}">${product.title}</a></h3>
    <p class="product-card__price">
      <span class="rupee">${money(product.price)}</span>
      ${product.compareAt ? `<del class="rupee">${money(product.compareAt)}</del>` : ''}
    </p>
    ${o.showRating === false ? '' : `<p class="product-card__meta rating-line">${stars(product.rating)} <span>${product.rating} · ${product.reviews} reviews</span></p>`}
  </div>
</article>`;
  }

  /** Delegated quick-add — one listener covers every grid on the page. */
  function initQuickAdd() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add]');
      if (!btn) return;
      e.preventDefault();
      const line = window.LG.cart.add(btn.dataset.add, btn.dataset.variant, 1);
      if (!line) {
        toast('Sorry — that one is out of stock.');
        return;
      }
      toast(`${line.product.title} added to your bag.`);
      openDrawer();
    });
  }

  /* -------------------------------------------------------- cart drawer */

  function renderDrawer() {
    const body = $('[data-cart-body]');
    const foot = $('[data-cart-foot]');
    if (!body) return;
    const cart = window.LG.cart;

    if (!cart.count) {
      body.innerHTML = `
<div class="empty-state">
  <img src="assets/img/brand/lotus-mark-plain.svg" alt="" width="64" height="64" style="opacity:.35">
  <p>Your bag is empty.</p>
  <a class="btn btn--ghost" href="shop.html">Browse the collection</a>
</div>`;
      if (foot) foot.hidden = true;
      return;
    }

    if (foot) foot.hidden = false;
    body.innerHTML = cart.lines
      .map(
        (l) => `
<div class="line-item" data-key="${l.key}">
  <a class="line-item__media" href="product.html?handle=${l.handle}">
    <img src="${l.product.images[0]}" alt="${l.product.title}" loading="lazy" width="1000" height="1250">
  </a>
  <div>
    <h4 class="line-item__name"><a href="product.html?handle=${l.handle}">${l.product.title}</a></h4>
    ${l.product.option ? `<p class="line-item__variant">${l.product.option.name}: ${l.variant.title}</p>` : ''}
    <div class="qty">
      <button type="button" data-qty="-1" aria-label="Decrease quantity of ${l.product.title}">−</button>
      <span aria-live="polite">${l.qty}</span>
      <button type="button" data-qty="1" aria-label="Increase quantity of ${l.product.title}">+</button>
    </div>
  </div>
  <div style="text-align:right;display:flex;flex-direction:column;gap:.5rem;align-items:flex-end">
    <span class="line-item__price rupee">${money(l.lineTotal)}</span>
    <button type="button" class="link" data-remove style="font-size:.68rem">Remove</button>
  </div>
</div>`
      )
      .join('');

    const gap = cart.freeShippingGap();
    $('[data-cart-subtotal]').innerHTML = money(cart.subtotal);
    const ship = $('[data-cart-shipping]');
    if (ship) ship.textContent = cart.shipping ? money(cart.shipping) : 'Free';
    const note = $('[data-cart-note]');
    if (note) {
      note.innerHTML = gap
        ? `Add <strong class="rupee">${money(gap)}</strong> more for free delivery.`
        : `${ICON.check} You've earned free delivery.`;
    }
    $('[data-cart-total]').innerHTML = money(cart.total('prepaid'));
  }

  function openDrawer() {
    const d = $('[data-cart-drawer]');
    if (!d) return;
    d.classList.add('is-open');
    $('[data-scrim]')?.classList.add('is-open');
    document.body.classList.add('is-locked');
    d.setAttribute('aria-hidden', 'false');
    $('[data-cart-close]', d)?.focus();
  }

  function closeDrawer() {
    const d = $('[data-cart-drawer]');
    if (!d) return;
    d.classList.remove('is-open');
    $('[data-scrim]')?.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    d.setAttribute('aria-hidden', 'true');
  }

  function initDrawer() {
    const drawer = $('[data-cart-drawer]');
    if (!drawer) return;

    $$('[data-cart-open]').forEach((b) => b.addEventListener('click', openDrawer));
    $('[data-cart-close]', drawer)?.addEventListener('click', closeDrawer);
    $('[data-scrim]')?.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
    });

    drawer.addEventListener('click', (e) => {
      const row = e.target.closest('[data-key]');
      if (!row) return;
      const key = row.dataset.key;
      if (e.target.closest('[data-remove]')) return window.LG.cart.remove(key);
      const step = e.target.closest('[data-qty]');
      if (step) {
        const line = window.LG.cart.lines.find((l) => l.key === key);
        if (line) window.LG.cart.setQty(key, line.qty + Number(step.dataset.qty));
      }
    });

    window.LG.cart.subscribe(renderDrawer);
  }

  function initCartCount() {
    const badges = $$('[data-cart-count]');
    if (!badges.length) return;
    window.LG.cart.subscribe((cart) => {
      badges.forEach((b) => {
        b.textContent = cart.count;
        b.classList.toggle('is-on', cart.count > 0);
        const btn = b.closest('button, a');
        if (btn) btn.setAttribute('aria-label', `Bag, ${cart.count} item${cart.count === 1 ? '' : 's'}`);
      });
    });
  }

  /* ------------------------------------------------------------ search */

  /** Token match across title, category, stone and collections. */
  function searchProducts(query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return window.LG.data.products
      .map((p) => {
        const hay = [p.title, p.categoryTitle, p.stone, p.blurb, p.collections.join(' ')]
          .join(' ')
          .toLowerCase();
        const score = terms.reduce((n, t) => {
          if (p.title.toLowerCase().includes(t)) return n + 3;
          if (hay.includes(t)) return n + 1;
          return n - 4;
        }, 0);
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.p.reviews - a.p.reviews)
      .slice(0, 6)
      .map((x) => x.p);
  }

  function initSearch() {
    const overlay = $('[data-search]');
    if (!overlay) return;
    const input = $('[data-search-input]', overlay);
    const results = $('[data-search-results]', overlay);
    let lastFocus = null;

    const open = () => {
      lastFocus = document.activeElement;
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-locked');
      setTimeout(() => input.focus(), 60);
    };
    const close = () => {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-locked');
      lastFocus?.focus();
    };

    $$('[data-search-open]').forEach((b) =>
      b.addEventListener('click', () => {
        // The search entry inside the mobile menu has to close it first,
        // otherwise the menu covers the overlay.
        const nav = $('[data-mobile-nav]');
        if (nav?.classList.contains('is-open')) {
          nav.classList.remove('is-open');
          $('[data-nav-open]')?.setAttribute('aria-expanded', 'false');
        }
        open();
      })
    );
    $('[data-search-close]', overlay)?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) close();
      // "/" is the shortcut people expect on a catalog.
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
        e.preventDefault();
        open();
      }
    });

    const render = () => {
      const q = input.value.trim();
      if (!q) {
        results.innerHTML = `<p class="search-overlay__hint muted">Try “jhumka”, “kundan”, “under 500” or “bridal”.</p>`;
        return;
      }
      const found = searchProducts(q);
      if (!found.length) {
        results.innerHTML = `<p class="search-overlay__hint muted">No pieces match “${q}”. <a class="link" href="shop.html">Browse everything</a></p>`;
        return;
      }
      results.innerHTML =
        `<p class="search-overlay__hint muted">${found.length} match${found.length === 1 ? '' : 'es'}</p>` +
        '<div class="search-overlay__list">' +
        found
          .map(
            (p) => `
<a class="search-hit" href="product.html?handle=${p.handle}">
  <img src="${p.images[0]}" alt="" loading="lazy" width="1000" height="1250">
  <span>
    <strong>${p.title}</strong>
    <em>${p.categoryTitle} · ${money(p.price)}</em>
  </span>
</a>`
          )
          .join('') +
        '</div>';
    };

    input.addEventListener('input', render);
    render();
  }

  /* ---------------------------------------------------------- accordion */

  function initAccordions() {
    $$('[data-accordion]').forEach((root) => {
      $$('.accordion__btn', root).forEach((btn) => {
        btn.addEventListener('click', () => {
          const panel = btn.nextElementSibling;
          const open = btn.getAttribute('aria-expanded') === 'true';
          btn.setAttribute('aria-expanded', String(!open));
          panel.dataset.open = String(!open);
        });
      });
    });
  }

  /* ------------------------------------------------------------- forms */

  /**
   * Progressive validation: browsers do the checking, we do the messaging.
   * Fields only show an error once they've been left or the form submitted.
   */
  function initValidation(form, onValid) {
    const showError = (input) => {
      const field = input.closest('.field') || input.closest('.fieldset');
      if (!field) return;
      const slot = field.querySelector('.field__error');
      const ok = input.checkValidity();
      field.classList.toggle('has-error', !ok);
      if (slot) slot.textContent = ok ? '' : input.dataset.error || input.validationMessage;
    };

    form.setAttribute('novalidate', '');
    $$('input, select, textarea', form).forEach((input) => {
      input.addEventListener('blur', () => showError(input));
      input.addEventListener('input', () => {
        if (input.closest('.field')?.classList.contains('has-error')) showError(input);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fields = $$('input, select, textarea', form);
      fields.forEach(showError);
      const bad = fields.find((f) => !f.checkValidity());
      if (bad) {
        bad.focus();
        bad.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      onValid(Object.fromEntries(new FormData(form).entries()), form);
    });
  }

  function initNewsletter() {
    $$('[data-newsletter]').forEach((form) => {
      initValidation(form, (values, f) => {
        f.innerHTML = `<p class="muted" style="font-size:var(--step--1)">${ICON.check} Thank you — we'll write to ${values.email}.</p>`;
      });
    });
  }

  /* ---------------------------------------------------------- WhatsApp */

  function waLink(number, text) {
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  }

  /* --------------------------------------------------------------- init */

  function init() {
    $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
    initStagger();
    initReveals();
    initHeader();
    initMobileNav();
    initAnnounce();
    initDrawer();
    initCartCount();
    initQuickAdd();
    initAccordions();
    initNewsletter();
    initSearch();
  }

  window.LG = window.LG || {};
  window.LG.ui = {
    init,
    $,
    $$,
    ICON,
    toast,
    productCard,
    stars,
    openDrawer,
    closeDrawer,
    initValidation,
    searchProducts,
    initReveals,
    initStagger,
    waLink,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window, document);
