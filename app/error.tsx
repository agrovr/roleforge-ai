"use client";

import Link from "next/link";
import { Brand } from "./components/Brand";
import "./components/route-loading.css";

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <main className="route-wait">
      <div className="wait-brand"><Brand /></div>
      <section className="wait-copy route-retry" role="alert">
        <h1>We couldn’t open this page</h1>
        <p>Check your connection and try again. If the problem continues, check the service status.</p>
        <button type="button" onClick={reset}>Try again</button>
        <Link href="/status">Service status</Link>
      </section>
    </main>
  );
}
