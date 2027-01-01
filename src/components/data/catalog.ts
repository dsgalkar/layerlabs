export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  ring?: string;
  priceDelta?: number;
}

export type CategoryId =
  | 'all'
  | 'lighting'
  | 'planters'
  | 'desk'
  | 'decor'
  | 'gifts';

export interface Product {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  alt: string;
  tagline: string;
  description: string;
  badge?: string;
  material: string;
  layerHeight: string;
  dimensions: string;
  weightGrams: number;
  printHours: number;
  leadTimeDays: string;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  customizableText?: boolean;
  swatches: ColorSwatch[];
  features: string[];
}

export const CATEGORIES: { id: CategoryId; label: string; description: string }[] = [
  { id: 'all', label: 'All Articles', description: 'Every precision-printed article in our studio catalog' },
  { id: 'lighting', label: 'Lighting', description: 'Warm LED lamps & custom lithophane globes' },
  { id: 'planters', label: 'Planters', description: 'Ribbed self-draining pots & architectural vessels' },
  { id: 'desk', label: 'Desk & Tech', description: 'Modular organizers, headphone stands & docks' },
  { id: 'decor', label: 'Home Decor', description: 'Sculptural vases & ripple wall timepieces' },
  { id: 'gifts', label: 'Custom Gifts', description: 'Personalized keepsakes & corporate desk sets' },
];

export const FILAMENT_SWATCHES: ColorSwatch[] = [
  { id: 'cobalt', name: 'Blueprint Cobalt', hex: '#0367D9' },
  { id: 'navy', name: 'Precision Navy', hex: '#062758' },
  { id: 'porcelain', name: 'Porcelain White', hex: '#F1F5F9', ring: '#CBD5E1' },
  { id: 'graphite', name: 'Matte Graphite', hex: '#273142' },
  { id: 'sand', name: 'Warm Sand', hex: '#D8C7B2' },
  { id: 'sage', name: 'Eucalyptus Sage', hex: '#5C8270' },
  { id: 'terracotta', name: 'Clay Terracotta', hex: '#C25E3E' },
  { id: 'silk-silver', name: 'Silk Silver', hex: '#94A3B8' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'helix-ambient-lamp',
    name: 'Helix Wave Table Lamp',
    category: 'lighting',
    categoryLabel: 'Lighting',
    price: 1699,
    compareAtPrice: 2199,
    image: '/images/prod-spiral-lamp.webp',
    alt: 'Helix Wave sculptural 3D printed spiral table lamp emitting warm amber glow with a deep navy base',
    tagline: 'Translucent fluted diffuser with warm 3000K USB-C LED core',
    description:
      'Printed continuously in spiral vase mode for zero visible seam lines, the Helix Wave casts layered ambient warmth across nightstands and studio shelves. Paired with a weighted deep-navy collar and dimmable warm LED module.',
    badge: 'Bestseller',
    material: 'Translucent Matte PLA+ / Weighted Base',
    layerHeight: '0.16 mm',
    dimensions: '150 × 150 × 245 mm',
    weightGrams: 340,
    printHours: 14,
    leadTimeDays: '2–3 days',
    rating: 4.9,
    reviewCount: 142,
    inStock: true,
    swatches: [
      { id: 'porcelain', name: 'Pearl White + Navy', hex: '#F1F5F9', ring: '#CBD5E1' },
      { id: 'cobalt', name: 'Frost White + Cobalt', hex: '#0367D9' },
      { id: 'sand', name: 'Warm Ivory + Sand', hex: '#D8C7B2' },
    ],
    features: [
      'Dimmable 3000K warm LED bulb & braided USB-C cable included',
      'Zero-seam continuous spiral extrusion diffuser',
      'Cool-to-touch plant-based bio-polymer shell',
    ],
  },
  {
    id: 'fluted-planter-duo',
    name: 'Fluted Succulent Planter Duo',
    category: 'planters',
    categoryLabel: 'Planters',
    price: 749,
    compareAtPrice: 999,
    image: '/images/prod-ribbed-planter.webp',
    alt: 'Pair of ribbed geometric 3D printed succulent planters in matte porcelain white and deep navy with matching saucers',
    tagline: 'Water-sealed ribbed pots with snap-fit drainage trays',
    description:
      'Designed for indoor desks and sunny windowsills, each planter pairs crisp architectural fluting with thick 4-wall perimeters for watertight durability and a concealed drainage base saucer.',
    badge: 'Set of 2',
    material: 'Matte Bio-PLA / Water-Sealed Walls',
    layerHeight: '0.20 mm',
    dimensions: '105 × 105 × 98 mm (each)',
    weightGrams: 260,
    printHours: 9,
    leadTimeDays: '2–3 days',
    rating: 4.8,
    reviewCount: 98,
    inStock: true,
    swatches: [
      { id: 'navy-white', name: 'Navy & Porcelain', hex: '#062758' },
      { id: 'cobalt-white', name: 'Cobalt & Porcelain', hex: '#0367D9' },
      { id: 'sage-sand', name: 'Sage & Warm Sand', hex: '#5C8270' },
      { id: 'terracotta', name: 'Clay Terracotta', hex: '#C25E3E' },
    ],
    features: [
      'Includes matching hidden-lip drainage saucers',
      'Reinforced 4-perimeter shell resists moisture',
      'Ideal for succulents, cacti, and propagated cuttings',
    ],
  },
  {
    id: 'modulo-desk-caddy',
    name: 'Modulo Studio Desk Caddy',
    category: 'desk',
    categoryLabel: 'Desk & Tech',
    price: 899,
    compareAtPrice: 1149,
    image: '/images/prod-desk-organizer.webp',
    alt: 'Modular deep navy and electric cobalt 3D printed desk organizer holding pens, ruler, and cards',
    tagline: 'Five-bay workspace dock with precision cobalt dividers',
    description:
      'Keep fountain pens, metal rulers, business cards, and cables aligned in one rigid, low-footprint organizer. Non-slip silicone feet are seated into recessed pockets underneath.',
    badge: 'New Release',
    material: 'Carbon-Matte PETG + PLA Trim',
    layerHeight: '0.16 mm',
    dimensions: '210 × 112 × 92 mm',
    weightGrams: 315,
    printHours: 11,
    leadTimeDays: '2–3 days',
    rating: 4.9,
    reviewCount: 74,
    inStock: true,
    customizableText: true,
    swatches: [
      { id: 'navy', name: 'Precision Navy', hex: '#062758' },
      { id: 'cobalt', name: 'Blueprint Cobalt', hex: '#0367D9' },
      { id: 'graphite', name: 'Matte Graphite', hex: '#273142' },
    ],
    features: [
      'Optional custom engraved nameplate for corporate gifting',
      'Recessed anti-slip rubber pads included',
      'Impact-resistant PETG structural shell',
    ],
  },
  {
    id: 'voronoi-twist-vase',
    name: 'Twist Lattice Architectural Vase',
    category: 'decor',
    categoryLabel: 'Home Decor',
    price: 1299,
    compareAtPrice: 1599,
    image: '/images/prod-geometric-vase.webp',
    alt: 'Tall twisted geometric 3D printed sculptural vase in silk cobalt blue and pearl white with dried eucalyptus stems',
    tagline: 'Two-tone silk cobalt & pearl white sculptural centerpiece',
    description:
      'A dramatic 240 mm tall centerpiece rotating 110 degrees from base to rim. Printed with dual-finish silk cobalt transitioning into crisp matte porcelain, built for dried botanicals or minimalist standalone display.',
    badge: 'Limited Finish',
    material: 'Silk Dual-Tone PLA+',
    layerHeight: '0.12 mm',
    dimensions: '118 × 118 × 240 mm',
    weightGrams: 295,
    printHours: 16,
    leadTimeDays: '3–4 days',
    rating: 4.9,
    reviewCount: 116,
    inStock: true,
    swatches: [
      { id: 'cobalt', name: 'Cobalt & Pearl', hex: '#0367D9' },
      { id: 'navy', name: 'Navy & Silver', hex: '#062758' },
      { id: 'porcelain', name: 'Pure Porcelain', hex: '#F1F5F9', ring: '#CBD5E1' },
    ],
    features: [
      'Ultra-fine 0.12 mm precision layer resolution',
      'Weighted wide base keeps tall stems balanced',
      'Pairs cleanly with pampas or dried eucalyptus',
    ],
  },
  {
    id: 'arch-headphone-stand',
    name: 'Cantilever Wave Headphone Stand',
    category: 'desk',
    categoryLabel: 'Desk & Tech',
    price: 1099,
    compareAtPrice: 1399,
    image: '/images/prod-headphone-stand.webp',
    alt: 'Sculptural matte navy 3D printed wave headphone stand holding minimalist over-ear headphones',
    tagline: 'Swept-arch studio stand with headband pressure contour',
    description:
      'Engineered to cradle full-size studio and gaming headsets without denting soft ear cushions. The sculpted wide saddle distributes weight evenly while keeping your desk silhouette uncluttered.',
    material: 'High-Strength PETG',
    layerHeight: '0.16 mm',
    dimensions: '132 × 118 × 268 mm',
    weightGrams: 380,
    printHours: 15,
    leadTimeDays: '2–3 days',
    rating: 4.8,
    reviewCount: 89,
    inStock: true,
    swatches: [
      { id: 'navy', name: 'Precision Navy', hex: '#062758' },
      { id: 'graphite', name: 'Matte Graphite', hex: '#273142' },
      { id: 'cobalt', name: 'Blueprint Cobalt', hex: '#0367D9' },
    ],
    features: [
      '30% gyroid internal infill for zero wobble',
      'Fits headsets up to 55 mm headband width',
      'Built-in rear cable-management notch',
    ],
  },
  {
    id: 'lunar-lithophane-globe',
    name: 'Custom Lithophane Moon Lamp',
    category: 'gifts',
    categoryLabel: 'Custom Gifts',
    price: 1899,
    compareAtPrice: 2499,
    image: '/images/prod-lithophane-lamp.webp',
    alt: 'Glowing 3D printed spherical textured moon and lithophane night lamp resting on a navy tripod stand',
    tagline: 'Personalized photo-engraved sphere illuminated with warm LED',
    description:
      'Transform a cherished portrait or lunar relief map into a sculptural night lamp. Using variable-thickness light transmission, the smooth white sphere reveals sharp photographic contrast the moment you switch it on.',
    badge: 'Customizable',
    material: 'High-Detail Ivory Lithophane PLA',
    layerHeight: '0.12 mm',
    dimensions: '140 mm dia. × 185 mm height',
    weightGrams: 270,
    printHours: 19,
    leadTimeDays: '4–5 days',
    rating: 5.0,
    reviewCount: 205,
    inStock: true,
    customizableText: true,
    swatches: [
      { id: 'porcelain', name: 'Warm Ivory Globe', hex: '#F5EFE6', ring: '#D6CBB8' },
      { id: 'navy', name: 'Ivory + Navy Stand', hex: '#062758' },
      { id: 'cobalt', name: 'Ivory + Cobalt Stand', hex: '#0367D9' },
    ],
    features: [
      'Custom photo or name engraving on base included',
      'Rechargeable touch-dimmer warm/neutral LED core',
      'Gift-ready rigid kraft presentation box',
    ],
  },
  {
    id: 'ripple-wall-clock',
    name: 'Concentric Ripple Wall Clock',
    category: 'decor',
    categoryLabel: 'Home Decor',
    price: 1499,
    compareAtPrice: 1899,
    image: '/images/prod-wall-clock.webp',
    alt: 'Minimalist concentric ripple 3D printed wall clock in matte white with navy and cobalt blue hands',
    tagline: 'Silent-sweep architectural dial cast in layered wave geometry',
    description:
      'An understated focal piece for living rooms, studios, and conference rooms. Subtle concentric ripples shift tone throughout the day under changing sunlight, fitted with a silent quartz sweep mechanism.',
    material: 'Matte Architectural PLA+',
    layerHeight: '0.16 mm',
    dimensions: '280 mm dia. × 34 mm depth',
    weightGrams: 410,
    printHours: 18,
    leadTimeDays: '3–4 days',
    rating: 4.9,
    reviewCount: 63,
    inStock: true,
    swatches: [
      { id: 'porcelain', name: 'White + Cobalt Hands', hex: '#F1F5F9', ring: '#CBD5E1' },
      { id: 'navy', name: 'Navy + White Hands', hex: '#062758' },
      { id: 'sand', name: 'Sand + Navy Hands', hex: '#D8C7B2' },
    ],
    features: [
      'Zero-tick silent quartz sweep movement',
      'Keyhole rear mount for flush wall hanging',
      'AA battery compartment hidden behind backplate',
    ],
  },
  {
    id: 'acoustic-phone-dock',
    name: 'Echohorn Acoustic Phone Dock',
    category: 'gifts',
    categoryLabel: 'Custom Gifts',
    price: 699,
    compareAtPrice: 899,
    image: '/images/prod-phone-dock.webp',
    alt: 'Sculptural electric cobalt blue 3D printed passive acoustic phone amplifier and dock',
    tagline: 'Power-free acoustic channel amplifier with cable pass-through',
    description:
      'An internal curved waveguide boosts smartphone speaker volume naturally by up to +9 dB without batteries or Bluetooth pairing. Great as a bedside desk dock or branded corporate team gift.',
    badge: 'Gift Pick',
    material: 'Matte High-Density PLA+',
    layerHeight: '0.16 mm',
    dimensions: '112 × 98 × 84 mm',
    weightGrams: 195,
    printHours: 7,
    leadTimeDays: '2–3 days',
    rating: 4.7,
    reviewCount: 118,
    inStock: true,
    customizableText: true,
    swatches: [
      { id: 'cobalt', name: 'Blueprint Cobalt', hex: '#0367D9' },
      { id: 'navy', name: 'Precision Navy', hex: '#062758' },
      { id: 'porcelain', name: 'Porcelain White', hex: '#F1F5F9', ring: '#CBD5E1' },
      { id: 'graphite', name: 'Matte Graphite', hex: '#273142' },
    ],
    features: [
      'Compatible with slim-case smartphones up to 14 mm thick',
      'Integrated braided-cable charging slot',
      'Bulk logo embossing available via MRS Solutions',
    ],
  },
];

export interface MaterialSpec {
  id: string;
  name: string;
  shortLabel: string;
  pricePerCm3: number; // INR base
  leadTimeDays: number;
  maxTempC: string;
  bestFor: string;
  finish: string;
  strength: number; // 1-100
  heatResistance: number;
  flexibility: number;
  detailQuality: number;
  ecoScore: number;
  summary: string;
}

export const MATERIALS: MaterialSpec[] = [
  {
    id: 'pla-plus',
    name: 'PLA+ Matte / Standard',
    shortLabel: 'PLA+',
    pricePerCm3: 6.5,
    leadTimeDays: 2,
    maxTempC: '60°C',
    bestFor: 'Decor, planters, desk gear, display models',
    finish: 'Crisp satin-matte layer texture',
    strength: 72,
    heatResistance: 42,
    flexibility: 28,
    detailQuality: 90,
    ecoScore: 95,
    summary: 'Plant-based bio-polymer tuned for sharp dimensional accuracy and velvety matte surfaces.',
  },
  {
    id: 'silk-pla',
    name: 'Silk Metallic PLA',
    shortLabel: 'Silk PLA',
    pricePerCm3: 8.5,
    leadTimeDays: 3,
    maxTempC: '58°C',
    bestFor: 'Vases, trophies, awards, premium gifts',
    finish: 'High-lustre pearlescent sheen',
    strength: 62,
    heatResistance: 38,
    flexibility: 24,
    detailQuality: 94,
    ecoScore: 90,
    summary: 'Smooth light-catching sheen that turns geometric facets and spiral flutes into showpieces.',
  },
  {
    id: 'petg',
    name: 'PETG Functional',
    shortLabel: 'PETG',
    pricePerCm3: 8.0,
    leadTimeDays: 3,
    maxTempC: '82°C',
    bestFor: 'Enclosures, mounts, outdoor fixtures, mechanical parts',
    finish: 'Semi-gloss chemical-resistant surface',
    strength: 86,
    heatResistance: 74,
    flexibility: 52,
    detailQuality: 84,
    ecoScore: 76,
    summary: 'Moisture, UV, and impact resistant engineering filament built for everyday functional parts.',
  },
  {
    id: 'tpu',
    name: 'TPU 95A Flexible',
    shortLabel: 'TPU',
    pricePerCm3: 11.5,
    leadTimeDays: 4,
    maxTempC: '80°C',
    bestFor: 'Gaskets, bumper cases, vibration dampeners, grips',
    finish: 'Grippy rubberized matte elastomer',
    strength: 80,
    heatResistance: 70,
    flexibility: 96,
    detailQuality: 76,
    ecoScore: 68,
    summary: 'Durable elastomer that flexes without snapping, ideal for protective sleeves and dampeners.',
  },
  {
    id: 'tough-resin',
    name: 'Tough SLA Resin',
    shortLabel: 'Resin',
    pricePerCm3: 16.0,
    leadTimeDays: 4,
    maxTempC: '72°C',
    bestFor: 'Miniatures, jewellery masters, snap-fit prototypes',
    finish: 'Ultra-smooth isotropic 0.05 mm finish',
    strength: 88,
    heatResistance: 66,
    flexibility: 36,
    detailQuality: 99,
    ecoScore: 54,
    summary: 'Laser-cured photopolymer with virtually invisible layer lines for razor-sharp micro-features.',
  },
];

export const LAYER_OPTIONS = [
  {
    id: '0.12',
    label: '0.12 mm Ultra Fine',
    desc: 'Silky smooth contours & sharp text',
    multiplier: 1.35,
  },
  {
    id: '0.20',
    label: '0.20 mm Standard',
    desc: 'Balanced detail, speed & value',
    multiplier: 1.0,
  },
  {
    id: '0.28',
    label: '0.28 mm Draft / Strong',
    desc: 'Thicker structural layers for prototypes',
    multiplier: 0.85,
  },
] as const;

export const FAQS = [
  {
    q: 'How do I order a custom 3D printed article?',
    a: 'Use the Custom Print Studio on this page to drag and drop your .STL, .OBJ, or .3MF file. Our browser estimator inspects dimensions and volume immediately so you can pick material, infill, resolution, and color for an instant INR price. Don’t have a 3D file? Switch to “Design from Brief / Dimensions” and our engineers at MRS Solutions will CAD-model it for you.',
  },
  {
    q: 'Who manufactures LayerLabs products?',
    a: 'LayerLabs is the consumer design brand and storefront, and every article is engineered, sliced, printed, inspected, and dispatched by our parent manufacturer, MRS Solutions, under registered MSME manufacturing operations.',
  },
  {
    q: 'Do you support bulk corporate gifting & GST invoices?',
    a: 'Yes. Orders of 5+ units automatically unlock tiered volume discounts (10% off at 5+, 18% off at 20+, and 25% off at 50+). MRS Solutions provides full GST-compliant tax invoices for B2B, startup, and institutional orders.',
  },
  {
    q: 'How strong and eco-friendly are your 3D printed lamps and planters?',
    a: 'Most decor and lighting articles use plant-based PLA+ derived from corn starch, printed with reinforced multi-perimeter walls. Planters are water-sealed for daily indoor watering, and functional brackets or mounts are printed in PETG or Tough Resin for higher heat and impact loads.',
  },
  {
    q: 'What are the shipping charges and delivery timelines?',
    a: 'Orders of ₹1,999 or more ship free across India. Below that threshold, standard insured shipping is ₹99. Ready-catalog pieces dispatch within 2–3 business days; custom CAD/STL prints ship within 2–5 business days depending on geometry and curing time.',
  },
];

export const FREE_SHIPPING_THRESHOLD = 1999;
export const STANDARD_SHIPPING_FEE = 99;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
