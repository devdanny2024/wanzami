import { NextRequest, NextResponse } from "next/server";
import { authFetch } from "@/lib/authClient";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const authorization = req.headers.get("authorization") ?? "";
  const body = await req.text();
  const result = await authFetch(`/admin/status/incidents/${encodeURIComponent(params.id)}/updates`, {
    method: "POST",
    headers: { Authorization: authorization, "Content-Type": "application/json" },
    body,
  });
  return NextResponse.json(result.data, { status: result.status });
}
