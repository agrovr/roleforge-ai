import { HelpHubHeader } from "../components/HelpHubHeader";
import { SiteFooter } from "../components/SiteFooter";
import "./guides.css";

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return <div className="page-shell">
    <HelpHubHeader active="guides" />
    <main id="help-hub-main" className="rf-guides">{children}</main>
    <SiteFooter active="/guides" variant="compact" />
  </div>;
}
