import type { ReactNode } from "react";
import { publicMetadata } from "../lib/publicMetadata";

import "./templates.css";
import "./upgrade.css";

export const metadata = publicMetadata({
  title: "Resume Templates",
  description: "Compare resume layouts for technical, creative, leadership and early career roles. Preview a format before opening it in RoleForge Studio.",
  alternates: { canonical: "/templates" },
});

export default function TemplatesLayout({ children }: { children: ReactNode }) {
  return children;
}
