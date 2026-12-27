import { historyScope } from "@/app/lib/historyScope";
import { createRoleForgeRouteClient, withSupabaseCookies } from "@/app/lib/supabase/routeClient";
import { NextResponse } from "next/server";

export async function GET() {
  const client = await createRoleForgeRouteClient();
  if (!client) return new Response(null, { status: 503 });
  const { data } = await client.supabase.auth.getClaims();
  const id = data?.claims?.sub;
  return withSupabaseCookies(NextResponse.json({ scope: id ? historyScope(id) : null }, {
    headers: { "Cache-Control": "private, no-store" },
  }), client.cookiesToSet);
}
