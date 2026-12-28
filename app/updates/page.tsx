import { PaperScene } from "../components/PaperScene";
import { PublicInfoHeader } from "../components/PublicInfoHeader";
import { SiteFooter } from "../components/SiteFooter";
import "../public-info.css";
import { publicMetadata } from "../lib/publicMetadata";
import Link from "next/link";

import { RoleForgeIcon, type RoleForgeIconName } from "../components/RoleForgeIcons";

export const metadata = publicMetadata({
  title: "Product Updates",
  description: "Material RoleForge AI product updates for account controls, saved projects, exports, billing, support, and public guidance.",
  alternates: {
    canonical: "/updates",
  },
});

type UpdateItem = {
  slug: string;
  title: string;
  date: string;
  eyebrow: string;
  icon: RoleForgeIconName;
  summary: string;
  details: readonly string[];
  actionHref: string;
  actionLabel: string;
};

const updatePrinciples = [
  "Material changes only",
  "Grouped by product area",
  "Published after behavior ships",
] as const;

const updateSignals = [
  {
    label: "Cadence",
    value: "Material notes",
    detail: "Grouped updates instead of a noisy daily feed.",
    icon: "sparkle" as const,
  },
  {
    label: "Scope",
    value: "Shipped behavior",
    detail: "Only account, workflow, export, billing, and support changes that are live.",
    icon: "check" as const,
  },
  {
    label: "Live state",
    value: "Status + Settings",
    detail: "Operational health stays on Status; account state stays in Settings.",
    icon: "scan" as const,
  },
] as const;

const updates: readonly UpdateItem[] = [
  {
    slug: "studio-review",
    title: "Review each change and check the final PDF",
    date: "December 2026",
    eyebrow: "Studio",
    icon: "edit",
    summary: "Compare the original and suggested wording, keep a line or rewrite it, then check the exact pages you’ll download.",
    details: [
      "Undo or redo edits as you work. Restore a saved run from History on the same browser to pick up your local review.",
      "Use Reader for a distraction-free read. Review PDF shows the exported layout, including page breaks.",
    ],
    actionHref: "/app",
    actionLabel: "Open Studio",
  },
  {
    slug: "account",
    title: "Account workspace, support history, and preferences",
    date: "June 2026",
    eyebrow: "Account",
    icon: "mail",
    summary: "Settings is now the account home for profile details, preferences, saved work, support references, and privacy controls.",
    details: [
      "Communication preferences are account-backed and included in account exports.",
      "Support requests now keep a visible RF reference in Support and Settings history.",
    ],
    actionHref: "/settings",
    actionLabel: "Open settings",
  },
  {
    slug: "billing",
    title: "Premium billing and export access are clearer",
    date: "June 2026",
    eyebrow: "Billing",
    icon: "layers",
    summary: "Free PDF export and Premium DOCX/TXT access are separated across Studio, Settings, and saved project downloads.",
    details: [
      "Checkout and billing management use Stripe-hosted flows.",
      "Restored projects respect the current plan instead of exposing stale Premium-only links.",
    ],
    actionHref: "/settings#billing",
    actionLabel: "Open billing",
  },
  {
    slug: "projects",
    title: "Saved project recovery is easier to scan",
    date: "June 2026",
    eyebrow: "Projects",
    icon: "settings",
    summary: "Signed-in runs can be restored, renamed, staged, exported, and removed from a more organized project view.",
    details: [
      "Project rows group restore, stage, export, and delete actions more predictably.",
      "Eligible browser-history runs can be saved into the signed-in account.",
    ],
    actionHref: "/settings#projects",
    actionLabel: "Open projects",
  },
  {
    slug: "guidance",
    title: "Templates and public guidance were consolidated",
    date: "June 2026",
    eyebrow: "Guidance",
    icon: "scan",
    summary: "The public pages now route common questions to Help, Status, Support, Settings, Privacy, Terms, and Updates.",
    details: [
      "Help includes searchable answers and short issue routing.",
      "Templates make the selected resume direction visible before Studio.",
    ],
    actionHref: "/help",
    actionLabel: "Open help",
  },
];

export default function UpdatesPage() {
  const releaseAreas = updates.map((item) => item.eyebrow).join(" / ");

  return (
    <div className="public-info-page">
<PublicInfoHeader active="updates" />
<main className="legal-shell updates-shell" id="public-info-main">


      <section className="legal-hero updates-hero" aria-labelledby="updates-title">
        <div>
          <div className="eyebrow">Product updates</div>
          <h1 id="updates-title" className="display">RoleForge product notes.</h1>
          <p>
            Short release notes for shipped account, workflow, export, billing, and support improvements.
          </p>
        </div>
        <PaperScene scene="updates" />
      </section>

      <section className="updates-ledger" aria-label="Product release history">
        <div className="updates-ledger-head">
          <span className="eyebrow">Release history</span>
          <strong>{updates.length} shipped product notes</strong>
          <p>{releaseAreas}</p>
        </div>
        <ol>
          {updates.map((item, index) => (
            <li key={item.slug}>
              <a href={`#${item.slug}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{item.eyebrow}</strong>
                <small>{item.title}</small>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="updates-timeline" aria-label="Recent product updates">
        {updates.map((item) => (
          <article className="updates-card" id={item.slug} key={item.title}>
            <div className="updates-card-copy">
              <div className="updates-card-meta">
                <div className="updates-card-icon" aria-hidden="true">
                  <RoleForgeIcon name={item.icon} size={18} />
                </div>
                <span>{item.eyebrow}</span>
                <time>{item.date}</time>
              </div>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
              <div className="updates-card-actions">
                <Link className="btn btn-soft btn-sm" href={item.actionHref}>
                  {item.actionLabel} <RoleForgeIcon name="arrow" size={13} />
                </Link>
              </div>
            </div>
            <ul>
              {item.details.map((detail) => (
                <li key={detail}><RoleForgeIcon name="check" size={13} />{detail}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <details className="publishing-notes">
        <summary>About these notes</summary>
      <section className="updates-overview" aria-label="Updates publishing standard">
        <div>
          <span className="eyebrow">Release notes</span>
          <strong>Useful signal, not a patch-by-patch feed.</strong>
        </div>
        <p>
          Updates stay grouped around product behavior. Operational availability belongs on Status, and account-specific state belongs in Settings.
        </p>
      </section>

      <section className="updates-signal-grid" aria-label="Updates reading guide">
        {updateSignals.map((signal) => (
          <article className="updates-signal-card" key={signal.label}>
            <span aria-hidden="true"><RoleForgeIcon name={signal.icon} size={16} /></span>
            <div>
              <small>{signal.label}</small>
              <strong>{signal.value}</strong>
              <p>{signal.detail}</p>
            </div>
          </article>
        ))}
      </section>

        <div className="legal-hero-card updates-hero-card" aria-label="Updates summary">
          <RoleForgeIcon name="sparkle" size={18} />
          {updatePrinciples.map((principle) => (
            <span key={principle}>{principle}</span>
          ))}
        </div>
      </details>
      <section className="legal-footer-card" aria-label="Updates footer">
        <div>
          <span className="eyebrow">Current state</span>
          <strong>Check service availability or manage your account.</strong>
        </div>
        <div className="legal-footer-actions">
          <Link className="btn btn-soft btn-sm" href="/status">Open status</Link>
          <Link className="btn btn-soft btn-sm" href="/settings">Open settings</Link>
          <Link className="btn btn-soft btn-sm" href="/support">Support</Link>
          <Link className="btn btn-soft btn-sm" href="/help">Help</Link>
        </div>
      </section>
    </main>
<SiteFooter active="/updates" />
</div>
  );
}
