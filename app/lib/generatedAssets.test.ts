import assert from "node:assert/strict";
import test from "node:test";

import { formatInterviewPrepForClipboard, interviewNotes } from "./generatedAssets";

test("prep separates source evidence, a practice answer and a follow-up on restore and copy", () => {
  const bullet = "Assisted customers with product selection and purchasing decisions.";
  const followUp = "How did you check what the customer needed?";
  const prep = { question: "Tell me about a customer interaction?", answer_bullets: [bullet, followUp] };
  const source = bullet.replace("product selection", "product\nselection");
  const result = interviewNotes(prep, 0, source);
  assert.equal(result.evidence, bullet);
  assert.deepEqual(result.followUps, [followUp]);
  assert.deepEqual(result.notes, []);
  assert.match(result.outline!, /I recommended \[choice\] because/);
  const text = formatInterviewPrepForClipboard([prep], source);
  assert.match(text, /From your resume.*Assisted.*\nPractice answer.*recommended.*\nFollow-up.*How did/);
  assert.deepEqual(prep.answer_bullets, [bullet, followUp]);
  assert.equal(interviewNotes(prep, 0, "Truncated text").evidence, undefined);
  assert.deepEqual(interviewNotes(prep, 0).notes, [bullet]);
});

test("practice outlines respond to the task and do not invent a result", () => {
  const examples = ["Assisted with product selection.", "Resolved customer concerns.", "Identified sales opportunities."];
  const outlines = examples.map((fact) => interviewNotes({question:"Tell me more.",answer_bullets:[fact,"What happened?"]}, 0, fact).outline);
  assert.equal(new Set(outlines).size, 3);
  for (const line of outlines) assert.match(line!, /\[.+?\]/);
  assert.deepEqual(interviewNotes({ question: "How?", answer_bullets: ["How?", ""] }, 0).followUps, []);
});

test("formats interview prep for copying", () => {
  assert.equal(
    formatInterviewPrepForClipboard([
      {
        question: "How do you improve operations workflows?",
        answer_bullets: ["Mention reporting cadence.", "Tie process docs to fewer missed follow-ups."],
      },
      {
        question: "Why this role?",
        answer_bullets: ["Connect support, recruiting, and product coordination."],
      },
    ]),
    [
      "1. How do you improve operations workflows?",
      "- Mention reporting cadence.",
      "- Tie process docs to fewer missed follow-ups.",
      "",
      "2. Why this role?",
      "- Connect support, recruiting, and product coordination.",
    ].join("\n"),
  );
});

test("skips empty interview prep rows", () => {
  assert.equal(
    formatInterviewPrepForClipboard([
      { question: "  ", answer_bullets: ["  "] },
      { question: "Tell me about your process.", answer_bullets: [] },
    ]),
    "2. Tell me about your process.",
  );
});
