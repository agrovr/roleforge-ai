"use client";

import Link from "next/link";
import { type RefObject, useState } from "react";
import { FormatDialog, type FormatViewer } from "./FormatDialog";
import { ResumePreview } from "./ResumePreview";
import { RESUME_TEMPLATES, getResumeTemplate, type ResumeTemplateSlug } from "../lib/resumeTemplates";
import { validateResumeUpload } from "../lib/resumeUpload";

export function PasteResumeInput({ maxBytes, onUse }: { maxBytes: number; onUse: (file: File) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return <details className="studio-paste-resume"><summary>Paste resume text instead</summary>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!text.trim()) { setError("Paste your resume text first."); return; }
      const file = new File([text.trim()], "Pasted resume.txt", { type: "text/plain" });
      const validation = validateResumeUpload(file, { maxBytes, allowedFormats: ["txt"] });
      if (!validation.valid) { setError(validation.message); return; }
      setError(""); onUse(file);
    }}>
      <label htmlFor="pastedResumeText">Resume text</label>
      <textarea id="pastedResumeText" value={text} onChange={(event) => { setText(event.target.value); setError(""); }} aria-invalid={Boolean(error)} aria-describedby={error ? "pastedResumeHint pastedResumeError" : "pastedResumeHint"} rows={7} />
      <p id="pastedResumeHint">Your text will be read as a TXT resume using the same upload checks.</p>
      {error && <p id="pastedResumeError" role="alert">{error}</p>}
      <button className="primary-button" type="submit">Use this resume text</button>
    </form>
  </details>;
}

const featured: ResumeTemplateSlug[] = ["classic", "editorial", "engineer", "modern", "student", "hybrid"];
const formats = [...featured.map(getResumeTemplate), ...RESUME_TEMPLATES.filter(item => !featured.includes(item.slug))];

const cues: Record<ResumeTemplateSlug, string> = {
  classic: "Left aligned · classic sans",
  modern: "Centered header · cool slate",
  engineer: "Compact spacing · navy",
  editorial: "Italic serif · sage",
  student: "Open spacing · forest",
  hybrid: "Balanced spacing · plum",
  impact: "Bold headline · rust",
  compact: "Narrow margins · tight spacing",
  executive: "Large serif · wide margins",
  academic: "Traditional serif · ink blue",
};

type PreviewRef = RefObject<FormatViewer | null>;

export function FirstRunWelcome({ selected, viewer, roleFirst }: {
  selected: ResumeTemplateSlug;
  viewer: PreviewRef;
  roleFirst: boolean;
}) {
  const format = getResumeTemplate(selected);
  const resume = { title: "Add your resume", detail: "Upload a file or paste the text you want to work from." };
  const role = { title: "Choose a role", detail: "Paste a job description or a public posting link." };
  const steps = roleFirst ? [role, resume] : [resume, role];
  return (
    <div className="studio-first-welcome">
      <div className="first-run-top">
        <div className="eyebrow proof-label">Resume studio</div>
        <button type="button" className="first-run-format" aria-haspopup="dialog"
          onClick={() => viewer.current?.open(selected)}>
          <span>Format</span> {format.name} <span aria-hidden="true">&#8599;</span>
        </button>
      </div>
      {roleFirst ? <h1>Start with the <em>role.</em></h1> : <h1>Start with your <em>resume.</em></h1>}
      <div className="first-run-intro">
        <p>{roleFirst ? "Paste the job description or a public posting link, then add your resume." : "Upload a file or paste your text. You’ll add the job description next."}</p>
        <details className="first-run-tour">
          <summary>How it works</summary>
          <ol>
            {[
              ...steps,
              { title: "Tailor your draft", detail: "Review the suggested edits and check them against your experience." },
              { title: "Export your resume", detail: "Download your finished draft and check the layout before you apply." },
            ].map(step => (
              <li key={step.title}><strong>{step.title}</strong><p>{step.detail}</p></li>
            ))}
          </ol>
          <p>If a job link fails, paste the responsibilities and requirements. <a href="/guides" target="_blank" rel="noopener noreferrer">See resume examples (new tab)</a></p>
        </details>
      </div>
    </div>
  );
}

export function StudioFirstRunGuide({ selected, onSelect, viewer }: { viewer: PreviewRef; selected: ResumeTemplateSlug; onSelect: (slug: ResumeTemplateSlug) => void }) {
  const [expanded, setExpanded] = useState(!featured.includes(selected));

  const visible = expanded ? formats : formats.filter(item => featured.includes(item.slug) || item.slug === selected);

  return <div className="studio-first-guide">
    <section aria-labelledby="studio-template-title">
      <div className="studio-first-heading">
        <div><span className="eyebrow">Example layouts</span><h2 id="studio-template-title">Choose your format</h2></div>
        <Link href="/templates" prefetch={false}>Template library &#8594;</Link>
      </div>
      <div className="studio-first-templates" id="studio-formats">
        {visible.map(template => (
          <div className="format-choice" key={template.slug}>
            <button type="button" aria-pressed={selected === template.slug} onClick={() => onSelect(template.slug)}>
              <div className="studio-first-template-preview" aria-hidden="true">
                <ResumePreview variant={template.variant} name={template.previewName} role={template.previewRole} />
              </div>
              <strong>{template.name}{selected === template.slug && <span aria-hidden="true"> &#10003;</span>}</strong>
              <small>{template.tag}</small>
              <small>{cues[template.slug]}</small>
            </button>
            <button className="format-zoom" type="button" aria-label={`Preview ${template.name}`} aria-haspopup="dialog"
              onClick={() => viewer.current?.open(template.slug)}>
              <svg width="19" height="19" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6" /><path d="M12.5 12.5 18 18M5 8h6M8 5v6" />
              </svg>
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="format-more" aria-controls="studio-formats" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show fewer formats" : `Show all ${formats.length} formats`}
      </button>
    </section>
    <p className="studio-first-note" aria-live="polite"><strong>{getResumeTemplate(selected).name}</strong> selected. Examples use sample text. Your content determines the final page length.</p>
    <FormatDialog ref={viewer} formats={formats} onSelect={onSelect} />
  </div>;
}
