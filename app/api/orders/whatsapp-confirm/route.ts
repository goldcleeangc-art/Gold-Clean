import { NextRequest, NextResponse } from 'next/server';
import { verifyManagerAuth } from '@/lib/auth-server';
import { sendOrderConfirmationWhatsApp } from '@/lib/whatsapp';

export async function POST(req: NextRequest) {
  try {
    const authResult = await verifyManagerAuth(req);
    if (!authResult.isAuthorized) {
      return NextResponse.json(
        { success: false, error: authResult.error || 'غير مصرح لك بهذا الإجراء.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      orderId,
      customerName,
      customerPhone,
      customerCity = '',
      customerAddress = '',
      totalPrice = 0,
      items = [],
      trackingNumber,
      courier
    } = body;

    if (!orderId || !customerPhone) {
      return NextResponse.json(
        { success: false, error: 'رقم الطلب ورقم هاتف العميل مطلوبان لإرسال رسالة واتساب.' },
        { status: 400 }
      );
    }

    const whatsappConfirmation = await sendOrderConfirmationWhatsApp({
      orderId: String(orderId),
      customerName: String(customerName || 'عميلنا العزيز'),
      customerPhone: String(customerPhone),
      customerCity: String(customerCity || ''),
      customerAddress: String(customerAddress || ''),
      totalPrice: Number(totalPrice) || 0,
      items: Array.isArray(items)
        ? items.map((it: any) => ({
            productName: String(it?.productName || it?.name || 'منتج'),
            quantity: Number(it?.quantity) || 1
          }))
        : [],
      trackingNumber: trackingNumber ? String(trackingNumber) : undefined,
      courier: courier ? String(courier) : undefined
    });

    const isSent = whatsappConfirmation.status === 'sent';
    return NextResponse.json(
      {
        success: isSent,
        whatsappConfirmation,
        ...(isSent ? {} : { error: whatsappConfirmation.error || 'تعذر إرسال رسالة واتساب.' })
      },
      { status: isSent ? 200 : (whatsappConfirmation.status === 'skipped' ? 400 : 502) }
    );
  } catch (error: any) {
    console.error('Error sending WhatsApp order confirmation:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'حدث خطأ غير متوقع أثناء إرسال رسالة واتساب.'
      },
      { status: 500 }
    );
  }
}
