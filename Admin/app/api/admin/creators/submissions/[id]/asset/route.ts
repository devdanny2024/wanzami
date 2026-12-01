import { NextRequest, NextResponse } from "next/server";
import { authFetch } from "@/lib/authClient";
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
 const result = await authFetch(`/admin/creators/submissions/${params.id}/asset?kind=${req.nextUrl.searchParams.get("kind") === "trailer" ? "trailer" : "master"}`, { headers: { Authorization: req.headers.get("authorization") ?? "" } });
 return NextResponse.json(result.data, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
}
