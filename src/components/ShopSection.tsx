import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpDown, Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import {
  CATEGORIES,
  formatINR,
  type CategoryId,
  type Product,
} from '../data/catalog';
import { useCart } from './CartContext';
import { useStore } from './StoreContext';

interface ShopSectionProps {
  onSelectProduct: (product: Product) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

export function ShopSection({ onSelectProduct }: ShopSectionProps) {
  const { addItem } = useCart();
  const { products, isWishlisted, toggleWishlist } = useStore();
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedSwatches, setSelectedSwatches] = useState<Record<string, string>>({});

  const filteredProducts = useMemo(() => {
    const base =
      activeCategory === 'all'
        ? products
        : products.filter((p) => p.category === activeCategory);
    const list = [...base];
    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') list.sort((a, b) => b.rating - a.rating);
    return list;
  }, [products, activeCategory, sortBy]);

  const handleQuickAdd = (product: Product) => {
    if (!product.inStock) return;
    const activeSwatchId = selectedSwatches[product.id] ?? product.swatches[0].id;
    const sw = product.swatches.find((s) => s.id === activeSwatchId) ?? product.swatches[0];
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: 1,
      image: product.image,
      swatchName: sw.name,
      swatchHex: sw.hex,
    });
  };

  return (
    <section id="shop" className="bg-[#F7F9FC] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading Row */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-[clamp(2rem,3.4vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#011B42]">
              Ready-to-Print Collection
            </h2>
            <p className="mt-2.5 text-[16px] leading-[1.6] text-[#334A6B]">
              Each article is printed to order on enclosed CoreXY systems and hand-finished by MRS
              Solutions before dispatch.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="shop-sort" className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#4C6485]">
              <ArrowUpDown className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
              <span>Sort</span>
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-11 rounded-full border border-[#CBD8EA] bg-white px-4 text-[13.5px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] focus-visible:border-[#0367D9] focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter articles by category"
          className="mt-8 flex flex-wrap gap-2 border-b border-[#DCE5F2] pb-5"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            const count =
              cat.id === 'all'
                ? products.length
                : products.filter((p) => p.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`relative inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors ${
                  active
                    ? 'text-white'
                    : 'border border-[#D5E0EE] bg-white text-[#062758] hover:border-[#0367D9] hover:text-[#0367D9]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeCategoryPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#062758]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
                <span
                  className={`font-mono-spec relative z-10 text-[11.5px] ${
                    active ? 'text-sky-200' : 'text-[#52698A]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        <motion.div
          layout
          className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          <AnimatePresence mode="popLayout">
            {filteredProducts.map((product) => {
              const activeSwatchId = selectedSwatches[product.id] ?? product.swatches[0].id;
              const activeSwatch =
                product.swatches.find((s) => s.id === activeSwatchId) ?? product.swatches[0];
              const savingsPct = product.compareAtPrice
                ? Math.round((1 - product.price / product.compareAtPrice) * 100)
                : 0;

              return (
                <motion.article
                  key={product.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.25 }}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#DCE5F2] bg-white shadow-[var(--shadow-card)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#B4C6DF] hover:shadow-[var(--shadow-card-hover)]"
                >
                  {/* Product Studio Image */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EEF3FA]">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0367D9]"
                      aria-label={`View details for ${product.name}`}
                    >
                      <img
                        src={product.image}
                        alt={product.alt}
                        width={600}
                        height={450}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </button>

                    {!product.inStock ? (
                      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#B91C1C]/95 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        Out of Stock
                      </span>
                    ) : product.badge ? (
                      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#062758]/92 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        {product.badge}
                      </span>
                    ) : null}

                    <div className="absolute right-3 top-3 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id)}
                        aria-label={
                          isWishlisted(product.id)
                            ? `Remove ${product.name} from wishlist`
                            : `Add ${product.name} to wishlist`
                        }
                        aria-pressed={isWishlisted(product.id)}
                        className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-sm transition-colors ${
                          isWishlisted(product.id)
                            ? 'bg-rose-500 text-white hover:bg-rose-600'
                            : 'bg-white/92 text-[#062758] hover:bg-white hover:text-rose-600'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${isWishlisted(product.id) ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        aria-label={`Quick view ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/92 text-[#062758] shadow-sm backdrop-blur-sm transition-[opacity,transform,color] duration-200 hover:bg-[#0367D9] hover:text-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Product Details */}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-[#52698A]">
                      <span>{product.categoryLabel}</span>
                      <span className="flex items-center gap-1 font-medium text-[#062758]">
                        <Star className="h-3.5 w-3.5 fill-[#0367D9] text-[#0367D9]" aria-hidden="true" />
                        <span className="tabular-nums">{product.rating.toFixed(1)}</span>
                        <span className="text-[#5C7394]">({product.reviewCount})</span>
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-[16.5px] font-bold leading-snug text-[#011B42]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left transition-colors hover:text-[#0367D9]"
                      >
                        {product.name}
                      </button>
                    </h3>

                    <p className="mt-1 line-clamp-2 text-[13.5px] leading-[1.45] text-[#4C6485]">
                      {product.tagline}
                    </p>

                    {/* Color Swatch Selector */}
                    <div className="mb-auto mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5" role="group" aria-label={`Color finishes for ${product.name}`}>
                        {product.swatches.map((sw) => {
                          const selected = sw.id === activeSwatch.id;
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              onClick={() =>
                                setSelectedSwatches((prev) => ({ ...prev, [product.id]: sw.id }))
                              }
                              aria-label={`${sw.name} finish`}
                              aria-pressed={selected}
                              title={sw.name}
                              className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                                selected ? 'ring-2 ring-[#0367D9] ring-offset-1' : ''
                              }`}
                              style={{
                                backgroundColor: sw.hex,
                                border: sw.ring
                                  ? `1px solid ${sw.ring}`
                                  : '1px solid rgba(1,27,66,0.16)',
                              }}
                            />
                          );
                        })}
                      </div>
                      <span className="font-mono-spec text-[11px] text-[#52698A]">
                        {product.layerHeight}
                      </span>
                    </div>

                    {/* Price + Add to Cart */}
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E6EEF8] pt-3.5">
                      <div>
                        <span className="font-mono-spec text-[18px] font-bold text-[#011B42]">
                          {formatINR(product.price)}
                        </span>
                        {product.compareAtPrice && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-spec text-[11.5px] text-[#647B9C] line-through">
                              {formatINR(product.compareAtPrice)}
                            </span>
                            <span className="text-[11px] font-semibold text-[#0D7A5F]">
                              −{savingsPct}%
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!product.inStock}
                        onClick={() => handleQuickAdd(product)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#062758] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        {product.inStock ? 'Add' : 'Sold Out'}
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
