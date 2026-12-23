import { sanitizeEgyptianPhone, normalizeArabicNumerals } from './shipping';
import type { WhatsAppConfirmationInfo } from './types/store';

export interface WhatsAppOrderItemSummary {
  productName: string;
  quantity: number;
}

export interface SendOrderConfirmationParams {
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  totalPrice: number;
  items: WhatsAppOrderItemSummary[];
  trackingNumber?: string;
  courier?: string;
}

const DEFAULT_GRAPH_API_VERSION = 'v21.0';
const DEFAULT_TEMPLATE_NAME = 'order_confirmation';
const DEFAULT_TEMPLATE_LANG = 'ar';
const REQUEST_TIMEOUT_MS = 8000;

export function getWhatsAppConfig() {
  return {
    phoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
    accessToken: (process.env.WHATSAPP_ACCESS_TOKEN || '').trim(),
    templateName: (process.env.WHATSAPP_TEMPLATE_NAME || DEFAULT_TEMPLATE_NAME).trim(),
    templateLang: (process.env.WHATSAPP_TEMPLATE_LANG || DEFAULT_TEMPLATE_LANG).trim(),
    apiVersion: (process.env.WHATSAPP_GRAPH_API_VERSION || DEFAULT_GRAPH_API_VERSION).trim()
  };
}

export function isWhatsAppConfigured(): boolean {
  const { phoneNumberId, accessToken } = getWhatsAppConfig();
  return phoneNumberId.length > 0 && accessToken.length > 0;
}

/**
 * Formats an Egyptian phone number for Meta WhatsApp Cloud API (digits only, with country code, no "+").
 * Example: "01012345678" / "+20 10 1234 5678" / "٠١٠١٢٣٤٥٦٧٨" -> "201012345678"
 * Returns null if the number is missing or clearly invalid/placeholder.
 */
export function formatPhoneForWhatsApp(raw: unknown): string | null {
  if (!raw) return null;

  const cleanLocal = sanitizeEgyptianPhone(raw, '');
  if (/^01[0125]\d{8}$/.test(cleanLocal)) {
    // Reject the default dummy placeholder
    if (cleanLocal === '01000000000') return null;
    return `20${cleanLocal.slice(1)}`;
  }

  // Fallback for already-formatted international digits (10-15 digits)
  const digits = normalizeArabicNumerals(raw).replace(/[^0-9]/g, '').replace(/^00/, '');
  if (/^201[0125]\d{8}$/.test(digits)) {
    if (digits === '201000000000') return null;
    return digits;
  }

  return null;
}

/**
 * Meta WhatsApp Cloud API rejects template parameter values that contain
 * newlines, tabs, more than 4 consecutive spaces, or empty strings (error #132018).
 */
export function sanitizeTemplateParam(value: unknown, maxLength: number = 450): string {
  const cleaned = String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return '-';
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLength - 1)).trim()}…`;
}

/**
 * Builds a single-line Arabic items summary suitable for a WhatsApp template variable.
 * Example: "2× صابون جولد كلين + 1× باقة التوفير"
 */
export function formatOrderItemsForWhatsApp(
  items: WhatsAppOrderItemSummary[],
  maxLength: number = 400
): string {
  if (!Array.isArray(items) || items.length === 0) return 'منتجات جولد كلين';

  const parts = items
    .map((item) => {
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const name = sanitizeTemplateParam(item.productName || 'منتج', 80);
      return `${qty}× ${name}`;
    })
    .filter(Boolean);

  if (parts.length === 0) return 'منتجات جولد كلين';
  return sanitizeTemplateParam(parts.join(' + '), maxLength);
}

function buildAddressSummary(city: string, address: string): string {
  const cleanCity = sanitizeTemplateParam(city, 60);
  const cleanAddress = sanitizeTemplateParam(address, 200);

  if (cleanCity === '-') return cleanAddress;
  if (cleanAddress === '-') return cleanCity;
  if (cleanAddress.includes(cleanCity)) return cleanAddress;
  return sanitizeTemplateParam(`${cleanCity} - ${cleanAddress}`, 250);
}

function buildTrackingSummary(trackingNumber?: string, courier?: string): string {
  const cleanTracking = (trackingNumber || '').trim();
  if (!cleanTracking) {
    return 'جاري تجهيز رقم التتبع وسيتم إبلاغك به فور الشحن';
  }
  const courierAr = courier === 'Wasla' ? 'وصلة' : (courier === 'Bosta' || !courier ? 'بوسطة' : courier);
  return sanitizeTemplateParam(`رقم التتبع (${courierAr}): ${cleanTracking}`, 120);
}

/**
 * Sends an order confirmation WhatsApp message using Meta WhatsApp Cloud API.
 * Never throws — returns a Firestore-safe status object (no undefined fields).
 *
 * Expected approved Meta UTILITY template (6 body variables):
 * {{1}} Customer name
 * {{2}} Order ID
 * {{3}} Items summary (single line)
 * {{4}} Grand total (e.g., "450.00 جنيه")
 * {{5}} City & address
 * {{6}} Tracking number / shipment status
 */
export async function sendOrderConfirmationWhatsApp(
  params: SendOrderConfirmationParams
): Promise<WhatsAppConfirmationInfo> {
  const nowIso = new Date().toISOString();
  const { phoneNumberId, accessToken, templateName, templateLang, apiVersion } = getWhatsAppConfig();

  if (!phoneNumberId || !accessToken) {
    return {
      status: 'skipped',
      templateName,
      lastAttemptAt: nowIso,
      error: 'لم يتم ضبط إعدادات Meta WhatsApp Cloud API (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN) على الخادم.'
    };
  }

  const recipientPhone = formatPhoneForWhatsApp(params.customerPhone);
  if (!recipientPhone) {
    return {
      status: 'failed',
      templateName,
      lastAttemptAt: nowIso,
      error: 'رقم هاتف العميل غير صالح للإرسال عبر واتساب.'
    };
  }

  const formattedTotal = `${(Number(params.totalPrice) || 0).toFixed(2)} جنيه`;
  const bodyParameters = [
    sanitizeTemplateParam(params.customerName || 'عميلنا العزيز', 80),
    sanitizeTemplateParam(params.orderId, 80),
    formatOrderItemsForWhatsApp(params.items, 400),
    sanitizeTemplateParam(formattedTotal, 40),
    buildAddressSummary(params.customerCity, params.customerAddress),
    buildTrackingSummary(params.trackingNumber, params.courier)
  ].map((text) => ({ type: 'text' as const, text }));

  const endpoint = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipientPhone,
    type: 'template',
    template: {
      name: templateName,
      language: { code: templateLang },
      components: [
        {
          type: 'body',
          parameters: bodyParameters
        }
      ]
    }
  };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const metaError = data?.error;
      const errorDetails = [
        metaError?.message || `خطأ من Meta WhatsApp API (${response.status})`,
        metaError?.code ? `(code ${metaError.code})` : '',
        metaError?.error_data?.details ? `- ${metaError.error_data.details}` : ''
      ]
        .filter(Boolean)
        .join(' ');

      return {
        status: 'failed',
        to: recipientPhone,
        templateName,
        lastAttemptAt: nowIso,
        error: errorDetails.slice(0, 400)
      };
    }

    const messageId = typeof data?.messages?.[0]?.id === 'string'
      ? data.messages[0].id
      : '';

    const result: WhatsAppConfirmationInfo = {
      status: 'sent',
      to: recipientPhone,
      templateName,
      sentAt: nowIso,
      lastAttemptAt: nowIso
    };
    if (messageId) {
      result.messageId = messageId;
    }

    return result;
  } catch (err: any) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      status: 'failed',
      to: recipientPhone,
      templateName,
      lastAttemptAt: nowIso,
      error: isTimeout
        ? 'انتهت مهلة الاتصال بخدمة Meta WhatsApp Cloud API.'
        : String(err?.message || 'حدث خطأ غير متوقع أثناء إرسال رسالة واتساب.').slice(0, 400)
    };
  }
}
