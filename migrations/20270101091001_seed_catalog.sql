-- LayerLabs — AWS Amplify Gen 3 Migration 0002 (Reference Catalog & Default Promos)
-- Placing reference data in a migration ensures every branch/environment gets it automatically on first deploy.

insert into public.promo_codes (code, discount_pct, min_order, active, description)
values
  ('LAYER10', 10, 0, true, 'Welcome offer — 10% off any LayerLabs order'),
  ('MRS10', 10, 0, true, 'MRS Solutions partner discount — 10% off'),
  ('BULK15', 15, 3000, true, '15% off studio & gifting orders above ₹3,000')
on conflict (code) do nothing;

insert into public.products (
  id, name, category, category_label, price, compare_at_price, image, alt,
  tagline, description, badge, material, layer_height, dimensions,
  weight_grams, print_hours, lead_time_days, rating, review_count,
  in_stock, customizable_text, swatches, features
) values
(
  'helix-ambient-lamp', 'Helix Wave Table Lamp', 'lighting', 'Lighting', 1699, 2199,
  '/images/prod-spiral-lamp.webp',
  'Helix Wave sculptural 3D printed spiral table lamp emitting warm amber glow with a deep navy base',
  'Translucent fluted diffuser with warm 3000K USB-C LED core',
  'Printed continuously in spiral vase mode for zero visible seam lines, the Helix Wave casts layered ambient warmth across nightstands and studio shelves. Paired with a weighted deep-navy collar and dimmable warm LED module.',
  'Bestseller', 'Translucent Matte PLA+ / Weighted Base', '0.16 mm', '150 × 150 × 245 mm',
  340, 14, '2–3 days', 4.9, 142, true, false,
  '[{"id":"porcelain","name":"Pearl White + Navy","hex":"#F1F5F9","ring":"#CBD5E1"},{"id":"cobalt","name":"Frost White + Cobalt","hex":"#0367D9"},{"id":"sand","name":"Warm Ivory + Sand","hex":"#D8C7B2"}]'::jsonb,
  '["Dimmable 3000K warm LED bulb & braided USB-C cable included","Zero-seam continuous spiral extrusion diffuser","Cool-to-touch plant-based bio-polymer shell"]'::jsonb
),
(
  'fluted-planter-duo', 'Fluted Succulent Planter Duo', 'planters', 'Planters', 749, 999,
  '/images/prod-ribbed-planter.webp',
  'Pair of ribbed geometric 3D printed succulent planters in matte porcelain white and deep navy with matching saucers',
  'Water-sealed ribbed pots with snap-fit drainage trays',
  'Designed for indoor desks and sunny windowsills, each planter pairs crisp architectural fluting with thick 4-wall perimeters for watertight durability and a concealed drainage base saucer.',
  'Set of 2', 'Matte Bio-PLA / Water-Sealed Walls', '0.20 mm', '105 × 105 × 98 mm (each)',
  260, 9, '2–3 days', 4.8, 98, true, false,
  '[{"id":"navy-white","name":"Navy & Porcelain","hex":"#062758"},{"id":"cobalt-white","name":"Cobalt & Porcelain","hex":"#0367D9"},{"id":"sage-sand","name":"Sage & Warm Sand","hex":"#5C8270"},{"id":"terracotta","name":"Clay Terracotta","hex":"#C25E3E"}]'::jsonb,
  '["Includes matching hidden-lip drainage saucers","Reinforced 4-perimeter shell resists moisture","Ideal for succulents, cacti, and propagated cuttings"]'::jsonb
),
(
  'modulo-desk-caddy', 'Modulo Studio Desk Caddy', 'desk', 'Desk & Tech', 899, 1149,
  '/images/prod-desk-organizer.webp',
  'Modular deep navy and electric cobalt 3D printed desk organizer holding pens, ruler, and cards',
  'Five-bay workspace dock with precision cobalt dividers',
  'Keep fountain pens, metal rulers, business cards, and cables aligned in one rigid, low-footprint organizer. Non-slip silicone feet are seated into recessed pockets underneath.',
  'New Release', 'Carbon-Matte PETG + PLA Trim', '0.16 mm', '210 × 112 × 92 mm',
  315, 11, '2–3 days', 4.9, 74, true, true,
  '[{"id":"navy","name":"Precision Navy","hex":"#062758"},{"id":"cobalt","name":"Blueprint Cobalt","hex":"#0367D9"},{"id":"graphite","name":"Matte Graphite","hex":"#273142"}]'::jsonb,
  '["Optional custom engraved nameplate for corporate gifting","Recessed anti-slip rubber pads included","Impact-resistant PETG structural shell"]'::jsonb
),
(
  'voronoi-twist-vase', 'Twist Lattice Architectural Vase', 'decor', 'Home Decor', 1299, 1599,
  '/images/prod-geometric-vase.webp',
  'Tall twisted geometric 3D printed sculptural vase in silk cobalt blue and pearl white with dried eucalyptus stems',
  'Two-tone silk cobalt & pearl white sculptural centerpiece',
  'A dramatic 240 mm tall centerpiece rotating 110 degrees from base to rim. Printed with dual-finish silk cobalt transitioning into crisp matte porcelain, built for dried botanicals or minimalist standalone display.',
  'Limited Finish', 'Silk Dual-Tone PLA+', '0.12 mm', '118 × 118 × 240 mm',
  295, 16, '3–4 days', 4.9, 116, true, false,
  '[{"id":"cobalt","name":"Cobalt & Pearl","hex":"#0367D9"},{"id":"navy","name":"Navy & Silver","hex":"#062758"},{"id":"porcelain","name":"Pure Porcelain","hex":"#F1F5F9","ring":"#CBD5E1"}]'::jsonb,
  '["Ultra-fine 0.12 mm precision layer resolution","Weighted wide base keeps tall stems balanced","Pairs cleanly with pampas or dried eucalyptus"]'::jsonb
),
(
  'arch-headphone-stand', 'Cantilever Wave Headphone Stand', 'desk', 'Desk & Tech', 1099, 1399,
  '/images/prod-headphone-stand.webp',
  'Sculptural matte navy 3D printed wave headphone stand holding minimalist over-ear headphones',
  'Swept-arch studio stand with headband pressure contour',
  'Engineered to cradle full-size studio and gaming headsets without denting soft ear cushions. The sculpted wide saddle distributes weight evenly while keeping your desk silhouette uncluttered.',
  null, 'High-Strength PETG', '0.16 mm', '132 × 118 × 268 mm',
  380, 15, '2–3 days', 4.8, 89, true, false,
  '[{"id":"navy","name":"Precision Navy","hex":"#062758"},{"id":"graphite","name":"Matte Graphite","hex":"#273142"},{"id":"cobalt","name":"Blueprint Cobalt","hex":"#0367D9"}]'::jsonb,
  '["30% gyroid internal infill for zero wobble","Fits headsets up to 55 mm headband width","Built-in rear cable-management notch"]'::jsonb
),
(
  'lunar-lithophane-globe', 'Custom Lithophane Moon Lamp', 'gifts', 'Custom Gifts', 1899, 2499,
  '/images/prod-lithophane-lamp.webp',
  'Glowing 3D printed spherical textured moon and lithophane night lamp resting on a navy tripod stand',
  'Personalized photo-engraved sphere illuminated with warm LED',
  'Transform a cherished portrait or lunar relief map into a sculptural night lamp. Using variable-thickness light transmission, the smooth white sphere reveals sharp photographic contrast the moment you switch it on.',
  'Customizable', 'High-Detail Ivory Lithophane PLA', '0.12 mm', '140 mm dia. × 185 mm height',
  270, 19, '4–5 days', 5.0, 205, true, true,
  '[{"id":"porcelain","name":"Warm Ivory Globe","hex":"#F5EFE6","ring":"#D6CBB8"},{"id":"navy","name":"Ivory + Navy Stand","hex":"#062758"},{"id":"cobalt","name":"Ivory + Cobalt Stand","hex":"#0367D9"}]'::jsonb,
  '["Custom photo or name engraving on base included","Rechargeable touch-dimmer warm/neutral LED core","Gift-ready rigid kraft presentation box"]'::jsonb
),
(
  'ripple-wall-clock', 'Concentric Ripple Wall Clock', 'decor', 'Home Decor', 1499, 1899,
  '/images/prod-wall-clock.webp',
  'Minimalist concentric ripple 3D printed wall clock in matte white with navy and cobalt blue hands',
  'Silent-sweep architectural dial cast in layered wave geometry',
  'An understated focal piece for living rooms, studios, and conference rooms. Subtle concentric ripples shift tone throughout the day under changing sunlight, fitted with a silent quartz sweep mechanism.',
  null, 'Matte Architectural PLA+', '0.16 mm', '280 mm dia. × 34 mm depth',
  410, 18, '3–4 days', 4.9, 63, true, false,
  '[{"id":"porcelain","name":"White + Cobalt Hands","hex":"#F1F5F9","ring":"#CBD5E1"},{"id":"navy","name":"Navy + White Hands","hex":"#062758"},{"id":"sand","name":"Sand + Navy Hands","hex":"#D8C7B2"}]'::jsonb,
  '["Zero-tick silent quartz sweep movement","Keyhole rear mount for flush wall hanging","AA battery compartment hidden behind backplate"]'::jsonb
),
(
  'acoustic-phone-dock', 'Echohorn Acoustic Phone Dock', 'gifts', 'Custom Gifts', 699, 899,
  '/images/prod-phone-dock.webp',
  'Sculptural electric cobalt blue 3D printed passive acoustic phone amplifier and dock',
  'Power-free acoustic channel amplifier with cable pass-through',
  'An internal curved waveguide boosts smartphone speaker volume naturally by up to +9 dB without batteries or Bluetooth pairing. Great as a bedside desk dock or branded corporate team gift.',
  'Gift Pick', 'Matte High-Density PLA+', '0.16 mm', '112 × 98 × 84 mm',
  195, 7, '2–3 days', 4.7, 118, true, true,
  '[{"id":"cobalt","name":"Blueprint Cobalt","hex":"#0367D9"},{"id":"navy","name":"Precision Navy","hex":"#062758"},{"id":"porcelain","name":"Porcelain White","hex":"#F1F5F9","ring":"#CBD5E1"},{"id":"graphite","name":"Matte Graphite","hex":"#273142"}]'::jsonb,
  '["Compatible with slim-case smartphones up to 14 mm thick","Integrated braided-cable charging slot","Bulk logo embossing available via MRS Solutions"]'::jsonb
)
on conflict (id) do nothing;
