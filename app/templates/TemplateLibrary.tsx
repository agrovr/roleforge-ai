"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { FormatDialog, type FormatViewer } from "../components/FormatDialog";
import { PaperSwift } from "../components/PaperSwift";
import { ResumePreview } from "../components/ResumePreview";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import {
  RESUME_TEMPLATE_STORAGE_KEY,
  RESUME_TEMPLATES,
  getResumeTemplate,
  resolveResumeTemplatePreference,
  resumeTemplateCookieAssignment,
  resumeTemplateEntryHref,
  resumeTemplateStudioHref,
  type ResumeTemplateSlug,
  type ResumeTemplateVariant,
} from "../lib/resumeTemplates";

const TEMPLATE_DECISION_GROUPS = [
  {
    id: "everyday",
    title: "Everyday applications",
    detail: "Reliable formats for most professional roles and industries.",
    icon: "file",
    slugs: ["classic", "modern", "impact"],
  },
  {
    id: "focused",
    title: "Focused formats",
    detail: "Use these when density, projects, or early-career evidence should lead.",
    icon: "scan",
    slugs: ["engineer", "compact", "student", "hybrid"],
  },
  {
    id: "specialist",
    title: "Leadership and creative",
    detail: "Give senior scope or portfolio-led work a more editorial rhythm.",
    icon: "sparkle",
    slugs: ["executive", "editorial", "academic"],
  },
] as const;

type TemplateDecisionGroupId = "all" | (typeof TEMPLATE_DECISION_GROUPS)[number]["id"];

function rememberTemplate(slug: ResumeTemplateSlug) {
  try { window.localStorage.setItem(RESUME_TEMPLATE_STORAGE_KEY, slug); } catch { /* Storage may be disabled. */ }
  document.cookie = resumeTemplateCookieAssignment(slug);
}

function layoutLabel(variant: ResumeTemplateVariant) {
  switch (variant) {
    case "professional":
      return "Centered header";
    case "editorial":
    case "executive":
      return "Serif hierarchy";
    case "compact":
      return "Condensed page";
    case "technical":
      return "Skills and projects";
    case "student":
      return "Education first";
    case "hybrid":
      return "Skills-forward";
    case "academic":
      return "Research record";
    case "impact":
      return "Results-forward";
    default:
      return "Single column";
  }
}

function layoutDetail(variant: ResumeTemplateVariant) {
  switch (variant) {
    case "professional":
      return "Good for polished corporate and client-facing applications.";
    case "editorial":
      return "Good when presentation and portfolio narrative matter.";
    case "executive":
      return "Good when leadership scope and selected impact need room.";
    case "compact":
      return "Good for keeping substantial experience to a readable page.";
    case "technical":
      return "Good when technical skills and projects need to scan quickly.";
    case "student":
      return "Good when education, internships, and projects carry the story.";
    case "hybrid":
      return "Good when transferable strengths need context from a clear work history.";
    case "academic":
      return "Good for research, teaching, publications, and advanced education.";
    case "impact":
      return "Good when measurable growth, campaigns, or revenue outcomes should lead.";
    default:
      return "Good when clarity and broad compatibility matter most.";
  }
}

export function TemplateLibrary({
  signedIn,
  initialTemplateSlug = null,
  settingsHref,
}: {
  signedIn: boolean;
  initialTemplateSlug?: ResumeTemplateSlug | null;
  settingsHref: string;
}) {
  const [selectedSlug, setSelectedSlug] = useState<ResumeTemplateSlug>(initialTemplateSlug ?? "classic");
  const [activeGroupId, setActiveGroupId] = useState<TemplateDecisionGroupId>("all");
  const [previewSize, setPreviewSize] = useState<"small" | "medium" | "large">("medium");
  const [compareSlugs, setCompareSlugs] = useState<ResumeTemplateSlug[]>([]);
  const [compareNotice, setCompareNotice] = useState("");
  const [comparisonLimitSlug, setComparisonLimitSlug] = useState<ResumeTemplateSlug | null>(null);
  const changedByUser = useRef(false);
  const viewer = useRef<FormatViewer>(null);
  const comparison = useRef<HTMLElement>(null);
  const browseHeading = useRef<HTMLHeadingElement>(null);

  function selectTemplate(slug: ResumeTemplateSlug) {
    changedByUser.current = true;
    setSelectedSlug(slug);
    rememberTemplate(slug);
  }

  function toggleComparison(slug: ResumeTemplateSlug) {
    const pinned = compareSlugs.includes(slug);
    if (!pinned && compareSlugs.length === 3) {
      setComparisonLimitSlug(slug);
      setCompareNotice("You can compare up to three templates. Remove one before adding another.");
      return;
    }
    setComparisonLimitSlug(null);
    setCompareSlugs(pinned ? compareSlugs.filter((item) => item !== slug) : [...compareSlugs, slug]);
    setCompareNotice(`${getResumeTemplate(slug).name} ${pinned ? "removed from" : "added to"} comparison.`);
  }

  function removeComparison(slug?: ResumeTemplateSlug) {
    setComparisonLimitSlug(null);
    setCompareSlugs(slug ? compareSlugs.filter((item) => item !== slug) : []);
    setCompareNotice(slug ? `${getResumeTemplate(slug).name} removed from comparison.` : "Comparison cleared.");
    // The clicked control disappears; keep keyboard focus at a useful destination.
    requestAnimationFrame(() => {
      if (slug && compareSlugs.length > 1) comparison.current?.focus();
      else browseHeading.current?.focus();
    });
  }

  useEffect(() => {
    let stored = null;
    try { stored = window.localStorage.getItem(RESUME_TEMPLATE_STORAGE_KEY); } catch { /* Use the server preference. */ }
    const resolved = resolveResumeTemplatePreference({ cookie: initialTemplateSlug, stored });
    if (!changedByUser.current) rememberTemplate(resolved);

    const frame = window.requestAnimationFrame(() => {
      if (!changedByUser.current) setSelectedSlug(resolved);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialTemplateSlug]);

  const selectedTemplate = getResumeTemplate(selectedSlug);
  const selectedIndex = RESUME_TEMPLATES.findIndex(item => item.slug === selectedSlug);
  function stepTemplate(delta: number) {
    const total = RESUME_TEMPLATES.length;
    selectTemplate(RESUME_TEMPLATES[(selectedIndex + delta + total) % total].slug);
  }

  const activeGroup = activeGroupId === "all"
    ? null
    : TEMPLATE_DECISION_GROUPS.find((group) => group.id === activeGroupId) ?? null;
  const visibleTemplates = activeGroup
    ? RESUME_TEMPLATES.filter((template) => (activeGroup.slugs as readonly ResumeTemplateSlug[]).includes(template.slug))
    : RESUME_TEMPLATES;

  return (
    <>
      <section className="templates-page-hero" aria-labelledby="templates-title">
        <div className="templates-page-hero-copy">
          <div className="eyebrow">Template library</div>
          <h1 id="templates-title">Find your <em>format.</em></h1>
          <p>
            Compare layouts for your next PDF or Premium DOCX. You can switch formats in Studio.
          </p>
          <div className="format-selector">
            <button type="button" aria-label="Select previous template" onClick={() => stepTemplate(-1)}>&#8592;</button>
            <span>{selectedTemplate.name}<small>{selectedTemplate.tag}</small></span>
            <button type="button" aria-label="Select next template" onClick={() => stepTemplate(1)}>&#8594;</button>
          </div>
          <div className="templates-page-actions">
            <Link className="primary-button" href={resumeTemplateEntryHref(selectedSlug, signedIn)}>
              Use {selectedTemplate.name} <RoleForgeIcon name="arrow" size={14} />
            </Link>
            <Link className="ghost-button" href={settingsHref}>
              Export access
            </Link>
          </div>
        </div>
        <aside className="templates-hero-preview" aria-label={`${selectedTemplate.name} template preview`}>
          <PaperSwift />
          <div className="templates-hero-preview-head">
            <span>Selected · {selectedIndex + 1} / {RESUME_TEMPLATES.length}</span>
            <strong>{selectedTemplate.name}</strong>
          </div>
          <div className="paper-stage">
            <div className="template-thumb templates-hero-thumb" key={selectedTemplate.slug} aria-hidden="true">
              <ResumePreview
                variant={selectedTemplate.variant}
                name={selectedTemplate.previewName}
                role={selectedTemplate.previewRole}
                highlight
              />
            </div>
            <button className="gallery-zoom" type="button" aria-label={`Enlarge selected ${selectedTemplate.name}`} aria-haspopup="dialog" onClick={() => viewer.current?.open(selectedSlug)}>
              <RoleForgeIcon name="search" size={18} />
            </button>
          </div>
        </aside>
      </section>

      <p className="sr-only" role="status" aria-live="polite">
        Selected template: {selectedTemplate.name}
      </p>

      <section className="templates-fit-guide" aria-label="Selected template guidance">
        <article>
          <span><RoleForgeIcon name="check" size={15} /></span>
          <div>
            <strong>Role fit</strong>
            <small>{selectedTemplate.tag}</small>
          </div>
        </article>
        <article>
          <span><RoleForgeIcon name="layers" size={15} /></span>
          <div>
            <strong>{layoutLabel(selectedTemplate.variant)}</strong>
            <small>{layoutDetail(selectedTemplate.variant)}</small>
          </div>
        </article>
        <article>
          <span><RoleForgeIcon name="download" size={15} /></span>
          <div>
            <strong>Export behavior</strong>
            <small>New PDF and premium DOCX exports use this direction; older saved exports stay unchanged.</small>
          </div>
        </article>
      </section>

      <section className="templates-decision-guide" aria-labelledby="templates-decision-title">
        <div className="templates-decision-head">
          <div>
            <span className="eyebrow">Browse by use case</span>
            <h2 id="templates-decision-title" ref={browseHeading} tabIndex={-1}>Explore the collection.</h2>
          </div>
          <p>
            Open any page for a closer look, or pin up to three layouts to compare them side by side.
          </p>
        </div>
        <div className="templates-filter-list" aria-label="Filter templates by use case">
          <button
            className={`templates-filter-option${activeGroupId === "all" ? " active" : ""}`}
            type="button"
            onClick={() => setActiveGroupId("all")}
            aria-pressed={activeGroupId === "all"}
          >
            <span aria-hidden="true"><RoleForgeIcon name="layers" size={16} /></span>
            <span>
              <strong>All templates</strong>
              <small>{RESUME_TEMPLATES.length} formats</small>
            </span>
          </button>
          {TEMPLATE_DECISION_GROUPS.map((group) => (
            <button
              className={`templates-filter-option${activeGroupId === group.id ? " active" : ""}`}
              key={group.id}
              type="button"
              onClick={() => setActiveGroupId(group.id)}
              aria-pressed={activeGroupId === group.id}
            >
              <span aria-hidden="true"><RoleForgeIcon name={group.icon} size={16} /></span>
              <span>
                <strong>{group.title}</strong>
                <small>{group.slugs.length} formats</small>
              </span>
            </button>
          ))}
        </div>
        <div className="templates-browse-controls">
        <p className="templates-filter-summary" role="status" aria-live="polite">
          <strong>{visibleTemplates.length} {visibleTemplates.length === 1 ? "template" : "templates"}</strong>
          <span>{activeGroup?.detail ?? "Essential is a good starting point for most roles."}</span>
        </p>
        <div className="templates-preview-size" role="group" aria-label="Preview size">
          {(["small", "medium", "large"] as const).map((size) => (
            <button key={size} type="button" aria-pressed={previewSize === size} onClick={() => setPreviewSize(size)}>
              {size[0].toUpperCase() + size.slice(1)}
            </button>
          ))}
        </div>
        {compareSlugs.length > 0 && <a className="templates-compare-jump" href="#template-comparison">View comparison ({compareSlugs.length}/3)</a>}
        </div>
      </section>

      <p className="templates-comparison-notice" role="status">{compareNotice}</p>
      {compareSlugs.length > 0 && (
        <section className="templates-comparison" id="template-comparison" aria-labelledby="comparison-title" ref={comparison} tabIndex={-1}>
          <div className="templates-comparison-head">
            <div><span className="eyebrow">Side by side</span><h2 id="comparison-title">{compareSlugs.length === 1 ? "1 template pinned — add another to compare" : `${compareSlugs.length} templates side by side`}</h2></div>
            <button className="btn btn-soft" type="button" onClick={() => removeComparison()}>Clear comparison</button>
          </div>
          <div className="templates-comparison-grid">
            {compareSlugs.map((slug) => {
              const template = getResumeTemplate(slug);
              const selected = selectedSlug === slug;
              return <article className="templates-page-card" key={slug} aria-label={`${template.name} comparison`}>
                <div className="paper-stage">
                  <div className="template-thumb" aria-hidden="true"><ResumePreview variant={template.variant} name={template.previewName} role={template.previewRole} /></div>
                  <button type="button" className="gallery-zoom" aria-label={`Enlarge ${template.name} comparison`} aria-haspopup="dialog" onClick={() => viewer.current?.open(template.slug)}>
                    <RoleForgeIcon name="search" size={18} />
                  </button>
                </div>
                <div className="templates-page-card-copy">
                  <h3 className="template-name">{template.name}</h3>
                  <p>{layoutLabel(template.variant)} — {layoutDetail(template.variant)}</p>
                  <div className="template-card-actions">
                    <button className={`btn btn-soft template-select-button${selected ? " selected" : ""}`} type="button" aria-pressed={selected} aria-label={`Select ${template.name} from comparison`} onClick={() => selectTemplate(slug)}>{selected ? "Selected" : "Select"}</button>
                    <button className="btn btn-ghost" type="button" aria-label={`Remove ${template.name} from comparison`} onClick={() => removeComparison(slug)}>Remove</button>
                  </div>
                </div>
              </article>;
            })}
          </div>
        </section>
      )}

      <section className="templates-page-grid" id="templates" tabIndex={-1} data-preview-size={previewSize} aria-label={`${visibleTemplates.length} resume template directions shown`}>
        {visibleTemplates.map((template) => {
          const selected = template.slug === selectedSlug;
          return (
            <article
              className={`templates-page-card${selected ? " selected" : ""}`}
              key={template.name}
              aria-labelledby={`template-${template.slug}-title`}
            >
              <div className="paper-stage">
                <div className="template-thumb" aria-hidden="true">
                  <ResumePreview
                    variant={template.variant}
                    name={template.previewName}
                    role={template.previewRole}
                  />
                </div>
                <button type="button" className="gallery-zoom" aria-label={`Enlarge ${template.name} preview`} aria-haspopup="dialog" onClick={() => viewer.current?.open(template.slug)}>
                  <RoleForgeIcon name="search" size={18} />
                </button>
              </div>
              <div className="templates-page-card-copy">
                <div className="template-title-row">
                  <h3 className="template-name" id={`template-${template.slug}-title`}>{template.name}</h3>
                  <span className="template-tag">{template.tag}</span>
                </div>
                <p>{template.detail}</p>
                <div className="template-card-actions">
                  <button
                    className={`btn btn-soft btn-sm template-select-button${selected ? " selected" : ""}`}
                    type="button"
                    onClick={() => selectTemplate(template.slug)}
                    aria-pressed={selected}
                    aria-label={selected ? `${template.name} template selected` : `Select ${template.name} template`}
                  >
                    {selected ? "Selected" : "Select"} <RoleForgeIcon name={selected ? "check" : "layers"} size={12} />
                  </button>
                  <button className="btn btn-soft template-compare-button" type="button" aria-pressed={compareSlugs.includes(template.slug)} aria-describedby={comparisonLimitSlug === template.slug ? `comparison-limit-${template.slug}` : undefined} aria-label={`${compareSlugs.includes(template.slug) ? "Unpin" : "Compare"} ${template.name}`} onClick={() => toggleComparison(template.slug)}>
                    {compareSlugs.includes(template.slug) ? "Pinned" : "Compare"}
                  </button>
                  <Link
                    className="btn btn-ghost btn-sm"
                    href={signedIn ? resumeTemplateStudioHref(template.slug) : resumeTemplateEntryHref(template.slug, signedIn)}
                    aria-label={`Open ${template.name} in Studio`}
                  >
                    Studio
                  </Link>
                </div>
                {comparisonLimitSlug === template.slug && <p className="template-comparison-limit" id={`comparison-limit-${template.slug}`}>Three templates are pinned. Unpin one to compare {template.name}.</p>}
              </div>
            </article>
          );
        })}
      </section>
      <FormatDialog ref={viewer} formats={RESUME_TEMPLATES} onSelect={selectTemplate} />
    </>
  );
}
