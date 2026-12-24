import { getRequestOrigin } from "@/app/lib/siteUrl";
import { NextResponse } from "next/server";

import { prepareCheckoutCustomer } from "@/app/lib/billing/customer";
import { billingReadiness } from "@/app/lib/billing/readiness";
import { absoluteUrl, checkoutSuccessUrl, getStripeBillingConfig, getStripeClient, priceIdForInterval, type BillingInterval } from "@/app/lib/billing/stripe";
import { createRoleForgeServerClient } from "@/app/lib/supabase/server";
import { createRoleForgeServiceClient } from "@/app/lib/supabase/service";

export const runtime = "nodejs";

function normalizeInterval(value: FormDataEntryValue | null): BillingInterval {
  return value === "year" ? "year" : "month";
}

export async function GET(request: Request) {
  const supabase = await createRoleForgeServerClient();

  if (!supabase) {
    return NextResponse.redirect(absoluteUrl(request, "/login?next=/settings&account=signin-required"), 303);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return NextResponse.redirect(
    absoluteUrl(request, user ? "/settings#billing" : "/login?next=/settings&account=signin-required"),
    303,
  );
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== getRequestOrigin(request.url)) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const supabase = await createRoleForgeServerClient();

  if (!supabase) {
    return NextResponse.redirect(absoluteUrl(request, "/login?next=/settings&account=signin-required"), 303);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(absoluteUrl(request, "/login?next=/settings&account=signin-required"), 303);
  }

  const stripe = getStripeClient();
  const billingConfig = getStripeBillingConfig();
  const serviceSupabase = createRoleForgeServiceClient();
  const billingReady = billingReadiness(billingConfig, {
    hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
    billingStatus: "none",
  });

  if (!stripe || !billingReady.checkoutReady || !serviceSupabase) {
    return NextResponse.redirect(absoluteUrl(request, "/settings?billing=temporarily-unavailable#billing"), 303);
  }

  const formData = await request.formData();
  const interval = normalizeInterval(formData.get("interval"));
  const priceId = priceIdForInterval(interval);

  const checkoutCustomer = await prepareCheckoutCustomer(serviceSupabase, stripe, user);

  if (checkoutCustomer.status === "temporarily-unavailable") {
    console.error(`Checkout ${checkoutCustomer.reason}`, checkoutCustomer.error);
    return NextResponse.redirect(absoluteUrl(request, "/settings?billing=temporarily-unavailable#billing"), 303);
  }

  if (checkoutCustomer.status === "already-premium") {
    return NextResponse.redirect(absoluteUrl(request, "/settings?billing=already-premium#billing"), 303);
  }

  let session;

  try {
    session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: checkoutCustomer.customerId,
      allow_promotion_codes: true,
      payment_method_collection: "if_required",
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: checkoutSuccessUrl(request),
      cancel_url: absoluteUrl(request, "/settings?billing=checkout-canceled#billing"),
      subscription_data: {
        metadata: {
          supabase_user_id: user.id,
        },
      },
      metadata: {
        supabase_user_id: user.id,
        plan: "premium",
        interval,
      },
    });
  } catch (error) {
    console.error("Checkout session creation failed", error);
    return NextResponse.redirect(absoluteUrl(request, "/settings?billing=temporarily-unavailable#billing"), 303);
  }

  if (!session.url) {
    console.error("Checkout session creation returned no URL", { sessionId: session.id });
    return NextResponse.redirect(absoluteUrl(request, "/settings?billing=temporarily-unavailable#billing"), 303);
  }

  return NextResponse.redirect(session.url, 303);
}
