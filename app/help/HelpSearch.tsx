"use client";

import { PaperScene } from "../components/PaperScene";
import Link from "next/link";
import { useMemo, useState } from "react";

import { RoleForgeIcon, type RoleForgeIconName } from "../components/RoleForgeIcons";
import type { HelpQuickLink, HelpSection } from "./page";

type HelpSearchProps = {
  quickLinks: readonly HelpQuickLink[];
  helpSections: readonly HelpSection[];
  troubleshooting: readonly (HelpQuickLink & { issue: string })[];
};

function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

function textMatches(query: string, values: readonly string[]) {
  if (!query) return true;
  const text = values.join(" ").toLowerCase();
  return query.split(/\s+/).every(word => text.includes(word));
}

function HelpQuickCard({ item }: { item: HelpQuickLink }) {
  return (
    <Link className="help-quick-link" href={item.href}>
      <span><RoleForgeIcon name={item.icon as RoleForgeIconName} size={16} /></span>
      <strong>{item.label}</strong>
      <small>{item.detail}</small>
    </Link>
  );
}

export function HelpSearch({ quickLinks, helpSections, troubleshooting }: HelpSearchProps) {
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizeSearch(query);

  const matchingLinks = useMemo(
    () => [
      ...quickLinks.filter((item) => textMatches(normalizedQuery, [item.label, item.detail, item.href])),
      ...(normalizedQuery ? troubleshooting.filter(item => textMatches(normalizedQuery, [item.label, item.detail, item.issue])) : []),
    ],
    [normalizedQuery, quickLinks, troubleshooting],
  );
  const matchingSections = useMemo(
    () => helpSections.filter((section) => textMatches(normalizedQuery, [section.title, ...section.body])),
    [normalizedQuery, helpSections],
  );
  const hasResults = matchingLinks.length > 0 || matchingSections.length > 0;
  const resultLabel = normalizedQuery
    ? `${matchingSections.length} topic${matchingSections.length === 1 ? "" : "s"} and ${matchingLinks.length} action${matchingLinks.length === 1 ? "" : "s"} match`
    : `${helpSections.length} topics and ${quickLinks.length} actions available`;

  return (
    <section className="help-search-shell" aria-label="Search RoleForge help">
      <section className="legal-hero help-hero" aria-labelledby="help-title">
        <div className="help-search-card">
          <div className="help-search-intro">
            <div className="eyebrow">Help center</div>
            <h1 id="help-title">What do you <em>need?</em></h1>
          </div>
          <label className="help-search-field">
            <RoleForgeIcon name="search" size={20} />
            <span className="sr-only">Search help</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search topics and actions"
            aria-describedby="help-search-results"
          />
        </label>
        <div className="help-search-meta" id="help-search-results" role="status">

          <span>{resultLabel}</span>
        </div>
        </div>
        <PaperScene scene="help" />
      </section>

      {hasResults ? (
        <div className="help-matches">
          {matchingLinks.length ? (
            <nav className="help-quick-grid" aria-label="Help quick links">
              <h2>Quick links</h2>
              {matchingLinks.map((item) => <HelpQuickCard item={item} key={item.label} />)}
            </nav>
          ) : null}

          {matchingSections.length ? (
            <section className="legal-grid" aria-label="Help topics">
              <h2>Help topics</h2>
              {matchingSections.map((section) => (
                <article className="legal-card" key={section.title}>
                  <details key={normalizedQuery} open={Boolean(normalizedQuery)}>
                    <summary>{section.title}</summary>
                  {section.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  </details>
                </article>
              ))}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="help-search-empty" role="status">
          <strong>No matching help topic</strong>
          <span>Try a shorter phrase like “billing” or “export”.</span>
          <button type="button" onClick={() => setQuery("")}>Clear search</button>
          <Link className="btn btn-soft btn-sm" href="/support?category=workflow&subject=Help+center+question&context=%2Fhelp#request">
            Contact support <RoleForgeIcon name="mail" size={13} />
          </Link>
        </div>
      )}
    </section>
  );
}
