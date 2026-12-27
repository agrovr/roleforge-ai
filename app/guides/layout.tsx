import { HelpHubHeader } from "../components/HelpHubHeader";
import { SiteFooter } from "../components/SiteFooter";
import "../public-pages.css";
import "../help-hub.css";
import "../reading.css";
import "./guides.css";

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return <div className="help-hub-page">
    <HelpHubHeader active="guides" />
    <main id="help-hub-main" className="rf-guides">{children}</main>
    <SiteFooter active="/guides" variant="compact" />
  </div>;
}
