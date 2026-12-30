"use client";

import { PublicAccountMenu } from "../components/PublicAccountMenu";
import { parseResumeText } from "../lib/previewResume";
import { StudioSky } from "../components/StudioSky";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import Link from "next/link";
import { useRef, useState } from "react";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { applicationStatusCopy } from "../lib/applicationStatus";
import { changedLines, projectResults, type ProjectOrder, PROJECT_FILTERS, latestProjects, matchesProjectFilter, projectDate, projectResumeText, type ProjectFilter } from "../lib/projectHome";
import { savedRunHistoryHref } from "../lib/savedRunLinks";
import type { SavedHistoryItem, SavedRunsPage } from "../lib/supabase/savedProjects";
import { updateSavedProjectStatus } from "../lib/supabase/savedProjectClient";
import { usageProgressPercent, type AccountUsage } from "../lib/usage";

function ResumeExcerpt({ run }: { run: SavedHistoryItem }) {
  const text = projectResumeText(run);
  const resume = parseResumeText(text.slice(0, 2400));
  const format = typeof run.snapshot?.templateName === "string" ? run.snapshot.templateName.toLowerCase() : "";
  return (
    <div className="home-resume" data-format={format} aria-hidden="true">
      {resume ? (
        <div className="home-manuscript">
          <b>{resume.name}</b>
          {resume.role && <em>{resume.role}</em>}
          {resume.sections.slice(0, 4).map(({title, lines}, index) => (
            <div key={index}>
              <strong>{title}</strong>
              {lines.slice(0, 5).map((line, i) => <div key={i}>{line}</div>)}
            </div>
          ))}
        </div>
      ) : text ? <pre>{text.slice(0, 1800)}</pre> :
        <span>Resume preview unavailable<br />Open the saved run to view its files.</span>}
    </div>
  );
}

export function ProjectHome({ name, initialPage, usage, scope }: { scope: string; name: string; initialPage: SavedRunsPage | null; usage: AccountUsage | null }) {
  const [order, setOrder] = useState<ProjectOrder>("recent");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"gallery" | "list">("gallery");
  const [runs, setRuns] = useState(initialPage?.runs ?? []);
  const [nextOffset, setNextOffset] = useState(initialPage?.nextOffset ?? (initialPage ? null : 0));
  const [filter, setFilter] = useState<ProjectFilter>("All");
  const [loading, setLoading] = useState(false);
  const [pendingProject, setPendingProject] = useState<string | null>(null);
  const [error, setError] = useState(initialPage ? "" : "Your projects could not be loaded. Try again.");
  const [notice, setNotice] = useState("");
  const busy = useRef(false);
  const filters = useRef<HTMLDivElement>(null);
  const projects = latestProjects(runs);
  const search = query.trim().toLowerCase();
  const visible = projectResults(projects, search, filter, order);
  const latest = projects.find((run) => run.applicationStatus !== "archived");

  async function loadMore() {
    if (busy.current || nextOffset === null) return;
    busy.current = true; setLoading(true); setError("");
    try {
      const response = await fetch(`/api/saved-runs?offset=${nextOffset}`, { cache: "no-store", credentials: "same-origin", headers: { "X-RoleForge-History": scope } });
      if (!response.ok) throw new Error(response.status === 401 ? "Sign in again to load your projects." : "Projects could not be loaded. Try again.");
      const page = await response.json() as SavedRunsPage;
      setRuns((current) => [...new Map([...current, ...page.runs].map((run) => [run.accountRunId || run.id, run])).values()]);
      setNextOffset(page.nextOffset);
      setNotice(page.nextOffset === null ? "All saved runs loaded." : "More saved runs loaded.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Projects could not be loaded."); }
    finally { busy.current = false; setLoading(false); }
  }

  async function archive(run: SavedHistoryItem, followUp = false) {
    if (!run.projectId || busy.current) return;
    busy.current = true; setPendingProject(run.projectId); setError("");
    const status = followUp ? "active" : run.applicationStatus === "archived" ? "tailored" : "archived";
    try {
      const savedStatus = await updateSavedProjectStatus(run.projectId, status);
      setRuns((current) => current.map((item) => item.projectId === run.projectId ? { ...item, applicationStatus: savedStatus } : item));
      setNotice(`${run.projectTitle || "Project"} ${status === "active" ? "marked for follow-up" : status === "archived" ? "archived" : "moved to Tailored"}.`);
      if (filter !== "All") filters.current?.querySelector<HTMLButtonElement>(`button[aria-pressed="true"]`)?.focus();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Project could not be updated."); }
    finally { busy.current = false; setPendingProject(null); }
  }

  return <main className="home-page">
    <a className="site-skip-link" href="#workspace">Skip to projects</a>
    <div className="home-content">
      <SiteHeader active="projects" signedIn studioHref="/app"><PublicAccountMenu signedInFallback /></SiteHeader>
      <section className="home-greeting" data-returning={projects.length > 0} id="workspace" tabIndex={-1}>
        <div className="home-intro">
          <span className="home-eyebrow">Your workspace</span>
          <h1>{name ? <>Welcome back, <em>{name.split(" ")[0]}.</em></> : <>Your <em>projects.</em></>}</h1>
          <div className="home-actions">
            <Link className="home-button home-primary" href="/app" prefetch={false}><RoleForgeIcon name="plus" size={16}/>New resume</Link>
            <Link className="home-button" href="/app#target" prefetch={false}><RoleForgeIcon name="target" size={16}/>Start from a job</Link>
          </div>
        </div>
        {!projects.length && <StudioSky />}
      </section>
      <div className="project-overview">
        {latest ? <section className="home-continue" aria-labelledby="continue-title">
          <div className="home-continue-details">
            <span className="home-eyebrow">Continue editing</span>
            <h2 id="continue-title" data-long={(latest.projectTitle || latest.filename).length > 42 || undefined}>{latest.projectTitle || latest.filename}</h2>
            <p>{projectDate(latest.createdAt)} &middot; {typeof latest.snapshot?.templateName === "string" ? latest.snapshot.templateName : latest.filename}</p>
            <Link className="home-button home-primary" href={savedRunHistoryHref(latest, { restore: Boolean(projectResumeText(latest)) })} prefetch={false}>Continue in Studio <RoleForgeIcon name="arrow" size={15}/></Link>
          </div>
          <ResumeExcerpt run={latest} />
        </section> : <section className="home-continue">
          <div className="home-continue-details">
            <span className="home-eyebrow">Templates</span>
            <h2>Choose a layout</h2>
            <p>Preview formats before you start a new draft.</p>
            <Link className="home-button" href="/templates">Browse templates <RoleForgeIcon name="arrow" size={15}/></Link>
          </div>
          <div className="home-swatch" aria-hidden="true">Aa</div>
        </section>}
        <aside className="home-usage" aria-label="Monthly run usage"><span className="home-eyebrow">This month</span>
          {usage ? <><p><strong>{usage.monthlyRuns}</strong> {usage.monthlyRunLimit === null ? `${usage.monthlyRuns === 1 ? "run" : "runs"} · unlimited` : `of ${usage.monthlyRunLimit} runs used`}</p>
            {usage.monthlyRunLimit !== null && <progress aria-label="Monthly runs used" max={100} value={usageProgressPercent(usage)} />}
            <small>{usage.runLimited ? "Monthly limit reached. Your saved projects are still available." : "Completed tailoring runs this calendar month."}</small></> : <p>Usage is temporarily unavailable.</p>}
          <Link href="/settings#billing" prefetch={false}>View plan and usage →</Link>
        </aside>
      </div>
      <section aria-labelledby="projects-title" aria-busy={loading} data-layout={layout}>
        <div className="home-section-heading">
          <h2 id="projects-title">Project library</h2>
          {projects.length > 0 && <div className="project-tools">
            <label className="project-search"><RoleForgeIcon name="search" size={16} /><input type="search" placeholder="Search projects" aria-label="Search loaded projects by title, role or file" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <div role="group" aria-label="Project layout">
              {(["gallery","list"] as const).map(mode => <button key={mode} type="button" aria-label={mode==="gallery" ? "Gallery view" : "List view"} aria-pressed={layout===mode} onClick={()=>setLayout(mode)}>
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="currentColor">
                  {mode==="gallery" ? <path d="M1 1h7v7H1zm9 0h7v7h-7zM1 10h7v7H1zm9 0h7v7h-7z"/> : <path d="M1 2h16v2H1zm0 6h16v2H1zm0 6h16v2H1z"/>}
                </svg>
              </button>)}
            </div>
            <Link href="/settings#projects" prefetch={false}>Manage projects</Link>
          </div>}
          {projects.length === 0 && <Link href="/settings#projects" prefetch={false} className="home-account">Manage projects</Link>}
        </div>
        {projects.length > 0 && <>
        <div className="home-filters" ref={filters} role="group" aria-label="Filter projects">{PROJECT_FILTERS.map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{value} <span>{projects.filter((run) => matchesProjectFilter(run, value)).length}</span></button>)}</div>
        <div className="project-summary">
          <label>Sort by <select value={order} onChange={event => setOrder(event.target.value as ProjectOrder)}>
            <option value="recent">Newest</option><option value="oldest">Oldest</option>
            <option value="title">Title</option><option value="fit">Highest fit</option>
          </select></label>
          {(search || filter !== "All") && <button className="home-text-button" onClick={() => { setQuery(""); setFilter("All"); }}>Reset filters</button>}
        <p role="status" className="home-filter-help">{(filter !== "All" || search) && <>{visible.length} of </>}{projects.length} {projects.length === 1 ? "project" : "projects"} {nextOffset === null ? "saved" : "loaded"}. {filter === "Active" && "Active excludes archived projects."}{nextOffset !== null ? " Load older runs to see more." : ""}</p></div>
        </>}
        {error && <p className="home-error" role="alert">{error}</p>}<p className="home-notice" role="status">{notice}</p>
        {visible.length ? <div className="home-project-grid">{visible.map((run) => <article className="home-project" data-status={run.applicationStatus} key={run.projectId || run.accountRunId || run.id}><ResumeExcerpt run={run} /><div className="home-project-info"><span className="home-status">{applicationStatusCopy(run.applicationStatus).label}</span><h3>{run.projectTitle || run.filename}</h3><p>{run.filename}</p><small>{projectDate(run.createdAt)} · {run.score}/100 fit</small>
          {run.projectId && <CompareVersions latest={run} runs={runs} />}<div className="home-actions"><Link className="home-button" href={savedRunHistoryHref(run, { restore: Boolean(projectResumeText(run)) })} prefetch={false}>Open project →</Link>{run.projectId && run.applicationStatus !== "archived" && run.applicationStatus !== "active" && <button className="home-text-button" disabled={pendingProject !== null || loading} onClick={() => archive(run, true)}>Mark for follow-up</button>}
          {run.projectId && <button className="home-text-button" disabled={pendingProject !== null || loading} onClick={() => archive(run)}>{pendingProject === run.projectId ? "Saving…" : run.applicationStatus === "archived" ? "Move to Tailored" : "Archive"}</button>}</div></div></article>)}</div> : !error && <div className="home-empty"><h3>{search ? "No matching projects" : projects.length ? `No ${filter.toLowerCase()} projects loaded` : "No saved projects yet"}</h3><p>{search ? "Try another role, title or filename, or clear your search." : projects.length ? "Try another filter or load older runs." : "Tailor your first resume to save it here with the job description and your downloads."}</p><Link className="home-button home-primary" href="/app" prefetch={false}>Open Studio →</Link></div>}
        {nextOffset !== null && <button className="home-button home-load" disabled={loading || pendingProject !== null} onClick={loadMore}>{loading ? "Loading projects…" : initialPage === null && !runs.length ? "Try again" : "Load older runs"}</button>}
      </section>
    </div><SiteFooter variant="compact" signedIn active="/home" />
  </main>;
}

function CompareVersions({ latest, runs }: { latest: SavedHistoryItem; runs: SavedHistoryItem[] }) {
  const [selected, setSelected] = useState("");
  const [open, setOpen] = useState(false);
  if (!projectResumeText(latest) || !runs.some(item => item.id !== latest.id && projectResumeText(item))) return null;
  return <details className="project-compare" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Compare versions</summary>
    {open && <VersionDiff latest={latest} runs={runs} selected={selected} onSelect={setSelected} />}
  </details>;
}

function VersionDiff({ latest, runs, selected, onSelect }: {
  latest: SavedHistoryItem; runs: SavedHistoryItem[]; selected: string; onSelect: (value: string) => void;
}) {
  const older = runs.filter(item => item.id !== latest.id && projectResumeText(item))
    .sort((a,b) => Number(b.projectId === latest.projectId) - Number(a.projectId === latest.projectId) ||
      b.createdAt.localeCompare(a.createdAt));
  const previous = older.find(item => item.id === selected) ?? older[0];
  if (!previous) return null;
  const { removed, added } = changedLines(projectResumeText(previous), projectResumeText(latest));
  return <>
    <label>Compare this resume with
      <select value={previous.id} onChange={event => onSelect(event.target.value)}>
        {older.map((item,i) => <option key={item.id} value={item.id}>{i+1}. {item.projectId === latest.projectId ? "Same project" : item.projectTitle || item.filename} · {projectDate(item.createdAt)}</option>)}
      </select>
    </label>
    <strong>{previous.projectTitle || previous.filename} · {projectDate(previous.createdAt)}</strong>
    {previous.projectId === latest.projectId && <p>Earlier fit {previous.score}/100 · Latest fit {latest.score}/100</p>}
    <p>Line order is ignored.</p>
    {added.length + removed.length === 0 && <p>Same wording in both versions.</p>}
    {[{label:"Only in selected resume",lines:removed},{label:"Only in this resume",lines:added}].map(({label,lines}) =>
      lines.length > 0 && <div key={label}><strong>{label}</strong><ul>{lines.map((line,i) => <li key={i}>{line}</li>)}</ul></div>)}
    <Link href={savedRunHistoryHref(previous, { restore: true })} prefetch={false}>Open selected resume</Link>
  </>;
}
