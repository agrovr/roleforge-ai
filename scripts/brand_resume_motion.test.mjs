import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const globals = [
  readFileSync("app/globals.css", "utf8"),
  readFileSync("app/landing.css", "utf8"),
].join("\n");

test("wordmark stays plain on hover and retains keyboard focus", () => {
  assert.doesNotMatch(globals, /\.brand(?::hover|:focus-visible)?::after\s*\{/);
  assert.doesNotMatch(globals, /rf-brand-glint/);
  assert.match(globals, /\.brand:focus-visible\s*\{[^}]*outline: 2px solid/);
});

test("resume preview artwork has paper texture and controlled motion", () => {
  assert.match(globals, /\.r-doc::before\s*\{/);
  assert.match(globals, /\.r-doc::after\s*\{/);
  assert.match(globals, /\.hero-stage:hover \.resume-card \.r-doc::after/);
  assert.match(globals, /@keyframes\s+rf-resume-paper-glint/);
  assert.doesNotMatch(globals, /\.hero-stage:not\(:hover\) \.resume-card-front\s*\{[\s\S]*?animation:/);
});

test("the landing technical CTA preview preserves the shared template padding", () => {
  assert.match(
    globals,
    /:where\(\.landing-page\) \.cta-visual \.r-doc\.technical\s*\{[^}]*padding:\s*21px 23px;/s,
  );
});

test("resume highlight motion is interaction-led and respects reduced-motion settings", () => {
  assert.match(globals, /\.r-hl\s*\{[^}]*background-image:\s*linear-gradient/s);
  assert.match(globals, /\.r-hl-good\s*\{[^}]*background-image:\s*linear-gradient/s);
  assert.match(globals, /@keyframes\s+rf-highlight-scan/);
  assert.match(globals, /:hover :where\(\.r-hl, \.r-hl-good\)/);
  assert.doesNotMatch(globals, /\.r-hl(?:-good)?\s*\{[^}]*animation:[^}]*infinite/s);
  assert.match(globals, /prefers-reduced-motion:\s*reduce[\s\S]*\.r-hl,[\s\S]*\.r-hl-good[\s\S]*animation:\s*none/);
});
