import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const omsBaseUrl = (process.env.OMS_BASE_URL || '').replace(/\/+$/, '');
  const omsApiKey = (process.env.OMS_API_KEY || '').trim();

  if (!omsBaseUrl || !omsApiKey) {
    return NextResponse.json(
      { ok: false, skipped: true, error: 'OMS integration is not configured.' },
      { status: 200 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const complaintNumber = String(body.complaintNumber || '').trim();
  const customerName = String(body.customerName || '').trim();
  const customerPhone = String(body.customerPhone || '').trim();
  const subject = String(body.subject || '').trim();

  if (!complaintNumber || !customerName || !customerPhone || !subject) {
    return NextResponse.json(
      { ok: false, error: 'Missing required complaint fields.' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${omsBaseUrl}/orders/api/complaints/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': omsApiKey,
      },
      body: JSON.stringify({
        firestoreId: String(body.firestoreId || '').trim(),
        complaintNumber,
        customerName,
        customerPhone,
        customerEmail: String(body.customerEmail || '').trim(),
        orderId: String(body.orderId || '').trim(),
        category: String(body.category || 'other').trim(),
        priority: String(body.priority || 'normal').trim(),
        subject,
        details: String(body.details || '').trim(),
        status: String(body.status || 'pending').trim(),
      }),
      cache: 'no-store',
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return NextResponse.json(
        { ok: false, error: `OMS responded with HTTP ${res.status}`, detail: text.slice(0, 300) },
        { status: 502 }
      );
    }

    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: true, oms: data });
  } catch (err) {
    console.error('Failed to sync complaint to OMS:', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to reach OMS server.' },
      { status: 502 }
    );
  }
}
