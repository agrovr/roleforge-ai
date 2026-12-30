import { useState } from "react";
import { jobRequirement } from "../lib/reviewJournal";
import { RoleForgeIcon } from "../components/RoleForgeIcons";

export { exampleResume, exampleTarget } from "../lib/studioSample";

export function FitGuide({target,before,after,missing,matched,issues,changed,advice}:{
  target:string;before?:number;after?:number;missing:string[];matched:string[];issues:number;changed:boolean;advice?:string;
}) {
  const quote = advice ? "" : jobRequirement(target, missing);
  return <div className="job-guide">
    <h2>{missing.length ? "Where to add evidence" : issues ? "Check your formatting" : "Check the fit"}</h2>
    {quote && <blockquote>“{quote}”</blockquote>}
    <p>{advice || (quote ? "Pick a time you did this. Add one bullet describing your part and what changed. Skip it if you haven’t done this work." :
      missing.length ? "Compare your experience with the job requirements. Add a specific example for any skill you can demonstrate." :
      issues ? "Start with the readability notes below. Clear headings and plain text help a parser find your experience." :
      matched.length ? "Check the examples supporting " + matched.slice(0,3).join(", ") + ". A concrete result makes each one more useful." :
      "Compare your first few lines with the main responsibilities in the posting.")}</p>
    {typeof before === "number" && typeof after === "number" && <div className="fit-delta">
      {[before,after].map((n,i) => <div key={i}><span>{i ? "Tailored" : "Original"}</span><meter min="0" max="100" value={n} aria-label={i ? "Tailored job fit" : "Original job fit"}/><b>{n}/100</b></div>)}
    </div>}
    <small>{changed ? "Scores describe the generated draft, before your manual edits." : "Job fit estimates keyword overlap with your target."}</small>
    <a href="#ats"><RoleForgeIcon name="scan" size={14}/>Readability notes</a>
  </div>;
}

function KeywordGroup({ label, words, source }: { label: "Matched" | "Missing"; words: string[]; source: string }) {
  const [expanded, setExpanded] = useState(false);
  const [selected, select] = useState<string>();
  const matched = label === "Matched";
  const context = selected && jobRequirement(source, [selected]);
  const limit = 8;
  return <div className="term-group" data-match={matched}>
    <h3>{label} <span>{words.length}</span></h3>
    {!words.length ? <p>No {matched ? "matching" : "missing"} terms reported.</p> : <>
      <div className="term-list" role="group" aria-label={label + " keywords"}>
        {(expanded ? words : words.slice(0, limit)).map((word, index) =>
          <button key={index} type="button" aria-pressed={selected === word}
            onClick={() => select(selected === word ? undefined : word)}>
            <RoleForgeIcon name={matched ? "check" : "plus"} size={13}/>{word}
          </button>)}
        {words.length > limit && <button type="button" className="term-more" aria-expanded={expanded}
          onClick={() => {
            if (expanded && selected && !words.slice(0, limit).includes(selected)) select(undefined);
            setExpanded(!expanded);
          }}>{expanded ? "Show less" : "Show " + (words.length - limit) + " more"}</button>}
      </div>
      <div role="status" className="term-detail">
        {selected && <>
          <strong>{selected}{context && (matched ? " in the generated draft" : " in the posting")}</strong>
          {context && <blockquote>“{context}”</blockquote>}
          <p>{matched ? "Check that your example explains what you did and how it helped." :
            "If you’ve used this skill, add a specific example to your experience. Otherwise, leave it out."}</p>
        </>}
      </div>
    </>}
  </div>;
}

export function KeywordMap({ matched, missing, draft, target }: {
  matched: string[]; missing: string[]; draft: string; target: string;
}) {
  const total = matched.length + missing.length;
  if (!total) return <p className="field-hint">No keyword comparison available for this draft.</p>;
  return <section className="term-map" aria-label="Keyword comparison">
    <div className="term-strip" aria-hidden="true">
      <span style={{ width: (matched.length * 100 / total) + "%" }} />
    </div>
    <p>Select a term to see how it relates to your draft.</p>
    <KeywordGroup label="Matched" words={matched} source={draft} />
    <KeywordGroup label="Missing" words={missing} source={target} />
  </section>;
}
