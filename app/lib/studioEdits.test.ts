import { test } from "node:test";
import assert from "node:assert/strict";
import { changedPassages, excerpt, passages, reviewedText } from "./studioEdits";

const old = "Alex\nSUMMARY\nAnalyst\nEXPERIENCE\n- Reviewed\n- Wrote\nEDUCATION\nBA";
const draft = "Alex\nSUMMARY\nBusiness analyst\nEXPERIENCE\n- Wrote\n- Reviewed\nEDUCATION\nBA";
test("review by section keeps moved bullets together and undo restores draft", () => {
  const parts = passages(old, draft);
  assert.deepEqual(changedPassages(parts), [1, 2]);
  assert.equal(reviewedText(parts, []), draft);
  assert.equal(reviewedText(parts, ["keep", "keep"]), old);
  assert.equal(reviewedText(parts, ["apply", "keep"]), old.replace("Analyst", "Business analyst"));
  assert.equal(reviewedText(parts, ["keep"]), draft.replace("Business analyst", "Analyst"));
  assert.deepEqual(excerpt(parts[1].before, parts[1].after), {old:"Analyst", next:"Business analyst"});
});
test("missing, truncated and structurally different sources never splice into another section", () => {
  assert.equal(changedPassages(passages("", draft)).length, 0);
  assert.equal(reviewedText(passages(old.slice(0, 15), draft, true), ["keep"]), draft);
  assert.equal(passages(old, draft.replace("EDUCATION","SCHOOL")).length, 1);
  assert.equal(reviewedText(passages(old, draft.replace("EDUCATION","SCHOOL")), ["keep"]), old);
});
