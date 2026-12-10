'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Star, ShoppingCart, Link2, Check, ExternalLink } from 'lucide-react';
import { Product, Category } from '../../lib/types/store';
import TieredOfferSelector from '../store/TieredOfferSelector';
import { getProductTierPricing } from '../../lib/pricing';

interface ProductDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  categories: Category[];
  user: any;
  onRateProduct: (product: Product, star: number) => void;
  onAddToCart: (product: Product, e: React.MouseEvent, quantity?: number) => void;
  onCopyLink: (id: string) => void;
  copiedLinkId: string | null;
  initialQuantity?: number;
}

export default function ProductDetailsModal({
  isOpen,
  onClose,
  product,
  categories,
  user,
  onRateProduct,
  onAddToCart,
  onCopyLink,
  copiedLinkId,
  initialQuantity = 1
}: ProductDetailsModalProps) {
  const [selectedQuantity, setSelectedQuantity] = useState<number>(initialQuantity);

  useEffect(() => {
    setSelectedQuantity(initialQuantity || 1);
  }, [product?.id, initialQuantity]);

  if (!isOpen || !product) return null;

  const pricing = getProductTierPricing(product, selectedQuantity);

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.5 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-900 z-50 transition-opacity cursor-pointer"
        onClick={onClose}
      />
      <motion.div 
        initial={{ opacity: 0, y: 50, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 50, scale: 0.95 }}
        className="fixed inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[700px] max-h-[95vh] bg-white md:rounded-3xl rounded-t-3xl shadow-2xl z-50 overflow-hidden flex flex-col"
        dir="rtl"
      >
        <div className="relative h-64 md:h-80 bg-slate-50 shrink-0">
          <img 
            src={(product.tieredPricing?.find(t => t.quantity === selectedQuantity)?.image) || ((product.isWhiteFriday && product.whiteFridayImage) ? product.whiteFridayImage : (product.image || 'https://images.unsplash.com/photo-1563453392212-326f518500b1?auto=format&fit=crop&q=80&w=1000'))}
            alt={product.name}
            className="w-full h-full object-contain p-4 transition-all duration-300"
          />
          
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 bg-white/80 backdrop-blur text-slate-600 rounded-full flex items-center justify-center hover:bg-white transition-colors border border-slate-200 shadow-sm"
          >
            <X className="w-5 h-5" />
          </button>
          
          {!product.isAvailable && (
            <div className="absolute top-4 left-4 bg-rose-500 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-md border border-rose-600">
              نفذت الكمية
            </div>
          )}
        </div>

        <div className="p-6 md:p-8 overflow-y-auto flex-1">
          <div className="flex items-center gap-2 mb-3 mt-2">
            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-100">
              {categories.find(c => c.key === product.category)?.name || 'فئة مخصصة'}
            </span>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
              {product.volume}
            </span>
            {product.isWhiteFriday && (
              <span className="text-xs font-black text-rose-700 bg-rose-50 px-2 py-1 rounded-md border border-rose-200">
                {product.whiteFridayBadge || 'عرض الجمعة البيضاء 🔥'}
              </span>
            )}
          </div>
          
          <h2 className="text-2xl font-black text-slate-900 mb-2 leading-tight">
            {product.name}
          </h2>
          
          <div className="flex items-center gap-4 mb-6">
            {Object.keys(product.ratingsMap || {}).length > 0 ? (
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span className="text-sm font-bold text-slate-700">{product.rating}</span>
                <span className="text-xs text-slate-400">({Object.keys(product.ratingsMap || {}).length} تقييم)</span>
              </div>
            ) : (
              <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                لا توجد تقييمات بعد
              </span>
            )}
            <div>
              {product.isWhiteFriday && product.whiteFridayPrice ? (
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-amber-600 font-mono">
                    {product.whiteFridayPrice.toFixed(2)} <span className="text-sm font-normal text-slate-500">جنيه</span>
                  </span>
                  <span className="text-sm text-slate-400 line-through font-mono">
                    {product.price.toFixed(2)} جنيه
                  </span>
                </div>
              ) : (
                <div className="text-xl font-black text-slate-900 font-mono tabular-nums">
                  {product.price.toFixed(2)} <span className="text-sm font-normal text-slate-500 font-sans">جنيه</span>
                </div>
              )}
            </div>
          </div>

          {/* Multi-product Bundle Contents Card */}
          {product.isBundle && product.bundleItems && product.bundleItems.length > 0 && (
            <div className="mb-6 p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-50/40 to-slate-50 border border-amber-300/80 shadow-2xs">
              <div className="flex items-center gap-2 mb-3 pb-2.5 border-b border-amber-200/80">
                <span className="text-lg">🎁</span>
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900">محتويات هذه الباقة المجمعة</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-600 font-medium">تحصل على جميع المنتجات التالية معاً بسعر العرض المخفض:</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.bundleItems.map((bi, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-amber-200/80 shadow-2xs">
                    <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-200 shrink-0 overflow-hidden p-1 flex items-center justify-center">
                      <img 
                        src={bi.image || 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&q=80&w=200'} 
                        alt={bi.productName} 
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-black text-slate-900 line-clamp-1">{bi.productName}</h4>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                        <span className="font-bold text-amber-900 bg-amber-100/80 px-1.5 py-0.5 rounded border border-amber-200">
                          الكمية: {bi.quantity}
                        </span>
                        {bi.volume && <span>{bi.volume}</span>}
                        {bi.price > 0 && <span className="font-mono text-slate-600">({bi.price} ج.م)</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tiered Quantity Pricing Offers Selector (Only for non-bundle products) */}
          {!product.isBundle && (
            <TieredOfferSelector
              product={product}
              selectedQuantity={selectedQuantity}
              onSelectQuantity={setSelectedQuantity}
            />
          )}

          <div className="prose prose-sm md:prose-base text-slate-600 mb-8 max-w-none">
            <h3 className="text-base font-bold text-slate-900 mb-2">وصف المنظف</h3>
            <p className="leading-relaxed whitespace-pre-wrap">{product.description}</p>
          </div>

          {/* Rating Input UI */}
          <div className="mb-4 bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
            <h4 className="text-sm font-bold text-slate-800 mb-3 block">ما رأيك بهذا المنتج؟</h4>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const userRating = user ? (product.ratingsMap?.[user.uid] || 0) : 0;
                return (
                  <button
                    key={star}
                    onClick={() => onRateProduct(product, star)}
                    className="hover:scale-110 transition-transform focus:outline-none"
                  >
                    <Star className={`w-8 h-8 ${star <= userRating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 hover:text-amber-200 drop-shadow-sm'}`} />
                  </button>
                );
              })}
            </div>
            {user && product.ratingsMap?.[user.uid] && (
              <p className="text-xs text-emerald-600 font-bold mt-2">لقد قمت بتقييم هذا المنتج بنجاح</p>
            )}
            {!user && (
              <p className="text-xs text-slate-400 mt-2">سجل دخولك لتقييم المنتج</p>
            )}
          </div>
        </div>

        <div className="p-4 md:p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0 gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-6 py-3 bg-white text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-100 transition-colors border border-slate-200 cursor-pointer"
            >
              إغلاق
            </button>
            <button
              onClick={() => onCopyLink(product.id)}
              className="px-4 py-3 bg-white text-slate-500 font-bold text-sm rounded-xl hover:bg-slate-100 transition-colors border border-slate-200 flex items-center justify-center cursor-pointer"
              title="نسخ رابط المنتج"
            >
              {copiedLinkId === product.id ? <Check className="w-5 h-5 text-emerald-500" /> : <Link2 className="w-5 h-5" />}
            </button>
            <a
              href={`/products/${product.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-3 bg-white text-slate-500 font-bold text-sm rounded-xl hover:bg-slate-100 transition-colors border border-slate-200 flex items-center justify-center cursor-pointer"
              title="فتح صفحة المنتج المستقلة"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
          </div>
          <button
            disabled={!product.isAvailable}
            onClick={(e) => onAddToCart(product, e, selectedQuantity)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-sm transition-all focus:ring-4 focus:ring-amber-200 outline-none cursor-pointer
              ${!product.isAvailable 
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                : 'bg-[#111827] hover:bg-amber-600 text-white shadow-md shadow-slate-900/15 hover:shadow-amber-500/20'}`}
          >
            <ShoppingCart className="w-5 h-5" />
            <span>
              {!product.isAvailable 
                ? 'المنتج غير متوفر' 
                : selectedQuantity > 1 
                  ? `أضف ${selectedQuantity} عبوات (${pricing.totalPrice.toFixed(0)} ج.م)` 
                  : 'أضف إلى سلة التسوق'}
            </span>
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
