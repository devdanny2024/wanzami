import { NextRequest, NextResponse } from 'next/server';
import { authFetch } from '@/lib/authClient';
export async function GET(req: NextRequest) {
 const result = await authFetch('/admin/filmmaker-outreach', { headers: { Authorization: req.headers.get('authorization') || '' } });
 return NextResponse.json(result.data, { status: result.status });
}
export async function PUT(req: NextRequest) {
 const result = await authFetch('/admin/filmmaker-outreach', { method: 'PUT', headers: { Authorization: req.headers.get('authorization') || '' }, body: JSON.stringify(await req.json().catch(() => ({}))) });
 return NextResponse.json(result.data, { status: result.status });
}
