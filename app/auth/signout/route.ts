import { getRequestOrigin } from "@/app/lib/siteUrl";
import { redirect } from "next/navigation";

import { redirectPathWithParam, safeRedirectPath } from "@/app/lib/safeRedirect";
import { createRoleForgeServerClient } from "@/app/lib/supabase/server";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== getRequestOrigin(request.url)) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const form = await request.formData();
  const next = safeRedirectPath(form.get("next"));
  const supabase = await createRoleForgeServerClient();

  if (supabase) {
    await supabase.auth.signOut();
  }

  redirect(redirectPathWithParam(next, "account", "signed-out"));
}
