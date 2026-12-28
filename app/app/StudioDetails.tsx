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
