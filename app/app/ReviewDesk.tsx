"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildPlainResumePreview } from "../lib/previewResume";
import { changedPassages, chosen, excerpt, passages, reviewedText, type Choice } from "../lib/studioEdits";
import { PaperSwift } from "../components/PaperSwift";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import { clearReview, decisions, guidance, initial, jobEvidence, readJournal, record, reviewKey, revision, storeJournal, type Journal } from "../lib/reviewJournal";
import type { ExportFormat } from "../lib/exportFormats";

export function ReviewLandscape({ title, name }: { title: string; name: string }) {
  const [job, employer] = title.split(/\s+at\s+/i, 2);
  const words = job.split(" ");
  const last = words.pop();
  return <div className="review-landscape">
    <svg className="review-hills" viewBox="0 0 690 160" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <circle fill="#ffcd97" cx="478" cy="104" r="72"/>
      <path fill="#fff" opacity=".7" d="M290 95l54-18 78 18zm220-38 56-16 89 16z"/>
      <path fill="#bcc0f8" d="M0 160l214-59 106 17 86-35 117 30 94-75 73 13v109"/>
      <path fill="#8d91e1" d="M120 160l165-47 72 17 144-44 56 10 76-60 57-27v151"/>
      <path fill="#d5d8ff" d="M409 114l92-28-40 31 59-18-14 21zm148-18 76-60-38 49 40-19-26 45z"/>
      <path fill="#585ab2" d="M223 160l151-39 84 12 58-32 41 17 133-67v109"/>
      <path fill="#343770" d="M396 160l120-59-33 47 207-75v87"/>
      <path fill="#21284d" d="M515 160l175-54v54"/>
    </svg>
    <PaperSwift />
    <div><span className="review-label">Resume review</span>
      <h1 title={title}>{words.join(" ")} <em>{last}</em></h1>
      <p>{employer ? employer + " · " : ""}{name}</p>
    </div>
  </div>;
}

const tools = [
  ["changes", "Edits"], ["ats", "Job fit"], ["cover", "Cover letter"], ["interview", "Interview"],
] as const;
type Tool = typeof tools[number][0];

export function ReviewTools({ active, select }: { active: Tool; select: (value: Tool) => void }) {
  return <nav aria-label="Review tools" className="desk-tabs">
    {tools.map(([key,label], i) => <button type="button" key={key} aria-pressed={active === key}
      onClick={() => select(key)} onKeyDown={event => {
        const index = ({ArrowLeft: (i + 3) % 4, ArrowRight: (i + 1) % 4, Home: 0, End: 3} as Record<string,number>)[event.key];
        if (index === undefined) return;
        event.preventDefault();
        select(tools[index][0]);
        event.currentTarget.parentElement?.querySelectorAll("button")[index]?.focus();
      }}>{label}</button>)}
  </nav>;
}

type Store = { key: string; version: string; raw: string | null; log: Journal; state: "local" | "saved" | "error" | "restored" };
const blank: Store = { key: "", version: "", raw: null, log: initial, state: "local" };

export function useStudioReview(source: string, draft: string, truncated: boolean, scope?: string, runId?: string) {
  const parts = useMemo(() => passages(source,draft,truncated), [source,draft,truncated]);
  const edits = useMemo(() => changedPassages(parts), [parts]);
  const key = edits.length ? reviewKey(scope, runId) : "";
  const [store, setStore] = useState(blank);
  const [index, visit] = useState<number | null>(null);
  const [versionId, reload] = useState(0);
  const [file, setFile] = useState<{ url: string; format: ExportFormat; text: string; template: string }>();
  const [mobilePaper, showPaper] = useState(false);
  const [clean, showClean] = useState(false);
  const [notice, announce] = useState("");
  const reset = useCallback(() => {
    setStore(blank); visit(null); reload(n => n+1); announce(""); setFile(undefined); showPaper(false); showClean(false);
  }, []);
  useEffect(() => {
    if (!key) return;
    let stale = false;
    revision(parts).then(version => {
      if (stale) return;
      const raw = localStorage.getItem(key);
      const log = readJournal(raw, version, edits.length);
      setStore({ key, raw, version, log, state: raw ? "restored" : "local" });
    }).catch(() => { if (!stale) setStore({ ...blank, key, state:"error" }); });
    return () => { stale = true; };
  }, [key, parts, edits.length, versionId]);
  const loading = !!key && key !== store.key;
  const { log } = store.key === key ? store : blank;
  const choices = useMemo(() => decisions(log, edits.length), [log, edits.length]);
  const active = index !== null && index < edits.length ? index : choices.indexOf(undefined);
  const part = parts[edits[active]];
  const text = useMemo(() => choices.some(c => c && c !== "apply") ? reviewedText(parts,choices) : draft, [choices,parts,draft]);

  function save(next: Journal) {
    if (loading) return;
    const current = store.key === key ? store : blank;
    try {
      if (!key) { setStore({ ...blank, log: next }); return; }
      const raw = storeJournal(localStorage, key, current.version, current.raw, next);
      setStore({ ...current, raw, log: next, state:"saved" });
    } catch { setStore({ ...current, state:"error", log:next }); }
  }
  function select(i: number) { visit(i); showClean(false); showPaper(false); announce(""); }
  function choose(choice: Choice) {
    if (!part || loading) return;
    save(record(log, active, choice)); visit(null); showClean(false);
    announce(choice === "keep" ? "Original kept." : choice === "apply" ? "Edit applied." : "Your wording applied.");
  }
  function move(step: -1 | 1) {
    const cursor = log.cursor + step;
    if (cursor < 0 || cursor > log.steps.length) return;
    save({ ...log, cursor });
    visit(step === -1 ? log.steps[cursor].at : null); showClean(false);
    announce(step === -1 ? "Decision undone." : "Decision restored.");
  }
  function clear() {
    if (key && runId) {
      try {
        if (localStorage.getItem(key) !== store.raw || !clearReview(scope,runId)) {
          announce("The saved review changed in another tab. Reopen it before clearing."); return;
        }
      } catch { announce("Could not clear this review on this device."); return; }
    }
    reset();
  }
  return { text, parts, choices, part, active, edits, file, setFile, reset, mobilePaper, showPaper, clean, showClean,
    log, select, choose, move, clear, loading, state:store.state, notice, key, modified: text !== draft, full: Boolean(source) && !truncated };
}
type Review = ReturnType<typeof useStudioReview>;

function reviewLines(review: Pick<Review, "parts" | "choices" | "edits">) {
  const lines: { text:string; kind:string; edit?:number; before?:string }[] = [];
  for (const [i, part] of review.parts.entries()) {
    const edit = review.edits.indexOf(i);
    const value = chosen(part, review.choices[edit]);
    const rows = value.split(/\r?\n/).flatMap(row => buildPlainResumePreview(row).lines);
    const change = edit >= 0 ? excerpt(part.before, part.after) : null;
    const first = change && buildPlainResumePreview(change.next).lines[0]?.text;
    const start = Math.max(0, rows.findIndex(line => line.text === first));
    const before = change && !change.old.includes("\n") && !change.next.includes("\n") && first && rows[start]?.text === first
      ? buildPlainResumePreview(change.old).lines[0]?.text : undefined;
    rows.forEach((row,j) => lines.push(j === start && edit >= 0 ? { ...row, edit, before } : row));
  }
  return lines;
}

// Keep common text readable and mark only the changed phrase.
function Wording({before, after}: {before:string; after:string}) {
  const a = before.split(/\s+/), b = after.split(/\s+/);
  let left = 0, right = 0;
  while (left < Math.min(a.length,b.length) && a[left] === b[left]) left++;
  while (right < Math.min(a.length,b.length) - left && a[a.length-1-right] === b[b.length-1-right]) right++;
  const removed = a.slice(left,a.length-right).join(" "), added = b.slice(left,b.length-right).join(" ");
  return <>{left > 0 && b.slice(0,left).join(" ") + " "}{removed && <del>{removed}</del>}{removed && added && " "}
    {added && <ins>{added}</ins>}{right > 0 && " " + b.slice(-right).join(" ")}</>;
}

export function ReadingCopy({ review, onVisit }: { review: Review; onVisit: () => void }) {
  const paper = useRef<HTMLDivElement>(null);
  const { parts, choices, edits } = review;
  const lines = useMemo(() => reviewLines({parts,choices,edits}), [parts, choices, edits]);
  useEffect(() => {
    const container = paper.current;
    const mark = container?.querySelector<HTMLElement>("[data-mark]");
    if (!container || review.clean) return;
    if (!mark) { container.scrollTop = 0; return; }
    const offset = mark.getBoundingClientRect().top - container.getBoundingClientRect().top;
    if (offset < 16 || offset + mark.offsetHeight > container.clientHeight - 24)
      container.scrollTop = Math.max(0, offset - 90 + container.scrollTop);
  }, [review.active,review.mobilePaper,review.clean,review.notice]);
  return <div className="desk-sheet">
    <svg className="desk-clip" viewBox="0 0 32 66" fill="none" aria-hidden="true">
      <path d="M22 24v29a9 9 0 1 1-18 0V16a12 12 0 1 1 24 0v32a6 6 0 1 1-12 0V21" stroke="#ad875c" strokeWidth="2.6" strokeLinecap="round"/>
    </svg>
    <div className="desk-paper" ref={paper} tabIndex={0} role="region" aria-label="Resume reading copy">
      {lines.map((line,i) => {
        const n = line.edit;
        const marked = !review.clean && n === review.active;
        return <p className={i === 0 ? "paper-name" : line.kind === "heading" ? "paper-heading"
          : line.kind === "bullet" ? "paper-bullet" : i < 4 && /@|\d{3}[- )]/.test(line.text) ? "paper-contact" : "paper-line"}
          key={i} data-mark={marked ? n + 1 : undefined}>
          {marked && line.before && !choices[n] ? <Wording before={line.before} after={line.text}/> : line.text}
          {!review.clean && n !== undefined && <button type="button" className="margin-edit" data-done={!!choices[n]} aria-label={"Review edit " + (n+1)}
            aria-current={marked} onClick={() => { review.select(n); onVisit(); }}>
            {choices[n] && !marked ? <RoleForgeIcon name="check" size={15}/> : n + 1}</button>}
        </p>;
      })}
    </div>
  </div>;
}
function Revision({before, after}: {before:string; after:string}) {
  const oldWords = new Set(before.toLowerCase().split(/\s+/));
  return <div className="desk-comparison">
    <span className="review-label">Original</span><p>{before || "No previous wording"}</p>
    <span className="review-label"><RoleForgeIcon name="sparkle" size={16}/> Suggested</span>
    <p>{after ? after.split(/(\s+)/).map((term,i) => term.trim() && !oldWords.has(term.toLowerCase())
      ? <mark key={i}>{term}</mark> : term) : "Remove this passage"}</p>
  </div>;
}

export function EditReview({ review, busy, goToFit, target }: {
  review: Review; busy: boolean; goToFit: () => void; target: string;
}) {
  const { part, choices, edits, active, log, loading, notice } = review;
  const [writing, write] = useState<number | null>(null);
  const [pending, update] = useState<Record<number,string>>({});
  const [confirm, ask] = useState(false);
  const diff = part ? excerpt(part.before, part.after) : null;
  const count = edits.length;
  const done = choices.filter(Boolean).length;
  const editing = writing === active && !!part;
  const [title, reason] = diff ? guidance(part.section,diff.old,diff.next) : [];
  const quote = diff && jobEvidence(target, diff.next);
  const custom = part ? pending[active] ?? chosen(part, choices[active]) : "";
  const disabled = busy || loading;
  function choose(choice: Choice) {
    write(null);
    update(current => { const next = {...current}; delete next[active]; return next; });
    review.choose(choice);
  }
  const undo = <div className="desk-undo">
    <button type="button" disabled={disabled || !log.cursor} onClick={() => { write(null); review.move(-1); }}>Undo</button>
    <button type="button" disabled={disabled || log.cursor === log.steps.length} onClick={() => { write(null); review.move(1); }}>Redo</button>
  </div>;

  return <div className="desk-edits">
    {count > 0 && <>
      <div className="desk-progress"><span>{part ? "Edit " + (active + 1) + " of " + count + " · " + part.section : done+" of "+count+" reviewed"}</span>{undo}</div>
      <div className="desk-track" aria-hidden="true">{edits.map((i,n) => <span key={i} data-state={n === active ? "current" : choices[n] ? "done" : undefined}/>)}</div>
    </>}
    <div aria-live="polite" aria-atomic="true">
      <h2 tabIndex={-1}>{loading ? "Opening your review…" : part ? editing ? "In your own words" : title :
        count ? "Review complete" : review.full ? "Wording preserved" : "Review your draft"}</h2>
      {notice && <span className="desk-notice" key={log.cursor}>{notice}</span>}
    </div>
    {!loading && (part && diff ? <>
      {editing ? <label className="word-editor">Edit the full passage, including any headings
        <textarea rows={7} value={custom} disabled={busy} onChange={e => update({...pending,[active]:e.target.value})} />
      </label> : <>
        <p>{reason}</p>
        <div className="review-phrase">
          {diff.old && diff.next && !diff.old.includes("\n") && !diff.next.includes("\n")
            ? <Wording before={diff.old.replace(/^[-•*]\s+/,"")} after={diff.next.replace(/^[-•*]\s+/,"")}/> : <Revision before={diff.old} after={diff.next}/>}
        </div>
        {typeof choices[active] === "object" && <details className="local-copy"><summary>Your wording</summary><p>{custom}</p></details>}
        {quote && <div className="job-quote"><strong><RoleForgeIcon name="briefcase" size={15}/>From the job posting</strong><blockquote>“{quote}”</blockquote></div>}
      </>}
      <div className="desk-actions">
        {editing ? <>
          <button type="button" onClick={() => {write(null); update(current => { const next = {...current}; delete next[active]; return next; });}}>Cancel</button>
          <button type="button" disabled={disabled || !custom.trim() || custom.length>60000} onClick={() => choose({ custom:custom.trim() })}>Use my version</button>
        </> : <>
          <button type="button" disabled={disabled} onClick={() => choose("keep")}>Keep original</button>
          <button type="button" disabled={disabled} onClick={() => choose("apply")}><RoleForgeIcon name="check" size={15}/>Apply edit</button>
        </>}
      </div>
      {!editing && <button type="button" disabled={disabled} className="write-own" onClick={() => write(active)}><RoleForgeIcon name="edit" size={15}/>Write my own</button>}
      {editing && custom.length > 60000 && <p role="alert">Shorten this passage to 60,000 characters.</p>}
    </> : <>
      <p>{count ? choices.filter(c => c === "apply").length+" applied · "+choices.filter(c => c === "keep").length+" kept · "+choices.filter(c => typeof c==="object").length+" rewritten"
        : review.full ? "The draft matches your original. Review the notes below before exporting."
        : "The complete original is unavailable for comparison. Use Review PDF to edit a copy."}</p>
      <button type="button" className="desk-fit" onClick={goToFit}>Check job fit <RoleForgeIcon name="arrow" size={15}/></button>
    </>)}
    {count>0 && !loading && <>
      <p className="save-description">{review.state === "error" ? "Changes aren’t saved. Another tab may have edited this draft or browser storage is unavailable. Export this copy before leaving." :
        review.state === "saved" || review.state === "restored" ? (review.state === "saved" ? "Saved" : "Restored") + " in this browser. Reopen this run in History. Your original download stays unchanged." :
        review.key ? "The preview includes suggestions. Decisions and rewrites save in this browser only." : "The preview includes suggestions. Export your changes before leaving."}</p>
      <details className="decision-list">
        <summary>Review decisions · {done}/{count}</summary>
        {edits.map((i,n) => <button type="button" key={i} onClick={() => {review.select(n);write(null);}} aria-current={n===active}>
          {n+1}. {review.parts[i].section}<span>{choices[n]==="apply"?"Applied":choices[n]==="keep"?"Kept":choices[n]?"Rewritten":"Pending"}</span>
        </button>)}
        {log.steps.length > 0 && (!confirm ? <button type="button" onClick={() => ask(true)}>Clear review on this device</button> :
          <div className="desk-actions"><button type="button" onClick={() => ask(false)}>Cancel</button>
            <button type="button" onClick={() => {ask(false); write(null); update({}); review.clear();}}>Clear decisions</button></div>)}
      </details>
    </>}
  </div>;
}
