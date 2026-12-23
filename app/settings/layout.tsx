import type { ReactNode } from "react";
import { privateMetadata } from "../lib/publicMetadata";

import "./settings.css";
import "./upgrade.css";

import "../account-surfaces.css";

export const metadata = privateMetadata;

export default function SettingsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
