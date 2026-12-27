"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildPlainResumePreview } from "../lib/previewResume";
import { changedPassages, excerpt, passages, reviewedText, type Choice } from "../lib/studioEdits";
import { PaperSwift } from "../components/PaperSwift";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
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

export function useStudioReview(source: string, draft: string, truncated: boolean) {
  const parts = useMemo(() => passages(source,draft,truncated), [source,draft,truncated]);
  const edits = useMemo(() => changedPassages(parts), [parts]);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [file, setFile] = useState<{ url: string; format: ExportFormat; text: string; template: string }>();
  const [mobilePaper, showPaper] = useState(false);
  const text = useMemo(() => choices.includes("keep") ? reviewedText(parts,choices) : draft, [parts, choices, draft]);
  const reset = useCallback(() => { setChoices([]); setFile(undefined); showPaper(false); }, []);
  const part = parts[edits[choices.length]];
  return { text, parts, choices, setChoices, part, edits, file, setFile, reset, mobilePaper, showPaper,
    modified: text !== draft, full: Boolean(source) && !truncated };
}
type Review = ReturnType<typeof useStudioReview>;

export function ReadingCopy({ review }: { review: Review }) {
  const paper = useRef<HTMLDivElement>(null);
  const active = review.part ? excerpt(review.part.before,review.part.after).next : "";
  const first = buildPlainResumePreview(active).lines[0]?.text;
  useEffect(() => {
    const container = paper.current;
    const mark = container?.querySelector<HTMLElement>("[data-mark]");
    if (!container) return;
    container.scrollTop = mark ? Math.max(0,mark.getBoundingClientRect().top - container.getBoundingClientRect().top - 90 + container.scrollTop) : 0;
  }, [review.part,review.mobilePaper]);
  const lines = useMemo(() => review.text.split(/\r?\n/).flatMap(row => buildPlainResumePreview(row).lines), [review.text]);
  const start = review.part ? review.parts.slice(0,review.edits[review.choices.length]).reduce((sum,p,i) =>
    sum + (review.choices[review.edits.indexOf(i)] === "keep" ? p.before : p.after).split("\n").flatMap(row => buildPlainResumePreview(row).lines).length,0) : 0;
  const current = first ? lines.findIndex((line,i) => i >= start && line.text === first) : -1;
  return <div className="desk-sheet">
    <svg className="desk-clip" viewBox="0 0 32 66" fill="none" aria-hidden="true">
      <path d="M22 24v29a9 9 0 1 1-18 0V16a12 12 0 1 1 24 0v32a6 6 0 1 1-12 0V21" stroke="#ad875c" strokeWidth="2.6" strokeLinecap="round"/>
    </svg>
    <div className="desk-paper" ref={paper} tabIndex={0} role="region" aria-label="Resume reading copy">
      {lines.map((line, i) => <p className={i === 0 ? "paper-name" : line.kind === "heading" ? "paper-heading"
        : line.kind === "bullet" ? "paper-bullet" : i < 4 && /@|\d{3}[- )]/.test(line.text) ? "paper-contact" : "paper-line"}
        key={i} data-mark={current === i ? review.choices.length + 1 : undefined}>{line.text}</p>)}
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

export function EditReview({ review, busy, goToFit }: { review: Review; busy: boolean; goToFit: () => void }) {
  const { part, choices, edits, setChoices } = review;
  const diff = part ? excerpt(part.before, part.after) : null;
  const count = edits.length;
  const title = part?.section === "summary" ? "Refine your introduction" : part?.section === "experience" ?
    "Review your experience" : part?.section === "skills" ? "Check the skills list" : "Review the wording";
  return <div className="desk-edits">
    <div aria-live="polite" aria-atomic="true">
      {part && diff ? <>
        <div className="desk-progress"><span className="review-label">{part.section}</span><span>Edit {choices.length + 1} of {count}</span></div>
        <div className="desk-track" aria-hidden="true">{edits.map((i,index) => <span key={i} data-state={index < choices.length ? "done" : index === choices.length ? "current" : undefined}/>)}</div>
        <h2>{title}</h2>
        <p>The preview includes suggested edits. Keep the original if the new wording changes a fact.</p>
      </> : <>
        <h2>{count ? "Review complete" : review.full ? "Wording preserved" : "Review your draft"}</h2>
        <p>{count ? choices.filter(c => c === "apply").length + " of " + count + " edits applied."
          : review.full ? "The draft matches your original. Review the notes below before exporting."
          : "The complete original is unavailable for comparison. Use Review PDF to edit a copy."}</p>
      </>}
    </div>
    {part && diff ? <div className="desk-box">
      <Revision before={diff.old} after={diff.next} />
      <div className="desk-actions">
        <button type="button" disabled={busy} onClick={() => setChoices([...choices,"keep"])}>Keep original</button>
        <button type="button" disabled={busy} onClick={() => setChoices([...choices,"apply"])}><RoleForgeIcon name="check" size={15}/>Apply edit</button>
      </div>
    </div> : <button className="desk-fit" type="button" onClick={goToFit}>Check job fit <RoleForgeIcon name="arrow" size={15}/></button>}
    {choices.length > 0 && <div className="desk-undo">
      <button type="button" disabled={busy} onClick={() => setChoices(choices.slice(0,-1))}>Undo last decision</button>
      <span role="status">{review.modified ? "Export this copy before leaving. Your saved version stays unchanged." : "Review decisions last until you leave."}</span>
    </div>}
  </div>;
}
