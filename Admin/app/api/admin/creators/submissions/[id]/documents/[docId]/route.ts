import { NextRequest, NextResponse } from "next/server";
import { AUTH_SERVICE_URL } from "@/lib/authClient";
export async function GET(req: NextRequest, { params }: { params: { id: string; docId: string } }) {
 if (!/^\d+$/.test(params.id) || !/^\d+$/.test(params.docId)) return NextResponse.json({ message: "Invalid document" }, { status: 400 });
 const res = await fetch(`${AUTH_SERVICE_URL}/admin/creators/submissions/${params.id}/documents/${params.docId}`, { headers: { Authorization: req.headers.get("authorization") ?? "" }, cache: "no-store", signal: AbortSignal.timeout(25000) });
 return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": res.headers.get("content-disposition") ?? "attachment" } });
}
