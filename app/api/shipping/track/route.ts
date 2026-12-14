import { NextRequest, NextResponse } from 'next/server';
import { trackBostaShipment } from '@/lib/bosta';
import { trackWaslaShipment } from '@/lib/wasla';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const trackingNumber = searchParams.get('trackingNumber');
    const courier = (searchParams.get('courier') || 'Bosta').trim();

    if (!trackingNumber) {
      return NextResponse.json(
        { success: false, error: 'رقم الشحنة مطلوب' },
        { status: 400 }
      );
    }

    const data =
      courier.toLowerCase() === 'wasla'
        ? await trackWaslaShipment(trackingNumber)
        : await trackBostaShipment(trackingNumber);

    return NextResponse.json({ success: true, courier, data });
  } catch (error: any) {
    console.error('Error tracking shipment:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'تعذر تتبع الشحنة' },
      { status: 500 }
    );
  }
}
