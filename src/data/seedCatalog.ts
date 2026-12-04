import type { Product } from '../types';

const nowIso = '2026-12-03T12:00:00.000Z';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_crafis_atelier_1796362325141.jpg';

export const CATEGORY_BANNER_IMAGES = {
  Men: '/src/assets/images/cat_men_collection_1796362326220.jpg',
  Women: '/src/assets/images/cat_women_collection_1796362325414.jpg',
  Kids: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
  Cosmetics: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
  Shoes: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
} as const;

export const OWNER_WHATSAPP_DISPLAY = '+254 0108561563';
export const OWNER_WHATSAPP_WA_ME = 'https://wa.me/254108561563';

export const INITIAL_CATALOG: Product[] = [
  {
    id: 'crf-wom-01',
    title: 'Savanna Draped Linen Wrap Dress',
    sku: 'CRF-WOM-01',
    category: 'Women',
    priceKes: 6800,
    stockQty: 14,
    description:
      'Breathable mid-weight stone-washed linen wrap dress tailored for warm coastal evenings and crisp city mornings.',
    paymentGuidance:
      'Place your order and message the owner on WhatsApp (+254 0108561563) to receive exact payment instructions.',
    imageUrl: '/src/assets/images/cat_women_collection_1796362325414.jpg',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-wom-02',
    title: 'Sandstone Belted Trench Duster',
    sku: 'CRF-WOM-02',
    category: 'Women',
    priceKes: 9400,
    stockQty: 8,
    description:
      'Fluid unlined cotton-twill duster coat with horn-finish buttons, deep side welt pockets, and relaxed tailoring.',
    paymentGuidance:
      'Confirm sizing on order, then chat with CRAFIS MG SHOP on WhatsApp (+254 0108561563) for direct payment info.',
    imageUrl: '/src/assets/images/hero_crafis_atelier_1796362325141.jpg',
    sizes: ['S', 'M', 'L'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-men-01',
    title: 'Nairobi Structured Chore Overshirt',
    sku: 'CRF-MEN-01',
    category: 'Men',
    priceKes: 5600,
    stockQty: 19,
    description:
      'Heavyweight combed cotton canvas overshirt in warm charcoal with double chest utility pockets and clean felled seams.',
    paymentGuidance:
      'Submit order to lock stock; the owner sends M-Pesa or bank transfer details directly on WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_men_collection_1796362326220.jpg',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-men-02',
    title: 'Tailored Pleated Wool-Blend Trouser',
    sku: 'CRF-MEN-02',
    category: 'Men',
    priceKes: 6200,
    stockQty: 11,
    description:
      'Single-pleat tapered trouser in breathable tropical wool blend for effortless daily drape.',
    paymentGuidance:
      'Order first to reserve your waist size, then receive payment guidance from the owner on WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_men_collection_1796362326220.jpg',
    sizes: ['30', '32', '34', '36'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-kid-01',
    title: 'Organic Muslin Two-Piece Lounge Set',
    sku: 'CRF-KID-01',
    category: 'Kids',
    priceKes: 3400,
    stockQty: 16,
    description:
      'Ultra-soft double-gauze organic cotton shirt and drawstring shorts crafted for sensitive skin and active play.',
    paymentGuidance:
      'Reserve your child’s age size online and confirm dispatch & payment directly via WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
    sizes: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-kid-02',
    title: 'Junior Heritage Knit Cardigan',
    sku: 'CRF-KID-02',
    category: 'Kids',
    priceKes: 3900,
    stockQty: 4,
    description:
      'Warm combed-cotton cable cardigan in natural oat with coconut-shell buttons.',
    paymentGuidance:
      'Low stock alert — place order now and message WhatsApp (+254 0108561563) for owner payment directions.',
    imageUrl: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
    sizes: ['4-5Y', '6-7Y', '8-9Y'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-cos-01',
    title: 'Baobab & Vitamin C Radiance Serum',
    sku: 'CRF-COS-01',
    category: 'Cosmetics',
    priceKes: 2800,
    stockQty: 24,
    description:
      'Cold-pressed Kenyan baobab oil infused with stabilized 15% Vitamin C and hyaluronic botanical complex (30ml amber glass).',
    paymentGuidance:
      'Fresh batch sealed daily. Order here and message owner on WhatsApp (+254 0108561563) for payment details.',
    imageUrl: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
    sizes: ['30ml', '50ml'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-cos-02',
    title: 'Moringa Whipped Shea Body Balm',
    sku: 'CRF-COS-02',
    category: 'Cosmetics',
    priceKes: 2200,
    stockQty: 18,
    description:
      'Rich unrefined shea butter whipped with moringa seed extract and subtle neroli blossom oil.',
    paymentGuidance:
      'Place order and reach out on WhatsApp (+254 0108561563) for direct owner payment confirmation.',
    imageUrl: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
    sizes: ['200g'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-sho-01',
    title: 'Kilimani Hand-Stitched Suede Loafer',
    sku: 'CRF-SHO-01',
    category: 'Shoes',
    priceKes: 8500,
    stockQty: 9,
    description:
      'Supple unlined camel suede penny loafer set on a natural crepe sole with cushioned leather footbed.',
    paymentGuidance:
      'Order to reserve your EU size; the owner confirms delivery fee and payment details via WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
    sizes: ['39', '40', '41', '42', '43', '44'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'crf-sho-02',
    title: 'Minimalist Calfskin Court Sneaker',
    sku: 'CRF-SHO-02',
    category: 'Shoes',
    priceKes: 7400,
    stockQty: 3,
    description:
      'Full-grain ivory leather low-top court sneaker with stitched cupsole and breathable calfskin lining.',
    paymentGuidance:
      'Final pairs available. Place order and message WhatsApp (+254 0108561563) for payment info.',
    imageUrl: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
    sizes: ['38', '39', '40', '41', '42', '43'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];
