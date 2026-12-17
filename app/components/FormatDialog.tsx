"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import type { RESUME_TEMPLATES, ResumeTemplateSlug } from "../lib/resumeTemplates";
import { ResumePreview } from "./ResumePreview";
import "./format-dialog.css";

export type FormatViewer = { open: (slug: ResumeTemplateSlug) => void };
type Props = {
  ref: Ref<FormatViewer>;
  formats: ReadonlyArray<(typeof RESUME_TEMPLATES)[number]>;
  onSelect: (slug: ResumeTemplateSlug) => void;
};

export function FormatDialog({ ref, formats, onSelect }: Props) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = formats[index] ?? formats[0];
  useImperativeHandle(ref, () => ({
    open(slug) {
      setIndex(Math.max(0, formats.findIndex(item => item.slug === slug)));
      dialog.current?.showModal();
    },
  }), [formats]);

  return (
    <dialog className="format-dialog" ref={dialog} aria-labelledby="format-title">
      <div className="format-toolbar">
        <h3 id="format-title" aria-live="polite">{preview.name} <small>{index + 1} / {formats.length}</small></h3>
        <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}>&#215;</button>
      </div>
      <div className="format-sheet" key={preview.slug} tabIndex={0} role="region" aria-label="Example resume">
        <ResumePreview variant={preview.variant} name={preview.previewName} role={preview.previewRole} />
      </div>
      <div className="format-toolbar">
        <button type="button" aria-label="Previous format" onClick={() => setIndex((index + formats.length - 1) % formats.length)}>&#8592;</button>
        <button type="button" className="format-use" onClick={() => {onSelect(preview.slug); dialog.current?.close();}}>Use {preview.name}</button>
        <button type="button" aria-label="Next format" onClick={() => setIndex((index + 1) % formats.length)}>&#8594;</button>
      </div>
    </dialog>
  );
}
