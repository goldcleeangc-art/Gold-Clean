import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_STATUSES = new Set(['pending', 'in_progress', 'resolved', 'rejected']);

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyWebhookKey(req: NextRequest): boolean {
  const expected = (process.env.OMS_WEBHOOK_SECRET || process.env.OMS_API_KEY || '').trim();
  if (!expected) return false;
  const provided = (req.headers.get('x-api-key') || '').trim();
  return provided.length > 0 && timingSafeEqualStr(provided, expected);
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${unsigned}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    cache: 'no-store',
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`OAuth token error HTTP ${tokenRes.status}: ${errText.slice(0, 200)}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token: string };
  return tokenJson.access_token;
}

export async function POST(req: NextRequest) {
  if (!verifyWebhookKey(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSa) {
    return NextResponse.json(
      { ok: false, error: 'FIREBASE_SERVICE_ACCOUNT_JSON is not configured.' },
      { status: 500 }
    );
  }

  let serviceAccount: ServiceAccount;
  try {
    serviceAccount = JSON.parse(rawSa) as ServiceAccount;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid FIREBASE_SERVICE_ACCOUNT_JSON.' },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const firestoreId = String(body.firestoreId || '').trim();
  const status = String(body.status || '').trim();
  if (!firestoreId || !ALLOWED_STATUSES.has(status)) {
    return NextResponse.json(
      { ok: false, error: 'Invalid firestoreId or status.' },
      { status: 400 }
    );
  }

  const fields: Record<string, unknown> = {
    status: { stringValue: status },
    updatedAt: { timestampValue: new Date().toISOString() },
  };
  const maskPaths = ['status', 'updatedAt'];

  if (typeof body.adminReply === 'string') {
    fields.adminReply = { stringValue: body.adminReply };
    maskPaths.push('adminReply');
  }
  if (typeof body.adminReplyAt === 'string' && body.adminReplyAt) {
    fields.adminReplyAt = { timestampValue: body.adminReplyAt };
    maskPaths.push('adminReplyAt');
  }
  if (typeof body.resolvedAt === 'string' && body.resolvedAt) {
    fields.resolvedAt = { timestampValue: body.resolvedAt };
    maskPaths.push('resolvedAt');
  }

  try {
    const accessToken = await getGoogleAccessToken(serviceAccount);
    const query = maskPaths.map((p) => `updateMask.fieldPaths=${encodeURIComponent(p)}`).join('&');
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      serviceAccount.project_id
    )}/databases/(default)/documents/complaints/${encodeURIComponent(firestoreId)}?${query}`;

    const fsRes = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
      cache: 'no-store',
    });

    if (!fsRes.ok) {
      const errText = await fsRes.text().catch(() => '');
      return NextResponse.json(
        { ok: false, error: `Firestore update failed (HTTP ${fsRes.status})`, detail: errText.slice(0, 300) },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, firestoreId, status });
  } catch (err) {
    console.error('Failed to sync complaint status to Firestore:', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to update Firestore.' },
      { status: 500 }
    );
  }
}
