import { NextRequest, NextResponse } from 'next/server';
import { authFetch } from '@/lib/authClient';
export async function POST(req: NextRequest, { params }: { params: { path: string[] } }) {
 const result = await authFetch(`/admin/filmmaker-outreach/${params.path.map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { Authorization: req.headers.get('authorization') || '' }, body: JSON.stringify(await req.json().catch(() => ({}))) });
 return NextResponse.json(result.data, { status: result.status });
}
