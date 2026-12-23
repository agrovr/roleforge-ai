import { NextResponse } from "next/server";
import type Stripe from "stripe";

import {
  checkoutSessionUserId,
  subscriptionSupabaseUserId,
  syncSubscriptionEntitlement,
  upsertEntitlement,
} from "@/app/lib/billing/entitlements";
import { getStripeBillingConfig, getStripeClient } from "@/app/lib/billing/stripe";

export const runtime = "nodejs";

async function retrieveSubscription(subscriptionId: string) {
  const stripe = getStripeClient();

  if (!stripe) {
    throw new Error("Stripe is not configured.");
  }

  return stripe.subscriptions.retrieve(subscriptionId);
}

async function syncWebhookSubscriptionEntitlement(subscription: Stripe.Subscription, fallbackUserId = "") {
  const userId = fallbackUserId.trim() || subscriptionSupabaseUserId(subscription);

  if (!userId) {
    console.warn(`Ignoring Stripe subscription ${subscription.id} because it is missing supabase_user_id metadata.`);
    return;
  }

  await syncSubscriptionEntitlement(subscription, { supabaseUserId: userId });
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  const stripe = getStripeClient();
  const { webhookSecret, keyMode, liveModeReady } = getStripeBillingConfig();

  if (!stripe || !webhookSecret || !liveModeReady || keyMode === "unknown") {
    return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  }

  const payload = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid Stripe webhook signature.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (event.livemode !== (keyMode === "live")) {
    return NextResponse.json({ error: "Stripe environment mismatch." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;

    if (subscriptionId) {
      await syncWebhookSubscriptionEntitlement(await retrieveSubscription(subscriptionId), checkoutSessionUserId(session));
    }
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    // A delayed creation or update event may arrive after cancellation.
    const subscription = event.data.object as Stripe.Subscription;
    await syncWebhookSubscriptionEntitlement(
      event.type === "customer.subscription.deleted" ? subscription : await retrieveSubscription(subscription.id),
    );
  }

  if (event.type === "customer.deleted") {
    const customer = event.data.object as Stripe.Customer;
    const supabaseUserId = customer.metadata.supabase_user_id;

    if (supabaseUserId) {
      await upsertEntitlement({
        userId: supabaseUserId,
        plan: "free",
        billingStatus: "canceled",
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        cancelAt: null,
        canceledAt: new Date().toISOString(),
      });
    }
  }

  return NextResponse.json({ received: true });
}
