import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("app/page.tsx", "utf8");
const preview = readFileSync("app/components/ResumePreview.tsx", "utf8");

test("background resume sheets use the compact decorative preview path", () => {
  assert.match(preview, /detail\?: "full" \| "decorative"/);
  assert.match(preview, /detail === "decorative" \? decorativeSectionsFor\(sections\) : sections/);
  assert.match(preview, /aria-hidden=\{detail === "decorative" \? true : undefined\}/);

  const closing = page.slice(page.indexOf("function CTABand"), page.indexOf("export default async function Landing"));
  assert.doesNotMatch(closing, /<ResumePreview/);
  assert.match(closing, /<PaperSwift/);
  assert.match(closing, /className="cta-visual" aria-hidden="true"/);
});

test("front-facing, template, and studio previews remain fully detailed", () => {
  const proof = readFileSync("app/components/ResumeProof.tsx", "utf8");
  assert.match(page, /<ResumeProof \/>/);
  assert.match(proof, /"Original", "Tailored"/);
  assert.equal(readFileSync("app/lib/studioSample.ts", "utf8").match(/24%/g)?.length, 2, "both versions preserve the measured outcome");
  assert.doesNotMatch(proof, /fetch\(|<ResumePreview/);
  assert.match(page, /<DeferredLandingStudioDemo studioHref=/);
  assert.match(page, /<ResumePreview variant=\{template\.variant\} name=\{template\.previewName\} role=\{template\.previewRole\} \/>/);
});
