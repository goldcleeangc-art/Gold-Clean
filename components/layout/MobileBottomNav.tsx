'use client';

import React from 'react';
import { 
  Sparkles, 
  Package, 
  Flame, 
  Notebook, 
  ShoppingCart
} from 'lucide-react';

interface MobileBottomNavProps {
  isMerchantOpen?: boolean;
  currentTab: 'home' | 'products' | 'white_friday' | 'offers' | 'about' | 'complaints';
  setCurrentTab: (tab: 'home' | 'products' | 'white_friday' | 'offers' | 'about' | 'complaints') => void;
  setIsMerchantOpen?: (open: boolean) => void;
  userOrdersCount: number;
  cartCount: number;
  userRole: 'user' | 'manager' | 'admin';
  onOpenTracker: () => void;
  onOpenCart: () => void;
}

export default function MobileBottomNav({
  isMerchantOpen,
  currentTab,
  setCurrentTab,
  setIsMerchantOpen,
  userOrdersCount,
  cartCount,
  onOpenTracker,
  onOpenCart
}: MobileBottomNavProps) {
  if (isMerchantOpen) return null;

  return (
    <nav 
      className="md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200/90 fixed bottom-0 inset-x-0 z-40 px-3 py-1.5 flex items-center justify-around text-[11px] font-bold shadow-lg" 
      dir="rtl" 
      id="mobile-bottom-nav"
    >
      <button
        onClick={() => { setCurrentTab('home'); setIsMerchantOpen?.(false); }}
        className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${
          currentTab === 'home' ? 'text-amber-600 font-extrabold bg-amber-50/70' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <Sparkles className={`w-4 h-4 ${currentTab === 'home' ? 'text-amber-500 fill-amber-500/20' : ''}`} />
        <span>الرئيسية</span>
      </button>

      <button
        onClick={() => { setCurrentTab('products'); setIsMerchantOpen?.(false); }}
        className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all cursor-pointer ${
          currentTab === 'products' ? 'text-amber-600 font-extrabold bg-amber-50/70' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <Package className={`w-4 h-4 ${currentTab === 'products' ? 'text-amber-500' : ''}`} />
        <span>المنتجات</span>
      </button>

      <button
        onClick={() => { setCurrentTab('offers'); setIsMerchantOpen?.(false); }}
        className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all relative cursor-pointer ${
          currentTab === 'offers' ? 'text-rose-600 font-extrabold bg-rose-50/70' : 'text-slate-500 hover:text-slate-900'
        }`}
      >
        <span className="absolute -top-1 left-0.5 bg-rose-600 text-white text-[8px] px-1 rounded-full font-extrabold">
          خصم
        </span>
        <Flame className="w-4 h-4 text-rose-500" />
        <span className={currentTab === 'offers' ? 'text-rose-600' : ''}>العروض</span>
      </button>

      <button
        onClick={onOpenTracker}
        className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-slate-500 hover:text-slate-900 transition-all relative cursor-pointer"
      >
        {userOrdersCount > 0 && (
          <span className="absolute -top-0.5 right-1 bg-[#111827] text-white text-[9px] min-w-4 h-4 px-1 flex items-center justify-center rounded-full font-mono tabular-nums">
            {userOrdersCount}
          </span>
        )}
        <Notebook className="w-4 h-4" />
        <span>طلباتي</span>
      </button>

      <button
        onClick={onOpenCart}
        className="flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-slate-500 hover:text-slate-900 transition-all relative cursor-pointer"
      >
        {cartCount > 0 && (
          <span className="absolute -top-0.5 right-1 bg-amber-500 text-slate-950 text-[9px] min-w-4 h-4 px-1 flex items-center justify-center rounded-full font-black font-mono tabular-nums shadow-2xs">
            {cartCount}
          </span>
        )}
        <ShoppingCart className="w-4 h-4" />
        <span>السلة</span>
      </button>
    </nav>
  );
}
