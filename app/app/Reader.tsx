"use client";

import { useEffect, useRef, useState } from "react";
import { RoleForgeIcon } from "../components/RoleForgeIcons";
import { buildPlainResumePreview } from "../lib/previewResume";

// A typeset reading view. Page breaks here depend on the reader size. Only
// the downloaded PDF (shown by ProofDialog) has the exact template layout.
export function Reader({text, original}: {text:string; original:string}) {
  const modal = useRef<HTMLDialogElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [source, showSource] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(1);

  useEffect(() => {
    const el = book.current;
    if (!el || !open) return;
    const measure = () => {
      if (!el.clientWidth) return;
      setTotal(Math.max(1,Math.round((el.scrollWidth + 48) / (el.clientWidth + 48))));
      el.scrollLeft = 0;
      setPage(1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts.addEventListener("loadingdone",measure);
    return () => { observer.disconnect(); document.fonts.removeEventListener("loadingdone",measure); };
  }, [open,source,text]);

  function go(n: number) {
    const el = book.current;
    if (!el || n < 1 || n > total) return;
    el.scrollLeft = (n - 1) * (el.clientWidth + 48);
    setPage(n);
  }

  return <>
    <button type="button" className="reader-trigger" aria-label="Read resume" aria-haspopup="dialog" onClick={() => {
      showSource(false); setOpen(true); modal.current?.showModal();
    }}><RoleForgeIcon name="file" size={16}/>Reader</button>
    <dialog className="rf-reader" aria-label="Read resume" ref={modal} onClose={() => setOpen(false)}
      onKeyDown={e => { if (e.key==="ArrowRight" || e.key==="ArrowLeft") {
        e.preventDefault(); go(page + (e.key==="ArrowRight" ? 1 : -1));
      }}}>
      <header><strong>{source ? "Original" : "Your draft"}</strong>
        {original && <button type="button" onClick={() => showSource(!source)}>View {source ? "draft" : "original"}</button>}
        <button type="button" onClick={() => modal.current?.close()}>Close</button>
      </header>
      <div className="reader-leaf"><div className="reader-columns" ref={book}>
        {open && (source ? original : text).split(/\r?\n/).flatMap(line => buildPlainResumePreview(line).lines)
          .map(({kind,text}, i) => <p key={i} className={i === 0 ? "name" : kind}>{text}</p>)}
      </div></div>
      <div className="reader-controls"><button type="button" disabled={page===1} onClick={() => go(page-1)}>Previous</button>
        <span aria-live="polite">Page {page} of {total}</span>
        <button type="button" disabled={page===total} onClick={() => go(page+1)}>Next</button>
      </div>
      <p>Reading layout · Use Review PDF for exact page breaks.</p>
    </dialog>
  </>;
}
