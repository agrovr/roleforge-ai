"use client";

import { useState } from "react";
import { RoleForgeIcon } from "./RoleForgeIcons";

const samples = [
  {
    terms: "Onboarding · Trial signups · Figma", missing: "A/B testing",
    letter: "At Forma, I partnered with the growth team to redesign onboarding. Trial signups rose by almost a quarter. I’d bring that same focus on the first user experience to your growth team.",
    question: "How did you know the onboarding redesign worked?",
    hint: "Describe the original barrier, your part in the redesign, and how the team measured signups.",
    name: "Maya Chen", role: "Product Designer", location: "Portland, OR",
    company: "Forma", start: 2022, target: "Growth Designer",
    skills: "Prototyping · User research · Figma",
    original: "Worked with the growth team on an onboarding redesign that increased trial signups by 24%.",
    lead: "Increased trial signups by 24%", rest: " by redesigning onboarding with the growth team.",
    before: "The result gets buried", after: "Lead with the impact",
  },
  {
    terms: "Redis · API · Python", missing: "Kubernetes",
    letter: "At Relay, I used Redis caching to reduce API response times from 400 ms to 180 ms. I’d like to apply that experience to the performance challenges on your backend team.",
    question: "How did you decide what to cache?",
    hint: "Walk through the slow request, the tradeoff between speed and freshness, and the latency you measured.",
    name: "Noah Reed", role: "Software Engineer", location: "Austin, TX",
    company: "Relay", start: 2021, target: "Backend Engineer",
    skills: "Python · PostgreSQL · Redis",
    original: "Worked on performance and used Redis caching to cut API response times from 400 ms to 180 ms.",
    lead: "Cut API latency from 400 to 180 ms", rest: " with Redis caching.",
    before: "Which part got faster?", after: "Show the speedup",
  },
  {
    terms: "Tableau · Marketing · Campaigns", missing: "Attribution modeling",
    letter: "At Grove, I built Tableau dashboards that helped the marketing team track spending across six campaigns. I’d like to bring that reporting experience to your marketing team.",
    question: "How did your dashboard help the marketing team?",
    hint: "Explain who used the dashboard, which spending questions it answered, and what changed for the team.",
    name: "Ana Santos", role: "Data Analyst", location: "Chicago, IL",
    company: "Grove", start: 2023, target: "Marketing Analyst",
    skills: "SQL · Tableau · Campaign reporting",
    original: "Created dashboards in Tableau that the marketing team used to track spend across six campaigns.",
    lead: "Tracked spend across six campaigns", rest: " with Tableau dashboards built for marketing.",
    before: "Who used the data?", after: "Name the business need",
  },
];

const tools = [
  ["doc", "Resume"],
  ["target", "Role fit"],
  ["mail", "Cover letter"],
  ["briefcase", "Interview prep"],
] as const;

export function ResumeProof() {
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState(0);
  const [tailored, setTailored] = useState(true);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const sample = samples[index];
  const key = index + ":" + tool;
  const sentence = sample.lead + sample.rest;
  const initial = tool === 2 ? sample.letter : tool === 0 ? sentence : "";
  const text = edits[key] ?? initial;
  const revision = edits[index + ":0"] ?? sentence;
  const custom = revision !== sentence;
  const terms = [...sample.terms.split(" · "), sample.missing];
  const evidence = [sample.skills, sample.role, revision].join(" ").toLowerCase();
  const found = terms.filter(term => evidence.includes(term.toLowerCase()));
  const letter = tool === 2;
  const interview = tool === 3;
  const review = tool === 0;
  const showOriginal = review && !tailored;

  function changeText(value: string) {
    setEdits(previous => ({ ...previous, [key]: value }));
    setTailored(true);
  }

  return (
    <div id="example" className="hero-stage proof" role="group" aria-label="Compare sample resume edits">
      <div className="proof-tools" data-tool={tool} role="group" aria-label="Explore sample tools">
        {tools.map(([icon, label], id) => (
          <button type="button" key={icon} aria-pressed={id === tool}
            onClick={() => setTool(id)}>
            <RoleForgeIcon name={icon} size={17} />{label}
          </button>
        ))}
      </div>
      <div className="proof-workbench">
        <div className="proof-desk">
          <div className="proof-switch">
            <button type="button" aria-label="Previous role example" onClick={() => setIndex((index + samples.length - 1) % samples.length)}>
              <RoleForgeIcon name="arrow" size={18} />
            </button>
            <div aria-live="polite" aria-atomic="true">
              <span>Sample {index + 1} / {samples.length} · Target role</span>
              <strong>{sample.target}</strong>
              <span className="proof-announcement">{tools[tool][1]}{review && (tailored ? " revised" : " original")}</span>
            </div>
            <button type="button" aria-label="Next role example" onClick={() => setIndex((index + 1) % samples.length)}>
              <RoleForgeIcon name="arrow" size={18} />
            </button>
          </div>
          <div className="proof-stack">
            <div className="proof-paper" key={key}>
              <svg className="paper-clip" aria-hidden="true" viewBox="0 0 24 65" fill="none" stroke="#c35725" strokeWidth="3" strokeLinecap="round">
                <path d="M5 17V10a8 8 0 0 1 16 0v42a10 10 0 0 1-20 0V23a6 6 0 0 1 12 0v27" />
              </svg>
              <div className="proof-name">{sample.name}</div>
              <div className="proof-role">{sample.role} &nbsp; / &nbsp; {sample.location}</div>
              {letter ? <>
                <div className="proof-section">Application · {sample.target}</div>
                <div>Dear hiring team,</div>
                <p>{text || "…"}</p>
                <div>Best,<br />{sample.name}</div>
              </> : interview ? <>
                <div className="proof-section">Interview question</div>
                <blockquote>{sample.question}</blockquote>
                <div className="proof-section">Your notes</div>
                <p>{text || "Try an answer in the practice field."}</p>
              </> : <>
                <div className="proof-section">Experience</div>
                <div className="proof-job"><strong>{sample.role}, {sample.company}</strong><span>{sample.start} – Present</span></div>
                <div key={String(showOriginal)}>
                  <p>{showOriginal ? sample.original : custom ? revision || "…" : <><mark>{sample.lead}</mark>{sample.rest}</>}</p>
                  <div className="proof-note">
                    <svg aria-hidden="true" viewBox="0 0 70 58" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path pathLength="1" d="M66 51C29 56 6 41 12 5M3 18 12 4l9 15" />
                    </svg>
                    {showOriginal ? sample.before : custom ? "Your revision" : sample.after}
                  </div>
                </div>
                <div className="proof-section">Skills</div>
                <div className="proof-skills">{sample.skills}</div>
              </>}
            </div>
          </div>
        </div>
        <div className="proof-editor" key={key} aria-label="Sample editor" role="group">
          <div className="proof-label">Interactive sample</div>
          <h2>{["Try a rewrite.", "Check the fit.", "Make it personal.", "Practice your answer."][tool]}</h2>
          {review && <div className="proof-toolbar">
            <div>
              {["Original", "Tailored"].map((label, version) => (
                <button type="button" key={label} aria-pressed={tailored === Boolean(version)}
                  onClick={() => setTailored(Boolean(version))}>{label}</button>
              ))}
            </div>
          </div>}
          {tool === 1 ? <>
            <div className="proof-match">
              <svg viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r="34" />
                <circle cx="40" cy="40" r="34" pathLength="100" strokeDasharray="100"
                  strokeDashoffset={100 - 100 * found.length / terms.length} />
              </svg>
              <p><strong>{found.length} of {terms.length} sample terms</strong><br />found in the current draft</p>
            </div>
            <ul>{terms.map(term => (
              <li key={term} data-found={found.includes(term)}>
                <RoleForgeIcon name={found.includes(term) ? "check" : "search"} size={16} />
                {term}<small>{found.includes(term) ? "Found" : "Missing"}</small>
              </li>
            ))}</ul>
            <p>Only include skills you’ve used. This example checks wording, not qualifications.</p>
            <button type="button" className="proof-link" onClick={() => {
              setTool(0);
              setTailored(true);
              requestAnimationFrame(() => document.getElementById("sample-text")?.focus());
            }}>Edit the sample <RoleForgeIcon name="arrow" size={16} /></button>
          </> : <>
            <p>{review ? (showOriginal ? "Notice how far you have to read to find the result." : "Edit the sample below and watch the resume update.") : letter ? "Adapt this opening for the role. Keep it grounded in the resume." : sample.hint}</p>
            <label htmlFor="sample-text">{review ? (showOriginal ? "Source sentence" : "Your revision") : letter ? "Opening paragraph" : sample.question}</label>
            <textarea id="sample-text" rows={letter ? 6 : 4} maxLength={letter ? 280 : 180}
              value={showOriginal ? sample.original : text} readOnly={showOriginal}
              placeholder="Type here…" onChange={event => changeText(event.target.value)} />
            <div className="proof-actions">
              {showOriginal ? <button type="button" className="proof-link" onClick={() => {
                setTailored(true);
                document.getElementById("sample-text")?.focus();
              }}>See the rewrite <RoleForgeIcon name="arrow" size={16} /></button> :
                <button type="button" className="proof-link" disabled={text === initial}
                  onClick={() => changeText(initial)}>
                  <RoleForgeIcon name="undo" size={15} />{interview ? "Clear answer" : "Reset sample"}
                </button>}
              <small>Sample only · Not saved</small>
            </div>
          </>}
        </div>
      </div>
    </div>
  );
}
