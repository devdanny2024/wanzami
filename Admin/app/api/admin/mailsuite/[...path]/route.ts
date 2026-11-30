import { NextRequest, NextResponse } from 'next/server';
import { authFetch, AUTH_SERVICE_URL } from '@/lib/authClient';
type Context = { params: { path: string[] } };
export async function GET(req: NextRequest, { params }: Context) {
  const path = params.path.map(encodeURIComponent).join('/');
  const authorization = req.headers.get('authorization') || '';
  if (params.path[0] === 'attachment') {
    if (!authorization || !AUTH_SERVICE_URL) return NextResponse.json({ message: 'Mailbox authentication is required' }, { status: 401 });
    try {
      const upstream = await fetch(`${AUTH_SERVICE_URL}/admin/mailsuite/${path}${req.nextUrl.search}`, { headers: { Authorization: authorization }, cache: 'no-store', signal: AbortSignal.timeout(30000) });
      return new NextResponse(await upstream.arrayBuffer(), { status: upstream.status, headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream', 'Content-Disposition': upstream.headers.get('content-disposition') || 'attachment', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch { return NextResponse.json({ message: 'Attachment download could not be completed' }, { status: 502 }); }
  }
  const result = await authFetch(`/admin/mailsuite/${path}${req.nextUrl.search}`, { headers: { Authorization: authorization } });
  return NextResponse.json(result.data, { status: result.status });
}
export async function POST(req: NextRequest, { params }: Context) {
  const result = await authFetch(`/admin/mailsuite/${params.path.map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { Authorization: req.headers.get('authorization') || '' }, body: JSON.stringify(await req.json().catch(() => ({}))) });
  return NextResponse.json(result.data, { status: result.status });
}
