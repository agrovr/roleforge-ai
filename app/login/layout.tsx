import type { ReactNode } from "react";
import { privateMetadata } from "../lib/publicMetadata";

import "./login.css";
import "./upgrade.css";

export const metadata = privateMetadata;

export default function LoginLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
