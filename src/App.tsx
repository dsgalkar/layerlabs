import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { StoreProvider, useStore } from './components/StoreContext';
import { CartProvider } from './components/CartContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ShopSection } from './components/ShopSection';
import { CustomOrderStudio } from './components/CustomOrderStudio';
import { MaterialsSection } from './components/MaterialsSection';
import { ProcessSection } from './components/ProcessSection';
import { AboutSection } from './components/AboutSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { AuthModal } from './components/AuthModal';
import { AccountModal } from './components/AccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { ToastBanner } from './components/ToastBanner';
import { CATEGORIES, type CategoryId, type Product } from './components/data/catalog';
import { readUrlState, setPageTitle, updateUrlState } from './utils/routing';

function StorefrontShell() {
  const { products } = useStore();
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryId>(() => readUrlState().category);
  const [searchQuery, setSearchQuery] = useState<string>(() => readUrlState().query);

  // Open deep-linked product on initial load once catalog is ready
  useEffect(() => {
    const initial = readUrlState();
    if (initial.productId) {
      const match = products.find((p) => p.id === initial.productId);
      if (match) {
        setActiveProduct(match);
        setPageTitle(match.name);
      }
    } else if (initial.query) {
      setPageTitle(`Search: ${initial.query}`);
    } else if (initial.category !== 'all') {
      const catLabel = CATEGORIES.find((c) => c.id === initial.category)?.label;
      setPageTitle(catLabel);
    }
    // Only run when initial product list mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep UI synced with browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const state = readUrlState();
      setActiveCategory(state.category);
      setSearchQuery(state.query);
      if (state.productId) {
        const match = products.find((p) => p.id === state.productId) ?? null;
        setActiveProduct(match);
        setPageTitle(match?.name);
      } else {
        setActiveProduct(null);
        const catLabel =
          state.category !== 'all'
            ? CATEGORIES.find((c) => c.id === state.category)?.label
            : undefined;
        setPageTitle(state.query ? `Search: ${state.query}` : catLabel);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [products]);

  const handleSelectProduct = useCallback((product: Product) => {
    setActiveProduct(product);
    updateUrlState({ productId: product.id });
    setPageTitle(product.name);
  }, []);

  const handleCloseProduct = useCallback(() => {
    setActiveProduct(null);
    updateUrlState({ productId: null });
    const catLabel =
      activeCategory !== 'all'
        ? CATEGORIES.find((c) => c.id === activeCategory)?.label
        : undefined;
    setPageTitle(searchQuery ? `Search: ${searchQuery}` : catLabel);
  }, [activeCategory, searchQuery]);

  const handleSelectCategory = useCallback((category: CategoryId) => {
    setActiveCategory(category);
    updateUrlState({ category }, '#shop');
    const catLabel =
      category !== 'all' ? CATEGORIES.find((c) => c.id === category)?.label : undefined;
    setPageTitle(catLabel);
  }, []);

  const handleSearchSubmit = useCallback((query: string, category?: CategoryId) => {
    const nextCat = category ?? 'all';
    setSearchQuery(query);
    setActiveCategory(nextCat);
    updateUrlState({ query, category: nextCat }, '#shop');
    setPageTitle(query ? `Search: ${query}` : undefined);
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    updateUrlState({ query: '' });
    const catLabel =
      activeCategory !== 'all'
        ? CATEGORIES.find((c) => c.id === activeCategory)?.label
        : undefined;
    setPageTitle(catLabel);
  }, [activeCategory]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9FC] text-[#062758]">
      <Header onSelectProduct={handleSelectProduct} onSearchSubmit={handleSearchSubmit} />

      <main id="main-content" className="flex-1">
        <Hero />
        <ShopSection
          onSelectProduct={handleSelectProduct}
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          searchQuery={searchQuery}
          onClearSearch={handleClearSearch}
        />
        <CustomOrderStudio />
        <MaterialsSection />
        <ProcessSection />
        <AboutSection />
        <FaqSection />
      </main>

      <Footer onSelectCategory={handleSelectCategory} />

      <ProductModal product={activeProduct} onClose={handleCloseProduct} />
      <CartDrawer />
      <WishlistDrawer onSelectProduct={handleSelectProduct} />
      <AuthModal />
      <AccountModal />
      <AdminDashboard />
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <CartProvider>
          <StorefrontShell />
        </CartProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
