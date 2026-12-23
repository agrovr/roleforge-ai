import { pathToFileURL } from "node:url";

export function checkHost(env) {
  if (env.RAILWAY_FREE_CONFIRMED !== "true") throw Error("Verify the Railway Free plan");
  for (const name of ["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_BACKEND_URL"]) {
    if (name === "NEXT_PUBLIC_SITE_URL" && env.ROLEFORGE_STAGE === "production" &&
        env[name] === "https://roleforge.fyi") continue;
    if (!/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(env[name] ?? "")) throw Error("Invalid " + name);
  }
  if (env.NEXT_PUBLIC_SITE_URL === env.NEXT_PUBLIC_BACKEND_URL ||
      (env.ROLEFORGE_SITE_URL && env.ROLEFORGE_SITE_URL !== env.NEXT_PUBLIC_SITE_URL)) {
    throw Error("Check frontend and backend origins");
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) throw Error("Missing auth");
  if (!["candidate", "production"].includes(env.ROLEFORGE_STAGE)) throw Error("Set ROLEFORGE_STAGE");
  if (env.ROLEFORGE_STAGE === "candidate" && env.STRIPE_SECRET_KEY && !env.STRIPE_SECRET_KEY.startsWith("sk_test_")) {
    throw Error("Use only Stripe test mode in staging");
  }
  if (env.ROLEFORGE_STAGE === "production" && (!env.SUPABASE_SERVICE_ROLE_KEY || !env.STRIPE_SECRET_KEY?.startsWith("sk_live_") ||
      !env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_PREMIUM_MONTHLY_PRICE_ID || !env.STRIPE_PREMIUM_YEARLY_PRICE_ID)) {
    throw Error("Missing production billing configuration");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) checkHost(process.env);
