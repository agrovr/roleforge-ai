import { useEffect, useRef, useState } from "react";
import { RESUME_TEMPLATES, type ResumeTemplateSlug } from "../lib/resumeTemplates";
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
  const [pdf, setPdf] = useState("");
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
    setPdf("");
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
      if (id === request.current) setPdf(URL.createObjectURL(blob.slice(0, blob.size, "application/pdf")));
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
      <header><h2 id="proof-title">Review a PDF copy</h2>
        <button type="button" className="ghost-button" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <p>Edits apply only to this PDF. Download it before closing. Your saved resume stays unchanged.</p>
      <div className="rf-proof-controls">
        <label>Layout <select value={template?.slug} onChange={event => {
          const choice = templates.find(item => item.slug === event.target.value);
          if (choice) { invalidate(); setSlug(choice.slug); }
        }}>{templates.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
        {pdf ? <>
          <button type="button" className="ghost-button" onClick={invalidate}>Edit copy</button>
          <a className="primary-button" download="Resume.pdf" href={pdf}>Download this PDF</a>
        </> : <button type="button" className="primary-button" disabled={!copy.trim() || pending} onClick={render}>
          {pending ? "Preparing PDF…" : "Preview PDF"}
        </button>}
      </div>
      <p role="status">{template?.detail}</p>
      {error && <p role="alert">{error}</p>}
      {pdf ? <iframe title="PDF ready to download" src={pdf} /> : <>
        {changes && <details>
          <summary>Compare wording with original · {changes.added.length} new lines · {changes.removed.length} removed</summary>
          <p>Line order is ignored. Check the wording before you export.</p>
          {[{ label: "Original", lines: changes.removed }, { label: "Current copy", lines: changes.added }].map(({label, lines}) =>
            lines.length > 0 && <section key={label}><strong>{label}</strong>
              <ul>{lines.map((line,i) => <li key={i}>{line}</li>)}</ul>
            </section>)}
        </details>}
        {copy !== text && <button type="button" className="ghost-button" disabled={pending} onClick={() => setCopy(text)}>Reset to tailored wording</button>}
        <label>Resume text<textarea value={copy} disabled={pending} onChange={event => setCopy(event.target.value)} /></label>
      </>}
    </dialog>
  </>;
}