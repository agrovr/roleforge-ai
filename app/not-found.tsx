import { PaperSwift } from "./components/PaperSwift";
import { PublicInfoHeader } from "./components/PublicInfoHeader";
import { SiteFooter } from "./components/SiteFooter";
import "./public-info.css";
import Link from "next/link";

import { RoleForgeIcon } from "./components/RoleForgeIcons";

const recoveryLinks = [
  {
    href: "/templates",
    icon: "layers" as const,
    title: "Browse templates",
    detail: "Find a layout for your resume.",
  },
  {
    href: "/status",
    icon: "chart" as const,
    title: "Check status",
    detail: "Check sign-in, exports, and billing.",
  },
  {
    href: "/support",
    icon: "mail" as const,
    title: "Contact support",
    detail: "Get help with your account.",
  },
];

export default function NotFound() {
  return (
    <div className="public-info-page">
      <PublicInfoHeader active="not-found" />
      <main className="not-found-shell" id="public-info-main">


      <section className="not-found-hero" aria-labelledby="not-found-title">
        <div className="not-found-copy">
          <span className="eyebrow">Route not found</span>
          <h1 id="not-found-title" className="display">This page slipped out of the stack.</h1>
          <p>
            The link may have changed or expired. Head home or pick up your resume in the studio.
          </p>
          <div className="not-found-actions">
            <Link className="btn primary-button" href="/">
              Home <RoleForgeIcon name="arrow" size={16} />
            </Link>
            <Link className="btn btn-soft" href="/app">
              Studio <RoleForgeIcon name="file" size={16} />
            </Link>
          </div>
        </div>

        <div className="not-found-docket" aria-hidden="true">
          <span className="not-found-code">404</span>
          <PaperSwift />
        </div>
      </section>

      <section className="not-found-recovery" aria-label="Recovery links">
        {recoveryLinks.map((link) => (
          <Link className="not-found-recovery-card" href={link.href} key={link.href}>
            <span className="not-found-recovery-icon" aria-hidden="true">
              <RoleForgeIcon name={link.icon} size={18} />
            </span>
            <span>
              <strong>{link.title}</strong>
              <small>{link.detail}</small>
            </span>
            <RoleForgeIcon name="arrow" size={16} />
          </Link>
        ))}
      </section>
    </main>
      <SiteFooter active="/not-found" />
    </div>
  );
}
