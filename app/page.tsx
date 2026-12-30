import { publicMetadata } from "./lib/publicMetadata";
import { getConfiguredSiteOrigin } from "./lib/siteUrl";
import { PaperSwift } from "./components/PaperSwift";
import { ResumeProof } from "./components/ResumeProof";
import "./landing.css";
import "./landing-story.css";
import { Flight, Lookbook } from "./components/Flight";
import { resumeTemplateEntryHref } from "./lib/resumeTemplates";
import HomePage from "./home/page";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { AccountAvatar } from "./components/AccountAvatar";
import { AccountReferenceCopyButton } from "./components/AccountReferenceCopyButton";
import { SiteHeader } from "./components/SiteHeader";
import { SiteFooter } from "./components/SiteFooter";
import { DeferredLandingStudioDemo } from "./components/DeferredLandingStudioDemo";
import { FaqAccordion } from "./components/FaqAccordion";
import { LandingAnchorBootstrap } from "./components/LandingAnchorBootstrap";
import { LandingAnchorSync } from "./components/LandingAnchorSync";
import { ResumePreview } from "./components/ResumePreview";
import { RESUME_TEMPLATES } from "./lib/resumeTemplates";
import { RoleForgeIcon } from "./components/RoleForgeIcons";
import { accountAvatarUrl, accountDisplayName, accountIdentityFromClaims, accountReference } from "./lib/accountUser";
import { billingReadiness } from "./lib/billing/readiness";
import { getStripeBillingConfig, PREMIUM_PRICE } from "./lib/billing/stripe";
import { FREE_ENTITLEMENT, loadAccountEntitlement } from "./lib/entitlements";
import { loadAccountProfile } from "./lib/accountProfile";
import { isSupportAdminUser } from "./lib/supportAdmin";
import { createRoleForgeServerClient } from "./lib/supabase/server";
import { supportRequestHref } from "./lib/supportRequests";
import { monthlyRunAllowanceLabel } from "./lib/usage";

export const metadata = publicMetadata({
  title: "AI Resume Tailor and ATS Checker",
  description: "Tailor your resume to a job description, check ATS readability, and prepare a cover letter and interview notes. Start free and export a PDF.",
  alternates: { canonical: "/" },
});

type LandingLinks = {
  signedIn: boolean;
  premiumActive: boolean;
  premiumEnding: boolean;
  checkoutReady: boolean;
  studioHref: string;
  premiumHref: string;
  accountName: string;
  accountEmail: string;
  accountReferenceLabel: string;
  accountInitials: string;
  accountImageUrl: string;
  planLabel: string;
  planCaption: string;
  exportLabel: string;
  exportCaption: string;
  billingHref: string;
  supportAdmin: boolean;
};

function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink {...props} prefetch={prefetch} />;
}

const FREE_RUN_ALLOWANCE = monthlyRunAllowanceLabel(FREE_ENTITLEMENT.monthlyRunLimit);
const PREMIUM_MONTHLY_PRICE = PREMIUM_PRICE.monthly / 100;
const PREMIUM_YEARLY_PRICE = PREMIUM_PRICE.yearly / 100;

async function getLandingLinks(showSite: boolean): Promise<LandingLinks | null> {
  const supabase = await createRoleForgeServerClient();
  const authResult = supabase ? await supabase.auth.getClaims() : { data: { claims: null } };
  const user = accountIdentityFromClaims(authResult.data?.claims);
  if (user && !showSite) return null;
  const signedIn = Boolean(user);
  const [entitlement, profile] = user && supabase
    ? await Promise.all([
        loadAccountEntitlement(supabase, user.id),
        loadAccountProfile(supabase, user.id),
      ])
    : [FREE_ENTITLEMENT, null];
  const premiumActive = entitlement.plan === "premium" && ["active", "trialing"].includes(entitlement.billingStatus);
  const billing = billingReadiness(getStripeBillingConfig(), {
    hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
    billingStatus: entitlement.billingStatus,
  });
  const premiumHref = premiumActive || billing.checkoutReady
    ? signedIn ? "/settings#billing" : `/login?next=${encodeURIComponent("/settings#billing")}`
    : signedIn ? "/app" : "/login?next=/app";
  const displayName = user ? accountDisplayName(user, profile?.displayName) : "";
  const accountName = displayName || user?.email || "RoleForge account";
  const accountEmail = user?.email || "Signed in";
  const accountReferenceLabel = user ? accountReference(user.id) : "";
  const accountInitials = (displayName || accountEmail || "RF").slice(0, 2).toUpperCase();
  const planLabel = premiumActive ? "Premium" : "Free";
  const planCaption = premiumActive
    ? entitlement.cancelAtPeriodEnd ? "Active until period end" : "Unlimited runs active"
    : billing.checkoutReady ? "PDF export now, Premium available" : "PDF export now";
  const exportLabel = entitlement.exportFormats.docx ? "PDF DOCX TXT" : "PDF";
  const exportCaption = entitlement.exportFormats.docx ? "Premium exports active" : "DOCX and TXT need Premium";
  const supportAdmin = isSupportAdminUser(user);

  return {
    signedIn,
    premiumActive,
    premiumEnding: premiumActive && entitlement.cancelAtPeriodEnd,
    checkoutReady: billing.checkoutReady,
    studioHref: signedIn ? "/app" : "/login?next=/app",
    premiumHref,
    accountName,
    accountEmail,
    accountReferenceLabel,
    accountInitials,
    accountImageUrl: accountAvatarUrl(user),
    planLabel,
    planCaption,
    exportLabel,
    exportCaption,
    billingHref: signedIn ? "/settings#billing" : "/login?next=/settings%23billing",
    supportAdmin,
  };
}

function Nav({
  signedIn,
  studioHref,
  accountName,
  accountEmail,
  accountReferenceLabel,
  accountInitials,
  accountImageUrl,
  planLabel,
  planCaption,
  exportLabel,
  exportCaption,
  billingHref,
  premiumActive,
  checkoutReady,
  supportAdmin,
}: Pick<
  LandingLinks,
  | "signedIn"
  | "studioHref"
  | "premiumActive"
  | "checkoutReady"
  | "accountName"
  | "accountEmail"
  | "accountReferenceLabel"
  | "accountInitials"
  | "accountImageUrl"
  | "planLabel"
  | "planCaption"
  | "exportLabel"
  | "exportCaption"
  | "billingHref"
  | "supportAdmin"
>) {
  const landingBillingAction = premiumActive ? "Manage billing" : checkoutReady ? "View Premium" : "Billing status";
  const landingBillingHref = premiumActive || checkoutReady ? billingHref : "/status";

  return (
    <SiteHeader landing studioHref={studioHref} signedIn={signedIn}>
          {signedIn ? (
            <details className="landing-account-menu" data-account-menu="true">
              <summary className="studio-account-button landing-account-button" aria-expanded="false" aria-haspopup="menu" aria-label="Open account menu">
                <AccountAvatar initials={accountInitials} imageUrl={accountImageUrl} />
              </summary>
              <div className="studio-account-popover landing-account-popover" role="group" aria-label="Account menu">
                <div className="studio-account-popover-head">
                  <span>Account</span>
                  <button type="button" data-close-account aria-label="Close account menu"><RoleForgeIcon name="x" size={16} /></button>
                </div>
                <div className="studio-account-identity">
                  <div className="studio-account-avatar" aria-hidden="true">
                    <AccountAvatar initials={accountInitials} imageUrl={accountImageUrl} />
                  </div>
                  <div>
                    <strong className="studio-account-email" title={accountEmail}>{accountName}</strong>
                    {accountEmail !== accountName && <span>{accountEmail}</span>}
                    {accountReferenceLabel ? (
                      <span className="studio-account-reference">
                        <span>Account ref {accountReferenceLabel}</span>
                        <AccountReferenceCopyButton className="studio-account-reference-copy" iconSize={12} referenceLabel={accountReferenceLabel} />
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="studio-account-next-actions landing-account-next-actions" aria-label="Recommended account actions">
                  <Link href="/app"><RoleForgeIcon name="file" size={14} /> Resume work</Link>
                  <Link href={landingBillingHref}><RoleForgeIcon name="lock" size={14} /> {landingBillingAction}</Link>
                  <Link href="/settings#projects"><RoleForgeIcon name="chart" size={14} /> Saved projects</Link>
                  <Link href="/support"><RoleForgeIcon name="mail" size={14} /> Contact support</Link>
                  {supportAdmin ? <Link href="/admin/support"><RoleForgeIcon name="mail" size={14} /> Support inbox</Link> : null}
                </div>
                <div className="studio-account-shortcuts landing-account-shortcuts">
                  <Link href="/templates"><RoleForgeIcon name="layers" size={14} /> Templates</Link>
                  <Link href="/settings"><RoleForgeIcon name="settings" size={14} /> Settings</Link>
                  {landingBillingHref === "/status" ? (
                    <Link href="/settings#billing"><RoleForgeIcon name="lock" size={14} /> Billing</Link>
                  ) : (
                    <Link href="/status"><RoleForgeIcon name="scan" size={14} /> System status</Link>
                  )}
                  <Link href="/help"><RoleForgeIcon name="mail" size={14} /> Help</Link>
                  <Link href="/updates"><RoleForgeIcon name="sparkle" size={14} /> Updates</Link>
                </div>
                <details className="account-fold">
                  <summary>Plan and exports<small>{planLabel}</small></summary>
                  <div className="studio-account-insights landing-account-insights" aria-label="Landing account summary">
                    <Link href={billingHref}>
                      <strong>{planLabel}</strong>
                      <span>{planCaption}</span>
                    </Link>
                    <Link href="/settings#exports">
                      <strong>{exportLabel}</strong>
                      <span>{exportCaption}</span>
                    </Link>
                    <Link href="/status">
                      <strong>Status</strong>
                      <span>Live readiness</span>
                    </Link>
                  </div>
                </details>
                <details className="account-fold">
                  <summary>Account tools</summary>
                  <div className="studio-account-utilities landing-account-utilities" aria-label="Account utilities">
                    <a href="/api/account/export">
                      <RoleForgeIcon name="download" size={14} /> Export account record
                    </a>
                    <Link href="/settings#security">
                      <RoleForgeIcon name="lock" size={14} /> Security
                    </Link>
                    <Link href="/settings#preferences">
                      <RoleForgeIcon name="layers" size={14} /> Preferences
                    </Link>
                    <Link href="/settings#support">
                      <RoleForgeIcon name="mail" size={14} /> Support history
                    </Link>
                  </div>
                </details>
                <form className="studio-account-form" action="/auth/signout" method="post">
                  <input type="hidden" name="next" value="/login?account=signed-out" />
                  <button className="ghost-button studio-account-submit" type="submit">Sign out</button>
                </form>
              </div>
            </details>
          ) : (
            <Link className="nav-link nav-link-account" href={studioHref}>Sign in</Link>
          )}
          <Link className="btn btn-brand" href={studioHref}>
            <span className="nav-cta-full">Build my resume</span>
            <span className="nav-cta-short">Build</span>
            <RoleForgeIcon name="arrow" size={14} />
          </Link>
    </SiteHeader>
  );
}

function Hero({ studioHref }: Pick<LandingLinks, "studioHref">) {
  return (
    <section className="hero" id="top" tabIndex={-1}>
      <div className="hero-copy">
        <div className="proof-heading">
          <div className="hero-trust proof-label">AI resume studio</div>
          <h1 className="display h1">Your experience,<br /><span className="swift-title"><em>in focus.</em><PaperSwift /></span></h1>
        </div>
        <div className="proof-intro">
          <p className="hero-sub">
            Turn your resume and a job description into a tailored draft. Review the edits and export a PDF.
          </p>
          <div className="hero-ctas">
            <Link className="btn btn-brand btn-lg" href={studioHref}>
              Build my resume <RoleForgeIcon name="arrow" size={16} />
            </Link>
            <a className="btn btn-ghost btn-lg" href="#studio">Try a sample</a>
          </div>
          <p className="hero-free-note">Free to start · No credit card required</p>
        </div>
      </div>
      <ResumeProof />
    </section>
  );
}

function HowItWorks() {
  const steps = [
    ["upload", "Upload your resume", "Start with a PDF, DOCX, or TXT file. RoleForge reads your experience and how you've organized it."],
    ["target", "Choose a role", "Paste the job description or a public posting link. Add company details if they matter to the role."],
    ["sparkle", "Review the edits", "Compare the draft with your original. Check missing skills and keep the wording that sounds like you."],
    ["download", "Export & apply", "Download a PDF for your application. Premium also includes editable DOCX and plain text files."],
  ] as const;

  return (
    <section className="section" id="how">
      <div className="section-inner">
        <Flight>
          <div className="eyebrow">How it works</div>
          <h2>From first draft <br />to <em>takeoff.</em></h2>
          <div className="steps">
            <div className="steps-track" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            {steps.map(([icon, title, text], index) => (
              <article className="step" key={title}>
                <input type="radio" name="flight" value={index} defaultChecked={index===0} aria-label={title} aria-describedby={"phase-"+index} />
                <div className="step-num">{String(index + 1).padStart(2, "0")}</div>
                <div className="step-icon"><RoleForgeIcon name={icon} size={18} /></div>
                <h3 className="step-title">{title}</h3>
                <p id={"phase-"+index}>{text}</p>
              </article>
            ))}
          </div>
        </Flight>
      </div>
    </section>
  );
}

function StudioPreview({ studioHref }: Pick<LandingLinks, "studioHref">) {
  return (
    <section className="dash-section" id="studio">
      <div className="section-inner">
        <div className="story-title">
          <h2>Try the <em>studio.</em></h2>
          <p>Write your own edit, check it against the job and compare drafts. No sign-up needed.</p>
        </div>
        <DeferredLandingStudioDemo studioHref={studioHref} />
      </div>
    </section>
  );
}

function Templates({ signedIn }: Pick<LandingLinks, "signedIn">) {
  const templates = RESUME_TEMPLATES.filter((template) => template.featured);

  return (
    <section className="templates" id="templates">
      <div className="story-title">
        <h2>Find your <em>format.</em></h2>
        <Link href="/templates">All templates <RoleForgeIcon name="arrow" size={16} /></Link>
      </div>
      <Lookbook labels={templates.map(template => template.name)}>
        <div className="templates-row" aria-label="Featured resume templates">
          {templates.map((template) => (
            <article className="template-card" aria-labelledby={`landing-template-${template.slug}`} key={template.slug}>
              <div className="template-thumb" aria-hidden="true">
                <ResumePreview variant={template.variant} name={template.previewName} role={template.previewRole} />
              </div>
              <div className="template-info">
                <h3 className="template-name" id={`landing-template-${template.slug}`}>{template.name}</h3>
                <span className="template-tag">{template.tag}</span>
                <p>{template.detail}</p>
                <Link className="btn btn-brand btn-lg" href={resumeTemplateEntryHref(template.slug,signedIn)}>Use {template.name} <RoleForgeIcon name="arrow" size={16} /></Link>
              </div>
            </article>
          ))}
        </div>
      </Lookbook>
    </section>
  );
}

function Features() {
  const features = [
    [
      "sparkle",
      "",
      "AI tailoring",
      "Generate role-targeted suggestions from your resume and target role, then review every change before export.",
      ["Side-by-side review flow", "Conservative, balanced, and stronger modes", "Keeps your source details visible"],
    ],
    [
      "scan",
      "accent",
      "ATS-friendly review",
      "Check common parser risks before you send a draft, without claiming a guaranteed pass.",
      ["Heading and section sanity", "Bullet, table, and column notes", "Contact formatting checks"],
    ],
    [
      "chart",
      "coral",
      "Fit signals",
      "See how the target role reads against your resume and which terms may need review.",
      ["Matched and missing terms", "Role-focused summary notes", "Review-ready improvement signals"],
    ],
    [
      "mail",
      "sky",
      "Cover letters",
      "Generate a matching draft from the same resume and target brief when the run completes.",
      ["Same role context", "Review before sending", "Editable generated text"],
    ],
    [
      "briefcase",
      "",
      "Interview prep",
      "Use generated prep notes to rehearse from the same role and resume context.",
      ["Role-specific question prompts", "Evidence from your resume", "Notes stay tied to the run"],
    ],
    [
      "layers",
      "accent",
      "Saved projects",
      "Keep completed tailoring runs tied to your account so useful drafts can be reopened later.",
      ["Account sync", "History restore", "Saved export links"],
    ],
  ] as const;

  return (
    <section className="section" id="features">
      <div className="section-inner">
        <div className="story-title">
          <h2>Beyond the <em>resume.</em></h2>
          <p>See what travels with each application. Open a tool for the details.</p>
        </div>
        <div className="features-grid">
          {features.map(([icon, tone, title, text, bullets]) => (
            <details className="tool-sheet" key={title} name="tool">
              <summary>
                <span className={"tool-art " + tone} aria-hidden="true">
                  <span /><span /><span><RoleForgeIcon name={icon} size={34} /></span>
                </span>
                <div className="feature-card-heading">
                  <h3>{title}</h3>
                  <span aria-hidden="true">+</span>
                </div>
              </summary>
              <p>{text}</p>
              <ul className="feature-card-list">
                {bullets.map((bullet) => (
                  <li key={bullet}><span className="feature-check" aria-hidden="true">✓</span><span>{bullet}</span></li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing({
  studioHref,
  premiumHref,
  signedIn,
  premiumActive,
  premiumEnding,
  checkoutReady,
}: Pick<LandingLinks, "studioHref" | "premiumHref" | "signedIn" | "premiumActive" | "premiumEnding" | "checkoutReady">) {
  const freeStatus = signedIn && !premiumActive ? "Current plan" : "Free plan";
  const premiumPaused = !premiumActive && !checkoutReady;
  const premiumStatus = premiumActive
    ? (premiumEnding ? "Active until period end" : "Current plan")
    : premiumPaused
      ? "Unavailable"
      : signedIn
        ? "Available"
        : "Premium plan";
  const premiumCta = premiumActive ? "Manage Premium" : premiumPaused ? "Use free studio" : signedIn ? "View plans" : "Sign in to upgrade";
  const freeStatusTone = signedIn && !premiumActive ? "current" : "starter";
  const premiumStatusTone = premiumActive ? "current" : premiumPaused ? "paused" : "upgrade";
  const billingHref = signedIn ? "/settings#billing" : "/login?next=/settings%23billing";
  const billingSupportHref = supportRequestHref({
    category: "billing",
    subject: "Billing or Premium access",
    contextUrl: "/#pricing",
  });

  return (
    <section className="section" id="pricing">
      <div className="section-inner">
        <div className="story-title">
          <h2>Pick your <em>plan.</em></h2>
        </div>
        <div className="pricing-grid two">
          <article className="price-card" aria-labelledby="studio-plan-title">
            <div className="price-card-top">
              <h3 className="price-name" id="studio-plan-title">Studio</h3>
              <span className={`price-status ${freeStatusTone}`}>{freeStatus}</span>
            </div>
            <div className="price-amount"><PaperSwift /><span className="v">$0</span></div>
            <div className="price-desc">Start with {FREE_RUN_ALLOWANCE} for upload, targeting, review, and PDF export.</div>
            <ul className="price-list">
              <li><RoleForgeIcon name="check" size={14} />{FREE_RUN_ALLOWANCE}</li>
              <li><RoleForgeIcon name="check" size={14} />DOCX, PDF, and TXT upload</li>
              <li><RoleForgeIcon name="check" size={14} />PDF export</li>
              <li><RoleForgeIcon name="check" size={14} />Saved project sync and restore</li>
              <li><RoleForgeIcon name="check" size={14} />Job description or public URL targeting</li>
            </ul>
            <Link className="btn btn-soft btn-lg" href={studioHref}>Open studio</Link>
          </article>
          <article className="price-card featured" aria-labelledby="premium-plan-title">
            <div className="price-card-top">
              <h3 className="price-name" id="premium-plan-title">Premium</h3>
              <span className={`price-status ${premiumStatusTone}`}>{premiumStatus}</span>
            </div>
            <div className="price-amount"><PaperSwift /><span className="v">${PREMIUM_MONTHLY_PRICE}</span><span className="m">/mo</span></div>
            <div className="price-desc">
              {premiumActive
                ? "Your account has unlimited runs plus PDF, DOCX, and TXT exports in the studio."
                : premiumPaused
                  ? "Premium checkout is currently unavailable. The free signed-in studio remains open with PDF export."
                : `$${PREMIUM_YEARLY_PRICE}/year for early users. Premium unlocks unlimited runs plus DOCX and TXT exports.`}
            </div>
            <ul className="price-list">
              <li><RoleForgeIcon name="check" size={14} />Everything in Studio</li>
              <li><RoleForgeIcon name="check" size={14} />Unlimited tailoring runs</li>
              <li><RoleForgeIcon name="check" size={14} />PDF, editable DOCX, and TXT for application forms</li>
            </ul>
            <Link className="btn btn-brand btn-lg" href={premiumHref}>{premiumCta}</Link>
          </article>
        </div>
        <div className="pricing-clarity-grid" aria-label="Billing clarity">
          <Link href={billingHref}>
            <span><RoleForgeIcon name="settings" size={15} /></span>
            <strong>Manage in Settings</strong>
            <small>Stripe billing opens from Settings for invoices, payment methods, and plan changes.</small>
          </Link>
          <Link href={billingHref}>
            <span><RoleForgeIcon name="lock" size={15} /></span>
            <strong>Cancel through billing</strong>
            <small>When a subscription is canceled, Premium access stays active through the paid period.</small>
          </Link>
          <Link href={billingSupportHref}>
            <span><RoleForgeIcon name="mail" size={15} /></span>
            <strong>Billing support</strong>
            <small>Open a support request with billing context attached when checkout or access needs help.</small>
          </Link>
        </div>
      </div>
    </section>
  );
}

function FAQ({ checkoutReady }: Pick<LandingLinks, "checkoutReady">) {
  const items = [
    ["AI guidance", "Does RoleForge replace my judgment?", "No. The app surfaces generated guidance and exports a draft for your review."],
    ["Job target", "Can I use a job posting URL?", "Yes, if the posting is public and RoleForge can access it. Pasted text is the most reliable target input."],
    ["Exports", "What file formats can I export?", "The free workflow exports PDF. Premium enables DOCX and TXT exports when your plan is active."],
    ["Templates", "Can I use templates?", "Yes. Pick a template direction before opening the studio, and RoleForge sends that direction with new exports."],
    ["Account", "Is sign-in available?", "Yes. Google and email magic-link sign-in are available. Saved projects sync after sign-in."],
    ["Billing", "Can I cancel Premium?", "Yes. Manage billing opens Stripe from Settings for plan changes and cancellation. If you cancel during a paid period, Premium access remains active until that period ends."],
    ["Pricing", "How much is Premium?", checkoutReady
      ? `The launch price is $${PREMIUM_MONTHLY_PRICE}/month or $${PREMIUM_YEARLY_PRICE}/year. Billing management is handled by Stripe.`
      : `The launch price is $${PREMIUM_MONTHLY_PRICE}/month or $${PREMIUM_YEARLY_PRICE}/year. Premium checkout is currently unavailable while the free studio stays open.`],
  ] as const;

  return (
    <section className="section section-alt" id="faq">
      <div className="section-inner">
        <div className="story-title">
          <h2>Still have <br /><em>questions?</em></h2>
          <Link href="/help">Visit the help center <RoleForgeIcon name="arrow" size={16} /></Link>
        </div>
        <FaqAccordion items={items} />
      </div>
    </section>
  );
}

function CTABand({ studioHref }: Pick<LandingLinks, "studioHref">) {
  return (
    <section className="section cta-section" id="final-cta">
      <div className="section-inner">
        <div className="cta-band">
          <div>
            <h2>Where will you<br /><em>go next?</em></h2>
            <p>Free to start. No credit card required.</p>
            <div className="cta-cluster">
              <Link className="btn btn-brand btn-lg" href={studioHref}>Build my resume <RoleForgeIcon name="arrow" size={14} /></Link>
              <Link className="btn btn-ghost btn-lg" href="/templates">Browse templates</Link>
            </div>
          </div>
          <div className="cta-visual" aria-hidden="true">
            <svg viewBox="0 0 600 440" className="horizon" preserveAspectRatio="none">
              <circle cx="352" cy="204" r="140" fill="#fff0cb" />
              <path fill="#a3b5f9" d="M0 440 242 174 376 320 543 147 630 223V470H0Z"/>
              <path fill="#7486df" d="M0 440 242 174 131 338 358 263 406 312 543 147 630 223V470H0Z"/>
              <path fill="#4a59bd" d="M0 440 153 260 295 365 409 333 600 215V470H0Z"/>
              <path fill="#31419b" d="M0 440 153 260 84 398 600 215V470H0Z"/>
              <path fill="#1e2e71" d="M0 440 250 363 490 416 600 310V470H0Z"/>
            </svg>
            <PaperSwift />
          </div>
        </div>
      </div>
    </section>
  );
}

export default async function Landing({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const links = await getLandingLinks(params?.view === "site");
  if (!links) return <HomePage />;
  const origin = getConfiguredSiteOrigin();
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": origin + "/#site", name: "RoleForge AI", url: origin + "/" },
      { "@type": "WebApplication", name: "RoleForge AI", url: origin + "/",
        applicationCategory: "BusinessApplication", operatingSystem: "Web browser",
        description: metadata.description, image: origin + "/opengraph-image.jpg",
        offers: { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD", url: origin + "/pricing" } },
    ],
  };

  return (
    <main className="page-shell landing-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <a className="site-skip-link" href="#top">Skip to content</a>
      <LandingAnchorSync />
      <Nav
        signedIn={links.signedIn}
        studioHref={links.studioHref}
        accountName={links.accountName}
        accountEmail={links.accountEmail}
        accountReferenceLabel={links.accountReferenceLabel}
        accountInitials={links.accountInitials}
        accountImageUrl={links.accountImageUrl}
        premiumActive={links.premiumActive}
        checkoutReady={links.checkoutReady}
        planLabel={links.planLabel}
        planCaption={links.planCaption}
        exportLabel={links.exportLabel}
        exportCaption={links.exportCaption}
        billingHref={links.billingHref}
        supportAdmin={links.supportAdmin}
      />
      <Hero studioHref={links.studioHref} />
      <HowItWorks />
      <StudioPreview studioHref={links.studioHref} />
      <Templates signedIn={links.signedIn} />
      <Features />
      <Pricing
        signedIn={links.signedIn}
        studioHref={links.studioHref}
        premiumHref={links.premiumHref}
        premiumActive={links.premiumActive}
        premiumEnding={links.premiumEnding}
        checkoutReady={links.checkoutReady}
      />
      <FAQ checkoutReady={links.checkoutReady} />
      <CTABand studioHref={links.studioHref} />
      <SiteFooter />
      <LandingAnchorBootstrap />
    </main>
  );
}
