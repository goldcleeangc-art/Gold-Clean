import { normalizeArabicNumerals, sanitizeEgyptianPhone } from './shipping';
import {
  createBostaDelivery,
  type CreateBostaDeliveryParams,
  type BostaDeliveryResult
} from './bosta';

export type WaslaTargetArea =
  | 'hadayek_october'
  | 'october'
  | 'new_zayed'
  | 'sheikh_zayed';

export interface WaslaAreaMatch {
  area: WaslaTargetArea;
  canonicalDistrictName: string;
}

const GIZA_BOSTA_CITY_ID = '0064Qb0OgcA';

/** Error codes from Wasla Bosta-Compatible API indicating the address is outside Wasla coverage. */
const WASLA_UNSERVED_ERROR_CODES = new Set([9100, 3001, 3002, 3003]);

/**
 * Thrown when Wasla rejects an address as outside its served districts
 * (error codes 9100, 3001, 3002, 3003), signaling callers to fall back to Bosta.
 */
export class WaslaUnservedAddressError extends Error {
  code?: number | string;
  constructor(message: string, code?: number | string) {
    super(message);
    this.name = 'WaslaUnservedAddressError';
    this.code = code;
  }
}

/**
 * Normalizes Arabic & English address text for resilient spelling/typo matching:
 * - Converts Arabic-Indic digits to ASCII digits
 * - Strips diacritics (tashkeel) and tatweel
 * - Normalizes Alef (أ إ آ ٱ -> ا), Teh Marbuta (ة -> ه), Alef Maksura (ى -> ي), Hamza carriers (ؤ -> و, ئ -> ي)
 * - Replaces punctuation with spaces and collapses whitespace
 */
export function normalizeLocationText(text: string): string {
  if (!text) return '';
  return normalizeArabicNumerals(text)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[.,،\-_/\\()[\]{}:;'"!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Computes Levenshtein edit distance between two short strings.
 */
function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

/**
 * Governorates/cities outside Greater Cairo & Giza. If the customer explicitly
 * selected one of these in the city dropdown, an incidental street name like
 * "شارع 6 أكتوبر" or "شارع الشيخ زايد" must NOT route to Wasla.
 */
const NON_CAIRO_GIZA_CITIES = [
  'الاسكندريه',
  'برج العرب',
  'العبور',
  'بدر',
  'العاشر من رمضان',
  'الشروق',
  'القليوبيه',
  'المنوفيه',
  'الشرقيه',
  'الغربيه',
  'الدقهليه',
  'دمياط',
  'كفر الشيخ',
  'بورسعيد',
  'الاسماعيليه',
  'السويس',
  'البحيره',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'اسيوط',
  'سوهاج',
  'قنا',
  'الاقصر',
  'اسوان',
  'البحر الاحمر',
  'مطروح',
  'الساحل الشمالي',
  'شرم الشيخ',
  'الوادي الجديد',
  'جنوب سيناء',
  'شمال سيناء',
  'alexandria',
  'dakahlia',
  'sharqia',
  'monufia',
  'gharbia',
  'qalyubia',
  'beheira',
  'kafr el sheikh',
  'damietta',
  'port said',
  'ismailia',
  'suez',
  'fayoum',
  'beni suef',
  'minya',
  'assiut',
  'sohag',
  'qena',
  'luxor',
  'aswan',
  'red sea',
  'matrouh',
  'north coast',
  'sharm',
  'sinai'
];

// Explicit Arabic & English patterns for October (already normalized)
const OCTOBER_PHRASES = [
  '6 اكتوبر',
  '6اكتوبر',
  'السادس من اكتوبر',
  'سادس اكتوبر',
  'السادس اكتوبر',
  'سته اكتوبر',
  'حدائق اكتوبر',
  'حدايق اكتوبر',
  'حدائق اكتبر',
  'حدايق اكتبر',
  'اكتو بر',
  '6th of october',
  '6th october',
  '6 october',
  '6october',
  '6th oct',
  '6 oct',
  '6oct',
  'october city',
  'october gardens',
  'hadayek october',
  'hadaek october'
];

const OCTOBER_EXACT_TOKENS = new Set([
  'اكتوبر',
  'اكتبر',
  'اوكتوبر',
  'اكتوبار',
  'كتوبر',
  'اكتوير',
  'اكتور',
  'october',
  'octobar',
  'octobor',
  'octobr',
  'oktober'
]);

const HADAYEK_TOKENS = new Set([
  'حدايق',
  'حدائق',
  'hadayek',
  'hadaek',
  'gardens'
]);

// Explicit Arabic & English patterns for Sheikh Zayed (already normalized)
const ZAYED_PHRASES = [
  'الشيخ زايد',
  'شيخ زايد',
  'الشيخ ذايد',
  'شيخ ذايد',
  'الشيخ زابد',
  'الشيخ زاييد',
  'الشيح زايد',
  'الشخ زايد',
  'زايد الجديده',
  'نيو زايد',
  'sheikh zayed',
  'shiekh zayed',
  'shaikh zayed',
  'sheik zayed',
  'el sheikh zayed',
  'al sheikh zayed',
  'new zayed',
  'zayed city'
];

const ZAYED_EXACT_TOKENS = new Set([
  'زايد',
  'الزايد',
  'ذايد',
  'الذايد',
  'زاييد',
  'ذاييد',
  'زابد',
  'الزابد',
  'zayed',
  'zaid',
  'zayd',
  'zayid',
  'zayeed'
]);

const ZAYED_PREFIX_TOKENS = new Set([
  'الشيخ',
  'شيخ',
  'الشيح',
  'شيح',
  'الشخ',
  'ش',
  'نيو',
  'مدينه',
  'sheikh',
  'shiekh',
  'shaikh',
  'sheik',
  'new'
]);

const NEW_ZAYED_MARKERS = [
  'زايد الجديده',
  'نيو زايد',
  'new zayed'
];

const HADAYEK_OCTOBER_MARKERS = [
  'حدايق اكتوبر',
  'حدايق اكتبر',
  'حدائق اكتوبر',
  'حدائق اكتبر',
  'hadayek october',
  'hadaek october',
  'october gardens'
];

// Bridges/streets in central Cairo that contain "أكتوبر" and are NOT 6th of October City
const OCTOBER_BRIDGE_FALSE_POSITIVES = [
  'كوبري اكتوبر',
  'كوبري 6 اكتوبر',
  'كبري اكتوبر',
  'كبري 6 اكتوبر',
  'october bridge',
  '6 october bridge',
  '6th october bridge'
];

/**
 * Detects whether a customer's city & address belong to 6th of October or Sheikh Zayed
 * (accounting for Arabic/English spelling variations and common typos).
 * Returns the matched area and canonical district name for Wasla, or null if not matched.
 */
export function detectWaslaArea(
  customerCity?: string,
  customerAddress?: string
): WaslaAreaMatch | null {
  const normCity = normalizeLocationText(customerCity || '');
  const normAddress = normalizeLocationText(customerAddress || '');

  // Guard: if customer explicitly picked a governorate outside Cairo/Giza, do not route to Wasla
  if (normCity) {
    for (const otherCity of NON_CAIRO_GIZA_CITIES) {
      if (normCity === otherCity || normCity.includes(otherCity)) {
        return null;
      }
    }
  }

  const combined = `${normCity} ${normAddress}`.trim();
  if (!combined) return null;

  // Strip "كوبري 6 أكتوبر" false-positive mentions before checking October tokens
  let cleanedForOctober = combined;
  for (const bridge of OCTOBER_BRIDGE_FALSE_POSITIVES) {
    cleanedForOctober = cleanedForOctober.replaceAll(bridge, ' ');
  }
  cleanedForOctober = cleanedForOctober.replace(/\s+/g, ' ').trim();

  // 1. Check Zayed (New Zayed / Sheikh Zayed)
  const hasNewZayed = NEW_ZAYED_MARKERS.some(m => combined.includes(m));
  let isZayed = ZAYED_PHRASES.some(p => combined.includes(p));

  const tokens = combined.split(' ').filter(Boolean);
  if (!isZayed) {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (ZAYED_EXACT_TOKENS.has(tok)) {
        isZayed = true;
        break;
      }
      // If preceded by "الشيخ" / "نيو" / "sheikh" / "new", allow 1-char edit distance on "زايد" / "zayed"
      if (i > 0 && ZAYED_PREFIX_TOKENS.has(tokens[i - 1])) {
        if (
          (tok.length >= 3 && levenshteinDistance(tok, 'زايد') <= 1) ||
          (tok.length >= 4 && levenshteinDistance(tok, 'zayed') <= 1)
        ) {
          isZayed = true;
          break;
        }
      }
    }
  }

  if (isZayed) {
    return hasNewZayed
      ? { area: 'new_zayed', canonicalDistrictName: 'New Zayed' }
      : { area: 'sheikh_zayed', canonicalDistrictName: 'Sheikh Zayed' };
  }

  // 2. Check October (Hadayek October / 6th of October)
  const hasHadayek =
    HADAYEK_OCTOBER_MARKERS.some(m => cleanedForOctober.includes(m)) ||
    cleanedForOctober.split(' ').some(t => HADAYEK_TOKENS.has(t));

  let isOctober = OCTOBER_PHRASES.some(p => cleanedForOctober.includes(p));

  if (!isOctober) {
    const octTokens = cleanedForOctober.split(' ').filter(Boolean);
    for (const tok of octTokens) {
      // Strip leading "6" if attached without space (e.g., "6اكتبر")
      const stripped = tok.replace(/^6+/, '');
      if (OCTOBER_EXACT_TOKENS.has(tok) || OCTOBER_EXACT_TOKENS.has(stripped)) {
        isOctober = true;
        break;
      }
      // Fuzzy match (edit distance <= 1) for any 5+ char token near "اكتوبر" or 6+ char near "october"
      if (stripped.length >= 5 && levenshteinDistance(stripped, 'اكتوبر') <= 1) {
        isOctober = true;
        break;
      }
      if (stripped.length >= 6 && levenshteinDistance(stripped, 'october') <= 1) {
        isOctober = true;
        break;
      }
    }
  }

  if (isOctober) {
    return hasHadayek
      ? { area: 'hadayek_october', canonicalDistrictName: 'Hadayek October' }
      : { area: 'october', canonicalDistrictName: '6th of October' };
  }

  return null;
}

/**
 * Convenience boolean check for whether an order should be routed to Wasla.
 */
export function isWaslaTargetAddress(
  customerCity?: string,
  customerAddress?: string
): boolean {
  return detectWaslaArea(customerCity, customerAddress) !== null;
}

export function getWaslaBaseUrl(): string {
  const url = (process.env.WASLA_BASE_URL || 'https://app.wasla-eg.com').trim();
  return url.replace(/\/+$/, '');
}

export function getWaslaApiKey(): string {
  return (process.env.WASLA_API_KEY || '').trim();
}

export function isWaslaConfigured(): boolean {
  return getWaslaApiKey().length > 0;
}

// In-memory cache of Wasla served districts for Giza
let cachedWaslaDistricts: Array<{
  id?: string;
  bostaDistrictId?: string;
  name?: string;
  nameAr?: string;
  nameEn?: string;
  aliases?: string[];
}> = [];
let cachedWaslaDistrictsAt = 0;
const WASLA_DISTRICTS_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

async function resolveWaslaDistrictId(
  addressText: string,
  areaMatch: WaslaAreaMatch
): Promise<{ districtId?: string; districtName: string }> {
  const apiKey = getWaslaApiKey();
  const baseUrl = getWaslaBaseUrl();

  if (!apiKey) {
    return { districtName: areaMatch.canonicalDistrictName };
  }

  try {
    if (
      cachedWaslaDistricts.length === 0 ||
      Date.now() - cachedWaslaDistrictsAt > WASLA_DISTRICTS_TTL_MS
    ) {
      const res = await fetch(
        `${baseUrl}/api/v1/locations/districts?served=true&cityId=${encodeURIComponent(GIZA_BOSTA_CITY_ID)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          signal: AbortSignal.timeout(4000)
        }
      );
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const list = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.districts)
            ? json.districts
            : Array.isArray(json)
              ? json
              : [];
        if (list.length > 0) {
          cachedWaslaDistricts = list;
          cachedWaslaDistrictsAt = Date.now();
        }
      }
    }

    if (cachedWaslaDistricts.length > 0) {
      const normInput = normalizeLocationText(`${addressText} ${areaMatch.canonicalDistrictName}`);
      for (const d of cachedWaslaDistricts) {
        const candidates = [
          d.nameAr,
          d.nameEn,
          d.name,
          ...(Array.isArray(d.aliases) ? d.aliases : [])
        ]
          .filter(Boolean)
          .map(v => normalizeLocationText(String(v)));

        if (candidates.some(c => c.length > 3 && normInput.includes(c))) {
          const districtId = d.bostaDistrictId || d.id;
          if (districtId) {
            return {
              districtId: String(districtId),
              districtName: String(d.nameEn || d.name || areaMatch.canonicalDistrictName)
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn('Wasla district lookup failed, using canonical districtName:', err);
  }

  return { districtName: areaMatch.canonicalDistrictName };
}

/**
 * Creates a delivery order in Wasla via its Bosta-Compatible API v2.
 * Throws `WaslaUnservedAddressError` on error codes 9100, 3001, 3002, or 3003
 * so the caller can fall back to Bosta.
 */
export async function createWaslaDelivery(
  params: CreateBostaDeliveryParams & { forceRecreate?: boolean }
): Promise<BostaDeliveryResult> {
  const apiKey = getWaslaApiKey();
  if (!apiKey) {
    throw new Error('لم يتم ضبط مفتاح ربط شركة وصلة (WASLA_API_KEY) في إعدادات الخادم.');
  }

  const baseUrl = getWaslaBaseUrl();
  const areaMatch = detectWaslaArea(params.customerCity, params.customerAddress) || {
    area: 'october' as const,
    canonicalDistrictName: '6th of October'
  };

  // Split customer name into first and last name
  const nameParts = (params.customerName || 'عميل').trim().split(/\s+/);
  const firstName = nameParts[0] || 'عميل';
  const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : firstName;

  const cleanPhone = sanitizeEgyptianPhone(params.customerPhone);

  // Wasla requires firstLine minLength: 6 ("More than 5 characters")
  let addressLine = (params.customerAddress || '').trim();
  if (addressLine.length < 6) {
    addressLine = `${addressLine} - ${areaMatch.canonicalDistrictName}`.trim();
  }
  if (addressLine.length < 6) {
    addressLine = `عنوان العميل: ${areaMatch.canonicalDistrictName}`;
  }

  // Build notes combining customer notes and products summary (max 500 chars per Wasla spec)
  let deliveryNotes = '';
  if (params.itemsDescription && params.notes) {
    deliveryNotes = `المحتويات: ${params.itemsDescription} | ملاحظات: ${params.notes}`.slice(0, 500);
  } else if (params.itemsDescription) {
    deliveryNotes = `المحتويات: ${params.itemsDescription}`.slice(0, 500);
  } else if (params.notes) {
    deliveryNotes = String(params.notes).slice(0, 500);
  }

  const resolvedDistrict = await resolveWaslaDistrictId(addressLine, areaMatch);
  const sanitizedRef = String(params.orderId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 120);

  const dropOffAddress: Record<string, any> = {
    firstLine: addressLine,
    city: 'Giza',
    cityId: GIZA_BOSTA_CITY_ID,
    districtName: resolvedDistrict.districtName
  };
  if (resolvedDistrict.districtId) {
    dropOffAddress.districtId = resolvedDistrict.districtId;
  }

  const payload: Record<string, any> = {
    type: 10, // 10 = Deliver
    cod: Math.min(30000, Math.max(0, Math.round(Number(params.totalPrice) || 0))),
    specs: {
      packageType: 'Parcel',
      size: 'SMALL',
      packageDetails: {
        itemsCount: Math.max(1, params.itemsCount || 1),
        description: (params.itemsDescription || 'منتجات جولد كلين').slice(0, 500)
      }
    },
    dropOffAddress,
    businessReference: sanitizedRef,
    ...(!params.forceRecreate && sanitizedRef
      ? { uniqueBusinessReference: sanitizedRef }
      : {}),
    receiver: {
      firstName: firstName.slice(0, 40),
      lastName: lastName.slice(0, 40),
      phone: cleanPhone
    },
    notes: deliveryNotes
  };

  const response = await fetch(`${baseUrl}/bosta-compat/api/v2/deliveries`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: apiKey
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const rawCode = data?.error ?? data?.code;
    const numericCode = Number(rawCode);
    const errorMsg =
      data?.message || data?.error || `خطأ من شركة وصلة (${response.status})`;

    if (WASLA_UNSERVED_ERROR_CODES.has(numericCode)) {
      throw new WaslaUnservedAddressError(errorMsg, rawCode);
    }
    throw new Error(errorMsg);
  }

  const deliveryData = data.data || data;
  const trackingNumber = String(deliveryData.trackingNumber || '').trim();
  const deliveryId = String(deliveryData._id || deliveryData.id || '').trim();

  if (!trackingNumber && !deliveryId) {
    throw new Error(data.message || 'لم يتم استلام رقم الشحنة من وصلة');
  }

  const stateValue =
    typeof deliveryData.state === 'object' && deliveryData.state !== null
      ? deliveryData.state.value || String(deliveryData.state.code || 'created')
      : String(deliveryData.state || 'created');

  return {
    success: true,
    trackingNumber: trackingNumber || deliveryId,
    deliveryId: deliveryId || trackingNumber,
    state: stateValue,
    message: data.message || 'تم إنشاء الشحنة بنجاح لدى شركة وصلة',
    raw: deliveryData
  };
}

/**
 * Tracks a Wasla shipment publicly by tracking number.
 */
export async function trackWaslaShipment(trackingNumber: string) {
  const baseUrl = getWaslaBaseUrl();
  const response = await fetch(
    `${baseUrl}/api/v1/track/${encodeURIComponent(trackingNumber)}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' }
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `تعذر تتبع شحنة وصلة (${response.status})`);
  }

  return await response.json();
}

/**
 * Downloads the printable AWB PDF for a Wasla shipment (by trackingNumber or shipmentId).
 */
export async function getWaslaAWB(ref: string): Promise<{ buffer: Buffer; contentType: string }> {
  const apiKey = getWaslaApiKey();
  if (!apiKey) {
    throw new Error('لم يتم ضبط مفتاح ربط شركة وصلة (WASLA_API_KEY)');
  }

  const baseUrl = getWaslaBaseUrl();
  const response = await fetch(
    `${baseUrl}/api/v1/shipments/${encodeURIComponent(ref)}/awb?format=thermal_100x150&output=pdf`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/pdf',
        Authorization: `Bearer ${apiKey}`
      }
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `تعذر جلب بوليصة وصلة (${response.status})`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: response.headers.get('content-type') || 'application/pdf'
  };
}

export interface RoutedDeliveryResult extends BostaDeliveryResult {
  courier: 'Wasla' | 'Bosta';
}

/**
 * Routes an order to Wasla if the address is in 6th of October or Sheikh Zayed
 * (and Wasla is configured), falling back to Bosta if Wasla does not serve
 * the specific address (error codes 9100, 3001, 3002, 3003).
 */
export async function routeAndCreateDelivery(
  params: CreateBostaDeliveryParams & { forceRecreate?: boolean }
): Promise<RoutedDeliveryResult> {
  const isWaslaArea = isWaslaTargetAddress(params.customerCity, params.customerAddress);

  if (isWaslaArea) {
    if (isWaslaConfigured()) {
      try {
        const res = await createWaslaDelivery(params);
        return { ...res, courier: 'Wasla' };
      } catch (err) {
        if (err instanceof WaslaUnservedAddressError) {
          console.warn(
            `Wasla does not serve this address (code ${err.code}), falling back to Bosta:`,
            err.message
          );
        } else {
          throw err;
        }
      }
    } else {
      console.warn(
        'Order matched October/Zayed for Wasla, but WASLA_API_KEY is not configured; falling back to Bosta.'
      );
    }
  }

  const bostaRes = await createBostaDelivery(params);
  return { ...bostaRes, courier: 'Bosta' };
}
