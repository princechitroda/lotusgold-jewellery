/* =========================================================================
   Lotus Gold Jewellery — catalog
   -------------------------------------------------------------------------
   Stand-in for the Shopify Storefront API. Shapes deliberately mirror
   Shopify's product/variant model (handle, options, variants, compareAtPrice)
   so the port is a fetch swap rather than a rewrite.

   Prices are whole rupees. Because these are fixed-price 1gm pieces and not
   gold-rate linked, price is a static product field — that is the whole
   reason a real checkout works for this business.

   Exposes window.LG.data
   ========================================================================= */
(function (window) {
  'use strict';

  const CATEGORIES = [
    {
      handle: 'rings',
      title: 'Rings',
      blurb: 'Solitaires, broad meenakari bands and everyday stacking rings — from ₹250.',
      hero: 'assets/img/products/solitaire-halo-ring-angled.svg',
    },
    {
      handle: 'earrings',
      title: 'Earrings',
      blurb: 'Jhumkas, chandbalis and hoops with the weight and drape of real gold.',
      hero: 'assets/img/products/jaipur-jhumka-angled.svg',
    },
    {
      handle: 'neck-pieces',
      title: 'Neck Pieces',
      blurb: 'Rani haars, kundan chokers and light chains for every day.',
      hero: 'assets/img/products/rani-haar-layered-angled.svg',
    },
    {
      handle: 'bangles',
      title: 'Bangles',
      blurb: 'Antique kadas and fine stacking bangles, sized 2.4 to 2.10.',
      hero: 'assets/img/products/antique-kada-bangle-angled.svg',
    },
  ];

  const COLLECTIONS = [
    {
      handle: 'premium-anti-tarnish',
      title: 'Premium Anti-Tarnish',
      blurb:
        'Our featured line. A sealed micron finish that holds its colour through daily wear, water and perfume — backed by a 12-month anti-tarnish guarantee.',
    },
    { handle: 'bestsellers', title: 'Bestsellers', blurb: 'What sells fastest across both stores.' },
    { handle: 'bridal', title: 'Bridal & Occasion', blurb: 'Heavier statement sets for weddings and festivals.' },
    { handle: 'everyday', title: 'Everyday Light', blurb: 'Under 12 grams, made to wear daily.' },
    { handle: 'new', title: 'New Arrivals', blurb: 'Added to the counter this month.' },
  ];

  const RING_SIZES = ['12', '13', '14', '15', '16', '17', '18', '19', '20'];
  const CHAIN_LENGTHS = ['16 in', '18 in', '20 in'];
  const BANGLE_SIZES = ['2.4', '2.6', '2.8', '2.10'];

  /**
   * Compact source rows, expanded into full product objects below.
   * [handle, title, category, price, compareAt, collections, stone, rating, reviews, blurb]
   */
  const ROWS = [
    ['solitaire-halo-ring', 'Solitaire Halo Ring', 'rings', 699, 899, ['premium-anti-tarnish', 'bestsellers'], 'sapphire', 4.8, 214,
      'A single blue stone in a fine claw setting, ringed by a halo of cut beads. The one people try on first.'],
    ['meenakari-band-ring', 'Meenakari Broad Band Ring', 'rings', 849, null, ['premium-anti-tarnish', 'bridal'], 'emerald', 4.7, 96,
      'A broad band carrying hand-finished meenakari colour work across the full face.'],
    ['padma-stacking-ring', 'Padma Stacking Ring', 'rings', 250, null, ['everyday', 'bestsellers'], 'pearl', 4.6, 388,
      'Our ₹250 opener. Fine enough to stack three or four deep without looking heavy.'],
    ['rajwadi-crown-ring', 'Rajwadi Crown Ring', 'rings', 999, 1249, ['bridal'], 'ruby', 4.9, 71,
      'A raised crown setting in the Rajwadi style, built for occasion wear.'],
    ['navratna-cocktail-ring', 'Navratna Cocktail Ring', 'rings', 1149, null, ['bridal', 'new'], 'amethyst', 4.7, 44,
      'Nine stones in the traditional navratna arrangement on a broad shank.'],
    ['minimal-band-ring', 'Everyday Minimal Band', 'rings', 299, null, ['everyday'], 'topaz', 4.5, 502,
      'No stone, no fuss — a plain polished band that survives dishes, work and travel.'],
    ['obsidian-signet-ring', 'Obsidian Signet Ring', 'rings', 749, null, ['premium-anti-tarnish', 'new'], 'onyx', 4.6, 58,
      'A flat black stone in a heavy signet face. Reads unisex.'],
    ['dewdrop-promise-ring', 'Dewdrop Promise Ring', 'rings', 449, 599, ['everyday', 'bestsellers'], 'pearl', 4.7, 176,
      'A single pearl drop on a whisper-fine band.'],

    ['jaipur-jhumka', 'Jaipur Jhumka', 'earrings', 899, 1099, ['bestsellers', 'bridal'], 'ruby', 4.9, 341,
      'The classic domed jhumka with a full skirt of dangling beads. Our single best-selling earring.'],
    ['chandbali-heritage', 'Chandbali Heritage Earrings', 'earrings', 1099, null, ['bridal', 'premium-anti-tarnish'], 'emerald', 4.8, 128,
      'A crescent chandbali with graduated stones along the arc.'],
    ['pearl-drop-jhumka', 'Pearl Drop Jhumka', 'earrings', 649, null, ['everyday', 'bestsellers'], 'pearl', 4.7, 219,
      'A lighter jhumka finished with freshwater-look pearl drops — comfortable all day.'],
    ['kundan-chandbali', 'Kundan Chandbali', 'earrings', 1249, 1499, ['bridal'], 'topaz', 4.8, 87,
      'Kundan-set stones across a double crescent. Our heaviest earring.'],
    ['halo-hoop-studs', 'Halo Hoop Studs', 'earrings', 399, null, ['everyday', 'new'], 'sapphire', 4.6, 264,
      'A small hoop set all the way round with cut stones. Sits close to the ear.'],
    ['temple-bell-jhumka', 'Temple Bell Jhumka', 'earrings', 799, null, ['premium-anti-tarnish'], 'topaz', 4.7, 112,
      'South-Indian temple styling with a deeper bell and a heavier rim.'],
    ['midnight-hoop', 'Midnight Hoop Earrings', 'earrings', 549, null, ['new', 'everyday'], 'onyx', 4.5, 63,
      'Black stones round a plain hoop — the quietest pair we make.'],
    ['lotus-petal-drops', 'Lotus Petal Drops', 'earrings', 749, 899, ['premium-anti-tarnish', 'new'], 'amethyst', 4.8, 95,
      'Petal-cut drops that catch light on movement. Named for the shop.'],

    ['rani-haar-layered', 'Rani Haar Layered Set', 'neck-pieces', 2499, 2999, ['bridal', 'bestsellers'], 'ruby', 4.9, 152,
      'A full layered rani haar with matching earrings. The piece brides come in for.'],
    ['kundan-choker', 'Kundan Choker', 'neck-pieces', 1899, null, ['bridal', 'premium-anti-tarnish'], 'emerald', 4.8, 104,
      'A close-fitting kundan choker that sits flat on the collarbone.'],
    ['pearl-cascade-set', 'Pearl Cascade Necklace Set', 'neck-pieces', 1699, 1999, ['bridal'], 'pearl', 4.7, 78,
      'Graduated pearl drops on a fine chain, with earrings.'],
    ['temple-coin-mala', 'Temple Coin Mala', 'neck-pieces', 1349, null, ['premium-anti-tarnish', 'new'], 'topaz', 4.6, 66,
      'Stamped coin discs on a long mala chain. Layers well over kurtas.'],
    ['everyday-pendant-chain', 'Everyday Pendant Chain', 'neck-pieces', 549, null, ['everyday', 'bestsellers'], 'sapphire', 4.7, 297,
      'A light chain with a single set pendant. Our most repeated reorder.'],
    ['bridal-collar-set', 'Bridal Collar Set', 'neck-pieces', 2899, null, ['bridal', 'new'], 'ruby', 4.9, 41,
      'A wide collar with full stone coverage, earrings and maang tikka.'],

    ['antique-kada-bangle', 'Antique Kada Bangle', 'bangles', 1199, 1449, ['bridal', 'premium-anti-tarnish'], 'emerald', 4.8, 89,
      'A solid antique-finish kada with stone work right around the band.'],
    ['stacked-thread-bangles', 'Stacked Thread Bangles (Set of 3)', 'bangles', 649, null, ['everyday', 'bestsellers'], 'topaz', 4.6, 183,
      'Three fine bangles meant to be worn together, sold as a set.'],
  ];

  const VIEWS = ['front', 'angled', 'detail', 'model'];

  const OPTION_FOR = {
    rings: { name: 'Size', values: RING_SIZES, hint: 'Indian ring sizes. Not sure? Our size guide is below.' },
    'neck-pieces': { name: 'Length', values: CHAIN_LENGTHS, hint: 'Measured end to end, including the clasp.' },
    bangles: { name: 'Size', values: BANGLE_SIZES, hint: 'Standard Indian bangle sizing.' },
    earrings: null,
  };

  const products = ROWS.map((r, i) => {
    const [handle, title, category, price, compareAt, collections, stone, rating, reviews, blurb] = r;
    const option = OPTION_FOR[category];
    const sku = 'LG-' + category.slice(0, 3).toUpperCase() + '-' + String(1001 + i);

    const variants = option
      ? option.values.map((v, k) => ({
          id: `${handle}--${v}`,
          title: v,
          price,
          // A couple of sizes out of stock keeps the variant UI honest.
          available: !((i + k) % 11 === 0),
        }))
      : [{ id: `${handle}--default`, title: 'One size', price, available: true }];

    return {
      handle,
      title,
      category,
      categoryTitle: CATEGORIES.find((c) => c.handle === category).title,
      collections,
      price,
      compareAt,
      stone,
      rating,
      reviews,
      blurb,
      sku,
      option,
      variants,
      images: VIEWS.map((v) => `assets/img/products/${handle}-${v}.svg`),
      details: [
        '1gm gold plating over a brass alloy base',
        'Premium anti-tarnish sealed finish',
        'Nickel-free and lead-free — safe for sensitive skin',
        `SKU ${sku}`,
      ],
      care: [
        'Wipe with the dry cloth in the box after every wear',
        'Put jewellery on last — after perfume, spray and lotion',
        'Store in the pouch provided, away from damp',
        'Remove before swimming, bathing or sleeping',
      ],
    };
  });

  const byHandle = Object.fromEntries(products.map((p) => [p.handle, p]));

  /** Cheap relevance ranking: same category first, then shared collections. */
  function related(handle, limit) {
    const p = byHandle[handle];
    if (!p) return products.slice(0, limit || 4);
    return products
      .filter((q) => q.handle !== handle)
      .map((q) => ({
        q,
        score:
          (q.category === p.category ? 3 : 0) +
          q.collections.filter((c) => p.collections.includes(c)).length * 2 -
          Math.abs(q.price - p.price) / 4000,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit || 4)
      .map((x) => x.q);
  }

  const STORES = [
    {
      id: 'sagwara',
      name: 'Lotus Gold — Sagwara',
      address: 'Main Bazaar Road, Sagwara, Dungarpur District, Rajasthan 314025',
      phone: '+91 98765 43210',
      whatsapp: '919876543210',
      hours: [
        ['Monday – Saturday', '10:00 am – 8:30 pm'],
        ['Sunday', '11:00 am – 6:00 pm'],
      ],
      maps: 'https://maps.google.com/?q=Sagwara+Rajasthan',
      image: 'assets/img/store/sagwara.svg',
      note: 'Our first counter, open since the business started. Wholesale buyers are served here.',
    },
    {
      id: 'banswara',
      name: 'Lotus Gold — Banswara',
      address: 'Station Road, Banswara, Rajasthan 327001',
      phone: '+91 98765 43211',
      whatsapp: '919876543211',
      hours: [
        ['Monday – Saturday', '10:00 am – 9:00 pm'],
        ['Sunday', '11:00 am – 7:00 pm'],
      ],
      maps: 'https://maps.google.com/?q=Banswara+Rajasthan',
      image: 'assets/img/store/banswara.svg',
      note: 'Our larger showroom, carrying the full bridal and premium anti-tarnish range.',
    },
  ];

  window.LG = window.LG || {};
  window.LG.data = { products, byHandle, related, CATEGORIES, COLLECTIONS, STORES };
})(window);
