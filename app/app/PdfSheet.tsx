import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

// Render only our own exported file. Keep the original blob available to
// download even when the device cannot run the PDF worker.
export function PdfSheet({ file }: { file: Blob }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState(0);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    let closed = false;
    let task: PDFDocumentLoadingTask | undefined;
    async function open() {
      const [pdf, data] = await Promise.all([import("pdfjs-dist"), file.arrayBuffer()]);
      if (closed) return;
      pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      task = pdf.getDocument({ data, useWasm: false, useSystemFonts: true });
      const document = await task.promise;
      if (!closed) setDoc(document);
    }
    open().catch(() => { if (!closed) setFailed(true); });
    return () => { closed = true; void task?.destroy().catch(() => {}); };
  }, [file]);

  useEffect(() => {
    const paper = canvas.current;
    if (!doc || !paper) return;
    let closed = false;
    let rendering: RenderTask | undefined;
    async function draw(doc: PDFDocumentProxy, paper: HTMLCanvasElement) {
      const leaf = await doc.getPage(page);
      if (closed) return;
      const viewport = leaf.getViewport({ scale: 2.5 });
      paper.width = Math.ceil(viewport.width);
      paper.height = Math.ceil(viewport.height);
      rendering = leaf.render({ canvas: paper, viewport });
      await rendering.promise;
      if (!closed) {
        setReady(page);
        paper.parentElement?.scrollTo(0,0);
        leaf.cleanup();
      }
    }
    draw(doc,paper).catch(() => { if (!closed) setFailed(true); });
    return () => { closed = true; rendering?.cancel(); };
  }, [doc,page]);

  if (failed) return <p role="status">This browser couldn’t display the pages here. Open the PDF in a new tab or download it to review.</p>;
  return <div className="proof-viewer">
    <div className="reader-controls">
      {doc && doc.numPages > 1 && <button type="button" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>}
      <span aria-live="polite">{doc && ready === page ? "Page " + page + " of " + doc.numPages : "Rendering page…"}</span>
      {doc && doc.numPages > 1 && <button type="button" disabled={page === doc.numPages} onClick={() => setPage(page+1)}>Next</button>}
      {ready === page && <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? "Fit page" : "Zoom in"}</button>}
    </div>
    <div className="rf-proof-viewport" tabIndex={0} role="region" aria-label="PDF preview" data-zoom={zoom}>
      <canvas ref={canvas} hidden={ready !== page} aria-label={"PDF page " + page}/>
    </div>
  </div>;
}
