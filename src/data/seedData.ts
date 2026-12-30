import type {
  ActivityLog,
  Category,
  CategoryGroupItem,
  ContactMessage,
  Customer,
  Order,
  Product,
  SiteContent,
} from '../types/store';

export const IMG_HERO = '/src/assets/images/hero_resin_studio_1797414691597.jpg';
export const IMG_JHUMKA = '/src/assets/images/product_floral_jhumka_1797414692087.jpg';
export const IMG_FRAME = '/src/assets/images/product_preserved_frame_1797414690661.jpg';
export const IMG_GEODE = '/src/assets/images/product_geode_tray_coasters_1797414692761.jpg';
export const IMG_RAW_KIT = '/src/assets/images/product_raw_materials_kit_1797414692202.jpg';
export const IMG_WORKSHOP = '/src/assets/images/studio_artist_workshop_1797414694014.jpg';

export const IMG_GALLERY_FINISH = '/images/gallery-finish.svg';
export const IMG_GALLERY_PACKAGING = '/images/gallery-packaging.svg';
export const IMG_GALLERY_SCALE = '/images/gallery-scale.svg';
export const IMG_GALLERY_CARE = '/images/gallery-care.svg';
export const IMG_OFFER_BANNER = '/images/offer-festive-banner.svg';

export const initialCategoryGroups: CategoryGroupItem[] = [
  {
    id: 'grp-finished',
    name: 'Finished Products',
    slug: 'finished-products',
    subtitle: 'Jewellery · Coasters · Varmala Frames',
    description:
      'Ready-to-gift keepsakes, wedding floral preservation frames, and customized home decor.',
    image: IMG_GEODE,
  },
  {
    id: 'grp-raw',
    name: 'Raw Materials',
    slug: 'raw-materials',
    subtitle: 'Epoxy Resin · Pigments · Silicone Molds',
    description:
      'Crystal-clear 2:1 casting resin, metallic foils, mica pigments, and flexible molds.',
    image: IMG_RAW_KIT,
  },
];

export const initialCategories: Category[] = [
  {
    id: 'cat-coasters',
    name: 'Coasters',
    slug: 'coasters',
    group: 'Finished Products',
    description: 'Agate-edge geode and botanical coasters poured with heat-resistant epoxy.',
    image: IMG_GEODE,
  },
  {
    id: 'cat-jewelry',
    name: 'Jewelry',
    slug: 'jewelry',
    group: 'Finished Products',
    description: 'Hand-pressed floral jhumkas, initial pendants, and lightweight earrings.',
    image: IMG_JHUMKA,
  },
  {
    id: 'cat-wall-art',
    name: 'Wall Art & Frames',
    slug: 'wall-art-frames',
    group: 'Finished Products',
    description: 'Wedding varmala preservation frames and bespoke botanical keepsake art.',
    image: IMG_FRAME,
  },
  {
    id: 'cat-keychains',
    name: 'Keychains',
    slug: 'keychains',
    group: 'Finished Products',
    description: 'Personalized calligraphy, pressed flower, and glitter tassel keychains.',
    image: IMG_HERO,
  },
  {
    id: 'cat-trays',
    name: 'Trays & Platters',
    slug: 'trays-platters',
    group: 'Finished Products',
    description: 'Statement serving platters, pooja thalis, and vanity trays with brass handles.',
    image: IMG_GEODE,
  },
  {
    id: 'cat-custom',
    name: 'Custom / Made-to-Order',
    slug: 'custom-made-to-order',
    group: 'Finished Products',
    description: 'Bespoke anniversary keepsakes, baby memory blocks, and festive gifting.',
    image: IMG_FRAME,
  },
  {
    id: 'cat-epoxy-resin',
    name: 'Epoxy Resin (Liquid)',
    slug: 'epoxy-resin-liquid',
    group: 'Raw Materials',
    description: 'Crystal-clear UV-stabilized art resin & hardener kits for bubble-free pours.',
    image: IMG_RAW_KIT,
  },
  {
    id: 'cat-pigments',
    name: 'Pigments, Dyes & Inks',
    slug: 'pigments-dyes-inks',
    group: 'Raw Materials',
    description: 'Pearlescent mica powders, metallic alcohol inks, and translucent resin tints.',
    image: IMG_RAW_KIT,
  },
  {
    id: 'cat-molds',
    name: 'Silicone Molds',
    slug: 'silicone-molds',
    group: 'Raw Materials',
    description: 'Reusable mirror-finish silicone molds for coasters, trays, and pendants.',
    image: IMG_RAW_KIT,
  },
  {
    id: 'cat-glitters',
    name: 'Glitters, Flakes & Embeds',
    slug: 'glitters-flakes-embeds',
    group: 'Raw Materials',
    description: '24K gold leaf flakes, dried botanical wildflowers, and fine holographic glitters.',
    image: IMG_RAW_KIT,
  },
];

export const initialProducts: Product[] = [
  {
    id: 'prod-jhumka-set',
    sku: 'KRA-FIN-101',
    slug: 'botanical-wildflower-resin-jhumka-set',
    name: 'Botanical Wildflower Resin Jhumka Set',
    categoryId: 'cat-jewelry',
    categoryName: 'Jewelry',
    group: 'Finished Products',
    subCategory: 'Jewelry',
    price: 449,
    compareAtPrice: 599,
    description:
      'Handcrafted with real sun-dried yellow and magenta wildflowers suspended in crystal-clear UV resin. Framed in an antique gold filigree bezel and finished with deep royal plum crystal bead drops for effortless festive elegance.',
    highlights: [
      'Real preserved botanical flowers — no two pairs identical',
      'Feather-light comfort for all-day festive wear',
      'Anti-tarnish antique brass filigree & royal plum pearl drops',
      'UV-resistant glass-clear finish that resists yellowing',
    ],
    specs: {
      dimensions: '5.2 cm x 3.2 cm x 1.2 cm',
      weight: '18 grams (pair)',
      material: 'UV-Stabilized Epoxy Resin, Dried Florals, Brass Filigree',
      color: 'Royal Plum, Wildflower Yellow & Antique Gold',
      finish: 'Mirror Gloss Bezel',
      cureTime: '48 Hours Studio Cured',
    },
    images: [
      IMG_JHUMKA,
      IMG_HERO,
      IMG_GALLERY_FINISH,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Hand-finished in Pune · Dispatches in 3–4 business days',
    createdAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 'prod-varmala-frame',
    sku: 'KRA-FIN-102',
    slug: 'preserved-rose-wedding-varmala-frame',
    name: 'Preserved Rose Wedding Garland Frame',
    categoryId: 'cat-wall-art',
    categoryName: 'Wall Art & Frames',
    group: 'Finished Products',
    subCategory: 'Wall Art & Frames',
    price: 2499,
    compareAtPrice: 2999,
    description:
      'Turn your most cherished wedding varmala roses, baby’s breath, and anniversary blooms into an heirloom circular resin keepsake. Poured across five crystal-clear deep-cast layers with delicate champagne gold leaf accents.',
    highlights: [
      'Silica-dried floral preservation locking in natural petal color',
      '5-layer deep-pour optical clarity epoxy casting',
      'Optional custom couple initials & wedding date calligraphy',
      'Includes wooden display easel stand & brass wall hook',
    ],
    specs: {
      dimensions: '25 cm diameter x 3.2 cm depth',
      weight: '920 grams',
      material: 'Deep-Pour Art Epoxy, Real Dried Roses, 24K Gold Leaf',
      color: 'Blush Rose, Ivory & Champagne Gold',
      finish: 'Optical Crystal Gloss',
      cureTime: '7–10 Days Multi-Layer Cure',
    },
    images: [
      IMG_FRAME,
      IMG_WORKSHOP,
      IMG_GALLERY_SCALE,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Made to order · Ships in 7–10 days after floral receipt',
    createdAt: '2026-12-11T10:30:00.000Z',
  },
  {
    id: 'prod-geode-tray-set',
    sku: 'KRA-FIN-103',
    slug: 'royal-plum-gold-geode-tray-coasters',
    name: 'Royal Plum & Gold Geode Serving Tray Set',
    categoryId: 'cat-trays',
    categoryName: 'Trays & Platters',
    group: 'Finished Products',
    subCategory: 'Trays & Platters',
    price: 1899,
    compareAtPrice: 2299,
    description:
      'An opulent amethyst and royal plum geode serving platter paired with two matching agate-edge coasters. Hand-gilded gold rims and embedded quartz-inspired crystal clusters catch warm ambient light on coffee tables or dining consoles.',
    highlights: [
      'Includes 1 sculpted serving tray + 2 matching agate coasters',
      'Brushed brass handles & hand-painted 24K gold-tone edges',
      'Heat-resistant top coat suitable for tea & coffee service',
      'Signature gift-ready rigid box packaging',
    ],
    specs: {
      dimensions: '35 cm x 24 cm (Tray) · 10 cm (Coasters)',
      weight: '1,150 grams',
      material: 'High-Heat Art Epoxy, Metallic Mica, Brass Handles',
      color: 'Deep Royal Plum, Amethyst & Antique Gold',
      finish: 'Liquid Glass High-Gloss',
      cureTime: '72 Hours Full Cure',
    },
    images: [
      IMG_GEODE,
      IMG_HERO,
      IMG_GALLERY_FINISH,
      IMG_GALLERY_SCALE,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Ready to customize · Ships in 4–6 business days',
    createdAt: '2026-12-12T08:15:00.000Z',
  },
  {
    id: 'prod-raw-starter-kit',
    sku: 'KRA-RAW-201',
    slug: 'crystal-epoxy-resin-starter-kit',
    name: 'Crystal Epoxy Resin & Pigment Starter Kit',
    categoryId: 'cat-epoxy-resin',
    categoryName: 'Epoxy Resin (Liquid)',
    group: 'Raw Materials',
    subCategory: 'Epoxy Resin (Liquid)',
    price: 1299,
    compareAtPrice: 1599,
    description:
      'Everything a beginner or studio artist needs to pour crystal-clear coasters and jewellery at home. Formulated with low-odor, self-degassing 2:1 epoxy resin & hardener, paired with royal plum mica pigment, gold foil flakes, dried flowers, and 3 reusable silicone molds.',
    highlights: [
      '300 ml 2:1 crystal clear self-leveling resin & hardener',
      'Royal Plum pearlescent mica jar + champagne gold leaf jar',
      '3 thick-walled reusable silicone molds (Hex, Square, Diamond)',
      'Pressed botanical flowers, wooden stirrers & measuring pipette',
    ],
    specs: {
      dimensions: '26 cm x 20 cm x 8 cm Box',
      weight: '850 grams',
      material: '2:1 Art Epoxy Resin, Silicone Molds, Mica & Dried Florals',
      color: 'Crystal Clear + Royal Plum & Gold Kit',
      finish: 'High-Gloss Curing Formula',
      cureTime: '24 Hours Demold Time',
    },
    images: [
      IMG_RAW_KIT,
      IMG_WORKSHOP,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_SCALE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: false,
    dispatchNote: 'In stock · Dispatches within 24 hours across India',
    createdAt: '2026-12-13T11:00:00.000Z',
  },
  {
    id: 'prod-botanical-coaster-quartet',
    sku: 'KRA-FIN-104',
    slug: 'pressed-botanical-plum-gold-coasters',
    name: 'Pressed Botanical Plum & Gold Coasters (Set of 4)',
    categoryId: 'cat-coasters',
    categoryName: 'Coasters',
    group: 'Finished Products',
    subCategory: 'Coasters',
    price: 899,
    compareAtPrice: 1149,
    description:
      'Inspired by the dual tones of sunlit travertine and deep mulberry wine, this set of four circular coasters pairs hand-pressed seasonal blooms with shimmering gold foil swirls and gilded rims.',
    highlights: [
      'Set of 4 coordinated botanical & plum-gold coasters',
      'Non-slip clear silicone bumpers on the underside',
      'Waterproof & stain-resistant surface for daily table use',
    ],
    specs: {
      dimensions: '10.5 cm diameter x 0.8 cm thickness',
      weight: '340 grams (set of 4)',
      material: 'Food-Safe Topcoat Epoxy, Dried Foliage, Gold Leaf',
      color: 'Mulberry Plum, Ivory & Brushed Gold',
      finish: 'Mirror Gloss with Gold Rim',
      cureTime: '48 Hours Studio Cured',
    },
    images: [
      IMG_HERO,
      IMG_GEODE,
      IMG_GALLERY_FINISH,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Hand-poured in Pune · Ships in 3–5 business days',
    createdAt: '2026-12-14T09:45:00.000Z',
  },
  {
    id: 'prod-floral-pendant',
    sku: 'KRA-FIN-105',
    slug: 'botanical-initial-resin-pendant',
    name: 'Botanical Initial Resin Pendant Necklace',
    categoryId: 'cat-jewelry',
    categoryName: 'Jewelry',
    group: 'Finished Products',
    subCategory: 'Jewelry',
    price: 249,
    compareAtPrice: 349,
    description:
      'Delicate round gold-rimmed resin medallion showcasing miniature pressed blossoms paired with your custom vinyl gold or black initial. Suspended on an anti-tarnish 18-inch delicate gold chain.',
    highlights: [
      'Custom initial A–Z applied between dual resin layers',
      '18-inch tarnish-resistant gold-plated link chain',
      'Thoughtful bridesmaid, birthday, or return-gift keepsake',
    ],
    specs: {
      dimensions: '2.8 cm pendant diameter · 45 cm chain',
      weight: '12 grams',
      material: 'UV Art Epoxy, Pressed Wildflowers, Plated Alloy Bezel',
      color: 'Clear Botanical with Custom Initial',
      finish: 'Domed Glass Gloss',
    },
    images: [
      IMG_HERO,
      IMG_JHUMKA,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Personalized to order · Ships in 3 business days',
    createdAt: '2026-12-14T12:20:00.000Z',
  },
  {
    id: 'prod-custom-keychain',
    sku: 'KRA-FIN-106',
    slug: 'custom-glitter-name-resin-keychain',
    name: 'Custom Glitter Name Resin Keychain',
    categoryId: 'cat-keychains',
    categoryName: 'Keychains',
    group: 'Finished Products',
    subCategory: 'Keychains',
    price: 149,
    compareAtPrice: 199,
    description:
      'Personalized circular resin keychain infused with ombré plum glitter, delicate cursive name lettering, and a color-coordinated suede tassel with silver-plated keyring.',
    highlights: [
      'Custom name calligraphy sealed under glossy resin dome',
      'Choice of royal plum, blush pink, or champagne gold glitter',
      'Bulk wedding & corporate favor pricing available via WhatsApp',
    ],
    specs: {
      dimensions: '5 cm diameter x 0.6 cm',
      weight: '22 grams',
      material: 'Epoxy Resin, Cosmetic-Grade Glitter, Suede Tassel',
      color: 'Royal Plum Ombré & Silver',
      finish: 'Domed Gloss',
    },
    images: [
      IMG_GALLERY_FINISH,
      IMG_HERO,
      IMG_GALLERY_SCALE,
      IMG_GALLERY_PACKAGING,
    ],
    inStock: true,
    status: 'Active',
    featured: false,
    customizable: true,
    dispatchNote: 'Personalized in 2–3 days · Bulk orders welcome',
    createdAt: '2026-12-14T14:00:00.000Z',
  },
  {
    id: 'prod-pooja-thali',
    sku: 'KRA-FIN-107',
    slug: 'floral-shubh-labh-resin-pooja-thali',
    name: 'Floral Shubh Labh Resin Pooja Thali',
    categoryId: 'cat-custom',
    categoryName: 'Custom / Made-to-Order',
    group: 'Finished Products',
    subCategory: 'Custom / Made-to-Order',
    price: 1199,
    compareAtPrice: 1499,
    description:
      'Festive handcrafted pooja thali adorned with 3D sculpted flowers, mirror-work borders, two fixed kumkum-haldi katoris, and gold auspicious motifs sealed inside shimmering golden resin.',
    highlights: [
      'Includes 2 integrated haldi-kumkum bowls & diya space',
      'Customizable festive greeting or family surname in gold',
      'Wipe-clean waterproof epoxy surface for Diwali & weddings',
    ],
    specs: {
      dimensions: '28 cm diameter x 1.5 cm',
      weight: '640 grams',
      material: 'Epoxy Resin, Faux Flowers, Brass Bowls, Acrylic Motifs',
      color: 'Marigold Gold, Crimson & Ivory',
      finish: 'High-Gloss Festive Rim',
    },
    images: [
      IMG_WORKSHOP,
      IMG_GEODE,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: false,
    customizable: true,
    dispatchNote: 'Handcrafted to order · Ships in 5–6 business days',
    createdAt: '2026-12-15T08:00:00.000Z',
  },
  {
    id: 'prod-mica-pigment-duo',
    sku: 'KRA-RAW-202',
    slug: 'royal-plum-pearl-mica-gold-leaf-duo',
    name: 'Royal Plum Pearl Mica & 24K Gold Foil Duo',
    categoryId: 'cat-pigments',
    categoryName: 'Pigments, Dyes & Inks',
    group: 'Raw Materials',
    subCategory: 'Pigments, Dyes & Inks',
    price: 399,
    compareAtPrice: 499,
    description:
      'Studio-grade ultra-fine cosmetic pearlescent mica pigment in Royal Plum paired with a generous glass jar of metallic champagne gold foil flakes. Disperses smoothly without clumping in 2:1 or 3:1 epoxy resin.',
    highlights: [
      '25g Royal Plum satin-pearl mica powder in corked glass jar',
      '10g fine champagne gold metallic foil flakes',
      'High tint strength — only a pinch needed per 100ml pour',
    ],
    specs: {
      dimensions: '2 Glass Jars (7 cm height each)',
      weight: '110 grams',
      material: 'Cosmetic-Grade Mica Powder & Imitation Gold Leaf',
      color: 'Royal Plum Pearl & Champagne Gold',
      finish: 'Metallic Satin Shimmer',
    },
    images: [
      IMG_RAW_KIT,
      IMG_GALLERY_FINISH,
      IMG_GALLERY_PACKAGING,
      IMG_GALLERY_CARE,
    ],
    inStock: true,
    status: 'Active',
    featured: false,
    customizable: false,
    dispatchNote: 'In stock · Dispatches within 24 hours',
    createdAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'prod-silicone-mold-bundle',
    sku: 'KRA-RAW-203',
    slug: 'geometric-silicone-coaster-mold-bundle',
    name: 'Geometric Silicone Coaster Mold Bundle (Set of 3)',
    categoryId: 'cat-molds',
    categoryName: 'Silicone Molds',
    group: 'Raw Materials',
    subCategory: 'Silicone Molds',
    price: 549,
    compareAtPrice: 699,
    description:
      'Heavy-duty glossy interior platinum silicone molds in Hexagon, Square, and Faceted Diamond silhouettes. Flexible non-stick walls ensure effortless demolding and crisp edges for up to 50+ pours.',
    highlights: [
      'Includes 3 shapes: Hexagon (3.5"), Square (3.2"), Diamond (3.4")',
      'Mirror-polished inner walls minimize post-pour sanding',
      'Tear-resistant thick platinum-cured silicone',
    ],
    specs: {
      dimensions: '8.5–9 cm cavity width x 1.1 cm depth',
      weight: '210 grams (set of 3)',
      material: 'Platinum-Cured Flexible Silicone',
      color: 'Translucent Frost White',
      finish: 'Mirror-Polished Interior',
    },
    images: [
      IMG_RAW_KIT,
      IMG_GALLERY_SCALE,
      IMG_GALLERY_FINISH,
      IMG_GALLERY_PACKAGING,
    ],
    inStock: false,
    status: 'Out of Stock',
    featured: false,
    customizable: false,
    dispatchNote: 'Restocking next week · Tap Notify Me for priority alert',
    createdAt: '2026-12-15T12:30:00.000Z',
  },
];

export const initialOrders: Order[] = [
  {
    id: 'ord-1001',
    orderNumber: 'KRA-0001',
    createdAt: '2026-12-15T11:20:00.000Z',
    customerName: 'Ananya Deshmukh',
    customerPhone: '9823014512',
    customerEmail: 'ananya.d@example.com',
    items: [
      {
        productId: 'prod-varmala-frame',
        name: 'Preserved Rose Wedding Garland Frame',
        price: 2499,
        quantity: 1,
        customNote: 'Initials A & R, Dec 2026',
      },
    ],
    totalAmount: 2499,
    status: 'Paid',
    deviceType: 'Mobile',
    whatsappMessage:
      'Hi Kartiki ResinArt Studio! I would like to order 1x Preserved Rose Wedding Garland Frame (₹2,499). Initials A & R.',
    internalNotes: 'Varmala flowers received at Pune studio. Drying in silica box.',
  },
  {
    id: 'ord-1002',
    orderNumber: 'KRA-0002',
    createdAt: '2026-12-15T16:40:00.000Z',
    customerName: 'Rutuja Kulkarni',
    customerPhone: '9765432109',
    items: [
      {
        productId: 'prod-jhumka-set',
        name: 'Botanical Wildflower Resin Jhumka Set',
        price: 449,
        quantity: 2,
      },
      {
        productId: 'prod-floral-pendant',
        name: 'Botanical Initial Resin Pendant Necklace',
        price: 249,
        quantity: 1,
        customNote: 'Letter R',
      },
    ],
    totalAmount: 1147,
    status: 'Confirmed',
    deviceType: 'Mobile',
    whatsappMessage:
      'Hi Kartiki ResinArt Studio! 2x Botanical Wildflower Resin Jhumka Set + 1x Initial Pendant (₹1,147).',
    internalNotes: 'Gift wrap requested for bridesmaid hamper. UPI link sent.',
  },
  {
    id: 'ord-1003',
    orderNumber: 'KRA-0003',
    createdAt: '2026-12-16T09:10:00.000Z',
    customerName: 'Siddharth Joshi',
    customerPhone: '9922114455',
    items: [
      {
        productId: 'prod-raw-starter-kit',
        name: 'Crystal Epoxy Resin & Pigment Starter Kit',
        price: 1299,
        quantity: 1,
      },
    ],
    totalAmount: 1299,
    status: 'Shipped',
    deviceType: 'Desktop',
    whatsappMessage: 'Hi Kartiki ResinArt Studio! 1x Crystal Epoxy Resin Starter Kit (₹1,299).',
    internalNotes: 'Dispatched via DTDC Pune-Mumbai express.',
  },
  {
    id: 'ord-1004',
    orderNumber: 'KRA-0004',
    createdAt: '2026-12-16T12:05:00.000Z',
    customerName: 'Prachi Patil',
    customerPhone: '9850123456',
    items: [
      {
        productId: 'prod-geode-tray-set',
        name: 'Royal Plum & Gold Geode Serving Tray Set',
        price: 1899,
        quantity: 1,
      },
    ],
    totalAmount: 1899,
    status: 'New',
    deviceType: 'Mobile',
    whatsappMessage: 'Hi Kartiki ResinArt Studio! 1x Royal Plum & Gold Geode Serving Tray Set (₹1,899).',
    internalNotes: 'Awaiting WhatsApp reply on shipping pincode.',
  },
];

export const initialSiteContent: SiteContent = {
  brandName: 'Kartiki ResinArt Studio',
  tagline: 'Turning Emotions Into Timeless Resin Art',
  announcementText: 'Handmade in Pune · Customized Resin Gifts & Raw Materials · Pan-India Delivery',
  logoUrl: '/images/kartiki-logo.png',
  whatsappNumber: '919226615459',
  displayPhone: '+919226615459',
  email: 'kartikiresinartist31@gmail.com',
  upiId: '',
  upiPayeeName: 'Kartiki ResinArt Studio',
  address: 'Studio 14, Kothrud Artisans Lane, Pune, Maharashtra 411038',
  businessHours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  instagramHandle: '@kartiki_resinart_studio',
  instagramUrl: 'https://www.instagram.com/kartiki_resinart_studio/',
  facebookUrl: 'https://facebook.com',
  youtubeUrl: 'https://youtube.com',
  heroEyebrow: 'Pune Boutique Atelier · Hand-Poured & Preserved',
  heroHeadline: 'Handcrafted Resin Art & Heirloom Keepsakes',
  heroSubheadline:
    'From preserved wedding varmala frames and botanical jhumkas to studio-grade epoxy raw materials—every piece is hand-poured in small batches and ordered directly on WhatsApp.',
  heroCtaText: 'Explore Collection',
  heroImage: IMG_HERO,
  finishedCategoryImage: IMG_GEODE,
  finishedCategoryTitle: 'Finished Resin Art',
  finishedCategoryDesc: 'Botanical jewellery, wedding floral preservation, geode trays & gifting.',
  rawCategoryImage: IMG_RAW_KIT,
  rawCategoryTitle: 'Resin Raw Materials',
  rawCategoryDesc: 'Bubble-free 2:1 epoxy resin, royal mica pigments, gold foil & silicone molds.',
  workshopTitle: 'Learn Resin Art With Kartiki',
  workshopSubtitle: 'Hands-On Pune Studio & Online Guided Workshops',
  workshopDescription:
    'Master resin mixing ratios, botanical flower drying, geode pouring, pricing, and packaging with beginner-to-pro studio sessions tailored for aspiring Indian makers.',
  workshopImage: IMG_WORKSHOP,
  aboutTitle: 'The Heart Behind Kartiki ResinArt Studio',
  aboutLead:
    'What began on a sunlit workbench in Pune as a fascination with preserving pressed monsoon blooms has blossomed into a full-service studio crafting keepsakes for homes across India.',
  aboutStory:
    'Founded by artist Kartiki in Pune, Maharashtra, every creation at Kartiki ResinArt Studio honors slow, deliberate handcraft. Instead of mass-produced factory molds, each platter, jhumka, and wedding varmala frame is dried, layered, torch-cleared, and cured over 48 to 96 hours so memories stay luminous for decades. Alongside finished bespoke gifts, we supply fellow artists and hobbyists with tested, studio-grade epoxy resins, metallic micas, and platinum silicone molds.',
  aboutMission:
    'We believe handmade art should carry warmth and human connection—which is why every order starts with a direct conversation on WhatsApp, ensuring your colors, initials, and delivery timeline are perfected before a single drop is poured.',
  aboutArtistImage: IMG_WORKSHOP,
  aboutStudioImages: [IMG_WORKSHOP, IMG_HERO, IMG_FRAME],
  contactHeading: 'Let’s Craft Something Personal',
  contactIntro:
    'Have wedding flowers to preserve, need bulk return gifts, or unsure which resin kit suits your project? Reach Kartiki directly on WhatsApp, phone, or via the studio inquiry form below.',
  mapEmbedUrl:
    'https://www.google.com/maps?q=Kothrud,Pune,Maharashtra&output=embed',
  privacyPolicy: `Effective Date: December 16, 2026

Kartiki ResinArt Studio ("we", "our", "us") respects your privacy and is committed to protecting personal information in accordance with the Digital Personal Data Protection (DPDP) Act, 2023 of India.

1. Information We Collect
When you initiate an order via WhatsApp, submit a contact inquiry, or request a back-in-stock alert, we collect only the details you voluntarily share: your name, phone/WhatsApp number, email address (optional), customization notes, and shipping city. We do NOT collect or store credit card, debit card, or net-banking credentials on this website.

2. How We Use Your Data
Your details are used strictly to:
• Confirm custom design preferences (names, floral arrangements, colors) via WhatsApp.
• Share UPI / bank transfer instructions and courier tracking updates.
• Send order receipt confirmations or respond to studio workshop inquiries.

3. Data Sharing & Storage
We never sell, rent, or trade customer phone numbers or emails with third-party marketers. Order logs are retained securely in our studio management dashboard solely for customer support, warranty replacement verification, and Indian GST/accounting records.

4. Your Rights
Under the DPDP Act 2023, you may request access to, correction of, or deletion of your order contact records at any time by writing to kartikiresinartist31@gmail.com or messaging +919226615459 on WhatsApp.`,
  refundPolicy: `Effective Date: December 16, 2026

At Kartiki ResinArt Studio, every finished resin piece is hand-poured, dried, and polished individually.

1. Handmade Craftsmanship Notice
Minor organic variations in petal placement, metallic vein flow, or microscopic studio character are natural hallmarks of authentic handmade resin art and do not constitute defects.

2. Transit Damage Replacement (48-Hour Window)
All orders ship in multi-layer bubble-wrapped rigid boxes. In the rare event your parcel arrives damaged in transit, please share a clear unboxing video and photos within 48 hours of delivery on WhatsApp (+919226615459). Upon verification, we will craft a complimentary replacement or issue a full refund to your original UPI/bank account.

3. Custom & Personalized Orders
Customized pieces (varmala preservation frames, engraved nameplates, initial jewellery, custom color trays) cannot be cancelled, returned, or refunded for "change of mind" once pouring or floral drying has begun.

4. Raw Materials Return Policy
Unopened, factory-sealed epoxy resin bottles, pigments, and unused silicone molds may be returned within 7 days of delivery. Return courier charges are borne by the buyer unless an incorrect or damaged item was shipped by our studio.`,
  termsConditions: `Effective Date: December 16, 2026

Welcome to Kartiki ResinArt Studio. By browsing this catalog or placing an order request via WhatsApp, you agree to the following terms:

1. Direct WhatsApp Order Confirmation
Submitting an order through the "Order via WhatsApp" flow logs an order intent. An order is formally confirmed and queued for crafting/dispatch only after payment confirmation via UPI or bank transfer on our official studio WhatsApp (+919226615459).

2. Pricing & Shipping
All listed prices are in Indian Rupees (₹ INR). Standard Pan-India courier charges typically range between ₹50 and ₹150 depending on parcel weight and pincode, and are confirmed transparently on WhatsApp prior to payment.

3. Intellectual Property
All product photography, floral preservation layouts, custom designs, and brand copy belong exclusively to Kartiki ResinArt Studio. Unauthorized reproduction or commercial scraping is prohibited.

4. Governing Law
Any disputes arising from purchases or website use shall be subject to the exclusive jurisdiction of the courts in Pune, Maharashtra, India.`,
  faqs: [
    {
      id: 'faq-1',
      question: 'How does ordering via WhatsApp work?',
      answer:
        'Click "Order via WhatsApp" on any product or inside your Order Bag. Your selected items, quantities, and total are pre-formatted into a neat WhatsApp message. Once you send it, Kartiki confirms customization details, exact shipping (₹50–₹150), and shares UPI / bank payment details.',
    },
    {
      id: 'faq-2',
      question: 'Is your resin art food-safe and heat-resistant?',
      answer:
        'Our serving trays and coasters are finished with a cured, non-toxic, food-safe topcoat suitable for dry snacks, cups, and mugs. Avoid placing boiling pots directly from the stove or cutting directly on resin with sharp knives.',
    },
    {
      id: 'faq-3',
      question: 'How do I send my wedding garland (varmala) for preservation?',
      answer:
        'Once you place a request on WhatsApp, we guide you step-by-step on packing fresh or semi-dried flowers in a ventilated box and couriering them to our Pune studio within 2–4 days of the ceremony.',
    },
    {
      id: 'faq-4',
      question: 'How long do handmade pieces and raw material kits take to deliver?',
      answer:
        'In-stock raw materials dispatch within 24 hours (3–5 days delivery across India). Made-to-order resin jewellery and coasters take 3–5 studio days to cure, while deep-cast preservation frames take 7–10 days.',
    },
    {
      id: 'faq-5',
      question: 'Do you accept custom colors and bulk wedding/corporate gifting orders?',
      answer:
        'Yes! Custom color palettes, couple initials, and bulk orders (10+ keychains, coasters, or pooja thalis) qualify for studio bundle pricing. Message us on WhatsApp for a custom quote.',
    },
  ],
  instagramPosts: [
    {
      id: 'ig-1',
      mediaType: 'image',
      caption: 'Fresh morning pour: royal plum & 24K gold geode tray curing in sunlight.',
      image: IMG_GEODE,
      likes: '428',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
    {
      id: 'ig-2',
      mediaType: 'video',
      caption: 'Studio Reel: Preserving a bride’s blush rose varmala inside crystal-clear epoxy.',
      image: IMG_FRAME,
      likes: '612',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
    {
      id: 'ig-3',
      mediaType: 'image',
      caption: 'Festive wildflower jhumkas paired with deep mulberry crystal drops.',
      image: IMG_JHUMKA,
      likes: '389',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
    {
      id: 'ig-4',
      mediaType: 'video',
      caption: 'Reel: Behind the scenes at our Kothrud studio pouring custom floral trays.',
      image: IMG_WORKSHOP,
      likes: '514',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
    {
      id: 'ig-5',
      mediaType: 'image',
      caption: '2:1 Crystal epoxy starter kit & royal plum mica pearls ready for pan-India shipping.',
      image: IMG_RAW_KIT,
      likes: '341',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
    {
      id: 'ig-6',
      mediaType: 'image',
      caption: 'Unboxing heirloom coasters & gold leaf finishing touches before dispatch.',
      image: IMG_HERO,
      likes: '476',
      url: 'https://www.instagram.com/kartiki_resinart_studio/',
    },
  ],
  offerBanners: [
    {
      id: 'offer-festive-1',
      title: 'Festive Studio Offer — 15% Off Wedding Varmala Frames & Gift Hampers',
      subtitle: 'Custom crafted in Pune · Order directly on WhatsApp',
      imageUrl: IMG_OFFER_BANNER,
      linkUrl: '/shop',
      active: true,
      createdAt: '2026-12-16T08:00:00.000Z',
    },
  ],
};

export const initialCustomers: Customer[] = [
  {
    id: 'cust-101',
    name: 'Ananya Deshmukh',
    email: 'ananya.d@example.com',
    phone: '9823014512',
    address: 'Flat 402, Baner Pashan Link Road',
    city: 'Pune',
    pincode: '411045',
    status: 'Active',
    notes: 'Wedding varmala preservation client — prefers blush gold leaf.',
    createdAt: '2026-12-10T10:00:00.000Z',
    lastOrderAt: '2026-12-15T11:20:00.000Z',
  },
  {
    id: 'cust-102',
    name: 'Rutuja Kulkarni',
    email: 'rutuja.k@example.com',
    phone: '9765432109',
    address: '18 Karve Nagar, Lane 3',
    city: 'Pune',
    pincode: '411052',
    status: 'Active',
    notes: 'Bridesmaid jewellery hamper repeat customer.',
    createdAt: '2026-12-12T14:30:00.000Z',
    lastOrderAt: '2026-12-15T16:40:00.000Z',
  },
  {
    id: 'cust-103',
    name: 'Siddharth Joshi',
    email: 'siddharth.j@example.com',
    phone: '9922114455',
    address: 'B-12 Shivaji Park, Dadar West',
    city: 'Mumbai',
    pincode: '400028',
    status: 'Active',
    notes: 'Orders epoxy raw material starter kits for workshops.',
    createdAt: '2026-12-14T09:15:00.000Z',
    lastOrderAt: '2026-12-16T09:10:00.000Z',
  },
];

export const initialMessages: ContactMessage[] = [
  {
    id: 'msg-1',
    name: 'Neha Sharma',
    phone: '9811223344',
    email: 'neha.s@example.com',
    message: 'Hi Kartiki! Interested in 25 customized floral keychains for my sister’s mehendi favors.',
    createdAt: '2026-12-15T14:20:00.000Z',
    read: false,
  },
];

export const initialActivityLog: ActivityLog[] = [
  {
    id: 'act-1',
    action: 'Updated pricing on Botanical Wildflower Resin Jhumka Set (₹449)',
    timestamp: '2026-12-16T08:15:00.000Z',
  },
  {
    id: 'act-2',
    action: 'Marked order KRA-0003 as Shipped via DTDC Express',
    timestamp: '2026-12-16T09:30:00.000Z',
  },
  {
    id: 'act-3',
    action: 'Published Crystal Epoxy Resin & Pigment Starter Kit',
    timestamp: '2026-12-15T18:00:00.000Z',
  },
];
