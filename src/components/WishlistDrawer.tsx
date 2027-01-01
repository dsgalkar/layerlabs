import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from './StoreContext';
import { useCart } from './CartContext';
import { formatINR, type Product } from './data/catalog';

interface WishlistDrawerProps {
  onSelectProduct: (product: Product) => void;
}

export function WishlistDrawer({ onSelectProduct }: WishlistDrawerProps) {
  const {
    wishlistOpen,
    closeWishlist,
    wishlistProducts,
    toggleWishlist,
    clearWishlist,
    currentUser,
    openAuth,
  } = useStore();
  const { addItem, openCart } = useCart();

  useEffect(() => {
    if (!wishlistOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWishlist();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [wishlistOpen, closeWishlist]);

  const moveToCart = (product: Product) => {
    if (!product.inStock) return;
    const sw = product.swatches[0];
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: 1,
      image: product.image,
      swatchName: sw?.name,
      swatchHex: sw?.hex,
    });
    toggleWishlist(product.id);
    closeWishlist();
    openCart();
  };

  const moveAllToCart = () => {
    const inStockItems = wishlistProducts.filter((p) => p.inStock);
    for (const product of inStockItems) {
      const sw = product.swatches[0];
      addItem({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: 1,
        image: product.image,
        swatchName: sw?.name,
        swatchHex: sw?.hex,
      });
    }
    if (inStockItems.length > 0) {
      clearWishlist();
      closeWishlist();
      openCart();
    }
  };

  return (
    <AnimatePresence>
      {wishlistOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Saved wishlist"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeWishlist}
            className="absolute inset-0 bg-[#011B42]/55 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="overscroll-contain relative z-10 flex h-[100dvh] w-full max-w-full flex-col bg-white shadow-[var(--shadow-drawer)] sm:max-w-[420px]"
          >
            <div className="flex items-center justify-between border-b border-[#DCE5F2] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Heart className="h-5 w-5 fill-[#0367D9] text-[#0367D9]" aria-hidden="true" />
                <h2 className="text-[19px] font-bold text-[#011B42]">
                  Wishlist ({wishlistProducts.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={closeWishlist}
                aria-label="Close wishlist drawer"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#062758] transition-colors hover:bg-[#EEF3FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!currentUser && wishlistProducts.length > 0 && (
              <div className="flex items-center justify-between gap-2 border-b border-[#E4ECF6] bg-[#F2F7FE] px-5 py-2.5 text-[12.5px] text-[#334A6B]">
                <span>Sign in to sync your saved items to your account.</span>
                <button
                  type="button"
                  onClick={() => {
                    closeWishlist();
                    openAuth('login');
                  }}
                  className="shrink-0 font-semibold text-[#0367D9] underline underline-offset-2"
                >
                  Sign in
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {wishlistProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF3FA] text-[#52698A]">
                    <Heart className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-[17px] font-bold text-[#011B42]">No saved articles yet</p>
                  <p className="mt-1.5 max-w-[260px] text-[13.5px] text-[#4C6485]">
                    Tap the heart icon on any lamp, planter, or desk piece to save it here for later.
                  </p>
                  <a
                    href="#shop"
                    onClick={closeWishlist}
                    className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#062758] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0367D9]"
                  >
                    Browse Collection
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {wishlistProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          closeWishlist();
                          onSelectProduct(product);
                        }}
                        className="shrink-0 overflow-hidden rounded-xl bg-[#EEF3FA]"
                        aria-label={`Inspect ${product.name}`}
                      >
                        <img
                          src={product.image}
                          alt={product.alt}
                          width={76}
                          height={76}
                          className="h-[74px] w-[74px] object-cover"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              closeWishlist();
                              onSelectProduct(product);
                            }}
                            className="truncate text-left text-[14.5px] font-bold text-[#011B42] hover:text-[#0367D9]"
                          >
                            {product.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(product.id)}
                            aria-label={`Remove ${product.name} from wishlist`}
                            className="rounded-md p-1.5 text-[#647B9C] hover:bg-rose-50 hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <p className="mt-0.5 text-[12px] text-[#52698A]">
                          {product.categoryLabel} • {product.inStock ? 'In Stock' : 'Out of Stock'}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono-spec text-[15px] font-bold text-[#011B42]">
                            {formatINR(product.price)}
                          </span>
                          <button
                            type="button"
                            disabled={!product.inStock}
                            onClick={() => moveToCart(product)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#062758] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            {product.inStock ? 'Move to Cart' : 'Unavailable'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {wishlistProducts.length > 0 && (
              <div className="pb-safe border-t border-[#DCE5F2] bg-[#F8FAFD] px-4 py-4 sm:px-5">
                <button
                  type="button"
                  disabled={wishlistProducts.every((p) => !p.inStock)}
                  onClick={moveAllToCart}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#062758] px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Move Available Items to Cart
                </button>
                <button
                  type="button"
                  onClick={clearWishlist}
                  className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center rounded-full text-[13px] font-semibold text-[#52698A] transition-colors hover:bg-[#E2EBF7] hover:text-[#B91C1C]"
                >
                  Clear Wishlist
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
