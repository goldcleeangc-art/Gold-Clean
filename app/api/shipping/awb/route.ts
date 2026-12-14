import { NextRequest, NextResponse } from 'next/server';
import { getBostaAWB } from '@/lib/bosta';
import { getWaslaAWB } from '@/lib/wasla';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deliveryId = searchParams.get('deliveryId');
    const trackingNumber = searchParams.get('trackingNumber');
    const courier = (searchParams.get('courier') || 'Bosta').trim();

    const ref = deliveryId || trackingNumber;
    if (!ref) {
      return NextResponse.json(
        { success: false, error: 'معرّف الشحنة (Delivery ID) مطلوب' },
        { status: 400 }
      );
    }

    if (courier.toLowerCase() === 'wasla') {
      const { buffer, contentType } = await getWaslaAWB(trackingNumber || ref);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `inline; filename="awb-wasla-${trackingNumber || ref}.pdf"`
        }
      });
    }

    const data = await getBostaAWB(ref);

    // If Bosta returns raw base64 PDF data
    const base64Data = data.data?.data || data.data;
    if (typeof base64Data === 'string' && base64Data.length > 100) {
      const buffer = Buffer.from(base64Data, 'base64');
      return new NextResponse(buffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="awb-${ref}.pdf"`
        }
      });
    }

    // If Bosta returns a direct URL
    if (data.data?.url || data.url) {
      return NextResponse.redirect(data.data?.url || data.url);
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('Error fetching shipping AWB:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'تعذر جلب بوليصة الشحن' },
      { status: 500 }
    );
  }
}
