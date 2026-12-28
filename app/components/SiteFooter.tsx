import Link from "next/link";
import { Brand } from "./Brand";
import { RoleForgeIcon } from "./RoleForgeIcons";

const footerColumns = [
  { title: "Product", links: [["Resume studio", "/app"], ["Templates", "/templates"], ["Resume guides", "/guides"], ["Features", "/?view=site#features"], ["Pricing", "/pricing"]] },
  { title: "Account", links: [["Sign in", "/login?next=%2Fapp"], ["Settings", "/settings"], ["Saved projects", "/settings#projects"], ["Billing", "/settings#billing"]] },
  { title: "Support", links: [["Help", "/help"], ["Support", "/support"], ["Status", "/status"], ["Updates", "/updates"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
] as const;

export function SiteFooter({ active = "", variant = "rich", signedIn = false }: { active?: string; variant?: "rich" | "compact"; signedIn?: boolean }) {
  return (
    <footer className={`site-footer${variant === "compact" ? " site-footer-compact" : ""}`}>
      <div className="site-footer-inner">
        <div className="site-footer-grid">
          {variant === "rich" && <div className="site-footer-brand">
            <Brand href="/" label="RoleForge AI home" />
            <p>Tailor a resume, review each change and keep your applications together.</p>
            <div className="site-safeguards">
              <span><RoleForgeIcon name="lock" size={13} /> Protected studio</span>
              <span><RoleForgeIcon name="download" size={13} /> Account exports</span>
              <span><RoleForgeIcon name="layers" size={13} /> Premium DOCX/TXT</span>
            </div>
          </div>}
          {footerColumns.map(({ title, links }) => (
            <nav key={title} aria-label={`${title} links`}>
              <h3>{title}</h3>
              {links.map(([label, href]) => {
                if (signedIn && label === "Sign in") return null;
                const destination = signedIn && label === "Saved projects" ? "/home" : href;
                return <Link key={href} prefetch={false} href={destination} aria-current={destination === active ? "page" : undefined}>{label}</Link>;
              })}
            </nav>
          ))}
        </div>
        <div className="site-footer-meta">
          <span>&copy; {Math.max(2027, new Date().getFullYear())} RoleForge AI. All rights reserved.</span>
          <a href="mailto:support@roleforge.fyi">support@roleforge.fyi</a>
        </div>
      </div>
    </footer>
  );
}
