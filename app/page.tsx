'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'motion/react';
import { Check } from 'lucide-react';
import { Product } from '../lib/types/store';

// Custom Hooks
import { useStoreAuth } from '../hooks/useStoreAuth';
import { useStoreData } from '../hooks/useStoreData';
import { useCart } from '../hooks/useCart';
import { useOrdersAndCheckout } from '../hooks/useOrdersAndCheckout';
import { useUrlSync } from '../hooks/useUrlSync';

// Specialized Components (always visible on initial load)
import Navbar from '../components/layout/Navbar';
import MobileBottomNav from '../components/layout/MobileBottomNav';
import Footer from '../components/layout/Footer';
import HomeView from '../components/store/HomeView';

// Lazy-loaded Views & Modals (code-split from initial bundle)
const ProductsView = dynamic(() => import('../components/store/ProductsView'));
const OffersView = dynamic(() => import('../components/store/OffersView'));
const WhiteFridayView = dynamic(() => import('../components/store/WhiteFridayView'));
const AboutView = dynamic(() => import('../components/store/AboutView'));
const ComplaintsSection = dynamic(() => import('../components/store/ComplaintsSection'));
const CartDrawer = dynamic(() => import('../components/cart/CartDrawer'), { ssr: false });
const CheckoutModal = dynamic(() => import('../components/cart/CheckoutModal'), { ssr: false });
const FlyToCartParticles = dynamic(() => import('../components/cart/FlyToCartParticles'), { ssr: false });
const ProductDetailsModal = dynamic(() => import('../components/modals/ProductDetailsModal'), { ssr: false });
const AuthModal = dynamic(() => import('../components/modals/AuthModal'), { ssr: false });
const OrderTrackerModal = dynamic(() => import('../components/modals/OrderTrackerModal'), { ssr: false });

export default function StorePage() {
  // 1. Navigation & Filter UI States
  const [currentTab, setCurrentTab] = useState<'home' | 'products' | 'white_friday' | 'offers' | 'about' | 'complaints'>('home');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [priceRange, setPriceRange] = useState<number>(0);
  const [complaintPrefilledOrderId, setComplaintPrefilledOrderId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Product Details Modal State
  const [selectedProductDetails, setSelectedProductDetails] = useState<Product | null>(null);
  const [selectedProductInitialQty, setSelectedProductInitialQty] = useState<number>(1);
  const [isProductDetailsOpen, setIsProductDetailsOpen] = useState<boolean>(false);

  const handleOpenProductDetails = (p: Product, initialQty: number = 1) => {
    setSelectedProductDetails(p);
    setSelectedProductInitialQty(initialQty || 1);
    setIsProductDetailsOpen(true);
  };

  // 2. Custom Hooks Initialization
  const authState = useStoreAuth();
  const storeData = useStoreData(authState.user, authState.userRole);
  const cartState = useCart(storeData.products, storeData.offers);
  const checkoutState = useOrdersAndCheckout(
    authState.user,
    cartState.cart,
    cartState.saveCart,
    cartState.subtotal,
    cartState.hasFreeShippingOffer
  );

  // Sync state with URL query parameters
  useUrlSync({
    currentTab,
    setCurrentTab,
    activeCategory,
    setActiveCategory,
    products: storeData.products,
    selectedProductDetails,
    setSelectedProductDetails,
    isProductDetailsOpen,
    setIsProductDetailsOpen
  });

  // Scroll smoothly to top when switching store tabs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab]);

  // 3. Simple UI Helpers
  const handleCopyLink = (productId: string) => {
    const url = `${window.location.origin}/products/${productId}`;
    navigator.clipboard.writeText(url);
    setCopiedLinkId(productId);
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  const filteredProducts = storeData.products.filter((prod) => {
    const searchMatch = prod.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        prod.description.toLowerCase().includes(searchTerm.toLowerCase());
    const categoryMatch = activeCategory === 'all' || prod.category === activeCategory;
    const priceMatch = priceRange === 0 || prod.price <= priceRange;
    return searchMatch && categoryMatch && priceMatch;
  });

  const seoStructuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "itemListElement": storeData.products.filter(p => p.isAvailable).map((p, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "Product",
        "name": p.seoTitle || p.name,
        "description": p.seoDescription || p.description,
        "image": p.image,
        "keywords": p.seoKeywords || undefined,
        "offers": {
          "@type": "Offer",
          "priceCurrency": "EGP",
          "price": p.price,
          "availability": "https://schema.org/InStock"
        }
      }
    }))
  };

  const totalCartItems = cartState.cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(seoStructuredData) }}
      />
      
      <div className="flex flex-col min-h-screen bg-[#F8FAFC] text-slate-800 w-full min-w-0" id="main-app">
        
        {/* Toast Notification */}
        <AnimatePresence>
          {cartState.addedItemName && (
            <motion.div 
              initial={{ opacity: 0, y: -20, x: '-50%' }}
              animate={{ opacity: 1, y: 16 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-0 left-1/2 -translate-x-1/2 z-50 bg-white border border-amber-200/80 px-5 py-3.5 rounded-xl shadow-lg flex items-center gap-3"
              id="toast-added"
            >
              <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
                <Check className="w-3 h-3" />
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-400">تمت الإضافة للسلة</p>
                <p className="text-xs font-bold text-slate-800 line-clamp-1">{cartState.addedItemName}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* HEADER */}
        <Navbar
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          pendingComplaintsCount={storeData.pendingComplaintsCount}
          userOrdersCount={checkoutState.userOrders.length}
          userRole={authState.userRole}
          checkingAuth={authState.checkingAuth}
          user={authState.user}
          onSignOut={authState.handleSignOut}
          onOpenAuthModal={() => authState.setIsAuthModalOpen(true)}
          onOpenCart={() => cartState.setIsCartOpen(true)}
          onOpenTracker={() => checkoutState.setIsTrackerOpen(true)}
          cartItemsCount={totalCartItems}
          isCartBouncing={cartState.isCartBouncing}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onResetCategory={() => setActiveCategory('all')}
        />

        {/* MAIN VIEW */}
        <main className="flex-1 w-full min-w-0 flex flex-col overflow-x-clip relative" id="layout-body">
          {currentTab === 'home' ? (
            <HomeView
              categories={storeData.categories}
              setActiveCategory={setActiveCategory}
              setCurrentTab={setCurrentTab}
              offers={storeData.offers}
              products={storeData.products}
              whiteFridaySettings={storeData.whiteFridaySettings}
              onAddOfferToCart={cartState.handleAddOfferToCart}
              onAddToCart={cartState.handleAddToCart}
              onSelectProduct={handleOpenProductDetails}
              loading={storeData.loading}
            />
          ) : currentTab === 'white_friday' ? (
            <WhiteFridayView
              products={storeData.products}
              categories={storeData.categories}
              whiteFridaySettings={storeData.whiteFridaySettings}
              setCurrentTab={setCurrentTab}
              onAddToCart={cartState.handleAddToCart}
              onSelectProduct={handleOpenProductDetails}
              copiedLinkId={copiedLinkId}
              onCopyLink={handleCopyLink}
              loading={storeData.loading}
            />
          ) : currentTab === 'about' ? (
            <AboutView />
          ) : currentTab === 'offers' ? (
            <OffersView
              offers={storeData.offers}
              products={storeData.products}
              setCurrentTab={setCurrentTab}
              onAddOfferToCart={cartState.handleAddOfferToCart}
              loading={storeData.loading}
            />
          ) : currentTab === 'complaints' ? (
            <ComplaintsSection
              user={authState.user}
              userOrders={checkoutState.userOrders}
              prefilledOrderId={complaintPrefilledOrderId}
              onClearPrefilledOrder={() => setComplaintPrefilledOrderId(null)}
              onGoToProducts={() => setCurrentTab('products')}
            />
          ) : (
            <ProductsView
              categories={storeData.categories}
              activeCategory={activeCategory}
              setActiveCategory={setActiveCategory}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              priceRange={priceRange}
              setPriceRange={setPriceRange}
              loading={storeData.loading}
              filteredProducts={filteredProducts}
              allProducts={storeData.products}
              setCurrentTab={setCurrentTab}
              onSelectProduct={(p) => {
                setSelectedProductDetails(p);
                setIsProductDetailsOpen(true);
              }}
              onAddToCart={cartState.handleAddToCart}
              copiedLinkId={copiedLinkId}
              onCopyLink={handleCopyLink}
            />
          )}
        </main>

        {/* SHARED FOOTER */}
        <Footer
          categories={storeData.categories}
          setActiveCategory={setActiveCategory}
          setCurrentTab={setCurrentTab}
        />

        {/* MOBILE NAV */}
        <MobileBottomNav
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          userOrdersCount={checkoutState.userOrders.length}
          cartCount={totalCartItems}
          userRole={authState.userRole}
          onOpenTracker={() => checkoutState.setIsTrackerOpen(true)}
          onOpenCart={() => cartState.setIsCartOpen(true)}
        />

        {/* MODALS & DRAWERS */}
        <CartDrawer
          isOpen={cartState.isCartOpen}
          onClose={() => cartState.setIsCartOpen(false)}
          cart={cartState.cart}
          offers={storeData.offers}
          hasFreeShippingOffer={cartState.hasFreeShippingOffer}
          onUpdateQty={cartState.handleUpdateQty}
          onRemoveItem={cartState.handleRemoveItem}
          onProceedToCheckout={() => {
            cartState.setIsCartOpen(false);
            checkoutState.setIsCheckoutOpen(true);
          }}
          subtotal={cartState.subtotal}
        />

        <CheckoutModal
          isOpen={checkoutState.isCheckoutOpen}
          onClose={() => checkoutState.setIsCheckoutOpen(false)}
          successOrder={checkoutState.successOrder}
          setSuccessOrder={checkoutState.setSuccessOrder}
          user={authState.user}
          userRole={authState.userRole}
          checkoutForm={checkoutState.checkoutForm}
          setCheckoutForm={checkoutState.setCheckoutForm}
          isShippingRatesOpen={checkoutState.isShippingRatesOpen}
          setIsShippingRatesOpen={checkoutState.setIsShippingRatesOpen}
          cart={cartState.cart}
          subtotal={cartState.subtotal}
          shippingCalculation={checkoutState.shippingCalculation}
          hasFreeShippingOffer={cartState.hasFreeShippingOffer}
          currentShippingCost={checkoutState.currentShippingCost}
          checkoutGrandTotal={checkoutState.checkoutGrandTotal}
          orderInProgress={checkoutState.orderInProgress}
          onSubmit={checkoutState.handleCheckoutSubmit}
        />

        <ProductDetailsModal
          isOpen={isProductDetailsOpen}
          onClose={() => {
            setIsProductDetailsOpen(false);
            setSelectedProductDetails(null);
            setSelectedProductInitialQty(1);
          }}
          product={selectedProductDetails}
          initialQuantity={selectedProductInitialQty}
          categories={storeData.categories}
          user={authState.user}
          onRateProduct={(prod, rating) => 
            storeData.handleRateProduct(prod, rating, (updated) => setSelectedProductDetails(updated))
          }
          onAddToCart={cartState.handleAddToCart}
          onCopyLink={handleCopyLink}
          copiedLinkId={copiedLinkId}
        />

        <AuthModal
          isOpen={authState.isAuthModalOpen}
          onClose={() => authState.setIsAuthModalOpen(false)}
          onGoogleSignIn={authState.handleGoogleSignIn}
          authError={authState.authError}
        />

        <OrderTrackerModal
          isOpen={checkoutState.isTrackerOpen}
          onClose={() => checkoutState.setIsTrackerOpen(false)}
          userOrders={checkoutState.userOrders}
          isTrackingLoading={checkoutState.isTrackingLoading}
          userOrdersTab={checkoutState.userOrdersTab}
          setUserOrdersTab={checkoutState.setUserOrdersTab}
          onGoToProducts={() => {
            checkoutState.setIsTrackerOpen(false);
            setCurrentTab('products');
          }}
          onFileComplaint={(orderId) => {
            checkoutState.setIsTrackerOpen(false);
            setComplaintPrefilledOrderId(orderId);
            setCurrentTab('complaints');
          }}
          onCancelOrder={checkoutState.handleUserCancelOrder}
        />

        <FlyToCartParticles particles={cartState.flyingParticles} />
      </div>
    </>
  );
}
