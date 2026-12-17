import type { ReactNode } from "react";
import { Brand } from "./Brand";
import { PaperSwift } from "./PaperSwift";
import "./route-loading.css";

export function RouteLoading({ label, header, target }: { label: string; header?: ReactNode; target?: string }) {
  return (
    <div className="route-wait">
      <div>{header ?? <div className="wait-brand"><Brand /></div>}</div>
      <div id={target} className="wait-copy" role="status">
        <PaperSwift />
        <span>{label}</span>
      </div>
    </div>
  );
}
