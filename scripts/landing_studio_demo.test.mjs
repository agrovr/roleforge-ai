import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("app/page.tsx", "utf8");
const demo = readFileSync("app/components/LandingStudioDemo.tsx", "utf8");
const deferredDemo = readFileSync("app/components/DeferredLandingStudioDemo.tsx", "utf8");
const globals = readFileSync("app/landing.css", "utf8");

test("the sample only requests its published PDF and keeps the visitor's practice text local", () => {
  assert.match(demo, /^"use client";/);
  assert.match(page, /<DeferredLandingStudioDemo studioHref=\{studioHref\} \/>/);
  assert.doesNotMatch(demo, /localStorage|sessionStorage|\/tailor|checkout|billing|URL.createObjectURL/);
  assert.equal(demo.match(/fetch\(/g)?.length, 1);
  assert.match(demo, /fetch\(samplePdf, \{ credentials: "omit" \}\)/);
  const pdf = demo.match(/const samplePdf = "(\/[^"]+\.pdf)"/)[1];
  const file = readFileSync("public" + pdf);
  assert.equal(file.subarray(0,5).toString(),"%PDF-");
  assert.match(demo, /<PdfSheet file=\{file\}/);
  assert.match(demo, /practice edits stay in the demo/);
  assert.match(demo, /href=\{samplePdf\} target="_blank" rel="noopener noreferrer"/);
});

test("landing studio defers its client bundle until the section approaches", () => {
  assert.match(deferredDemo, /^"use client";/);
  assert.match(deferredDemo, /dynamic\([\s\S]*?import\("\.\/LandingStudioDemo"\)[\s\S]*?ssr:\s*false/);
  assert.match(deferredDemo, /new IntersectionObserver\([\s\S]*?window\.matchMedia\("\(max-width: 640px\)"\)\.matches[\s\S]*?\? "1300px 0px"[\s\S]*?: "600px 0px"/);
  assert.match(deferredDemo, /const observerTarget = root\.closest\("#studio"\) \?\? root/);
  assert.match(deferredDemo, /observer\.observe\(observerTarget\)/);
  assert.match(deferredDemo, /window\.location\.hash === "#studio"/);
  assert.match(deferredDemo, /window\.addEventListener\("hashchange", handleHashChange\)/);
  assert.match(deferredDemo, /className="dash-demo-placeholder-body" role="status"/);
  assert.match(deferredDemo, /Preparing the interactive workspace/);
  assert.match(globals, /\.dash-demo-placeholder-body\s*\{[^}]*min-height:650px/);
  assert.match(globals, /\.page-shell > section:not\(\.hero\)\s*\{(?=[^}]*content-visibility:\s*auto)[^}]*\}/s);
});

test("sample views, edits and reset expose their keyboard state", () => {
  for (const label of ["Sample studio views","Reset interactive sample","Sample target source","Choose wording","Close PDF preview"]) {
    assert.ok(demo.includes('aria-label="'+label+'"'));
  }
  for (const choice of ["original","apply","write"]) assert.ok(demo.includes('choose("'+choice+'")'));
  assert.match(demo, /aria-pressed=\{activeView === id\}/);
  assert.match(demo, /aria-pressed=\{reviewed.includes\(i\)\}/);
  assert.match(demo, /role="status" aria-live="polite"/);
  assert.match(demo, /aria-pressed=\{version === i\}/);
});

test("the paper excerpt replaces the scaled thumbnail and keeps the signed-in sample consistent", () => {
  const details = readFileSync("app/app/StudioDetails.tsx", "utf8");
  for (const text of [demo, details, readFileSync("app/components/ResumeProof.tsx","utf8")]) assert.match(text, /lib\/studioSample/);
  assert.doesNotMatch(demo, /ResumePreview|dash-progress-track|dash-stats/);
  assert.match(demo, /mark data-highlight=\{highlight\}/);
  assert.match(demo, /maxLength=\{240\}/);
});

test("sample editor stacks, wraps, respects reduced motion and uses the site palette", () => {
  assert.match(globals, /\.sample-workbench \{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(globals, /\.sample-paper \{[^}]+overflow-wrap:anywhere/);
  assert.match(globals, /\.sample-choices button\[aria-pressed=true\][^{]*\{[^}]*var\(--action\)/);
  assert.match(globals, /prefers-reduced-motion:reduce[\s\S]*?#studio \.dash-demo[^}]+transition:none/);
  assert.match(globals, /\.dash-demo-reset \{width:44px;min-height:44px/);
});
