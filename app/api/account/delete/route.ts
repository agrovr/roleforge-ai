import { getRequestOrigin } from "@/app/lib/siteUrl";
import { NextResponse, type NextRequest } from "next/server";

import { accountDeletionBlockReason, validateAccountDeletionConfirmation } from "@/app/lib/accountDeletion";
import { createRoleForgeServiceClient } from "@/app/lib/supabase/service";
import { createRoleForgeRouteClient, withSupabaseCookies } from "@/app/lib/supabase/routeClient";

export const dynamic = "force-dynamic";

function redirectWithAccountStatus(request: NextRequest, status: string) {
  return NextResponse.redirect(new URL(`/settings?account=${status}#account-danger`, getRequestOrigin(request.url)), 303);
}

export async function POST(request: NextRequest) {
  const origin = getRequestOrigin(request.url);
  if (request.headers.get("origin") !== origin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const routeClient = await createRoleForgeRouteClient();

  if (!routeClient) {
    return redirectWithAccountStatus(request, "delete-unavailable");
  }

  const form = await request.formData().catch(() => null);
  if (!validateAccountDeletionConfirmation(form?.get("confirmation") ?? null)) {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-invalid"),
      routeClient.cookiesToSet,
    );
  }

  const {
    data: { user },
    error,
  } = await routeClient.supabase.auth.getUser();

  if (error || !user) {
    return withSupabaseCookies(
      NextResponse.redirect(new URL("/login?next=/settings&account=signin-required", getRequestOrigin(request.url)), 303),
      routeClient.cookiesToSet,
    );
  }

  const blockReason = await accountDeletionBlockReason(routeClient.supabase, user.id);
  if (blockReason === "billing-active") {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-billing-active"),
      routeClient.cookiesToSet,
    );
  }
  if (blockReason === "unavailable") {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-unavailable"),
      routeClient.cookiesToSet,
    );
  }

  const serviceClient = createRoleForgeServiceClient();
  if (!serviceClient) {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-unavailable"),
      routeClient.cookiesToSet,
    );
  }

  // Authorize cleanup with the current user before revoking their session.
  // No files are touched until the account is actually removed.
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, "");
  const { data: { session } } = await routeClient.supabase.auth.getSession();
  const prepared = backend && session?.access_token ? await fetch(backend + "/account/documents/prepare", {
    method: "POST",
    headers: { Authorization: "Bearer " + session.access_token },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  }).catch(() => null) : null;
  const cleanup = prepared?.ok ? await prepared.json().catch(() => null) : null;
  if (cleanup?.user_id !== user.id || typeof cleanup.ticket !== "string" || !cleanup.ticket) {
    return withSupabaseCookies(redirectWithAccountStatus(request, "delete-unavailable"), routeClient.cookiesToSet);
  }

  const { error: signOutError } = await routeClient.supabase.auth.signOut({ scope: "global" });
  if (signOutError) {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-unavailable"),
      routeClient.cookiesToSet,
    );
  }

  const { error: deleteError } = await serviceClient.auth.admin.deleteUser(user.id, false);
  if (deleteError) {
    return withSupabaseCookies(
      redirectWithAccountStatus(request, "delete-unavailable"),
      routeClient.cookiesToSet,
    );
  }

  const cleaned = await fetch(backend + "/account/documents/finish", {
    method: "POST",
    headers: { "X-Cleanup-Ticket": cleanup.ticket },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  const status = cleaned?.ok ? "account-deleted" : "account-deleted-pending-cleanup";
  return withSupabaseCookies(
    NextResponse.redirect(new URL("/login?account=" + status, origin), 303),
    routeClient.cookiesToSet,
  );
}
