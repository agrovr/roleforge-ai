import { useEffect, useRef, useState } from "react";
import { RESUME_TEMPLATES, type ResumeTemplateSlug } from "../lib/resumeTemplates";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import { PdfSheet } from "./PdfSheet";
import { changedLines } from "../lib/projectHome";

type Props = {
  text: string;
  original: string;
  selected: ResumeTemplateSlug;
  supported: string[];
  create: (copy: string, slug: ResumeTemplateSlug) => Promise<string>;
};

export function ProofDialog({ text, original, selected, supported, create }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const templates = RESUME_TEMPLATES.filter(item => !supported.length || supported.includes(item.slug));
  const [slug, setSlug] = useState(selected);
  const [copy, setCopy] = useState("");
  const [proof, setProof] = useState<{url:string; file:Blob}>();
  const pdf = proof?.url;
  const [downloaded, setDownloaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const template = templates.find(item => item.slug === slug) ?? templates[0];
  const changes = original && copy ? changedLines(original, copy) : null;

  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf); }, [pdf]);
  useEffect(() => {
    const generation = request;
    return () => { generation.current++; };
  }, []);

  function invalidate() {
    request.current++;
    setPending(false);
    setProof(undefined);
    setDownloaded(false);
    setError("");
  }

  async function render() {
    if (!template || !copy.trim() || pending) return;
    const id = ++request.current;
    setPending(true);
    setError("");
    try {
      const url = await create(copy, template.slug);
      if (id !== request.current) return;
      const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (await blob.slice(0, 5).text() !== "%PDF-") throw new Error();
      if (id === request.current) {
        const file = blob.slice(0, blob.size, "application/pdf");
        setProof({url:URL.createObjectURL(file),file});
        dialog.current?.scrollTo({top:0});
      }
    } catch {
      if (id === request.current) setError("Couldn’t prepare this PDF. Your edits are still here. Please try again.");
    } finally {
      if (id === request.current) setPending(false);
    }
  }

  return <>
    <button type="button" className="ghost-button" data-proof-open disabled={!template} onClick={() => {
      setCopy(text); setSlug(selected); dialog.current?.showModal();
    }}>Review PDF</button>
    <dialog className="rf-proof-dialog" ref={dialog} aria-labelledby="proof-title"
      onClose={() => { invalidate(); setCopy(""); }}>
      <header><h2 id="proof-title">{pdf ? downloaded ? "Download started" : "Your PDF is ready" : "Review a PDF copy"}</h2>
        <button type="button" className="ghost-button" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <p>{pdf ? "Preview and download use the same file. Your saved resume stays unchanged." : "Start with your reviewed wording. Edits here apply only to this PDF, so download it before closing."}</p>
      {!pdf && <div className="proof-styles" role="group" aria-label="Choose a PDF layout">
        {templates.map(item => <button type="button" key={item.slug} disabled={pending}
          aria-pressed={item.slug===template?.slug} onClick={() => {invalidate();setSlug(item.slug);}}>
          <span className={"layout-mini " + item.variant} aria-hidden="true"><b>Aa</b><i/><i/><i/><i/></span>
          <span>{item.name}</span>
        </button>)}
      </div>}
      <div className="rf-proof-controls">
        <label>Layout <select disabled={pending} value={template?.slug} onChange={event => {
          const choice = templates.find(item => item.slug === event.target.value);
          if (choice) { invalidate(); setSlug(choice.slug); }
        }}>{templates.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
        {pdf ? <>
          <button type="button" className="ghost-button" onClick={invalidate}>Edit copy</button>
          <a className="primary-button" download="Resume.pdf" href={pdf} onClick={() => setDownloaded(true)}><RoleForgeIcon name="download" size={16}/>Download this PDF</a>
        </> : <button type="button" className="primary-button" disabled={!copy.trim() || pending} onClick={render}>
          {pending ? "Preparing PDF…" : "Preview PDF"}
        </button>}
      </div>
      <p role="status">{downloaded ? "Check Downloads for Resume.pdf. You can download it again or edit another copy." : template?.detail}</p>
      {error && <p role="alert">{error}</p>}
      {proof && pdf ? <>
        <PdfSheet key={pdf} file={proof.file} />
        <a className="proof-in-tab" href={pdf} target="_blank" rel="noopener noreferrer">Open PDF in a new tab ↗</a>
      </> : <>
        {changes && <details>
          <summary>Compare wording with original · {changes.added.length} new lines · {changes.removed.length} removed</summary>
          <p>Line order is ignored. Check the wording before you export.</p>
          {[{ label: "Original", lines: changes.removed }, { label: "Current copy", lines: changes.added }].map(({label, lines}) =>
            lines.length > 0 && <section key={label}><strong>{label}</strong>
              <ul>{lines.map((line,i) => <li key={i}>{line}</li>)}</ul>
            </section>)}
        </details>}
        {copy !== text && <button type="button" className="ghost-button" disabled={pending} onClick={() => setCopy(text)}>Reset PDF edits</button>}
        <label>Resume text<textarea value={copy} disabled={pending} onChange={event => setCopy(event.target.value)} /></label>
      </>}
    </dialog>
  </>;
}