import { StudioSky } from "../components/StudioSky";
import { getResumeTemplate, isResumeTemplateSlug } from "../lib/resumeTemplates";
import { redirect } from "next/navigation";

import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { ActionSubmitButton } from "../components/ActionSubmitButton";
import { NativeActionForm } from "../components/NativeActionForm";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import { loginNoticeCopy, loginNoticeTone, shouldShowLoginStatus } from "../lib/loginNotice";
import { safeRedirectPath } from "../lib/safeRedirect";
import { getSupabaseConfig } from "../lib/supabase/config";
import { createRoleForgeServerClient } from "../lib/supabase/server";

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>;

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  const params = await searchParams;
  const next = safeRedirectPath(getParam(params.next) ?? null, "/app");
  const template = next.startsWith("/app?") ? new URLSearchParams(next.split("#")[0].slice(5)).get("template") : null;
  const format = isResumeTemplateSlug(template) ? getResumeTemplate(template) : null;
  const statusNext = `/login?next=${encodeURIComponent(next)}`;
  const account = getParam(params.account);
  const notice = loginNoticeCopy(account);
  const introNotice = account === "signin-required" ? notice : loginNoticeCopy(undefined);
  const tone = loginNoticeTone(account);
  const showStatus = shouldShowLoginStatus(account);
  const config = getSupabaseConfig();
  const supabase = await createRoleForgeServerClient();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect(next);
    }
  }

  return (
    <main className="login-shell login-page">
      <a className="site-skip-link" href="#signin">Skip to sign-in</a>
      <SiteHeader />

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-copy">
          <div className="eyebrow proof-label">RoleForge Studio</div>
          <h1 id="login-title" className="display">Open your <br /><em>workspace.</em></h1>
          <p>{format ? <>Your <strong>{format.name}</strong> layout is ready. Sign in to add your resume and tailor it to a role.</> : introNotice}</p>
        </div>

        <div className="login-card" id="signin" tabIndex={-1}>
          {config.configured ? (
            <>
              <div className="login-card-head">
                {showStatus ? (
                  <span
                    className={`login-status ${tone}`}
                    role={tone === "error" ? "alert" : "status"}
                    aria-live={tone === "error" ? "assertive" : "polite"}
                  >
                    {account === "check-email" ? (
                      <><strong>Check your inbox</strong>Open the link in your email to continue. If it hasn’t arrived, check spam or request another link below.</>
                    ) : notice}
                  </span>
                ) : null}
                <h2>{account === "check-email" ? "Email sent" : "Sign in"}</h2>
              </div>
              <a className="studio-oauth-button login-oauth" href={`/auth/oauth?provider=google&next=${encodeURIComponent(next)}`}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76A6.6 6.6 0 0 1 12 18.64c-2.86 0-5.29-1.93-6.16-4.53H2.17v2.84A11 11 0 0 0 12 23Z"/>
                  <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.17a11 11 0 0 0 0 9.9Z"/>
                  <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.83 6.05l3.67 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/>
                </svg>
                Continue with Google
              </a>
              <div className="studio-account-divider"><span>Email sign-in</span></div>
              <NativeActionForm className="studio-account-form" action="/auth/signin">
                <input type="hidden" name="next" value={next} />
                <input type="hidden" name="statusNext" value={statusNext} />
                <label htmlFor="login-email">Email address</label>
                <input id="login-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" aria-describedby="login-email-hint" />
                <small id="login-email-hint">We’ll email you a secure sign-in link. No password needed.</small>
                <ActionSubmitButton
                  className="primary-button studio-account-submit"
                  label="Send sign-in link"
                  pendingLabel="Sending secure link…"
                />
              </NativeActionForm>
            </>
          ) : (
            <div className="login-disabled">
              <strong>Sign-in is temporarily unavailable.</strong>
              <p>The public site is available. Please try opening the protected studio again shortly.</p>
            </div>
          )}
        </div>

        <div className="login-supporting">
          <StudioSky />
          <div className="login-benefits">
            <span><RoleForgeIcon name="lock" size={16} /> Protected studio</span>
            <span><RoleForgeIcon name="doc" size={16} /> Saved projects</span>
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
