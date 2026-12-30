"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { PdfSheet } from "../app/PdfSheet";
import { exampleTarget, maya } from "../lib/studioSample";
import { RoleForgeIcon } from "./RoleForgeIcons";

const views = [
  ["resume", "doc", "Resume"],
  ["target", "target", "Job target"],
  ["tailor", "sparkle", "Review"],
  ["history", "layers", "History"],
] as const;

const checks = [
  ["Check the result", "The original gives the 24% increase, so Maya can keep it."],
  ["Check target terms", "Onboarding, trial signups and Figma match the posting. Maya’s resume doesn’t mention A/B testing."],
  ["Credit the team", "The growth team helped with the redesign. Keep that context in the rewrite."],
] as const;

const versions = [
  ["Growth Designer", "Juniper Studio", "Essential", maya.lead + maya.rest],
  ["Product Designer", "Juniper Studio", "Professional", maya.original],
] as const;

const samplePdf = "/maya-chen-sample.pdf";

function SampleProof() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<Blob>();
  const [failed, setFailed] = useState(false);

  async function openSample() {
    dialog.current?.showModal();
    if (file) return;
    setFailed(false);
    try {
      const response = await fetch(samplePdf, { credentials: "omit" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) throw Error();
      setFile(await response.blob());
    } catch {
      setFailed(true);
    }
  }

  return <>
    <button type="button" className="sample-proof-open" aria-describedby="sample-pdf-note" aria-haspopup="dialog" onClick={openSample}>
      <RoleForgeIcon name="file" size={17}/>Preview sample PDF
    </button>
    <dialog ref={dialog} className="sample-proof" aria-labelledby="sample-document">
      <header>
        <h3 id="sample-document">Maya’s sample PDF</h3>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close PDF preview"><RoleForgeIcon name="x"/></button>
      </header>
      <p>This example uses the suggested edit in the Essential template. Your practice edits stay in the demo.</p>
      {file ? <PdfSheet file={file}/> : <p role="status">{failed ? "Preview unavailable. Try opening the file directly." : "Opening sample…"}</p>}
      <a href={samplePdf} target="_blank" rel="noopener noreferrer">Open PDF in a new tab <RoleForgeIcon name="arrow" size={16}/></a>
    </dialog>
  </>;
}

export function LandingStudioDemo({ studioHref }: { studioHref: string }) {
  const [activeView, selectView] = useState<typeof views[number][0]>("resume");
  const [source, setSource] = useState<"url" | "text">("url");
  const [reviewed, setReviewed] = useState([0]);
  const [version, setVersion] = useState(0);
  const [highlight, setHighlight] = useState(true);
  const [choice, choose] = useState<"original" | "apply" | "write">("original");
  const [words, setWords] = useState(maya.lead + maya.rest);
  const entry = versions[version];
  const writing = choice === "write";
  const draft = choice === "apply" ? maya.lead + maya.rest : writing && words.trim() ? words.trim() : maya.original;

  function reset() {
    selectView("resume");
    setSource("url");
    setReviewed([0]);
    setVersion(0);
    setHighlight(true);
    choose("original");
    setWords(maya.lead + maya.rest);
  }

  return (
    <div className="dash-demo" data-demo-view={activeView} role="group" aria-label="Interactive sample of the RoleForge studio">
      <header className="sample-bar">
        <nav className="dash-demo-tabs" aria-label="Sample studio views">
          {views.map(([id, icon, label]) => (
            <button key={id} type="button" onClick={() => selectView(id)} aria-pressed={activeView === id}>
              <RoleForgeIcon name={icon} size={16}/>{label}
            </button>
          ))}
        </nav>
        <button type="button" className="dash-demo-reset" aria-label="Reset interactive sample" title="Reset interactive sample" onClick={reset}>
          <RoleForgeIcon name="undo" size={16}/><span>Reset</span>
        </button>
      </header>
      <div className="sample-workbench">
        <article className="sample-paper" aria-label="Maya’s resume excerpt">
          <h3>{maya.name}</h3>
          <p>{maya.role} · {maya.location}</p>
          <div className="sample-rule">Experience</div>
          <div className="sample-job"><strong>{maya.role} · {maya.company}</strong><span>{maya.start} – Present</span></div>
          <ul>
            <li><mark data-highlight={highlight}>{activeView === "history" ? entry[3] : draft}</mark></li>
            <li>Ran usability tests with 12 customers and turned the findings into Figma prototypes.</li>
          </ul>
          <div className="sample-rule">Skills</div>
          <p>{maya.skills}</p>
        </article>
        <div className="sample-margin">
          {activeView === "resume" && <>
            <div className="sample-context"><RoleForgeIcon name="target" size={16}/>{maya.target} at Juniper Studio</div>
            <h3>Lead with the result</h3>
            <blockquote><strong>{maya.lead}</strong>{maya.rest}</blockquote>
            <p>The role calls for growth experience. Maya already has the numbers, so move the result up front and keep the team’s contribution.</p>
            <div className="sample-choices" role="group" aria-label="Choose wording">
              <button type="button" aria-pressed={choice === "apply"} onClick={() => choose("apply")}>{choice === "apply" && <RoleForgeIcon name="check" size={16}/>}Apply edit</button>
              <button type="button" aria-pressed={choice === "original"} onClick={() => choose("original")}>Keep original</button>
              <button type="button" aria-pressed={writing} onClick={() => choose("write")}><RoleForgeIcon name="edit" size={15}/>Write my own</button>
            </div>
            {writing && <>
              <div className="sample-live-line" aria-hidden="true">
                <strong>On Maya’s resume</strong>
                <mark data-highlight={highlight}>{draft}</mark>
              </div>
              <label className="sample-write">Your wording
              <textarea rows={3} maxLength={240} value={words} onChange={e => setWords(e.target.value)}/>
              </label>
            </>}
            <p className="sample-feedback" role="status" aria-live="polite">{writing && words.trim() ? "Previewing your wording." : choice === "apply" ? "Edit applied to Maya’s resume." : "Showing the original sentence."}</p>
          </>}
          {activeView === "target" && <>
            <h3>Growth Designer</h3>
            <p>Juniper Studio · Sample posting</p>
            <div className="dash-demo-toggle" role="group" aria-label="Sample target source">
              <button type="button" aria-pressed={source === "url"} onClick={() => setSource("url")}>Public URL</button>
              <button type="button" aria-pressed={source === "text"} onClick={() => setSource("text")}>Pasted text</button>
            </div>
            <p className="sample-source">{source === "url" ? "https://jobs.example.com/growth-designer" : exampleTarget.split("\n").slice(1).join(" ")}</p>
            <p><strong>Role fit</strong> · Maya’s onboarding work shows how she helped more people start a trial. Her Figma tests support the research requirement.</p>
          </>}
          {activeView === "tailor" && <>
            <h3>Review suggestions</h3>
            <p role="status">{reviewed.length} of {checks.length} reviewed</p>
            <div className="sample-list dash-demo-review-list">
              {checks.map(([title, detail], i) => (
                <button key={title} type="button" aria-pressed={reviewed.includes(i)}
                  onClick={() => setReviewed(items => items.includes(i) ? items.filter(item => item !== i) : [...items, i])}>
                  <span>{reviewed.includes(i) && <RoleForgeIcon name="check" size={15}/>}</span>
                  <span><strong>{title}</strong><small>{detail}</small></span>
                </button>
              ))}
            </div>
          </>}
          {activeView === "history" && <>
            <h3>Saved versions</h3>
            <p>Compare two example drafts. Switch back to Resume to continue your edit.</p>
            <div className="sample-list dash-demo-history-list">
              {versions.map(([role, company, template], i) => (
                <button key={role} type="button" aria-pressed={version === i} onClick={() => setVersion(i)}>
                  <span>{version === i && <RoleForgeIcon name="check" size={15}/>}</span>
                  <span><strong>{role}</strong><small>{company} · {template} · {i === 0 ? "Latest" : "Earlier"}</small></span>
                </button>
              ))}
            </div>
            <p role="status">Showing the {entry[0]} wording. Saved format · {entry[2]}.</p>
          </>}
        </div>
      </div>
      <div className="sample-bottom">
        <button type="button" className="sample-highlight" aria-pressed={highlight} onClick={() => setHighlight(!highlight)}>
          <RoleForgeIcon name="edit" size={16}/>{highlight ? "Hide" : "Show"} highlight
        </button>
        <div className="sample-pdf-action">
          <SampleProof/>
          <small id="sample-pdf-note">Fixed example with the suggested edit. Your edits stay here.</small>
        </div>
        <Link href={studioHref} prefetch={false}>Use my resume <RoleForgeIcon name="arrow" size={16}/></Link>
      </div>
    </div>
  );
}
