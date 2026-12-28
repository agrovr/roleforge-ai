import type { ReactNode } from "react";
import { privateMetadata } from "../lib/publicMetadata";

import "../login/login.css";
import "./studio.css";
import "./gateway.css";
import "./upgrade.css";
import "./review.css";
import "./ink.css";

export const metadata = privateMetadata;

export default function StudioLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
