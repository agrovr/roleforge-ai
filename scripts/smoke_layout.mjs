#!/usr/bin/env node

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { cookieHeaderFromSession } from "./smoke_frontend.mjs";
import { installBrowserSession } from "./smoke_browser_session.mjs";

const DEFAULT_BASE_URL = "https://roleforge.fyi";
const VIEWPORTS = [390, 640, 768, 900, 1024, 1180, 1366, 1440, 1500, 1712];
const NARROW_DESKTOP_VIEWPORTS = [390, 430];
const PUBLIC_THEMES = ["light", "dark"];
const SHARED_HEADER_PSEUDO_CHECKS = [
  { selector: ".site-header", pseudo: "::after", expectedContent: "none" },
];
const PAGE_CHECKS = [
  {
    path: "/",
    name: "landing",
    scrollStabilityCheck: {
      selectors: ["#studio", "#templates", "#features", "#pricing", "#faq", "#final-cta"],
      maxDocumentHeightDrift: 120,
      maxSectionTopDrift: 90,
      maxSectionHeightDrift: 120,
    },
    anchorClearanceChecks: [
      { anchor: "#final-cta", selector: ".cta-band h2", guard: ".nav", minGap: 18 },
      { anchor: ".cta-band", selector: ".cta-band h2", guard: ".nav", minGap: 18, minWidth: 981 },
    ],
    noOverlapPairs: [
      [".hero-copy", ".hero-stage"],
      [".hero-copy", ".hero-stage .proof-paper"],
      [".cta-band > div:first-child", ".cta-visual"],
    ],
    disjointSelectorGroups: [
      { first: ".hero-copy", second: ".hero-stage .proof-paper" },
      { first: ".steps-track span", second: ".step-icon" },
    ],
    containedSelectors: [
      { container: ".hero", selector: ".hero-stage .proof-paper", tolerance: 8 },
      { container: ".hero-stage", selector: ".proof-toolbar", tolerance: 8 },
      { container: ".dash-demo", selector: ".sample-workbench", tolerance: 2 },
      { container: ".sample-workbench", selector: ".sample-paper", tolerance: 2 },
      { container: ".sample-workbench", selector: ".sample-margin", tolerance: 2 },
      { container: "closest:.cta-visual", selector: ".cta-visual .resume-card", tolerance: 2 },
      { container: ".cta-band", selector: ".cta-visual .resume-card", tolerance: 8 },
      { container: ".cta-band", selector: ".cta-band > div:first-child", tolerance: 4 },
      { container: ".cta-band", selector: ".cta-band h2", tolerance: 4 },
      { container: ".cta-band", selector: ".cta-band .cta-cluster", tolerance: 4 },
      { container: "closest:.faq-item", selector: ".faq-question-text", tolerance: 4 },
      { container: "closest:.faq-item.open", selector: ".faq-item.open .faq-a", tolerance: 4 },
    ],
    maxHeightChecks: [
      { selector: ".cta-band", maxHeight: 720, minWidth: 1181, maxWidth: 1440 },
    ],
    selectors: [
      ".nav",
      ".hero",
      ".hero-copy",
      ".hero-stage",
      ".steps",
      ".dash-demo-deferred",
      ".pricing-grid",
      ".faq-grid",
      ".faq-item",
      ".cta-band",
      ".cta-band h2",
      ".cta-band .cta-cluster",
      ".site-footer-inner",
    ],
    textFitSelectors: [
      ".hero .h1",
      ".hero-trust",
      ".hero-sub",
      ".proof-toolbar button",
      ".proof-paper p",
      ".dash-demo-tabs button",
      ".sample-paper",
      ".sample-margin h3",
      ".sample-choices button",
      ".sample-bottom a",
      ".price-card .btn",
      ".faq-question-text",
      ".faq-item.open .faq-a",
      ".cta-band h2",
      ".cta-band p",
      ".cta-band .btn",
    ],
    documentFillChecks: [
    ],
  },
  { path: "/guides", name: "resume guides", selectors: [".rf-guides h1", ".guide-grid a"] },
  { path: "/guides/ats-resume-checklist", name: "ATS guide", selectors: [".rf-guides article", ".guide-example dd"] },
  {
    path: "/templates",
    name: "templates",
    selectors: [".site-header", ".templates-page-hero", ".templates-hero-preview", ".templates-page-actions", ".templates-decision-guide", ".templates-page-grid"],
    textFitSelectors: [
      ".site-header .brand-name",
      ".site-header .btn",
      ".templates-page-hero h1",
      ".templates-page-hero p",
      ".templates-hero-preview-head span",
      ".templates-hero-preview-head strong",
      ".templates-page-actions .primary-button",
      ".templates-page-actions .ghost-button",
      ".templates-decision-head h2",
      ".templates-decision-head p",
      ".templates-filter-option strong",
      ".templates-filter-option small",
      ".templates-filter-summary strong",
      ".templates-filter-summary span",
      ".templates-page-card-copy p",
      ".template-card-actions .btn",
    ],
    containedSelectors: [
      { container: ".templates-page-shell", selector: ".site-header", tolerance: 4 },
      { container: ".site-header", selector: ".site-header .brand", tolerance: 4 },
      { container: ".site-header", selector: ".site-header-navigation", tolerance: 4 },
      { container: ".templates-page-shell", selector: ".templates-page-hero", tolerance: 4 },
      { container: ".templates-page-hero", selector: ".templates-hero-preview", tolerance: 4 },
      { container: ".templates-hero-preview", selector: ".templates-hero-thumb", tolerance: 4 },
      { container: ".templates-hero-thumb", selector: ".templates-hero-thumb .r-doc", tolerance: 4 },
      { container: ".templates-page-shell", selector: ".templates-decision-guide", tolerance: 4 },
      { container: ".templates-page-shell", selector: ".templates-page-grid", tolerance: 4 },
      { container: "closest:.templates-filter-option", selector: ".templates-filter-option strong", tolerance: 4 },
      { container: "closest:.templates-filter-option", selector: ".templates-filter-option small", tolerance: 4 },
      { container: ".templates-decision-guide", selector: ".templates-filter-summary", tolerance: 4 },
      { container: "closest:.template-thumb", selector: ".templates-page-card .template-thumb .r-doc", tolerance: 4 },
    ],
    documentFillChecks: [
      { selector: ".templates-hero-thumb .r-doc", minFill: 0.72, maxFill: 0.95 },
      { selector: ".templates-page-card .r-doc", minFill: 0.72, maxFill: 0.95 },
    ],
  },
  {
    path: "/pricing",
    name: "pricing",
    selectors: [".site-header", ".pricing-hero", ".pricing-interval", ".pricing-plans", ".pricing-comparison table", ".pricing-faq", ".pricing-final-cta"],
    textFitSelectors: [
      ".pricing-hero h1",
      ".pricing-interval button",
      ".pricing-plan-heading span",
      ".pricing-amount strong",
      ".pricing-button",
      ".pricing-comparison td",
      ".pricing-faq summary",
    ],
    containedSelectors: [
      { container: ".pricing-plans", selector: ".pricing-plan", tolerance: 4 },
      { container: ".pricing-comparison", selector: "table", tolerance: 4 },
      { container: "closest:.pricing-plan", selector: ".pricing-plan-heading", tolerance: 4 },
    ],
  },
  {
    path: "/login?next=%2Fapp&account=signin-required",
    name: "login",
    selectors: [".login-nav", ".login-panel", ".login-copy", ".login-card", ".login-supporting", ".studio-oauth-button"],
    textFitSelectors: [
      ".login-copy h1",
      ".login-copy p",
      ".login-benefits span",
      ".login-status",
      ".login-card-head h2",
      ".login-card-head p",
      ".studio-oauth-button",
      ".studio-account-submit",
    ],
    containedSelectors: [
      { container: ".login-shell", selector: ".login-panel", tolerance: 4 },
      { container: ".login-panel", selector: ".login-card", tolerance: 4 },
      { container: ".login-panel", selector: ".login-copy", tolerance: 4 },
      { container: ".login-panel", selector: ".login-supporting", tolerance: 4 },
      { container: "closest:.login-card", selector: ".login-status", tolerance: 4 },
    ],
  },
  {
    path: "/help",
    name: "help",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [".legal-shell", ".site-header", ".legal-hero", ".help-signal-strip", ".help-action-routes", ".help-quick-grid", ".legal-grid", ".legal-card", ".legal-footer-card"],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".legal-hero-card span",
      ".help-signal-card strong",
      ".help-signal-card p",
      ".help-action-head h2",
      ".help-action-head p",
      ".help-action-card strong",
      ".help-action-card p",
      ".help-action-card small",
      ".help-action-buttons .btn",
      ".help-search-intro strong",
      ".help-search-intro small",
      ".help-search-field input",
      ".help-search-meta span",
      ".help-quick-link strong",
      ".help-quick-link small",
      ".legal-card h2",
      ".legal-card p",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".help-signal-strip", tolerance: 4 },
      { container: ".legal-shell", selector: ".help-action-routes", tolerance: 4 },
      { container: ".legal-shell", selector: ".help-search-card", tolerance: 4 },
      { container: ".help-search-card", selector: ".help-search-intro", tolerance: 4 },
      { container: ".help-search-card", selector: ".help-search-field", tolerance: 4 },
      { container: ".help-search-card", selector: ".help-search-meta", tolerance: 4 },
      { container: ".legal-shell", selector: ".help-quick-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-footer-card", tolerance: 4 },
      { container: "closest:.help-action-card", selector: ".help-action-card strong", tolerance: 4 },
      { container: "closest:.help-action-card", selector: ".help-action-card p", tolerance: 4 },
      { container: "closest:.help-action-card", selector: ".help-action-card small", tolerance: 4 },
      { container: "closest:.help-action-card", selector: ".help-action-buttons", tolerance: 4 },
      { container: "closest:.help-quick-link", selector: ".help-quick-link strong", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card h2", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card p", tolerance: 4 },
    ],
  },
  {
    path: "/support",
    name: "support",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [
      ".legal-shell",
      ".site-header",
      ".legal-hero",
      ".support-layout",
      ".support-request-card",
      ".support-packet-card",
      ".support-packet-item",
      ".support-context",
      ".legal-footer-card",
    ],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".legal-hero-card span",
      ".support-request-head strong",
      ".support-request-head p",
      ".support-packet-head strong",
      ".support-packet-head p",
      ".support-packet-item small",
      ".support-packet-item strong",
      ".support-packet-item p",
      ".support-form label span",
      ".support-form input",
      ".support-form select",
      ".support-form textarea",
      ".support-submit",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".support-layout", tolerance: 4 },
      { container: ".support-layout", selector: ".support-request-card", tolerance: 4 },
      { container: "closest:.support-request-card", selector: ".support-request-head strong", tolerance: 4 },
      { container: "closest:.support-context", selector: ".support-packet-card", tolerance: 4 },
      { container: "closest:.support-packet-item", selector: ".support-packet-item strong", tolerance: 4 },
      { container: "closest:.support-packet-item", selector: ".support-packet-item p", tolerance: 4 },
      { container: "closest:.support-request-card", selector: ".support-form input", tolerance: 4 },
      { container: "closest:.support-request-card", selector: ".support-form textarea", tolerance: 4 },
    ],
  },
  {
    path: "/status",
    name: "status",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [".legal-shell", ".site-header", ".legal-hero", ".status-grid", ".status-card", ".status-diagnostics", ".status-incident-card", ".status-diagnostic-card", ".legal-footer-card"],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".legal-hero-card span",
      ".status-card span",
      ".status-card strong",
      ".status-card p",
      ".status-incident-card strong",
      ".status-incident-card p",
      ".status-diagnostic-card span",
      ".status-diagnostic-card strong",
      ".status-diagnostic-card small",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".status-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".status-diagnostics", tolerance: 4 },
      { container: "closest:.status-incident-card", selector: ".status-incident-card strong", tolerance: 4 },
      { container: "closest:.status-incident-card", selector: ".status-incident-card p", tolerance: 4 },
      { container: "closest:.status-diagnostic-card", selector: ".status-diagnostic-card strong", tolerance: 4 },
      { container: "closest:.status-diagnostic-card", selector: ".status-diagnostic-card small", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-footer-card", tolerance: 4 },
      { container: "closest:.status-card", selector: ".status-card strong", tolerance: 4 },
      { container: "closest:.status-card", selector: ".status-card p", tolerance: 4 },
    ],
  },
  {
    path: "/updates",
    name: "updates",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [".legal-shell", ".site-header", ".legal-hero", ".updates-signal-grid", ".updates-signal-card", ".updates-ledger", ".updates-timeline", ".updates-card", ".legal-footer-card"],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".legal-hero-card span",
      ".updates-signal-card small",
      ".updates-signal-card strong",
      ".updates-signal-card p",
      ".updates-ledger-head strong",
      ".updates-ledger-head p",
      ".updates-ledger a strong",
      ".updates-ledger a small",
      ".updates-card-meta time",
      ".updates-card-meta span",
      ".updates-card h2",
      ".updates-card p",
      ".updates-card li",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".updates-signal-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".updates-ledger", tolerance: 4 },
      { container: ".legal-shell", selector: ".updates-timeline", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-footer-card", tolerance: 4 },
      { container: "closest:.updates-card", selector: ".updates-card h2", tolerance: 4 },
      { container: "closest:.updates-card", selector: ".updates-card p", tolerance: 4 },
      { container: "closest:.updates-card", selector: ".updates-card li", tolerance: 4 },
    ],
  },
  {
    path: "/privacy",
    name: "privacy",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [".legal-shell", ".site-header", ".legal-hero", ".policy-account", ".legal-index", ".legal-grid", ".legal-card", ".legal-footer-card"],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".policy-account",
      ".legal-hero-card span",
      ".legal-index-head strong",
      ".legal-index-head small",
      ".legal-index a strong",
      ".legal-card h2",
      ".legal-card p",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-index", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-footer-card", tolerance: 4 },
      { container: "closest:.legal-index", selector: ".legal-index a strong", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card h2", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card p", tolerance: 4 },
    ],
  },
  {
    path: "/terms",
    name: "terms",
    pseudoContentChecks: SHARED_HEADER_PSEUDO_CHECKS,
    selectors: [".legal-shell", ".site-header", ".legal-hero", ".policy-account", ".legal-index", ".legal-grid", ".legal-card", ".legal-footer-card"],
    textFitSelectors: [
      ".legal-hero h1",
      ".legal-hero p",
      ".policy-account",
      ".legal-hero-card span",
      ".legal-index-head strong",
      ".legal-index-head small",
      ".legal-index a strong",
      ".legal-card h2",
      ".legal-card p",
      ".legal-footer-card strong",
      ".legal-footer-actions .btn",
    ],
    containedSelectors: [
      { container: ".legal-shell", selector: ".legal-hero", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-index", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-grid", tolerance: 4 },
      { container: ".legal-shell", selector: ".legal-footer-card", tolerance: 4 },
      { container: "closest:.legal-index", selector: ".legal-index a strong", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card h2", tolerance: 4 },
      { container: "closest:.legal-card", selector: ".legal-card p", tolerance: 4 },
    ],
  },
  {
    path: "/missing-layout-smoke",
    name: "not-found",
    selectors: [".not-found-shell", ".site-header", ".not-found-hero", ".not-found-docket", ".not-found-docket .paper-swift", ".not-found-recovery", ".not-found-recovery-card"],
    textFitSelectors: [
      ".not-found-copy h1",
      ".not-found-copy p",
      ".not-found-actions .btn",
      ".not-found-code",
      ".not-found-recovery-card strong",
      ".not-found-recovery-card small",
    ],
    containedSelectors: [
      { container: ".not-found-shell", selector: ".not-found-hero", tolerance: 4 },
      { container: ".not-found-shell", selector: ".not-found-recovery", tolerance: 4 },
      { container: ".not-found-docket", selector: ".not-found-code", tolerance: 4 },
      { container: "closest:.not-found-recovery-card", selector: ".not-found-recovery-card strong", tolerance: 4 },
      { container: "closest:.not-found-recovery-card", selector: ".not-found-recovery-card small", tolerance: 4 },
    ],
  },
  {
    path: "/home",
    name: "signed-in projects",
    requiresAuth: true,
    selectors: [".home-page", ".home-section-heading", ".home-filters, .home-empty", ".project-summary select, .home-empty a"],
  },
  {
    path: "/app",
    name: "signed-in studio",
    requiresAuth: true,
    noOverlapPairs: [
      [".rf-studio-rail", ".rf-studio-main"],
    ],
    selectors: [
      ".rf-studio-page",
      ".rf-studio-topbar",
      ".rf-studio-layout",
      ".review-landscape h1",
      ".desk-options > summary",
      ".rf-review-nav",
      ".rf-studio-main",
      ".rf-studio-hero",
      ".studio-hero-actions",
      ".export-format-strip",
      ".export-readiness-panel",
      ".export-readiness-item",
      ".rf-workflow-panel",
      ".rf-intake-grid",
      ".rf-live-card",
      ".studio-tabs-mini",
      ".rf-preview-wrap",
    ],
    textFitSelectors: [
      ".rf-studio-topbar .primary-button",
      ".rf-studio-topbar .ghost-button",
      ".rf-studio-rail .rail-item",
      ".rf-rail-upgrade .primary-button",
      ".review-landscape h1",
      ".desk-tabs button",
      ".desk-actions button",
      ".rf-studio-hero h2",
      ".studio-hero-actions .primary-button",
      ".studio-hero-actions .ghost-button",
      ".studio-run-next-action strong",
      ".studio-run-next-action small",
      ".export-format-chip",
      ".export-format-chip small",
      ".export-readiness-copy span",
      ".export-readiness-copy strong",
      ".export-readiness-copy small",
      ".export-readiness-action",
      ".studio-tabs-mini button",
      ".preview-tab-state",
      ".rf-preview-status span",
      ".suggestion-review-status",
      ".suggestion-actions button",
      ".generated-list summary",
      ".rf-intake-card-header",
      ".rf-file-drop strong",
      ".history-actions .ghost-button",
      ".history-export-actions .btn",
    ],
    containedSelectors: [
      { container: "closest:.rf-studio-stat", selector: ".rf-studio-stat-row", tolerance: 4 },
      { container: "closest:.rf-studio-stat", selector: ".rf-studio-stat p", tolerance: 4 },
      { container: "closest:.studio-run-next-action", selector: ".studio-run-next-action strong", tolerance: 4 },
      { container: "closest:.studio-run-next-action", selector: ".studio-run-next-action small", tolerance: 4 },
      { container: "closest:.export-readiness-item", selector: ".export-readiness-copy span", tolerance: 4 },
      { container: "closest:.export-readiness-item", selector: ".export-readiness-copy strong", tolerance: 4 },
      { container: "closest:.export-readiness-item", selector: ".export-readiness-copy small", tolerance: 4 },
      { container: "closest:.rf-intake-card", selector: ".rf-file-drop", tolerance: 4 },
      { container: "closest:.rf-preview-wrap", selector: ".rf-preview-status", tolerance: 4 },
    ],
  },
  {
    path: "/settings",
    name: "signed-in settings",
    requiresAuth: true,
    noOverlapPairs: [
      [".settings-page-nav", ".settings-page-main"],
    ],
    selectors: [
      ".settings-page-shell",
      ".site-header",
      ".settings-page-layout",
      ".settings-page-nav",
      ".settings-page-main",
      ".settings-account-health",
      ".settings-section",
      ".settings-metric-row",
      ".settings-export-list",
      ".settings-billing-head",
      ".settings-plan-info",
      ".settings-plan-info-item",
    ],
    textFitSelectors: [
      ".settings-page-actions .btn",
      ".settings-page-nav a",
      ".settings-status-pill",
      ".settings-plan-includes span",
      ".settings-profile-row span",
      ".settings-metric strong",
      ".settings-metric span",
      ".settings-project-pipeline-item span",
      ".settings-project-pipeline-item strong",
      ".settings-project-pipeline-item small",
      ".settings-project-item strong",
      ".settings-project-item span",
      ".settings-project-item small",
      ".settings-project-operations a",
      ".settings-project-operations span",
      ".settings-project-stage-controls button",
      ".settings-project-kit-head span",
      ".settings-project-kit-head small",
      ".settings-project-kit-item",
      ".settings-profile-actions .primary-button",
      ".settings-profile-actions .ghost-button",
      ".settings-export-item span",
      ".settings-export-item small",
      ".settings-export-actions .btn",
      ".settings-billing-head .ghost-button",
      ".settings-plan-active-card .settings-inline-link",
      ".settings-account-health-head h2",
      ".settings-account-health-head p",
      ".settings-plan-info-item span",
      ".settings-plan-info-item strong",
      ".settings-plan-info-item small",
      ".settings-section-copy h2",
    ],
    containedSelectors: [
      { container: "closest:.settings-metric", selector: ".settings-metric strong", tolerance: 4 },
      { container: "closest:.settings-metric", selector: ".settings-metric span", tolerance: 4 },
      { container: "closest:.settings-project-pipeline-item", selector: ".settings-project-pipeline-item span", tolerance: 4 },
      { container: "closest:.settings-project-pipeline-item", selector: ".settings-project-pipeline-item strong", tolerance: 4 },
      { container: "closest:.settings-project-pipeline-item", selector: ".settings-project-pipeline-item small", tolerance: 4 },
      { container: "closest:.settings-project-item", selector: ".settings-project-summary", tolerance: 4 },
      { container: "closest:.settings-project-summary", selector: ".settings-project-operations", tolerance: 4 },
      { container: "closest:.settings-project-item", selector: ".settings-project-controls", tolerance: 4 },
      { container: "closest:.settings-project-controls", selector: ".settings-project-stage-controls", tolerance: 4 },
      { container: "closest:.settings-project-controls", selector: ".settings-project-kit", tolerance: 4 },
      { container: "closest:.settings-project-kit", selector: ".settings-project-kit-grid", tolerance: 4 },
      { container: "closest:.settings-project-kit", selector: ".settings-project-kit-item", tolerance: 4 },
      { container: "closest:.settings-price-card", selector: ".settings-price-card .primary-button", tolerance: 4 },
      { container: "closest:.settings-plan-active-card", selector: ".settings-plan-active-card .settings-inline-link", tolerance: 4 },
      { container: "closest:.settings-plan-info-item", selector: ".settings-plan-info-item span", tolerance: 4 },
      { container: "closest:.settings-plan-info-item", selector: ".settings-plan-info-item strong", tolerance: 4 },
      { container: "closest:.settings-plan-info-item", selector: ".settings-plan-info-item small", tolerance: 4 },
    ],
  },
];

function normalizeBaseUrl(value) {
  const raw = (value || DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(raw)) throw new Error(`Invalid base URL: ${raw}`);
  return raw;
}

function pass(message) {
  console.log(`PASS ${message}`);
}

function skip(message) {
  console.log(`SKIP ${message}`);
}

function fail(message) {
  console.error(`FAIL ${message}`);
  process.exitCode = 1;
}

function parseCsv(value, optionName) {
  const items = String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!items.length) throw new Error(`${optionName} requires at least one value`);
  return items;
}

function parseWidthList(value, optionName) {
  return parseCsv(value, optionName).map((item) => {
    const width = Number.parseInt(item, 10);
    if (!Number.isFinite(width) || width < 320 || width > 4000) {
      throw new Error(`${optionName} contains an invalid viewport width: ${item}`);
    }
    return width;
  });
}

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const equalsIndex = arg.indexOf("=");
    const name = equalsIndex >= 0 ? arg.slice(0, equalsIndex) : arg;
    const inlineValue = equalsIndex >= 0 ? arg.slice(equalsIndex + 1) : undefined;

    if (name === "--require-chrome") {
      options.requireChrome = true;
      continue;
    }

    if (name === "--require-signed-in-layout") {
      options.requireSignedInLayout = true;
      continue;
    }

    if (name === "--base-url" || name === "--site-url") {
      const value = inlineValue ?? argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${name} requires a value`);
      options.baseUrl = value;
      if (inlineValue === undefined) index += 1;
      continue;
    }

    if (name === "--chrome-path") {
      const value = inlineValue ?? argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${name} requires a value`);
      options.chromePath = value;
      if (inlineValue === undefined) index += 1;
      continue;
    }

    if (name === "--page" || name === "--pages") {
      const value = inlineValue ?? argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${name} requires a comma-separated page name list`);
      options.pages = parseCsv(value, name).map((page) => page.toLowerCase());
      if (inlineValue === undefined) index += 1;
      continue;
    }

    if (name === "--width" || name === "--widths" || name === "--viewport") {
      const value = inlineValue ?? argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${name} requires a comma-separated viewport width list`);
      options.widths = parseWidthList(value, name);
      if (inlineValue === undefined) index += 1;
      continue;
    }

    if (name === "--narrow-desktop-width" || name === "--narrow-desktop-widths") {
      const value = inlineValue ?? argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${name} requires a comma-separated viewport width list`);
      options.narrowDesktopWidths = parseWidthList(value, name);
      if (inlineValue === undefined) index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}

function chromeCandidates(explicitPath) {
  const windowsCandidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  const pathCandidates = [
    explicitPath,
    process.env.CHROME_PATH,
    process.env.GOOGLE_CHROME_BIN,
    process.env.PUPPETEER_EXECUTABLE_PATH,
  ].filter(Boolean);
  const commandCandidates = [
    "google-chrome",
    "google-chrome-stable",
    "chromium-browser",
    "chromium",
  ];

  return process.platform === "win32"
    ? [...pathCandidates, ...windowsCandidates, ...commandCandidates]
    : [...pathCandidates, ...commandCandidates, ...windowsCandidates];
}

function findChrome(explicitPath) {
  for (const candidate of chromeCandidates(explicitPath)) {
    if (candidate.includes("\\") || candidate.includes("/")) {
      if (existsSync(candidate)) return candidate;
      continue;
    }

    return candidate;
  }

  return "";
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => {
        if (typeof address === "object" && address?.port) resolve(address.port);
        else reject(new Error("Could not reserve a Chrome debug port"));
      });
    });
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readBooleanEnv(name) {
  return ["1", "true", "yes"].includes((process.env[name] || "").trim().toLowerCase());
}

function firstNonEmptyEnv(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

async function signInSmokeAccount() {
  const cookieFromEnv = process.env.ROLEFORGE_SMOKE_COOKIE?.trim();
  if (cookieFromEnv) return { cookie: cookieFromEnv, source: "ROLEFORGE_SMOKE_COOKIE" };

  const supabaseUrl = firstNonEmptyEnv("ROLEFORGE_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL");
  const supabaseKey = firstNonEmptyEnv(
    "ROLEFORGE_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  );
  const email = firstNonEmptyEnv("ROLEFORGE_SMOKE_EMAIL");
  const password = firstNonEmptyEnv("ROLEFORGE_SMOKE_PASSWORD");

  if (!email && !password) return null;
  if (!email || !password) throw new Error("ROLEFORGE_SMOKE_EMAIL and ROLEFORGE_SMOKE_PASSWORD must be configured together");
  if (!supabaseUrl) throw new Error("ROLEFORGE_SUPABASE_URL is required for signed-in layout smoke");
  if (!supabaseKey) throw new Error("ROLEFORGE_SUPABASE_PUBLISHABLE_KEY is required for signed-in layout smoke");

  const authUrl = new URL("/auth/v1/token", supabaseUrl);
  authUrl.searchParams.set("grant_type", "password");
  const response = await fetch(authUrl, {
    method: "POST",
    headers: {
      "User-Agent": "RoleForge rendered layout smoke",
      "Content-Type": "application/json",
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
    },
    body: JSON.stringify({ email, password }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Supabase smoke sign-in failed with ${response.status}: ${text.slice(0, 160)}`);

  return { cookie: cookieHeaderFromSession(supabaseUrl, JSON.parse(text)), source: "ROLEFORGE_SMOKE_EMAIL/ROLEFORGE_SMOKE_PASSWORD" };
}

async function fetchJsonWithRetry(url, attempts = 90) {
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
      lastError = new Error(`${url} returned ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await delay(250);
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError || "no response");
  throw new Error(`Could not fetch ${url} after ${attempts} attempts: ${reason}`);
}

async function openCdpPage(port, baseUrl) {
  const tabs = await fetchJsonWithRetry(`http://127.0.0.1:${port}/json`);
  const page = tabs.find((tab) => tab.type === "page") || tabs.find((tab) => tab.webSocketDebuggerUrl);
  if (!page?.webSocketDebuggerUrl) throw new Error("Chrome did not expose a page websocket");

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };

  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  function send(method, params = {}) {
    const callId = ++id;
    socket.send(JSON.stringify({ id: callId, method, params }));
    return new Promise((resolve) => pending.set(callId, resolve));
  }

  await send("Page.enable");
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Emulation.setScrollbarsHidden", { hidden: true });
  await send("Page.navigate", { url: `${baseUrl}/` });
  await delay(1000);

  return { send, close: () => socket.close() };
}

async function verifySignedInBrowserSession(send, baseUrl) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url: `${baseUrl}/app` });
  await delay(3200);

  const result = await send("Runtime.evaluate", {
    expression: `(() => ({
      pathname: window.location.pathname,
      hasStudioShell: Boolean(document.querySelector(".rf-studio-page")),
      hasPasswordField: Boolean(document.querySelector('input[type="password"]')),
    }))()`,
    returnByValue: true,
  });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "Signed-in browser session preflight failed");
  }

  const probe = result.result.result.value;
  if (!probe?.hasStudioShell) {
    throw new Error(
      `Signed-in browser session did not open protected Studio (path=${probe?.pathname || "unknown"}, passwordField=${Boolean(probe?.hasPasswordField)})`,
    );
  }
}

async function navigateAndWaitForDocument(send, url, settleMs) {
  await send("Page.navigate", { url });
  await delay(settleMs);
  await send("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `new Promise((resolve) => {
      const done = () => resolve(Boolean(document.documentElement));
      if (document.documentElement && document.readyState !== "loading") {
        done();
        return;
      }
      document.addEventListener("DOMContentLoaded", done, { once: true });
      setTimeout(done, 2200);
    })`,
  });
}

async function documentHasSelector(send, selector) {
  const result = await send("Runtime.evaluate", {
    expression: `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
    returnByValue: true,
  });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "Rendered layout shell probe failed");
  }
  return Boolean(result.result.result.value);
}

async function evaluateLayout(send, baseUrl, page, width, options = {}) {
  const themes = page.requiresAuth ? ["account"] : PUBLIC_THEMES;
  const reports = [];
  const viewportMode = options.viewportMode || "responsive";
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: options.mobile ?? width < 700,
  });

  for (const theme of themes) {
    const url = new URL(`${baseUrl}${page.path}`);
    if (theme !== "account") url.searchParams.set("theme", theme);
    const settleMs = page.requiresAuth ? 3200 : 1800;
    if (!options.preserveDocument) await navigateAndWaitForDocument(send, url.toString(), settleMs);
    else await delay(250);

    // Streaming routes can have a complete document while the fallback is still visible.
    for (let attempt = 0; attempt < 60; attempt += 1) {
      if (!(await documentHasSelector(send, ".route-wait"))) break;
      await delay(150);
    }
    if (page.name === "help" || page.name === "updates") {
      // Measure answers and publishing notes in their expanded state.
      await send("Runtime.evaluate", {
        expression: 'document.querySelectorAll(".help-matches details, .publishing-notes").forEach(panel => panel.open = true)',
      });
      await delay(350);
    }

    const authenticatedShell = page.requiresAuth ? page.selectors?.[0] : null;
    if (authenticatedShell && !(await documentHasSelector(send, authenticatedShell))) {
      console.warn(`RETRY ${page.name} width=${width} because ${authenticatedShell} was missing after navigation`);
      await navigateAndWaitForDocument(send, url.toString(), settleMs);
    }

    let scrollStability = null;
    if (page.scrollStabilityCheck) {
      const stabilityResult = await send("Runtime.evaluate", {
        awaitPromise: true,
        returnByValue: true,
        expression: `(async () => {
          const selectors = ${JSON.stringify(page.scrollStabilityCheck.selectors)};
          const waitForFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const snapshot = () => ({
            documentHeight: document.documentElement.scrollHeight,
            sections: Object.fromEntries(selectors.map((selector) => {
              const element = document.querySelector(selector);
              if (!element) return [selector, null];
              const rect = element.getBoundingClientRect();
              return [selector, {
                top: Math.round(rect.top + window.scrollY),
                height: Math.round(rect.height),
              }];
            })),
          });

          document.documentElement.style.scrollBehavior = "auto";
          window.scrollTo(0, 0);
          await waitForFrames();
          const initial = snapshot();

          for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (!element) continue;
            element.scrollIntoView({ block: "center", inline: "nearest" });
            await waitForFrames();
            if (selector === "#studio") {
              const studioDemoDeadline = performance.now() + 8000;
              while (!document.querySelector(".dash-demo") && performance.now() < studioDemoDeadline) {
                await new Promise((resolve) => setTimeout(resolve, 50));
              }
              await waitForFrames();
            }
          }

          window.scrollTo(0, 0);
          await waitForFrames();
          const final = snapshot();
          return { initial, final };
        })()`,
      });
      if (stabilityResult.error) throw new Error(stabilityResult.error.message);
      if (stabilityResult.result.exceptionDetails) {
        throw new Error(stabilityResult.result.exceptionDetails.text || "Landing scroll stability evaluation failed");
      }
      scrollStability = stabilityResult.result.result.value;
    }

    const expression = `(() => {
    document.documentElement.style.scrollBehavior = "auto";
    const selectors = ${JSON.stringify(page.selectors)};
    const textFitSelectors = ${JSON.stringify(page.textFitSelectors || [])};
    const noOverlapPairs = ${JSON.stringify(page.noOverlapPairs || [])};
    const disjointSelectorGroups = ${JSON.stringify(page.disjointSelectorGroups || [])};
    const containedSelectors = ${JSON.stringify(page.containedSelectors || [])};
    const anchorClearanceChecks = ${JSON.stringify(page.anchorClearanceChecks || [])};
    const maxHeightChecks = ${JSON.stringify(page.maxHeightChecks || [])};
    const documentFillChecks = ${JSON.stringify(page.documentFillChecks || [])};
    const pseudoContentChecks = ${JSON.stringify(page.pseudoContentChecks || [])};
    const failures = [];
    const scrollStability = ${JSON.stringify(scrollStability)};
    const scrollStabilityCheck = ${JSON.stringify(page.scrollStabilityCheck || null)};
    const viewportWidth = document.documentElement.clientWidth;
    const overflow = document.documentElement.scrollWidth - viewportWidth;
    const isInsideReachableHorizontalScroller = (element) => {
      let ancestor = element.parentElement;
      while (ancestor && ancestor !== document.body) {
        const ancestorStyle = getComputedStyle(ancestor);
        const scrollsInline = ["auto", "scroll", "overlay"].includes(ancestorStyle.overflowX);
        const hasInlineOverflow = ancestor.scrollWidth - ancestor.clientWidth > 3;
        if (scrollsInline && hasInlineOverflow) {
          const ancestorRect = ancestor.getBoundingClientRect();
          return ancestorRect.right > 0 && ancestorRect.left < window.innerWidth;
        }
        ancestor = ancestor.parentElement;
      }
      return false;
    };

    if (scrollStability && scrollStabilityCheck) {
      const documentHeightDrift = Math.abs(scrollStability.final.documentHeight - scrollStability.initial.documentHeight);
      if (documentHeightDrift > Number(scrollStabilityCheck.maxDocumentHeightDrift || 0)) {
        failures.push({
          selector: "document",
          reason: "scroll-height-drift",
          initialHeight: scrollStability.initial.documentHeight,
          finalHeight: scrollStability.final.documentHeight,
          drift: documentHeightDrift,
          maxDrift: Number(scrollStabilityCheck.maxDocumentHeightDrift || 0),
        });
      }

      for (const selector of scrollStabilityCheck.selectors) {
        const initialSection = scrollStability.initial.sections[selector];
        const finalSection = scrollStability.final.sections[selector];
        if (!initialSection || !finalSection) continue;
        const topDrift = Math.abs(finalSection.top - initialSection.top);
        const heightDrift = Math.abs(finalSection.height - initialSection.height);
        if (topDrift > Number(scrollStabilityCheck.maxSectionTopDrift || 0)) {
          failures.push({
            selector,
            reason: "section-position-drift",
            initialTop: initialSection.top,
            finalTop: finalSection.top,
            initialHeight: initialSection.height,
            finalHeight: finalSection.height,
            drift: topDrift,
            maxDrift: Number(scrollStabilityCheck.maxSectionTopDrift || 0),
          });
        }
        if (heightDrift > Number(scrollStabilityCheck.maxSectionHeightDrift || 0)) {
          failures.push({
            selector,
            reason: "section-height-drift",
            initialHeight: initialSection.height,
            finalHeight: finalSection.height,
            drift: heightDrift,
            maxDrift: Number(scrollStabilityCheck.maxSectionHeightDrift || 0),
          });
        }
      }
    }

    for (const selector of selectors) {
      const elements = Array.from(document.querySelectorAll(selector));
      if (!elements.length) {
        failures.push({ selector, reason: "missing" });
        continue;
      }

      elements.forEach((element, index) => {
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          failures.push({ selector, index, reason: "empty", width: rect.width, height: rect.height });
          return;
        }

        if ((rect.left < -1 || rect.right > window.innerWidth + 1) && !isInsideReachableHorizontalScroller(element)) {
          failures.push({
            selector,
            index,
            reason: "viewport-overflow",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            viewport: window.innerWidth,
            text: element.textContent.trim().slice(0, 80),
          });
        }
      });
    }

    for (const rule of pseudoContentChecks) {
      const element = document.querySelector(rule.selector);
      if (!element) {
        failures.push({ selector: rule.selector, reason: "pseudo-content-missing" });
        continue;
      }

      const pseudo = rule.pseudo || "::after";
      const content = window.getComputedStyle(element, pseudo).content;
      if (content !== rule.expectedContent) {
        failures.push({
          selector: rule.selector + pseudo,
          reason: "unexpected-pseudo-content",
          content,
          expectedContent: rule.expectedContent,
        });
      }
    }

    for (const element of document.querySelectorAll('[data-polish-reveal="true"]')) {
      const opacity = Number.parseFloat(getComputedStyle(element).opacity);
      if (Number.isFinite(opacity) && opacity < 0.1) {
        failures.push({
          selector: element.className || element.tagName.toLowerCase(),
          reason: "polish-reveal-hidden",
          opacity,
        });
      }
    }

    // A restored document can fit its box while still being illegible in dark mode.
    const paper = document.querySelector("#preview-panel .rf-resume-paper");
    if (paper) {
      const luminance = (rgb) => {
        const channels = rgb.match(/[0-9.]+/g).slice(0, 3).map(value => {
          const c = Number(value) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      };
      const background = luminance(getComputedStyle(paper).backgroundColor);
      for (const line of paper.querySelectorAll("h3, h4, p, li")) {
        if (!line.getClientRects().length) continue;
        const ink = luminance(getComputedStyle(line).color);
        const ratio = (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
        if (ratio < 4.5) {
          failures.push({ selector: ".rf-resume-paper " + line.localName, reason: "low-document-contrast", ratio });
          break;
        }
      }
    }
    const counter = document.querySelector(".suggestion-review-status");
    if (counter && counter.offsetHeight > 2 * parseFloat(getComputedStyle(counter).lineHeight) + 2) {
      failures.push({ selector: ".suggestion-review-status", reason: "review-count-wrapped" });
    }

    for (const selector of textFitSelectors) {
      const elements = Array.from(document.querySelectorAll(selector));
      elements.forEach((element, index) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        if (rect.width <= 0 || rect.height <= 0 || style.display === "none" || style.visibility === "hidden") return;

        const inlineOverflow = element.scrollWidth - element.clientWidth;
        const blockOverflow = element.scrollHeight - element.clientHeight;
        const clipped = style.overflow === "hidden" || style.overflowX === "hidden" || style.overflowY === "hidden";
        if (inlineOverflow > 3 || (clipped && blockOverflow > 3)) {
          failures.push({
            selector,
            index,
            reason: "text-clipped",
            inlineOverflow: Math.round(inlineOverflow),
            blockOverflow: Math.round(blockOverflow),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            text: element.textContent.trim().replace(/\\s+/g, " ").slice(0, 80),
          });
        }

        if ((rect.left < -1 || rect.right > window.innerWidth + 1) && !isInsideReachableHorizontalScroller(element)) {
          failures.push({
            selector,
            index,
            reason: "text-viewport-clipped",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            viewport: window.innerWidth,
            text: element.textContent.trim().replace(/\\s+/g, " ").slice(0, 80),
          });
        }
      });
    }

    for (const [leftSelector, rightSelector] of noOverlapPairs) {
      const left = document.querySelector(leftSelector);
      const right = document.querySelector(rightSelector);
      if (!left || !right) continue;

      const leftRect = left.getBoundingClientRect();
      const rightRect = right.getBoundingClientRect();
      const visible = leftRect.width > 0 && leftRect.height > 0 && rightRect.width > 0 && rightRect.height > 0;
      const verticalOverlap = Math.max(0, Math.min(leftRect.bottom, rightRect.bottom) - Math.max(leftRect.top, rightRect.top));
      const horizontalOverlap = Math.max(0, Math.min(leftRect.right, rightRect.right) - Math.max(leftRect.left, rightRect.left));
      if (visible && verticalOverlap > 20 && horizontalOverlap > 2) {
        failures.push({
          selector: leftSelector + " / " + rightSelector,
          reason: "overlap",
          horizontalOverlap: Math.round(horizontalOverlap),
          verticalOverlap: Math.round(verticalOverlap),
          leftRight: Math.round(leftRect.right),
          rightLeft: Math.round(rightRect.left),
        });
      }
    }

    for (const rule of disjointSelectorGroups) {
      const firstElements = Array.from(document.querySelectorAll(rule.first));
      const secondElements = Array.from(document.querySelectorAll(rule.second));
      for (const [firstIndex, first] of firstElements.entries()) {
        const firstRect = first.getBoundingClientRect();
        if (firstRect.width <= 0 || firstRect.height <= 0) continue;
        for (const [secondIndex, second] of secondElements.entries()) {
          const secondRect = second.getBoundingClientRect();
          if (secondRect.width <= 0 || secondRect.height <= 0) continue;
          const verticalOverlap = Math.max(0, Math.min(firstRect.bottom, secondRect.bottom) - Math.max(firstRect.top, secondRect.top));
          const horizontalOverlap = Math.max(0, Math.min(firstRect.right, secondRect.right) - Math.max(firstRect.left, secondRect.left));
          if (verticalOverlap > 0.5 && horizontalOverlap > 0.5) {
            failures.push({
              selector: rule.first + " / " + rule.second,
              reason: "selector-groups-overlap",
              firstIndex,
              secondIndex,
              horizontalOverlap: Number(horizontalOverlap.toFixed(2)),
              verticalOverlap: Number(verticalOverlap.toFixed(2)),
            });
          }
        }
      }
    }

    for (const rule of containedSelectors) {
      const closestSelector = typeof rule.container === "string" && rule.container.startsWith("closest:")
        ? rule.container.slice("closest:".length)
        : "";
      const staticContainer = closestSelector ? null : document.querySelector(rule.container);
      if (!closestSelector && !staticContainer) continue;

      const tolerance = Number(rule.tolerance || 0);
      const elements = Array.from(document.querySelectorAll(rule.selector));
      elements.forEach((element, index) => {
        const container = closestSelector ? element.closest(closestSelector) : staticContainer;
        if (!container) {
          failures.push({
            selector: rule.selector,
            container: rule.container,
            index,
            reason: "container-missing",
            text: element.textContent.trim().replace(/\\s+/g, " ").slice(0, 80),
          });
          return;
        }

        const containerRect = container.getBoundingClientRect();
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const outside =
          rect.left < containerRect.left - tolerance ||
          rect.right > containerRect.right + tolerance ||
          rect.top < containerRect.top - tolerance ||
          rect.bottom > containerRect.bottom + tolerance;
        if (outside) {
          failures.push({
            selector: rule.selector,
            container: rule.container,
            index,
            reason: "contained-overflow",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            containerLeft: Math.round(containerRect.left),
            containerRight: Math.round(containerRect.right),
            containerTop: Math.round(containerRect.top),
            containerBottom: Math.round(containerRect.bottom),
          });
        }
      });
    }

    for (const rule of anchorClearanceChecks) {
      if (rule.minWidth && window.innerWidth < Number(rule.minWidth)) continue;
      if (rule.maxWidth && window.innerWidth > Number(rule.maxWidth)) continue;
      const anchor = document.querySelector(rule.anchor);
      const target = document.querySelector(rule.selector);
      const guard = document.querySelector(rule.guard || ".nav");
      if (!anchor || !target || !guard) {
        failures.push({
          selector: rule.selector,
          anchor: rule.anchor,
          reason: "anchor-clearance-missing",
          anchorFound: Boolean(anchor),
          targetFound: Boolean(target),
          guardFound: Boolean(guard),
        });
        continue;
      }

      anchor.scrollIntoView({ block: "start", inline: "nearest" });
      const targetRect = target.getBoundingClientRect();
      const guardRect = guard.getBoundingClientRect();
      const anchorRect = anchor.getBoundingClientRect();
      const anchorStyle = window.getComputedStyle(anchor);
      const minGap = Number(rule.minGap || 0);
      const requiredTop = guardRect.bottom + minGap;
      if (targetRect.top < requiredTop) {
        failures.push({
          selector: rule.selector,
          anchor: rule.anchor,
          reason: "anchor-covered-by-sticky-guard",
          top: Math.round(targetRect.top),
          requiredTop: Math.round(requiredTop),
          guardBottom: Math.round(guardRect.bottom),
          anchorTop: Math.round(anchorRect.top),
          anchorWidth: Math.round(anchorRect.width),
          anchorPaddingTop: anchorStyle.paddingTop,
          anchorPaddingBlockStart: anchorStyle.paddingBlockStart,
          minGap,
          text: target.textContent.trim().replace(/\\s+/g, " ").slice(0, 80),
        });
      }
    }

    for (const rule of maxHeightChecks) {
      if (rule.minWidth && window.innerWidth < Number(rule.minWidth)) continue;
      if (rule.maxWidth && window.innerWidth > Number(rule.maxWidth)) continue;
      const element = document.querySelector(rule.selector);
      if (!element) {
        failures.push({ selector: rule.selector, reason: "max-height-missing" });
        continue;
      }

      const rect = element.getBoundingClientRect();
      const maxHeight = Number(rule.maxHeight || 0);
      if (rect.height > maxHeight) {
        failures.push({
          selector: rule.selector,
          reason: "too-tall-at-desktop-zoom",
          height: Math.round(rect.height),
          maxHeight,
          viewport: window.innerWidth,
        });
      }
    }

    for (const rule of documentFillChecks) {
      const elements = Array.from(document.querySelectorAll(rule.selector));
      if (!elements.length) {
        failures.push({ selector: rule.selector, reason: "document-fill-missing" });
        continue;
      }

      elements.forEach((element, index) => {
        const lastSection = element.querySelector(rule.lastSelector || ".r-section:last-child");
        if (!lastSection) {
          failures.push({ selector: rule.selector, index, reason: "document-last-section-missing" });
          return;
        }

        const rect = element.getBoundingClientRect();
        const lastRect = lastSection.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const blockOverflow = element.scrollHeight - element.clientHeight;
        const fill = (lastRect.bottom - rect.top) / rect.height;
        if (blockOverflow > 3) {
          failures.push({
            selector: rule.selector,
            index,
            reason: "document-content-clipped",
            blockOverflow: Math.round(blockOverflow),
          });
        }
        if (fill < Number(rule.minFill || 0)) {
          failures.push({
            selector: rule.selector,
            index,
            reason: "document-under-filled",
            fill: Number(fill.toFixed(3)),
            minFill: Number(rule.minFill || 0),
          });
        }
        if (fill > Number(rule.maxFill || 1)) {
          failures.push({
            selector: rule.selector,
            index,
            reason: "document-over-filled",
            fill: Number(fill.toFixed(3)),
            maxFill: Number(rule.maxFill || 1),
          });
        }
      });
    }

    return JSON.stringify({
      page: ${JSON.stringify(page.name)},
      theme: ${JSON.stringify(theme)},
      viewportMode: ${JSON.stringify(viewportMode)},
      width: window.innerWidth,
      overflow,
      failures,
    });
  })()`;

    const result = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (result.error) throw new Error(result.error.message);
    if (result.result.exceptionDetails) {
      throw new Error(
        result.result.exceptionDetails.exception?.description ||
          result.result.exceptionDetails.exception?.value ||
          result.result.exceptionDetails.text ||
          "Rendered layout evaluation failed",
      );
    }
    reports.push(JSON.parse(result.result.result.value));
  }
  return reports;
}

async function verifyStudioKeyboard(send) {
  const read = async (expression) => {
    const response = await send("Runtime.evaluate", { expression, returnByValue: true });
    return response.result?.result?.value;
  };
  const keyPress = async (key, windowsVirtualKeyCode) => {
    for (const type of ["keyDown", "keyUp"]) {
      await send("Input.dispatchKeyEvent", {
        type, key, code: key, windowsVirtualKeyCode,
        text: type === "keyDown" && key === "Enter" ? "\r" : "",
      });
    }
  };
  const trigger = '.rf-studio-top-actions .studio-account-button';
  if (!await read("document.querySelector('" + trigger + "')?.offsetWidth > 0")) {
    throw new Error("Studio account control is not visible");
  }
  await read("document.querySelector('" + trigger + "').focus()");
  await keyPress("Enter", 13);
  await delay(350);
  if (!await read("document.activeElement.matches('#studio-account-popover button')")) {
    throw new Error("Account dialog did not receive keyboard focus");
  }
  if (!await read(`(() => {
    const panel = document.querySelector("#studio-account-popover");
    const style = getComputedStyle(panel);
    return style.backgroundImage === "none" && style.backgroundColor !== "rgba(0, 0, 0, 0)"
      && !panel.querySelector("form[action='/auth/signout'] ~ .studio-account-list")
      && panel.scrollWidth <= panel.clientWidth + 1;
  })()`)) throw new Error("Studio account menu has a layered, duplicated or overflowing layout");
  await keyPress("Escape", 27);
  await delay(250);
  if (!await read("document.activeElement.matches('" + trigger + "') && !document.querySelector('#studio-account-popover')")) {
    throw new Error("Escape did not close the dialog and return focus");
  }
  pass("Studio keyboard opens and dismisses the account dialog with focus restored");
}

async function evaluatePreviewTabs(send, baseUrl, { preserveDocument = false } = {}) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: false,
  });
  if (!preserveDocument) {
    await send("Page.navigate", { url: `${baseUrl}/app` });
    await delay(3200);
  }

  const expression = `(async () => {
    const checks = [
      { mode: "tailored", id: "preview-tab-tailored", labels: ["Draft", "Keywords", "Export"] },
      { mode: "original", id: "preview-tab-original", labels: ["Source", "File", "State"] },
      { mode: "diff", id: "preview-tab-diff", labels: ["Original", "Tailored", "Notes"] },
    ];
    const failures = [];

    for (const check of checks) {
      const button = document.getElementById(check.id);
      if (!button) {
        failures.push({ selector: "#" + check.id, reason: "missing" });
        continue;
      }

      button.click();
      await new Promise((resolve) => setTimeout(resolve, 250));

      const panel = document.getElementById("preview-panel");
      if (!panel) {
        failures.push({ selector: "#preview-panel", reason: "missing" });
        continue;
      }

      if (panel.getAttribute("data-preview-mode") !== check.mode) {
        failures.push({
          selector: "#preview-panel",
          reason: "preview-mode-not-restored",
          expected: check.mode,
          actual: panel.getAttribute("data-preview-mode"),
        });
      }

      if (panel.getAttribute("aria-labelledby") !== check.id) {
        failures.push({
          selector: "#preview-panel",
          reason: "tabpanel-label-mismatch",
          expected: check.id,
          actual: panel.getAttribute("aria-labelledby"),
        });
      }

      if (button.getAttribute("aria-selected") !== "true") {
        failures.push({ selector: "#" + check.id, reason: "tab-not-selected" });
      }

      const info = panel.querySelector(".preview-info");
      if (!info?.open) info?.querySelector("summary")?.click();
      if (!panel.querySelector(".rf-preview-status")?.offsetWidth) {
        failures.push({selector:".preview-info",reason:"hidden-preview-status"});
      }
      const labels = Array.from(panel.querySelectorAll(".rf-preview-status strong"))
        .map((element) => element.textContent.trim())
        .filter(Boolean);
      for (const label of check.labels) {
        if (!labels.includes(label)) {
          failures.push({
            selector: "#preview-panel",
            reason: "status-label-missing",
            mode: check.mode,
            label,
            labels,
          });
        }
      }
    }

    const options = document.querySelector(".desk-options");
    if (!options?.open) options?.querySelector("summary")?.click();
    return JSON.stringify({
      page: "signed-in studio preview tabs",
      theme: "account",
      width: window.innerWidth,
      failures,
    });
  })()`;

  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "Preview tab interaction evaluation failed");
  }
  return [JSON.parse(result.result.result.value)];
}

async function evaluateLandingStudioDemo(send, baseUrl, width = 1280) {
  const mobile = width <= 640;
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height: mobile ? 844 : 1000,
    deviceScaleFactor: 1,
    mobile,
  });
  // Interaction checks run after sign-in, when / opens Projects.
  await send("Page.navigate", { url: `${baseUrl}/?view=site` });
  await delay(2400);

  const expression = `(async () => {
    const failures = [];
    const waitForUpdate = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const studio = document.querySelector("#studio");
    const initialDemo = document.querySelector(".dash-demo");
    const initialDistance = studio
      ? studio.getBoundingClientRect().top - window.innerHeight
      : null;

    if (!studio) {
      failures.push({ selector: "#studio", reason: "studio-section-missing" });
    } else if (initialDemo && initialDistance > 650) {
      failures.push({
        selector: ".dash-demo",
        reason: "studio-demo-loaded-too-early",
        initialDistance,
      });
    }

    if (studio && !initialDemo) {
      const preloadDistance = 450;
      window.scrollBy({
        top: Math.max(0, initialDistance - preloadDistance),
        behavior: "instant",
      });

      const preloadDeadline = performance.now() + 8000;
      while (!document.querySelector(".dash-demo") && performance.now() < preloadDeadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      const distanceAfterPreload = studio.getBoundingClientRect().top - window.innerHeight;
      if (!document.querySelector(".dash-demo")) {
        failures.push({
          selector: ".dash-demo",
          reason: "studio-demo-not-preloaded",
          distanceAfterPreload,
        });
      } else if (distanceAfterPreload < -1) {
        failures.push({
          selector: ".dash-demo",
          reason: "studio-demo-loaded-after-entry",
          distanceAfterPreload,
        });
      }
    }

    studio?.scrollIntoView({ block: "start" });

    const demoDeadline = performance.now() + 8000;
    let demo = document.querySelector(".dash-demo");
    while (!demo && performance.now() < demoDeadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      demo = document.querySelector(".dash-demo");
    }

    if (!demo) {
      return JSON.stringify({
        page: "landing studio demo",
        theme: document.documentElement.dataset.theme || "light",
        viewportMode: "interaction",
        width: window.innerWidth,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        failures: [{ selector: ".dash-demo", reason: "studio-demo-missing" }],
      });
    }

    demo.scrollIntoView({ block: "center" });
    await waitForUpdate();

    const findButton = (selector, label) => Array.from(document.querySelectorAll(selector))
      .find((button) => button.textContent.replace(/\\s+/g, " ").trim().includes(label));

    const expectView = (view, title) => {
      if (demo.getAttribute("data-demo-view") !== view) {
        failures.push({ selector: ".dash-demo", reason: "studio-demo-view-mismatch", expected: view, actual: demo.getAttribute("data-demo-view") });
      }

      const currentTitle = document.querySelector(".sample-margin h3")?.textContent.trim();
      if (currentTitle !== title) {
        failures.push({ selector: ".sample-margin h3", reason: "studio-demo-title-mismatch", expected: title, actual: currentTitle });
      }

      const tabPressedCount = document.querySelectorAll('.dash-demo-tabs button[aria-pressed="true"]').length;
      if (tabPressedCount !== 1) {
        failures.push({ selector: ".dash-demo", reason: "studio-demo-active-count", tabPressedCount });
      }
    };

    const selectView = async (label, view, title) => {
      const button = findButton(".dash-demo-tabs button", label);
      if (!button) {
        failures.push({ selector: ".dash-demo-tabs button", reason: "studio-demo-button-missing", label });
        return false;
      }
      button.click();
      await waitForUpdate();
      expectView(view, title);
      return true;
    };

    expectView("resume", "Lead with the result");

    if (await selectView("Job target", "target", "Growth Designer")) {
      const pastedTextButton = findButton(".dash-demo-toggle button", "Pasted text");
      if (!pastedTextButton) {
        failures.push({ selector: ".dash-demo-toggle button", reason: "studio-demo-button-missing", label: "Pasted text" });
      } else {
        pastedTextButton.click();
        await waitForUpdate();
        if (pastedTextButton.getAttribute("aria-pressed") !== "true") {
          failures.push({ selector: ".dash-demo-toggle button", reason: "studio-demo-target-source-mismatch" });
        }
        const targetCopy = document.querySelector(".sample-source")?.textContent.trim() || "";
        if (!targetCopy.includes("Design onboarding flows")) {
          failures.push({ selector: ".sample-source", reason: "studio-demo-target-copy-mismatch", actual: targetCopy });
        }
      }
    }

    if (await selectView("Review", "tailor", "Review suggestions")) {
      const targetSuggestion = Array.from(document.querySelectorAll(".dash-demo-review-list button"))
        .find((button) => button.querySelector("strong")?.textContent.trim() === "Check target terms");
      if (!targetSuggestion) {
        failures.push({ selector: ".dash-demo-review-list button", reason: "studio-demo-button-missing", label: "Check target terms" });
      } else {
        targetSuggestion.click();
        await waitForUpdate();
        const reviewCount = document.querySelector(".sample-margin [role=status]")?.textContent.trim();
        if (targetSuggestion.getAttribute("aria-pressed") !== "true" || reviewCount !== "2 of 3 reviewed") {
          failures.push({ selector: ".dash-demo-review-list", reason: "studio-demo-suggestion-state-mismatch", reviewCount });
        }
      }
    }

    if (await selectView("History", "history", "Saved versions")) {
      const previousVersion = Array.from(document.querySelectorAll(".dash-demo-history-list button"))
        .find((button) => button.querySelector("strong")?.textContent.trim() === "Product Designer");
      if (!previousVersion) {
        failures.push({ selector: ".dash-demo-history-list button", reason: "studio-demo-button-missing", label: "Product Designer" });
      } else {
        previousVersion.click();
        await waitForUpdate();
        const historyDetail = document.querySelector(".sample-margin [role=status]")?.textContent.trim();
        if (previousVersion.getAttribute("aria-pressed") !== "true" || !historyDetail?.includes("Product Designer") || !demo.querySelector("mark")?.textContent.includes("Worked with")) {
          failures.push({ selector: ".dash-demo-history-list", reason: "studio-demo-history-state-mismatch", historyDetail });
        }
      }
    }

    if (await selectView("Resume", "resume", "Lead with the result")) {
      const clickChoice = async label => {
        const button = findButton(".sample-choices button", label);
        if (!button) throw new Error("Missing sample control " + label);
        button.click();
        await waitForUpdate();
      };
      const sentence = () => demo.querySelector("mark")?.textContent;
      const original = sentence();
      await clickChoice("Apply edit");
      if (!sentence()?.startsWith("Increased trial signups by 24%")) failures.push({reason:"studio-demo-edit-mismatch"});
      await clickChoice("Keep original");
      if (!original || sentence() !== original) failures.push({reason:"studio-demo-original-mismatch"});
      await clickChoice("Write my own");
      const field = demo.querySelector("textarea");
      const custom = "A practice edit with 24% trial growth.";
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, custom);
      field.dispatchEvent(new Event("input",{bubbles:true}));
      await waitForUpdate();
      if (sentence() !== custom) failures.push({reason:"studio-demo-custom-mismatch"});
      const liveLine = demo.querySelector(".sample-live-line mark");
      if (innerWidth <= 900 && (liveLine?.textContent !== custom || !liveLine.getClientRects().length)) failures.push({reason:"studio-demo-mobile-line"});
      const pdfTrigger = demo.querySelector(".sample-proof-open");
      const pdfNote = document.getElementById(pdfTrigger.getAttribute("aria-describedby"));
      if (!pdfNote?.getClientRects().length || !pdfNote.textContent.includes("Fixed example")) failures.push({reason:"studio-demo-missing-pdf-note"});
      pdfTrigger.click();
      const deadline = performance.now() + 12000;
      while (!demo.querySelector("dialog[open] canvas:not([hidden])") && performance.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 75));
      }
      const sheet = demo.querySelector("dialog[open] canvas:not([hidden])");
      if (!sheet || sheet.width < 600 || sheet.height <= sheet.width) failures.push({reason:"studio-demo-pdf-missing"});
      const pdfLink = demo.querySelector("dialog[open] a");
      if (!pdfLink || getComputedStyle(pdfLink).color === getComputedStyle(pdfLink).backgroundColor) failures.push({reason:"studio-demo-pdf-link-invisible"});
      demo.querySelector("dialog header button").click();
      await waitForUpdate();
      if (sentence() !== custom || demo.querySelector("dialog[open]")) failures.push({reason:"studio-demo-preview-lost-edit"});
      const highlightButton = findButton(".sample-bottom button", "Hide highlight");
      if (!highlightButton) {
        failures.push({ selector: ".sample-bottom button", reason: "studio-demo-button-missing", label: "Hide highlight" });
      } else {
        highlightButton.click();
        await waitForUpdate();
        const highlightState = document.querySelector(".sample-paper mark")?.getAttribute("data-highlight");
        if (highlightState !== "false" || !highlightButton.textContent.includes("Show highlight")) {
          failures.push({ selector: ".sample-paper mark", reason: "studio-demo-highlight-state-mismatch", highlightState });
        }
      }
    }

    const resetButton = document.querySelector(".dash-demo-reset");
    if (!resetButton) {
      failures.push({ selector: ".dash-demo-reset", reason: "studio-demo-button-missing", label: "Reset" });
    } else {
      resetButton.click();
      await waitForUpdate();
      const resetView = demo.getAttribute("data-demo-view");
      const resetHighlight = document.querySelector(".sample-paper mark")?.getAttribute("data-highlight");
      if (resetView !== "resume" || resetHighlight !== "true" || !demo.querySelector("mark")?.textContent.startsWith("Worked with") || demo.querySelector("textarea")) {
        failures.push({ selector: ".dash-demo-reset", reason: "studio-demo-reset-state-mismatch", resetView, resetHighlight });
      }

      await selectView("Job target", "target", "Growth Designer");
      const urlButton = findButton(".dash-demo-toggle button", "Public URL");
      if (urlButton?.getAttribute("aria-pressed") !== "true") {
        failures.push({ selector: ".dash-demo-toggle", reason: "studio-demo-reset-state-mismatch", state: "target-source" });
      }

      await selectView("Review", "tailor", "Review suggestions");
      const resetReviewCount = document.querySelector(".sample-margin [role=status]")?.textContent.trim();
      if (resetReviewCount !== "1 of 3 reviewed") {
        failures.push({ selector: ".dash-demo-review-list", reason: "studio-demo-reset-state-mismatch", state: "review-count", resetReviewCount });
      }

      await selectView("History", "history", "Saved versions");
      const currentVersion = Array.from(document.querySelectorAll(".dash-demo-history-list button"))
        .find((button) => button.querySelector("strong")?.textContent.trim() === "Growth Designer");
      if (currentVersion?.getAttribute("aria-pressed") !== "true") {
        failures.push({ selector: ".dash-demo-history-list", reason: "studio-demo-reset-state-mismatch", state: "history-version" });
      }

      resetButton.click();
      await waitForUpdate();
      expectView("resume", "Lead with the result");
    }

    return JSON.stringify({
      page: "landing studio demo",
      theme: document.documentElement.dataset.theme || "light",
      viewportMode: "interaction",
      width: window.innerWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      failures,
    });
  })()`;

  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "Landing Studio interaction evaluation failed");
  }
  return [JSON.parse(result.result.result.value)];
}

async function evaluateTemplateFilters(send, baseUrl) {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url: `${baseUrl}/templates` });
  await delay(2400);

  const expression = `(async () => {
    const checks = [
      { label: "Everyday applications", names: ["Essential", "Professional", "Impact"] },
      { label: "Focused formats", names: ["Compact", "Technical", "Early Career", "Career Pivot"] },
      { label: "Leadership and creative", names: ["Studio", "Leadership", "Academic"] },
      { label: "All templates", names: ["Essential", "Professional", "Studio", "Compact", "Leadership", "Technical", "Early Career", "Career Pivot", "Academic", "Impact"] },
    ];
    const failures = [];
    const waitForUpdate = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    for (const check of checks) {
      const button = Array.from(document.querySelectorAll(".templates-filter-option"))
        .find((candidate) => candidate.querySelector("strong")?.textContent.trim() === check.label);
      if (!button) {
        failures.push({ selector: ".templates-filter-option", reason: "template-filter-missing", label: check.label });
        continue;
      }

      button.click();
      await waitForUpdate();

      const names = Array.from(document.querySelectorAll(".templates-page-card .template-name"))
        .map((element) => element.textContent.trim());
      if (JSON.stringify(names) !== JSON.stringify(check.names)) {
        failures.push({
          selector: ".templates-page-grid",
          reason: "template-filter-results-mismatch",
          label: check.label,
          expected: check.names,
          actual: names,
        });
      }

      if (button.getAttribute("aria-pressed") !== "true" || !button.classList.contains("active")) {
        failures.push({ selector: ".templates-filter-option", reason: "template-filter-not-active", label: check.label });
      }

      const pressedCount = document.querySelectorAll('.templates-filter-option[aria-pressed="true"]').length;
      if (pressedCount !== 1) {
        failures.push({ selector: ".templates-filter-list", reason: "template-filter-pressed-count", label: check.label, pressedCount });
      }

      const expectedCount = check.names.length;
      const gridLabel = document.querySelector(".templates-page-grid")?.getAttribute("aria-label");
      if (gridLabel !== expectedCount + " resume template directions shown") {
        failures.push({ selector: ".templates-page-grid", reason: "template-filter-label-mismatch", label: check.label, gridLabel });
      }
      const summary = document.querySelector(".templates-filter-summary strong")?.textContent.trim();
      if (summary !== expectedCount + " templates") {
        failures.push({ selector: ".templates-filter-summary", reason: "template-filter-summary-mismatch", label: check.label, summary });
      }
    }

    return JSON.stringify({
      page: "template filters",
      theme: document.documentElement.dataset.theme || "light",
      viewportMode: "interaction",
      width: window.innerWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      failures,
    });
  })()`;

  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "Template filter interaction evaluation failed");
  }
  return [JSON.parse(result.result.result.value)];
}

async function evaluateHistoryRestore(send, baseUrl) {
  const smokeRunId = `roleforge-layout-history-${Date.now()}`;
  const smokeFilename = "roleforge-layout-smoke.pdf";
  const smokeTarget = "RoleForge layout smoke restore target";

  await send("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 1100,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url: `${baseUrl}/app` });
  await delay(3200);

  const seedExpression = `(async () => {
    try {
    const status = await (await fetch("/api/auth/status", { cache: "no-store" })).json();
    const scope = status.configured === false ? "offline" : status.user?.historyScope;
    if (!scope) throw new Error("Missing test account history scope");
    const run = {
      id: ${JSON.stringify(smokeRunId)},
      createdAt: "2026-05-30T12:00:00.000Z",
      filename: ${JSON.stringify(smokeFilename)},
      mode: "balanced",
      score: 91,
      downloadUrl: "/api/workflow/download/roleforge-layout-smoke.pdf",
      downloadFormat: "pdf",
      downloads: { pdf: "/api/workflow/download/roleforge-layout-smoke.pdf" },
      roleHint: ${JSON.stringify(smokeTarget)},
      saved: false,
      source: "local",
      snapshot: {
        sourcePreviewText: "RoleForge layout smoke original resume source.",
        jdText: ${JSON.stringify(smokeTarget)},
        inputMode: "text",
        tailoringMode: "balanced",
        downloadUrl: "/api/workflow/download/roleforge-layout-smoke.pdf",
        downloadFormat: "pdf",
        downloads: { pdf: "/api/workflow/download/roleforge-layout-smoke.pdf" },
        templateSlug: "classic",
        templateName: "Classic",
        uploadMeta: {
          resume_id: ${JSON.stringify(smokeRunId)},
          filename: ${JSON.stringify(smokeFilename)},
          format: "pdf",
          character_count: 48,
          text_preview: "RoleForge layout smoke original resume source.",
          text_preview_truncated: false
        },
        result: {
          run_id: ${JSON.stringify(smokeRunId)},
          tailored_text: "RoleForge smoke tailored draft restored into the studio.",
          tailoring_mode: "balanced",
          fit_score_after: { present: ["resume"], missing: ["customer service"] },
          score_summary: { fit_after: 91, ats_after: 93, fit_delta: 12, issues_resolved: 2 },
          change_log: [
            "Layout smoke restored a saved run",
            "Layout smoke improved keyword coverage"
          ],
          suggestions: ["Review the restored draft before exporting"],
          cover_letter: "Dear hiring team, I would like to bring my experience in sales and customer support to your store.",
          interview_prep: [
            { question: "How do you recommend products to a first-time customer?", answer_bullets: ["RoleForge layout smoke original resume source.", "How did you check the fit?"] },
            { question: "How do you explain the options?", answer_bullets: ["Ask about fit and budget.", "Explain the trade-offs."] }
          ],
          ats_before: { issues: [] },
          ats_after: { issues: [] }
        }
      }
    };
    localStorage.setItem("resume-tailor-history-v2:" + scope, JSON.stringify([run]));
    localStorage.setItem("roleforge-synced-history-v2:" + scope, JSON.stringify([]));
    return localStorage.getItem("resume-tailor-history-v2:" + scope);
    } catch (error) {
      console.warn("RoleForge layout smoke history seed failed", error);
      return "";
    }
  })()`;
  const seedResult = await send("Runtime.evaluate", { expression: seedExpression, awaitPromise: true, returnByValue: true });
  if (seedResult.error) throw new Error(seedResult.error.message);
  if (seedResult.result.exceptionDetails) {
    throw new Error(seedResult.result.exceptionDetails.text || "History seed evaluation failed");
  }
  const seededHistory = seedResult.result.result.value || "";
  if (!seededHistory.includes(smokeFilename)) {
    throw new Error(`History seed did not persist before reload: ${String(seededHistory).slice(0, 180)}`);
  }

  const historyUrl = new URL(`${baseUrl}/app`);
  historyUrl.searchParams.set("layoutSmokeHistory", smokeRunId);
  historyUrl.hash = "history";
  await send("Page.navigate", { url: historyUrl.toString() });
  await delay(1600);

  const expression = `(async () => {
    const failures = [];
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const text = (selector) => document.querySelector(selector)?.textContent?.replace(/\\s+/g, " ").trim() || "";
    const smokeFilename = ${JSON.stringify(smokeFilename)};
    const smokeTarget = ${JSON.stringify(smokeTarget)};
    const waitFor = async (selector, timeout = 9000) => {
      const deadline = performance.now() + timeout;
      let element = document.querySelector(selector);
      while (!element && performance.now() < deadline) {
        await wait(125);
        element = document.querySelector(selector);
      }
      return element;
    };
    const waitForText = async (needle, timeout = 9000) => {
      const deadline = performance.now() + timeout;
      while (performance.now() < deadline) {
        if ((document.body.textContent || "").includes(needle)) return true;
        await wait(125);
      }
      return false;
    };

    const appShell = await waitFor(".rf-studio-page");
    if (!appShell) {
      failures.push({
        selector: ".rf-studio-page",
        reason: "signed-in-app-not-rendered",
        href: location.href,
        readyState: document.readyState,
        text: (document.body.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 220),
      });
      return JSON.stringify({
        page: "signed-in history restore",
        theme: "account",
        width: window.innerWidth,
        failures,
      });
    }

    const historyPanel = await waitFor(".studio-history-panel");
    if (!historyPanel) failures.push({ selector: ".studio-history-panel", reason: "missing" });

    if (!(await waitForText(smokeFilename))) {
      failures.push({
        selector: ".history-project-list",
        reason: "seeded-run-missing",
        href: location.href,
        text: (document.body.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 220),
      });
    }

    await waitFor(".history-action-details");
    const detailsButton = Array.from(document.querySelectorAll(".history-action-details"))
      .find((button) => button.getAttribute("aria-label")?.includes(smokeFilename));
    if (!detailsButton) {
      failures.push({
        selector: ".history-action-details",
        reason: "missing",
        actions: Array.from(document.querySelectorAll(".history-actions button, .history-actions a"))
          .map((button) => button.textContent.trim().replace(/\\s+/g, " "))
          .slice(0, 8),
      });
    } else {
      detailsButton.click();
      await wait(450);
      const detailPanel = document.querySelector(".history-detail-panel");
      const summary = detailPanel?.querySelector(".history-application-kit strong");
      if (!summary || summary.clientWidth < 140 || summary.scrollWidth > summary.clientWidth + 1) {
        failures.push({ selector: ".history-application-kit strong", reason: "unreadable-saved-kit", width: summary?.clientWidth });
      }
      if (!detailPanel) failures.push({ selector: ".history-detail-panel", reason: "missing-after-details-click" });
      else if (!detailPanel.textContent.includes(smokeTarget)) {
        failures.push({ selector: ".history-detail-panel", reason: "wrong-detail-content", text: detailPanel.textContent.slice(0, 180) });
      }
    }

    if (${JSON.stringify(process.env.ROLEFORGE_TEST_EXPIRED_DOWNLOAD === "true")}) {
      const button = Array.from(document.querySelectorAll(".history-action-download"))
        .find((item) => item.getAttribute("aria-label")?.includes(smokeFilename));
      let downloaded = false;
      const checkFile = (event) => {
        const link = event.target;
        if (link instanceof HTMLAnchorElement && link.href.startsWith("blob:") && link.download.endsWith(".pdf")) {
          event.preventDefault();
          downloaded = true;
        }
      };
      document.addEventListener("click", checkFile, true);
      try {
        button?.click();
        for (let i = 0; i < 100 && !downloaded; i++) await wait(150);
        if (!downloaded) failures.push({ selector: ".history-action-download", reason: "expired-link-not-rebuilt", message: text(".history-sync-note") });
        else console.info("Expired PDF was recreated from saved history");
      } finally {
        document.removeEventListener("click", checkFile, true);
      }
    }

    const restoreButton = Array.from(document.querySelectorAll(".history-action-restore"))
      .find((button) => button.getAttribute("aria-label")?.includes(smokeFilename));
    if (!restoreButton) {
      failures.push({
        selector: ".history-action-restore",
        reason: "missing",
        actions: Array.from(document.querySelectorAll(".history-actions button, .history-actions a"))
          .map((button) => button.textContent.trim().replace(/\\s+/g, " "))
          .slice(0, 8),
      });
    } else if (restoreButton.disabled) {
      failures.push({ selector: ".history-action-restore", reason: "disabled" });
    } else {
      restoreButton.click();
      await waitForText("Saved draft restored", 6000);
      const heroTitle = document.querySelector(".review-landscape h1");
      if (!heroTitle?.getAttribute("title")?.includes(smokeTarget) || !heroTitle.offsetWidth) {
        failures.push({selector: ".review-landscape h1", reason:"restored-target-missing"});
      }
      document.querySelector(".desk-options > summary")?.click();
      await wait(150);
      const restoredFile = document.querySelector(".rf-studio-hero h2");
      const previewPanel = document.getElementById("preview-panel");
      if (!restoredFile?.getAttribute("title")?.includes("roleforge-layout-smoke") || !restoredFile.offsetWidth) {
        failures.push({ selector: ".rf-studio-hero h2", reason: "restore-did-not-update-title", text: restoredFile?.textContent || "" });
      }
      if (!text(".rf-studio-hero").includes("Saved draft restored")) {
        failures.push({ selector: ".rf-studio-hero", reason: "restore-detail-missing", text: text(".rf-studio-hero") });
      }
      if (previewPanel?.getAttribute("data-preview-mode") !== "tailored") {
        failures.push({ selector: "#preview-panel", reason: "restore-did-not-open-tailored-preview", actual: previewPanel?.getAttribute("data-preview-mode") || "(missing)" });
      }
      // Read what will export, excluding struck-out words and the numbered controls.
      const draftCopy = () => {
        const copy = document.querySelector(".desk-paper")?.cloneNode(true);
        copy?.querySelectorAll("del, button").forEach(node => node.remove());
        return copy?.textContent.replace(/\\s+/g, " ").trim() || "";
      };
      if (!draftCopy().includes("RoleForge smoke tailored draft restored into the studio.")) {
        failures.push({ selector: "#preview-panel", reason: "restored-tailored-text-missing" });
      }

      const press = async (selector) => {
        const el = document.querySelector(selector);
        if (!el?.offsetWidth || el.disabled) failures.push({selector, reason: "review-action-unavailable"});
        else el.click();
        await wait(160);
      };
      const expectPaper = (phrase) => {
        if (!draftCopy().includes(phrase)) failures.push({selector:".desk-paper",reason:"review-copy-mismatch"});
      };
      expectPaper("RoleForge smoke tailored");
      if (!text(".desk-paper del").includes("original resume source") || !text(".desk-paper ins").includes("tailored draft")) {
        failures.push({selector:".desk-paper",reason:"inline-diff-missing"});
      }
      await press(".toggle-marks");
      if (document.querySelector(".desk-paper del, .desk-paper .margin-edit") || !text(".desk-paper").includes("RoleForge smoke tailored draft")) {
        failures.push({selector:".desk-paper",reason:"clean-copy-mismatch"});
      }
      await press(".toggle-marks");
      await press(".margin-edit");
      await press(".desk-actions button:last-child");
      expectPaper("RoleForge smoke tailored");
      await press(".desk-undo button");
      await press(".desk-actions button:first-child");
      expectPaper("original resume source");
      await press("[data-proof-open]");
      if (!document.querySelector(".rf-proof-dialog[open] textarea")?.value.includes("original resume source")) {
        failures.push({selector:".rf-proof-dialog",reason:"reviewed-version-not-applied"});
      }
      document.querySelector(".rf-proof-dialog[open]")?.close();
      await wait(200);
      await press(".desk-undo button");
      expectPaper("RoleForge smoke tailored");
      await press(".desk-undo button:last-child");
      expectPaper("original resume source");
      await press(".desk-undo button");
      await press(".write-own");
      const rewrite = document.querySelector(".word-editor textarea");
      if (rewrite) {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(rewrite,"My custom draft copy.");
        rewrite.dispatchEvent(new Event("input", {bubbles:true}));
        await wait(120);
      }
      await press(".desk-actions button:last-child");
      expectPaper("My custom draft copy.");
      await press(".reader-trigger");
      if (!text(".rf-reader[open] .reader-columns").includes("My custom draft copy.")) {
        failures.push({selector:".rf-reader",reason:"reviewed-copy-missing"});
      }
      await press(".rf-reader[open] header button:first-of-type");
      if (!text(".rf-reader[open] .reader-columns").includes("original resume source")) {
        failures.push({selector:".rf-reader",reason:"original-copy-missing"});
      }
      await press(".rf-reader[open] header button:last-child");
      await press(".desk-undo button");
      expectPaper("RoleForge smoke tailored");
      // Leave a redo step in the browser journal to verify it across restores.
      for (const [index, target] of [[2,"#ats"],[3,"#cover-letter"],[4,"#interview-prep"],[1,"#suggestions"]]) {
        await press(".desk-tabs button:nth-child(" + index + ")");
        if (!document.querySelector(target)?.offsetWidth) failures.push({selector:target, reason:"hidden-review-tool"});
        if (target === "#ats" && !text("#ats .parser-result").includes("No readability issues detected")) {
          failures.push({ selector: target, reason: "missing-parser-result" });
        }
        if (target === "#ats") {
          await press('.term-group[data-match=false] .term-list button');
          if (!text('.term-group[data-match=false] .term-detail').includes("customer service")) {
            failures.push({selector: target, reason: "missing-keyword-context"});
          }
        }
        if (target === "#interview-prep") {
          await press("#interview-prep summary");
          const answer = document.querySelector("#interview-prep textarea");
          await press("#interview-prep .answer-tools button");
          if (!answer.value.includes("[")) failures.push({selector:target,reason:"missing-practice-outline"});
          const response = "I explained two options.";
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(answer, response);
          answer.dispatchEvent(new Event("input", {bubbles:true}));
          await wait(160);
          if (!text("#interview-prep .answer-tools").includes("4 words")) failures.push({selector:target,reason:"practice-word-count"});
          const prep = text("#interview-prep .practice-body");
          if (!["From your resume", "original resume source", "Practice answer", "Follow-up", "How did you check the fit?"].every(part => prep.includes(part))) {
            failures.push({ selector: target, reason: "missing-interview-guidance" });
          }
        }
      }
      await press(".desk-notes > summary");
      const proofButton = document.querySelector("[data-proof-open]");
      proofButton?.click();
      await wait(250);
      const proof = document.querySelector(".rf-proof-dialog[open]");
      if (!proof || !proof.querySelector("textarea")?.value.includes("RoleForge smoke tailored")) {
        failures.push({selector: ".rf-proof-dialog", reason: "missing-restored-draft"});
      }
      proof?.close();
      await wait(200);
      const suggestionsPanel = document.querySelector("#suggestions");
      if (!suggestionsPanel) {
        failures.push({ selector: "#suggestions", reason: "missing" });
      } else {
        const suggestionCards = Array.from(suggestionsPanel.querySelectorAll(".suggestion"));
        if (suggestionCards.length < 3) {
          failures.push({ selector: "#suggestions .suggestion", reason: "seeded-suggestions-missing", count: suggestionCards.length });
        }

        if (!suggestionsPanel.textContent.includes("0/3 reviewed")) {
          failures.push({ selector: ".suggestion-review-status", reason: "initial-review-summary-missing", text: suggestionsPanel.textContent.slice(0, 220) });
        }

        const firstReviewedButton = suggestionCards[0]?.querySelector(".suggestion-decision-button.reviewed");
        if (!firstReviewedButton) {
          failures.push({ selector: ".suggestion-decision-button.reviewed", reason: "missing" });
        } else {
          firstReviewedButton.click();
          await wait(250);
          if (!suggestionsPanel.textContent.includes("1/3 reviewed")) {
            failures.push({ selector: ".suggestion-review-status", reason: "reviewed-summary-not-updated", text: suggestionsPanel.textContent.slice(0, 220) });
          }
          if (!suggestionCards[0]?.classList.contains("reviewed")) {
            failures.push({ selector: "#suggestions .suggestion:first-child", reason: "reviewed-card-state-missing" });
          }
        }

        const hide = suggestionsPanel.querySelector(".rf-review-controls input");
        hide?.click();
        await wait(200);
        if (!hide?.checked || suggestionsPanel.querySelector(".suggestion.reviewed")) failures.push({selector: "#suggestions", reason: "hide-reviewed"});
        hide?.click();
        await wait(200);
        const secondEditButton = suggestionCards[1]?.querySelector(".suggestion-decision-button.edit");
        if (!secondEditButton) {
          failures.push({ selector: ".suggestion-decision-button.edit", reason: "missing" });
        } else {
          secondEditButton.click();
          await wait(250);
          if (!suggestionsPanel.textContent.includes("1/3 reviewed · 1 to edit")) {
            failures.push({ selector: ".suggestion-review-status", reason: "edit-summary-not-updated", text: suggestionsPanel.textContent.slice(0, 220) });
          }
          if (!suggestionCards[1]?.classList.contains("edit")) {
            failures.push({ selector: "#suggestions .suggestion:nth-child(2)", reason: "edit-card-state-missing" });
          }
        }

        const viewChangesButton = Array.from(suggestionsPanel.querySelector(".suggestion")?.querySelectorAll("button") || [])
          .find((button) => button.textContent.includes("View changes"));
        if (!viewChangesButton) {
          failures.push({ selector: "#suggestions button", reason: "view-changes-button-missing" });
        } else {
          viewChangesButton.click();
          await wait(450);
          const previewPanelAfterSuggestionClick = document.getElementById("preview-panel");
          if (previewPanelAfterSuggestionClick?.getAttribute("data-preview-mode") !== "diff") {
            failures.push({
              selector: "#preview-panel",
              reason: "suggestion-view-changes-did-not-open-diff",
              actual: previewPanelAfterSuggestionClick?.getAttribute("data-preview-mode") || "(missing)",
            });
          }
        }

        const newResumeButton = Array.from(document.querySelectorAll("button"))
          .find((button) => button.textContent.replace(/\\s+/g, " ").trim().includes("New resume"));
        if (!newResumeButton) {
          failures.push({ selector: "button", reason: "new-resume-button-missing" });
        } else {
          newResumeButton.click();
          await waitFor(".studio-first-welcome", 6000);
          if (document.querySelector("#suggestions .suggestion.reviewed, #suggestions .suggestion.edit")) {
            failures.push({ selector: "#suggestions .suggestion", reason: "review-state-carried-into-new-resume" });
          }
          if (!document.querySelector(".rf-first-run .studio-first-welcome") || document.querySelector(".rf-studio-hero")) {
            failures.push({ selector: ".studio-first-welcome", reason: "new-resume-first-run-state-missing" });
          }
          // Restore again so responsive result and preview-tab checks inspect a real restored draft.
          const historyButton = Array.from(document.querySelectorAll("button.rail-item"))
            .find((button) => button.textContent.trim() === "History");
          if (!historyButton) failures.push({ selector: "button.rail-item", reason: "history-navigation-missing" });
          else { historyButton.click(); await waitFor(".history-action-restore", 6000); }
          const restoreAgain = Array.from(document.querySelectorAll(".history-action-restore"))
            .find((button) => button.getAttribute("aria-label")?.includes(smokeFilename));
          if (!restoreAgain) failures.push({ selector: ".history-action-restore", reason: "restore-after-reset-missing" });
          else {
            restoreAgain.click();
            await waitFor(".rf-studio-hero", 6000);
            await waitFor(".desk-undo button:last-child:enabled", 6000);
            await press(".desk-undo button:last-child");
            expectPaper("My custom draft copy.");
            await press(".desk-undo button");
            expectPaper("RoleForge smoke tailored");
          }
        }
      }
    }

    return JSON.stringify({
      page: "signed-in history restore",
      theme: "account",
      width: window.innerWidth,
      failures,
    });
  })()`;

  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.error) throw new Error(result.error.message);
  if (result.result.exceptionDetails) {
    throw new Error(result.result.exceptionDetails.text || "History restore interaction evaluation failed");
  }
  return [JSON.parse(result.result.result.value)];
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const baseUrl = normalizeBaseUrl(args.baseUrl || process.env.ROLEFORGE_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL);
  const chromePath = findChrome(args.chromePath);
  const pageFilters = new Set(args.pages || []);
  const pageChecks = pageFilters.size
    ? PAGE_CHECKS.filter((pageCheck) => pageFilters.has(pageCheck.name.toLowerCase()) || pageFilters.has(pageCheck.path.toLowerCase()))
    : PAGE_CHECKS;
  if (!pageChecks.length) {
    throw new Error(`No layout smoke pages matched: ${Array.from(pageFilters).join(", ")}`);
  }
  const viewportWidths = args.widths || VIEWPORTS;
  const narrowDesktopWidths = args.narrowDesktopWidths || NARROW_DESKTOP_VIEWPORTS;
  const requireSignedInLayout = args.requireSignedInLayout ?? readBooleanEnv("ROLEFORGE_REQUIRE_SIGNED_IN_LAYOUT_SMOKE");
  const signedInSession = await signInSmokeAccount();
  if (signedInSession) pass(`signed-in layout smoke configured with ${signedInSession.source}`);
  else if (requireSignedInLayout) throw new Error("Signed-in layout smoke requires ROLEFORGE_SMOKE_COOKIE or ROLEFORGE_SMOKE_EMAIL/ROLEFORGE_SMOKE_PASSWORD");
  else skip("signed-in layout smoke skipped because smoke account credentials are not configured");

  const userDataDir = mkdtempSync(join(tmpdir(), "roleforge-layout-smoke-"));
  const port = await freePort();
  let chrome = null;

  try {
    chrome = spawn(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-extensions",
      "--hide-scrollbars",
      "--no-sandbox",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${port}`,
      "--window-size=1712,1200",
      `--user-data-dir=${userDataDir}`,
      `${baseUrl}/`,
    ], { stdio: "ignore" });

    chrome.on("error", (error) => {
      if (args.requireChrome) fail(`Chrome could not start: ${error.message}`);
    });

    const page = await openCdpPage(port, baseUrl);
    try {
      const reports = [];
      let browserSessionInstalled = false;
      const ensureSignedInBrowserSession = async () => {
        if (browserSessionInstalled || !signedInSession?.cookie) return;
        const installedCookieCount = await installBrowserSession(page.send, baseUrl, signedInSession.cookie);
        await verifySignedInBrowserSession(page.send, baseUrl);
        browserSessionInstalled = true;
        pass(`signed-in browser session installed with ${installedCookieCount} cookie chunk(s)`);
      };

      for (const pageCheck of pageChecks) {
        if (pageCheck.requiresAuth && !signedInSession?.cookie) continue;
        if (pageCheck.requiresAuth) await ensureSignedInBrowserSession();
        const initialPageCheck = pageCheck.name === "signed-in studio" ? {
          ...pageCheck,
          name: "signed-in studio first run",
          selectors: [".rf-studio-page", ".rf-studio-topbar", ".rf-studio-layout", ".rf-studio-rail", ".rf-studio-main", ".studio-first-welcome", ".studio-run-progress", ".studio-first-upload", ".rf-file-drop", ".studio-first-guide"],
        } : pageCheck;
        for (const width of viewportWidths) {
          console.log(`CHECK ${pageCheck.name} width=${width}`);
          reports.push(
            ...(await evaluateLayout(page.send, baseUrl, initialPageCheck, width)),
          );
        }
        if (pageCheck.name === "signed-in studio") await verifyStudioKeyboard(page.send);
        if (!pageCheck.requiresAuth) {
          for (const width of narrowDesktopWidths) {
            console.log(`CHECK ${pageCheck.name} narrow-desktop width=${width}`);
            reports.push(
              ...(await evaluateLayout(page.send, baseUrl, pageCheck, width, { mobile: false, viewportMode: "narrow-desktop" })),
            );
          }
        }
      }
      if (signedInSession?.cookie) await ensureSignedInBrowserSession();
      const interactionReports = [
        ...(pageChecks.some((pageCheck) => pageCheck.name === "landing")
          ? [
              ...(await evaluateLandingStudioDemo(page.send, baseUrl, 1280)),
              ...(await evaluateLandingStudioDemo(page.send, baseUrl, 390)),
            ]
          : []),
        ...(pageChecks.some((pageCheck) => pageCheck.name === "templates")
          ? await evaluateTemplateFilters(page.send, baseUrl)
          : []),
        ...(signedInSession?.cookie
          ? [
              ...(await evaluateHistoryRestore(page.send, baseUrl)),
              ...(await evaluatePreviewTabs(page.send, baseUrl, { preserveDocument: true })),
            ]
          : []),
      ];

      if (signedInSession?.cookie) {
        const resultPage = PAGE_CHECKS.find((check) => check.name === "signed-in studio");
        for (const width of viewportWidths) {
          console.log(`CHECK restored studio width=${width}`);
          reports.push(...await evaluateLayout(page.send, baseUrl, resultPage, width, { preserveDocument: true }));
        }
      }

      const failures = [...reports, ...interactionReports].flatMap((report) => {
        const pageFailures = [...report.failures];
        if (report.overflow > 1) {
          pageFailures.unshift({ reason: "document-overflow", overflow: report.overflow });
        }
        return pageFailures.map((failure) => ({
          ...failure,
          page: report.page,
          theme: report.theme,
          viewportMode: report.viewportMode,
          viewportWidth: report.width,
        }));
      });

      if (failures.length) {
        const failureGroups = new Map();
        for (const failure of failures) {
          const { theme, viewportMode, viewportWidth, ...detail } = failure;
          const key = JSON.stringify(detail);
          const group = failureGroups.get(key) ?? { detail, cases: [] };
          group.cases.push({ theme, viewportMode, viewportWidth });
          failureGroups.set(key, group);
        }
        for (const group of failureGroups.values()) {
          console.error(`LAYOUT_FAILURE ${JSON.stringify(group)}`);
        }
        throw new Error(`Rendered layout smoke found ${failures.length} issue(s): ${JSON.stringify(failures.slice(0, 8))}`);
      }

      const checkedPageCount = new Set(reports.map((report) => report.page)).size;
      const interactionLabel = interactionReports.length ? " with interactive checks" : "";
      pass(`rendered layout smoke passed ${checkedPageCount} pages across ${viewportWidths.length} responsive widths and ${narrowDesktopWidths.length} narrow desktop widths${interactionLabel}`);
    } finally {
      page.close();
    }
  } catch (error) {
    if (!args.requireChrome && /spawn|fetch failed|ECONNREFUSED|ENOENT/i.test(error instanceof Error ? error.message : String(error))) {
      skip(`rendered layout smoke skipped because Chrome was unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    if (chrome && !chrome.killed) chrome.kill();
    await delay(500);
    try {
      rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 });
    } catch (error) {
      skip(`Chrome profile cleanup skipped: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

await main();
