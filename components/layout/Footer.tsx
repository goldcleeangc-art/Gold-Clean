'use client';

import React from 'react';
import { Banknote, CheckCircle2, Code, ExternalLink, Mail, Truck } from 'lucide-react';
import { Category } from '../../lib/types/store';

interface FooterProps {
  categories: Category[];
  setActiveCategory: (cat: string) => void;
  setCurrentTab: (tab: 'home' | 'products' | 'white_friday' | 'offers' | 'about' | 'complaints') => void;
}

export default function Footer({
  categories,
  setActiveCategory,
  setCurrentTab,
}: FooterProps) {
  return (
    <footer className="bg-white border-t border-slate-200/80 pt-12 pb-20 md:pb-8 shrink-0 text-slate-600" dir="rtl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          {/* Col 1: Brand Info */}
          <div className="text-right">
            <div
              className="flex items-center gap-2 cursor-pointer mb-4"
              onClick={() => setCurrentTab('home')}
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center text-white font-black text-sm shadow-xs font-sans">
                G
              </div>
              <span className="text-lg font-black tracking-tight text-amber-500 font-sans">
                GOLD<span className="text-[#111827]">CLEAN</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed mb-4 font-medium">
              متجر ومصنع جولد كلين للمنظفات الفاخرة والمعقمات. نقدم أرقى حلول التنظيف المنزلي والصناعي بتركيزات فعالة وأسعار التوفير من المصنع مباشرة.
            </p>
            <div className="flex items-center gap-2 text-slate-400 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-slate-700">منتجات مرخصة ومطابقة للمواصفات</span>
            </div>
          </div>

          {/* Col 2: Quick Links */}
          <div className="text-right">
            <h4 className="font-black text-slate-900 text-sm mb-4 border-r-4 border-amber-500 pr-2.5">
              روابط سريعة
            </h4>
            <ul className="space-y-2 text-xs font-semibold">
              <li>
                <button
                  onClick={() => setCurrentTab('home')}
                  className="hover:text-amber-600 transition-colors cursor-pointer"
                >
                  الصفحة الرئيسية
                </button>
              </li>
              <li>
                <button
                  onClick={() => { setActiveCategory('all'); setCurrentTab('products'); }}
                  className="hover:text-amber-600 transition-colors cursor-pointer"
                >
                  تشكيلة المنتجات
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('offers')}
                  className="hover:text-rose-600 transition-colors cursor-pointer text-rose-600 flex items-center gap-1"
                >
                  <span>باقات وعروض التوفير</span>
                  <span className="text-[10px]">🔥</span>
                </button>
              </li>
              <li>
                <a
                  href="https://portfolio.g-c.store"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amber-600 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>عن المصنع والشركة</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('complaints')}
                  className="hover:text-amber-600 transition-colors cursor-pointer"
                >
                  الشكاوى والمقترحات
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Product Categories */}
          <div className="text-right">
            <h4 className="font-black text-slate-900 text-sm mb-4 border-r-4 border-amber-500 pr-2.5">
              فئات المنظفات
            </h4>
            <ul className="space-y-2 text-xs font-semibold">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id || cat.key}>
                  <button
                    onClick={() => { setActiveCategory(cat.key); setCurrentTab('products'); }}
                    className="hover:text-amber-600 transition-colors cursor-pointer truncate max-w-full text-right"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
              {categories.length === 0 && (
                <li className="text-slate-400 text-xs">جاري تحميل الفئات...</li>
              )}
            </ul>
          </div>

          {/* Col 4: Trust & Shopping Assurance */}
          <div className="text-right">
            <h4 className="font-black text-slate-900 text-sm mb-4 border-r-4 border-amber-500 pr-2.5">
              ضمانات التسوق
            </h4>
            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                <p className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>الدفع بعد الاستلام والمعاينة</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  لا حاجة لبطاقات ائتمانية، ادفعي نقداً عند وصول المندوب لباب بيتك.
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                <p className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-blue-600" />
                  <span>توصيل سريع وآمن</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  نغطي جميع محافظات جمهورية مصر العربية والدول العربية.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Developer Bar */}
        <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-right">
          <p>
            جميع الحقوق محفوظة © {new Date().getFullYear()} <strong className="text-slate-800">GoldClean - جولد كلين للمنظفات الفاخرة</strong>.
          </p>

          {/* Developer Credit */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-slate-500 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-full shadow-2xs">
            <Code className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>تطوير:</span>
            <strong className="text-slate-900 font-bold">Jalal Mahmoud</strong>
            <span className="text-slate-300 mx-1">•</span>
            <a
              href="mailto:jalalmahmoud8000@gmail.com"
              className="text-amber-600 hover:text-amber-700 hover:underline flex items-center gap-1 font-mono text-[11px] font-semibold transition-colors"
              title="تواصل مع المطور عبر البريد الإلكتروني"
              dir="ltr"
            >
              <Mail className="w-3 h-3 text-amber-500 shrink-0" />
              <span>jalalmahmoud8000@gmail.com</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
