import {test} from "node:test";
import assert from "node:assert/strict";
import {checkHost} from "./check_free_host.mjs";

const candidate = {
  ROLEFORGE_STAGE: "candidate", RAILWAY_FREE_CONFIRMED: "true",
  NEXT_PUBLIC_SITE_URL: "https://web.up.railway.app", NEXT_PUBLIC_BACKEND_URL: "https://api.up.railway.app",
  NEXT_PUBLIC_SUPABASE_URL: "https://qa.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
};
test("only the production frontend accepts the exact RoleForge domain", () => {
  const site = "https://roleforge.fyi";
  const prod = {...candidate, ROLEFORGE_STAGE:"production", NEXT_PUBLIC_SITE_URL:site,
    STRIPE_SECRET_KEY:"sk_live_fixture", STRIPE_WEBHOOK_SECRET:"fixture",
    STRIPE_PREMIUM_MONTHLY_PRICE_ID:"month", STRIPE_PREMIUM_YEARLY_PRICE_ID:"year",
    SUPABASE_SERVICE_ROLE_KEY:"fixture"};
  checkHost(prod);
  assert.throws(() => checkHost({...candidate,NEXT_PUBLIC_SITE_URL:site}));
  assert.throws(() => checkHost({...prod,NEXT_PUBLIC_SITE_URL:candidate.NEXT_PUBLIC_SITE_URL,NEXT_PUBLIC_BACKEND_URL:site}));
  for (const url of [site+".example.org", "http://roleforge.fyi", site+"@example.org"]) {
    assert.throws(() => checkHost({...prod,NEXT_PUBLIC_SITE_URL:url}));
  }
});
test("isolates staging from live billing and legacy endpoints", () => {
  checkHost(candidate);
  for (const override of [{STRIPE_SECRET_KEY:"sk_live_example"}, {RAILWAY_FREE_CONFIRMED:"false"},
    {NEXT_PUBLIC_BACKEND_URL:"https://old.run.app"}, {ROLEFORGE_SITE_URL:"https://old.vercel.app"},
    {ROLEFORGE_STAGE:"production"}, {NEXT_PUBLIC_SUPABASE_URL:""}]) {
    assert.throws(() => checkHost({...candidate,...override}));
  }
});
