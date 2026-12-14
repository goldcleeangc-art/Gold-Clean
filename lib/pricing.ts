// lib/pricing.ts
import { Product, ProductTierOffer } from './types/store';

export interface TierPricingCalculation {
  unitPrice: number;
  totalPrice: number;
  savings: number;
  savingsPercent: number;
  appliedTier?: ProductTierOffer;
  isTierApplied: boolean;
  nextTier?: {
    tier: ProductTierOffer;
    neededQty: number;
    additionalSavings: number;
  };
}

/**
 * Calculates effective unit and total pricing for a product given a requested quantity,
 * applying White Friday discounts and volume/tiered discounts.
 */
export function getProductTierPricing(
  product: Product | { price: number; whiteFridayPrice?: number; isWhiteFriday?: boolean; tieredPricing?: ProductTierOffer[] },
  quantity: number
): TierPricingCalculation {
  const basePrice = (product.isWhiteFriday && typeof product.whiteFridayPrice === 'number' && product.whiteFridayPrice > 0)
    ? product.whiteFridayPrice
    : (Number(product.price) || 0);

  const safeQty = Math.max(1, Number(quantity) || 1);
  const baseTotal = basePrice * safeQty;

  const validTiers: ProductTierOffer[] = (product.tieredPricing || [])
    .filter(t => Number(t.quantity) > 0 && Number(t.price) > 0)
    .sort((a, b) => Number(a.quantity) - Number(b.quantity));

  if (validTiers.length === 0) {
    return {
      unitPrice: basePrice,
      totalPrice: baseTotal,
      savings: 0,
      savingsPercent: 0,
      appliedTier: undefined,
      isTierApplied: false
    };
  }

  // 1. Check for exact tier match
  const exactTier = validTiers.find(t => Number(t.quantity) === safeQty);
  if (exactTier) {
    const totalPrice = Number(exactTier.price);
    const unitPrice = totalPrice / exactTier.quantity;
    const savings = Math.max(0, baseTotal - totalPrice);
    const savingsPercent = baseTotal > 0 ? Math.round((savings / baseTotal) * 100) : 0;

    const higherTiers = validTiers.filter(t => Number(t.quantity) > safeQty);
    const nextTierObj = higherTiers[0];
    const nextTier = nextTierObj ? {
      tier: nextTierObj,
      neededQty: nextTierObj.quantity - safeQty,
      additionalSavings: Math.max(0, (basePrice * nextTierObj.quantity) - nextTierObj.price - savings)
    } : undefined;

    return {
      unitPrice,
      totalPrice,
      savings,
      savingsPercent,
      appliedTier: exactTier,
      isTierApplied: true,
      nextTier
    };
  }

  // 2. Check for best applicable tier (highest tier where tier.quantity <= safeQty)
  const applicableTiers = validTiers.filter(t => Number(t.quantity) <= safeQty);
  if (applicableTiers.length > 0) {
    const bestTier = applicableTiers[applicableTiers.length - 1];
    const tierUnitPrice = Number(bestTier.price) / bestTier.quantity;
    const totalPrice = tierUnitPrice * safeQty;
    const savings = Math.max(0, baseTotal - totalPrice);
    const savingsPercent = baseTotal > 0 ? Math.round((savings / baseTotal) * 100) : 0;

    const higherTiers = validTiers.filter(t => Number(t.quantity) > safeQty);
    const nextTierObj = higherTiers[0];
    const nextTier = nextTierObj ? {
      tier: nextTierObj,
      neededQty: nextTierObj.quantity - safeQty,
      additionalSavings: Math.max(0, (basePrice * nextTierObj.quantity) - nextTierObj.price - savings)
    } : undefined;

    return {
      unitPrice: tierUnitPrice,
      totalPrice,
      savings,
      savingsPercent,
      appliedTier: bestTier,
      isTierApplied: true,
      nextTier
    };
  }

  // 3. Below any tier threshold (e.g. qty = 1, but tiers start at 2)
  const firstTier = validTiers[0];
  const nextTier = firstTier ? {
    tier: firstTier,
    neededQty: firstTier.quantity - safeQty,
    additionalSavings: Math.max(0, (basePrice * firstTier.quantity) - firstTier.price)
  } : undefined;

  return {
    unitPrice: basePrice,
    totalPrice: baseTotal,
    savings: 0,
    savingsPercent: 0,
    appliedTier: undefined,
    isTierApplied: false,
    nextTier
  };
}

export interface DecomposedOffer {
  id: string;             // unique key e.g. `${product.id}-tier-${tier.quantity}` or `${product.id}`
  productId: string;
  product: Product;
  title: string;
  quantity: number;
  price: number;
  originalPrice: number;
  savings: number;
  discountPct: number;
  image: string;
  badge?: string;
  isBundle: boolean;
  isFreeShipping?: boolean;
  tier?: ProductTierOffer;
  priority?: number | null;
  category: string;
  volume?: string;
  code?: string;
}

/**
 * Normalizes an optional numeric display priority (1 = highest).
 * Missing, zero, or negative values sort after all prioritized items.
 */
export function normalizePriority(value?: number | null): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : Number.POSITIVE_INFINITY;
}

/**
 * Compares two products by admin-configured display priority:
 * 1. Explicit featuredPriority (1, 2, 3...)
 * 2. Pinned White Friday items (isWhiteFridayPinned)
 * 3. Optional White Friday items first (when whiteFridayFirst is true)
 */
export function compareProductsByPriority(
  a: Product,
  b: Product,
  options: { whiteFridayFirst?: boolean } = {}
): number {
  const aPrio = normalizePriority(a.featuredPriority);
  const bPrio = normalizePriority(b.featuredPriority);
  if (aPrio !== bPrio) return aPrio - bPrio;

  const aPinned = Boolean(a.isWhiteFridayPinned);
  const bPinned = Boolean(b.isWhiteFridayPinned);
  if (aPinned && !bPinned) return -1;
  if (!aPinned && bPinned) return 1;

  if (options.whiteFridayFirst) {
    const aWf = Boolean(a.isWhiteFriday);
    const bWf = Boolean(b.isWhiteFriday);
    if (aWf && !bWf) return -1;
    if (!aWf && bWf) return 1;
  }

  return 0;
}

/**
 * Sorts a product's valid quantity tiers by explicit priority (1, 2, 3...) then quantity ascending.
 */
export function getSortedProductTiers(product: Product): ProductTierOffer[] {
  return (product.tieredPricing || [])
    .filter(t => Number(t.quantity) > 0 && Number(t.price) > 0)
    .sort((a, b) => {
      const prioDiff = normalizePriority(a.priority) - normalizePriority(b.priority);
      if (prioDiff !== 0) return prioDiff;
      return Number(a.quantity) - Number(b.quantity);
    });
}

/**
 * Automatically decomposes products into distinct standalone offers for storefront presentation.
 * Products and their quantity options are ordered by admin-configured priorities.
 */
export function getDecomposedProductOffers(products: Product[]): DecomposedOffer[] {
  const result: DecomposedOffer[] = [];
  const sortedProducts = [...products].sort((a, b) =>
    compareProductsByPriority(a, b, { whiteFridayFirst: true })
  );

  sortedProducts.forEach(prod => {
    const regularBase = Number(prod.price) || 0;
    const effectiveBase = (prod.isWhiteFriday && typeof prod.whiteFridayPrice === 'number' && prod.whiteFridayPrice > 0)
      ? prod.whiteFridayPrice
      : regularBase;

    const baseSavings = Math.max(0, regularBase - effectiveBase);
    const baseDiscountPct = regularBase > 0 ? Math.round((baseSavings / regularBase) * 100) : 0;
    const baseImage = (prod.isWhiteFriday && prod.whiteFridayImage) || prod.image || 'https://images.unsplash.com/photo-1563453392212-326f518500b1?auto=format&fit=crop&q=80&w=800';

    const productOffers: DecomposedOffer[] = [];

    // 1. The Single Pack Base Offer or Multi-product Combo Bundle Offer
    productOffers.push({
      id: prod.id,
      productId: prod.id,
      product: prod,
      title: prod.name,
      quantity: 1,
      price: effectiveBase,
      originalPrice: regularBase,
      savings: baseSavings,
      discountPct: baseDiscountPct,
      image: baseImage,
      badge: prod.isWhiteFriday ? (prod.whiteFridayBadge || (prod.isBundle ? 'باقة مجمعة 🎁' : 'عرض الجمعة البيضاء 🔥')) : undefined,
      isBundle: Boolean(prod.isBundle),
      priority: prod.singlePackPriority ?? null,
      category: prod.category,
      volume: prod.isBundle
        ? `${prod.bundleItems?.reduce((sum, it) => sum + (it.quantity || 1), 0) || prod.bundleItems?.length || 2} عبوات مجمعة`
        : (prod.volume || '1 لتر'),
      code: prod.code
    });

    // 2. Extract Each Tier Bundle as an Independent Standalone Offer
    const validTiers = (prod.tieredPricing || []).filter(t => Number(t.quantity) > 1 && Number(t.price) > 0);
    validTiers.forEach(tier => {
      const tierQty = Number(tier.quantity);
      const tierPrice = Number(tier.price);
      const tierOriginal = regularBase * tierQty;
      const tierSavings = Math.max(0, tierOriginal - tierPrice);
      const tierDiscountPct = tierOriginal > 0 ? Math.round((tierSavings / tierOriginal) * 100) : 0;
      const tierImage = tier.image || baseImage;
      const tierTitle = `عرض ${tierQty} عبوات - ${prod.name}`;

      productOffers.push({
        id: `${prod.id}-tier-${tierQty}`,
        productId: prod.id,
        product: prod,
        title: tierTitle,
        quantity: tierQty,
        price: tierPrice,
        originalPrice: tierOriginal,
        savings: tierSavings,
        discountPct: tierDiscountPct,
        image: tierImage,
        badge: tier.badge || `باقة ${tierQty} عبوات 🔥`,
        isBundle: true,
        isFreeShipping: Boolean(tier.isFreeShipping),
        tier: tier,
        priority: tier.priority ?? null,
        category: prod.category,
        volume: `${prod.volume ? `${tierQty} × ${prod.volume}` : `${tierQty} عبوات`}`,
        code: prod.code ? `${prod.code}-B${tierQty}` : undefined
      });
    });

    productOffers.sort((a, b) => {
      const prioDiff = normalizePriority(a.priority) - normalizePriority(b.priority);
      if (prioDiff !== 0) return prioDiff;
      return a.quantity - b.quantity;
    });

    result.push(...productOffers);
  });

  return result;
}
