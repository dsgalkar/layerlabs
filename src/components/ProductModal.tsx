import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Clock, Heart, Layers, Ruler, Scale, ShoppingBag, Star, X } from 'lucide-react';
import { formatINR, type Product } from '../data/catalog';
import { useCart } from './CartContext';
import { useStore } from './StoreContext';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductModal({ product, onClose }: ProductModalProps) {
  const { addItem, openCart } = useCart();
  const { isWishlisted, toggleWishlist } = useStore();
  const [swatchId, setSwatchId] = useState('');
  const [customText, setCustomText] = useState('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      setSwatchId(product.swatches[0].id);
      setCustomText('');
      setQty(1);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [product, onClose]);

  const activeSwatch = product?.swatches.find((s) => s.id === swatchId) ?? product?.swatches[0];

  const handleAdd = () => {
    if (!product || !activeSwatch) return;
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: qty,
      image: product.image,
      swatchName: activeSwatch.name,
      swatchHex: activeSwatch.hex,
      customText: customText.trim() || undefined,
    });
    onClose();
    openCart();
  };

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#011B42]/60 backdrop-blur-sm"
          />

          {/* Modal Surface */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overscroll-contain relative z-10 grid max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-[0_32px_80px_-20px_rgba(1,27,66,0.45)] md:grid-cols-2"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#062758] shadow-md transition-colors hover:bg-[#062758] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Left Product Image */}
            <div className="relative bg-[#EEF3FA] md:min-h-[460px]">
              <img
                src={product.image}
                alt={product.alt}
                width={800}
                height={600}
                className="h-full w-full object-cover"
              />
              {product.badge && (
                <span className="absolute left-4 top-4 rounded-full bg-[#062758] px-3 py-1 text-[12px] font-semibold text-white">
                  {product.badge}
                </span>
              )}
            </div>

            {/* Right Product Specs & Order */}
            <div className="flex flex-col p-6 sm:p-8">
              <div className="flex items-center gap-3 text-[13px] text-[#52698A]">
                <span className="font-semibold text-[#0367D9]">{product.categoryLabel}</span>
                <span aria-hidden="true">•</span>
                <span className="flex items-center gap-1 font-medium text-[#011B42]">
                  <Star className="h-3.5 w-3.5 fill-[#0367D9] text-[#0367D9]" aria-hidden="true" />
                  {product.rating.toFixed(1)} ({product.reviewCount} reviews)
                </span>
              </div>

              <h3 id="product-modal-title" className="mt-2 text-[26px] font-bold leading-tight text-[#011B42]">
                {product.name}
              </h3>

              <div className="mt-2.5 flex items-baseline gap-3">
                <span className="font-mono-spec text-[26px] font-bold text-[#011B42]">
                  {formatINR(product.price)}
                </span>
                {product.compareAtPrice && (
                  <span className="font-mono-spec text-[15px] text-[#647B9C] line-through">
                    {formatINR(product.compareAtPrice)}
                  </span>
                )}
                <span className="text-[12px] font-medium text-[#0D7A5F]">Incl. GST</span>
              </div>

              <p className="mt-4 text-[14.5px] leading-[1.6] text-[#334A6B]">
                {product.description}
              </p>

              {/* Swatches */}
              <div className="mt-5">
                <p className="text-[13px] font-semibold text-[#062758]">
                  Finish: <span className="font-normal text-[#4C6485]">{activeSwatch?.name}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2.5">
                  {product.swatches.map((sw) => {
                    const active = sw.id === activeSwatch?.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setSwatchId(sw.id)}
                        aria-label={`Select ${sw.name}`}
                        aria-pressed={active}
                        className={`h-8 w-8 rounded-full transition-transform hover:scale-110 ${
                          active ? 'ring-2 ring-[#0367D9] ring-offset-2' : ''
                        }`}
                        style={{
                          backgroundColor: sw.hex,
                          border: sw.ring ? `1.5px solid ${sw.ring}` : '1.5px solid rgba(1,27,66,0.16)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Optional Personalization Field */}
              {product.customizableText && (
                <div className="mt-4">
                  <label htmlFor="modal-custom-text" className="block text-[13px] font-semibold text-[#062758]">
                    Custom engraving / nameplate text (optional)
                  </label>
                  <input
                    id="modal-custom-text"
                    type="text"
                    maxLength={28}
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="e.g., Rohan’s Desk, EST. 2026…"
                    className="mt-1.5 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                  />
                </div>
              )}

              {/* Technical Spec Grid */}
              <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl bg-[#F4F8FD] p-3.5 text-[12.5px]">
                <div className="flex items-center gap-2 text-[#334A6B]">
                  <Layers className="h-4 w-4 shrink-0 text-[#0367D9]" aria-hidden="true" />
                  <span className="font-mono-spec font-semibold text-[#011B42]">{product.layerHeight}</span>
                </div>
                <div className="flex items-center gap-2 text-[#334A6B]">
                  <Ruler className="h-4 w-4 shrink-0 text-[#0367D9]" aria-hidden="true" />
                  <span className="font-mono-spec font-semibold text-[#011B42]">{product.dimensions}</span>
                </div>
                <div className="flex items-center gap-2 text-[#334A6B]">
                  <Scale className="h-4 w-4 shrink-0 text-[#0367D9]" aria-hidden="true" />
                  <span className="font-mono-spec font-semibold text-[#011B42]">{product.weightGrams} g</span>
                </div>
                <div className="flex items-center gap-2 text-[#334A6B]">
                  <Clock className="h-4 w-4 shrink-0 text-[#0367D9]" aria-hidden="true" />
                  <span className="font-semibold text-[#011B42]">Ships {product.leadTimeDays}</span>
                </div>
              </div>

              <ul className="mt-4 space-y-1.5 text-[13px] text-[#334A6B]">
                {product.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7A5F]" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              {/* Qty & CTA */}
              <div className="mt-6 flex items-center gap-3">
                <div className="flex h-12 items-center rounded-full border border-[#CBD8EA] bg-[#F7F9FC] px-2">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold text-[#062758] hover:bg-[#E2EBF7]"
                  >
                    −
                  </button>
                  <span className="font-mono-spec w-8 text-center text-[15px] font-bold text-[#011B42]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(50, q + 1))}
                    aria-label="Increase quantity"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold text-[#062758] hover:bg-[#E2EBF7]"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleAdd}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#062758] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {product.inStock
                    ? `Add to Cart — ${formatINR(product.price * qty)}`
                    : 'Currently Out of Stock'}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={
                    isWishlisted(product.id)
                      ? `Remove ${product.name} from wishlist`
                      : `Save ${product.name} to wishlist`
                  }
                  aria-pressed={isWishlisted(product.id)}
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isWishlisted(product.id)
                      ? 'border-rose-300 bg-rose-50 text-rose-600'
                      : 'border-[#CBD8EA] bg-white text-[#062758] hover:border-rose-300 hover:text-rose-600'
                  }`}
                >
                  <Heart
                    className={`h-5 w-5 ${isWishlisted(product.id) ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
