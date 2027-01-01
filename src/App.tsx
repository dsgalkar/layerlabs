import { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { StoreProvider } from './components/StoreContext';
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
import type { Product } from './components/data/catalog';

export default function App() {
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <CartProvider>
          <div className="flex min-h-screen flex-col bg-[#F7F9FC] text-[#062758]">
            <Header onSelectProduct={setActiveProduct} />

            <main id="main-content" className="flex-1">
              <Hero />
              <ShopSection onSelectProduct={setActiveProduct} />
              <CustomOrderStudio />
              <MaterialsSection />
              <ProcessSection />
              <AboutSection />
              <FaqSection />
            </main>

            <Footer />

            <ProductModal product={activeProduct} onClose={() => setActiveProduct(null)} />
            <CartDrawer />
            <WishlistDrawer onSelectProduct={setActiveProduct} />
            <AuthModal />
            <AccountModal />
            <AdminDashboard />
            <ToastBanner />
          </div>
        </CartProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
