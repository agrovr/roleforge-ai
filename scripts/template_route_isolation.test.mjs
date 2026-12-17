import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("landing lookbook styles cannot target the library after client navigation", () => {
  const css = readFileSync("app/landing-story.css", "utf8");
  const rules = css.split("\n").filter(line => line.includes("#templates"));
  assert.ok(rules.length > 0);
  for (const rule of rules) {
    for (const selector of rule.split(/,(?=\s*[^,]*#templates)/)) {
      if (selector.includes("#templates") && !rule.includes(":is(#how,")) {
        assert.match(selector, /\.landing-page.*#templates/, rule);
      }
    }
  }
});
