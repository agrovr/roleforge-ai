import { SessionSignal } from "./components/SessionBoundary";
import type { Metadata } from "next";
import { getConfiguredSiteOrigin } from "./lib/siteUrl";
import { Fraunces, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AccountMenuBehavior } from "./components/AccountMenuBehavior";
import { SitePolish } from "./components/SitePolish";
import "./globals.css";
import "./design-tokens.css";
import "./site-chrome.css";
import "./editorial.css";
import "./account-menu.css";

const deploymentCommit = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || process.env.RAILWAY_GIT_COMMIT_SHA?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(getConfiguredSiteOrigin()),
  applicationName: "RoleForge AI",
  title: {
    default: "RoleForge AI",
    template: "%s | RoleForge AI",
  },
  description:
    "AI-assisted resume tailoring for focused applications, with protected saved projects, role targeting, review notes, and clean exports.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "RoleForge AI",
    description:
      "Upload a resume, target a role, review AI-assisted guidance, and export a cleaner draft from a protected workspace.",
    url: "/",
    siteName: "RoleForge AI",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RoleForge AI",
    description:
      "AI-assisted resume tailoring for focused applications, saved projects, and cleaner exports.",
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  robots: {
    index: true,
    follow: true,
  },
  other: deploymentCommit
    ? { "roleforge-deployment-commit": deploymentCommit }
    : undefined,
};

const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz"],
  weight: "variable",
  style: "normal",
  display: "swap",
  variable: "--font-fraunces",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=new URLSearchParams(location.search).get("theme");var s=localStorage.getItem("roleforge-theme");var t=p==="dark"||p==="light"?p:s;if(t!=="dark"&&t!=="light"){t="light"}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`,
          }}
        />
        <SessionSignal />
        <SitePolish />
        {children}
        <AccountMenuBehavior />
        {!process.env.ROLEFORGE_STAGE && <Analytics />}
      </body>
    </html>
  );
}
