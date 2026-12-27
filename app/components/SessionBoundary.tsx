"use client";

import { useEffect } from "react";
import { clearAccountStatusCache } from "../lib/accountStatusClient";

const signal = "roleforge-session-event";

// The signal only asks other tabs to check. Never trust storage to identify a user.
export function SessionSignal() {
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("account")) return;
    try { localStorage.setItem(signal, String(Date.now())); } catch { /* Focus still revalidates. */ }
  }, []);
  return null;
}

export function SessionBoundary({ scope }: { scope?: string }) {
  useEffect(() => {
    if (!scope || scope === "offline") return;
    const body = document.body;
    let pending: AbortController | undefined;
    let retry: number | undefined;
    let changed = false;
    function conceal() {
      body.dataset.sessionCheck = "true";
      body.inert = true;
    }
    function show() {
      delete body.dataset.sessionCheck;
      body.inert = false;
    }
    async function verify() {
      if (changed) return;
      conceal();
      window.clearTimeout(retry);
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const response = await fetch("/api/auth/scope", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (scope !== data.scope) {
          changed = true;
          clearAccountStatusCache();
          location.reload();
          return;
        }
        show();
      } catch {
        if (!controller.signal.aborted) {
          // Retain in-memory edits during outages without displaying the previous account.
          retry = window.setTimeout(verify, 4000);
        }
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === signal) void verify();
    }
    function onVisibility() {
      if (document.hidden) {
        pending?.abort();
        window.clearTimeout(retry);
        conceal();
      } else void verify();
    }
    function onShow(event: PageTransitionEvent) { if (event.persisted) void verify(); }
    try { localStorage.setItem(signal, String(Date.now())); } catch { /* Optional. */ }
    void verify();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("pagehide", conceal);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      pending?.abort();
      window.clearTimeout(retry);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("pagehide", conceal);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!changed) show();
    };
  }, [scope]);
  return null;
}
